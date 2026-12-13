// Worker Google sign-in: real RS256 signatures from a generated key, fake Google key server. Run: node tests/google.test.mjs
import assert from "node:assert/strict";
import { handle, verifyGoogleToken, resetKeys, emailList } from "../worker/worker.js";
const PID = "nexa-ai-ebedd", ORIGIN = "https://fh984302-alt.github.io", NOW = 1800000000000, t0 = Math.floor(NOW / 1000);
const pair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const other = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const pub = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1", alg: "RS256", use: "sig" };
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
async function token(over = {}, key = pair.privateKey, kid = "k1") {
  const pay = { aud: PID, iss: "https://securetoken.google.com/" + PID, sub: "u1", iat: t0 - 10, exp: t0 + 3000, email: "owner@gmail.com", email_verified: true, ...over };
  const body = b64({ alg: "RS256", kid, typ: "JWT" }) + "." + b64(pay);
  return body + "." + Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(body))).toString("base64url");
}
let jwkFetches = 0, jwkDown = false;
const up = async (u) => {
  if (String(u).includes("securetoken@system.gserviceaccount.com")) { jwkFetches++; if (jwkDown) throw new Error("net"); return new Response(JSON.stringify({ keys: [pub] }), { headers: { "cache-control": "public, max-age=3600" } }); }
  return new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('data: {"candidates":[{"content":{"parts":[{"text":"hello"}]}}]}\r\n\r\n')); c.close(); } }));
};
const env = { GEMINI_API_KEY: "K", ALLOWED_EMAILS: "Owner@Gmail.com, friend@gmail.com", ACCESS_CODES: "backup-code-9" };
let n = 0;
const post = (path, headers, body) => new Request("https://w.example" + path, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN, "cf-connecting-ip": "9.9.9." + (n++), ...headers }, body: body ? JSON.stringify(body) : undefined });
const chat = (headers, e = env) => handle(post("/chat", headers, { messages: [{ role: "user", content: "Hi" }] }), e, up);
const ver = (headers, e = env) => handle(post("/verify", headers), e, up);
Date.now = () => NOW;

assert.deepEqual(emailList(env), ["owner@gmail.com", "friend@gmail.com"], "email list is trimmed and lowercased");
assert.equal((await verifyGoogleToken(await token(), env, up, NOW)).email, "owner@gmail.com"); resetKeys();
let r = await ver({ authorization: "Bearer " + (await token()) }); assert.equal(r.status, 200, "allowed Google account is accepted");
r = await chat({ authorization: "Bearer " + (await token()) }); assert.equal(r.status, 200); assert.ok((await r.text()).includes("hello"), "allowed account gets an AI answer");
assert.equal((await ver({ authorization: "Bearer " + (await token({ email: "stranger@gmail.com" })) })).status, 403, "valid Google account not on the list is refused");
assert.equal((await chat({ authorization: "Bearer " + (await token({ email: "stranger@gmail.com" })) })).status, 403, "and gets no AI answer");
const msg = await (await ver({ authorization: "Bearer " + (await token({ email: "stranger@gmail.com" })) })).json(); assert.ok(msg.error.includes("not allowed"));
assert.equal((await ver({ authorization: "Bearer " + (await token({}, other.privateKey)) })).status, 401, "token signed by a different key is refused");
assert.equal((await ver({ authorization: "Bearer " + (await token({ exp: t0 - 5 })) })).status, 401, "expired token is refused");
assert.equal((await ver({ authorization: "Bearer " + (await token({ aud: "other-project" })) })).status, 401, "token for another Firebase project is refused");
assert.equal((await ver({ authorization: "Bearer " + (await token({ iss: "https://evil.example/" })) })).status, 401, "wrong issuer is refused");
assert.equal((await ver({ authorization: "Bearer " + (await token({ email_verified: false })) })).status, 401, "unverified email is refused");
assert.equal((await ver({ authorization: "Bearer " + (await token({ email: undefined })) })).status, 401, "token without an email is refused");
assert.equal((await ver({ authorization: "Bearer " + (await token({}, pair.privateKey, "unknown-kid")) })).status, 401, "unknown key id is refused");
assert.equal((await ver({ authorization: "Bearer not.a.token" })).status, 401, "garbage token is refused");
const tampered = (await token()).split("."); tampered[1] = b64({ aud: PID, iss: "https://securetoken.google.com/" + PID, sub: "u1", iat: t0, exp: t0 + 3000, email: "stranger@gmail.com", email_verified: true });
assert.equal((await ver({ authorization: "Bearer " + tampered.join(".") })).status, 401, "edited payload breaks the signature");
const none = await token({ }); const parts = none.split("."); const noneTok = b64({ alg: "none", kid: "k1" }) + "." + parts[1] + ".";
assert.equal((await ver({ authorization: "Bearer " + noneTok })).status, 401, "alg none is refused");
assert.equal((await ver({})).status, 401, "no credentials: refused");
assert.equal((await ver({ "x-nexa-code": "backup-code-9" })).status, 200, "the access code still works as a backup");
assert.equal((await chat({ "x-nexa-code": "wrong-code-0" })).status, 401);
assert.equal((await ver({ authorization: "Bearer " + (await token({ email: "anyone@gmail.com" })) }, { ...env, ALLOWED_EMAILS: "" })).status, 200, "no email list: any verified Google account may sign in");
assert.equal((await ver({ authorization: "Bearer " + (await token({ email: "anyone@gmail.com", email_verified: false })) }, { ...env, ALLOWED_EMAILS: "" })).status, 401, "open mode still needs a verified, correctly signed Google token");
assert.equal((await ver({}, { GEMINI_API_KEY: "K" })).status, 401, "no Google token and no code: locked");
resetKeys(); jwkDown = true; r = await ver({ authorization: "Bearer " + (await token()) }); assert.equal(r.status, 502, "Google key server down gives a retry message, not a sign-out"); jwkDown = false;
resetKeys(); jwkFetches = 0; for (let i = 0; i < 5; i++) await ver({ authorization: "Bearer " + (await token()) }); assert.equal(jwkFetches, 1, "Google keys are cached");
const h = await (await handle(new Request("https://w.example/health", { headers: { origin: ORIGIN } }), env, up)).json();
assert.equal(h.googleReady, true); assert.ok(!JSON.stringify(h).includes("gmail"), "health never lists the allowed emails");
const pre = await handle(new Request("https://w.example/chat", { method: "OPTIONS", headers: { origin: ORIGIN } }), env, up);
assert.ok(pre.headers.get("access-control-allow-headers").includes("authorization"), "CORS allows the authorization header");
assert.equal((await ver({ "x-nexa-guest": "1" })).status, 200, "guest access is on by default");
assert.equal((await chat({ "x-nexa-guest": "1" })).status, 200, "guests get an AI answer");
assert.equal((await ver({ "x-nexa-guest": "1" }, { ...env, GUEST_ACCESS: "off" })).status, 401, "GUEST_ACCESS=off closes guest access");
assert.equal((await ver({ "x-nexa-guest": "yes" })).status, 401, "only the exact guest marker counts");
console.log("google sign-in worker checks passed");
