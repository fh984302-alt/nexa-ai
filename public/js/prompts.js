// Prompt Library: ready-made prompts you can copy or send to the chat. Free, works offline,
// uses no AI quota. Favourites and your own prompts live in this browser (localStorage).
import { esc } from "./md.js";

export const CATS = ["All", "Study", "Writing", "Freelance", "Code", "Content", "Mine"];

// [category, title, prompt]. Text in [square brackets] is a blank you fill in.
export const PROMPTS = [
  ["Study", "Explain like I am new", "Explain [topic] in simple words for a beginner. Give a plain definition, one real-life example and 3 key points. Reply in English and Roman Urdu."],
  ["Study", "Quiz me", "Write 5 multiple-choice questions on [topic] with 4 options each. Put the answer key at the end and explain each answer in one line."],
  ["Study", "Flashcards", "Make 10 flashcards on [topic]. Use the format Question: ... / Answer: ... Keep every answer under 20 words."],
  ["Study", "7-day study plan", "Make a 7-day study plan for [subject]. I have [number] hours a day. Include what to revise each day and a short test on day 7."],
  ["Study", "Summarise my notes", "Summarise these notes in one sentence, then give 6 key points I should remember:\n\n[paste notes]"],
  ["Study", "Exam answer practice", "Give me 3 likely exam questions on [topic] and a model answer for each, written at [school or college] level."],
  ["Writing", "Professional email", "Write a polite, professional email to [person] about [subject]. Keep it under 120 words and end with a clear next step."],
  ["Writing", "Fix my grammar", "Correct the grammar and spelling of this text without changing its meaning. Then list the changes you made:\n\n[paste text]"],
  ["Writing", "Make it shorter", "Rewrite this text so it is half as long but keeps every important point:\n\n[paste text]"],
  ["Writing", "Roman Urdu to English", "Translate this Roman Urdu message into clear, natural English:\n\n[paste message]"],
  ["Writing", "Friendly reply", "Write a warm, short reply to this message. Keep my tone friendly and respectful:\n\n[paste message]"],
  ["Writing", "CV summary", "Write a 3-line CV summary for a beginner [your field] with skills in [skills]. Do not invent jobs or degrees."],
  ["Freelance", "Fiverr gig description", "Write a clear Fiverr gig description for [service]. Include what the buyer gets, what I need from them, delivery time and 4 short FAQs. Only promise what a beginner can really deliver."],
  ["Freelance", "Reply to a buyer", "A buyer asked: \"[paste message]\". Write a short, friendly, honest reply that asks for any missing details."],
  ["Freelance", "Price my package", "Suggest Basic, Standard and Premium packages for [service] for a new seller, with fair low starting prices, what each includes and delivery time."],
  ["Freelance", "Portfolio project text", "Write a short portfolio description of my project [project name]. Say the problem, what I built, the tools I used and the result. Keep it honest and under 100 words."],
  ["Freelance", "Revision request reply", "A client asked for changes: \"[paste message]\". Write a polite reply that confirms what I will change and when I will deliver."],
  ["Code", "Explain this code", "Explain this code line by line in simple words, then say what it does overall:\n\n[paste code]"],
  ["Code", "Find the bug", "Find the bug in this code. Show the fixed code and explain the cause in 2 sentences:\n\n[paste code]"],
  ["Code", "Make a landing page", "Write a responsive one-page website in HTML, CSS and a little JavaScript for [business]. Include a hero, 3 services, a contact form and a footer."],
  ["Code", "Make it mobile friendly", "Rewrite this CSS so the page works well on phone screens, using flexbox or grid. Explain what you changed:\n\n[paste CSS]"],
  ["Code", "Write a function", "Write a JavaScript function that [what it should do]. Add 3 example calls and their results."],
  ["Content", "30 post ideas", "Give me 30 post ideas for [niche]. Mix tips, stories and questions. Write each one in a single line."],
  ["Content", "Reel script", "Write a 30-second reel script about [topic]. Give a hook in the first 3 seconds, 4 short scenes with on-screen text, and a call to action."],
  ["Content", "Caption and hashtags", "Write 3 caption options and 10 relevant hashtags for a post about [topic]. Tone: [friendly, funny or professional]."],
  ["Content", "Baking video idea", "Plan a short baking video about [recipe]. Give the title, ingredients list, step-by-step scenes and a closing line for viewers."],
  ["Content", "Weekly content calendar", "Make a 7-day content calendar for [platform] about [niche]. For each day give a topic, format and a one-line hook."],
];

const KEY = "nexa.promptlib";
export const P = { cat: "All", q: "", fav: false, adding: false };

export function ensure(s) {
  if (!Array.isArray(s.favPrompts)) s.favPrompts = [];
  s.favPrompts = s.favPrompts.filter((x) => typeof x === "string").slice(0, 200);
  if (!Array.isArray(s.myPrompts)) s.myPrompts = [];
  s.myPrompts = s.myPrompts.filter((x) => x && x.id && typeof x.text === "string")
    .map((x) => ({ id: String(x.id), title: String(x.title || "My prompt").slice(0, 60), text: String(x.text).slice(0, 4000) })).slice(0, 100);
}

const pid = (i) => "b" + i;
export function all(s) {
  ensure(s);
  return [...PROMPTS.map(([c, t, x], i) => ({ id: pid(i), cat: c, title: t, text: x, mine: false })),
    ...s.myPrompts.map((m) => ({ id: m.id, cat: "Mine", title: m.title, text: m.text, mine: true }))];
}
export const find = (s, id) => all(s).find((p) => p.id === id);

export function filtered(s) {
  const k = P.q.trim().toLowerCase();
  return all(s).filter((p) => (P.cat === "All" || p.cat === P.cat) && (!P.fav || s.favPrompts.includes(p.id))
    && (!k || p.title.toLowerCase().includes(k) || p.text.toLowerCase().includes(k)));
}

// Highlights [blanks] so people see what to replace. Everything is escaped first.
const blanks = (t) => esc(t).replace(/\[([^\]\n]{1,60})\]/g, '<mark class="pl-blank">[$1]</mark>');

export function listHTML(s, ic) {
  const rows = filtered(s);
  if (!rows.length) return `<div class="empty"><span>${P.fav ? "No favourites yet. Tap the star on any prompt." : P.cat === "Mine" ? "You have not added a prompt yet. Use Add my prompt." : "No prompt matches your search."}</span></div>`;
  return `<div class="pl-grid">${rows.map((p) => {
    const on = s.favPrompts.includes(p.id);
    return `<article class="card pl-card"><div class="pl-top"><span class="pl-cat">${esc(p.cat)}</span><button class="ib pl-star${on ? " on" : ""}" data-a="pfav" data-id="${esc(p.id)}" aria-label="${on ? "Remove from favourites" : "Add to favourites"}" aria-pressed="${on}">${on ? "★" : "☆"}</button></div>
      <h3>${esc(p.title)}</h3><p class="pl-text" dir="auto">${blanks(p.text)}</p>
      <div class="bar"><button class="btn s" data-a="puse" data-id="${esc(p.id)}">${ic("chat")}Use in chat</button><button class="btn s" data-a="pcopy" data-id="${esc(p.id)}">${ic("copy")}Copy</button>${p.mine ? `<button class="btn s" data-a="pdel" data-id="${esc(p.id)}">${ic("trash")}Delete</button>` : ""}</div></article>`;
  }).join("")}</div>`;
}

export function view(s, ic, head) {
  ensure(s);
  return `<div class="studio wide">${head("prompts")}
  <div class="searchbox">${ic("search")}<input type="text" id="plq" placeholder="Search prompts" value="${esc(P.q)}" aria-label="Search prompts"></div>
  <div class="chips pl-cats" role="tablist">${CATS.map((c) => `<button class="chip${P.cat === c && !P.fav ? " on" : ""}" data-a="pcat" data-c="${c}">${c}</button>`).join("")}<button class="chip${P.fav ? " on" : ""}" data-a="pcat" data-c="fav">★ Favourites (${s.favPrompts.length})</button></div>
  <div class="bar"><button class="btn s" data-a="padd">${ic("plus")}Add my prompt</button></div>
  ${P.adding ? `<div class="card pl-form"><input type="text" id="pltitle" maxlength="60" placeholder="Title, for example Weekly report" aria-label="Prompt title"><textarea id="pltext" rows="4" maxlength="4000" dir="auto" placeholder="Your prompt. Put [blanks] in square brackets." aria-label="Prompt text"></textarea><div class="bar"><button class="btn s" data-a="psave">${ic("mark")}Save prompt</button><button class="btn s" data-a="pcancel">Cancel</button></div></div>` : ""}
  <div id="plres">${listHTML(s, ic)}</div>
  <p class="note">Free and works offline. Replace the [blanks], then send the prompt in chat. Your favourites and prompts stay on this device.</p></div>`;
}
