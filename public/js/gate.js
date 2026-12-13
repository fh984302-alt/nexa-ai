// Sign-in: Google (preferred) or an access code. Both are checked by the AI server (Cloudflare Worker), never by this file alone.
import * as auth from "./auth.js";
const KEY = "nexa.code", MK = "nexa.auth", EK = "nexa.email";
const ls = { get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, set: (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* storage blocked */ } } };
export const mode = () => (ls.get(MK) === "guest" ? "guest" : ls.get(MK) === "google" && ls.get(EK) ? "google" : "code");
export const setGuest = () => { ls.set(MK, "guest"); ls.set(EK, ""); };
export const email = () => ls.get(EK);
export const setGoogle = (e) => { ls.set(MK, e ? "google" : ""); ls.set(EK, e || ""); };
export const hasLogin = () => mode() !== "code" || !!getCode();
// Headers that prove who is asking. {} when nothing usable (not signed in, or Firebase not loadable).
export async function authHeaders() {
  if (mode() === "google") { try { const t = await auth.token(); return t ? { authorization: "Bearer " + t } : {}; } catch { return {}; } }
  if (mode() === "guest") return { "x-nexa-guest": "1" };
  const c = getCode(); return c ? { "x-nexa-code": c } : {};
}
export const getCode = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export const setCode = (c) => { try { if (c) localStorage.setItem(KEY, c); else localStorage.removeItem(KEY); } catch { /* storage blocked */ } };
// credentials: an access code (string) or a headers object. -> { state: "ok" | "bad" | "forbidden" | "unset" | "slow" | "down", note }
export async function verify(api, credentials, signal) {
  const headers = typeof credentials === "string" ? { "x-nexa-code": credentials } : credentials || {};
  if (!api) return { state: "down", note: "The AI server address is missing, so sign-in is not possible yet." };
  try {
    const res = await fetch(api + "/verify", { method: "POST", headers, cache: "no-store", signal });
    if (res.ok) return { state: "ok" };
    let m = ""; try { m = (await res.json()).error || ""; } catch { /* ignore */ }
    if (res.status === 401) return { state: "bad", note: m || "That sign-in is not correct." };
    if (res.status === 403) return { state: "forbidden", note: m || "This account is not allowed to use Nexa AI." };
    if (res.status === 503) return { state: "unset", note: m || "The owner has not finished setting up sign-in yet." };
    if (res.status === 429) return { state: "slow", note: m || "Too many attempts. Please wait a minute and try again." };
    return { state: "down", note: "The server answered with an error (" + res.status + "). Please try again." };
  } catch (e) {
    if (e && e.name === "AbortError") throw e;
    if (!navigator.onLine) return { state: "down", note: "You are offline. Connect to the internet and try again." };
    let reach = false; try { await fetch(api + "/health", { mode: "no-cors", cache: "no-store", signal }); reach = true; } catch (e2) { if (e2 && e2.name === "AbortError") throw e2; }
    return { state: "down", note: reach ? "The AI server is online, but this browser blocked the request. Open the link in the normal Chrome app (not inside another app), turn off any VPN, ad blocker or private DNS, then try again." : "Could not reach the AI server from this network. Try Wi-Fi instead of mobile data (or the other way round), then try again." };
  }
}
