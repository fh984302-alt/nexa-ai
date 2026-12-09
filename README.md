# Nexa AI

Your Intelligence. Beyond Limits.

Nexa AI is an installable web app with an on-device offline model and an optional secure cloud AI backend.

## Publish on Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/fh984302-alt/nexa-ai)

Select **Deploy to Netlify** to import this repository. The Netlify configuration publishes the `public/` folder and routes `/api/ai` to the secure serverless function.

After the first deployment, add a secret environment variable in Netlify:
- Name: `GEMINI_API_KEY`
- Value: your Google AI Studio API key

Then trigger a redeploy. Never put the API key in frontend files, GitHub commits, or public messages. Cloud chat will not work until this secret is configured.

## AI modes and limitations

- **Cloud chat:** Uses Gemini through the Netlify serverless function. Requires the `GEMINI_API_KEY` environment variable.
- **Offline AI:** Downloads the compact SmolLM2 360M ONNX model once and runs it locally through CPU/WASM. It is small and English-focused, much less capable than ChatGPT, and may be slow on lower-memory devices. Opening Offline AI shows the model setup/download screen; this is expected.
- **Offline utilities:** Notes Visualizer and saved notes can be used without a model.

## Important

GitHub Pages can host the static app but cannot run the Netlify serverless function. For cloud chat, use the Netlify deployment above. The current offline model is not equivalent to ChatGPT and a successful download does not guarantee that every device can run it.

## Structure

```
public/            app shell, styles, service worker, PWA assets
public/js/         local AI engine, storage, notes and UI helpers
netlify/functions/ secure cloud AI endpoint
netlify.toml       Netlify publish and API routing configuration
tests/             unit tests and static test server
```
