# Nexa AI

Your Intelligence. Beyond Limits.

Nexa AI is an installable web app with an optional compact on-device language model, PDF text extraction, an image-prompt studio, a video-storyboard studio, and a local Notes Visualizer.

## AI mode

- **On-device AI (optional):** Downloads the compact SmolLM2 360M ONNX model once (~386 MB) and runs it locally through CPU/WASM.
- It does not require an API key, cloud AI account, or paid API.
- After the model is cached, chat and AI tools can work without an internet connection.
- The model is much smaller and less capable than hosted assistants. It may be slow on low-memory devices and may struggle with Urdu/Roman Urdu.
- Notes Visualizer (mind maps, key points, flashcards and keyword extraction) works locally without downloading the language model.

## Feature boundaries

- **Image Prompt Studio** creates prompts only. It does not generate image files.
- **Video Storyboard** creates a production plan, narration, subtitles and an animatic preview. It does not render an MP4 or publish to YouTube.
- **PDF Assistant** extracts selectable text from PDFs up to 4 MB, up to 30 pages and 12,000 characters. Scanned PDFs need OCR, which is not included.

## Privacy

Saved chats, notes and files are stored in this browser. AI prompts are processed by the on-device model; this release does not send prompts to a cloud AI provider.

## Structure

```
public/                 app shell, styles, service worker, PWA assets
public/js/              local AI engine, storage, notes and UI helpers
tests/                  unit tests for local features
```
