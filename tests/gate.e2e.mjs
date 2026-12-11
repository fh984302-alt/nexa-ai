// Sign-in (access code) browser test with a MOCKED server. Run: node tests/gate.e2e.mjs
import { createRequire } from "node:module"; import { execSync } from "node:child_process"; import path from "node:path";
const { chromium } = createRequire(import.meta.url)(path.join(execSync("npm root -g").toString().trim(), "playwright"));
const { serve } = await import("./serve.mjs");
const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`, API = "https://nexa-test.workers.dev", GOOD = "good-code-1";
let pass = 0, fail = 0; const check = (n, c, e) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, e ? "-> " + e : ""); } };
const srvMode = { verify: "normal", chat: "ok", calls: { chat: 0, verify: 0 } };
const b = await chromium.launch();
async function newPage(opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 1100, height: 800 }, serviceWorkers: "block" });
  await ctx.addInitScript(([api, code]) => { try { localStorage.setItem("nexa.api", api); if (code && !sessionStorage.getItem("seen")) localStorage.setItem("nexa.code", code); sessionStorage.setItem("seen", "1"); } catch {} }, [API, opts.code || ""]);
  await ctx.route(API + "/**", async (route) => {
    const u = new URL(route.request().url()), h = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, x-nexa-code" }, j = { ...h, "content-type": "application/json" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: h });
    if (u.pathname === "/health") return route.fulfill({ status: 200, headers: j, body: JSON.stringify({ ok: true, configured: true, provider: "gemini", model: "mock", needsCode: true, codeSet: true }) });
    const code = route.request().headers()["x-nexa-code"] || "";
    if (u.pathname === "/verify") { srvMode.calls.verify++;
      if (srvMode.verify === "unset") return route.fulfill({ status: 503, headers: j, body: JSON.stringify({ error: "The owner has not set an access code yet." }) });
      if (srvMode.verify === "down") return route.abort("failed");
      return code === GOOD ? route.fulfill({ status: 200, headers: j, body: '{"ok":true}' }) : route.fulfill({ status: 401, headers: j, body: JSON.stringify({ error: "That access code is not correct." }) }); }
    srvMode.calls.chat++;
    if (srvMode.chat === "401") return route.fulfill({ status: 401, headers: j, body: JSON.stringify({ error: "Please sign in with your access code to use the AI." }) });
    route.fulfill({ status: 200, headers: { ...h, "content-type": "text/plain" }, body: "Signed-in reply." });
  });
  const page = await ctx.newPage(); page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message)); page.ctx = ctx; return page;
}
const gateUp = (p) => p.evaluate(() => { const g = document.querySelector("#gate"); return !!g && !g.hidden && getComputedStyle(g).display !== "none"; });
const mainVisible = (p) => p.evaluate(() => { const m = document.querySelector("#main"); return !!m && m.innerText.trim().length > 20 && getComputedStyle(m).visibility !== "hidden"; });

// 1. first visit: login screen, app not running
let p = await newPage(); await p.goto(base + "/#home"); await p.waitForSelector("#gate");
check("first visit shows the sign-in screen", await gateUp(p));
check("app content is not rendered or visible behind it", !(await mainVisible(p)));
check("no chat or AI call without signing in", srvMode.calls.chat === 0);
// 2. wrong code
await p.fill("#gcode", "wrong-code-0"); await p.click("#ggo"); await p.waitForSelector("#gnote:not([hidden])");
check("wrong code: clear message, still locked", (await p.locator("#gnote").innerText()).includes("not correct") && await gateUp(p) && !(await mainVisible(p)));
check("code is not stored after a wrong attempt", await p.evaluate(() => !localStorage.getItem("nexa.code")));
// 3. right code
await p.fill("#gcode", GOOD); await p.click("#ggo"); await p.waitForSelector(".hero", { timeout: 8000 });
check("right code opens the app", !(await gateUp(p)) && await mainVisible(p));
check("code saved on this device", await p.evaluate(() => localStorage.getItem("nexa.code")) === GOOD);
// 4. next visit goes straight in
await p.reload(); await p.waitForSelector(".hero"); check("next visit: no sign-in screen", !(await gateUp(p)));
// 5. chat sends the code, and a 401 locks the app again
await p.evaluate(() => { location.hash = "chat"; }); await p.waitForSelector("#inp"); await p.waitForTimeout(500);
await p.fill("#inp", "hello"); await p.press("#inp", "Enter"); await p.waitForFunction(() => document.querySelector("#msgs").innerText.includes("Signed-in reply."), null, { timeout: 8000 });
check("signed-in chat works", true);
srvMode.chat = "401"; await p.fill("#inp", "again"); await p.press("#inp", "Enter"); await p.waitForSelector("#gate:not([hidden])", { timeout: 8000 });
check("a rejected code locks the app and asks to sign in again", await gateUp(p) && (await p.locator("#gnote").innerText()).includes("sign in again"));
check("the rejected code is removed", await p.evaluate(() => !localStorage.getItem("nexa.code"))); srvMode.chat = "ok";
// 6. sign out from settings
await p.fill("#gcode", GOOD); await p.click("#ggo"); await p.waitForSelector(".hero,#main", { timeout: 8000 }); await p.waitForTimeout(300);
await p.evaluate(() => { location.hash = "prefs"; }); await p.waitForSelector('[data-a="signout"]'); await p.click('[data-a="signout"]'); await p.waitForSelector("#gate:not([hidden])");
check("sign out returns to the sign-in screen", await gateUp(p) && !(await mainVisible(p)));
await p.ctx.close();
// 7. revoked code is noticed on the next visit
p = await newPage({ code: "old-revoked-code" }); await p.goto(base + "/#home"); await p.waitForSelector("#gate:not([hidden])", { timeout: 8000 });
check("a code the server no longer accepts shows the sign-in screen", await gateUp(p)); await p.ctx.close();
// 8. server has no code configured
srvMode.verify = "unset"; p = await newPage(); await p.goto(base + "/#home"); await p.waitForSelector("#gate"); await p.fill("#gcode", GOOD); await p.click("#ggo"); await p.waitForSelector("#gnote:not([hidden])");
check("no code set on the server: honest message, stays locked", (await p.locator("#gnote").innerText()).includes("not set an access code") && await gateUp(p)); await p.ctx.close();
// 9. server unreachable
srvMode.verify = "down"; p = await newPage(); await p.goto(base + "/#home"); await p.waitForSelector("#gate"); await p.fill("#gcode", GOOD); await p.click("#ggo"); await p.waitForSelector("#gnote:not([hidden])");
check("server unreachable: clear message, stays locked", (await p.locator("#gnote").innerText()).includes("Could not reach") && await gateUp(p)); await p.ctx.close();
p = await newPage({ code: GOOD }); await p.goto(base + "/#home"); await p.waitForSelector(".hero"); await p.waitForTimeout(800);
check("returning user is not locked out when the server is briefly unreachable", !(await gateUp(p)) && await mainVisible(p)); await p.ctx.close();
// 10. phone layout
srvMode.verify = "normal"; const mc = await b.newContext({ viewport: { width: 360, height: 640 }, serviceWorkers: "block" }); const mp = await mc.newPage(); await mp.goto(base + "/#home"); await mp.waitForSelector("#gate");
check("sign-in screen fits a phone without sideways scroll", await mp.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); await mc.close();
check("no page errors", p.errs.length === 0, p.errs.join(" | "));
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
