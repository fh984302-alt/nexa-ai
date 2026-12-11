// Sign-in with an access code. The code is checked by the AI server (Cloudflare Worker), never by this file alone.
const KEY = "nexa.code";
export const getCode = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export const setCode = (c) => { try { if (c) localStorage.setItem(KEY, c); else localStorage.removeItem(KEY); } catch { /* storage blocked */ } };
// -> { state: "ok" | "bad" | "unset" | "slow" | "down", note }
export async function verify(api, code, signal) {
  if (!api) return { state: "down", note: "The AI server address is missing, so sign-in is not possible yet." };
  try {
    const res = await fetch(api + "/verify", { method: "POST", headers: { "x-nexa-code": code }, cache: "no-store", signal });
    if (res.ok) return { state: "ok" };
    let m = ""; try { m = (await res.json()).error || ""; } catch { /* ignore */ }
    if (res.status === 401) return { state: "bad", note: m || "That access code is not correct." };
    if (res.status === 503) return { state: "unset", note: m || "The owner has not set an access code yet." };
    if (res.status === 429) return { state: "slow", note: m || "Too many attempts. Please wait a minute and try again." };
    return { state: "down", note: "The server answered with an error (" + res.status + "). Please try again." };
  } catch (e) {
    if (e && e.name === "AbortError") throw e;
    return { state: "down", note: navigator.onLine ? "Could not reach the server. Check your internet and try again." : "You are offline. Connect to the internet to sign in the first time." };
  }
}
