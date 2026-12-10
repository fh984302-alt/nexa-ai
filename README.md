# Nexa AI

Your Intelligence. Beyond Limits.

Nexa AI is an installable web workspace: an online AI assistant, Idea Lab, projects, timeline, portfolio builder, evidence vault, and a free notes visualizer. It is hosted on GitHub Pages.

## Features

- **AI chat:** streaming answers, follow-up context, Markdown with tables and code, rename, delete, clear, copy, regenerate, stop.
- **Idea Lab:** turns an idea into a plan with tasks, milestones, resources and a roadmap, then saves it to My Projects.
- **My Projects and Timeline:** tasks, status, deadlines, progress, milestones linked to projects. Saved automatically.
- **Notes visualizer (free):** paste or upload notes; mind map, key points, flashcards and keywords run on your device. AI summary, study notes and revision questions use the online AI.
- **Portfolio:** skills, projects, achievements and links with a live preview; download as HTML or print to PDF.
- **Evidence Vault:** keep files (up to 25 MB each) with titles and descriptions, preview and search them. Files stay in this browser, not in the cloud.
- **Backup and restore:** one file with chats, projects, timeline, portfolio, saved items, images and vault files.
- Writing, coding, study, summary, translation, idea generator, image prompt, video storyboard and PDF text tools.
- Installable PWA that opens offline (saved data stays readable; AI needs internet or the optional offline model).

## AI setup

The AI key lives in a free Cloudflare Worker, never in this website. Follow `docs/AI_BACKEND_SETUP.md` once. Free tiers have limits.

## Tests

```
npm test            # syntax, unit and worker checks
node tests/e2e.mjs  # browser test with a mocked AI server (needs Playwright)
```

## Privacy

Saved chats, notes and files are stored in this browser. Prompts sent to the online AI go through your own Worker to the AI provider you choose. They are not stored by Nexa AI.

## Structure

```
public/                 app shell, styles, service worker, PWA assets
public/js/              cloud client, workspace features, storage, notes and UI helpers
worker/                 Cloudflare Worker (AI proxy that holds the key)
docs/                   setup guide
tests/                  unit tests and browser test
```
