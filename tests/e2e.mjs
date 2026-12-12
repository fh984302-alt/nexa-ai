// Browser end-to-end test with a MOCKED AI server. It proves the app wiring, not the real AI model.
// Run: node tests/e2e.mjs   (needs Playwright with Chromium installed)
import { createRequire } from "node:module"; import { execSync } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const { chromium } = createRequire(import.meta.url)(path.join(execSync("npm root -g").toString().trim(), "playwright"));
const { serve } = await import("./serve.mjs");
const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`, API = "https://nexa-test.workers.dev";
let pass = 0, fail = 0; const bad = (n, e) => { fail++; console.log("FAIL", n, e ? "-> " + e : ""); }; const ok = (n) => { pass++; console.log("ok  ", n); };
const check = (n, c, e) => (c ? ok(n) : bad(n, e));
const PLAN = "## Improved idea\nA study planner app for exam season.\n\n## Goals\n- Reduce stress\n\n## Tasks\n- Research competitors\n- Design the screens\n- Build a prototype\n- Test with five students\n\n## Milestones\n- Research done\n- Prototype ready\n- Launch\n\n## Resources\n- Figma\n\n## Roadmap\n| Phase | Work |\n|---|---|\n| Week 1 | Research |";
const mock = { mode: "ok", reqs: [], delay: 0 };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true });
await ctx.addInitScript((api) => { try { localStorage.setItem("nexa.code", "test-code-123"); if (!localStorage.getItem("nexa.api") && !sessionStorage.getItem("nexa.noapi")) localStorage.setItem("nexa.api", api); } catch {} }, API);
await ctx.route(API + "/**", async (route) => {
  const u = new URL(route.request().url()), h = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, x-nexa-code" };
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: h });
  if (u.pathname === "/health") return route.fulfill({ status: 200, headers: { ...h, "content-type": "application/json" }, body: JSON.stringify({ ok: true, configured: true, provider: "gemini", model: "mock-model" }) });
  if (u.pathname === "/verify") return route.fulfill({ status: 200, headers: { ...h, "content-type": "application/json" }, body: "{\"ok\":true}" });
  const body = JSON.parse(route.request().postData() || "{}"); mock.reqs.push(body);
  if (mock.mode === "flaky" && !mock.failed) { mock.failed = true; return route.abort("failed"); }
  if (mock.mode === "429") return route.fulfill({ status: 429, headers: { ...h, "content-type": "application/json" }, body: JSON.stringify({ error: "The AI is busy right now. Please wait a minute and try again." }) });
  if (mock.delay) await new Promise((r) => setTimeout(r, mock.delay));
  const msgs = body.messages || [], last = msgs[msgs.length - 1].content;
  let text;
  if (last.includes("## Improved idea")) text = PLAN;
  else if (last.startsWith("Summarize these notes")) text = "## Summary\nNotes summary from the mock AI.";
  else if (/table/i.test(last)) text = "| Name | Score |\n|---|---|\n| Ali | 90 |";
  else if (msgs.length >= 3) text = `Follow-up answer. Earlier you asked: "${msgs[0].content}".`;
  else text = `# Answer\nMock reply to: ${last}\n\n- point one\n- point two`;
  try { await route.fulfill({ status: 200, headers: { ...h, "content-type": "text/plain; charset=utf-8" }, body: text }); } catch {}
});
const page = await ctx.newPage(); const errs = [];
page.on("pageerror", (e) => errs.push("PAGEERROR " + e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push("CONSOLE " + m.text()); });
const $ = (s) => page.locator(s), nav = async (v) => { await page.evaluate((x) => { location.hash = x; }, v); await page.waitForTimeout(150); };
await page.goto(base + "/#home"); await page.waitForSelector(".hero"); await page.waitForTimeout(400);
check("dashboard loads with online AI connected", (await $(".modecard").innerText()).includes("Online AI is connected"));

// every view renders without errors
const views = ["home", "chat", "lab", "projects", "timeline", "portfolio", "vault", "notes", "write", "code", "study", "sum", "tr", "idea", "image", "video", "pdf", "library", "history", "prefs"];
for (const v of views) { await nav(v); const n = (await $("#main").innerText()).trim().length; check(`view ${v} renders`, n > 30, "empty"); }
check("no page errors across all views", !errs.some((e) => e.startsWith("PAGEERROR")), errs.join(" | "));

// chat: streaming, follow-up context, table, regenerate, copy
await nav("chat"); await $("#inp").fill("What is photosynthesis?"); await $("#inp").press("Enter");
await page.waitForSelector(".m.a .b h2"); check("chat answer rendered (markdown heading)", (await $(".m.a .b").last().innerText()).includes("Mock reply to: What is photosynthesis?"));
await $("#inp").fill("Explain simpler"); await $("#inp").press("Enter"); await page.waitForFunction(() => document.querySelectorAll(".m.a").length === 2 && document.querySelectorAll(".m.a")[1].innerText.includes("Follow-up"));
const lastReq = mock.reqs[mock.reqs.length - 1];
check("follow-up request carries the whole conversation", lastReq.messages.length === 3 && lastReq.messages[0].content === "What is photosynthesis?" && lastReq.messages[1].role === "assistant", JSON.stringify(lastReq.messages.map((m) => m.role)));
check("answer uses earlier context", (await $(".m.a").last().innerText()).includes("What is photosynthesis?"));
await $("#inp").fill("show a table"); await $("#inp").press("Enter"); await page.waitForSelector(".m.a table"); check("markdown table renders", (await $(".m.a table td").first().innerText()) === "Ali");
const nBefore = await $(".m.a").count(); await $('[data-a="regen"]').click(); await page.waitForTimeout(500); check("regenerate keeps one answer per question", (await $(".m.a").count()) === nBefore);
await $('.m.a [data-a="copy"]').last().click(); check("copy button works without error", true);
// Shift+Enter makes a new line and does not send
const cnt = await $(".m.u").count(); await $("#inp").fill("line1"); await $("#inp").press("Shift+Enter"); await $("#inp").type("line2"); check("Shift+Enter adds a line, does not send", (await $(".m.u").count()) === cnt && (await $("#inp").inputValue()) === "line1\nline2");
await $("#inp").fill("");
// rename + persistence
await $('[data-a="rename"]').first().click(); await $("#rn").fill("Biology chat"); await $("#rn").press("Enter"); check("rename conversation", (await $(".chead b").innerText()) === "Biology chat");
await page.reload(); await page.waitForSelector("#msgs"); await page.waitForTimeout(300);
check("conversation survives refresh", (await $(".chead b").innerText()) === "Biology chat" && (await $(".m").count()) >= 6);
// error state
mock.mode = "429"; await $("#inp").fill("another question"); await $("#inp").press("Enter"); await page.waitForSelector(".m.a .err"); check("friendly provider error shown", (await $(".m.a .err").last().innerText()).includes("busy"));
mock.mode = "flaky"; mock.failed = false; await $("#inp").fill("flaky network question"); await $("#inp").press("Enter"); await page.waitForFunction(() => (() => { const a = [...document.querySelectorAll(".m.a")].pop(); return a && !a.querySelector(".err") && a.innerText.includes("Follow-up answer"); })(), null, { timeout: 15000 }).then(() => ok("one network failure is retried quietly and the answer arrives"), (e) => bad("network retry", e.message)); mock.mode = "ok";
mock.mode = "ok";
// stop generation
await nav("home"); await $('[data-a="newchat"]').first().click(); mock.delay = 4000; await $("#inp").fill("slow one"); await $("#inp").press("Enter"); await page.waitForSelector('[data-a="stop"]'); await $('[data-a="stop"]').click(); await page.waitForTimeout(300);
check("stop generation returns the composer", (await $('[data-a="send"]').count()) === 1); mock.delay = 0;
// history rename/delete
await nav("history"); await $('[data-a="rename"]').first().click(); await $("#rn").fill("Renamed in history"); await $("#rn").press("Enter"); check("rename from history", (await $("#main").innerText()).includes("Renamed in history"));

// Idea Lab -> My Projects -> Timeline
await nav("lab"); await $("#idea-in").fill("A study planner app for students"); await $('[data-w="idearun"]').click(); await page.waitForSelector('[data-w="ideasave"]');
check("idea lab builds a structured plan", (await $("#idea-out").innerText()).includes("Research competitors"));
await $('[data-w="ideasave"]').click(); await page.waitForSelector("#p-title");
check("saved idea becomes a project with tasks", (await $("#p-tasks .tk").count()) === 4 && (await $("#p-title").inputValue()).includes("study planner"));
await $('[data-wf="ptask"]').first().check(); check("task progress updates", (await $("#p-pct").innerText()) === "25%");
await $("#p-newtask").fill("Write the report"); await $("#p-newtask").press("Enter"); check("add task with Enter", (await $("#p-tasks .tk").count()) === 5);
await $("#p-title").fill("Study Planner Pro"); await $('[data-wf="pdeadline"]').fill("2027-03-01"); await $('[data-wf="pstatus"]').selectOption("In progress");
await page.reload(); await nav("projects"); await page.waitForTimeout(300);
const pt = await $("#main").innerText(); check("project edits persist after refresh", pt.includes("Study Planner Pro") && /In progress/i.test(pt), JSON.stringify(pt.slice(0, 300)));
await $(".pcard").first().click(); check("deadline persisted", (await $('[data-wf="pdeadline"]').inputValue()) === "2027-03-01");
await $('[data-w="pback"]').click();
await nav("timeline"); check("idea milestones appear on the timeline", (await $(".ms").count()) === 3);
await $("#m-new").fill("Demo day"); await $("#m-date").fill("2020-01-01"); await $('[data-w="madd"]').click(); check("add milestone", (await $(".ms").count()) === 4);
check("past milestone shows as overdue", (await $("#main").innerText()).includes("Overdue"));
await $('[data-wf="mdone"]').first().check(); check("complete milestone moves to completed", (await $("#main").innerText()).includes("Completed"));
await $(".ms .mi").last().fill("Renamed milestone"); await page.waitForTimeout(100); await $('[data-w="mdel"]').first().click(); check("delete milestone", (await $(".ms").count()) === 3);

// Portfolio
await nav("prefs"); await $("#nm").fill("Ghulam Fatima"); await $("#rl").fill("AI Student");
await nav("portfolio"); await $('[data-k="headline"]').fill("AI and marketing learner"); await $('[data-k="skills"]').fill("Canva, SEO <b>x</b>"); await $('[data-k="links"]').fill("GitHub | https://github.com/fh984302-alt\nbad | javascript:alert(1)");
const pv = await $("#pfprev").innerHTML(); check("portfolio preview shows name, project, skills", pv.includes("Ghulam Fatima") && pv.includes("Study Planner Pro") && pv.includes("Canva"));
check("portfolio escapes HTML and blocks javascript: links", !pv.includes("<b>x</b>") && !pv.includes("javascript:") && pv.includes('href="https://github.com/fh984302-alt"'));
const [dl] = await Promise.all([page.waitForEvent("download"), $('[data-w="pfdl"]').click()]); const pf = fs.readFileSync(await dl.path(), "utf8"); check("portfolio .html download is standalone", pf.startsWith("<!doctype html>") && pf.includes("Ghulam Fatima") && !pf.includes("javascript:"));

// Vault
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "v-")); fs.writeFileSync(path.join(tmp, "certificate.txt"), "NAVTTC certificate"); fs.writeFileSync(path.join(tmp, "big.bin"), Buffer.alloc(26 * 1048576));
fs.writeFileSync(path.join(tmp, "pic.png"), Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==", "base64"));
await nav("vault"); await $("#vault-tag").fill("Certificates"); await $("#vault-file").setInputFiles([path.join(tmp, "certificate.txt"), path.join(tmp, "pic.png"), path.join(tmp, "big.bin")]); await page.waitForTimeout(600);
check("vault stores files and skips files over 25 MB", (await $(".vcard").count()) === 2);
await $('[data-wf="vtitle"]').first().fill("My certificate"); await page.waitForTimeout(700);
await page.reload(); await nav("vault"); await page.waitForTimeout(500); check("vault files and edited titles survive refresh", (await $(".vcard").count()) === 2 && (await $("#main").innerHTML()).includes("My certificate"));
check("image evidence gets a preview thumbnail", (await $(".vth[src^='blob:']").count()) === 1);
await $("#vault-q").fill("zzzz"); check("vault search filters", (await $(".vcard").count()) === 0); await $("#vault-q").fill("");

// Backup, wipe, restore
await nav("prefs"); const [bk] = await Promise.all([page.waitForEvent("download"), $('[data-w="bkexport"]').click()]); const bkPath = await bk.path(); const bj = JSON.parse(fs.readFileSync(bkPath, "utf8"));
check("backup file contains chats, projects, vault files", bj.app === "nexa-ai" && bj.data.projects.length === 1 && bj.vault.length === 2 && bj.data.chats.length >= 1);
await $('[data-a="clear"]').click(); await $('[data-a="clear"]').click(); await page.waitForTimeout(500);
await nav("projects"); check("delete-all removes projects", (await $(".pcard").count()) === 0);
await nav("prefs"); await $("#bk-file").setInputFiles(bkPath); await page.waitForTimeout(800);
await nav("projects"); check("restore brings projects back", (await $(".pcard").count()) === 1);
await nav("vault"); await page.waitForTimeout(300); check("restore brings vault files back", (await $(".vcard").count()) === 2);
await nav("prefs"); await $("#bk-file").setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("not json") }); await page.waitForTimeout(300); check("invalid backup is rejected with a message", (await $("#main").innerText()).includes("not a valid backup"));

// Notes visualizer (free) + AI actions + upload
await nav("notes"); await $("#nvfile").setInputFiles({ name: "n.txt", mimeType: "text/plain", buffer: Buffer.from("# Cells\n- Nucleus: controls the cell\n- Mitochondria: makes energy") }); await page.waitForSelector(".mm svg");
check("notes: upload text file builds a mind map without AI", true);
await $('[data-a="nvtab"][data-t="cards"]').click(); check("notes: flashcards work offline-free", (await $(".fc").count()) >= 2);
await $('[data-a="nvai"][data-k="sum"]').click(); await page.waitForSelector("#nvai h3"); check("notes: AI summary uses online AI", (await $("#nvai").innerText()).includes("Notes summary"));
const [nd] = await Promise.all([page.waitForEvent("download"), $('[data-a="nvaidl"][data-f="md"]').click()]); check("notes: download result", fs.readFileSync(await nd.path(), "utf8").includes("Summary"));

// Settings: connect / disconnect server
await nav("prefs"); await $('[data-a="apiclear"]').click(); check("settings: disconnect shows not connected", !(await $("#apiBox").innerText()).includes("Connected"));
await $("#apiurl").fill("http://evil.example.com"); await $('[data-a="apisave"]').click(); check("settings: plain-http remote address rejected", !(await page.evaluate(() => localStorage.getItem("nexa.api"))));
await $("#apiurl").fill(API); await $('[data-a="apisave"]').click(); await page.waitForTimeout(500); check("settings: reconnect works", (await $("#apiBox").innerText()).toLowerCase().includes("connected"));

// secrets never in storage or shipped code
const store = await page.evaluate(() => JSON.stringify({ l: { ...localStorage } })); check("no API key in browser storage", !/AIza|sk-ant|gsk_|GEMINI_API_KEY/.test(store));
const files = ["app.js", "index.html", "config.js", "js/cloud.js", "js/workspace.js"].map((f) => fs.readFileSync("public/" + f, "utf8")).join("\n"); check("no API key in shipped files", !/(AIza|sk-ant|gsk_)[A-Za-z0-9_-]{10,}/.test(files));

// PWA: service worker, versioned cache, offline reload
await page.reload(); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(800);
const caches = await page.evaluate(() => caches.keys()); check("service worker cache is v26", caches.includes("nexa-v26"), caches.join());
const mf = await (await page.request.get(base + "/manifest.webmanifest")).json(); check("manifest is valid for install", mf.display === "standalone" && mf.icons.length >= 3);
await ctx.setOffline(true); await page.reload(); await page.waitForSelector("#main"); check("app opens offline", (await $("#main").innerText()).length > 30); await nav("projects"); check("projects readable offline", (await $(".pcard").count()) === 1); await ctx.setOffline(false);

// responsive: no horizontal overflow on any view
for (const [w, h] of [[375, 740], [768, 900], [1440, 900]]) { await page.setViewportSize({ width: w, height: h }); const over = []; for (const v of ["home", "chat", "lab", "projects", "timeline", "portfolio", "vault", "notes", "prefs", "library"]) { await nav(v); const x = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (x > 1) over.push(v + "+" + x); } check(`no horizontal overflow at ${w}px`, !over.length, over.join(",")); }
await page.setViewportSize({ width: 375, height: 740 }); await nav("chat"); await $("#mb").click(); check("mobile menu opens", await $("#side.open").count() === 1); await page.keyboard.press("Escape");
await page.screenshot({ path: process.env.SHOT || "/tmp/nexa-mobile.png" }); await page.setViewportSize({ width: 1280, height: 800 }); await nav("home"); await page.screenshot({ path: process.env.SHOT2 || "/tmp/nexa-desktop.png" });

const real = errs.filter((e) => !/Failed to load resource.*(fonts|huggingface)|ERR_(INTERNET|NAME|FAILED|CONNECTION)|net::|status of 4(03|29)/i.test(e)); check("no console or CSP errors", !real.length, real.slice(0, 4).join(" | "));
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
