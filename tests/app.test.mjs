import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
const config = await readFile(new URL("../netlify.toml", import.meta.url), "utf8");

for (const feature of ["Image prompt studio", "Video storyboard", "PDF assistant"]) {
  assert.ok(app.includes(feature), `Missing app feature: ${feature}`);
}
for (const view of ["V.image =", "V.video =", "V.pdf ="]) {
  assert.ok(app.includes(view), `Missing view: ${view}`);
}
assert.ok(app.includes("async function runImagePrompt()"), "Local image prompt action missing");
assert.ok(app.includes("async function extractPdfText(file)"), "Local PDF text extraction missing");
assert.ok(app.includes("pdfjs-dist@4.10.38"), "PDF.js parser is not configured");
assert.ok(app.includes("const r = await assistantRequest([{ role: \"user\", content: prompt }], () => {}, () => {}, TOOLSYS, 1600, 0.35);"), "Video production plan must use cloud AI with offline fallback");
assert.ok(app.includes("async function assistantRequest("), "Shared cloud-first AI router missing");
assert.ok(app.includes("Cloud AI is not connected yet. Nexa AI must be deployed on Netlify"), "Missing actionable cloud setup error");
assert.ok(app.includes("function videoSrt()"), "Subtitle export helper missing");
assert.ok(app.includes("function videoShotlist()"), "Shot-list export helper missing");
assert.ok(app.includes("function videoNarration()"), "Narration export helper missing");
assert.ok(app.includes("thumbnailPrompt"), "Thumbnail prompt generation missing");
assert.ok(app.includes("data-a=\"vthumb\""), "Thumbnail prompt copy action missing");
assert.ok(app.includes("data-a=\"vshots\""), "Shot-list download action missing");
assert.ok(app.includes("data-a=\"vmd\""), "Production plan export action missing");
assert.ok(app.includes("data-a=\"vsrt\""), "Subtitle export action missing");
assert.ok(app.includes("https://studio.youtube.com/"), "YouTube Studio link missing");
assert.ok(app.includes("const r = await assistantRequest([{ role: \"user\", content: prompt }], (x) => {"), "PDF analysis must use cloud AI with offline fallback");
assert.ok(!app.includes("if (!S.localReady) return toast(\"Set up the free on-device AI first.\");"), "Cloud tools must not be blocked until the local model is downloaded");
assert.ok(worker.includes('const V = "nexa-v15"'), "Service worker cache version must be bumped for this release");
assert.ok(config.includes("worker-src 'self' blob: https://cdn.jsdelivr.net;"), "PDF.js worker CDN must be allowed by CSP");

console.log("Nexa AI app feature and local-processing checks passed.");
