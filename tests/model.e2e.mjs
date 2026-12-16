// Browser test for the persistent on-device model setup. The AI library is replaced by a STUB that writes fake
// files into the real browser Cache API, so this proves download/resume/reuse/repair logic, not real model quality.
// Run: node tests/model.e2e.mjs   (needs Playwright with Chromium)
import { createRequire } from "node:module"; import { execSync } from "node:child_process"; import path from "node:path";
const { chromium } = createRequire(import.meta.url)(path.join(execSync("npm root -g").toString().trim(), "playwright"));
const { serve } = await import("./serve.mjs");
const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`;
let pass = 0, fail = 0; const check = (n, c, e) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, e ? "-> " + e : ""); } };
const STUB = `
export const env = { allowRemoteModels: true, allowLocalModels: false };
const FILES = [["config.json", 10], ["tokenizer.json", 20], ["onnx/model_q4.onnx", 1000]];
const log = (f) => { const a = JSON.parse(localStorage.getItem("stub.dl") || "[]"); a.push(f); localStorage.setItem("stub.dl", JSON.stringify(a)); };
export async function pipeline(task, repo, opts) {
  const c = await caches.open("transformers-cache");
  for (const [f, size] of FILES) {
    const url = "https://huggingface.co/" + repo + "/resolve/main/" + f;
    if (await c.match(url)) { opts.progress_callback({ status: "done", file: f, loaded: size, total: size }); continue; }
    if (!env.allowRemoteModels && !env.allowLocalModels) throw new Error("Invalid configuration detected: both local and remote models are disabled.");
    if (!env.allowRemoteModels) throw new Error("Could not locate file: " + url);
    if (localStorage.getItem("stub.fail") && f.endsWith(".onnx")) throw new Error("Failed to fetch");
    for (let i = 1; i <= 4; i++) { opts.progress_callback({ status: "progress", file: f, loaded: size * i / 4, total: size }); await new Promise((r) => setTimeout(r, 120)); }
    await c.put(url, new Response("x".repeat(size), { headers: { "content-length": String(size) } }));
    log(f); opts.progress_callback({ status: "done", file: f, loaded: size, total: size });
  }
  return async () => [{ generated_text: "Local stub answer." }];
}`;
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
await ctx.route("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/+esm", (r) => r.fulfill({ status: 200, headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" }, body: STUB }));
await ctx.addInitScript(() => { try { localStorage.setItem("nexa.code", "test-code-123"); } catch {} });
const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const box = () => page.locator("#laBox").innerText(), dl = () => page.evaluate(() => JSON.parse(localStorage.getItem("stub.dl") || "[]"));
const cacheFiles = () => page.evaluate(async () => (await (await caches.open("transformers-cache")).keys()).map((r) => r.url.split("/main/")[1]));
const open = async (v = "prefs") => { await page.goto(base + "/#" + v); await page.reload(); await page.waitForSelector("#main"); await page.waitForTimeout(500); };

await open();
let t = await box();
check("not installed: shows download button and size warning", t.includes("Download on-device AI model") && t.includes("a few hundred MB"), t);
check("honest: not shown as installed", !t.includes("Installed on this device"));
await open("chat"); check("chat is blocked (no AI) and says so", (await page.locator(".warn").first().innerText()).length > 10 && await page.locator("#inp").isDisabled());

// interrupted download keeps finished files, then Continue only fetches what is missing
await open(); await page.evaluate(() => localStorage.setItem("stub.fail", "1"));
await page.click('[data-a="laSetup"]'); await page.waitForSelector('[role="progressbar"]');
await page.waitForFunction(() => document.querySelector("#laBox").innerText.includes("interrupted"), null, { timeout: 15000 });
t = await box(); check("interrupted: clear message and Continue button", t.includes("Continue download") && t.includes("interrupted"), t);
check("interrupted: finished files kept, big file not marked complete", JSON.stringify((await cacheFiles()).sort()) === JSON.stringify(["config.json", "tokenizer.json"]), (await cacheFiles()).join());
check("interrupted: not shown as installed", !t.includes("Installed on this device"));
await page.evaluate(() => localStorage.removeItem("stub.fail")); await page.click('[data-a="laSetup"]');
await page.waitForFunction(() => document.querySelector("#laBox").innerText.includes("Installed on this device"), null, { timeout: 20000 });
check("resume: only the missing file was downloaded", JSON.stringify(await dl()) === JSON.stringify(["config.json", "tokenizer.json", "onnx/model_q4.onnx"]), (await dl()).join());
const n1 = (await dl()).length;

// next visit: reused automatically, no download screen, chat works, nothing fetched again
await open(); t = await box();
check("next visit: installed, no download button", t.includes("Installed on this device") && !t.includes("Download on-device AI model"), t);
await open("chat"); check("chat is open (not blocked)", !(await page.locator("#inp").isDisabled()));
await page.fill("#inp", "hello"); await page.press("#inp", "Enter"); await page.waitForTimeout(2500);
await page.waitForFunction(() => document.querySelector("#msgs").innerText.includes("Local stub answer."), null, { timeout: 15000, polling: 250 });
check("chat answers from the stored model", true);
check("no file was downloaded again", (await dl()).length === n1, (await dl()).join());
await page.fill("#inp", "and again?"); await page.press("#inp", "Enter");
await page.waitForFunction(() => (document.querySelector("#msgs").innerText.match(/Local stub answer\./g) || []).length >= 2, null, { timeout: 15000 });
check("follow-up works too", true);

// settings cleared but model files still stored: the app recognises them again
await page.evaluate(() => { const d = localStorage.getItem("stub.dl"); localStorage.clear(); localStorage.setItem("stub.dl", d); });
await open(); await page.waitForFunction(() => document.querySelector("#laBox").innerText.includes("Installed on this device"), null, { timeout: 8000 }).catch(() => {});
check("settings lost, files kept: detected as installed", (await box()).includes("Installed on this device"), await box());
check("still no new download", (await dl()).length === n1);

// model files cleared but settings remember it: the app must not pretend
await page.evaluate(async () => { await caches.delete("transformers-cache"); });
await open(); await page.waitForTimeout(400); t = await box();
check("files gone: honest message and download offered", t.includes("no longer on this device") && t.includes("Download on-device AI model") && !t.includes("Installed on this device"), t);
await open("chat"); check("files gone: chat is blocked, not faking", await page.locator("#inp").isDisabled());

// download again, then Remove really frees the files
await open(); await page.click('[data-a="laSetup"]');
await page.waitForFunction(() => document.querySelector("#laBox").innerText.includes("Installed on this device"), null, { timeout: 20000 });
check("re-download after loss works", (await cacheFiles()).length === 3);
await page.click('[data-a="laRemove"]'); await page.waitForTimeout(500);
check("Remove deletes the stored files", (await cacheFiles()).length === 0, (await cacheFiles()).join());
check("after Remove the download button returns", (await box()).includes("Download on-device AI model"));
check("no page errors", errs.length === 0, errs.join(" | "));
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
