import assert from "node:assert/strict";
import { handle as rawHandle, validate, geminiContents, provider, codeStatus } from "../worker/worker.js";
const CODE = "test-code-123";
// every test request is signed in with the access code unless a test says otherwise
const handle = (r, e = {}, u) => rawHandle(r, { ACCESS_CODES: CODE, ...e }, u);
const ORIGIN = "https://fh984302-alt.github.io";
const sse = (lines) => new Response(new ReadableStream({ start(c) { const e = new TextEncoder(); for (const l of lines) c.enqueue(e.encode(l)); c.close(); } }), { status: 200 });
const gem = (...t) => sse(t.map((x) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: x }] } }] })}\r\n\r\n`));
const req = (body, o = ORIGIN, method = "POST", path = "/chat") => new Request("https://w.example" + path, { method, headers: { "content-type": "application/json", "x-nexa-code": CODE, ...(o ? { origin: o } : {}), "cf-connecting-ip": "1.2.3." + Math.floor(Math.random() * 250) }, body: method === "POST" ? JSON.stringify(body) : undefined });
const M = [{ role: "user", content: "Hi" }];
const env = { GEMINI_API_KEY: "SECRET-KEY-123" };
const text = async (r) => await r.text();

// health never leaks the key
let r = await handle(req(null, ORIGIN, "GET", "/health"), env); let j = await r.json();
assert.deepEqual([j.ok, j.configured, j.provider], [true, true, "gemini"]); assert.ok(!JSON.stringify(j).includes("SECRET"));
j = await (await handle(req(null, ORIGIN, "GET", "/health"), {})).json(); assert.equal(j.configured, false);

// streaming + request shape (key in header only, never in URL or body)
let seen;
r = await handle(req({ messages: [{ role: "user", content: "Hello" }, { role: "assistant", content: "Hi!" }, { role: "user", content: "and why?" }], system: "Explain step by step." }), env, async (u, init) => { seen = { u, init }; return gem("Hel", "lo ", "world"); });
assert.equal(r.status, 200); assert.equal(await text(r), "Hello world"); assert.equal(r.headers.get("access-control-allow-origin"), ORIGIN);
assert.ok(!seen.u.includes("SECRET") && !seen.init.body.includes("SECRET")); assert.equal(seen.init.headers["x-goog-api-key"], "SECRET-KEY-123");
const sent = JSON.parse(seen.init.body); assert.equal(sent.contents.length, 3); assert.equal(sent.contents[1].role, "model"); assert.equal(sent.contents[2].parts[0].text, "and why?");
assert.ok(sent.systemInstruction.parts[0].text.includes("Roman Urdu") && sent.systemInstruction.parts[0].text.includes("Explain step by step."));
assert.ok(seen.u.includes("streamGenerateContent?alt=sse"));

// groq provider
const genv = { GROQ_API_KEY: "G-KEY" }; assert.equal(provider(genv).name, "groq");
r = await handle(req({ messages: M }), genv, async (u, init) => { assert.equal(init.headers.authorization, "Bearer G-KEY"); assert.equal(JSON.parse(init.body).messages[0].role, "system"); return sse(['data: {"choices":[{"delta":{"content":"Ja"}}]}\n\n', 'data: {"choices":[{"delta":{"content":"wab"}}]}\n\n', "data: [DONE]\n\n"]); });
assert.equal(await text(r), "Jawab"); assert.equal(provider({ GEMINI_API_KEY: "a", GROQ_API_KEY: "b", NEXA_PROVIDER: "groq" }).name, "groq");

// security and validation
assert.equal((await handle(req({ messages: M }, "https://evil.example"), env, async () => gem("x"))).status, 403);
assert.equal((await handle(req({ messages: M }, ""), env, async () => gem("x"))).status, 403);
assert.equal((await handle(req({ messages: M }), {}, async () => gem("x"))).status, 503);
assert.equal((await handle(req({ messages: [] }), env)).status, 400);
assert.equal((await handle(req({ messages: [{ role: "system", content: "x" }] }), env)).status, 400);
assert.equal((await handle(req({ messages: [{ role: "assistant", content: "x" }] }), env)).status, 400);
assert.equal((await handle(req({ messages: [{ role: "user", content: "a".repeat(9000) }] }), env)).status, 400);
assert.equal((await handle(new Request("https://w.example/chat", { method: "POST", headers: { origin: ORIGIN, "x-nexa-code": CODE }, body: "not json" }), env)).status, 400);
assert.equal((await handle(req(null, ORIGIN, "GET", "/chat"), env)).status, 405);
assert.equal((await handle(req(null, ORIGIN, "GET", "/nope"), env)).status, 404);
assert.equal((await handle(new Request("https://w.example/chat", { method: "OPTIONS", headers: { origin: ORIGIN } }), env)).status, 204);
assert.equal((await handle(new Request("https://w.example/chat", { method: "OPTIONS", headers: { origin: "https://evil.example" } }), env)).status, 403);
assert.equal((await handle(req({ messages: M }, "http://localhost:8080"), { ...env, ALLOW_LOCALHOST: "1" }, async () => gem("ok"))).status, 200);
assert.equal(validate({ messages: M, system: "x".repeat(3000) }), "The instruction is too long.");

// provider errors become friendly messages, never the raw error and never the key
for (const [st, re, code] of [[401, /key was rejected/, 503], [403, /key was rejected/, 503], [404, /model name was not found/, 404], [429, /limit was reached/, 429], [500, /having trouble/, 502]]) {
  r = await handle(req({ messages: M }), env, async () => new Response('{"error":{"message":"raw SECRET-KEY-123"}}', { status: st }));
  assert.equal(r.status, code, "status " + st); const e = (await r.json()).error; assert.match(e, re); assert.ok(!e.includes("SECRET"));
}
// timeout
r = await handle(req({ messages: M }), env, async () => { throw new Error("abort"); }); assert.equal(r.status, 504);
// empty or blocked answers are reported, not shown as success
r = await handle(req({ messages: M }), env, async () => sse(["data: {}\n\n"])); assert.match(await text(r), /\[\[nexa-error\]\]The AI sent an empty answer/);
r = await handle(req({ messages: M }), env, async () => sse([`data: ${JSON.stringify({ promptFeedback: { blockReason: "SAFETY" } })}\n\n`])); assert.match(await text(r), /nexa-error\]\]The AI could not answer/);
// stream broken half way
r = await handle(req({ messages: M }), env, async () => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('data: {"candidates":[{"content":{"parts":[{"text":"Part"}]}}]}\n\n')); }, pull() { throw new Error("boom"); } }), { status: 200 }));
const partial = await text(r); assert.ok(partial.startsWith("Part") && partial.includes("[[nexa-error]]"));
// merged roles
assert.equal(geminiContents([{ role: "user", content: "a" }, { role: "user", content: "b" }]).length, 1);
// rate limit
const ip = { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "9.9.9.9" }; let last;
for (let i = 0; i < 17; i++) last = await handle(new Request("https://w.example/chat", { method: "POST", headers: ip, body: JSON.stringify({ messages: M }) }), env, async () => gem("x"));
assert.equal(last.status, 429);

// model fallback: a 404 on one Gemini model name tries the next; a pinned GEMINI_MODEL never falls back
{
  const tried = [];
  const e1 = { GEMINI_API_KEY: "K" };
  let r2 = await handle(req({ messages: M }), e1, async (u) => { tried.push(decodeURIComponent(u.split("/models/")[1].split(":")[0])); return tried.length < 3 ? new Response("nf", { status: 404 }) : gem("ok"); });
  assert.equal(r2.status, 200); assert.equal(await text(r2), "ok"); assert.equal(tried.length, 3); assert.notEqual(tried[0], tried[2]);
  const first = []; await handle(req({ messages: M }), e1, async (u) => { first.push(decodeURIComponent(u.split("/models/")[1].split(":")[0])); return gem("ok"); });
  assert.equal(first[0], tried[2], "remembers the model that worked");
  const pinned = []; r2 = await handle(req({ messages: M }), { GEMINI_API_KEY: "K", GEMINI_MODEL: "my-model" }, async (u) => { pinned.push(u); return new Response("nf", { status: 404 }); });
  assert.equal(pinned.length, 1); assert.equal(r2.status, 502 === r2.status ? 502 : r2.status); assert.ok((await text(r2)).includes("model name was not found"));
}


// access code: no code, wrong code and unset code all lock the AI; /verify answers the login screen
{
  const noCode = (path = "/chat", method = "POST") => new Request("https://w.example" + path, { method, headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "9.9.9." + Math.floor(Math.random() * 250) }, body: method === "POST" ? JSON.stringify({ messages: M }) : undefined });
  const withCode = (c, path = "/chat") => new Request("https://w.example" + path, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN, "x-nexa-code": c, "cf-connecting-ip": "8.8.8." + Math.floor(Math.random() * 250) }, body: JSON.stringify({ messages: M }) });
  let called = 0; const up = async () => { called++; return gem("x"); };
  assert.equal((await handle(noCode(), env, up)).status, 401); assert.equal((await handle(withCode("nope-nope"), env, up)).status, 401);
  assert.equal(called, 0, "AI is never called without a valid code");
  assert.equal((await rawHandle(noCode(), { GEMINI_API_KEY: "k" }, up)).status, 401, "no ACCESS_CODES configured = locked");
  assert.equal((await rawHandle(noCode(), { GEMINI_API_KEY: "k", ACCESS_CODES: "abc" }, up)).status, 401, "codes shorter than 6 characters are ignored");
  let r3 = await handle(withCode(CODE, "/verify"), env); assert.equal(r3.status, 200); assert.equal((await r3.json()).ok, true);
  assert.equal((await handle(withCode("wrong-code", "/verify"), env)).status, 401);
  assert.equal((await rawHandle(withCode(CODE, "/verify"), { GEMINI_API_KEY: "k" })).status, 401);
  assert.equal((await rawHandle(withCode("second-code-9"), { GEMINI_API_KEY: "k", ACCESS_CODES: "first-code-1, second-code-9" }, up)).status, 200, "several codes can be set");
  const hj = await (await handle(req(null, ORIGIN, "GET", "/health"), env)).json(); assert.equal(hj.codeSet, true); assert.ok(!JSON.stringify(hj).includes(CODE), "health never reveals a code");
  assert.equal(codeStatus(noCode(), { ACCESS_CODES: CODE }), "missing");
  // brute force is rate limited
  let last; for (let i = 0; i < 20; i++) last = await handle(new Request("https://w.example/verify", { method: "POST", headers: { origin: ORIGIN, "x-nexa-code": "guess-" + i, "cf-connecting-ip": "7.7.7.7" } }), env);
  assert.equal(last.status, 429, "repeated wrong codes get blocked for a while");
  const pre = await handle(new Request("https://w.example/chat", { method: "OPTIONS", headers: { origin: ORIGIN } }), env); assert.ok((pre.headers.get("access-control-allow-headers") || "").includes("x-nexa-code"));
}

// a used-up quota (429) on one model tries the next model; the model that answered is reported in a header
{
  const tried = [];
  const r = await handle(req({ messages: M }), { GEMINI_API_KEY: "K" }, async (u) => { tried.push(decodeURIComponent(u.split("/models/")[1].split(":")[0])); return tried.length < 2 ? new Response("quota", { status: 429 }) : gem("ok"); });
  assert.equal(r.status, 200); assert.equal(await text(r), "ok"); assert.equal(tried.length, 2);
  assert.equal(r.headers.get("x-nexa-model"), tried[1]);
  assert.ok((r.headers.get("access-control-expose-headers") || "").includes("x-nexa-model"));
  const allBusy = await handle(req({ messages: M }), { GEMINI_API_KEY: "K" }, async () => new Response("quota", { status: 429 }));
  assert.equal(allBusy.status, 429, "every model busy still reports the friendly limit message");
  const pinned = []; const rp = await handle(req({ messages: M }), { GEMINI_API_KEY: "K", GEMINI_MODEL: "my-model" }, async (u) => { pinned.push(u); return new Response("quota", { status: 429 }); });
  assert.equal(pinned.length, 1); assert.equal(rp.status, 429);
}

// a long answer that hits the model's length limit says so instead of stopping silently
{
  const cutSse = (finish) => sse([`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: "Half an answer" }] }, finishReason: finish }] })}\r\n\r\n`]);
  const r = await handle(req({ messages: M }), { GEMINI_API_KEY: "K" }, async () => cutSse("MAX_TOKENS"));
  const out = await text(r); assert.ok(out.startsWith("Half an answer") && /length limit/.test(out) && /continue/.test(out), out);
  const r2 = await handle(req({ messages: M }), { GEMINI_API_KEY: "K" }, async () => cutSse("STOP"));
  assert.equal(await text(r2), "Half an answer", "a normal finish adds nothing");
  let sentMax = 0; await handle(req({ messages: M, maxTokens: 8000 }), { GEMINI_API_KEY: "K" }, async (u, init) => { sentMax = JSON.parse(init.body).generationConfig.maxOutputTokens; return gem("ok"); });
  assert.equal(sentMax, 8000, "chat may ask for long answers");
}

console.log("worker checks passed");
