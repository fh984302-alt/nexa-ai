// Client for the Nexa AI server (Cloudflare Worker). The AI key never reaches the browser.
import { authHeaders } from "./gate.js";
const KEY = "nexa.api";
const MARK = "\n[[nexa-error]]";

export function cleanUrl(u) {
  const t = String(u || "").trim().replace(/\/+$/, "");
  if (!t) return "";
  try { const x = new URL(t); return x.protocol === "https:" || (x.protocol === "http:" && /^(localhost|127\.0\.0\.1)$/.test(x.hostname)) ? x.origin + x.pathname.replace(/\/+$/, "") : ""; } catch { return ""; }
}
export function getApi() {
  try { const v = cleanUrl(localStorage.getItem(KEY)); if (v) return v; } catch { /* storage blocked */ }
  return cleanUrl(typeof window !== "undefined" && window.NEXA_CONFIG && window.NEXA_CONFIG.api);
}
export function setApi(u) {
  const v = cleanUrl(u);
  try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* ignore */ }
  return v;
}

// state: "none" (no address), "checking", "ready", "needskey" (server up, no key), "down"
export async function health(signal) {
  const api = getApi();
  if (!api) return { state: "none" };
  try {
    const res = await fetch(api + "/health", { signal, cache: "no-store" });
    if (!res.ok) return { state: "down", note: "The AI server answered with an error (" + res.status + ")." };
    const j = await res.json();
    if (!j || j.ok !== true) return { state: "down", note: "That address is not a Nexa AI server." };
    return j.configured ? { state: "ready", provider: j.provider, model: j.model } : { state: "needskey", note: "The server is running, but it has no AI key yet." };
  } catch (e) {
    if (e && e.name === "AbortError") throw e;
    // Tell "no network" apart from "the browser blocked it" (website not allowed, or a security rule).
    let reachable = false;
    try { await fetch(api + "/health", { mode: "no-cors", cache: "no-store", signal }); reachable = true; } catch { /* really unreachable */ }
    return { state: "down", note: reachable
      ? "The AI server is online, but it did not allow this website. On the server, ALLOWED_ORIGINS must be exactly https://fh984302-alt.github.io (no slash at the end)."
      : "Could not reach the AI server. Check the address and your internet." };
  }
}

// Streams an answer. Calls onText with the whole text so far. Throws Error with a friendly message.
export let usedModel = "";
export async function chat(messages, { onText = () => {}, signal, system, maxTokens, temperature } = {}) {
  const api = getApi();
  if (!api) throw new Error("The online AI server is not connected. Add its address in Settings.");
  let res;
  for (let attempt = 0; ; attempt++) {
    try { res = await fetch(api + "/chat", { method: "POST", headers: { "content-type": "application/json", ...(await authHeaders()) }, body: JSON.stringify({ messages, system, maxTokens, temperature }), signal }); break; }
    catch (e) {
      if (e && e.name === "AbortError") throw e;
      if (!navigator.onLine) throw new Error("You are offline. The online AI needs internet.");
      // One quiet retry: the AI server may just have been updated or the phone's network blinked.
      if (attempt === 0) { await new Promise((r) => setTimeout(r, 1500)); if (signal && signal.aborted) throw new DOMException("Stopped", "AbortError"); continue; }
      let reach = false; try { await fetch(api + "/health", { mode: "no-cors", cache: "no-store", signal }); reach = true; } catch { /* really unreachable */ }
      throw new Error(reach ? "The AI server is online but did not accept this request. Please try again in a moment." : "Could not reach the AI server. Check your internet (try Wi-Fi or mobile data) and try again.");
    }
  }
  if (res.status === 401 || res.status === 403) { try { dispatchEvent(new CustomEvent("nexa-signout", { detail: { forbidden: res.status === 403 } })); } catch { /* ignore */ } }
  if (!res.ok) {
    let m = ""; try { m = (await res.json()).error || ""; } catch { /* ignore */ }
    throw new Error(m || "The AI server had a problem (" + res.status + "). Please try again.");
  }
  usedModel = res.headers.get("x-nexa-model") || usedModel;
  const rd = res.body.getReader(), dec = new TextDecoder();
  let out = "";
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    out += dec.decode(value, { stream: true });
    const i = out.indexOf(MARK);
    if (i >= 0) { const e = new Error(out.slice(i + MARK.length).trim() || "The AI stopped part way. Please try again."); e.partial = out.slice(0, i); throw e; }
    onText(out);
  }
  out += dec.decode();
  return out;
}
