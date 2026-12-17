// Nexa AI backend: a small Cloudflare Worker that keeps the AI provider key secret.
// GitHub Pages serves the website; this Worker is the only place that holds the key.
// Providers: Google Gemini (GEMINI_API_KEY) or Groq (GROQ_API_KEY). No dependencies.

const DEFAULT_ORIGINS = ["https://fh984302-alt.github.io"];
const MARK = "\n[[nexa-error]]";
const LIMITS = { messages: 40, perMessage: 8000, total: 40000, system: 2000, rpm: 15 };

const PERSONA = [
  "You are Nexa AI, a knowledgeable, friendly and honest assistant.",
  "Reply in the language the user writes in: English, Urdu or Roman Urdu. If the user asks for a language, use it.",
  "Give complete, useful answers. Explain hard ideas step by step with a simple example. Do not give one-line answers unless the user asks for a short one.",
  "Use Markdown: short headings, lists, tables when comparing things, and fenced code blocks for code.",
  "Write formulas in plain text such as H2O and CO2. Do not use LaTeX or dollar signs for maths.",
  "Use the earlier messages in the conversation to understand follow-up questions.",
  "If you are not sure, say so. Never invent facts, sources or quotes.",
].join(" ");

const buckets = new Map();
function limited(ip, now = Date.now()) {
  const b = (buckets.get(ip) || []).filter((t) => now - t < 60000);
  b.push(now);
  buckets.set(ip, b);
  if (buckets.size > 5000) for (const [k, v] of buckets) if (!v.some((t) => now - t < 60000)) buckets.delete(k);
  return b.length > LIMITS.rpm;
}

const origins = (env) => (env.ALLOWED_ORIGINS ? String(env.ALLOWED_ORIGINS).split(",").map((s) => s.trim()).filter(Boolean) : DEFAULT_ORIGINS);
function originOk(origin, env) {
  if (!origin) return false;
  if (origins(env).includes(origin)) return true;
  return env.ALLOW_LOCALHOST === "1" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}
function cors(origin, env) {
  return originOk(origin, env)
    ? { "access-control-allow-origin": origin, vary: "Origin", "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "content-type, x-nexa-code, authorization, x-nexa-guest", "access-control-expose-headers": "x-nexa-model", "access-control-max-age": "86400" }
    : { vary: "Origin" };
}
const reply = (status, error, headers = {}) => new Response(JSON.stringify({ error }), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });

// Google renames and retires models often. If GEMINI_MODEL is not set, the Worker tries these in order
// and remembers the first one that works. Names come from ai.google.dev/gemini-api/docs/models.
const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash"];
let goodModel = "";

export function provider(env) {
  const want = String(env.NEXA_PROVIDER || "").toLowerCase();
  if ((want === "groq" || !env.GEMINI_API_KEY) && env.GROQ_API_KEY) return { name: "groq", key: env.GROQ_API_KEY, model: env.GROQ_MODEL || "llama-3.3-70b-versatile" };
  if (env.GEMINI_API_KEY) return { name: "gemini", key: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || GEMINI_MODELS[0], fallbacks: env.GEMINI_MODEL ? [] : GEMINI_MODELS.slice(1) };
  return null;
}

export function validate(body) {
  if (!body || typeof body !== "object" || !Array.isArray(body.messages)) return "Send a JSON body with a messages list.";
  const m = body.messages;
  if (!m.length) return "Write a message first.";
  if (m.length > LIMITS.messages) return "This conversation is too long. Start a new chat.";
  let total = 0;
  for (const x of m) {
    if (!x || (x.role !== "user" && x.role !== "assistant") || typeof x.content !== "string") return "Each message needs a role (user or assistant) and text.";
    if (x.content.length > LIMITS.perMessage) return "One message is too long. Shorten it and try again.";
    total += x.content.length;
  }
  if (total > LIMITS.total) return "This conversation is too long. Start a new chat.";
  if (m[m.length - 1].role !== "user") return "The last message must come from the user.";
  if (!m[m.length - 1].content.trim()) return "Write a message first.";
  if (body.system != null && (typeof body.system !== "string" || body.system.length > LIMITS.system)) return "The instruction is too long.";
  return "";
}

const clamp = (n, lo, hi, d) => (Number.isFinite(Number(n)) ? Math.min(hi, Math.max(lo, Number(n))) : d);

// Gemini wants alternating "user" and "model" turns, so neighbours with the same role are merged.
export function geminiContents(messages) {
  const out = [];
  for (const x of messages) {
    const role = x.role === "assistant" ? "model" : "user";
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].parts[0].text += "\n\n" + x.content;
    else out.push({ role, parts: [{ text: x.content }] });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

function friendly(status, provider) {
  if (status === 400) return "The AI could not understand that request. Try rephrasing it.";
  if (status === 401 || status === 403) return "The AI key was rejected. The site owner should check the key in the Worker settings.";
  if (status === 404) return "The AI model name was not found. The site owner should check the model setting.";
  if (status === 429) return "The free AI limit was reached for now. Please wait a minute and try again, or try again tomorrow.";
  if (status >= 500) return `The AI service (${provider}) is having trouble. Please try again in a moment.`;
  return "The AI service returned an unexpected error. Please try again.";
}

function upstreamRequest(p, body, system, max, temp) {
  if (p.name === "gemini") {
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(p.model)}:streamGenerateContent?alt=sse`,
      init: { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": p.key }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: geminiContents(body.messages), generationConfig: { maxOutputTokens: max, temperature: temp } }) },
    };
  }
  return {
    url: "https://api.groq.com/openai/v1/chat/completions",
    init: { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + p.key }, body: JSON.stringify({ model: p.model, stream: true, max_tokens: max, temperature: temp, messages: [{ role: "system", content: system }, ...body.messages.map((x) => ({ role: x.role, content: x.content }))] }) },
  };
}

// Reads the provider's server-sent events and writes plain text chunks.
function textStream(up, p) {
  const enc = new TextEncoder(), dec = new TextDecoder();
  return new ReadableStream({
    async start(c) {
      const rd = up.body.getReader();
      let buf = "", sent = false, blocked = "", cut = false;
      const take = (line) => {
        if (!line.startsWith("data:")) return;
        const d = line.slice(5).trim();
        if (!d || d === "[DONE]") return;
        let j; try { j = JSON.parse(d); } catch { return; }
        let t = "";
        if (p.name === "gemini") {
          const cand = j.candidates && j.candidates[0];
          if (cand && cand.content && cand.content.parts) t = cand.content.parts.map((x) => x.text || "").join("");
          if (j.promptFeedback && j.promptFeedback.blockReason) blocked = "The AI could not answer that request.";
          if (cand && cand.finishReason === "SAFETY") blocked = "The AI stopped because the answer was blocked by its safety rules.";
          if (cand && cand.finishReason === "MAX_TOKENS") cut = true;
        } else {
          t = (j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) || "";
          if (j.choices && j.choices[0] && j.choices[0].finish_reason === "length") cut = true;
        }
        if (t) { sent = true; c.enqueue(enc.encode(t)); }
      };
      try {
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n")) >= 0) { take(buf.slice(0, i).replace(/\r$/, "")); buf = buf.slice(i + 1); }
        }
        if (buf) take(buf.replace(/\r$/, ""));
        if (!sent) c.enqueue(enc.encode(MARK + (blocked || (cut ? "The AI reached its length limit before it could write an answer. Please try a shorter question." : "The AI sent an empty answer. Please try again."))));
        else if (blocked) c.enqueue(enc.encode(MARK + blocked));
        else if (cut) c.enqueue(enc.encode("\n\n_The answer reached its length limit. Type \"continue\" to get the rest._"));
      } catch {
        c.enqueue(enc.encode(MARK + "The connection to the AI was interrupted. Please try again."));
      }
      c.close();
    },
  });
}

// Access codes: ACCESS_CODES is a Worker Secret, comma separated. Nobody can use the AI without one.
export const codeList = (env) => String(env.ACCESS_CODES || "").split(",").map((c) => c.trim()).filter((c) => c.length >= 6);
function sameText(a, b) { // constant-time compare
  if (typeof a !== "string" || typeof b !== "string") return false;
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
export function codeStatus(req, env) { // "unset" | "missing" | "bad" | "ok"
  const list = codeList(env); if (!list.length) return "unset";
  const given = (req.headers.get("x-nexa-code") || "").trim(); if (!given) return "missing";
  let ok = false; for (const c of list) if (sameText(given, c)) ok = true;
  return ok ? "ok" : "bad";
}
// Google sign-in: the app sends a Firebase ID token. We verify its signature and claims here, then check the email list.
const JWK_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let jwks = [], jwksExp = 0, jwksAt = 0;
export function resetKeys() { jwks = []; jwksExp = 0; jwksAt = 0; }
export const emailList = (env) => String(env.ALLOWED_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter((e) => e.includes("@"));
function unb64(str) { let t = str.replace(/-/g, "+").replace(/_/g, "/"); while (t.length % 4) t += "="; const b = atob(t), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
async function getKeys(upstream, now, force) {
  if (!force && jwks.length && now < jwksExp) return jwks;
  if (force && now - jwksAt < 60000) return jwks; // do not let random tokens make us refetch all the time
  const r = await upstream(JWK_URL); if (!r.ok) throw new Error("jwks");
  const j = await r.json(), cc = /max-age=(\d+)/.exec(r.headers.get("cache-control") || "");
  jwks = Array.isArray(j.keys) ? j.keys : []; jwksAt = now; jwksExp = now + (cc ? Number(cc[1]) : 3600) * 1000;
  return jwks;
}
// -> { ok:true, email } | { ok:false } | { ok:false, down:true }
export async function verifyGoogleToken(token, env, upstream = fetch, now = Date.now()) {
  try {
    const parts = String(token).split("."); if (parts.length !== 3) return { ok: false };
    const dec = new TextDecoder(), head = JSON.parse(dec.decode(unb64(parts[0]))), pay = JSON.parse(dec.decode(unb64(parts[1])));
    if (head.alg !== "RS256" || !head.kid) return { ok: false };
    let jwk;
    try { jwk = (await getKeys(upstream, now, false)).find((k) => k.kid === head.kid); if (!jwk) jwk = (await getKeys(upstream, now, true)).find((k) => k.kid === head.kid); }
    catch { return { ok: false, down: true }; }
    if (!jwk) return { ok: false };
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1])))) return { ok: false };
    const pid = String(env.FIREBASE_PROJECT_ID || "nexa-ai-ebedd"), t = Math.floor(now / 1000);
    if (pay.aud !== pid || pay.iss !== "https://securetoken.google.com/" + pid) return { ok: false };
    if (!(pay.exp > t) || !(pay.iat <= t + 60) || !pay.sub) return { ok: false };
    const email = String(pay.email || "").toLowerCase();
    if (!email || pay.email_verified !== true) return { ok: false };
    return { ok: true, email };
  } catch { return { ok: false }; }
}
// "unset" | "missing" | "bad" | "forbidden" | "down" | "ok"  (Google token if sent, otherwise the access code)
export async function authStatus(req, env, upstream, now) {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization") || "");
  if (m) {
    const emails = emailList(env); // empty list = open to every verified Google account; a list = only those emails
    const r = await verifyGoogleToken(m[1], env, upstream, now);
    if (r.down) return "down";
    if (!r.ok) return "bad";
    return !emails.length || emails.includes(r.email) ? "ok" : "forbidden";
  }
  if (req.headers.get("x-nexa-guest") === "1") return String(env.GUEST_ACCESS || "on").toLowerCase() === "off" ? "missing" : "ok"; // guests share the same per-IP rate limit; set GUEST_ACCESS=off in Cloudflare to require Google
  return codeList(env).length ? codeStatus(req, env) : "missing"; // access codes only work if the owner still sets ACCESS_CODES (off by default)
}
function authReply(cs, h, ip) { // null when allowed
  if (cs === "ok") return null;
  if (cs === "unset") return reply(503, "Sign-in is not set up yet. The owner needs to add ALLOWED_EMAILS or ACCESS_CODES in Cloudflare.", h);
  if (cs === "down") return reply(502, "Could not check your Google sign-in right now. Please try again in a moment.", h);
  if (limited("v:" + ip)) return reply(429, "Too many attempts. Please wait a minute and try again.", { ...h, "retry-after": "30" });
  if (cs === "forbidden") return reply(403, "This Google account is not allowed to use Nexa AI.", h);
  return reply(401, "Please sign in to use Nexa AI.", h);
}
export async function handle(req, env = {}, upstream = fetch) {
  const url = new URL(req.url), origin = req.headers.get("origin") || "", h = cors(origin, env);
  if (req.method === "OPTIONS") return new Response(null, { status: originOk(origin, env) ? 204 : 403, headers: h });
  if (url.pathname.endsWith("/health") && req.method === "GET") {
    const p = provider(env);
    return new Response(JSON.stringify({ ok: true, configured: Boolean(p), provider: p ? p.name : null, model: p ? p.model : null, needsCode: true, codeSet: codeList(env).length > 0, googleReady: emailList(env).length > 0 }), { headers: { "content-type": "application/json", "cache-control": "no-store", ...h } });
  }
  if (url.pathname.endsWith("/verify") && req.method === "POST") { // sign-in check used by the app's login screen
    if (!originOk(origin, env)) return reply(403, "This website is not allowed to use this AI server.", h);
    const ip0 = req.headers.get("cf-connecting-ip") || "unknown";
    const bounce = authReply(await authStatus(req, env, upstream), h, ip0); if (bounce) return bounce;
    return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json", "cache-control": "no-store", ...h } });
  }
  if (!url.pathname.endsWith("/chat")) return reply(404, "Not found.", h);
  if (req.method !== "POST") return reply(405, "Use POST.", h);
  if (!originOk(origin, env)) return reply(403, "This website is not allowed to use this AI server.", h);
  { const bounce = authReply(await authStatus(req, env, upstream), h, req.headers.get("cf-connecting-ip") || "unknown"); if (bounce) return bounce; }
  const p = provider(env);
  if (!p) return reply(503, "The AI is not switched on yet. The site owner needs to add an AI key to the Worker (see docs/AI_BACKEND_SETUP.md).", h);
  const ip = req.headers.get("cf-connecting-ip") || "unknown";
  if (limited(ip)) return reply(429, "You are sending messages very fast. Please wait a few seconds.", { ...h, "retry-after": "20" });
  let body;
  try { body = await req.json(); } catch { return reply(400, "The request was not valid JSON.", h); }
  const bad = validate(body);
  if (bad) return reply(400, bad, h);
  const system = PERSONA + (body.system ? "\n\n" + body.system : "");
  const max = clamp(body.maxTokens, 64, 8192, 2048), temp = clamp(body.temperature, 0, 1, 0.6);
  let tries = [p.model, ...(p.fallbacks || [])];
  if (p.name === "gemini" && goodModel && tries.includes(goodModel)) tries = [goodModel, ...tries.filter((m) => m !== goodModel)];
  let up, used = p.model;
  for (let i = 0; i < tries.length; i++) {
    used = tries[i];
    const { url: u, init } = upstreamRequest({ ...p, model: used }, body, system, max, temp);
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 30000);
    try { up = await upstream(u, { ...init, signal: ctl.signal }); }
    catch { clearTimeout(timer); return reply(504, "The AI took too long to answer. Please try again.", h); }
    clearTimeout(timer);
    // 404 = this model name is gone; 429 = this model's free quota is used up. Each model has its own quota, so try the next.
    if ((up.status === 404 || up.status === 429) && i < tries.length - 1) { try { await up.text(); } catch { /* ignore */ } continue; }
    break;
  }
  if (up.ok && p.name === "gemini") goodModel = used;
  if (!up.ok) { try { await up.text(); } catch { /* ignore */ } return reply(up.status === 429 ? 429 : up.status >= 500 ? 502 : up.status === 401 || up.status === 403 ? 503 : up.status, friendly(up.status, p.name), h); }
  return new Response(textStream(up, p), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no", "x-nexa-provider": p.name, "x-nexa-model": used, ...h } });
}

export default { fetch: (req, env) => handle(req, env) };
