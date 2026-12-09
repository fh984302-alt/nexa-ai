import assert from "node:assert/strict";
import handler from "../netlify/functions/ai.mjs";

const savedKey = process.env.GEMINI_API_KEY;
const savedFetch = globalThis.fetch;
const request = (body, method = "POST") => new Request("https://nexa.test/api/ai", {
  method,
  headers: { "Content-Type": "application/json" },
  ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) })
});

try {
  delete process.env.GEMINI_API_KEY;
  assert.equal((await handler(request(undefined, "GET"))).status, 405);
  assert.equal((await handler(request({ messages: [{ role: "user", content: "Hi" }] }))).status, 503);
  process.env.GEMINI_API_KEY = "test-secret";

  let calledUrl = "";
  let calledOptions;
  globalThis.fetch = async (url, options) => {
    calledUrl = String(url);
    calledOptions = options;
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: "Hello from Nexa." }] } }]
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  const ok = await handler(request({ messages: [
    { role: "user", content: "Hi" },
    { role: "assistant", content: "Hello" },
    { role: "user", content: "Reply in Roman Urdu." }
  ] }));
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), "Hello from Nexa.");
  assert.match(calledUrl, /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(calledOptions.headers["x-goog-api-key"], "test-secret");
  const sent = JSON.parse(calledOptions.body);
  assert.equal(sent.contents[1].role, "model");
  assert.equal(sent.contents[2].role, "user");
  assert.ok(sent.system_instruction.parts[0].text.includes("Roman Urdu"));

  globalThis.fetch = async () => new Response(JSON.stringify({
    error: { message: "Rate limit reached." }
  }), { status: 429, headers: { "Content-Type": "application/json" } });
  const limited = await handler(request({ messages: [{ role: "user", content: "Hi" }] }));
  assert.equal(limited.status, 429);
  assert.equal(await limited.text(), "Rate limit reached.");

  const invalid = await handler(request("{bad json"));
  assert.equal(invalid.status, 400);
  const empty = await handler(request({ messages: [] }));
  assert.equal(empty.status, 400);
} finally {
  globalThis.fetch = savedFetch;
  if (savedKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = savedKey;
}

console.log("Nexa AI cloud function tests passed.");
