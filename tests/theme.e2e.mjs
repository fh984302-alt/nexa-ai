// Theme audit: renders every view in light and dark, then checks contrast, leftover brown colours,
// the theme switcher, browser-bar colours and phone-width overflow. Run: node tests/theme.e2e.mjs
import { createRequire } from "node:module"; import { execSync } from "node:child_process"; import path from "node:path"; import fs from "node:fs";
const { chromium } = createRequire(import.meta.url)(path.join(execSync("npm root -g").toString().trim(), "playwright"));
const { serve } = await import("./serve.mjs");
const srv = await serve(), base = `http://127.0.0.1:${srv.address().port}`, API = "https://nexa-test.workers.dev";
const SHOTS = process.env.SHOTS || ""; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
let pass = 0, fail = 0; const check = (n, c, e) => { if (c) { pass++; console.log("ok  ", n); } else { fail++; console.log("FAIL", n, e ? "-> " + e : ""); } };
const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: "block" });
await ctx.addInitScript((api) => { try { localStorage.setItem("nexa.api", api); localStorage.setItem("nexa.code", "test-code-123"); } catch {} }, API);
await ctx.route(API + "/**", async (route) => { const u = new URL(route.request().url()), h = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, x-nexa-code" };
  if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: h });
  if (u.pathname === "/verify") return route.fulfill({ status: 200, headers: { ...h, "content-type": "application/json" }, body: "{\"ok\":true}" });
  if (u.pathname === "/health") return route.fulfill({ status: 200, headers: { ...h, "content-type": "application/json" }, body: JSON.stringify({ ok: true, configured: true, provider: "gemini", model: "mock" }) });
  route.fulfill({ status: 200, headers: { ...h, "content-type": "text/plain" }, body: "# Answer\nA reply with **bold**, a [link](https://example.com) and `code`.\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```js\nconst x = 1;\n```" }); });
const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const views = ["home", "chat", "lab", "projects", "timeline", "portfolio", "vault", "notes", "write", "code", "study", "sum", "tr", "idea", "image", "video", "pdf", "library", "history", "prefs"];
const AUDIT = () => {
  const P = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const L = ({ r, g, b }) => { const f = (c) => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const CR = (a, b) => { let x = L(a), y = L(b); if (x < y) [x, y] = [y, x]; return (x + .05) / (y + .05); };
  const mix = (f, bg) => ({ r: f.r * f.a + bg.r * (1 - f.a), g: f.g * f.a + bg.g * (1 - f.a), b: f.b * f.a + bg.b * (1 - f.a) });
  const bgOf = (el) => { // list of possible backgrounds (gradient stops count as separate cases)
    let layers = [];
    for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== "none" && /gradient/.test(cs.backgroundImage)) { const st = [...cs.backgroundImage.matchAll(/rgba?\([^)]*\)/g)].map((m) => P(m[0])).filter((c) => c && c.a > .5); if (st.length) return st.map((c) => mix(c, { r: 128, g: 128, b: 128 })); }
      const c = P(cs.backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; } }
    let base = { r: 255, g: 255, b: 255 }; for (const c of layers.reverse()) base = mix(c, base); return [base]; };
  const bad = [], brown = new Set(), seen = new Set();
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || !el.getClientRects().length) continue;
    for (const k of ["color", "backgroundColor", "borderTopColor"]) { const c = P(cs[k]); if (!c || c.a < .3) continue; if (k === "borderTopColor" && cs.borderTopWidth === "0px") continue;
      const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b); if (mx - mn < 40) continue; let h; const d = mx - mn;
      if (mx === c.r) h = ((c.g - c.b) / d + 6) % 6; else if (mx === c.g) h = (c.b - c.r) / d + 2; else h = (c.r - c.g) / d + 4; h *= 60;
      if (h >= 12 && h <= 50 && !(c.r === 245 && c.g === 185 && c.b === 59)) brown.add(`${el.tagName.toLowerCase()}.${(el.className && el.className.baseVal === undefined ? el.className : "").toString().split(" ")[0]} ${k} ${cs[k]}`); }
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1); if (!own || el.closest("svg")) continue;
    const fg = P(cs.color); if (!fg || fg.a === 0) continue; const size = parseFloat(cs.fontSize), big = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700), need = big ? 3 : 4.5;
    for (const bg of bgOf(el)) { const f = fg.a < 1 ? mix(fg, bg) : fg, r = CR(f, bg); if (r < need) { const key = el.tagName + "." + (el.className || "") + cs.color + cs.backgroundColor; if (!seen.has(key)) { seen.add(key); bad.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]} "${el.textContent.trim().slice(0, 24)}" ${r.toFixed(2)} (${cs.color})`); } } }
  }
  return { bad, brown: [...brown] };
};
for (const theme of ["light", "dark"]) {
  await page.goto(base + "/#home"); await page.evaluate((t) => { const s = JSON.parse(localStorage.getItem("nexa.v5") || "{}"); s.theme = t; localStorage.setItem("nexa.v5", JSON.stringify(s)); }, theme); await page.reload(); await page.waitForSelector(".hero");
  await page.waitForTimeout(200); const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(`${theme}: page background is the blue palette`, theme === "light" ? bg === "rgb(242, 248, 253)" : bg === "rgb(11, 31, 51)", bg);
  const allBad = [], allBrown = new Set();
  for (const v of views) {
    await page.evaluate((x) => { location.hash = x; }, v); await page.waitForTimeout(250);
    if (v === "chat") { await page.fill("#inp", "show me a table"); await page.press("#inp", "Enter"); await page.waitForTimeout(700); }
    if (v === "notes") { await page.fill("#nvin", "# Biology\n## Cells\n- Nucleus\n- Membrane\n## Energy\n- Photosynthesis\n- Respiration"); await page.waitForTimeout(300); }
    if (v === "lab") { await page.fill("#main textarea", "A study planner app").catch(() => {}); }
    const r = await page.evaluate(AUDIT); r.bad.forEach((x) => allBad.push(`[${v}] ${x}`)); r.brown.forEach((x) => allBrown.add(x));
    if (SHOTS && ["home", "chat", "notes", "prefs", "projects"].includes(v)) await page.screenshot({ path: `${SHOTS}/${theme}-${v}.png` });
  }
  check(`${theme}: text contrast passes on every view`, allBad.length === 0, allBad.slice(0, 12).join(" | "));
  check(`${theme}: no leftover brown colours`, allBrown.size === 0, [...allBrown].slice(0, 8).join(" | "));
}
// theme switcher, browser bar colour, persistence
await page.goto(base + "/#prefs"); await page.reload(); await page.waitForSelector(".chip");
await page.click('[data-a="theme"][data-t="dark"]'); await page.waitForTimeout(100);
check("switcher: dark applied instantly with easing class", await page.evaluate(() => document.documentElement.dataset.theme === "dark" && document.documentElement.classList.contains("tt")));
await page.waitForTimeout(600);
check("switcher: easing class removed afterwards", await page.evaluate(() => !document.documentElement.classList.contains("tt")));
check("switcher: browser bar colour follows dark", await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].every((m) => m.content === "#0B1F33")));
await page.click('[data-a="theme"][data-t="light"]'); await page.waitForTimeout(500);
check("switcher: browser bar colour follows light", await page.evaluate(() => [...document.querySelectorAll('meta[name="theme-color"]')].every((m) => m.content === "#F2F8FD")));
await page.click('[data-a="theme"][data-t="dark"]'); await page.reload(); await page.waitForSelector(".hero,.chip");
check("switcher: choice survives reload", await page.evaluate(() => document.documentElement.dataset.theme === "dark"));
await page.click('[data-a="theme"][data-t="system"]').catch(async () => { await page.evaluate(() => { location.hash = "prefs"; }); await page.click('[data-a="theme"][data-t="system"]'); });
check("switcher: system removes the forced theme", await page.evaluate(() => !document.documentElement.dataset.theme));
const sysCtx = await b.newContext({ colorScheme: "dark", serviceWorkers: "block" }); await sysCtx.addInitScript(() => localStorage.setItem("nexa.code", "test-code-123")); const sp = await sysCtx.newPage(); await sp.goto(base + "/#home"); await sp.waitForTimeout(500);
check("system dark mode follows the device", await sp.evaluate(() => getComputedStyle(document.body).backgroundColor) === "rgb(11, 31, 51)");
await sysCtx.close();
// manifest + html
const man = JSON.parse(fs.readFileSync("public/manifest.webmanifest", "utf8")); check("manifest uses blue brand colours", man.background_color === "#F2F8FD" && man.theme_color === "#102A43", JSON.stringify([man.background_color, man.theme_color]));
// phone width
for (const theme of ["light", "dark"]) { const mc = await b.newContext({ viewport: { width: 375, height: 740 }, colorScheme: theme, serviceWorkers: "block" }); await mc.addInitScript((api) => { localStorage.setItem("nexa.api", api); localStorage.setItem("nexa.code", "test-code-123"); }, API); const mp = await mc.newPage();
  let over = []; for (const v of views) { await mp.goto(base + "/#" + v); await mp.waitForTimeout(250); const w = await mp.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (w > 1) over.push(v + ":" + w); if (SHOTS && ["home", "chat"].includes(v)) await mp.screenshot({ path: `${SHOTS}/m-${theme}-${v}.png` }); }
  check(`phone ${theme}: no horizontal overflow on any view`, over.length === 0, over.join(",")); await mc.close(); }
check("no page errors", errs.length === 0, errs.join(" | "));
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); srv.close(); process.exit(fail ? 1 : 0);
