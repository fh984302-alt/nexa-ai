# Nexa AI

Your Intelligence. Beyond Limits.

A free, private AI app that runs **on the user's own device**. No API keys, no server costs, no accounts. Installable as an app (PWA) and works offline.

## What it does
- **AI chat** and **Writing, Code, Study, Summarizer, Translator and Idea tools**, using a small local AI model (WebLLM, in the browser).
- **PDF assistant**: extracts selectable text from up to 30 pages / 12,000 characters and analyzes it with local AI. Scanned-image OCR is not included.
- **Video Studio**: creates a complete production blueprint with opening hook, scene-by-scene visuals, camera directions, on-screen text, transitions, asset list, voice-over, thumbnail prompt, music/sound notes, closing CTA, YouTube title/description/tags, animated storyboard preview, full production-pack export, shot-list export and `.srt` subtitles. It does not render a finished MP4, generate actual video clips, or upload/publish to YouTube.
- **Image prompt studio**: creates and saves detailed prompts locally; actual image-file generation is not connected in this free release.
- **Notes visualizer**: paste notes, get a mind map, key points, flashcards and keywords (no AI needed). Export the map as .svg or .png.
- **Library**: saved texts and chats, with search. Everything stays on the device.
- Dark and light themes, responsive layout, installable PWA.

## How the free AI works
The first time, the user taps "Set up offline AI". The browser downloads a small model once (hundreds of MB, so Wi-Fi is best) and keeps it. After that, chat and tools work without internet and nothing is sent to any server.

Honest limits: the local model is smaller and less accurate than big cloud AIs. It needs a browser with WebGPU (Chrome or Edge on a computer, newer Android phones). Actual image generation and OCR for scanned PDFs are not included. The Video Studio output is a production blueprint and animated animatic preview, not rendered footage or an MP4. Image/video generation and YouTube publishing are not connected.

## Publish on Netlify
1. Put this folder in a GitHub repository.
2. Netlify > Add new project > Import from Git > pick the repo > Deploy. There is no build step and no environment variable. The `public` folder is published.

Roman Urdu: GitHub par upload karen, Netlify mein Import from Git karen, Deploy dabayen. Koi key ya setting nahi chahiye.

## Tests
`npm test` runs the unit checks (offline helpers and the notes visualizer).

## Structure
```
public/            index.html, style.css, app.js, sw.js, manifest, icons
public/js/         icons, markdown, storage, local AI (offline.js), notes (visual.js)
tests/             unit tests and a static test server
netlify.toml       publish folder and security headers
```
