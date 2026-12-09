# Nexa AI

Your Intelligence. Beyond Limits.

Nexa AI is an installable web app with on-device AI options and useful offline tools. It does not require an account or a paid API key for its local modes.

## AI engine options
- **WebGPU / WebLLM:** faster local inference on supported browsers and graphics hardware. Larger models require more memory and may not run on phones or integrated graphics.
- **CPU / Transformers.js:** fallback for browsers without WebGPU. It uses ONNX Runtime Web (WASM) with the compact SmolLM2 360M ONNX model, quantized for lower memory use. It is slower and primarily English-focused.
- **No-AI tools:** Notes Visualizer, saved library, and basic text utilities remain available without a model.

The model is downloaded on first setup and cached by the browser. A successful download does not guarantee that every device has enough RAM to run it. Clearing browser site data can remove cached model files. Keep the tab open during setup and use a stable Wi-Fi connection.

## Features and honest limits
- AI chat and writing, code, study, summarizer, translator and idea tools use the selected on-device model.
- PDF assistant extracts selectable text; scanned-image OCR is not included.
- Video Studio creates a production blueprint and storyboard preview; it does not render a finished MP4, generate video clips, or publish to YouTube.
- Image Prompt Studio creates prompts; actual image generation is not connected in this free release.
- Notes Visualizer creates mind maps, key points, flashcards and keywords without AI.

## Cloud AI
A cloud AI mode is not enabled in this static GitHub Pages release. It would require a separately deployed secure backend and a provider key; no key is stored in the browser. Do not treat a placeholder API route as a working cloud service.

## Publish
GitHub Pages deploys the `public/` directory with the repository workflow. Netlify can also publish the `public` directory without a build step.

## Structure
```
public/            app shell, styles, service worker, PWA assets
public/js/         local AI engines, storage, notes and UI helpers
tests/             unit tests and static test server
```
