// Google sign-in browser test with a MOCKED server and a STUB Firebase library (real Google is not reachable from the test machine).
// It proves the app wiring: button, token header, allow-list refusal, persistence, sign out, errors. Run: node tests/google.e2e.mjs
import { createRequire } from "node:module"; import { execSync } from "node:child_process"; import path from "node:path";
const { chromium } = createRequire(import.meta.url)(path.join(execSync("npm root -g").toString().trim(), "playwright"));
const { serve } = await import("./serve.mjs");
const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`, API = "https://nexa-test.workers.dev";
let pass = 0, fail = 0; const check = (n, c, e) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, e ? "-> " + e : ""); } };
const S = { allowed: "owner@gmail.com", calls: { chat: 0 }, auths: [], verifyStatus: 0 };
const APP = `export const initializeApp = (c) => ({ c });`;
const AUTH = `export const getAuth = () => { const a = { authStateReady: async () => {}, get currentUser() { const e = localStorage.getItem("fb_email"); return e ? { email: e, getIdToken: async () => "tok-" + e } : null; } }; return a; };
export class GoogleAuthProvider { setCustomParameters() {} }
export const signInWithPopup = async () => { const f = window.__fail; if (f) { const e = new Error("x"); e.code = f; throw e; } const e = window.__pick || "owner@gmail.com"; localStorage.setItem("fb_email", e); return { user: { email: e, getIdToken: async () => "tok-" + e } }; };
export const signOut = async () => { localStorage.removeItem("fb_email"); window.__signedOut = (window.__signedOut || 0) + 1; };`;
const b = await chromium.launch();
async function newPage({ blockFirebase = false } = {}) {
  const ctx = await b.newContext({ viewport: { width: 420, height: 800 }, serviceWorkers: "block" });
  await ctx.addInitScript((api) => { try { localStorage.setItem("nexa.api", api); } catch {} }, API);
  await ctx.route("https://www.gstatic.com/firebasejs/**", (r) => blockFirebase ? r.abort("failed") : r.fulfill({ status: 200, headers: { "content-type": "text/javascript", "access-control-allow-origin": "*" }, body: r.request().url().includes("firebase-auth") ? AUTH : APP }));
  await ctx.route(API + "/**", async (route) => {
    const u = new URL(route.request().url()), h = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, x-nexa-code, authorization, x-nexa-guest" }, j = { ...h, "content-type": "application/json" };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: h });
    if (u.pathname === "/health") return route.fulfill({ status: 200, headers: j, body: JSON.stringify({ ok: true, configured: true, provider: "gemini", model: "mock", needsCode: true, googleReady: true }) });
    const hd = route.request().headers(), auth = hd["authorization"] || "", code = hd["x-nexa-code"] || "";
    if (auth) S.auths.push(auth);
    let st = 401, msg = "Please sign in to use Nexa AI.";
    if (auth.startsWith("Bearer tok-")) { const em = auth.slice(11); if (em === S.allowed) st = 200; else { st = 403; msg = "This Google account is not allowed to use Nexa AI."; } }
    else if (code === "backup-code-9" || hd["x-nexa-guest"] === "1") st = 200;
    if (S.verifyStatus && u.pathname === "/verify") { st = S.verifyStatus; msg = "This Google account is not allowed to use Nexa AI."; }
    if (u.pathname === "/verify") return st === 200 ? route.fulfill({ status: 200, headers: j, body: '{"ok":true}' }) : route.fulfill({ status: st, headers: j, body: JSON.stringify({ error: msg }) });
    S.calls.chat++;
    if (st !== 200) return route.fulfill({ status: st, headers: j, body: JSON.stringify({ error: msg }) });
    route.fulfill({ status: 200, headers: { ...h, "content-type": "text/plain" }, body: "Google-signed reply." });
  });
  const page = await ctx.newPage(); page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message)); page.ctx = ctx; return page;
}
const gateUp = (p) => p.evaluate(() => { const g = document.querySelector("#gate"); return !!g && !g.hidden && getComputedStyle(g).display !== "none"; });
const note = (p) => p.locator("#gnote").innerText();

let p = await newPage(); await p.goto(base + "/#home"); await p.waitForSelector("#gate");
check("sign-in screen has a Continue with Google button", (await p.locator("#ggoogle").innerText()).includes("Continue with Google"));
check("there is no access code box any more", await p.locator("#gcode").count() === 0);
check("no overflow on a phone-width sign-in screen", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
check("locked: no AI call before sign-in", S.calls.chat === 0 && await gateUp(p));
// not allowed account
await p.evaluate(() => { window.__pick = "stranger@gmail.com"; });
await p.click("#ggoogle"); await p.waitForSelector("#gnote:not([hidden])");
check("an account that is not on the list is refused with a clear message", (await note(p)).includes("stranger@gmail.com") && (await note(p)).includes("not allowed") && await gateUp(p));
check("refused account: nothing stored, Google session closed", await p.evaluate(() => !localStorage.getItem("nexa.auth") && !localStorage.getItem("nexa.email") && !localStorage.getItem("fb_email") && window.__signedOut >= 1));
// popup closed
await p.evaluate(() => { window.__fail = "auth/popup-closed-by-user"; }); await p.click("#ggoogle"); await p.waitForFunction(() => document.querySelector("#gnote") && !document.querySelector("#gnote").hidden && document.querySelector("#ggoogle").disabled === false);
check("closing the Google window gives a friendly message and points to guest", (await note(p)).includes("closed before it finished") && (await note(p)).includes("guest"));
await p.evaluate(() => { window.__fail = "auth/popup-blocked"; }); await p.click("#ggoogle"); await p.waitForTimeout(300);
check("blocked pop-up explains what to do", (await note(p)).toLowerCase().includes("pop-up"));
await p.evaluate(() => { window.__fail = "auth/unauthorized-domain"; }); await p.click("#ggoogle"); await p.waitForTimeout(300);
check("unauthorised domain tells the owner exactly where to fix it", (await note(p)).includes("Authorized domains"));
// allowed account
await p.evaluate(() => { window.__fail = ""; window.__pick = "owner@gmail.com"; }); await p.click("#ggoogle"); await p.waitForSelector(".hero", { timeout: 8000 });
check("allowed Google account opens the app", !(await gateUp(p)));
check("sign-in method and email saved on this device", await p.evaluate(() => localStorage.getItem("nexa.auth") === "google" && localStorage.getItem("nexa.email") === "owner@gmail.com"));
// chat uses the token
await p.evaluate(() => { location.hash = "chat"; }); await p.waitForSelector("#inp"); await p.waitForTimeout(400);
await p.fill("#inp", "hello"); await p.press("#inp", "Enter"); await p.waitForFunction(() => document.querySelector("#msgs").innerText.includes("Google-signed reply."), null, { timeout: 8000 });
check("chat works and sends the Google token, not a code", S.auths.some((a) => a === "Bearer tok-owner@gmail.com") && S.calls.chat >= 1);
// settings + persistence
await p.evaluate(() => { location.hash = "prefs"; }); await p.waitForSelector('[data-a="signout"]');
check("Settings shows who is signed in", (await p.locator("main, #main").first().innerText()).includes("owner@gmail.com"));
await p.reload(); await p.waitForSelector('[data-a="signout"]'); await p.waitForTimeout(500);
check("next visit opens straight in (no sign-in screen)", !(await gateUp(p)));
// sign out
await p.evaluate(() => { location.hash = "prefs"; }); await p.waitForSelector('[data-a="signout"]'); await p.click('[data-a="signout"]'); await p.waitForSelector("#gate:not([hidden])");
check("sign out locks the app and clears the Google session", await gateUp(p) && await p.evaluate(() => !localStorage.getItem("nexa.auth") && !localStorage.getItem("fb_email")));
check("no page errors during Google sign-in flow", p.errs.length === 0, p.errs.join("|")); await p.ctx.close();
// owner removed from the list while signed in
p = await newPage(); await p.addInitScript(() => { localStorage.setItem("nexa.auth", "google"); localStorage.setItem("nexa.email", "old@gmail.com"); localStorage.setItem("fb_email", "old@gmail.com"); });
await p.goto(base + "/#home"); await p.waitForSelector("#gate:not([hidden])", { timeout: 8000 });
check("a signed-in account that is no longer allowed is locked out on the next visit", (await note(p)).includes("not allowed") && await p.evaluate(() => !localStorage.getItem("nexa.auth"))); await p.ctx.close();
// Google session expired on the Google side
p = await newPage(); await p.addInitScript(() => { localStorage.setItem("nexa.auth", "google"); localStorage.setItem("nexa.email", "owner@gmail.com"); });
await p.goto(base + "/#home"); await p.waitForSelector("#gate:not([hidden])", { timeout: 8000 });
check("a missing Google session asks to sign in again", (await note(p)).includes("sign in again")); await p.ctx.close();
// offline returning user is not kicked out when Firebase cannot load
p = await newPage({ blockFirebase: true }); await p.addInitScript(() => { localStorage.setItem("nexa.auth", "google"); localStorage.setItem("nexa.email", "owner@gmail.com"); });
await p.goto(base + "/#home"); await p.waitForSelector(".hero", { timeout: 8000 }); await p.waitForTimeout(800);
check("if Google cannot load, a returning user stays in", !(await gateUp(p))); await p.ctx.close();
// first sign-in with Firebase unreachable
p = await newPage({ blockFirebase: true }); await p.goto(base + "/#home"); await p.waitForSelector("#ggoogle"); await p.click("#ggoogle"); await p.waitForSelector("#gnote:not([hidden])");
check("Firebase not loading gives a clear message", (await note(p)).includes("Could not load Google sign-in"));
await p.ctx.close();
// guest
let gp = await newPage(); await gp.goto(base + "/#home"); await gp.waitForSelector("#gguest");
check("guest button is on the sign-in screen", (await gp.locator("#gguest").innerText()).includes("Continue as guest"));
await gp.click("#gguest"); await gp.waitForSelector(".hero", { timeout: 8000 });
check("guest opens the app", !(await gateUp(gp)) && await gp.evaluate(() => localStorage.getItem("nexa.auth") === "guest"));
await gp.evaluate(() => { location.hash = "chat"; }); await gp.waitForSelector("#inp"); await gp.waitForTimeout(400);
await gp.fill("#inp", "hi"); await gp.press("#inp", "Enter"); await gp.waitForFunction(() => document.querySelector("#msgs").innerText.includes("Google-signed reply."), null, { timeout: 8000 });
check("guest chat works", true);
await gp.reload(); await gp.waitForTimeout(600); check("guest stays in on the next visit", !(await gateUp(gp)));
await gp.evaluate(() => { location.hash = "prefs"; }); await gp.waitForSelector('[data-a="signout"]'); check("settings says guest", (await gp.locator("#main").innerText()).includes("as a guest"));
await gp.click('[data-a="signout"]'); await gp.waitForSelector("#gate:not([hidden])"); check("guest can sign out", await gateUp(gp)); await gp.ctx.close();
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
