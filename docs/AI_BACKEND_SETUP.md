# Online AI setup (one time, free to start)

Nexa AI's website lives on GitHub Pages, which cannot hide a secret key. So the AI key lives in a tiny
**Cloudflare Worker** (free plan). The website talks to the Worker, and the Worker talks to the AI company.
The key is never in the website, in GitHub or in the browser.

> Roman Urdu: Website GitHub Pages par hai, wahan secret key chhupai nahi ja sakti. Isliye key ek chhote
> Cloudflare Worker mein rakhte hain. Ye sab ek baar karna hai, aur Cloudflare ka free plan kaafi hai.

## What you need (all free accounts, no card was needed when this was written, check the sites)

1. A **free AI key**: either
   - Google Gemini: https://aistudio.google.com (Get API key), or
   - Groq: https://console.groq.com (API Keys).
2. A **free Cloudflare account**: https://dash.cloudflare.com/sign-up

Both AI companies give a free tier **with limits** (requests per minute and per day). The limits and the model
names change over time, so check their pages. Nexa AI shows a clear message when a limit is reached. Nothing here is unlimited.

## Steps (about 10 minutes)

1. In Cloudflare open **Workers & Pages**, then **Create**, then **Create Worker**. Name it `nexa-ai-api` and press **Deploy**.
2. Press **Edit code**. Delete the sample code, paste the whole file `worker/worker.js` from this repository, then press **Deploy**.
3. Open the Worker's **Settings**, then **Variables and Secrets**, and add:
   | Type | Name | Value |
   |---|---|---|
   | **Secret** | `GEMINI_API_KEY` (or `GROQ_API_KEY`) | your key |
   | Text | `ALLOWED_ORIGINS` | `https://fh984302-alt.github.io` |
   | Text, optional | `GEMINI_MODEL` or `GROQ_MODEL` | a model name from the provider's docs |
   | Text, optional | `NEXA_PROVIDER` | `gemini` or `groq` (only if you added both keys) |

   Always add the key as a **Secret** (hidden), never as plain text. Never paste it into GitHub or into chat.
4. Test: open `https://nexa-ai-api.<your-name>.workers.dev/health` in a browser. You should see
   `{"ok":true,"configured":true,...}`. If `configured` is `false`, the key is missing.
5. Connect the website: open Nexa AI, then **Settings**, then **Online AI**, paste the Worker address and press **Save**.
   It shows "Connected". (The address is not a secret. To make it the default for everyone, put it in `public/config.js`
   and push.)

## What protects you

- The Worker only answers requests that come from the allowed website (`ALLOWED_ORIGINS`).
- Each visitor is limited to 15 messages per minute, and every message is size-checked.
- Cloudflare's free plan allows 100,000 requests a day, and the AI company's own free limits apply on top.
- If a key ever leaks, delete it at the AI company and create a new one. Then update the Worker secret.

## If something is wrong

| What you see | What it means |
|---|---|
| "Connect the online AI in Settings" | No Worker address saved yet. |
| "The server is running but has no AI key" | Add the secret in step 3. |
| "Could not reach the AI server" | Wrong address, or no internet. |
| "The AI is busy" | A free limit was reached. Wait a minute, or try later. |


## Optional offline model: how it is stored

- Settings > Offline AI downloads a small model once. Files go into the browser cache ("transformers-cache"), on this device only.
- On every later visit Nexa AI checks that cache. If the files are there it uses them and never downloads again. Chat never starts a download by itself; only the Download, Continue and Repair buttons do.
- An interrupted download keeps the files that finished. "Continue download" fetches only the missing ones (a half-downloaded file starts again from its beginning).
- Clearing site data, private mode or uninstalling the browser removes the model. Nexa AI then shows "not installed" and offers the download again. Some browsers (for example Safari) may clear data of sites not used for a while.
- App updates never touch the model cache.

## Sign-in with an access code (required)

Nexa AI opens only after someone enters an access code, and the AI server refuses every request without a valid code.

1. In Cloudflare open the Worker `nexa-ai-api`, then Settings, then Variables and Secrets, then Add.
2. Type: **Secret**. Name: `ACCESS_CODES`. Value: your code, at least 6 characters (a long one such as `mango-river-4821` is better). For several codes separate them with commas: `code-one-1234,code-two-5678`.
3. Deploy. Share a code only with the people who should use the app. To stop one person, remove their code from the list and deploy.

Until `ACCESS_CODES` is set, the app and the AI stay locked (this is on purpose). The code is checked by the Worker. The login screen alone cannot protect the AI, because the app files themselves are public.
Notes, Vault and other on-device features run in the visitor's own browser and cost nothing, but they are also behind the sign-in screen.

## Google sign-in (Firebase)
- Firebase project: `nexa-ai-ebedd`, Google provider enabled, `fh984302-alt.github.io` in Authorized domains.
- In Cloudflare (Worker > Settings > Variables and Secrets) add `ALLOWED_EMAILS` = comma separated Google emails that may use the app, e.g. `you@gmail.com,friend@gmail.com`. Keep it as a Secret so the list is not public.
- `ACCESS_CODES` is optional now: it stays as a backup sign-in for people without Google.
- The Worker verifies the Firebase ID token (RS256 signature, project, issuer, expiry, verified email) and checks the email list. With neither variable set, the AI is locked.
- To remove someone: delete their email from `ALLOWED_EMAILS` and deploy. They are locked out on their next visit or message.
- Tests: `node tests/google.test.mjs` (worker, real signatures) and `node tests/google.e2e.mjs` (browser, stub Firebase library). Real Google sign-in was not tested by the author (the test machine cannot reach Google).

### Update: open to every Google account
- Sign-in is now Google only (the access code box was removed from the app).
- If `ALLOWED_EMAILS` is NOT set, any verified Google account can sign in and use the AI. If you set it, only those emails can. Delete the variable to open the app to everyone again.
- Free Gemini quota is shared by all users, so heavy use can show "The AI is busy".

### Guest access
- The sign-in screen has "Continue as guest". Guests are allowed by default and share the same per-IP rate limit.
- To require Google again, add a Cloudflare variable `GUEST_ACCESS` = `off` and deploy.

### Final state: welcome screen, no accounts
- The app opens with a single "Open Nexa AI" button. The Google button and access code box were removed from the screen.
- The Worker still accepts guests by default (`GUEST_ACCESS` unset). Set `GUEST_ACCESS` = `off` in Cloudflare and deploy to close the app.
- Google token checking stays in the Worker code but is not used by the screen.
