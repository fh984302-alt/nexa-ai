# Nexa AI

Your Intelligence. Beyond Limits.

Nexa AI is an installable web app with Gemini-powered cloud assistance, an optional small on-device offline model, PDF text extraction, an image-prompt studio, a video storyboard studio, and a fully local Notes Visualizer.

## Publish the cloud AI backend on Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/fh984302-alt/nexa-ai)

Import this repository into Netlify. The included configuration publishes `public/` and routes `/api/ai` to the secure serverless function.

After the first deployment, add this environment variable in the Netlify site settings:

- Name: `GEMINI_API_KEY`
- Value: your Gemini API key from Google AI Studio

Then redeploy. Never put the key in frontend files, GitHub commits, or public messages. Do not enable paid billing unless you deliberately choose to; model availability and free-tier quotas are controlled by Google and may change.

## AI modes

- **Cloud AI:** Uses Google's `gemini-3.5-flash-lite` model through the Netlify serverless function. The API key stays server-side. Requires a Netlify deployment and `GEMINI_API_KEY`.
- **Offline AI (experimental):** Optionally downloads the compact SmolLM2 360M ONNX model and runs it locally through CPU/WASM. It is much less capable than a hosted assistant, may be slow on lower-memory devices, and may struggle with Urdu/Roman Urdu.
- **Cloud-first routing:** Chat, writing, coding, study, translation, ideas, PDF analysis, image-prompt writing and video storyboards use cloud AI when configured. If cloud access fails and the offline model is installed, the app can fall back to the local model.
- **Notes Visualizer:** Mind maps, key points, flashcards and keyword extraction work locally without an AI model.

## Feature boundaries

- **Image Prompt Studio** creates prompts only. It does not generate image files.
- **Video Storyboard** creates a production plan, narration, subtitles and an animatic preview. It does not render an MP4 or publish to YouTube.
- **PDF Assistant** extracts selectable text from PDFs up to 4 MB, up to 30 pages and 12,000 characters. Scanned PDFs need OCR, which is not included.
- **GitHub Pages** hosts the static frontend only. It cannot run the Netlify serverless function, so cloud AI will not work at the GitHub Pages address.

## Privacy

Saved chats, notes and files are stored in the browser on the current device. When cloud AI is used, the submitted messages or extracted PDF text are sent to Google's Gemini API through the secured Netlify function. The optional offline model processes prompts on-device.

## Structure

```
public/                 app shell, styles, service worker, PWA assets
public/js/              local AI engine, storage, notes and UI helpers
netlify/functions/      secure Gemini cloud endpoint
netlify.toml            Netlify publish and API routing configuration
tests/                  unit tests for local features and cloud endpoint
```
