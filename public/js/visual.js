// Notes visualizer. Pure code in the browser: no AI, no internet, no cost, no limits.
import { esc } from "./md.js";
import { sentences, basicSummary, stats } from "./offline.js";

const MAXN = 120;
const bulletRe = /^\s*(?:[-*•▪◦]|\d+[.)])\s+/;
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const clean = (s) => s.replace(/\*\*|__|`/g, "").trim();

function kind(line) {
  const t = line.trim();
  let m = t.match(/^(#{1,4})\s+(.*)$/);
  if (m) return { type: "h", level: m[1].length, text: clean(m[2]) };
  if (bulletRe.test(line)) return { type: "b", indent: (line.match(/^[\t ]*/)[0].replace(/\t/g, "  ")).length, text: clean(line.replace(bulletRe, "")) };
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (t.length <= 60 && /:$/.test(t) && !/\.\s/.test(t)) return { type: "h", level: 2, text: clean(t.replace(/:$/, "")) };
  if (t.length <= 50 && letters.length >= 4 && t === t.toUpperCase()) return { type: "h", level: 1, text: clean(t) };
  return { type: "p", indent: (line.match(/^[\t ]*/)[0].replace(/\t/g, "  ")).length, text: clean(t) };
}

function keywordsOf(par) {
  const s = stats(par).top.slice(0, 3).map(([w]) => w[0].toUpperCase() + w.slice(1));
  return s.length ? s.join(" · ") : "Point";
}

// Turns pasted notes into a tree: { label, children[] }
export function parseNotes(text) {
  const raw = String(text || "").replace(/\r/g, "").split("\n").filter((l) => l.trim());
  const root = { label: "Notes", children: [], level: 0 };
  if (!raw.length) return { root, truncated: false, structured: false };
  const items = raw.map(kind);
  const structured = items.some((x) => x.type === "h" || x.type === "b");
  let count = 0, truncated = false;
  if (!structured) {
    const paras = String(text).replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const list = paras.length > 1 ? paras : (sentences(text).length > 4 ? chunk(sentences(text), 3) : paras);
    for (const p of list) {
      if (count >= MAXN) { truncated = true; break; }
      const n = { label: keywordsOf(p), children: [] }; count++;
      const pts = basicSummary(p, 2);
      for (const s of pts.length ? pts : [p]) { if (count < MAXN) { n.children.push({ label: s, children: [] }); count++; } else truncated = true; }
      root.children.push(n);
    }
    return { root, truncated, structured };
  }
  const stack = [root];
  let head = 0;
  for (const it of items) {
    if (!it.text) continue;
    if (count >= MAXN) { truncated = true; break; }
    let level;
    if (it.type === "h") { level = it.level; head = level; } else level = head + 1 + Math.floor(it.indent / 2);
    while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
    const parent = stack[stack.length - 1];
    const node = { label: it.text, children: [], level: Math.min(level, parent.level + 1) };
    node.level = parent.level + 1 > level ? level : parent.level + 1;
    parent.children.push(node); stack.push(node); count++;
  }
  // a single top heading becomes the title
  if (root.children.length === 1 && root.children[0].children.length) { const only = root.children[0]; root.label = only.label; root.children = only.children; }
  return { root, truncated, structured };
}
function chunk(a, n) { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n).join(" ")); return o; }

const COL = ["#8A5A34", "#6B7F5E", "#047857", "#B45309", "#A04A3A", "#9A6A3F", "#0F766E", "#B91C1C"];

// Draws the tree left to right as an SVG string that also works as a standalone .svg file.
export function mindmapSVG(root) {
  const W = (s) => Math.min(300, Math.round(s.length * 7.1)) + 26, H = 28, GY = 14, GX = 56;
  const lab = (n) => clip(n.label, 44);
  const widths = [];
  (function walk(n, d) { widths[d] = Math.max(widths[d] || 0, W(lab(n))); n.children.forEach((c) => walk(c, d + 1)); })(root, 0);
  const xs = []; let x = 16; widths.forEach((w, d) => { xs[d] = x; x += w + GX; });
  let y = 16;
  (function place(n, d) {
    n.d = d;
    if (!n.children.length) { n.y = y; y += H + GY; return; }
    n.children.forEach((c) => place(c, d + 1));
    n.y = (n.children[0].y + n.children[n.children.length - 1].y) / 2;
  })(root, 0);
  const width = x - GX + 16, height = Math.max(y, 60);
  const links = [], nodes = [];
  (function draw(n, color) {
    const w = W(lab(n)), x0 = xs[n.d];
    n.children.forEach((c, i) => {
      const col = n.d === 0 ? COL[i % COL.length] : color, cx = xs[c.d], x1 = x0 + w, y1 = n.y + H / 2, y2 = c.y + H / 2, mx = (x1 + cx) / 2;
      links.push(`<path d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${cx} ${y2}" fill="none" stroke="${col}" stroke-width="2" stroke-opacity=".55"/>`);
      draw(c, col);
    });
    const tt = `<title>${esc(n.label)}</title>`;
    if (n.d === 0) nodes.push(`<g>${tt}<rect x="${x0}" y="${n.y}" width="${w}" height="${H}" rx="14" fill="#4A2C14"/><text x="${x0 + w / 2}" y="${n.y + 18.5}" text-anchor="middle" font-size="13" font-weight="700" font-family="Inter,Arial,sans-serif" fill="#fff" stroke="none">${esc(lab(n))}</text></g>`);
    else if (n.d === 1) nodes.push(`<g>${tt}<rect x="${x0}" y="${n.y}" width="${w}" height="${H}" rx="14" fill="${color}"/><text x="${x0 + 13}" y="${n.y + 18.5}" font-size="13" font-weight="600" font-family="Inter,Arial,sans-serif" fill="#fff" stroke="none">${esc(lab(n))}</text></g>`);
    else nodes.push(`<g>${tt}<rect x="${x0}" y="${n.y}" width="${w}" height="${H}" rx="14" fill="#FFFFFF" stroke="${color}" stroke-width="1.5"/><text x="${x0 + 13}" y="${n.y + 18.5}" font-size="12.5" font-family="Inter,Arial,sans-serif" fill="#1F2937" stroke="none">${esc(lab(n))}</text></g>`);
  })(root, COL[0]);
  // children of the root get their own colour: recompute colour for depth 1 nodes
  return `<svg xmlns="http://www.w3.org/2000/svg" class="mmsvg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" style="width:${width}px;height:${height}px" role="img" aria-label="Mind map of your notes">${links.join("")}${nodes.join("")}</svg>`;
}

// Term and definition pairs for flashcards.
export function flashcards(text) {
  const out = [], seen = new Set();
  const add = (q, a) => { const k = q.toLowerCase(); if (!seen.has(k) && out.length < 24 && a.length > 6) { seen.add(k); out.push({ q, a }); } };
  for (const line of String(text || "").split("\n")) {
    const t = clean(line.replace(bulletRe, "").replace(/^#+\s+/, ""));
    const m = t.match(/^([^:=–—-]{2,50}?)\s*(?::|=|–|—|\s-\s)\s*(.{8,})$/);
    if (m && m[1].split(/\s+/).length <= 6) add(m[1].trim(), m[2].trim());
  }
  if (out.length < 4) {
    for (const s of sentences(text)) {
      const m = s.match(/^((?:[A-Z][\w-]*|The [\w-]+)(?:\s[\w-]+){0,3}?)\s+(?:is|are|means|refers to)\s+(.{12,})$/);
      if (m) add("What " + (/ are /.test(s) ? "are " : "is ") + m[1].replace(/^The /, "the ") + "?", m[2].trim());
    }
  }
  return out;
}

export function keyPoints(text, n = 5) { return basicSummary(text, n); }
export function keywords(text) { return stats(text).top; }

export const SAMPLE = `# Photosynthesis
## Inputs
- Sunlight: the energy source
- Water: absorbed by the roots
- Carbon dioxide: enters through leaf pores
## Where it happens
- Chloroplast: the part of the cell with chlorophyll
  - Thylakoid: light reactions happen here
  - Stroma: the Calvin cycle happens here
## Outputs
- Glucose: food for the plant
- Oxygen: released into the air
## Why it matters
- Plants make the oxygen we breathe
- It is the base of almost every food chain`;
