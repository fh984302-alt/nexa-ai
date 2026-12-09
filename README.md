# Nexa AI

Your Intelligence. Beyond Limits.

Nexa AI is an installable web app (PWA): AI chat, a real AI image generator, writing, coding, study, summarizer, translator, idea generator, PDF assistant, video planner, a Library of saved work, and offline tools. Public, no sign-up.

Roman Urdu (RU) lines are added for the main steps.

## Before you deploy: keys and costs (important)

Nexa AI needs two server-side keys. Neither ever goes in the front-end code.

| Key | Used for | Where to get it |
|---|---|---|
| `ANTHROPIC_API_KEY` | chat, tools, PDF, prompt improver | console.anthropic.com |
| `POLLINATIONS_API_KEY` (starts with `sk_`) | image generator | enter.pollinations.ai |

Because the site is public, **anyone with the link spends your credit**. So:
1. Set a spending limit / small budget on both keys before publishing.
2. Keep `NEXA_IMAGE_RPM` low (default 10 images per minute per visitor).
3. Prices change. Check each provider's pricing page; the numbers I found were third-party estimates.

RU: Site public hai, is liye link wala har banda aap ka credit use karta hai. Dono keys par chhoti budget limit zaroor lagayen.

## Netlify environment variables
Site configuration > Environment variables. Required: `ANTHROPIC_API_KEY`, `POLLINATIONS_API_KEY`. Optional ones are listed in `.env.example` (`NEXA_MODEL`, `NEXA_IMAGE_PROVIDER`, `NEXA_IMAGE_MODEL`, `NEXA_IMAGE_MODEL_HD`, `NEXA_IMAGE_RPM`, `NEXA_IMAGE_TIMEOUT_MS`, `ALLOWED_ORIGIN`, `OPENAI_API_KEY`, `OPENAI_IMAGE_MODEL`). After adding variables, redeploy.

## Changing the image provider
Providers live in `netlify/lib/image-providers.mjs`. Set `NEXA_IMAGE_PROVIDER=openai` plus `OPENAI_API_KEY` to switch, or add a new entry to `PROVIDERS` (one function that returns image bytes).

## What works offline
- Works offline: app shell, saved chats, saved images and texts, Library search, settings, Offline tools (text stats and a basic non-AI summary).
- Online + offline: chat. Online it uses the cloud AI. Offline it can use a small local AI model, which you set up once in Settings (beta: needs WebGPU, e.g. desktop Chrome or Edge, and a large download).
- Needs internet: image generator, writing, code, study, summarizer, translator, ideas, PDF, video planner. They are marked with a cloud badge and are disabled offline with a clear message.

## Install as an app
Open the site in Chrome or Edge and use Install in Settings (or the browser's install icon). On iPhone: Share > Add to Home Screen.

## Tests
`npm test` runs the backend and unit checks. Browser tests use Playwright and a mock of /api/*.

## How the project is organised

```
nexa-ai/
  public/                 The website: index.html, style.css, app.js, js/ modules, sw.js, manifest, icons
  netlify/functions/
    ai.mjs, image.mjs, health.mjs   Secure backend (hold the keys)
  netlify/lib/            image-providers.mjs, guard.mjs
    health.mjs            Tells the page if the key is set (never shows the key)
  netlify.toml            Tells Netlify where things are, and adds security headers
  tests/api.test.mjs      Checks for the backend
  .env.example            Shows which secret you need (no real secret inside)
```

Why a backend? If the AI key were inside the website files, anyone could open the page source, copy it and spend your money. The key stays on Netlify's server, and the browser only talks to `/api/ai`.
RU: Key website ki files mein nahi hoti, sirf Netlify ke server par hoti hai. Is liye koi usay chura nahi sakta.

## Step 1. Get an AI key (needs your permission and a small payment)

1. Go to https://console.anthropic.com and sign up.
2. Add a small amount of credit under Billing (for example 5 USD). The AI is pay as you go, so the app cannot work without credit.
3. Open API Keys and click Create Key. Name it `nexa-ai`. Copy the key. It starts with `sk-ant-`.
4. Set a monthly spending limit in the same console, so a surprise can never cost more than you chose.

Important:
- Never paste this key in the code, in a chat, in a screenshot or on GitHub.
- You will paste it only into Netlify in Step 4.

RU: Key sirf Netlify ki settings mein paste karni hai. Kisi ko mat dikhayein.

## Step 2. Put the project on GitHub

1. Create a free account at https://github.com.
2. Click New repository. Name it `nexa-ai`. Choose Public or Private. Click Create.
3. On the new repository page click "uploading an existing file".
4. Open the project folder on your computer and drag in everything inside it: the `public` folder, the `netlify` folder, `netlify.toml`, `package.json`, `README.md`, `tests`, `.gitignore`, `.env.example`.
   `netlify.toml` and the `netlify` folder must sit at the top level of the repository, not inside another folder.
5. Click Commit changes.

RU: GitHub par repository banayein aur project ki saari files upload karein.

## Step 3. Connect GitHub to Netlify and deploy

1. Go to https://app.netlify.com and sign up with your GitHub account.
2. Click Add new project (the button may say Add new site), then Import an existing project, then GitHub.
3. Allow Netlify to see your `nexa-ai` repository and select it.
4. Netlify reads `netlify.toml` by itself. The publish folder should show `public`. Leave the build command empty.
5. Click Deploy.

Netlify gives you a live link like `https://random-name-123.netlify.app`. The page will open, but the AI will say it is not switched on yet. That is expected until Step 4.
RU: Pehla deploy ho jayega, lekin AI Step 4 ke baad chalega.

## Step 4. Add the key safely

1. In Netlify open your project, then Site configuration, then Environment variables.
2. Click Add a variable. Name: `ANTHROPIC_API_KEY`. Value: paste your key. Save.
3. Open Deploys, click Trigger deploy, then Deploy project without cache. The key is used from the next deploy on.

RU: Variable ka naam bilkul `ANTHROPIC_API_KEY` hona chahiye. Save ke baad dobara deploy karein.

## Step 5. Choose a nicer link

Site configuration, then General, then Change project name. Pick something like `nexa-ai-yourname`. Your link becomes `https://nexa-ai-yourname.netlify.app`. This is the link for your portfolio.

## Step 6. Check that the live site works

1. Open `https://your-name.netlify.app/api/health`. You should see `{"ok":true,"configured":true}`. If `configured` is false, redo Step 4.
2. Open the site and test: send a chat message, press Copy, press Regenerate, press Clear conversation.
3. Writing assistant: pick Professional CV, write a request, edit the result, copy it.
4. Image generator: pick Anime and Landscape, generate, then download SVG and PNG.
5. Open the site on your phone and check that the menu button works.

## Fixing problems

| What you see | What to do |
| --- | --- |
| "The AI is not switched on yet" | Add `ANTHROPIC_API_KEY` in Netlify, then deploy again (Step 4). |
| "The AI key was rejected" | The key was pasted wrongly or deleted. Create a new key and update the variable. |
| "The AI account is out of credit" | Add credit in the Anthropic console. |
| 404 on `/api/health` | `netlify.toml` or the `netlify` folder is not at the top of the repository. Move it and redeploy. |
| Images cut off or time out | Use a simpler description. Netlify stops functions that run too long. |
| You changed a file | Upload it again to GitHub. Netlify redeploys by itself. |

## Safety notes

- Anyone with your link can use your AI credit. The backend limits each visitor to 20 requests a minute and caps message size, but keep your spending limit set in the Anthropic console.
- Chats and images are stored only in each visitor's own browser. There are no accounts and no database.
- Optional settings in Netlify: `NEXA_MODEL` (main model), `NEXA_FAST_MODEL` (used for images), `ALLOWED_ORIGIN` (if you later add a custom domain).

## Running the checks on your computer (optional)

Install Node.js 18 or newer, open a terminal in the project folder and run `node tests/api.test.mjs`. You should see "All backend checks passed."
