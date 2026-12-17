// Idea Lab, My Projects, Timeline, Portfolio, Evidence Vault and Backup/Restore.
// Everything here lives in this browser (localStorage for text data, IndexedDB for files).
import { esc, md, DOTS } from "./md.js";

const STATUSES = ["Planning", "In progress", "On hold", "Done"];
const VAULT_MAX = 25 * 1048576;
let X = null; // context from app.js
const W = { sel: null, sureP: false, sureV: "", sureAll: false, idea: { text: "", out: "", err: "", busy: false, saved: false }, vault: [], vq: "", vtag: "all", loaded: false, bk: "" };
export const state = W;

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const fmtDate = (iso) => { if (!iso) return "No date"; const d = new Date(iso + "T12:00:00"); return isNaN(d) ? "No date" : d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); };
const safeUrl = (u) => { try { const x = new URL(String(u).trim()); return x.protocol === "https:" || x.protocol === "http:" ? x.href : ""; } catch { return ""; } };
const S = () => X.S();

export function ensure(s) {
  if (!Array.isArray(s.projects)) s.projects = [];
  if (!Array.isArray(s.milestones)) s.milestones = [];
  s.projects = s.projects.filter((p) => p && p.id).map((p) => ({ title: "Untitled project", desc: "", status: "Planning", deadline: "", plan: "", tasks: [], inPortfolio: true, ts: Date.now(), ...p, tasks: Array.isArray(p.tasks) ? p.tasks.filter((t) => t && t.id) : [] }));
  s.milestones = s.milestones.filter((m) => m && m.id).map((m) => ({ title: "Milestone", date: "", done: false, pid: "", ...m }));
  s.portfolio = { headline: "", about: "", skills: "", achievements: "", links: "", ...(s.portfolio || {}) };
}
export function init(ctx) { X = ctx; ensure(S()); bind(); }

export const progress = (p) => (p.tasks.length ? Math.round((p.tasks.filter((t) => t.done).length / p.tasks.length) * 100) : p.status === "Done" ? 100 : 0);
const proj = (id) => S().projects.find((p) => p.id === id);
const pageHead = (icon, t, d) => `<div class="sh"><div class="ico">${X.ic(icon)}</div><div><h1>${t}</h1><div class="mut">${d}</div></div></div><div class="bdgrow"><span class="bdg off">${X.ic("check")}Saved on this device</span></div>`;
const bar = (n) => `<div class="prog" role="progressbar" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="100"><i style="width:${n}%"></i></div>`;

/* ---------- Projects ---------- */
export function projectsView() {
  const ps = S().projects, p = proj(W.sel);
  if (p) return projectEditor(p);
  const list = [...ps].sort((a, b) => b.ts - a.ts);
  return `<div class="studio wide">${pageHead("folder", "My Projects", "Plan your projects with tasks, deadlines and progress.")}
  <div class="bar"><button class="btn" data-w="pnew">${X.ic("plus")}New project</button><button class="btn s" data-a="nav" data-v="lab">${X.ic("bulb")}Start from an idea</button></div>
  ${list.length ? `<div class="grid">${list.map((x) => { const n = progress(x); return `<button class="card pcard" data-w="popen" data-id="${x.id}"><b dir="auto">${esc(x.title)}</b><div class="mut clamp" dir="auto">${esc(x.desc || "No description yet.")}</div><div class="pmeta"><span class="pill st-${x.status.replace(/\s/g, "")}">${esc(x.status)}</span><span class="mut">${x.deadline ? "Due " + fmtDate(x.deadline) : "No deadline"}</span></div>${bar(n)}<div class="mut" style="font-size:12px">${n}% · ${x.tasks.filter((t) => t.done).length} of ${x.tasks.length} tasks</div></button>`; }).join("")}</div>`
    : `<div class="empty">${X.empty}<span>No projects yet. Create one, or turn an idea into a plan in the Idea Lab.</span></div>`}</div>`;
}
function projectEditor(p) {
  const n = progress(p), ms = S().milestones.filter((m) => m.pid === p.id).sort((a, b) => (a.date || "9").localeCompare(b.date || "9"));
  return `<div class="studio wide"><div class="bar" style="margin-top:0"><button class="btn s" data-w="pback">${X.ic("arrow")}<span>All projects</span></button><button class="btn s ${W.sureP ? "d" : ""}" data-w="pdel" data-id="${p.id}">${X.ic("trash")}${W.sureP ? "Tap again to delete" : "Delete"}</button></div>
  <label>Project title<input type="text" id="p-title" data-wf="ptitle" data-id="${p.id}" maxlength="120" dir="auto" value="${esc(p.title)}"></label>
  <label>Description<textarea rows="4" data-wf="pdesc" data-id="${p.id}" maxlength="4000" dir="auto" placeholder="What is this project about?">${esc(p.desc)}</textarea></label>
  <div class="opts"><label>Status<select data-wf="pstatus" data-id="${p.id}">${STATUSES.map((s) => `<option${p.status === s ? " selected" : ""}>${s}</option>`).join("")}</select></label><label>Deadline<input type="date" data-wf="pdeadline" data-id="${p.id}" value="${esc(p.deadline)}"></label></div>
  <div class="card"><b>Progress: <span id="p-pct">${n}%</span></b>${bar(n)}<div class="mut" style="font-size:12px">Progress follows your completed tasks.</div></div>
  <h2>Tasks</h2>
  <div id="p-tasks">${p.tasks.map((t) => `<div class="row tk"><label class="chk"><input type="checkbox" data-wf="ptask" data-id="${p.id}" data-t="${t.id}"${t.done ? " checked" : ""} aria-label="Done: ${esc(t.t)}"><span dir="auto" class="${t.done ? "dn" : ""}">${esc(t.t)}</span></label><button class="ib" data-w="ptdel" data-id="${p.id}" data-t="${t.id}" aria-label="Delete task">${X.ic("trash")}</button></div>`).join("") || '<p class="mut">No tasks yet.</p>'}</div>
  <div class="addrow"><input type="text" id="p-newtask" maxlength="200" dir="auto" placeholder="Add a task and press Enter" aria-label="New task"><button class="btn" data-w="ptadd" data-id="${p.id}">${X.ic("plus")}Add</button></div>
  <h2>Milestones</h2>${ms.map((m) => `<div class="row"><div class="ico">${X.ic("calendar")}</div><span class="t" dir="auto">${esc(m.title)}</span><small>${fmtDate(m.date)}${m.done ? " · done" : ""}</small></div>`).join("") || '<p class="mut">No milestones linked to this project.</p>'}
  <div class="bar"><button class="btn s" data-w="p2m" data-id="${p.id}">${X.ic("calendar")}Add milestone</button><button class="btn s" data-a="nav" data-v="timeline">Open timeline</button></div>
  <label class="chk" style="margin-top:12px"><input type="checkbox" data-wf="pfol" data-id="${p.id}"${p.inPortfolio ? " checked" : ""}><span>Show this project in my portfolio</span></label>
  ${p.plan ? `<details class="card plan"><summary><b>AI project plan</b></summary><div class="md" dir="auto">${md(p.plan)}</div></details>` : ""}</div>`;
}

/* ---------- Timeline ---------- */
export function timelineView() {
  const ms = S().milestones, t = today(), by = (a, b) => (a.date || "9999").localeCompare(b.date || "9999");
  const open = ms.filter((m) => !m.done).sort(by), done = ms.filter((m) => m.done).sort(by);
  const over = open.filter((m) => m.date && m.date < t), up = open.filter((m) => !(m.date && m.date < t));
  const pct = ms.length ? Math.round((done.length / ms.length) * 100) : 0;
  const row = (m) => { const p = proj(m.pid), late = !m.done && m.date && m.date < t;
    return `<div class="row ms${m.done ? " dn" : ""}${late ? " late" : ""}"><label class="chk"><input type="checkbox" data-wf="mdone" data-id="${m.id}"${m.done ? " checked" : ""} aria-label="Done: ${esc(m.title)}"></label>
    <div class="mbody"><input type="text" class="mi" data-wf="mtitle" data-id="${m.id}" maxlength="120" dir="auto" value="${esc(m.title)}" aria-label="Milestone title"><div class="mrow"><input type="date" data-wf="mdate" data-id="${m.id}" value="${esc(m.date)}" aria-label="Milestone date"><select data-wf="mproj" data-id="${m.id}" aria-label="Project"><option value="">No project</option>${S().projects.map((x) => `<option value="${x.id}"${m.pid === x.id ? " selected" : ""}>${esc(x.title)}</option>`).join("")}</select>${late ? '<span class="pill late">Overdue</span>' : ""}</div></div>
    <button class="ib" data-w="mdel" data-id="${m.id}" aria-label="Delete milestone">${X.ic("trash")}</button></div>`; };
  return `<div class="studio wide">${pageHead("calendar", "Timeline", "Milestones and deadlines across your projects.")}
  <div class="card"><b>${done.length} of ${ms.length} milestones complete</b>${bar(pct)}</div>
  <div class="addrow"><input type="text" id="m-new" maxlength="120" dir="auto" placeholder="New milestone, for example Finish prototype" aria-label="New milestone"><input type="date" id="m-date" value="${addDays(t, 7)}" aria-label="Milestone date"><select id="m-proj" aria-label="Project"><option value="">No project</option>${S().projects.map((x) => `<option value="${x.id}">${esc(x.title)}</option>`).join("")}</select><button class="btn" data-w="madd">${X.ic("plus")}Add</button></div>
  ${over.length ? `<h2>Overdue</h2>${over.map(row).join("")}` : ""}<h2>Upcoming</h2>${up.map(row).join("") || '<p class="mut">Nothing upcoming. Add a milestone above.</p>'}${done.length ? `<h2>Completed</h2>${done.map(row).join("")}` : ""}</div>`;
}

/* ---------- Idea Lab ---------- */
const SECTIONS = ["Improved idea", "Goals", "Tasks", "Milestones", "Resources", "Roadmap"];
export function parsePlan(text) {
  const sec = {}; let k = null;
  for (const line of String(text).split("\n")) {
    const m = line.match(/^#{1,4}\s*(.+?)\s*$/);
    if (m) { k = SECTIONS.find((s) => m[1].toLowerCase().includes(s.toLowerCase().split(" ")[0])) || null; if (k && !sec[k]) sec[k] = []; continue; }
    if (k) sec[k].push(line);
  }
  const bullets = (a = []) => a.map((l) => l.match(/^\s*(?:[-*•]|\d+[.)])\s+(?:\[[ xX]\]\s*)?(.+?)\s*$/)).filter(Boolean).map((m) => m[1].replace(/\*\*/g, "").slice(0, 200));
  return { idea: (sec["Improved idea"] || []).join("\n").trim(), tasks: bullets(sec.Tasks).slice(0, 12), milestones: bullets(sec.Milestones).slice(0, 8) };
}
export function ideaView() {
  const i = W.idea, ready = X.aiReady();
  return `<div class="studio wide">${pageHead("bulb", "Idea Lab", "Describe an idea. AI improves it and builds a plan with tasks, milestones and a roadmap.")}${ready ? "" : X.svcNote()}
  <label>Your idea<textarea id="idea-in" rows="5" maxlength="4000" dir="auto" placeholder="For example: A mobile app that helps students in Pakistan find free online courses…">${esc(i.text)}</textarea></label>
  <div class="chips">${["A small online shop for handmade gifts", "A YouTube channel about AI for beginners", "A study planner app for exam season"].map((x) => `<button class="chip" data-w="ideafill" data-t="${esc(x)}">${esc(x)}</button>`).join("")}</div>
  <div class="bar"><button class="btn" data-w="${i.busy ? "ideastop" : "idearun"}">${X.ic(i.busy ? "stop" : "wand")}${i.busy ? "Stop" : "Improve and plan"}</button>${i.out && !i.busy ? `<button class="btn s" data-w="ideasave">${X.ic("folder")}${i.saved ? "Saved to My Projects" : "Save to My Projects"}</button><button class="btn s" data-w="ideacopy">${X.ic("copy")}Copy</button>` : ""}</div><div class="note" id="idea-stat" aria-live="polite"></div>
  ${i.err ? `<div class="warn err">${esc(i.err)}</div>` : ""}
  <div class="card out b md" id="idea-out" dir="auto">${i.out ? md(i.out) : i.busy ? DOTS : '<span class="mut">Your plan appears here.</span>'}</div></div>`;
}
const IDEASYS = "You are a practical project coach. Reply in the same language as the idea (English, Urdu or Roman Urdu). Be specific and realistic. Never invent statistics or facts.";
async function ideaRun() {
  const i = W.idea; i.text = (document.getElementById("idea-in") || { value: i.text }).value.trim();
  if (!i.text || i.busy) return;
  i.out = ""; i.err = ""; i.saved = false; i.busy = true; X.render();
  const prompt = `Turn this idea into a project plan. Use EXACTLY these Markdown headings, in this order:\n## Improved idea\n## Goals\n## Tasks\n## Milestones\n## Resources\n## Roadmap\n\nRules: Improved idea is one clear paragraph. Goals: 3 bullets. Tasks: 6 to 10 short actionable bullets starting with a verb. Milestones: 3 to 5 short bullets in time order. Resources: bullets of tools or skills needed. Roadmap: phases such as Week 1, Week 2, Month 2 with one line each.\n\nIdea:\n${i.text}`;
  const r = await X.ask([{ role: "user", content: prompt }], (t) => { i.out = t; const e = document.getElementById("idea-out"); if (e && X.view() === "lab") e.innerHTML = md(t); }, (m) => { const e = document.getElementById("idea-stat"); if (e) e.textContent = m; }, IDEASYS, 1800, 0.5);
  i.busy = false; i.out = r.out || i.out; i.err = r.err || "";
  if (r.out) X.log("idea", i.text);
  X.render();
}
function ideaSave() {
  const i = W.idea; if (!i.out || i.saved) return;
  const pl = parsePlan(i.out), t = today(), id = uid();
  S().projects.unshift({ id, title: i.text.split("\n")[0].slice(0, 80) || "New project", desc: pl.idea || i.text.slice(0, 400), status: "Planning", deadline: pl.milestones.length ? addDays(t, 7 * pl.milestones.length) : "", plan: i.out, tasks: pl.tasks.map((x) => ({ id: uid(), t: x, done: false })), inPortfolio: true, ts: Date.now() });
  pl.milestones.forEach((m, k) => S().milestones.push({ id: uid(), title: m, date: addDays(t, 7 * (k + 1)), done: false, pid: id }));
  i.saved = true; X.save(); W.sel = id; X.toast("Saved to My Projects"); X.go("projects");
}

/* ---------- Portfolio ---------- */
const lines = (s) => String(s || "").split("\n").map((x) => x.trim()).filter(Boolean);
export function portfolioData() {
  const s = S(), pf = s.portfolio;
  return { name: s.name || "Your name", role: s.role || "", headline: pf.headline, about: pf.about, skills: String(pf.skills).split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 40), achievements: lines(pf.achievements).slice(0, 30),
    links: lines(pf.links).map((l) => { const [a, ...b] = l.split("|"); const url = safeUrl(b.length ? b.join("|") : a); return url ? { label: b.length ? a.trim() : url.replace(/^https?:\/\//, ""), url } : null; }).filter(Boolean).slice(0, 12),
    projects: s.projects.filter((p) => p.inPortfolio) };
}
const pfBody = (d) => `<header><h1 dir="auto">${esc(d.name)}</h1>${d.role ? `<p class="role" dir="auto">${esc(d.role)}</p>` : ""}${d.headline ? `<p class="hl" dir="auto">${esc(d.headline)}</p>` : ""}</header>
${d.about ? `<section><h2>About</h2><p dir="auto">${esc(d.about).replace(/\n/g, "<br>")}</p></section>` : ""}
${d.skills.length ? `<section><h2>Skills</h2><p class="skills">${d.skills.map((x) => `<span>${esc(x)}</span>`).join("")}</p></section>` : ""}
${d.projects.length ? `<section><h2>Projects</h2>${d.projects.map((p) => `<article><h3 dir="auto">${esc(p.title)}</h3><p class="meta">${esc(p.status)} · ${progress(p)}% complete${p.deadline ? " · due " + esc(fmtDate(p.deadline)) : ""}</p>${p.desc ? `<p dir="auto">${esc(p.desc)}</p>` : ""}</article>`).join("")}</section>` : ""}
${d.achievements.length ? `<section><h2>Achievements</h2><ul>${d.achievements.map((x) => `<li dir="auto">${esc(x)}</li>`).join("")}</ul></section>` : ""}
${d.links.length ? `<section><h2>Links</h2><ul>${d.links.map((l) => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a></li>`).join("")}</ul></section>` : ""}`;
export function portfolioHTML() {
  const d = portfolioData();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.name)} - Portfolio</title><style>body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:32px 20px;color:#102a43;background:#f2f8fd}h1{font-size:2rem;margin:0}h2{border-bottom:1px solid #cfe3f4;padding-bottom:4px;margin-top:28px;color:#1565ad}.role{color:#486581;font-weight:600;margin:4px 0}.skills span{display:inline-block;background:#d9eeff;border-radius:99px;padding:2px 12px;margin:3px 4px 3px 0;font-size:.9rem}article{margin:14px 0}h3{margin:0}.meta{color:#486581;font-size:.85rem;margin:2px 0}a{color:#1565ad}</style></head><body>${pfBody(d)}</body></html>`;
}
export function portfolioView() {
  const s = S(), pf = s.portfolio;
  return `<div class="studio wide">${pageHead("brief", "Portfolio", "Build a simple portfolio from your profile and projects. Preview it, download it or print it.")}
  <div class="pfgrid"><div>
  <label>Headline<input type="text" data-wf="pf" data-k="headline" maxlength="140" dir="auto" placeholder="AI and digital marketing student" value="${esc(pf.headline)}"></label>
  <label>About me<textarea rows="4" data-wf="pf" data-k="about" maxlength="1500" dir="auto" placeholder="A short introduction">${esc(pf.about)}</textarea></label>
  <label>Skills (comma separated)<input type="text" data-wf="pf" data-k="skills" maxlength="400" dir="auto" placeholder="Prompt writing, Canva, SEO" value="${esc(pf.skills)}"></label>
  <label>Achievements (one per line)<textarea rows="3" data-wf="pf" data-k="achievements" maxlength="1500" dir="auto" placeholder="Completed NAVTTC AI course">${esc(pf.achievements)}</textarea></label>
  <label>Links (one per line, as Label | https://address)<textarea rows="3" data-wf="pf" data-k="links" maxlength="800" placeholder="GitHub | https://github.com/yourname">${esc(pf.links)}</textarea></label>
  <p class="note">Your name and role come from Settings. Choose which projects appear in each project's page.</p></div>
  <div><div class="bar" style="margin-top:0"><button class="btn" data-w="pfdl">${X.ic("dl")}Download .html</button><button class="btn s" data-w="pfprint">${X.ic("file")}Print or save as PDF</button></div><div class="card pfprev" id="pfprev">${pfBody(portfolioData())}</div></div></div></div>`;
}

/* ---------- Evidence Vault ---------- */
export async function loadVault() { try { W.vault = (await X.db.all("vault")).sort((a, b) => b.ts - a.ts); } catch { W.vault = []; } W.loaded = true; if (X.view() === "vault") X.render(); }
const sz = (n) => (n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " KB" : (n / 1048576).toFixed(1) + " MB");
const vurls = new Map();
const vurl = (it) => { let u = vurls.get(it.id); if (!u) { u = URL.createObjectURL(it.blob); vurls.set(it.id, u); } return u; };
export function vaultView() {
  const tags = ["all", ...new Set(W.vault.map((v) => v.tag).filter(Boolean))], qq = W.vq.toLowerCase();
  const list = W.vault.filter((v) => (W.vtag === "all" || v.tag === W.vtag) && (!qq || (v.title + " " + v.desc + " " + v.name).toLowerCase().includes(qq)));
  const total = W.vault.reduce((a, v) => a + (v.size || 0), 0);
  return `<div class="studio wide">${pageHead("vault", "Evidence Vault", "Keep certificates, screenshots and project proof in one place.")}
  <div class="warn">Files are kept only in this browser on this device. This is not cloud storage, so use Backup in Settings to keep a copy. Each file can be up to 25 MB.</div>
  <label class="drop"><input type="file" id="vault-file" multiple aria-label="Add files"><span>${X.ic("plus")} Add files</span></label>
  <div class="addrow"><input type="text" id="vault-tag" maxlength="30" placeholder="Category for new files (optional), for example Certificates" aria-label="Category"></div>
  ${W.vault.length ? `<div class="searchbox">${X.ic("search")}<input type="text" id="vault-q" placeholder="Search the vault" value="${esc(W.vq)}" aria-label="Search the vault"></div><div class="tabs">${tags.map((t) => `<button class="chip${W.vtag === t ? " on" : ""}" data-w="vtag" data-t="${esc(t)}">${t === "all" ? "All" : esc(t)}</button>`).join("")}</div><p class="note">${W.vault.length} file${W.vault.length > 1 ? "s" : ""} · ${sz(total)}</p>` : ""}
  ${list.length ? `<div class="grid">${list.map((v) => `<div class="card vcard">${(v.type || "").startsWith("image/") ? `<img class="vth" alt="${esc(v.title)}" src="${vurl(v)}">` : `<div class="vth ph">${X.ic("file")}<small>${esc((v.name.split(".").pop() || "file").slice(0, 5).toUpperCase())}</small></div>`}
    <input type="text" class="mi" data-wf="vtitle" data-id="${v.id}" maxlength="120" dir="auto" value="${esc(v.title)}" aria-label="Title">
    <textarea rows="2" data-wf="vdesc" data-id="${v.id}" maxlength="500" dir="auto" placeholder="Description" aria-label="Description">${esc(v.desc)}</textarea>
    <div class="mut" style="font-size:12px">${v.tag ? esc(v.tag) + " · " : ""}${sz(v.size)} · ${new Date(v.ts).toLocaleDateString()}</div>
    <div class="bar" style="margin:0"><button class="btn s sm" data-w="vopen" data-id="${v.id}">Preview</button><button class="btn s sm" data-w="vdl" data-id="${v.id}">${X.ic("dl")}</button><button class="btn sm ${W.sureV === v.id ? "d" : "s"}" data-w="vdel" data-id="${v.id}" aria-label="Delete file">${X.ic("trash")}${W.sureV === v.id ? "Sure?" : ""}</button></div></div>`).join("")}</div>`
    : `<div class="empty">${X.empty}<span>${W.vault.length ? "No files match your search." : W.loaded ? "Your vault is empty. Add your first file." : "Loading…"}</span></div>`}</div>`;
}
async function vaultAdd(files) {
  const tag = (document.getElementById("vault-tag") || { value: "" }).value.trim(); let ok = 0;
  for (const f of files) {
    if (f.size > VAULT_MAX) { X.toast(`${f.name} is larger than 25 MB and was skipped.`); continue; }
    const it = { id: uid(), title: f.name.replace(/\.[^.]+$/, "").slice(0, 120) || "File", desc: "", tag, name: f.name, type: f.type || "application/octet-stream", size: f.size, blob: f, ts: Date.now() };
    try { await X.db.put("vault", it); W.vault.unshift(it); ok++; } catch { X.toast("Could not save. Your device storage may be full."); break; }
  }
  if (ok) X.toast(`${ok} file${ok > 1 ? "s" : ""} added`); X.render();
}
function vaultPreview(it) {
  const u = vurl(it), t = it.type || "";
  if (t.startsWith("image/") || t === "application/pdf" || t.startsWith("text/") || t.startsWith("video/") || t.startsWith("audio/")) window.open(u, "_blank", "noopener"); else X.dl(it.name, it.blob);
}

/* ---------- Backup and restore ---------- */
const b64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.onerror = rej; r.readAsDataURL(blob); });
const unb64 = (data, type) => { const bin = atob(data), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type }); };
async function pack(store) { const out = []; for (const it of await X.db.all(store)) { const { blob, ...rest } = it; out.push({ ...rest, _type: blob ? blob.type : "", _data: blob ? await b64(blob) : "" }); } return out; }
export async function buildBackup() {
  const { chats, projects, milestones, portfolio, name, role, style, theme, runs, acts, ip, favPrompts, myPrompts } = S();
  return { app: "nexa-ai", version: 2, exported: new Date().toISOString(), data: { settings: { name, role, style, theme, runs, ip }, chats, projects, milestones, portfolio, acts, favPrompts, myPrompts }, saved: await X.db.all("saved"), images: await pack("images"), vault: await pack("vault") };
}
export function validateBackup(o) {
  if (!o || o.app !== "nexa-ai" || typeof o.data !== "object" || !o.data) return "This is not a Nexa AI backup file.";
  if (typeof o.version !== "number" || o.version > 2) return "This backup was made by a newer version of Nexa AI.";
  return "";
}
export async function restoreBackup(o) {
  const bad = validateBackup(o); if (bad) throw new Error(bad);
  const s = S(), d = o.data, merge = (cur, inc) => { const ids = new Set(cur.map((x) => x.id)); return [...cur, ...(Array.isArray(inc) ? inc : []).filter((x) => x && x.id && !ids.has(x.id))]; };
  s.chats = merge(s.chats, d.chats); s.projects = merge(s.projects, d.projects); s.milestones = merge(s.milestones, d.milestones); s.acts = merge(s.acts, d.acts).slice(0, 80);
  { const ids = new Set((s.myPrompts || []).map((x) => x.id)); s.myPrompts = [...(s.myPrompts || []), ...(Array.isArray(d.myPrompts) ? d.myPrompts : []).filter((x) => x && x.id && !ids.has(x.id))]; s.favPrompts = [...new Set([...(s.favPrompts || []), ...(Array.isArray(d.favPrompts) ? d.favPrompts : [])])]; }
  if (d.portfolio && !Object.values(s.portfolio).some(Boolean)) s.portfolio = { ...s.portfolio, ...d.portfolio };
  if (d.settings) { if (!s.name) s.name = String(d.settings.name || "").slice(0, 40); if (!s.role) s.role = String(d.settings.role || "").slice(0, 40); }
  ensure(s); X.save();
  let n = 0;
  for (const it of Array.isArray(o.saved) ? o.saved : []) if (it && it.id) { await X.db.put("saved", it); n++; }
  for (const store of ["images", "vault"]) for (const it of Array.isArray(o[store]) ? o[store] : []) if (it && it.id && it._data !== undefined) { const { _type, _data, ...rest } = it; await X.db.put(store, { ...rest, blob: unb64(_data, _type || rest.type || "") }); n++; }
  await X.reload(); await loadVault();
  return n;
}
export function backupCard() {
  return `<div class="card"><p class="mut" style="margin-top:0">Save a copy of your chats, projects, timeline, portfolio, saved texts, images and vault files as one file. Restoring adds the items from a backup without deleting what you already have.</p>
  <div class="bar"><button class="btn" data-w="bkexport">${X.ic("dl")}Download backup</button><label class="btn s filebtn">${X.ic("plus")}Restore from backup<input type="file" id="bk-file" accept="application/json,.json" hidden></label></div>${W.bk ? `<div class="note" role="status">${esc(W.bk)}</div>` : ""}</div>`;
}

/* ---------- Events ---------- */
const save = () => X.save();
function bind() {
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-w]"); if (!b) return;
    const a = b.dataset.w, d = b.dataset, s = S();
    if (a === "pnew") { const p = { id: uid(), title: "New project", desc: "", status: "Planning", deadline: "", plan: "", tasks: [], inPortfolio: true, ts: Date.now() }; s.projects.unshift(p); W.sel = p.id; save(); X.render(); setTimeout(() => { const i = document.getElementById("p-title"); if (i) { i.focus(); i.select(); } }, 30); }
    else if (a === "popen") { W.sel = d.id; W.sureP = false; X.render(); }
    else if (a === "pback") { W.sel = null; W.sureP = false; X.render(); }
    else if (a === "pdel") { if (!W.sureP) { W.sureP = true; X.render(); return; } s.projects = s.projects.filter((p) => p.id !== d.id); s.milestones.forEach((m) => { if (m.pid === d.id) m.pid = ""; }); W.sel = null; W.sureP = false; save(); X.render(); X.toast("Project deleted"); }
    else if (a === "ptadd") { const p = proj(d.id), i = document.getElementById("p-newtask"); if (p && i && i.value.trim()) { p.tasks.push({ id: uid(), t: i.value.trim().slice(0, 200), done: false }); p.ts = Date.now(); save(); X.render(); document.getElementById("p-newtask").focus(); } }
    else if (a === "ptdel") { const p = proj(d.id); if (p) { p.tasks = p.tasks.filter((t) => t.id !== d.t); save(); X.render(); } }
    else if (a === "p2m") { const p = proj(d.id); if (p) { s.milestones.push({ id: uid(), title: "New milestone", date: p.deadline || addDays(today(), 7), done: false, pid: p.id }); save(); X.go("timeline"); } }
    else if (a === "madd") { const t = document.getElementById("m-new"); if (!t || !t.value.trim()) { X.toast("Write the milestone first."); return; } s.milestones.push({ id: uid(), title: t.value.trim().slice(0, 120), date: document.getElementById("m-date").value, done: false, pid: document.getElementById("m-proj").value }); save(); X.render(); }
    else if (a === "mdel") { s.milestones = s.milestones.filter((m) => m.id !== d.id); save(); X.render(); }
    else if (a === "ideafill") { W.idea.text = d.t; X.render(); }
    else if (a === "idearun") ideaRun();
    else if (a === "ideastop") X.stop();
    else if (a === "ideasave") ideaSave();
    else if (a === "ideacopy") X.copy(W.idea.out);
    else if (a === "pfdl") { X.dl("nexa-portfolio.html", new Blob([portfolioHTML()], { type: "text/html" })); X.toast("Portfolio downloaded"); }
    else if (a === "pfprint") { document.body.classList.add("printing-pf"); setTimeout(() => { try { window.print(); } finally { setTimeout(() => document.body.classList.remove("printing-pf"), 400); } }, 50); }
    else if (a === "vtag") { W.vtag = d.t; X.render(); }
    else if (a === "vopen") { const it = W.vault.find((v) => v.id === d.id); if (it) vaultPreview(it); }
    else if (a === "vdl") { const it = W.vault.find((v) => v.id === d.id); if (it) X.dl(it.name, it.blob); }
    else if (a === "vdel") { if (W.sureV !== d.id) { W.sureV = d.id; X.render(); return; } W.sureV = ""; W.vault = W.vault.filter((v) => v.id !== d.id); const u = vurls.get(d.id); if (u) { URL.revokeObjectURL(u); vurls.delete(d.id); } try { await X.db.del("vault", d.id); } catch { /* ignore */ } X.render(); X.toast("File deleted"); }
    else if (a === "bkexport") { try { W.bk = "Preparing backup…"; X.render(); const o = await buildBackup(); X.dl(`nexa-backup-${today()}.json`, new Blob([JSON.stringify(o)], { type: "application/json" })); W.bk = "Backup downloaded. Keep the file somewhere safe."; } catch { W.bk = "Could not make the backup. Your device may be low on memory."; } X.render(); }
  });
  document.addEventListener("input", (e) => {
    const t = e.target, f = t.dataset && t.dataset.wf; if (t.id === "idea-in") { W.idea.text = t.value; return; }
    if (t.id === "vault-q") { W.vq = t.value; const p = t.selectionStart; X.render(); const n = document.getElementById("vault-q"); if (n) { n.focus(); n.setSelectionRange(p, p); } return; }
    if (!f) return; const s = S(), id = t.dataset.id;
    if (f === "ptitle") { const p = proj(id); if (p) { p.title = t.value.slice(0, 120); p.ts = Date.now(); save(); } }
    else if (f === "pdesc") { const p = proj(id); if (p) { p.desc = t.value; save(); } }
    else if (f === "mtitle") { const m = s.milestones.find((x) => x.id === id); if (m) { m.title = t.value.slice(0, 120); save(); } }
    else if (f === "pf") { s.portfolio[t.dataset.k] = t.value; save(); const pv = document.getElementById("pfprev"); if (pv) pv.innerHTML = pfBody(portfolioData()); }
    else if (f === "vtitle" || f === "vdesc") { const v = W.vault.find((x) => x.id === id); if (v) { v[f === "vtitle" ? "title" : "desc"] = t.value; clearTimeout(v._t); v._t = setTimeout(() => { const { _t, ...rec } = v; X.db.put("vault", rec).catch(() => X.toast("Could not save the change.")); }, 400); } }
  });
  document.addEventListener("change", async (e) => {
    const t = e.target, f = t.dataset && t.dataset.wf, s = S(), id = t.dataset && t.dataset.id;
    if (t.id === "vault-file") { const fl = [...t.files]; t.value = ""; if (fl.length) vaultAdd(fl); return; }
    if (t.id === "bk-file") { const file = t.files[0]; t.value = ""; if (!file) return; try { if (file.size > 400 * 1048576) throw new Error("This file is too large to restore."); const o = JSON.parse(await file.text()); const n = await restoreBackup(o); W.bk = `Backup restored (${n} saved files added). Chats, projects and settings were merged.`; X.toast("Backup restored"); } catch (er) { W.bk = er instanceof SyntaxError ? "That file is not a valid backup (it is not readable JSON)." : (er && er.message) || "Could not restore that file."; } X.render(); return; }
    if (!f) return;
    if (f === "pstatus") { const p = proj(id); if (p) { p.status = t.value; save(); X.render(); } }
    else if (f === "pdeadline") { const p = proj(id); if (p) { p.deadline = t.value; save(); } }
    else if (f === "ptask") { const p = proj(id), k = p && p.tasks.find((x) => x.id === t.dataset.t); if (k) { k.done = t.checked; p.ts = Date.now(); save(); X.render(); } }
    else if (f === "pfol") { const p = proj(id); if (p) { p.inPortfolio = t.checked; save(); } }
    else if (f === "mdone") { const m = s.milestones.find((x) => x.id === id); if (m) { m.done = t.checked; save(); X.render(); } }
    else if (f === "mdate") { const m = s.milestones.find((x) => x.id === id); if (m) { m.date = t.value; save(); X.render(); } }
    else if (f === "mproj") { const m = s.milestones.find((x) => x.id === id); if (m) { m.pid = t.value; save(); } }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.shiftKey) return;
    if (e.target.id === "p-newtask") { e.preventDefault(); const b = document.querySelector('[data-w="ptadd"]'); if (b) b.click(); }
    else if (e.target.id === "m-new") { e.preventDefault(); const b = document.querySelector('[data-w="madd"]'); if (b) b.click(); }
  });
}
