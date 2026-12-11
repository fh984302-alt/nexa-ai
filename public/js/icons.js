// Icons, logo and illustrations (all inline SVG, no image files).
const P = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17v4M17 19h4"/>',
  hist: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  set: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
  redo: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.6"/><path d="m21 15-5-5L5 21"/>',
  video: '<rect x="2" y="5" width="14" height="14" rx="2"/><path d="m22 8-6 4 6 4z"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V22h16"/>',
  dl: '<path d="M12 3v12m-5-5 5 5 5-5"/><path d="M5 21h14"/>',
  up: '<path d="M12 15V3m-5 5 5-5 5 5"/><path d="M5 21h14"/>',
  play: '<path d="m6 4 14 8-14 8z"/>',
  pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  cloud: '<path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  mark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  wand: '<path d="m15 4 1.5 3L20 8.5 16.5 10 15 13l-1.5-3L10 8.5 13.5 7z"/><path d="m4 20 9-9"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
  vault: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  wifioff: '<path d="M1 1l22 22"/><path d="M16.7 11.1A11 11 0 0 1 21.5 14"/><path d="M5 12.6a11 11 0 0 1 5.2-2.6"/><path d="M8.5 16.4a6 6 0 0 1 7 0"/><path d="M12 20h.01"/>',
};
export const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;

export const logo = (id) =>
  `<svg class="logo-svg" viewBox="0 0 64 64" role="img" aria-label="ZA monogram, Nexa AI logo"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#102A43"/><stop offset="1" stop-color="#268FE5"/></linearGradient></defs><rect width="64" height="64" rx="18" fill="url(#${id})"/><g fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 21h16l-16 22h16"/><path d="M34.5 43l8-22 8 22M37.6 35h10.8"/></g></svg>`;

export const HERO_ILL =
  '<svg class="ill" viewBox="0 0 240 200" aria-hidden="true"><circle cx="120" cy="100" r="82" fill="none" stroke="#fff" stroke-opacity=".28" stroke-dasharray="3 7"/><circle cx="120" cy="100" r="54" fill="none" stroke="#fff" stroke-opacity=".4"/><circle cx="120" cy="100" r="32" fill="#fff" fill-opacity=".16"/><path d="M120 78l5.2 12.8L138 96l-12.8 5.2L120 114l-5.2-12.8L102 96l12.8-5.2z" fill="#fff"/><g class="orb"><circle cx="202" cy="100" r="8" fill="#55B8F5"/><circle cx="38" cy="100" r="5" fill="#fff" fill-opacity=".8"/></g><g class="orb2"><circle cx="120" cy="46" r="6" fill="#D9EEFF"/><circle cx="120" cy="154" r="4" fill="#fff" fill-opacity=".7"/></g><rect x="26" y="22" width="26" height="16" rx="6" fill="#fff" fill-opacity=".22"/><rect x="190" y="152" width="30" height="16" rx="6" fill="#fff" fill-opacity=".22"/></svg>';

export const CHAT_ILL =
  '<svg class="ill" viewBox="0 0 160 120" aria-hidden="true"><rect x="12" y="14" width="86" height="50" rx="14" fill="var(--panel2)" stroke="var(--line)" stroke-width="1.5"/><path d="M30 64l-2 14 14-14z" fill="var(--panel2)" stroke="var(--line)" stroke-width="1.5" stroke-linejoin="round"/><rect x="26" y="28" width="46" height="6" rx="3" fill="var(--p)" fill-opacity=".5"/><rect x="26" y="42" width="58" height="6" rx="3" fill="var(--c)" fill-opacity=".5"/><rect x="62" y="64" width="86" height="42" rx="14" fill="var(--p)"/><path d="M130 106l2 10-12-10z" fill="var(--p)"/><rect x="76" y="76" width="56" height="6" rx="3" fill="#fff" fill-opacity=".85"/><rect x="76" y="89" width="34" height="6" rx="3" fill="#fff" fill-opacity=".6"/><path d="M134 12l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="var(--c)"/></svg>';

export const EMPTY_ILL =
  '<svg class="ill" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="22" fill="var(--panel2)" stroke="var(--line)" stroke-width="1.5"/><path d="M32 18l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="var(--p)"/><circle cx="50" cy="14" r="3" fill="var(--c)"/></svg>';

export const IMG_ILL =
  '<svg class="ill" viewBox="0 0 160 110" aria-hidden="true"><rect x="10" y="10" width="140" height="90" rx="14" fill="var(--panel2)" stroke="var(--line)" stroke-width="1.5"/><path d="M10 84l38-34 30 26 22-18 50 42v-4a14 14 0 0 1-14 14H24a14 14 0 0 1-14-14z" fill="var(--p)" fill-opacity=".35"/><circle cx="52" cy="38" r="9" fill="var(--c)" fill-opacity=".8"/><path d="M126 22l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="var(--p)"/></svg>';
