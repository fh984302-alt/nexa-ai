// Escaping and a small Markdown renderer. Text is escaped first, so output is safe as HTML.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const DOTS = '<span class="dots" aria-label="Nexa is typing"><i></i><i></i><i></i></span>';

export function md(src) {
  const keep = [];
  const t = esc(src).replace(/```([\w+#-]*)\n?([\s\S]*?)(?:```|$)/g, (_, l, c) => {
    keep.push(`<div class="code"><div class="ch"><span>${l || "code"}</span><button type="button" class="cp" data-a="cpcode">Copy</button></div><pre><code>${c.replace(/\n$/, "")}</code></pre></div>`);
    return `\u0001${keep.length - 1}\u0001`;
  });
  const inl = (s) =>
    s
      .replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>")
      .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, "$1<i>$2</i>")
      .replace(/\[([^\]\n]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  const out = [];
  let list = null;
  let para = [];
  const fp = () => { if (para.length) { out.push("<p>" + para.map(inl).join("<br>") + "</p>"); para = []; } };
  const fl = () => { if (list) { out.push(`<${list.t}>${list.i.map((x) => `<li>${inl(x)}</li>`).join("")}</${list.t}>`); list = null; } };
  const rows = t.split("\n"), cells = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
  const isSep = (r) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(r || "") && (r || "").includes("-");
  for (let ix = 0; ix < rows.length; ix++) {
    const line = rows[ix];
    let m;
    if (line.includes("|") && isSep(rows[ix + 1])) {
      fp(); fl(); const head = cells(line); let j = ix + 2; const body = [];
      while (j < rows.length && rows[j].includes("|") && rows[j].trim()) { body.push(cells(rows[j])); j++; }
      out.push(`<div class="tbl"><table><thead><tr>${head.map((c) => `<th>${inl(c)}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${head.map((_, k) => `<td>${inl(r[k] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      ix = j - 1; continue;
    }
    if (/^\u0001\d+\u0001$/.test(line.trim())) { fp(); fl(); out.push(line.trim()); }
    else if ((m = line.match(/^(#{1,4})\s+(.*)$/))) { fp(); fl(); const n = m[1].length + 1; out.push(`<h${n}>${inl(m[2])}</h${n}>`); }
    else if ((m = line.match(/^\s*[-*]\s+(.*)$/))) { fp(); if (!list || list.t !== "ul") { fl(); list = { t: "ul", i: [] }; } list.i.push(m[1]); }
    else if ((m = line.match(/^\s*\d+[.)]\s+(.*)$/))) { fp(); if (!list || list.t !== "ol") { fl(); list = { t: "ol", i: [] }; } list.i.push(m[1]); }
    else if ((m = line.match(/^&gt;\s?(.*)$/))) { fp(); fl(); out.push(`<blockquote>${inl(m[1])}</blockquote>`); }
    else if (/^\s*([-*_]\s*){3,}$/.test(line)) { fp(); fl(); out.push("<hr>"); }
    else if (!line.trim()) { fp(); fl(); }
    else { fl(); para.push(line); }
  }
  fp(); fl();
  return out.join("").replace(/\u0001(\d+)\u0001/g, (_, i) => keep[+i]);
}
