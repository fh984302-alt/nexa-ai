// Google sign-in through Firebase Authentication. The Firebase web config is public by design (it is not a secret).
// The Firebase library is loaded only when someone actually signs in, so the app stays light and works offline.
const V = "10.14.1", BASE = "https://www.gstatic.com/firebasejs/" + V + "/";
export const CONFIG = { apiKey: "AIzaSyAtq0e-TRzvpzyHPChKE6iSK5XyoQMqwcQ", authDomain: "nexa-ai-ebedd.firebaseapp.com", projectId: "nexa-ai-ebedd", appId: "1:413102696060:web:8499977179b024cab88bf9" };
let lib = null, auth = null;
async function load() {
  if (auth) return lib;
  const [app, a] = await Promise.all([import(BASE + "firebase-app.js"), import(BASE + "firebase-auth.js")]);
  lib = a; auth = a.getAuth(app.initializeApp(CONFIG)); return lib;
}
// Friendly text for the errors people really hit.
export function explain(e) {
  const c = (e && e.code) || "";
  if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return "Google sign-in was closed before it finished. Try again, or tap Continue as guest below.";
  if (c === "auth/popup-blocked") return "Your browser blocked the Google sign-in window. Allow pop-ups for this site and try again.";
  if (c === "auth/unauthorized-domain") return "This website address is not authorised in Firebase yet. The owner must add it under Authentication > Settings > Authorized domains.";
  if (c === "auth/network-request-failed") return "Could not reach Google. Check your internet and try again.";
  if (c === "auth/invalid-api-key" || c === "auth/api-key-not-valid") return "The Firebase key in the app is not valid. The owner needs to check the Firebase settings.";
  if (c === "auth/operation-not-allowed") return "Google sign-in is not switched on in Firebase yet.";
  if (e && e.name === "LoadError") return navigator.onLine ? "Could not load Google sign-in. Check your internet and try again." : "You are offline. Connect to the internet to sign in.";
  return "Google sign-in did not work. Please try again.";
}
const loadErr = (e) => Object.assign(new Error("Could not load Google sign-in"), { name: "LoadError", cause: e });
// -> { email, token }. Throws an Error (use explain()).
export async function signIn() {
  let l; try { l = await load(); } catch (e) { throw loadErr(e); }
  const prov = new l.GoogleAuthProvider(); prov.setCustomParameters({ prompt: "select_account" });
  const cred = await l.signInWithPopup(auth, prov);
  return { email: String(cred.user.email || "").toLowerCase(), token: await cred.user.getIdToken() };
}
// A fresh ID token, "" when nobody is signed in. Throws a LoadError when Firebase cannot load (offline).
export async function token() {
  let l; try { l = await load(); } catch (e) { throw loadErr(e); }
  await auth.authStateReady();
  return auth.currentUser ? await auth.currentUser.getIdToken() : "";
}
export async function signOut() { try { const l = await load(); await l.signOut(auth); } catch { /* offline: local flags are cleared by the caller */ } }
