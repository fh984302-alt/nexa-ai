// Checks the backend functions without calling any real AI or image service.
// Run with: node tests/api.test.mjs
import assert from "node:assert/strict";

const realFetch = globalThis.fetch;
let upstream = null;
let mode = "text"; // what the fake upstream does

const PNG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);

function sse(events) {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(c) {
      for (const e of events) c.enqueue(enc.encode(`event: x\ndata: ${JSON.stringify(e)}\n\n`));
      c.close();
    },
  });
}

globalThis.fetch = async (url, init = {}) => {
  upstream = { url: String(url), init, body: init.body ? JSON.parse(init.body) : null };
  if (String(url).includes("anthropic")) {
    if (mode === "401") return new Response(JSON.stringify({ error: { message: "invalid x-api-key" } }), { status: 401 });
    return new Response(
      sse([
        { type: "content_block_delta", delta: { type: "text_delta", text: "Hello" } },
        { type: "content_block_delta", delta: { type: "text_delta", text: " world" } },
        { type: "message_stop" },
      ]),
      { status: 200 }
    );
  }
  if (String(url).includes("pollinations")) {
    if (mode === "402") return new Response("no balance", { status: 402 });
    if (mode === "hd400" && /width=1536|height=1536|width=864|height=864/.test(String(url))) return new Response("bad size", { status: 400 });
    if (mode === "timeout") { const e = new Error("t"); e.name = "TimeoutError"; throw e; }
    return new Response(PNG, { status: 200, headers: { "content-type": "image/png" } });
  }
  if (String(url).includes("openai")) {
    return new Response(JSON.stringify({ data: [{ b64_json: Buffer.from(PNG).toString("base64") }] }), { status: 200 });
  }
  throw new Error("unexpected url " + url);
};

const { default: ai } = await import("../netlify/functions/ai.mjs");
const { default: image } = await import("../netlify/functions/image.mjs");
const { default: health } = await import("../netlify/functions/health.mjs");
const { sizeFor, PROVIDERS } = await import("../netlify/lib/image-providers.mjs");

const mk = (path, body, headers = {}) =>
  new Request("https://site.test" + path, { method: "POST", headers: { "content-type": "application/json", host: "site.test", ...headers }, body: JSON.stringify(body) });
let n = 0;
const ip = () => ({ "x-nf-client-connection-ip": "10.0.0." + ++n });
const callAi = (b, h) => ai(mk("/api/ai", b, { ...ip(), ...h }));
const callImg = (b, h) => image(mk("/api/image", b, { ...ip(), ...h }));
const okChat = { mode: "chat", messages: [{ role: "user", content: "Hi" }] };
const okImg = { prompt: "a lighthouse at sunrise", style: "Realistic", ratio: "16:9", quality: "standard", seed: 7 };

// ---------- text backend ----------
delete process.env.ANTHROPIC_API_KEY;
assert.equal((await callAi(okChat)).status, 503, "chat: missing key -> 503");

process.env.ANTHROPIC_API_KEY = "sk-test-secret";
let r = await callAi(okChat);
assert.equal(await r.text(), "Hello world");
assert.equal(upstream.init.headers["x-api-key"], "sk-test-secret");
assert.equal(upstream.body.stream, true);

// PDF mode builds a document block
const pdfB64 = Buffer.from("%PDF-1.4 test").toString("base64");
r = await callAi({ mode: "pdf", pdf: pdfB64, messages: [{ role: "user", content: "Summarize" }] });
assert.equal(r.status, 200);
await r.text();
const blocks = upstream.body.messages[0].content;
assert.equal(blocks[0].type, "document");
assert.equal(blocks[0].source.media_type, "application/pdf");
assert.equal(blocks[1].text, "Summarize");

const badPdf = [
  { mode: "pdf", messages: [{ role: "user", content: "x" }] },
  { mode: "pdf", pdf: Buffer.from("not a pdf").toString("base64"), messages: [{ role: "user", content: "x" }] },
  { mode: "pdf", pdf: "JVBERi" + "A".repeat(5400001), messages: [{ role: "user", content: "x" }] },
  { mode: "pdf", pdf: "JVBERi$$$", messages: [{ role: "user", content: "x" }] },
];
for (const b of badPdf) assert.equal((await callAi(b)).status, 400, "pdf validation");

// old SVG image mode is gone
assert.equal((await callAi({ mode: "image", messages: [{ role: "user", content: "x" }] })).status, 400);
for (const b of [{ mode: "chat", messages: [] }, { mode: "chat", messages: [{ role: "assistant", content: "x" }] }, { mode: "chat", messages: [{ role: "user", content: "x".repeat(25000) }] }, "nope"]) {
  assert.equal((await callAi(b)).status, 400);
}
assert.equal((await callAi(okChat, { origin: "https://evil.example" })).status, 403);
assert.equal((await callAi(okChat, { origin: "https://site.test" })).status, 200);
assert.equal((await ai(new Request("https://site.test/api/ai"))).status, 405);

// ---------- image backend ----------
delete process.env.POLLINATIONS_API_KEY;
assert.equal((await callImg(okImg)).status, 503, "image: missing key -> 503");
let h = await (await health()).json();
assert.deepEqual([h.configured, h.image, h.imageProvider], [true, false, "Pollinations"]);

process.env.POLLINATIONS_API_KEY = "sk_poll_secret";
r = await callImg(okImg);
assert.equal(r.status, 200);
assert.equal(r.headers.get("content-type"), "image/png");
assert.equal(r.headers.get("x-nexa-seed"), "7");
assert.equal(r.headers.get("x-nexa-provider"), "Pollinations");
assert.equal(r.headers.get("x-nexa-size"), "1024x576");
assert.deepEqual(new Uint8Array(await r.arrayBuffer()), PNG, "image bytes pass through");
assert.ok(upstream.url.startsWith("https://gen.pollinations.ai/image/"));
assert.ok(upstream.url.includes("width=1024") && upstream.url.includes("height=576") && upstream.url.includes("seed=7"));
assert.ok(decodeURIComponent(upstream.url).includes("photorealistic"), "style words added");
assert.equal(upstream.init.headers.Authorization, "Bearer sk_poll_secret");
assert.ok(!upstream.url.includes("sk_poll_secret"), "key is never in the URL");

assert.equal((await (await health()).json()).image, true);

// HD size, and HD falls back to Standard when refused
r = await callImg({ ...okImg, ratio: "1:1", quality: "hd" });
assert.equal(r.headers.get("x-nexa-size"), "1536x1536");
mode = "hd400";
r = await callImg({ ...okImg, ratio: "1:1", quality: "hd" });
assert.equal(r.status, 200);
assert.equal(r.headers.get("x-nexa-size"), "1024x1024", "HD falls back to Standard");
mode = "text";

// validation
for (const b of [{ ...okImg, prompt: "ab" }, { ...okImg, prompt: "x".repeat(1300) }, { ...okImg, style: "Nope" }, { ...okImg, ratio: "5:1" }, "x"]) {
  assert.equal((await callImg(b)).status, 400, "image validation");
}
assert.equal((await callImg(okImg, { origin: "https://evil.example" })).status, 403);

// provider errors become friendly messages
mode = "402";
r = await callImg(okImg);
assert.equal(r.status, 503);
const msg = (await r.json()).error;
assert.ok(/credit/i.test(msg) && !msg.includes("sk_poll_secret"));
mode = "timeout";
assert.equal((await callImg(okImg)).status, 504);
mode = "text";

// rate limit
let last;
for (let i = 0; i < 12; i++) last = await image(mk("/api/image", okImg, { "x-nf-client-connection-ip": "9.9.9.9" }));
assert.equal(last.status, 429);

// the provider can be switched without touching the page
process.env.NEXA_IMAGE_PROVIDER = "openai";
assert.equal((await callImg(okImg)).status, 503, "openai without key");
process.env.OPENAI_API_KEY = "sk-openai-test";
r = await callImg(okImg);
assert.equal(r.status, 200);
assert.equal(r.headers.get("x-nexa-provider"), "OpenAI");
assert.equal(upstream.body.size, "1536x1024");
process.env.NEXA_IMAGE_PROVIDER = "unknown";
assert.equal((await callImg(okImg)).status, 503);
delete process.env.NEXA_IMAGE_PROVIDER;

// sizes are multiples of 16
for (const q of ["standard", "hd"]) for (const k of ["1:1", "16:9", "9:16", "4:3", "3:4", "3:2", "2:3"]) {
  const s = sizeFor(k, q);
  assert.ok(s.width % 16 === 0 && s.height % 16 === 0, `${k} ${q} ${s.width}x${s.height}`);
}
assert.deepEqual(Object.keys(PROVIDERS).sort(), ["openai", "pollinations"]);

// upstream chat error is friendly and hides the key
mode = "401";
r = await callAi(okChat);
assert.equal(r.status, 503);
assert.ok(!(await r.text()).includes("sk-test-secret"));

globalThis.fetch = realFetch;
console.log("All backend checks passed.");
