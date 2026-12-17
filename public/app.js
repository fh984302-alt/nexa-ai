/* Nexa AI front end. Cloud features call /api/* (Netlify Functions). No secret key lives here. */
import { ic, logo, HERO_ILL, CHAT_ILL, EMPTY_ILL, IMG_ILL } from "./js/icons.js";
import { esc, md, DOTS } from "./js/md.js";
import * as db from "./js/store.js";
import * as off from "./js/offline.js?v=17";
import * as vis from "./js/visual.js";
import * as cloud from "./js/cloud.js";
import * as gate from "./js/gate.js";
import * as gauth from "./js/auth.js";
import * as ws from "./js/workspace.js";
import * as pl from "./js/prompts.js";

const $ = (s) => document.querySelector(s);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ago = (ts) => { const s = (Date.now() - ts) / 1000; return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + " min ago" : s < 86400 ? Math.floor(s / 3600) + " h ago" : Math.floor(s / 86400) + " d ago"; };
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "nexa";
const mb = (n) => (n / 1048576).toFixed(n > 1048576 * 10 ? 0 : 1) + " MB";

/* ---------- Features, shown in the menu and on the dashboard ---------- */
// AI features use the optional on-device model; Notes Visualizer uses local text processing.
const FEAT = {
  home: { i: "dash", t: "Dashboard", net: "off" },
  chat: { i: "chat", t: "AI chat", d: "Ask questions, learn, write and code with an AI assistant.", net: "ai" },
  image: { i: "image", t: "Image prompt studio", d: "Create detailed prompts for image tools. Image generation is not connected in this free release.", net: "ai" },
  video: { i: "video", t: "Video storyboard", d: "Turn an idea into a scene-by-scene storyboard with narration.", net: "ai" },
  pdf: { i: "file", t: "PDF assistant", d: "Extract selectable PDF text, then summarize it or ask questions with the on-device model.", net: "ai" },
  write: { i: "pen", t: "Writing assistant", d: "Essays, emails, CVs, captions, stories and more.", net: "ai" },
  code: { i: "code", t: "Coding assistant", d: "Write, explain, debug and refactor code.", net: "ai" },
  study: { i: "book", t: "Study assistant", d: "Explain topics, quiz yourself, plan revision.", net: "ai" },
  sum: { i: "list", t: "Text summarizer", d: "Turn long text into clear key points.", net: "ai" },
  tr: { i: "globe", t: "Translator", d: "Translate text, including Urdu and Roman Urdu.", net: "ai" },
  lab: { i: "bulb", t: "Idea Lab", d: "Turn an idea into a plan with tasks, milestones, resources and a roadmap.", net: "ai" },
  projects: { i: "folder", t: "My Projects", d: "Plan projects with tasks, deadlines and progress.", net: "off" },
  timeline: { i: "calendar", t: "Timeline", d: "Milestones and deadlines linked to your projects.", net: "off" },
  portfolio: { i: "brief", t: "Portfolio", d: "Build, preview, download and print your portfolio.", net: "off" },
  vault: { i: "vault", t: "Evidence Vault", d: "Keep certificates and project proof on this device.", net: "off" },
  idea: { i: "bulb", t: "Idea generator", d: "Fresh, specific ideas for business, content and projects.", net: "ai" },
  prompts: { i: "list", t: "Prompt Library", d: "Ready-made prompts for study, writing, freelancing, code and content. Copy them or send them to chat. Free, works offline.", net: "off" },
  notes: { i: "layers", t: "Notes visualizer", d: "Paste notes and see them as a mind map, key points and flashcards. Free, no AI needed.", net: "off" },
  library: { i: "mark", t: "Library", d: "Saved images, texts and chats. Search all of it.", net: "off" },
  history: { i: "hist", t: "Recent activity", net: "off" },
  prefs: { i: "set", t: "Profile and settings", net: "off" },
};
const GROUPS = [["", ["home"]], ["Create", ["chat", "lab", "image", "video"]], ["My work", ["projects", "timeline", "portfolio", "vault"]], ["Write and learn", ["write", "code", "study", "sum", "tr", "idea", "pdf"]], ["Notes and saved", ["notes", "prompts", "library"]], ["Account", ["history", "prefs"]]];
const bdg = (n) => n === "ai" ? `<span class="bdg both" title="Uses the online AI when connected, or the optional on-device model.">${ic("cpu")}${typeof cloudOk === "function" && cloudOk() ? "Online AI" : "AI"}</span>` : `<span class="bdg off" title="Runs on your device">${ic("check")}On your device</span>`;

/* ---------- Text tools that share one layout ---------- */
const WF = {
  Essay: "Write a well-structured essay with an introduction, body paragraphs and a conclusion.",
  "Blog post": "Write an engaging blog post with a title, short sections with headings and a closing call to action.",
  Email: "Write an email with a subject line, greeting, body and sign-off.",
  "Professional CV": "Write a professional CV in clean sections: summary, skills, experience, education. Use only the details given. Put [brackets] where a detail is missing. Never invent employers, dates or grades.",
  "Social media caption": "Write 3 caption options with fitting hashtags, each under 60 words.",
  "Business description": "Write a clear, persuasive business description: a one-line tagline, a short version and a long version.",
  Story: "Write an engaging short story with a clear beginning, middle and end.",
  Assignment: "Write a clear academic assignment answer with headings, explanations and a short conclusion.",
  "Grammar correction": "Correct the grammar, spelling and punctuation of the text. Give the corrected text first, then a short list of the main changes.",
  "Text summary": "Summarize the text: one-sentence overview, then 4 to 6 key points.",
};
const NOTONE = ["Grammar correction", "Text summary"];
const LANGS = ["Urdu", "Roman Urdu", "English", "Arabic", "Hindi", "Persian", "Bengali", "Turkish", "Spanish", "French", "German", "Portuguese", "Italian", "Russian", "Chinese", "Japanese", "Korean"];
const STU = {
  write: { run: "Write", ph: "What should I write? Add the topic, audience and key points. For grammar correction, paste your text.", edit: true,
    opts: [["type", "Write a", Object.keys(WF)], ["tone", "Tone", ["Professional", "Friendly", "Persuasive", "Casual", "Formal"]], ["len", "Length", ["Short", "Medium", "Long"]]],
    ex: ["Follow-up email after a job interview", "Launch post for a small bakery", "Essay on why sleep matters for students"],
    build: (o, v) => NOTONE.includes(o.type) ? `${WF[o.type]}\n\nText:\n${v}` : `${WF[o.type]} Tone: ${o.tone.toLowerCase()}. Length: ${o.len.toLowerCase()}. Return only the finished text.\n\nRequest: ${v}` },
  code: { run: "Run", ph: "Describe what you need, or paste code to explain or fix.",
    opts: [["task", "Task", ["Write code", "Explain code", "Debug code", "Refactor code"]], ["lang", "Language", ["JavaScript", "Python", "TypeScript", "HTML and CSS", "SQL", "Java", "C++"]]],
    ex: ["Debounce function with an example", "Explain what a closure is", "Find the bug: for(i=0;i<=arr.length;i++)"],
    build: (o, v) => `You are a senior ${o.lang} engineer. Task: ${o.task}. Show code in fenced blocks and keep the explanation brief.\n\n${v}` },
  study: { run: "Start", ph: "Enter a topic, or paste your notes.",
    opts: [["mode", "Mode", ["Explain simply", "Quiz me", "Make flashcards", "Study plan", "Summarize notes"]], ["level", "Level", ["Beginner", "School", "College"]]],
    ex: ["Photosynthesis", "How the French Revolution began", "Basics of supply and demand"],
    build: (o, v) => { const m = { "Explain simply": "Explain the topic with a plain definition, a real-life example and 3 key points.", "Quiz me": "Write 5 multiple-choice questions with 4 options each, then an answer key with one-line reasons.", "Make flashcards": 'Make 8 flashcards as "Q:" and "A:" pairs.', "Study plan": "Make a 5-day study plan with a daily goal and a short activity list.", "Summarize notes": "Summarize the notes: one-sentence overview, then 4 to 6 key points." }; return `You are a patient tutor for a ${o.level.toLowerCase()} learner. ${m[o.mode]}\n\n${v}`; } },
  sum: { run: "Summarize", ph: "Paste the text you want summarized…",
    opts: [["len", "Length", ["Short", "Medium", "Detailed"]], ["fmt", "Format", ["Key points", "Short paragraph", "TL;DR plus key points"]]],
    ex: [], note: "Uses the optional on-device model; Notes Visualizer itself works without a model.",
    build: (o, v) => `Summarize the text below. Length: ${o.len.toLowerCase()}. Format: ${o.fmt}. Keep the original language. Do not add facts that are not in the text.\n\n${v}` },
  tr: { run: "Translate", ph: "Type or paste the text to translate. The language is detected for you.",
    opts: [["to", "Translate to", LANGS], ["tone", "Style", ["Natural", "Formal", "Casual"]]],
    ex: ["Good morning, how are you today?", "Thank you for your help with my project."],
    build: (o, v) => `Translate the text below into ${o.to}. Style: ${o.tone.toLowerCase()}. Keep names, numbers and formatting. ${o.to === "Roman Urdu" ? "Write Urdu using English letters (Roman Urdu)." : ""} Reply with only the translation.\n\n${v}` },
  idea: { run: "Generate ideas", ph: "What are the ideas for? Add your interests, budget or goal.",
    opts: [["kind", "Ideas for", ["Business", "Content and videos", "School or college projects", "Names and slogans", "Gifts", "Apps and websites"]], ["count", "How many", ["5", "8", "12"]], ["vibe", "Vibe", ["Practical", "Creative", "Bold"]]],
    ex: ["Home bakery in Lahore", "Instagram reels about studying", "Final year project in digital marketing"],
    build: (o, v) => `Generate ${o.count} distinct, specific ${o.kind.toLowerCase()} ideas. Vibe: ${o.vibe.toLowerCase()}. For each idea give a bold title, one or two lines on why it works and one first step. Number them.\n\nTopic: ${v}` },
};
const REFINE = [["Shorter", "Make it shorter and tighter."], ["Longer", "Expand it with more detail."], ["More formal", "Rewrite it in a more formal tone."], ["Friendlier", "Rewrite it in a warmer, friendlier tone."], ["Fix grammar", "Fix any grammar, spelling and punctuation mistakes."]];
const PDFT = { Summarize: "Summarize this PDF: a short overview, then the key points with page numbers when possible.", "Key points": "List the most important points in this PDF as short bullets.", "Ask a question": "", "Study notes": "Turn this PDF into clear study notes with headings, definitions and a short quiz at the end.", "Explain simply": "Explain what this PDF says in simple words for a beginner." };
const PDF_MAX = 4 * 1024 * 1024;

const ACT = { chat: ["chat", "Chat"], image: ["image", "Image"], video: ["video", "Video"], write: ["pen", "Writing"], code: ["code", "Coding"], study: ["book", "Study"], sum: ["list", "Summary"], tr: ["globe", "Translation"], idea: ["bulb", "Ideas"], pdf: ["file", "PDF"], notes: ["layers", "Notes"] };
const ISTYLES = ["Realistic", "Cinematic", "3D", "Anime", "Digital art", "Illustration"];
const IRATIOS = { "1:1": "Square 1:1", "16:9": "Landscape 16:9", "9:16": "Story 9:16", "4:3": "Classic 4:3", "3:4": "Portrait 3:4", "3:2": "Photo 3:2", "2:3": "Tall 2:3" };
const VST = ["Cinematic", "Explainer", "Social ad", "Documentary"], VDU = ["15 seconds", "30 seconds", "60 seconds"];
const OPT = { video: { style: VST[0], dur: VDU[1] } };
const T = {};
for (const k in STU) { OPT[k] = {}; STU[k].opts.forEach(([a, , c]) => (OPT[k][a] = c[0])); T[k] = { v: "", out: "", err: "" }; }
const PDF = { file: null, task: "Summarize", q: "", out: "", err: "" };
const IM = { p: "", jobs: [], busy: false, note: "", stage: "", promptOut: "", promptErr: "" };
const VM = { p: "", data: null, err: "", idx: 0, el: 0, play: false };
const LA = { state: "idle", progress: 0, loaded: 0, total: 0, text: "", err: "", lost: false, cache: null, persisted: false, usage: null };
let draft = "", libq = "", libf = "all", ren = null;
const NV = { text: "", tab: "map", ai: { kind: "", out: "", err: "", busy: false } };
const NVAI = { sum: ["Summarize", "Summarize these notes clearly: one-sentence overview, then 5 to 8 key points."], study: ["Study notes", "Rewrite these notes as well-structured study notes with headings, short bullets, definitions in bold and a short table if it helps."], rev: ["Revision questions", "Create 8 revision questions with short model answers from these notes. Then add a 5-line quick revision checklist."], pts: ["Important points", "Extract the most important points from these notes as a numbered list, most important first, each one line."] };

/* ---------- Saved settings and data ---------- */
const KEY = "nexa.v5";
const DEFAULT_LOCAL_MODEL = "cpu:onnx-community/SmolLM2-360M-Instruct-ONNX";
let S = { theme: "system", name: "", role: "", style: "balanced", engine: "auto", localModel: "", localReady: false, chats: [], runs: 0, acts: [], ip: { style: "Realistic", ratio: "1:1", quality: "standard", n: 1, enh: true } };
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || localStorage.getItem("nexa.v4") || localStorage.getItem("nexa.v3") || "{}")); } catch { /* ignore */ }
for (const k of ["acts", "chats"]) if (!Array.isArray(S[k])) S[k] = [];
ws.ensure(S); pl.ensure(S);
S.ip = Object.assign({ style: "Realistic", ratio: "1:1", quality: "standard", n: 1, enh: true }, S.ip);
if (!ISTYLES.includes(S.ip.style)) S.ip.style = "Realistic";
if (!IRATIOS[S.ip.ratio]) S.ip.ratio = "1:1";
// Migrate old WebGPU selections to the single CPU/WASM model. This avoids shader-f16 browser errors.
if (S.localModel !== DEFAULT_LOCAL_MODEL) { S.localModel = ""; S.localReady = false; }
delete S.imgs;
function save() { try { S.cur = cur; localStorage.setItem(KEY, JSON.stringify(S, function (k, v) { return k === "status" && "role" in this ? undefined : v; })); } catch { /* storage full or blocked */ } }
const LIB = { images: [], saved: [] };
const URLS = new Map();
const imgURL = (it) => { let u = URLS.get(it.id); if (!u) { u = URL.createObjectURL(it.blob); URLS.set(it.id, u); } return u; };
async function loadLib() {
  try {
    const [im, sv] = await Promise.all([db.all("images"), db.all("saved")]);
    LIB.images = im.sort((a, b) => b.ts - a.ts);
    LIB.saved = sv.sort((a, b) => b.ts - a.ts);
  } catch { /* ignore */ }
  if (["image", "library", "home", "prefs"].includes(view) && !busy && !IM.busy) render();
}

let view = (location.hash || "#home").slice(1), cur = S.chats.some((c) => c.id === S.cur) ? S.cur : null, busy = false, ctl = null, q = "", sure = false, sureChat = false, vt = null;
let online = navigator.onLine, cfg = null, installEvt = null;
const standalone = () => (matchMedia("(display-mode: standalone)").matches || navigator.standalone === true);
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installHelp = () => isIOS() ? "On iPhone or iPad: open this page in Safari, tap the Share button, then tap Add to Home Screen." : "In Chrome: tap the three dots menu, then tap Install app (or Add to Home screen). On a computer, use the install icon at the right end of the address bar.";
async function doInstall() { if (!installEvt) { toast(installHelp()); return; } const e = installEvt; installEvt = null; try { e.prompt(); await e.userChoice; } catch { /* ignore */ } render(); const gb = document.querySelector("#ginstall"); if (gb) gb.hidden = true; }
const chat = () => S.chats.find((c) => c.id === cur);
function log(t, title) { S.acts.unshift({ t, title: String(title).slice(0, 70), ts: Date.now() }); S.acts = S.acts.slice(0, 80); save(); }
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2600); }
const THEME_BG = { light: "#F2F8FD", dark: "#0B1F33" };
function theme(animate) {
  const r = document.documentElement;
  if (animate) { r.classList.add("tt"); clearTimeout(theme.t); theme.t = setTimeout(() => r.classList.remove("tt"), 450); }
  S.theme === "system" ? r.removeAttribute("data-theme") : (r.dataset.theme = S.theme);
  // The browser bar follows the theme. "system" falls back to the two media-aware tags in index.html.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { if (S.theme === "system") m.content = m.dataset.d || m.content; else m.content = THEME_BG[S.theme]; });
}
const isDark = () => S.theme === "dark" || (S.theme === "system" && matchMedia("(prefers-color-scheme:dark)").matches);
const initials = () => (S.name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("") || "N").toUpperCase();
const OFFMSG = "Download the optional offline AI model once while connected. After it is cached, Nexa AI can run without internet.";

/* ---------- On-device AI ---------- */
const TOOLSYS = "You are Nexa AI, a helpful assistant. Follow the user's requested language (English, Urdu or Roman Urdu). Be accurate, clear and organised. Do not invent facts; say when you are unsure.";
const LOCALSYS = "You are Nexa AI running on this device. Be helpful, clear and honest. Reply in the same language the user writes in (English, Urdu or Roman Urdu). Say when you are unsure. Put code in fenced blocks.";
function syncBtn() { const b = document.querySelector(".comp .ib.g"); if (b && view === "chat") { b.dataset.a = busy ? "stop" : "send"; b.setAttribute("aria-label", busy ? "Stop" : "Send"); b.innerHTML = ic(busy ? "stop" : "send"); } }
async function localStream(input, onText, status, sys = LOCALSYS, max = 160, temp = 0.2) {
  busy = true; ctl = new AbortController(); syncBtn();
  let out = "", err = "";
  try {
    if (!off.engineLoaded()) status("Starting the on-device AI from this device (no download)…");
    await off.ensureEngine(S.localModel, () => {}, { allowDownload: false });
    status("");
    out = await off.localChat(input, (t) => { out = t; onText(t); }, ctl.signal, sys, max, temp);
  } catch (e) {
    if (!ctl.signal.aborted) {
      const st = await off.cacheStatus();
      if (!st.present) { S.localReady = false; LA.lost = true; save(); err = "The offline AI files are no longer on this device (browser data may have been cleared). Open Settings to download it again."; }
      else err = "The on-device AI could not start on this device. Close other tabs and try again, or use Repair in Settings. " + ((e && e.message) || "");
    }
  }
  busy = false; ctl = null;
  return { out, err };
}
const CL = { state: "none", note: "", provider: "", model: "" };
async function cloudCheck() {
  CL.state = cloud.getApi() ? "checking" : "none"; CL.note = "";
  if (CL.state === "none") { warmLocal(); return; }
  try { Object.assign(CL, { provider: "", model: "" }, await cloud.health()); } catch { /* aborted */ }
  warmLocal();
  if (["settings", "prefs", "chat", "home"].includes(view) && !busy) render();
}
const localOk = () => S.localReady && S.localModel === DEFAULT_LOCAL_MODEL;
const cloudOk = () => CL.state === "ready" && online;
async function cloudStream(messages, onText, sys, max, temp) {
  busy = true; ctl = new AbortController(); syncBtn();
  let out = "", err = "";
  try { out = await cloud.chat(messages.slice(-30), { onText: (t) => { out = t; onText(t); }, signal: ctl.signal, system: sys, maxTokens: max, temperature: temp }); if (cloud.usedModel && cloud.usedModel !== CL.model) { CL.model = cloud.usedModel; } }
  catch (e) { if (e && e.partial) out = e.partial; if (!ctl.signal.aborted) err = (e && e.message) || "The online AI could not answer."; }
  busy = false; ctl = null;
  return { out, err };
}
// One router for chat and every tool: online AI first, the optional on-device model as the backup.
async function assistantRequest(messages, onText = () => {}, status = () => {}, sys = TOOLSYS, max = 1400, temp = 0.3, mode = "tool") {
  if (cloudOk()) {
    const r = await cloudStream(messages, onText, sys, mode === "chat" ? 8000 : Math.max(max, 4000), mode === "chat" ? 0.6 : temp);
    if (r.out || !localOk() || ctl) return { ...r, via: "cloud" };
    if (!r.err || !/reach|offline|trouble|too long/i.test(r.err)) return { ...r, via: "cloud" };
  }
  if (localOk()) { const local = await localStream(messages.slice(-8), onText, status, sys, mode === "chat" ? 128 : max, mode === "chat" ? 0.15 : temp); return { ...local, via: "local" }; }
  return { out: "", err: !online ? OFFMSG : CL.state === "none" ? "Connect the online AI in Settings, or download the optional offline model." : CL.state === "needskey" ? "The AI server has no key yet. See docs/AI_BACKEND_SETUP.md." : CL.state === "checking" ? "Still connecting to the AI server. Try again in a moment." : "The AI server is not reachable. " + (CL.note || ""), via: "none" };
}
const svcNote = () => (cloudOk() || localOk() || CL.state === "checking" ? "" : `<div class="warn">${!online ? "You are offline and no on-device model is installed. " : CL.state === "needskey" ? "The AI server has no key yet. " : CL.state === "down" ? "The AI server cannot be reached. " : "No AI is connected yet. "}<button class="btn s sm" data-a="nav" data-v="prefs">Open Settings</button></div>`);
function chatEngine() { return cloudOk() ? "cloud" : localOk() ? "local" : CL.state === "checking" ? "checking" : "nolocal"; }

/* ---------- Layout pieces ---------- */
function side() {
  const nav = (id) => { const f = FEAT[id]; return `<button class="nav${view === id ? " on" : ""}${f.net === "net" ? " netonly" : ""}" data-a="nav" data-v="${id}"${view === id ? ' aria-current="page"' : ""}>${ic(f.i)}<span class="nl">${f.t}</span>${f.net === "net" ? `<span class="nb" title="Needs internet">${ic("cloud")}</span>` : ""}</button>`; };
  const rec = S.chats.slice(0, 4);
  $("#side").innerHTML = `<div class="logo">${logo("lgs")}Nexa AI</div><div class="tag">Your Intelligence. Beyond Limits.</div>
  <div class="netpill ${online ? "on" : "off"}" role="status"><i></i>${online ? "Online" : "Offline mode"}</div>
  <button class="nav new" data-a="newchat">${ic("plus")}New conversation</button>
  ${GROUPS.map(([g, ids]) => (g ? `<div class="sec">${g}</div>` : "") + ids.map(nav).join("")).join("")}
  ${rec.length ? `<div class="sec">Recent chats</div>${rec.map((c) => `<button class="rc" data-a="open" data-id="${c.id}">${ic("chat")}<span>${esc(c.title)}</span></button>`).join("")}` : ""}
  
  <div class="sp"></div>
  <button class="nav" data-a="flip">${ic(isDark() ? "sun" : "moon")}${isDark() ? "Light theme" : "Dark theme"}</button>
  ${standalone() ? "" : `<button class="nav" data-a="install">${ic("dl")}Install app</button>`}
  <button class="me" data-a="nav" data-v="prefs" aria-label="Open profile"><span class="av">${esc(initials())}</span><div><b>${esc(S.name || "Guest")}</b><span>${esc(S.role || "Nexa member")}</span></div></button>`;
  $("#mb").innerHTML = ic("menu"); $("#toplogo").innerHTML = logo("lgt") + "Nexa AI";
}
const head = (id) => { const f = FEAT[id]; return `<div class="sh"><div class="ico">${ic(f.i)}</div><div><h1>${f.t}</h1><div class="mut">${f.d || ""}</div></div></div><div class="bdgrow">${bdg(f.net)}</div>`; };
const sel = (s, k, l, c, lab) => `<label>${l}<select data-s="${s}" data-k="${k}" aria-label="${l}">${c.map((x) => `<option value="${esc(x)}"${String(OPT[s][k]) === String(x) ? " selected" : ""}>${esc((lab && lab[x]) || x)}</option>`).join("")}</select></label>`;
const week = () => { const o = []; for (let d = 6; d >= 0; d--) { const a = new Date(); a.setHours(0, 0, 0, 0); a.setDate(a.getDate() - d); const s = a.getTime(), e = s + 864e5; o.push({ l: a.toLocaleDateString(undefined, { weekday: "short" }), n: S.acts.filter((x) => x.ts >= s && x.ts < e).length }); } return o; };
const actRow = (a) => { const t = ACT[a.t] || ACT.chat; return `<div class="row"><div class="ico">${ic(t[0])}</div><span class="t">${esc(a.title)}</span><small>${t[1]} · ${ago(a.ts)}</small></div>`; };
const noact = () => `<div class="empty">${EMPTY_ILL}<span>Nothing yet. Open a studio and your work will show up here.</span></div>`;
const outBar = (id, hasOut) => hasOut ? `<button class="btn s" data-a="copy" data-i="tool">${ic("copy")}Copy</button><button class="btn s" data-a="sv" data-id="${id}">${ic("mark")}Save</button><button class="btn s" data-a="dlt" data-id="${id}" data-f="txt">${ic("dl")}.txt</button><button class="btn s" data-a="dlt" data-id="${id}" data-f="md">${ic("dl")}.md</button>` : "";

/* ---------- Views ---------- */
function msgH(m, i, a) {
  const cls = m.role === "assistant" ? " md" : "";
  const body = m.error ? `<span class="err">${esc(m.error)}</span>` : m.role === "user" ? esc(m.content) : md(m.content) || (m.status ? `<span class="mut">${esc(m.status)}</span>` : DOTS);
  const acts = m.role === "assistant" && m.content && !busy ? `<div class="acts"><button class="ib" data-a="copy" data-i="${i}" aria-label="Copy reply" title="Copy reply">${ic("copy")}</button><button class="ib" data-a="savemsg" data-i="${i}" aria-label="Save reply" title="Save to Library">${ic("mark")}</button>${i === a.length - 1 ? `<button class="ib" data-a="regen" aria-label="Regenerate reply" title="Regenerate reply">${ic("redo")}</button>` : ""}${m.via === "local" ? '<span class="via">Local AI</span>' : ""}</div>` : "";
  return `<div class="m ${m.role === "user" ? "u" : "a"}"><div class="b${cls}" dir="auto">${body}</div>${acts}</div>`;
}
function tileH(j) {
  const ar = j.ratio.replace(":", "/");
  if (j.state === "done") return `<figure class="tile" style="aspect-ratio:${ar}"><button data-a="iopen" data-id="${j.id}" aria-label="Open image"><img alt="${esc(j.prompt)}" src="${imgURL(j.item)}"></button></figure>`;
  if (j.state === "error") return `<div class="tile bad" style="aspect-ratio:${ar}"><div>${ic("x")}<p>${esc(j.err)}</p>${j.err !== "Stopped" ? `<button class="btn s sm" data-a="iretry" data-id="${j.id}" data-net>Try again</button>` : ""}</div></div>`;
  return `<div class="tile wait" style="aspect-ratio:${ar}"><div>${j.state === "generating" ? '<span class="spin"></span>' : ""}<p>${j.state === "queued" ? "Waiting to start…" : "Generating"}<span class="tm" data-t0="${j.t0 || 0}"></span></p><i class="pbar"></i></div></div>`;
}
const tilesH = () => IM.jobs.map(tileH).join("");
const istatH = () => { if (IM.stage) return IM.stage; const d = IM.jobs.filter((j) => j.state === "done").length, f = IM.jobs.filter((j) => j.state === "error").length; return IM.jobs.length ? `${d} of ${IM.jobs.length} ready${f ? `, ${f} failed` : ""}` : ""; };
const NET = "";

const V = {
  home() {
    const h = new Date().getHours(), g = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening", n = S.chats.reduce((a, c) => a + c.msgs.length, 0), w = week(), mx = Math.max(1, ...w.map((x) => x.n));
    const ids = ["chat", "lab", "projects", "timeline", "portfolio", "vault", "notes", "prompts", "write", "code", "study", "sum", "tr", "idea", "image", "video", "pdf", "library"];
    return `<section class="hero"><div class="copy"><h1>${g}, <span class="gt">${esc(S.name || "there")}</span></h1><p>Your Intelligence. Beyond Limits. An AI assistant, project planner and portfolio builder in one calm workspace. Your chats, notes and files stay in this browser.</p><div class="hb"><button class="a" data-a="nav" data-v="chat">Start chatting</button><button class="b" data-a="nav" data-v="notes">Visualize notes</button></div></div>${HERO_ILL}</section>
    <div class="grid"><div class="card stat" style="--i:0"><b>${S.chats.length}</b><span class="mut">Conversations</span></div><div class="card stat" style="--i:1"><b>${LIB.images.length}</b><span class="mut">Saved images</span></div><div class="card stat" style="--i:2"><b>${S.runs}</b><span class="mut">Creations</span></div><div class="card stat" style="--i:3"><b>${LIB.saved.length}</b><span class="mut">Saved texts</span></div></div>
    <div class="card modecard"><div><b>${cloudOk() ? "Online AI is connected" : localOk() ? "On-device AI is ready" : "Connect your AI"}</b><div class="mut">${cloudOk() ? "Chat and every tool use the online AI. Your chats, notes and files stay in this browser." : localOk() ? "Chat and tools run on this device with the small offline model." : "Add your AI server address in Settings (one-time setup), or download the small offline model."}</div><div class="legend2">${bdg("ai")}${bdg("off")}</div></div></div>
    <h2>Tools</h2><div class="grid">${ids.map((id, k) => `<button class="card" style="--i:${k}" data-a="nav" data-v="${id}"><div class="ico">${ic(FEAT[id].i)}</div><b>${FEAT[id].t}</b><div class="mut">${FEAT[id].d}</div><div class="cardfoot">${bdg(FEAT[id].net)}<span class="go">Open ${ic("arrow")}</span></div></button>`).join("")}</div>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))"><div><h2 style="margin-top:10px">Recent activity</h2>${S.acts.slice(0, 5).map(actRow).join("") || noact()}${S.acts.length ? `<button class="btn s" data-a="nav" data-v="history">View all activity</button>` : ""}</div>
    <div><h2 style="margin-top:10px">Last 7 days</h2><div class="card"><div class="wk" role="img" aria-label="Activity per day over the last 7 days: ${w.map((x) => x.l + " " + x.n).join(", ")}">${w.map((x) => `<div><b>${x.n}</b><i class="${x.n ? "" : "z"}" style="height:${x.n ? Math.max(8, (x.n / mx) * 80) : 4}px"></i><span>${x.l}</span></div>`).join("")}</div></div></div></div>`;
  },
  chat() {
    const c = chat(), ms = c ? c.msgs : [], eng = chatEngine();
    const engLine = eng === "cloud" ? `<span class="bdg net">${ic("cloud")}Online AI${CL.model ? " · " + esc(CL.model) : ""}</span>` : eng === "local" ? `<span class="bdg off">${ic("cpu")}On-device AI</span>` : "";
    const blocked = eng === "nolocal" ? (CL.state === "none" ? "Connect the online AI in Settings to start chatting (or download the optional offline model)." : CL.state === "needskey" ? "The AI server is running but has no AI key yet. See docs/AI_BACKEND_SETUP.md." : CL.state === "down" ? "The AI server cannot be reached right now. " + esc(CL.note) : "Download the optional Nexa AI model in Settings to start chatting.") : eng === "checking" ? "Connecting to the AI server…" : "";
    return `<div class="chatw">${ms.length ? `<div class="chead">${ren === c.id ? `<input type="text" id="rn" maxlength="80" dir="auto" value="${esc(c.title)}" aria-label="Conversation name">` : `<b dir="auto">${esc(c.title)}</b>`}<div class="bar"><button class="btn s sm" data-a="rename" data-id="${c.id}">${ic("edit")}<span>Rename</span></button><button class="btn s sm" data-a="export">${ic("dl")}<span>Export</span></button><button class="btn s sm" data-a="newchat">${ic("plus")}<span>New chat</span></button><button class="btn sm ${sureChat ? "d" : "s"}" data-a="clearchat">${ic("trash")}<span>${sureChat ? "Tap again to clear" : "Clear conversation"}</span></button></div></div>` : ""}
    <div id="msgs" class="msgs">${ms.length ? ms.map((m, i) => msgH(m, i, ms)).join("") : `<div class="cta">${CHAT_ILL}<h1>How can I help?</h1><p class="mut" style="margin:0">Ask a question, get a draft or work through a problem.</p>${blocked ? "" : `<div class="chips" style="justify-content:center">${["Explain quantum computing simply", "Draft a polite follow-up email", "Plan a 3-day study schedule"].map((t) => `<button class="chip" data-a="chip" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div>`}</div>`}</div>
    ${blocked ? `<div class="warn">${blocked} <button class="btn s sm" data-a="nav" data-v="prefs">Open Settings</button></div>` : ""}
    <div class="eng">${engLine}</div>
    <div class="comp"><textarea id="inp" rows="2" dir="auto" placeholder="${blocked ? "Chat is unavailable right now" : "Message Nexa AI (Enter to send, Shift+Enter for a new line)"}" aria-label="Message"${blocked ? " disabled" : ""}>${esc(draft)}</textarea><button class="ib g" data-a="${busy ? "stop" : "send"}" aria-label="${busy ? "Stop" : "Send"}"${blocked ? " disabled" : ""}>${ic(busy ? "stop" : "send")}</button></div></div>`;
  },
  library() {
    const f = [["all", "All"], ["images", "Images"], ["texts", "Saved texts"], ["chats", "Chats"]];
    return `<h1>Your <span class="gt">Library</span></h1><p class="mut">Everything you saved lives on this device and works offline. ${bdg("off")}</p>
    <div class="searchbox">${ic("search")}<input type="text" id="lq" placeholder="Search images, texts and chats" value="${esc(libq)}" aria-label="Search the library"></div>
    <div class="tabs">${f.map(([k, l]) => `<button class="chip${libf === k ? " on" : ""}" data-a="libf" data-f="${k}">${l}</button>`).join("")}</div><div id="libres">${libH()}</div>`;
  },
  history() {
    const l = S.chats.filter((c) => c.title.toLowerCase().includes(q.toLowerCase()));
    return `<h1>Recent <span class="gt">activity</span></h1><p class="mut">Everything you have made in Nexa AI on this device. ${bdg("off")}</p>
    <h2>Activity</h2>${S.acts.map(actRow).join("") || noact()}
    <h2>Conversations</h2><input type="text" id="q" placeholder="Search conversations" value="${esc(q)}" aria-label="Search conversations" style="margin-bottom:12px">${l.map((c) => `<div class="row"><button class="t" data-a="open" data-id="${c.id}">${ren === "h" + c.id ? `<input type="text" id="rn" maxlength="80" dir="auto" value="${esc(c.title)}" aria-label="Conversation name">` : esc(c.title)}<div class="mut" style="font-size:12px">${new Date(c.ts).toLocaleString()} · ${c.msgs.length} messages</div></button><button class="ib" data-a="rename" data-id="h${c.id}" aria-label="Rename conversation" title="Rename">${ic("edit")}</button><button class="ib" data-a="del" data-id="${c.id}" aria-label="Delete conversation">${ic("trash")}</button></div>`).join("") || '<p class="mut">No conversations yet.</p>'}`;
  },
  prefs() {
    return `<h1>Profile and <span class="gt">settings</span></h1><p class="mut">${bdg("off")}</p>
    <div class="card" style="margin-top:16px"><div class="pf"><span class="av">${esc(initials())}</span><div><input type="text" id="nm" maxlength="40" placeholder="Your name" value="${esc(S.name)}" aria-label="Your name"><input type="text" id="rl" maxlength="40" placeholder="Role, for example Student" value="${esc(S.role)}" aria-label="Your role" style="margin-top:8px"></div></div></div>
    <h2>Answer style</h2><div class="tabs">${[["concise", "Concise"], ["balanced", "Balanced"], ["detailed", "Detailed"]].map(([k, l]) => `<button class="chip${S.style === k ? " on" : ""}" data-a="style" data-t="${k}">${l}</button>`).join("")}</div>
    <h2>Theme</h2><div class="tabs" role="group" aria-label="Theme">${[["system", "System"], ["light", "Light"], ["dark", "Dark"]].map(([t, l]) => `<button class="chip${S.theme === t ? " on" : ""}" data-a="theme" data-t="${t}" aria-pressed="${S.theme === t}">${t === "light" ? ic("sun") : t === "dark" ? ic("moon") : ic("cpu")}${l}</button>`).join("")}</div><p class="note">Light and Dark both use the Nexa blue palette. System follows your device. Your choice is remembered.</p>
    <h2>Online AI</h2><div class="card" id="apiBox">${apiH()}</div>
    <h2>Offline AI backup (optional)</h2><div class="card" id="laBox">${laH()}</div>
    <h2>App and storage</h2><div class="card"><div id="stor" class="mut">Checking storage…</div><div class="bar">${standalone() ? "" : `<button class="btn" data-a="install">${ic("dl")}Install Nexa AI</button>`}<button class="btn s" data-a="persist">Keep my data safe</button></div><p class="note">${standalone() ? "Nexa AI is installed on this device." : installEvt ? "Install adds Nexa AI to your home screen or desktop and lets it open without internet." : esc(installHelp())}</p></div>
    <h2>Backup and restore</h2>${ws.backupCard()}
    <h2>Your usage</h2><div class="grid"><div class="card stat"><b>${S.chats.length}</b><span class="mut">Conversations</span></div><div class="card stat"><b>${S.runs}</b><span class="mut">Creations</span></div><div class="card stat"><b>${LIB.images.length}</b><span class="mut">Saved images</span></div></div>
    <h2>Access</h2><div class="card"><p class="mut" style="margin-top:0">${gate.mode() === "google" ? "You are signed in with Google as <b>" + esc(gate.email()) + "</b> on this device." : gate.mode() === "guest" ? "You are using Nexa AI on this device. Signing out only locks the app here." : "You are signed in with an access code on this device."} Signing out only locks the app here. Your chats, notes and files stay on this device.</p><div class="bar"><button class="btn s" data-a="signout">Sign out</button></div></div>
    <h2>Data</h2><p class="mut">Chats, saved files and settings are stored in this browser. AI prompts are processed by the optional on-device model. Nexa AI does not send prompts to a cloud AI provider.</p><button class="btn ${sure ? "d" : "s"}" data-a="clear">${sure ? "Tap again to delete everything" : "Delete all my data"}</button>`;
  },
};
function studio(id) {
  const c = STU[id], t = T[id], w = !!c.edit;
  const outH = w ? `<textarea id="wout" class="wout" rows="14" dir="auto" aria-label="Generated text. You can edit it." placeholder="Your text appears here. You can edit it before copying.">${esc(t.out)}</textarea>${t.err ? `<div class="warn err" style="margin-top:10px">${esc(t.err)}</div>` : ""}`
    : `<div class="card out b md" id="tout" dir="auto">${t.err ? `<span class="err">${esc(t.err)}</span>` : t.out ? md(t.out) : busy ? DOTS : '<span class="mut">Results appear here.</span>'}</div>`;
  return `<div class="studio">${head(id)}${svcNote("chat")}<div class="opts">${c.opts.map(([k, l, ch]) => sel(id, k, l, ch)).join("")}</div>
  <textarea id="tin" rows="6" dir="auto" placeholder="${esc(c.ph)}" aria-label="Input">${esc(t.v)}</textarea>${c.note ? `<p class="note">${c.note}</p>` : ""}
  ${c.ex.length ? `<div class="chips">${c.ex.map((x) => `<button class="chip" data-a="fill" data-t="${esc(x)}">${esc(x)}</button>`).join("")}</div>` : ""}
  <div class="bar"><button class="btn" data-a="${busy ? "stop" : "trun"}"${busy ? "" : NET}>${ic(busy ? "stop" : FEAT[id].i)}${busy ? "Stop" : c.run}</button>${t.out && !busy ? outBar(id, true) : ""}</div><div class="note" id="lstat" aria-live="polite"></div>
  ${w && t.out && !busy ? `<div class="chips">${REFINE.map(([l, x]) => `<button class="chip" data-a="refine" data-t="${esc(x)}"${NET}>${l}</button>`).join("")}</div>` : ""}${outH}</div>`;
}
for (const k in STU) V[k] = () => studio(k);
V.lab = () => ws.ideaView();
V.projects = () => ws.projectsView();
V.timeline = () => ws.timelineView();
V.portfolio = () => ws.portfolioView();
V.vault = () => ws.vaultView();
V.prompts = () => pl.view(S, ic, head);
ws.init({ S: () => S, save, render, toast, go, ic, db, copy, dl, log, svcNote, empty: EMPTY_ILL, view: () => view, ask: assistantRequest, aiReady: () => cloudOk() || localOk(), stop: () => { if (ctl) ctl.abort(); }, reload: loadLib });

/* ---------- Notes visualizer (free: runs fully in the browser) ---------- */
function nvH() {
  if (!NV.text.trim()) return `<div class="empty">${EMPTY_ILL}<span>Paste your notes above. Headings, bullets and "term: meaning" lines work best.</span></div>`;
  if (NV.tab === "ai") return nvAiH();
  if (NV.tab === "map") { const r = vis.parseNotes(NV.text); return `<div class="mm">${vis.mindmapSVG(r.root)}</div>${r.truncated ? '<p class="note">Your notes are long, so the map shows the first part.</p>' : ""}${!r.structured ? '<p class="note">Tip: add headings (# Title) and bullets (- point) for a neater map.</p>' : ""}`; }
  if (NV.tab === "points") { const k = vis.keyPoints(NV.text, 6); return k.length ? `<ol class="kp">${k.map((x) => `<li dir="auto">${esc(x)}</li>`).join("")}</ol><p class="note">The most important sentences, picked from your own notes.</p>` : '<p class="mut">Add a few full sentences.</p>'; }
  if (NV.tab === "cards") { const c = vis.flashcards(NV.text); return c.length ? `<div class="fcs">${c.map((x) => `<button class="fc" data-a="fcflip"><small>Question</small><b dir="auto">${esc(x.q)}</b><span class="ans" dir="auto">${esc(x.a)}</span></button>`).join("")}</div><p class="note">Tap a card to see the answer.</p>` : '<p class="mut">No flashcards found. Write lines like "Term: meaning" to make them.</p>'; }
  const k = vis.keywords(NV.text); return k.length ? `<div class="chips">${k.map(([w, n]) => `<span class="pill kw">${esc(w)} <b>${n}</b></span>`).join("")}</div>` : '<p class="mut">Add more text.</p>';
}
function nvAiH() {
  const a = NV.ai, b = a.out && !a.busy ? `<div class="bar"><button class="btn s" data-a="nvaicopy">${ic("copy")}Copy</button><button class="btn s" data-a="nvaisave">${ic("mark")}Save</button><button class="btn s" data-a="nvaidl" data-f="md">${ic("dl")}.md</button><button class="btn s" data-a="nvaidl" data-f="txt">${ic("dl")}.txt</button></div>` : "";
  return `${a.err ? `<div class="warn err">${esc(a.err)}</div>` : ""}<div class="card out b md" id="nvai" dir="auto">${a.out ? md(a.out) : a.busy ? DOTS : '<span class="mut">Choose an AI action above. Results appear here.</span>'}</div>${b}<div class="note" id="nvstat" aria-live="polite"></div>`;
}
async function nvAi(kind) {
  const text = NV.text.trim(), a = NV.ai; if (!text || a.busy) return toast(text ? "Please wait…" : "Paste some notes first.");
  if (!cloudOk() && !localOk()) { NV.tab = "ai"; a.err = !online ? OFFMSG : "AI actions need the online AI. Connect it in Settings. The mind map, key points and flashcards still work without it."; a.out = ""; return render(); }
  Object.assign(a, { kind, out: "", err: "", busy: true }); NV.tab = "ai"; render();
  const r = await assistantRequest([{ role: "user", content: `${NVAI[kind][1]} Reply in the same language as the notes. Use only what the notes contain; do not invent facts.\n\nNotes:\n${text.slice(0, 12000)}` }], (t) => { a.out = t; const e = $("#nvai"); if (e && view === "notes") e.innerHTML = md(t); }, (m) => { const e = $("#nvstat"); if (e) e.textContent = m; }, TOOLSYS, 1600, 0.3);
  a.busy = false; a.out = r.out || a.out; a.err = r.err || ""; if (r.out) { S.runs++; log("notes", NVAI[kind][0] + ": " + text.slice(0, 40)); save(); } render();
}
async function nvUpload(file) {
  if (!file) return;
  if (file.size > 2 * 1048576) return toast("That file is larger than 2 MB. Paste the important part instead.");
  if (!/\.(txt|md|markdown|csv|json|log)$/i.test(file.name) && !/^text\//.test(file.type)) return toast("Please choose a text file (.txt, .md, .csv or .json). For PDFs use the PDF assistant.");
  try { NV.text = (await file.text()).slice(0, 60000); NV.tab = "map"; render(); toast("Notes loaded from " + file.name); } catch { toast("Could not read that file."); }
}
async function nvPng() {
  const svg = vis.mindmapSVG(vis.parseNotes(NV.text).root), u = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })), im = new Image();
  im.onload = () => { const sc = Math.min(2, 8000 / im.width), c = document.createElement("canvas"); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); c.toBlob((b) => { if (b) dl("nexa-mindmap.png", b); URL.revokeObjectURL(u); }, "image/png"); };
  im.onerror = () => toast("Could not make the picture."); im.src = u;
}
V.notes = () => `<div class="studio wide">${head("notes")}
  <textarea id="nvin" rows="9" dir="auto" placeholder="Paste your notes here…" aria-label="Your notes">${esc(NV.text)}</textarea>
  <div class="chips"><button class="chip" data-a="nvex">Load an example</button><label class="chip filebtn">${ic("plus")} Upload a text file<input type="file" id="nvfile" accept=".txt,.md,.markdown,.csv,.json,.log,text/*" hidden></label></div>
  <div class="chips" aria-label="AI actions">${Object.entries(NVAI).map(([k, v]) => `<button class="chip ai" data-a="nvai" data-k="${k}"${NV.ai.busy ? " disabled" : ""}>${ic("wand")}${v[0]}</button>`).join("")}</div>
  <div class="tabs">${[["map", "Mind map"], ["points", "Key points"], ["cards", "Flashcards"], ["keys", "Keywords"], ["ai", "AI results"]].map(([k, l]) => `<button class="chip${NV.tab === k ? " on" : ""}" data-a="nvtab" data-t="${k}">${l}</button>`).join("")}</div>
  <div id="nvout">${nvH()}</div>
  <div class="bar"><button class="btn s" data-a="nvsave">${ic("mark")}Save notes</button><button class="btn s" data-a="nvsvg">${ic("dl")}Mind map .svg</button><button class="btn s" data-a="nvpng">${ic("dl")}Mind map .png</button></div>
  <p class="note">The mind map, key points, flashcards and keywords are free, private and run on your device with no limit. The AI actions use the online AI when it is connected.</p></div>`;

V.image = () => `<div class="studio wide">${head("image")}
  <p class="note">Creates a detailed image-generation prompt. It does not render an image file; no image-generation provider is connected in this release.</p>
  <label>Describe the image you want</label><textarea id="ipr" rows="5" dir="auto" placeholder="Describe the subject, setting, mood and important details…">${esc(IM.p)}</textarea>
  <div class="opts"><label>Visual style<select data-s="image" data-k="style">${ISTYLES.map((x) => `<option value="${esc(x)}"${S.ip.style === x ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label><label>Aspect ratio<select data-s="image" data-k="ratio">${Object.keys(IRATIOS).map((x) => `<option value="${x}"${S.ip.ratio === x ? " selected" : ""}>${esc(IRATIOS[x])}</option>`).join("")}</select></label></div>
  <div class="bar"><button class="btn" data-a="iprompt">${ic("wand")}Create image prompt</button></div>
  ${IM.promptErr ? `<div class="warn err">${esc(IM.promptErr)}</div>` : ""}
  ${IM.promptOut ? `<div class="card out"><h2>Ready-to-use image prompt</h2><div dir="auto" style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(IM.promptOut)}</div><div class="bar"><button class="btn s" data-a="ipcopy">${ic("copy")}Copy prompt</button><button class="btn s" data-a="ipsave">${ic("mark")}Save to Library</button></div></div>` : ""}
</div>`;
V.video = () => `<div class="studio wide">${head("video")}
  <label>What should the video be about?</label><textarea id="vpr" rows="4" dir="auto" placeholder="Describe your video idea…">${esc(VM.p)}</textarea>
  <div class="opts">${sel("video", "style", "Video style", VST)}${sel("video", "dur", "Duration", VDU)}</div>
  <div class="bar"><button class="btn" data-a="vgen">${ic("play")}Create video plan</button>${VM.data ? `<button class="btn s" data-a="vcopy">${ic("copy")}Copy storyboard</button>` : ""}</div>
  <p class="note">Creates a full production blueprint: hook, script, scenes, camera directions, on-screen text, transitions, asset list, thumbnail prompt, music notes, YouTube metadata and subtitles. The preview is an animatic, not a rendered MP4. No account connection or direct upload.</p>
  ${VM.err ? `<div class="warn err">${esc(VM.err)}</div>` : ""}
  ${VM.data ? `<div class="card" style="margin:14px 0"><h2 style="margin-top:0">${esc(VM.data.title)}</h2><b>Opening hook</b><p class="mut">${esc(VM.data.hook || "")}</p><b>YouTube description</b><p class="mut" style="white-space:pre-wrap">${esc(VM.data.description || "")}</p><b>Suggested tags</b><p class="mut">${esc((VM.data.tags || []).join(" · "))}</p><b>Thumbnail image prompt</b><p class="mut" style="white-space:pre-wrap">${esc(VM.data.thumbnailPrompt || "")}</p><b>Music & sound design</b><p class="mut">${esc(VM.data.music || "")}</p><b>Closing call to action</b><p class="mut">${esc(VM.data.cta || "")}</p><div class="bar"><button class="btn s" data-a="vmeta">${ic("copy")}Copy YouTube details</button><button class="btn s" data-a="vthumb">${ic("copy")}Copy thumbnail prompt</button><button class="btn s" data-a="vnarr">${ic("copy")}Copy narration</button><button class="btn s" data-a="vmd">${ic("dl")}Download full production pack</button><button class="btn s" data-a="vshots">${ic("dl")}Download shot list</button><button class="btn s" data-a="vsrt">${ic("dl")}Download subtitles (.srt)</button><a class="btn s" href="https://studio.youtube.com/" target="_blank" rel="noopener">Open YouTube Studio manually</a></div></div><div id="player">${playerH()}</div><h2>Scene-by-scene production plan</h2><div class="card">${VM.data.scenes.map((x, i) => `<button class="row" style="width:100%;text-align:left" data-a="vseek" data-i="${i}"><span class="ico">${i+1}</span><span class="t"><b>${esc(x.title)}</b><div class="mut">${esc(x.visual)}</div><small>${esc(x.camera)} · ${x.seconds}s</small><div class="mut" style="white-space:normal;margin-top:5px">On-screen: ${esc(x.onscreen)}<br>Transition: ${esc(x.transition)}<br>Assets: ${esc(x.assets)}<br>Voice-over: ${esc(x.narration)}</div></span></button>`).join("")}</div>` : ""}
</div>`;
V.pdf = () => `<div class="studio wide">${head("pdf")}
  <p class="note">Choose a text-based PDF up to 4 MB. Nexa extracts the first 30 pages (up to 12,000 characters), then analyzes them with the optional on-device model. Scanned-image PDFs need OCR, which is not included.</p>
  <label>Choose PDF<input id="pdff" type="file" accept="application/pdf,.pdf"></label>
  ${PDF.file ? `<div class="card"><b>${esc(PDF.file.name)}</b><div class="mut">${mb(PDF.file.size)} selected</div></div>` : ""}
  <label>What should Nexa do?<select id="pdft">${Object.keys(PDFT).map((x) => `<option value="${esc(x)}"${PDF.task === x ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label>
  <label>Optional question or focus<textarea id="pdfq" rows="3" placeholder="Ask a question or tell Nexa what to focus on…">${esc(PDF.q)}</textarea></label>
  <div class="bar"><button class="btn" data-a="pdfrun">${ic("file")}Analyze PDF</button>${PDF.out ? `<button class="btn s" data-a="sv" data-id="pdf">${ic("mark")}Save result</button><button class="btn s" data-a="dlt" data-id="pdf" data-f="txt">${ic("dl")}Download</button>` : ""}</div>
  ${PDF.err ? `<div class="warn err">${esc(PDF.err)}</div>` : ""}
  ${PDF.out ? `<div class="card out md" id="tout" dir="auto">${md(PDF.out)}</div>` : ""}
</div>`;
function libMatches() {
  const k = libq.trim().toLowerCase(), has = (...s) => !k || s.some((x) => String(x || "").toLowerCase().includes(k));
  return {
    images: LIB.images.filter((x) => has(x.prompt, x.enhanced, x.style)),
    texts: LIB.saved.filter((x) => has(x.title, x.body, x.tool)),
    chats: S.chats.filter((c) => has(c.title, ...c.msgs.map((m) => m.content))),
  };
}
function libH() {
  const m = libMatches(), sh = (k) => libf === "all" || libf === k;
  const parts = [];
  if (sh("images") && m.images.length) parts.push(`<h2>Images (${m.images.length})</h2><div class="gal">${m.images.map((x) => `<button data-a="iopen" data-id="${x.id}" aria-label="Open image: ${esc(x.prompt)}"><img alt="" loading="lazy" src="${imgURL(x)}"></button>`).join("")}</div>`);
  if (sh("texts") && m.texts.length) parts.push(`<h2>Saved texts (${m.texts.length})</h2>${m.texts.map((x) => `<div class="row"><div class="ico">${ic((ACT[x.tool] || ACT.write)[0])}</div><button class="t" data-a="topen" data-id="${x.id}">${esc(x.title)}<div class="mut" style="font-size:12px">${(ACT[x.tool] || ACT.write)[1]} · ${ago(x.ts)}</div></button><button class="ib" data-a="tdel" data-id="${x.id}" aria-label="Delete saved text">${ic("trash")}</button></div>`).join("")}`);
  if (sh("chats") && m.chats.length) parts.push(`<h2>Chats (${m.chats.length})</h2>${m.chats.map((c) => `<div class="row"><div class="ico">${ic("chat")}</div><button class="t" data-a="open" data-id="${c.id}">${esc(c.title)}<div class="mut" style="font-size:12px">${ago(c.ts)} · ${c.msgs.length} messages</div></button><button class="ib" data-a="del" data-id="${c.id}" aria-label="Delete conversation">${ic("trash")}</button></div>`).join("")}`);
  return parts.join("") || `<div class="empty">${EMPTY_ILL}<span>${libq ? "Nothing matches your search." : "Nothing saved yet. Use Save on a result, or generate an image."}</span></div>`;
}
function apiH() {
  const st = CL.state, badge = st === "ready" ? `<span class="bdg off">${ic("check")}Connected${CL.provider ? " · " + esc(CL.provider) : ""}${CL.model ? " · " + esc(CL.model) : ""}</span>` : st === "needskey" ? '<span class="bdg net">Server found, key missing</span>' : st === "down" ? '<span class="bdg net">Not reachable</span>' : st === "checking" ? '<span class="bdg net">Checking…</span>' : '<span class="bdg net">Not connected</span>';
  return `<p class="mut" style="margin-top:0">Nexa AI answers through your own small AI server. The AI key lives only on that server, never in this website. Setup takes about 10 minutes, once: see <b>docs/AI_BACKEND_SETUP.md</b> in the repository.</p>
  <label>AI server address<input type="url" id="apiurl" inputmode="url" placeholder="https://nexa-ai-api.your-name.workers.dev" value="${esc(cloud.getApi())}" aria-label="AI server address" autocomplete="off"></label>
  <div class="bar"><button class="btn" data-a="apisave" data-net>Save and test</button>${cloud.getApi() ? '<button class="btn s" data-a="apiclear">Disconnect</button>' : ""}${badge}</div>
  ${CL.note ? `<p class="note">${esc(CL.note)}</p>` : ""}<p class="note">Free AI plans have daily limits. If the limit is reached, Nexa AI tells you and you can try again later. It is not unlimited.</p>`;
}
function setupCardH() { return `<div class="card" id="laBox" style="margin-bottom:12px">${laH()}</div>`; }
const fmtMB = (n) => n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : Math.max(1, Math.round(n / 1048576)) + " MB";
function laH() {
  const unsupported = typeof WebAssembly === "undefined" || (LA.cache && LA.cache.supported === false);
  const freeB = LA.usage ? LA.usage.quota - LA.usage.used : 0;
  const lowSpace = LA.usage && freeB > 0 && freeB < 600 * 1048576;
  const info = S.localInfo || {};
  const intro = `<p class="mut" style="margin-top:0">An optional small AI that lives on this device. Download it once and it is reused every time you open Nexa AI. It is used automatically when the online AI is unavailable or you are offline. Answers are shorter and simpler than the online AI.</p>`;
  const limits = `<p class="note">Where it is stored: in this browser, on this device only. If you clear this site's data, uninstall the browser or use private mode, the model is removed and you will need to download it again. Some browsers (for example Safari on iPhone) may also clear site data of sites you have not opened for a while. Chats and notes you saved are not affected unless you clear all site data.</p>`;
  if (LA.state === "loading") {
    const pct = Math.round(LA.progress * 100), sizeTxt = LA.total ? `${fmtMB(LA.loaded)} of ${fmtMB(LA.total)}` : "Starting…";
    const tail = LA.progress >= 0.999 ? "Almost done. Starting the model for the first time, this can take up to a minute." : esc(LA.text || "Downloading…");
    return `${intro}<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div><p class="note"><b>${pct}%</b> · ${esc(sizeTxt)} · ${tail}<br>Keep this tab open. If it stops, tap Continue: files that already finished are kept and will not be downloaded again.</p>`;
  }
  if (LA.state === "checking" && !S.localReady) return `${intro}<p class="note">Checking this device…</p>`;
  if (S.localReady && LA.state !== "error") {
    const sz = (LA.cache && LA.cache.bytes) || info.bytes || 0, when = info.at ? new Date(info.at).toLocaleDateString() : "";
    return `${intro}<div class="warn ok">${ic("check")} <b>Installed on this device.</b> No download needed${sz ? ` · ${fmtMB(sz)}` : ""}${when ? ` · installed ${esc(when)}` : ""}.</div>
    <p class="note">${LA.persisted ? "Browser storage protection: on. The browser will not remove it automatically." : "Browser storage protection: not guaranteed. The browser may remove it when the device is low on space."}</p>
    <div class="bar">${LA.persisted ? "" : `<button class="btn s" data-a="persist">Ask the browser to keep it</button>`}<button class="btn s" data-a="laRepair">Repair (download again)</button><button class="btn s" data-a="laRemove">Remove${sz ? " and free " + fmtMB(sz) : ""}</button></div>${limits}`;
  }
  if (unsupported) return `${intro}<div class="warn err">This browser cannot store the model (it needs WebAssembly and browser cache storage, in a secure https page). Try a recent Chrome, Edge or Firefox. The online AI and all other features still work.</div>`;
  const resume = LA.err ? "Continue download" : "Download on-device AI model";
  return `${intro}${LA.lost ? `<div class="warn">The downloaded model is no longer on this device, probably because browser data was cleared. It is not installed now.</div>` : ""}${LA.err ? `<div class="warn err">${esc(LA.err)}</div>` : ""}
  <p class="note"><b>Before you download:</b> it is a large one-time download (a few hundred MB, the exact size is shown while it downloads). Use Wi-Fi.${LA.usage ? ` Free space on this device: about ${fmtMB(Math.max(0, freeB))}.` : ""}${lowSpace ? " That may not be enough. Free some space first." : ""}</p>
  <div class="bar"><button class="btn" data-a="laSetup" data-net>${ic("cpu")}${resume}</button></div>${limits}`;
}
function playerH() {
  const d = VM.data; if (!d) return "";
  const sc = d.scenes[VM.idx], tot = d.scenes.reduce((a, s) => a + s.seconds, 0), done = d.scenes.slice(0, VM.idx).reduce((a, s) => a + s.seconds, 0) + VM.el;
  return `<div class="stage" style="background:linear-gradient(135deg,hsl(${212 + (VM.idx % 4) * 10} 66% 33%),hsl(${206 + (VM.idx % 4) * 10} 72% 24%))"><div><small>Scene ${VM.idx + 1} of ${d.scenes.length} · ${esc(sc.camera)}</small><h3>${esc(sc.title)}</h3><p>${esc(sc.visual)}</p></div><div class="cap">${esc(sc.narration)}</div></div>
  <div class="prog" aria-hidden="true"><i style="width:${Math.min(100, (done / tot) * 100).toFixed(1)}%"></i></div>
  <div class="bar" style="margin:0 0 4px"><button class="btn s" data-a="vplay">${ic(VM.play ? "pause" : "play")}${VM.play ? "Pause" : "Play animatic"}</button><span class="mut" style="align-self:center">${Math.floor(done)}s of ${tot}s</span></div>`;
}

function render(anim) {
  if (!V[view]) view = "home";
  side();
  const m = $("#main");
  m.style.padding = view === "chat" ? "20px max(clamp(16px,4vw,48px),env(safe-area-inset-right,0px)) 12px max(clamp(16px,4vw,48px),env(safe-area-inset-left,0px))" : "";
  m.innerHTML = V[view]();
  if (anim) { m.classList.remove("in"); void m.offsetWidth; m.classList.add("in"); }
  const s = $("#msgs"); if (s) s.scrollTop = s.scrollHeight;
  if (view === "prefs") db.usage().then((u) => { const e = $("#stor"); if (e) e.textContent = u ? `Using ${mb(u.used)} of about ${mb(u.quota)} available on this device.` : "Storage details are not available in this browser."; });
}
function vstop() { clearInterval(vt); vt = null; VM.play = false; }
function go(v) { if (v !== view) vstop(); view = v; sure = false; sureChat = false; if (location.hash !== "#" + v) location.hash = v; $("#side").classList.remove("open"); $("#scrim").classList.remove("open"); render(true); $("#main").scrollTop = 0; }
addEventListener("hashchange", () => { const v = location.hash.slice(1); if (v && v !== view) { if (v !== "video") vstop(); view = v; render(true); } });

/* ---------- Online and offline ---------- */
function setNet() {
  online = navigator.onLine;
  document.body.classList.toggle("offline", !online);
  $("#netbar").hidden = online;
  if (!online) toast("You are offline. Nexa AI still works if the offline AI is set up.");
  if (!busy && !IM.busy) render(); else side();
}
addEventListener("online", () => { setNet(); cloudCheck(); }); addEventListener("offline", setNet);
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; if (view === "prefs") render(); const gb = document.querySelector("#ginstall"); if (gb && !standalone()) gb.hidden = false; });
addEventListener("appinstalled", () => { installEvt = null; render(); const gb = document.querySelector("#ginstall"); if (gb) gb.hidden = true; toast("Nexa AI is installed"); });

/* ---------- Chat ---------- */
function paint(a) { const e = document.querySelector("#msgs .m:last-child .b"); if (e) { e.innerHTML = a.error ? `<span class="err">${esc(a.error)}</span>` : md(a.content) || (a.status ? `<span class="mut">${esc(a.status)}</span>` : DOTS); const s = $("#msgs"); s.scrollTop = s.scrollHeight; } }
async function runChat(c) {
  const a = c.msgs[c.msgs.length - 1], input = c.msgs.slice(0, -1).filter((m) => m.content && !m.error).map((m) => ({ role: m.role, content: m.content }));
  const upd = (t) => { a.content = t; a.status = ""; if (view === "chat" && cur === c.id) paint(a); };
  const stat = (s) => { a.status = s; if (view === "chat" && cur === c.id) paint(a); };
  const r = await assistantRequest(input, upd, stat, undefined, 128, 0.15, "chat");
  a.content = r.out; a.via = r.via; a.status = ""; if (r.err) a.error = r.err; if (!a.content && !a.error) c.msgs.pop();
  save(); if (view === "chat" && cur === c.id) render();
}
function send(text) {
  text = (text || "").trim(); if (!text || busy) return;
  const eng = chatEngine(); if (eng === "none" || eng === "nolocal" || eng === "checking") return toast(eng === "checking" ? "Connecting to the AI server…" : !online ? OFFMSG : "No AI is connected yet. Open Settings.");
  let c = chat(); if (!c) { c = { id: uid(), title: text.slice(0, 48), msgs: [], ts: Date.now() }; S.chats.unshift(c); cur = c.id; }
  draft = ""; c.msgs.push({ role: "user", content: text }, { role: "assistant", content: "" }); c.ts = Date.now(); log("chat", text); view = "chat"; render(); runChat(c);
}

/* ---------- Text tools ---------- */
async function runStudio(extra) {
  const id = view, c = STU[id], v = ($("#tin") || { value: "" }).value.trim();
  if (busy || (!extra && !v)) return;
  const t = T[id]; t.v = v; let prompt;
  if (extra) { const base = (($("#wout") || {}).value || t.out).trim(); if (!base) return; prompt = `Revise the text below. ${extra} Return only the revised text.\n\n${base}`; } else prompt = c.build(OPT[id], v);
  t.out = ""; t.err = ""; render();
  const r = await assistantRequest([{ role: "user", content: prompt }], (x) => { t.out = x; if (view !== id) return; const e = $("#tout") || $("#wout"); if (e) { if (c.edit) e.value = x; else e.innerHTML = md(x); } }, (m) => { const st = $("#lstat"); if (st) st.textContent = m; }, TOOLSYS, 1400, 0.3);
  t.out = r.out; t.err = r.err; if (r.out) { S.runs++; log(id, extra ? "Refined: " + (v || "text") : v); } save(); if (view === id) render();
}
const currentOut = (id) => id === "pdf" ? PDF.out : id === "write" && $("#wout") ? $("#wout").value : (T[id] || {}).out || "";
function saveText(id) {
  const body = currentOut(id).trim(); if (!body) return;
  const title = (id === "pdf" ? (PDF.file ? PDF.file.name : "PDF") : T[id].v || FEAT[id].t).replace(/\s+/g, " ").slice(0, 60);
  const it = { id: uid(), kind: "text", tool: id, title, body, ts: Date.now() };
  db.put("saved", it).then(() => { LIB.saved.unshift(it); toast("Saved to Library"); }).catch(() => toast("Could not save. Device storage may be full."));
}
let pdfjsPromise = null;
async function extractPdfText(file) {
  if (!pdfjsPromise) pdfjsPromise = import("https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs");
  const pdfjs = await pdfjsPromise;
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
  const raw = atob(file.b64);
  const data = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) data[i] = raw.charCodeAt(i);
  const pdf = await pdfjs.getDocument({ data }).promise;
  const pages = [];
  const pageLimit = Math.min(pdf.numPages, 30);
  for (let n = 1; n <= pageLimit; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    const line = content.items.map((item) => item.str || "").join(" ").replace(/\s+/g, " ").trim();
    if (line) pages.push(`Page ${n}: ${line}`);
  }
  return { text: pages.join("\n\n").slice(0, 12000), totalPages: pdf.numPages, readPages: pageLimit };
}
async function runPdf() {
  if (busy) return;
  if (!PDF.file) return toast("Choose a PDF first.");
  const q = ($("#pdfq") || { value: "" }).value.trim(); PDF.q = q;
  if (PDF.task === "Ask a question" && !q) return toast("Type your question about the PDF.");
  PDF.out = ""; PDF.err = ""; render();
  try {
    const extracted = await extractPdfText(PDF.file);
    if (!extracted.text.trim()) throw new Error("No selectable text was found. Scanned-image PDFs need OCR, which is not included.");
    const instr = PDF.task === "Ask a question" ? q : PDFT[PDF.task] + (q ? ` Also: ${q}` : "");
    const prompt = `${instr}\nUse only the PDF text below. Do not invent facts. Refer to page numbers when possible. The PDF has ${extracted.totalPages} pages; text was extracted from the first ${extracted.readPages} pages.\n\n${extracted.text}`;
    const r = await assistantRequest([{ role: "user", content: prompt }], (x) => {
      PDF.out = x;
      const e = $("#tout");
      if (e && view === "pdf") e.innerHTML = md(x);
    }, () => {}, TOOLSYS, 1200, 0.25);
    PDF.out = r.out; PDF.err = r.err;
    if (r.out) { S.runs++; log("pdf", `${PDF.file.name}: ${PDF.task}`); }
    else if (!PDF.err) PDF.err = "The local AI returned an empty answer. Try a shorter PDF.";
  } catch (error) {
    PDF.err = (error && error.message) || "This PDF could not be read on this device.";
  }
  save(); if (view === "pdf") render();
}
function takePdf(f) {
  if (!f) return;
  if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) return toast("Please choose a PDF file.");
  if (f.size > PDF_MAX) return toast("That PDF is over 4 MB. Try a smaller file or fewer pages.");
  const r = new FileReader();
  r.onload = () => { PDF.file = { name: f.name, size: f.size, b64: String(r.result).split(",")[1] }; PDF.out = ""; PDF.err = ""; if (view === "pdf") render(); };
  r.onerror = () => toast("That file could not be read.");
  r.readAsDataURL(f);
}

/* ---------- Image generator ---------- */
const rnd = () => Math.floor(Math.random() * 2147483647);
async function runImagePrompt() {
  if (busy) return;
  const v = (($("#ipr") || {}).value || IM.p).trim();
  if (v.length < 3) return toast("Describe the image first.");
  IM.p = v; IM.promptOut = ""; IM.promptErr = ""; render();
  const prompt = `Create one detailed, ready-to-use image-generation prompt based on this idea. Preserve the user's subject and important details. Add composition, lighting, environment, camera perspective, mood and realistic visual details. Style: ${S.ip.style}. Aspect ratio: ${S.ip.ratio}. Avoid text, logos and watermarks inside the image. Return only the final prompt, maximum 180 words.\n\nIdea: ${v}`;
  const r = await assistantRequest([{ role: "user", content: prompt }], () => {}, () => {}, TOOLSYS, 320, 0.45);
  IM.promptOut = (r.out || "").trim();
  IM.promptErr = r.err || (!IM.promptOut ? "The AI returned an empty prompt. Check the connection and try again." : "");
  if (IM.promptOut) { S.runs++; log("image", v); }
  save();
  if (view === "image") render();
}
function saveImagePrompt() {
  if (!IM.promptOut) return;
  const item = { id: uid(), kind: "text", tool: "image", title: "Image prompt: " + IM.p.slice(0, 48), body: IM.promptOut, ts: Date.now() };
  db.put("saved", item).then(() => { LIB.saved.unshift(item); toast("Image prompt saved to Library"); }).catch(() => toast("Could not save. Device storage may be full."));
}
async function enhancePrompt(v, style, signal) {
  const r = await ask("tool", [{ role: "user", content: `Rewrite this idea as one detailed prompt for an AI image model. Keep the subject and every detail the user gave. Add composition, lighting, setting, mood and fine detail. Style: ${style}. Maximum 80 words. No quotation marks, no text inside the image, no preamble. Reply with only the prompt.\n\nIdea: ${v}` }], () => {}, signal);
  const t = r.trim().replace(/^["']+|["']+$/g, "").slice(0, 900);
  if (t.length < 10) throw new Error("empty");
  return t;
}
function tiles() { const t = $("#tiles"); if (t) t.innerHTML = tilesH(); const s = $("#istat"); if (s) s.textContent = istatH(); }
setInterval(() => { document.querySelectorAll(".tm[data-t0]").forEach((e) => { const t0 = +e.dataset.t0; e.textContent = t0 ? ` · ${Math.floor((Date.now() - t0) / 1000)}s` : ""; }); }, 500);
async function genJob(j) {
  j.state = "generating"; j.t0 = Date.now(); j.err = ""; tiles();
  try {
    const res = await fetch("/api/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt: j.final, style: j.style, ratio: j.ratio, quality: j.quality, seed: j.seed }), signal: ctl && ctl.signal });
    if (!res.ok) { let m = ""; try { m = (await res.json()).error; } catch { /* ignore */ } throw new Error(m || "Image generation failed. Try again."); }
    const blob = await res.blob();
    if (!blob.type.startsWith("image/")) throw new Error("The image service sent something unexpected. Try again.");
    const it = { id: j.id, blob, mime: blob.type, prompt: j.prompt, enhanced: j.enhanced, final: j.final, style: j.style, ratio: j.ratio, quality: j.quality, seed: Number(res.headers.get("x-nexa-seed")) || j.seed, model: res.headers.get("x-nexa-model") || "", provider: res.headers.get("x-nexa-provider") || "", size: res.headers.get("x-nexa-size") || "", ts: Date.now() };
    LIB.images.unshift(it); j.item = it; j.state = "done"; S.runs++; log("image", j.prompt);
    db.put("images", it).then(() => db.keepSafe()).catch(() => { IM.note = "This image could not be saved on your device (storage may be full). Download it now."; });
    while (LIB.images.length > 60) { const old = LIB.images.pop(); db.del("images", old.id).catch(() => {}); const u = URLS.get(old.id); if (u) { URL.revokeObjectURL(u); URLS.delete(old.id); } }
  } catch (e) { j.state = "error"; j.err = friendly(e); }
  save(); tiles();
}
async function startJobs(o) {
  IM.busy = true; IM.stage = ""; ctl = new AbortController();
  IM.jobs = Array.from({ length: o.n }, () => ({ id: uid(), state: "queued", seed: rnd(), prompt: o.prompt, enhanced: o.enhanced, final: o.final, style: o.style, ratio: o.ratio, quality: o.quality, t0: 0 }));
  render();
  await Promise.all(IM.jobs.map((j, i) => new Promise((r) => setTimeout(r, i * 500)).then(() => (ctl && ctl.signal.aborted ? ((j.state = "error"), (j.err = "Stopped")) : genJob(j)))));
  IM.busy = false; ctl = null; tiles(); if (view === "image") render();
}
async function runImage() {
  if (IM.busy) return;
  const v = (($("#ipr") || {}).value || IM.p).trim();
  if (v.length < 3) return toast("Describe the image first.");
  const P2 = S.ip; IM.p = v; IM.note = ""; IM.busy = true; IM.jobs = []; IM.stage = P2.enh ? "Improving your prompt…" : ""; ctl = new AbortController(); render();
  let enhanced = "", final = v;
  if (P2.enh) {
    try { enhanced = await enhancePrompt(v, P2.style, ctl.signal); final = enhanced; }
    catch (e) { if (ctl.signal.aborted) { IM.busy = false; IM.stage = ""; ctl = null; return render(); } IM.note = "The prompt improver was skipped, so your original words were used."; }
  }
  await startJobs({ prompt: v, enhanced, final, style: P2.style, ratio: P2.ratio, quality: P2.quality, n: P2.n });
}
function retryJob(id) {
  const j = IM.jobs.find((x) => x.id === id); if (!j || IM.busy || !online) return;
  IM.busy = true; ctl = new AbortController(); render(); genJob(j).then(() => { IM.busy = false; ctl = null; if (view === "image") render(); });
}
const imgItem = (id) => LIB.images.find((x) => x.id === id);
const imgName = (it) => `nexa-${slug(it.prompt)}-${it.seed}.${it.mime === "image/png" ? "png" : it.mime === "image/webp" ? "webp" : "jpg"}`;
function openLB(html) { const b = $("#lb"); b.innerHTML = `<div class="lbw" data-a="lbclose"><div class="lbc" role="dialog" aria-modal="true">${html}</div></div>`; b.hidden = false; const x = b.querySelector(".lbx"); if (x) x.focus(); }
function closeLB() { const b = $("#lb"); b.hidden = true; b.innerHTML = ""; }
function lbImage(it) {
  openLB(`<button class="ib lbx" data-a="lbclose" aria-label="Close">${ic("x")}</button><img class="lbimg" src="${imgURL(it)}" alt="${esc(it.prompt)}"><div class="lbi"><p class="pr" dir="auto">${esc(it.prompt)}</p>${it.enhanced ? `<details><summary>Improved prompt</summary><p class="mut" dir="auto">${esc(it.enhanced)}</p></details>` : ""}<p class="mut small">${esc(it.style)} · ${esc(it.ratio)} · ${esc(it.size || "")} · ${it.quality === "hd" ? "HD" : "Standard"}${it.provider ? " · " + esc(it.provider) : ""} · seed ${it.seed}</p>
  <div class="bar"><button class="btn" data-a="idl" data-id="${it.id}">${ic("dl")}Download</button><button class="btn s" data-a="ivar" data-id="${it.id}"${NET}>${ic("layers")}More like this</button><button class="btn s" data-a="icopy" data-id="${it.id}">${ic("copy")}Copy prompt</button><button class="btn s" data-a="iuse" data-id="${it.id}">${ic("wand")}Reuse prompt</button><button class="btn s" data-a="idel" data-id="${it.id}">${ic("trash")}Delete</button></div></div>`);
}
function lbText(it) {
  openLB(`<button class="ib lbx" data-a="lbclose" aria-label="Close">${ic("x")}</button><div class="lbi"><h2 style="margin-top:0" dir="auto">${esc(it.title)}</h2><div class="md lbtext" dir="auto">${md(it.body)}</div><div class="bar"><button class="btn s" data-a="tcopy" data-id="${it.id}">${ic("copy")}Copy</button><button class="btn s" data-a="tdl" data-id="${it.id}">${ic("dl")}Download .md</button><button class="btn s" data-a="tdel" data-id="${it.id}">${ic("trash")}Delete</button></div></div>`);
}

/* ---------- Video ---------- */
function parseJ(t) { const m = String(t).match(/\{[\s\S]*\}/); if (!m) return null; try { return JSON.parse(m[0]); } catch { return null; } }
async function runVideo() {
  const v = ( ($("#vpr") || {}).value || VM.p).trim(); if (!v || busy) return;
  VM.p = v; VM.err = ""; VM.data = null; vstop(); VM.idx = 0; VM.el = 0; const o = OPT.video; render();
  const prompt = `Act as a professional short-form video producer. Create a complete, practical production pack for a ${o.dur} ${o.style.toLowerCase()} video about: ${v}
Return ONLY valid JSON with this exact shape:
{"title":"YouTube-ready title","hook":"strong opening line for first 2 seconds","description":"engaging YouTube description with a clear call to action","tags":["tag1","tag2"],"thumbnailPrompt":"detailed thumbnail image prompt; no fake text or logos","music":"background music mood and sound design suggestions","cta":"specific closing call to action","scenes":[{"title":"scene title","visual":"specific visual composition and action","camera":"shot type, angle or movement","narration":"natural voice-over line","onscreen":"short readable on-screen text, or empty string","transition":"simple transition into next scene","assets":"props, footage or graphics needed","seconds":5}]}
Use 4 to 6 scenes. Scene seconds should add up close to ${parseInt(o.dur)}. Give each scene concrete visual direction, concise narration, readable on-screen text and a practical transition. Keep everything suitable for a general audience. Do not invent factual claims. No markdown fences.`;
  const r = await assistantRequest([{ role: "user", content: prompt }], () => {}, () => {}, TOOLSYS, 1600, 0.35);
  const j = parseJ(r.out);
  const sc = j && Array.isArray(j.scenes) ? j.scenes.filter((x) => x && x.title).map((x) => ({ title: String(x.title), visual: String(x.visual || ""), camera: String(x.camera || "Medium shot"), narration: String(x.narration || ""), onscreen: String(x.onscreen || ""), transition: String(x.transition || "Cut"), assets: String(x.assets || ""), seconds: Math.min(30, Math.max(2, Math.round(Number(x.seconds)) || 5)) })) : [];
  if (sc.length) { VM.data = { title: String(j.title || "Video production plan"), hook: String(j.hook || ""), description: String(j.description || ""), tags: Array.isArray(j.tags) ? j.tags.map(String).slice(0, 15) : [], thumbnailPrompt: String(j.thumbnailPrompt || ""), music: String(j.music || ""), cta: String(j.cta || ""), scenes: sc }; S.runs++; log("video", v); save(); }
  else if (r.err) VM.err = r.err;
  else if (r.out) VM.err = "No production plan came back. Try a shorter or clearer idea.";
  if (view === "video") render();
}
function videoPackText() {
  if (!VM.data) return "";
  const d = VM.data;
  return `# ${d.title}\n\n## Opening hook\n${d.hook || ""}\n\n## YouTube description\n${d.description || ""}\n\n## Tags\n${(d.tags || []).join(", ")}\n\n## Thumbnail prompt\n${d.thumbnailPrompt || ""}\n\n## Music and sound design\n${d.music || ""}\n\n## Closing call to action\n${d.cta || ""}\n\n## Production storyboard\n` + d.scenes.map((x, i) => `### Scene ${i + 1}: ${x.title} (${x.seconds}s)\n**Visual:** ${x.visual}\n**Camera:** ${x.camera}\n**On-screen text:** ${x.onscreen}\n**Transition:** ${x.transition}\n**Assets needed:** ${x.assets}\n**Voice-over:** ${x.narration}`).join("\n\n");
}
function videoNarration() {
  if (!VM.data) return "";
  return VM.data.scenes.map((x) => x.narration).filter(Boolean).join("\n\n");
}
function videoShotlist() {
  if (!VM.data) return "";
  return `# Shot list — ${VM.data.title}\n\n` + VM.data.scenes.map((x, i) => `${i + 1}. ${x.title} — ${x.seconds}s\n   Visual: ${x.visual}\n   Camera: ${x.camera}\n   On-screen: ${x.onscreen}\n   Assets: ${x.assets}\n   Transition: ${x.transition}`).join("\n\n");
}
function srtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000)), h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), x = Math.floor((ms % 60000) / 1000), z = ms % 1000;
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(x).padStart(2,"0")},${String(z).padStart(3,"0")}`;
}
function videoSrt() {
  if (!VM.data) return "";
  let t = 0;
  return VM.data.scenes.map((x, i) => { const start = t; t += x.seconds; return `${i + 1}\n${srtTime(start)} --> ${srtTime(t)}\n${x.narration || x.title}\n`; }).join("\n");
}
function vtick() { const d = VM.data; if (!d || view !== "video") { vstop(); return; } VM.el += 0.1; if (VM.el >= d.scenes[VM.idx].seconds) { VM.el = 0; VM.idx++; if (VM.idx >= d.scenes.length) { VM.idx = 0; vstop(); } } const p = $("#player"); if (p) p.innerHTML = playerH(); document.querySelectorAll(".sc").forEach((e, i) => e.classList.toggle("on", i === VM.idx)); }
function vplay() { if (!VM.data) return; if (VM.play) vstop(); else { VM.play = true; clearInterval(vt); vt = setInterval(vtick, 100); } const p = $("#player"); if (p) p.innerHTML = playerH(); }

/* ---------- Offline AI setup ---------- */
function laRender() { const bx = $("#laBox"); if (bx) bx.innerHTML = laH(); }
const laRefresh = () => { if (view === "prefs") laRender(); else if (["chat", "home"].includes(view) && !busy) render(); };
const guardUnload = (e) => { e.preventDefault(); e.returnValue = ""; };
// Reconcile what we think is installed with what is really in the browser cache.
async function laCheck() {
  if (LA.state === "loading") return;
  LA.state = "checking"; laRefresh();
  const st = await off.cacheStatus(); LA.cache = st;
  LA.persisted = await db.isPersisted(); LA.usage = await db.usage();
  if (LA.state !== "loading") {
    if (st.present) {
      S.localModel = DEFAULT_LOCAL_MODEL; S.localReady = true; LA.lost = false;
      S.localInfo = { ...(S.localInfo || { at: Date.now() }), rev: (S.localInfo && S.localInfo.rev) || off.MODEL_REV, ...(st.bytes ? { bytes: st.bytes } : {}) };
    } else {
      if (S.localReady) LA.lost = true;
      S.localReady = false; S.localModel = ""; S.localInfo = null;
    }
    LA.state = S.localReady ? "ready" : "idle"; save();
  }
  laRefresh(); warmLocal();
}
// Load the installed model into memory ahead of time, only when it will actually be used.
function warmLocal() {
  if (!localOk() || cloudOk() || CL.state === "checking" || off.engineLoaded()) return;
  off.ensureEngine(S.localModel, () => {}, { allowDownload: false }).catch(() => {});
}
async function laSetup() {
  if (LA.state === "loading") return;
  return laGet(DEFAULT_LOCAL_MODEL);
}
async function laGet(id) {
  LA.state = "loading"; LA.progress = 0; LA.loaded = 0; LA.total = 0; LA.text = "Starting…"; LA.err = ""; LA.lost = false; laRefresh();
  addEventListener("beforeunload", guardUnload);
  db.keepSafe().then((ok) => { LA.persisted = ok; }).catch(() => {});
  try {
    await off.ensureEngine(id, (p) => { LA.progress = Math.max(LA.progress, p.progress); LA.loaded = p.loaded; LA.total = p.total; LA.text = /tokenizer|config/.test(p.file) ? "Downloading helper files…" : /onnx/.test(p.file) ? "Downloading the AI model…" : "Downloading…"; laRender(); }, { allowDownload: true });
    const st = await off.cacheStatus(); LA.cache = st;
    if (!st.present) throw new Error("The files finished downloading but the browser did not keep them. Free some storage space and try again.");
    S.localModel = id; S.localReady = true; S.localInfo = { at: Date.now(), rev: off.MODEL_REV, bytes: st.bytes || LA.total || 0 }; save(); LA.state = "ready";
    LA.persisted = await db.isPersisted(); LA.usage = await db.usage();
    toast("Offline AI is installed on this device");
  } catch (e) {
    LA.state = "error";
    const raw = (e && e.message) || "Unknown error";
    LA.err = /quota|storage|space|full/i.test(raw) ? "Not enough free storage on this device. Free some space, then tap Continue."
      : /fetch|network|load failed|failed to load|internet/i.test(raw) ? "The download was interrupted (network problem). Check your Wi-Fi, then tap Continue. Files that finished are kept."
      : /memory|alloc|gpu|webgpu|wasm/i.test(raw) ? "The device could not start the model (not enough memory). Close other tabs and apps, then tap Continue."
      : "The model could not be installed. Tap Continue to try again. Details: " + raw;
    off.releaseEngine(); // free memory only; finished files stay in the cache for the next try
    const st = await off.cacheStatus(); LA.cache = st; S.localReady = false; save();
  }
  removeEventListener("beforeunload", guardUnload);
  laRefresh();
}
async function laRemove(again) {
  const n = await off.removeModel(); S.localModel = ""; S.localReady = false; S.localInfo = null; LA.state = "idle"; LA.err = ""; LA.lost = false; LA.cache = await off.cacheStatus(); LA.usage = await db.usage(); save();
  laRefresh(); if (again === true) return laGet(DEFAULT_LOCAL_MODEL);
  toast(n ? "Offline AI removed and storage freed" : "Nothing was stored");
}
/* ---------- Small helpers ---------- */
function copy(t) {
  const fb = () => { const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); let ok = false; try { ok = document.execCommand("copy"); } catch { /* ignore */ } a.remove(); toast(ok ? "Copied" : "Copy failed"); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => toast("Copied"), fb); else fb();
}
function dl(name, blob) { const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1500); }
function fill(sel, t) { const e = $(sel); if (e) { e.value = t; e.focus(); if (sel === "#ipr") IM.p = t; else if (sel === "#vpr") VM.p = t; else if (T[view]) T[view].v = t; } }

/* ---------- Clicks ---------- */
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]"); if (!b) return;
  const a = b.dataset.a, d = b.dataset;
  if (a === "lbclose") { if (e.target.closest(".lbc") && !e.target.closest(".lbx")) return; closeLB(); return; }
  if (b.hasAttribute("data-net") && !online) { toast(OFFMSG); return; }
  if (a === "nav") { closeLB(); go(d.v); }
  else if (a === "menu") { $("#side").classList.toggle("open"); $("#scrim").classList.toggle("open"); }
  else if (a === "pcat") { pl.P.fav = d.c === "fav"; if (!pl.P.fav) pl.P.cat = d.c; render(); }
  else if (a === "pfav") { pl.ensure(S); const i = S.favPrompts.indexOf(d.id); if (i >= 0) S.favPrompts.splice(i, 1); else S.favPrompts.push(d.id); save(); render(); }
  else if (a === "pcopy") { const p = pl.find(S, d.id); if (p) copy(p.text); }
  else if (a === "puse") { const p = pl.find(S, d.id); if (p) { if (busy && ctl) ctl.abort(); cur = null; draft = p.text; go("chat"); toast("Prompt added to the chat box. Replace the [blanks], then send."); } }
  else if (a === "padd") { pl.P.adding = true; render(); const t = $("#pltitle"); if (t) t.focus(); }
  else if (a === "pcancel") { pl.P.adding = false; render(); }
  else if (a === "psave") { const t = ($("#pltitle").value || "").trim(), x = ($("#pltext").value || "").trim(); if (!x) return toast("Write the prompt text first."); pl.ensure(S); if (S.myPrompts.length >= 100) return toast("You can keep up to 100 of your own prompts."); S.myPrompts.unshift({ id: "m" + uid(), title: (t || x.slice(0, 40)).slice(0, 60), text: x.slice(0, 4000) }); pl.P.adding = false; pl.P.cat = "Mine"; pl.P.fav = false; save(); render(); toast("Prompt saved."); }
  else if (a === "pdel") { pl.ensure(S); S.myPrompts = S.myPrompts.filter((m) => m.id !== d.id); S.favPrompts = S.favPrompts.filter((f) => f !== d.id); save(); render(); toast("Prompt deleted."); }
  else if (a === "newchat") { if (busy && ctl) ctl.abort(); cur = null; draft = ""; go("chat"); }
  else if (a === "clearchat") { if (!sureChat) { sureChat = true; render(); } else { if (busy && ctl) ctl.abort(); S.chats = S.chats.filter((c) => c.id !== cur); cur = null; sureChat = false; save(); render(); toast("Conversation cleared"); } }
  else if (a === "export") { const c = chat(); if (c) dl(`nexa-chat-${slug(c.title)}.md`, new Blob([`# ${c.title}\n\n` + c.msgs.map((m) => `**${m.role === "user" ? "You" : "Nexa AI"}:**\n\n${m.content}`).join("\n\n---\n\n")], { type: "text/markdown" })); }
  else if (a === "rename") { ren = d.id; render(); const i = $("#rn"); if (i) { i.focus(); i.select(); } }
  else if (a === "flip") { S.theme = isDark() ? "light" : "dark"; theme(true); save(); side(); }
  else if (a === "theme") { S.theme = d.t; theme(true); save(); render(); }
  else if (a === "style") { S.style = d.t; save(); render(); }
  else if (a === "chip") send(d.t);
  else if (a === "send") { const i = $("#inp"); send(i.value); }
  else if (a === "stop") { if (ctl) ctl.abort(); }
  else if (a === "open") { cur = d.id; draft = ""; closeLB(); go("chat"); }
  else if (a === "del") { S.chats = S.chats.filter((c) => c.id !== d.id); if (cur === d.id) cur = null; save(); render(); }
  else if (a === "savemsg") { const c = chat(), m = c && c.msgs[+d.i]; if (m) { const it = { id: uid(), kind: "text", tool: "chat", title: (c.msgs[+d.i - 1] ? c.msgs[+d.i - 1].content : c.title).slice(0, 60), body: m.content, ts: Date.now() }; db.put("saved", it).then(() => { LIB.saved.unshift(it); toast("Saved to Library"); }).catch(() => toast("Could not save. Device storage may be full.")); } }
  else if (a === "trun") runStudio();
  else if (a === "iprompt") runImagePrompt();
  else if (a === "ipcopy") copy(IM.promptOut);
  else if (a === "ipsave") saveImagePrompt();
  else if (a === "fill") fill("#tin", d.t);
  else if (a === "refine") runStudio(d.t);
  else if (a === "sv") saveText(d.id);
  else if (a === "dlt") { const body = currentOut(d.id); if (body) dl(`nexa-${d.id}-${slug(T[d.id] ? T[d.id].v : "pdf")}.${d.f}`, new Blob([body], { type: "text/plain" })); }
  else if (a === "pdfrun") runPdf();
  else if (a === "igen") runImage();
  else if (a === "ifill") fill("#ipr", d.t);
  else if (a === "iopen") { const it = imgItem(d.id) || (IM.jobs.find((j) => j.id === d.id) || {}).item; if (it) lbImage(it); }
  else if (a === "idl") { const it = imgItem(d.id); if (it) { dl(imgName(it), it.blob); toast("Image downloaded"); } }
  else if (a === "icopy") { const it = imgItem(d.id); if (it) copy(it.enhanced || it.prompt); }
  else if (a === "iuse") { const it = imgItem(d.id); if (it) { IM.p = it.prompt; S.ip.style = it.style; S.ip.ratio = it.ratio; closeLB(); go("image"); } }
  else if (a === "ivar") { const it = imgItem(d.id); if (it && !IM.busy) { closeLB(); view = "image"; if (location.hash !== "#image") location.hash = "image"; IM.p = it.prompt; IM.note = ""; startJobs({ prompt: it.prompt, enhanced: it.enhanced, final: it.final || it.enhanced || it.prompt, style: it.style, ratio: it.ratio, quality: it.quality, n: 3 }); } }
  else if (a === "idel") { const it = imgItem(d.id); if (it) { LIB.images = LIB.images.filter((x) => x.id !== it.id); db.del("images", it.id).catch(() => {}); const u = URLS.get(it.id); if (u) { URL.revokeObjectURL(u); URLS.delete(it.id); } IM.jobs = IM.jobs.filter((j) => j.id !== it.id); closeLB(); render(); toast("Image deleted"); } }
  else if (a === "iretry") retryJob(d.id);
  else if (a === "topen") { const it = LIB.saved.find((x) => x.id === d.id); if (it) lbText(it); }
  else if (a === "tcopy") { const it = LIB.saved.find((x) => x.id === d.id); if (it) copy(it.body); }
  else if (a === "tdl") { const it = LIB.saved.find((x) => x.id === d.id); if (it) dl(`nexa-${slug(it.title)}.md`, new Blob([it.body], { type: "text/markdown" })); }
  else if (a === "tdel") { LIB.saved = LIB.saved.filter((x) => x.id !== d.id); db.del("saved", d.id).catch(() => {}); closeLB(); render(); toast("Deleted"); }
  else if (a === "libf") { libf = d.f; render(); }
  else if (a === "vgen") runVideo();
  else if (a === "vfill") fill("#vpr", d.t);
  else if (a === "vplay") vplay();
  else if (a === "vseek") { VM.idx = +d.i; VM.el = 0; const p = $("#player"); if (p) p.innerHTML = playerH(); document.querySelectorAll(".sc").forEach((x, i) => x.classList.toggle("on", i === VM.idx)); }
  else if (a === "vcopy" && VM.data) copy(videoPackText());
  else if (a === "vmeta" && VM.data) copy(`${VM.data.title}\n\n${VM.data.description}\n\nTags: ${(VM.data.tags || []).join(", ")}`);
  else if (a === "vthumb" && VM.data) copy(VM.data.thumbnailPrompt || "");
  else if (a === "vnarr" && VM.data) copy(videoNarration());
  else if (a === "vmd" && VM.data) dl(`nexa-video-production-pack-${slug(VM.data.title)}.md`, new Blob([videoPackText()], { type: "text/markdown" }));
  else if (a === "vshots" && VM.data) dl(`nexa-shot-list-${slug(VM.data.title)}.md`, new Blob([videoShotlist()], { type: "text/markdown" }));
  else if (a === "vsrt" && VM.data) dl(`nexa-subtitles-${slug(VM.data.title)}.srt`, new Blob([videoSrt()], { type: "application/x-subrip;charset=utf-8" }));
  else if (a === "cpcode") copy(b.closest(".code").querySelector("code").textContent);
  else if (a === "copy") { if (d.i === "tool") copy(currentOut(view)); else { const c = chat(); if (c) copy(c.msgs[+d.i].content); } }
  else if (a === "regen") { const c = chat(); if (!c || busy) return; const eng = chatEngine(); if (eng === "none" || eng === "nolocal" || eng === "checking") return toast(!online ? OFFMSG : "No AI is connected yet. Open Settings."); c.msgs[c.msgs.length - 1] = { role: "assistant", content: "" }; render(); runChat(c); }
  else if (a === "nvex") { NV.text = vis.SAMPLE; render(); }
  else if (a === "nvai") nvAi(d.k);
  else if (a === "nvaicopy") copy(NV.ai.out);
  else if (a === "nvaisave") { const body = NV.ai.out.trim(); if (body) { const it = { id: uid(), kind: "text", tool: "notes", title: NVAI[NV.ai.kind][0] + ": " + NV.text.trim().split("\n")[0].replace(/^#+\s*/, "").slice(0, 40), body, ts: Date.now() }; db.put("saved", it).then(() => { LIB.saved.unshift(it); toast("Saved to Library"); }).catch(() => toast("Could not save. Device storage may be full.")); } }
  else if (a === "nvaidl") { if (NV.ai.out) dl(`nexa-notes-${slug(NVAI[NV.ai.kind][0])}.${d.f}`, new Blob([NV.ai.out], { type: "text/plain" })); }
  else if (a === "nvtab") { NV.tab = d.t; render(); }
  else if (a === "fcflip") b.classList.toggle("fl");
  else if (a === "nvsvg") { if (NV.text.trim()) dl("nexa-mindmap.svg", new Blob([vis.mindmapSVG(vis.parseNotes(NV.text).root)], { type: "image/svg+xml" })); }
  else if (a === "nvpng") { if (NV.text.trim()) nvPng(); }
  else if (a === "nvsave") { const body = NV.text.trim(); if (body) { const it = { id: uid(), kind: "text", tool: "notes", title: body.split("\n")[0].replace(/^#+\s*/, "").slice(0, 60), body, ts: Date.now() }; db.put("saved", it).then(() => { LIB.saved.unshift(it); toast("Saved to Library"); }).catch(() => toast("Could not save. Device storage may be full.")); } }
  else if (a === "apisave") { const v = cloud.setApi(($("#apiurl") || {}).value); if (!v) { toast("Enter a full https:// address."); return; } cloudCheck().then(() => { render(); toast(CL.state === "ready" ? "Online AI connected" : CL.note || "Saved"); }); render(); }
  else if (a === "apiclear") { cloud.setApi(""); CL.state = "none"; CL.note = ""; render(); toast("Disconnected"); }
  else if (a === "laSetup") laSetup();
  else if (a === "laGet") laGet(d.id);
  else if (a === "laRemove") laRemove();
  else if (a === "laRepair") laRemove(true);
  else if (a === "signout") { const g = gate.mode() === "google"; gate.setCode(""); gate.setGoogle(""); (g ? gauth.signOut() : Promise.resolve()).finally(() => location.reload()); }
  else if (a === "install") doInstall();
  else if (a === "persist") db.keepSafe().then((ok) => { LA.persisted = ok; laRefresh(); toast(ok ? "Your data is protected from automatic clean-up." : "This browser decided not to guarantee it. Your data is still saved."); });
  else if (a === "clear") {
    if (!sure) { sure = true; render(); return; }
    S = { ...S, name: "", role: "", style: "balanced", engine: "auto", chats: [], runs: 0, acts: [], projects: [], milestones: [], portfolio: {}, ip: { style: "Realistic", ratio: "1:1", quality: "standard", n: 1, enh: true } };
    cur = null; draft = ""; sure = false; IM.jobs = []; IM.p = ""; VM.data = null; PDF.file = null; PDF.out = ""; NV.text = ""; vstop();
    for (const k in T) T[k] = { v: "", out: "", err: "" };
    for (const u of URLS.values()) URL.revokeObjectURL(u); URLS.clear(); LIB.images = []; LIB.saved = [];
    Promise.all([db.clear("images"), db.clear("saved"), db.clear("vault")]).catch(() => {}); ws.state.vault = []; ws.state.sel = null; ws.state.idea = { text: "", out: "", err: "", busy: false, saved: false }; ws.ensure(S); save(); render(); toast("All data deleted");
  }
});
function commitRename(ok) {
  if (!ren) return; const id = ren.replace(/^h/, ""), i = $("#rn"), c = S.chats.find((x) => x.id === id); ren = null;
  if (ok && c && i && i.value.trim()) { c.title = i.value.trim().slice(0, 80); save(); toast("Renamed"); }
  render();
}
document.addEventListener("focusout", (e) => { if (e.target.id === "rn" && ren) setTimeout(() => commitRename(true), 0); });
document.addEventListener("keydown", (e) => {
  if (e.target.id === "rn") { if (e.key === "Enter") { e.preventDefault(); commitRename(true); } else if (e.key === "Escape") { e.preventDefault(); commitRename(false); } return; }
  if (e.target.id === "inp" && e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e.target.value); }
  if (e.target.id === "tin" && e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runStudio(); }
  if (e.target.id === "ipr" && e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (online) runImage(); }
  if (e.key === "Escape") { closeLB(); $("#side").classList.remove("open"); $("#scrim").classList.remove("open"); }
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.id === "nvfile") { const f = t.files[0]; t.value = ""; nvUpload(f); }
  else if (t.id === "pdff") takePdf(t.files[0]);
  else if (t.id === "pdft") { PDF.task = t.value; render(); }
  else if (t.id === "eng") { S.engine = t.value; save(); toast("Chat engine updated"); }
  else if (t.id === "enh") { S.ip.enh = t.checked; save(); }
  else if (t.dataset && t.dataset.s) {
    const s = t.dataset.s, k = t.dataset.k;
    if (s === "image") { S.ip[k] = k === "n" ? +t.value : t.value; save(); }
    else if (OPT[s]) OPT[s][k] = t.value;
  }
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "q") { q = t.value; const p = t.selectionStart; render(); const n = $("#q"); n.focus(); n.setSelectionRange(p, p); }
  else if (t.id === "plq") { pl.P.q = t.value; const r = $("#plres"); if (r) r.innerHTML = pl.listHTML(S, ic); }
  else if (t.id === "lq") { libq = t.value; const r = $("#libres"); if (r) r.innerHTML = libH(); }
  else if (t.id === "nm") { S.name = t.value; save(); side(); } else if (t.id === "rl") { S.role = t.value; save(); side(); }
  else if (t.id === "inp") draft = t.value;
  else if (t.id === "tin" && T[view]) T[view].v = t.value; else if (t.id === "wout") T.write.out = t.value;
  else if (t.id === "ipr") IM.p = t.value; else if (t.id === "vpr") VM.p = t.value; else if (t.id === "pdfq") PDF.q = t.value;
  else if (t.id === "nvin") { NV.text = t.value; const o = $("#nvout"); if (o) o.innerHTML = nvH(); }
});
const drop = () => $("#drop");
document.addEventListener("dragover", (e) => { if (drop() && drop().contains(e.target)) { e.preventDefault(); drop().classList.add("over"); } });
document.addEventListener("dragleave", (e) => { if (drop() && !drop().contains(e.relatedTarget)) drop().classList.remove("over"); });
document.addEventListener("drop", (e) => { if (drop() && drop().contains(e.target)) { e.preventDefault(); drop().classList.remove("over"); takePdf(e.dataTransfer.files[0]); } });

/* ---------- Start ---------- */
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
/* ---------- Sign-in ---------- */
let started = false;
function startApp() { if (started) return; started = true; render(true); loadLib(); ws.loadVault(); cloudCheck(); laCheck(); }
function showGate(note) {
  let g = $("#gate");
  if (!g) {
    g = document.createElement("div"); g.id = "gate"; g.className = "gate"; g.setAttribute("role", "dialog"); g.setAttribute("aria-modal", "true"); g.setAttribute("aria-labelledby", "gt");
    g.innerHTML = `<div class="gcard" id="gform">${logo("lgg")}<h1 id="gt">Welcome to Nexa AI</h1><p class="mut">Your intelligence, beyond limits. No account needed.</p>
      <div id="gnote" class="warn err" role="alert" hidden></div>
      <button type="button" class="btn" id="gguest">Open Nexa AI</button>
      ${standalone() ? "" : `<button type="button" class="btn s" id="ginstall" ${installEvt ? "" : "hidden"}>Install app</button><p class="note" id="ghelp">${esc(installHelp())}</p>`}
      <p class="note">Your chats, notes and files stay on this device.</p></div>`;
    document.body.appendChild(g);
    const gi = $("#ginstall"); if (gi) gi.addEventListener("click", doInstall);
    $("#gguest").addEventListener("click", async () => {
      const bt = $("#gguest"); bt.disabled = true; bt.textContent = "Opening…"; gateNote("");
      const r = await gate.verify(cloud.getApi(), { "x-nexa-guest": "1" });
      if (r.state === "ok") { gate.setCode(""); gate.setGuest(); g.hidden = true; document.body.classList.remove("gated"); startApp(); toast("Welcome to Nexa AI"); }
      else gateNote(r.state === "bad" ? "The app is closed right now. Please try again later." : r.note);
      bt.disabled = false; bt.textContent = "Open Nexa AI";
    });
  }
  g.hidden = false; document.body.classList.add("gated"); gateNote(note || ""); setTimeout(() => { const i = $("#gguest"); if (i) i.focus(); }, 50);
}
function gateNote(t) { const n = $("#gnote"); if (n) { n.textContent = t || ""; n.hidden = !t; } }
function lockOut(note) { const g = gate.mode() === "google"; gate.setCode(""); gate.setGoogle(""); if (g) gauth.signOut(); showGate(note); }
addEventListener("nexa-signout", (e) => lockOut(e.detail && e.detail.forbidden ? "This Google account is not allowed to use Nexa AI. Sign in with another account." : "Please sign in again."));
theme(); document.body.classList.toggle("offline", !online); $("#netbar").hidden = online;
if (gate.hasLogin()) {
  startApp(); // returning user: open right away, then re-check the sign-in quietly
  (async () => {
    let h; if (gate.mode() === "guest") h = { "x-nexa-guest": "1" }; else if (gate.mode() === "google") { try { const t = await gauth.token(); if (!t) return lockOut("Please sign in again."); h = { authorization: "Bearer " + t }; } catch { return; } } else h = { "x-nexa-code": gate.getCode() };
    const r = await gate.verify(cloud.getApi(), h);
    if (r.state === "bad") lockOut("Your sign-in is not accepted any more. Please sign in again.");
    else if (r.state === "forbidden") lockOut("This Google account is not allowed to use Nexa AI. Sign in with another account.");
  })().catch(() => {});
} else showGate();
