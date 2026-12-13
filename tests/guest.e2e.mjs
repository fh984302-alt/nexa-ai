// Welcome screen + guest access browser test with a MOCKED server. Run: node tests/guest.e2e.mjs
import { createRequire } from "node:module"; import { execSync } from "node:child_process"; import path from "node:path";
const { chromium } = createRequire(import.meta.url)(path.join(execSync("npm root -g").toString().trim(), "playwright"));
const { serve } = await import("./serve.mjs");
const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`, API = "https://nexa-test.workers.dev";
let pass = 0, fail = 0; const check = (n, c, e) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, e ? "-> " + e : ""); } };
const S = { open: true, guestHeaders: 0 };
const b = await chromium.launch();
async function newPage(w = 420) {
  const ctx = await b.newContext({ viewport: { width: w, height: 800 }, serviceWorkers: "block" });
  await ctx.addInitScript((api) => { try { localStorage.setItem("nexa.api", api); } catch {} }, API);
  await ctx.route(API + "/**", async (route) => {
    const u = new URL(route.request().url()), h = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, x-nexa-code, authorization, x-nexa-guest" }, j = { ...h, "content-type": "application/json" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: h });
    if (u.pathname === "/health") return route.fulfill({ status: 200, headers: j, body: '{"ok":true,"configured":true,"provider":"gemini","model":"mock"}' });
    const guest = route.request().headers()["x-nexa-guest"] === "1"; if (guest) S.guestHeaders++;
    if (!guest || !S.open) return route.fulfill({ status: 401, headers: j, body: JSON.stringify({ error: "Please sign in to use Nexa AI." }) });
    if (u.pathname === "/verify") return route.fulfill({ status: 200, headers: j, body: '{"ok":true}' });
    route.fulfill({ status: 200, headers: { ...h, "content-type": "text/plain" }, body: "Guest reply." });
  });
  const page = await ctx.newPage(); page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message)); page.ctx = ctx; return page;
}
const gateUp = (p) => p.evaluate(() => { const g = document.querySelector("#gate"); return !!g && !g.hidden && getComputedStyle(g).display !== "none"; });
let p = await newPage(); await p.goto(base + "/#home"); await p.waitForSelector("#gate");
check("welcome screen shows one Open Nexa AI button", (await p.locator("#gguest").innerText()).includes("Open Nexa AI") && await p.locator("#gguest").count() === 1);
check("no Google button and no access code box any more", await p.locator("#ggoogle").count() === 0 && await p.locator("#gcode").count() === 0 && !(await p.locator("#gate").innerText()).includes("Google"));
check("phone width: no horizontal overflow", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await p.click("#gguest"); await p.waitForSelector(".hero", { timeout: 8000 });
check("button opens the app", !(await gateUp(p)));
await p.evaluate(() => { location.hash = "chat"; }); await p.waitForSelector("#inp"); await p.waitForTimeout(400);
await p.fill("#inp", "hi"); await p.press("#inp", "Enter"); await p.waitForFunction(() => document.querySelector("#msgs").innerText.includes("Guest reply."), null, { timeout: 8000 });
check("chat works", true);
await p.fill("#inp", "and again"); await p.press("#inp", "Enter"); await p.waitForFunction(() => (document.querySelector("#msgs").innerText.match(/Guest reply\./g) || []).length >= 2, null, { timeout: 8000 });
check("follow-up works", true);
await p.reload(); await p.waitForTimeout(700); check("next visit opens straight in", !(await gateUp(p)));
await p.evaluate(() => { location.hash = "prefs"; }); await p.waitForSelector('[data-a="signout"]'); await p.click('[data-a="signout"]'); await p.waitForSelector("#gate:not([hidden])");
check("sign out returns to the welcome screen", await gateUp(p));
check("no page errors", p.errs.length === 0, p.errs.join("|")); await p.ctx.close();
// server closed guest access later
S.open = false; p = await newPage(); await p.goto(base + "/#home"); await p.waitForSelector("#gguest"); await p.click("#gguest"); await p.waitForSelector("#gnote:not([hidden])");
check("if the owner closes access, a clear message shows and the app stays locked", (await p.locator("#gnote").innerText()).includes("closed") && await gateUp(p)); await p.ctx.close();
// desktop width
S.open = true; p = await newPage(1280); await p.goto(base + "/#home"); await p.waitForSelector("#gate"); check("desktop width: no overflow", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.ctx.close();
// install
p = await newPage(); await p.goto(base + "/#home"); await p.waitForSelector("#gate");
check("welcome screen explains how to install when the browser gives no prompt", (await p.locator("#ghelp").innerText()).toLowerCase().includes("install") && await p.locator("#ginstall").isHidden());
await p.evaluate(() => { const e = new Event("beforeinstallprompt"); e.prompt = () => { window.__prompted = 1; }; e.userChoice = Promise.resolve({ outcome: "accepted" }); window.dispatchEvent(e); });
check("an Install app button appears when the browser offers install", await p.locator("#ginstall").isVisible());
await p.click("#ginstall"); await p.waitForTimeout(200); check("tapping it opens the browser install prompt", await p.evaluate(() => window.__prompted === 1));
await p.click("#gguest"); await p.waitForSelector(".hero", { timeout: 8000 });
check("side menu has an Install app button", await p.locator('#side [data-a="install"], nav [data-a="install"], [data-a="install"]').count() >= 1);
await p.evaluate(() => { location.hash = "prefs"; }); await p.waitForSelector('[data-a="signout"]');
check("settings has an Install Nexa AI button", (await p.locator("#main").innerText()).includes("Install Nexa AI"));
await p.ctx.close();
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
