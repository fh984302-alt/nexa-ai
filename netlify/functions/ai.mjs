// Nexa AI text backend. The browser calls POST /api/ai, this function calls the
// Anthropic API. The key lives only in the ANTHROPIC_API_KEY environment variable.
import { limited, clientIp, originBlocked, json } from "../lib/guard.mjs";

const ERR_MARK = "\n[[nexa-error]]";

const MODES = {
  chat: {
    max: 1500,
    sys: "You are Nexa AI, a clear, accurate and friendly assistant. Use plain language. Format answers with Markdown and put code in fenced code blocks.",
  },
  tool: {
    max: 2000,
    sys: "You are Nexa AI, a skilled assistant for writing, coding, studying, translating and brainstorming. Follow the user's instructions exactly. Use Markdown only when it helps.",
  },
  video: {
    max: 1800,
    sys: "You are a video planner. Reply with only the valid JSON the user describes and nothing else.",
  },
  pdf: {
    max: 2000,
    sys: "You are Nexa AI's PDF assistant. Answer only from the attached PDF. If the answer is not in the PDF, say so. Use Markdown and mention page numbers when you can.",
  },
};

const STYLE_HINT = {
  concise: "Keep answers short and direct.",
  detailed: "Give thorough, well-structured answers with examples.",
};

const LIMITS = { messages: 24, totalChars: 20000, pdfBase64: 5400000 }; // about a 4 MB PDF

function clean(body) {
  if (!body || typeof body !== "object") return null;
  const mode = MODES[body.mode] ? body.mode : null;
  if (!mode || !Array.isArray(body.messages)) return null;
  const msgs = body.messages.slice(-LIMITS.messages);
  let total = 0;
  const out = [];
  for (const m of msgs) {
    if (!m || (m.role !== "user" && m.role !== "assistant")) return null;
    if (typeof m.content !== "string" || !m.content.trim()) return null;
    total += m.content.length;
    out.push({ role: m.role, content: m.content });
  }
  if (!out.length || out[0].role !== "user" || out[out.length - 1].role !== "user") return null;
  if (total > LIMITS.totalChars) return null;

  let pdf = "";
  if (mode === "pdf") {
    pdf = body.pdf;
    if (out.length !== 1 || typeof pdf !== "string" || pdf.length > LIMITS.pdfBase64) return null;
    if (!pdf.startsWith("JVBERi") || !/^[A-Za-z0-9+/]+={0,2}$/.test(pdf)) return null; // "%PDF-" in base64
  }
  const style = body.style === "concise" || body.style === "detailed" ? body.style : "";
  return { mode, style, messages: out, pdf };
}

export default async (req) => {
  if (req.method !== "POST") return json(405, "Use POST.");
  if (originBlocked(req)) return json(403, "This site is not allowed to use the AI service.");

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json(503, "The AI service is not switched on yet. The site owner needs to add the API key.");

  const ip = clientIp(req);
  if (limited("ai", ip, 20)) return json(429, "You are sending requests very fast. Wait a few seconds and try again.");

  let body;
  try { body = await req.json(); } catch { return json(400, "That request could not be read."); }
  const data = clean(body);
  if (!data) return json(400, "That request is too long or not valid. Shorten your text, or use a PDF under 4 MB.");
  if (data.mode === "pdf" && limited("pdf", ip, 6)) return json(429, "Too many PDF requests. Wait a minute and try again.");

  const cfg = MODES[data.mode];
  const model = process.env.NEXA_MODEL || "claude-sonnet-5-5";
  const hint = data.mode === "chat" || data.mode === "tool" ? STYLE_HINT[data.style] || "" : "";

  const messages = data.messages.slice();
  if (data.mode === "pdf") {
    messages[0] = {
      role: "user",
      content: [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: data.pdf } },
        { type: "text", text: messages[0].content },
      ],
    };
  }

  let up;
  try {
    up = await fetch((process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/+$/, "") + "/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, max_tokens: cfg.max, system: (cfg.sys + " " + hint).trim(), messages, stream: true }),
    });
  } catch (e) {
    console.error("anthropic fetch failed", e && e.message);
    return json(502, "The AI service could not be reached. Try again in a moment.");
  }

  if (!up.ok) {
    let detail = "";
    try { detail = await up.text(); } catch { /* ignore */ }
    console.error("anthropic error", up.status, detail.slice(0, 300));
    if (up.status === 401 || up.status === 403) return json(503, "The AI key was rejected. The site owner should check ANTHROPIC_API_KEY.");
    if (/credit/i.test(detail)) return json(503, "The AI account is out of credit. The site owner needs to add credit.");
    if (up.status === 429) return json(429, "The AI service is busy. Try again in a moment.");
    if (data.mode === "pdf" && up.status === 400) return json(400, "That PDF could not be read. It may be protected or too large.");
    return json(502, "The AI service had a problem. Try again in a moment.");
  }

  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      let buf = "";
      const handle = (ev) => {
        const line = ev.split("\n").find((l) => l.startsWith("data:"));
        if (!line) return;
        let j;
        try { j = JSON.parse(line.slice(5).trim()); } catch { return; }
        if (j.type === "content_block_delta" && j.delta && j.delta.type === "text_delta") ctrl.enqueue(enc.encode(j.delta.text));
        else if (j.type === "error") ctrl.enqueue(enc.encode(ERR_MARK));
      };
      try {
        const reader = up.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n\n")) >= 0) {
            const ev = buf.slice(0, i);
            buf = buf.slice(i + 2);
            handle(ev);
          }
        }
      } catch (e) {
        console.error("stream failed", e && e.message);
        ctrl.enqueue(enc.encode(ERR_MARK));
      }
      ctrl.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
};

export const config = { path: "/api/ai" };
