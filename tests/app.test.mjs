import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
const worker = await readFile(new URL("../public/sw.js", import.meta.url), "utf8");
const config = await readFile(new URL("../public/index.html", import.meta.url), "utf8");

for (const feature of ["Image prompt studio", "Video storyboard", "PDF assistant"]) {
  assert.ok(app.includes(feature), `Missing app feature: ${feature}`);
}
for (const view of ["V.image =", "V.video =", "V.pdf ="]) {
  assert.ok(app.includes(view), `Missing view: ${view}`);
}
assert.ok(app.includes("async function localStream("), "On-device model runner missing");
assert.ok(app.includes("async function assistantRequest("), "Shared on-device AI router missing");
assert.ok(app.includes("function chatEngine() { return cloudOk()"), "Chat must prefer the online AI");
assert.ok(app.includes("Download the optional offline AI model once while connected."), "Missing local model setup guidance");
assert.ok(!app.includes("/api/ai"), "The old Netlify endpoint must not be called");
assert.ok(!/(AIza|sk-ant|gsk_)[A-Za-z0-9_-]{10,}/.test(app), "No API key may appear in app code");
assert.ok(app.includes("async function runImagePrompt()"), "Image prompt action missing");
assert.ok(app.includes("async function extractPdfText(file)"), "PDF text extraction missing");
assert.ok(app.includes("pdfjs-dist@4.10.38"), "PDF.js parser is not configured");
assert.ok(app.includes("function videoSrt()"), "Subtitle export helper missing");
assert.ok(app.includes("function videoShotlist()"), "Shot-list export helper missing");
assert.ok(app.includes("function videoNarration()"), "Narration export helper missing");
assert.ok(app.includes("thumbnailPrompt"), "Thumbnail prompt generation missing");
assert.ok(app.includes("data-a=\"vthumb\""), "Thumbnail prompt copy action missing");
assert.ok(app.includes("data-a=\"vshots\""), "Shot-list download action missing");
assert.ok(app.includes("data-a=\"vmd\""), "Production plan export action missing");
assert.ok(app.includes("data-a=\"vsrt\""), "Subtitle export action missing");
assert.ok(app.includes("https://studio.youtube.com/"), "YouTube Studio link missing");
assert.ok(worker.includes('const V = "nexa-v24"'), "Service worker cache version must be bumped");
assert.ok(worker.includes('k.startsWith("nexa-") && k !== V'), "Service worker updates must never delete the downloaded AI model cache");
assert.ok(config.includes("worker-src 'self' blob: https://cdn.jsdelivr.net;"), "PDF.js worker CDN must be allowed by CSP");

console.log("Nexa AI on-device app checks passed.");
