// Offline helpers.
// 1) Basic tools that never need internet (text stats, extractive summary). These are plain
//    algorithms, not AI, and the page says so.
// 2) An optional local AI model (WebLLM), loaded only when the user sets it up.

const STOP = new Set(
  "a an the and or but if then else of to in on at by for with from as is are was were be been being it its this that these those i you he she we they them his her our your their not no so than too very can could should would will just also into about over more most some any each other such only own same have has had do does did there here what which who whom when where why how all both few many much".split(" ")
);
const words = (t) => t.toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];

export function sentences(text) {
  const t = String(text).replace(/\s+/g, " ").trim();
  return (t.match(/[^.!?۔؟]+[.!?۔؟]+["')\]]*|[^.!?۔؟]+$/g) || []).map((s) => s.trim()).filter(Boolean);
}

export function stats(text) {
  const w = words(text);
  const freq = new Map();
  for (const x of w) if (x.length > 2 && !STOP.has(x) && !/^\d+$/.test(x)) freq.set(x, (freq.get(x) || 0) + 1);
  const top = [...freq.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  return {
    words: w.length,
    chars: text.length,
    charsNoSpaces: text.replace(/\s/g, "").length,
    sentences: sentences(text).length,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    readMin: w.length / 200,
    speakMin: w.length / 130,
    top,
  };
}

// Picks the most important sentences by word frequency. It does not write new text.
export function basicSummary(text, n = 3) {
  const S = sentences(text);
  if (S.length <= n) return S;
  const freq = new Map();
  for (const x of words(text)) if (!STOP.has(x) && x.length > 2) freq.set(x, (freq.get(x) || 0) + 1);
  const scored = S.map((s, i) => {
    const w = words(s).filter((x) => !STOP.has(x) && x.length > 2);
    const base = w.reduce((a, x) => a + (freq.get(x) || 0), 0) / Math.pow(Math.max(w.length, 1), 0.7);
    return { i, s, score: base * (i === 0 ? 1.25 : 1) };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, n).sort((a, b) => a.i - b.i).map((x) => x.s);
}

/* ---------- Local AI (optional, beta) ---------- */
const WEBLLM = "https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.84/+esm";
// Small models are picked from WebLLM's own list at run time, so no model name is guessed.
const PREFER = [
  { re: /^SmolLM2-360M-Instruct-q4f16_1/, label: "SmolLM2 360M (smallest, fastest)" },
  { re: /^Qwen2\.5-0\.5B-Instruct-q4f16_1/, label: "Qwen2.5 0.5B (small)" },
  { re: /^Llama-3\.2-1B-Instruct-q4f16_1/, label: "Llama 3.2 1B (better answers, bigger)" },
  { re: /^Qwen2\.5-1\.5B-Instruct-q4f16_1/, label: "Qwen2.5 1.5B (good quality, many languages)" },
  { re: /^gemma-2-2b-it-q4f16_1/, label: "Gemma 2 2B (best quality here, needs a strong device)" },
];

let lib = null;
let engine = null;
let engineId = "";

export const hasWebGPU = () => typeof navigator !== "undefined" && "gpu" in navigator;

export async function loadLib() {
  if (!lib) lib = await import(/* @vite-ignore */ WEBLLM);
  return lib;
}

export async function listModels() {
  const L = await loadLib();
  const list = (L.prebuiltAppConfig && L.prebuiltAppConfig.model_list) || [];
  const out = [];
  for (const p of PREFER) {
    const m = list.find((x) => p.re.test(x.model_id));
    if (m) out.push({ id: m.model_id, label: p.label, vramMB: Math.round(m.vram_required_MB || 0) });
  }
  return out;
}

export async function ensureEngine(id, onProgress = () => {}) {
  if (engine && engineId === id) return engine;
  const L = await loadLib();
  engine = await L.CreateMLCEngine(id, { initProgressCallback: (r) => onProgress({ progress: r.progress || 0, text: r.text || "" }) });
  engineId = id;
  return engine;
}

export async function localChat(messages, onText, signal, system, maxTokens = 700, temperature = 0.7) {
  if (!engine) throw new Error("The offline AI is not loaded.");
  const chunks = await engine.chat.completions.create({
    messages: [{ role: "system", content: system }, ...messages],
    stream: true,
    temperature,
    max_tokens: maxTokens,
  });
  let out = "";
  const stop = () => { try { engine.interruptGenerate(); } catch { /* ignore */ } };
  if (signal) signal.addEventListener("abort", stop, { once: true });
  for await (const c of chunks) {
    out += (c.choices && c.choices[0] && c.choices[0].delta && c.choices[0].delta.content) || "";
    onText(out);
    if (signal && signal.aborted) break;
  }
  return out;
}

export async function removeModel(id) {
  engine = null;
  engineId = "";
  try {
    const L = await loadLib();
    if (L.deleteModelAllInfoInCache) await L.deleteModelAllInfoInCache(id);
  } catch { /* ignore */ }
}
