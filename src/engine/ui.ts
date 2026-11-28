/**
 * The HUD and drawers around the 3D view. Static chrome is a fixed template; every piece
 * of user content is set with textContent or attributes, never as HTML.
 */
import type { CityConfig, Entry, Local, MediaItem } from './types';

/** Only https:// links, plus a mailto: to the owner's own address. */
export function safeUrl(u: string | undefined, ownerEmail?: string): string | null {
  if (!u) return null;
  try {
    const url = new URL(u);
    if (url.protocol === 'https:') return url.href;
    if (url.protocol === 'mailto:' && ownerEmail && url.pathname.toLowerCase() === ownerEmail.toLowerCase()) return `mailto:${ownerEmail}`;
  } catch { /* not a URL */ }
  return null;
}

/** Media may live on our own origin (a root-relative path) or on https. */
export function safeMedia(u: string | undefined): string | null {
  if (!u) return null;
  if (/^\/(?!\/)/.test(u)) return u;
  return safeUrl(u);
}

type Attrs = Record<string, string | boolean | undefined>;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: (Node | string | null | undefined | false)[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids) if (k !== null && k !== undefined && k !== false) el.append(k);
  return el;
}

const svgNS = 'http://www.w3.org/2000/svg';
/** Icons are static markup we own; parsed once from trusted strings. */
function icon(paths: string, cls?: string) {
  const s = document.createElementNS(svgNS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); if (cls) s.setAttribute('class', cls);
  s.innerHTML = paths; return s;
}
export const ICON: Record<string, string> = {
  about: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  career: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  projects: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  education: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  skills: '<path d="M14 4l6 6-3 3-6-6z"/><path d="M12 8l-8 8 3 3 8-8"/>',
  certs: '<circle cx="12" cy="14" r="5"/><path d="M8 3l4 6 4-6"/>',
  theatre: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9l5 3-5 3z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  people: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M15 15c3 0 6 1.5 6 4"/>',
};

/** A safe #rrggbb colour or a fallback, for use in style properties. */
export const hex = (c: string | undefined, fb = '#ff3ea5') => (c && /^#[0-9a-f]{3,8}$/i.test(c) ? c : fb);

export interface Dom {
  root: HTMLElement; stage: HTMLElement; mini: HTMLCanvasElement; zone: HTMLElement; act: HTMLButtonElement;
  joy: HTMLElement; knob: HTMLElement; phone: HTMLElement; phoneBtn: HTMLButtonElement; phTime: HTMLElement;
  phHome: HTMLElement; phContacts: HTMLElement; phBack: HTMLButtonElement; apps: HTMLElement; contacts: HTMLElement;
  panel: HTMLElement; pKicker: HTMLElement; pTitle: HTMLElement; pClose: HTMLButtonElement; pBody: HTMLElement; pIntro: HTMLElement; pItems: HTMLElement;
  talk: HTMLElement; tFace: HTMLElement; tName: HTMLElement; tRole: HTMLElement; tText: HTMLElement; tLink: HTMLAnchorElement; tNext: HTMLButtonElement;
  intro: HTMLElement; go: HTMLButtonElement; aboutBtn: HTMLButtonElement;
  viewer: HTMLElement; vClose: HTMLButtonElement; vPrev: HTMLButtonElement; vNext: HTMLButtonElement; vMedia: HTMLElement; vCap: HTMLElement;
  cinemaUI: HTMLElement; cCount: HTMLElement; cCap: HTMLElement; cPrev: HTMLButtonElement; cPlay: HTMLButtonElement; cNext: HTMLButtonElement; cSound: HTMLButtonElement; cExit: HTMLButtonElement;
  fade: HTMLElement;
}

export function buildDom(root: HTMLElement, config: CityConfig): Dom {
  root.classList.add('av-root');
  const btn = (cls: string, attrs: Attrs = {}, ...kids: (Node | string)[]) => h('button', { class: cls, type: 'button', ...attrs }, ...kids);

  const stage = h('div', { class: 'av-stage' });
  const tl = h('div', { class: 'av-tl' }, h('div', { class: 'av-brand av-hud' }, config.cityName, h('small', { text: config.intro.tagline })));
  const phoneBtn = btn('av-phone-btn av-hud av-hud-btn', { 'aria-expanded': 'false' },
    icon('<rect x="6" y="2" width="12" height="20" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 18h2" stroke="currentColor" stroke-width="2"/>'), 'Phone');
  const mini = h('canvas', { class: 'av-mini', width: '300', height: '300', 'aria-label': 'Minimap' });
  const zone = h('div', { class: 'av-zone', 'aria-live': 'polite' }, h('b'), h('span'));
  const act = btn('av-act av-hud', { hidden: true });
  const hint = h('div', { class: 'av-hint av-hud', text: 'W/S walk · A/D turn · Shift run · drag to look around · scroll to zoom · E enter or talk · P phone' });
  const knob = h('div', { class: 'av-knob' });
  const joy = h('div', { class: 'av-joy', 'aria-hidden': 'true' }, knob);

  const phTime = h('span', { text: '19:24' });
  const apps = h('div', { class: 'av-apps' });
  const phHome = h('div', {}, apps);
  const phBack = btn('av-ph-back', {}, '‹ Home');
  const contacts = h('div');
  const phContacts = h('div', { class: 'av-ph-contacts', hidden: true }, phBack, contacts);
  const phone = h('div', { class: 'av-phone', hidden: true }, h('div', { class: 'av-ph-screen' },
    h('div', { class: 'av-ph-bar' }, phTime, h('span', { text: `${config.cityName} 5G` })),
    h('div', { class: 'av-ph-title', text: config.cityName }), phHome, phContacts));

  const pKicker = h('div', { class: 'av-p-kicker' }), pTitle = h('h2', { class: 'av-p-title' });
  const pClose = btn('av-p-close', { 'aria-label': 'Close' }, '×');
  const pIntro = h('p', { class: 'av-p-intro' }), pItems = h('ul', { class: 'av-p-items' });
  const pBody = h('div', { class: 'av-p-body' }, pIntro, pItems);
  const panel = h('aside', { class: 'av-panel', 'aria-hidden': 'true' }, h('header', {}, pKicker, pTitle, pClose), pBody);

  const tFace = h('i', { class: 'av-t-face' }), tName = h('b', { class: 'av-t-name' }), tRole = h('span', { class: 'av-t-role' });
  const tText = h('p', { class: 'av-t-text', 'aria-live': 'polite' });
  const tLink = h('a', { class: 'av-t-link', target: '_blank', rel: 'noopener noreferrer', hidden: true, text: 'View profile' });
  const tNext = btn('av-t-next', {}, 'Next');
  const talk = h('div', { class: 'av-talk', role: 'dialog', hidden: true },
    h('div', { class: 'av-t-head' }, tFace, h('div', {}, tName, tRole)), tText, h('div', { class: 'av-t-foot' }, tLink, tNext));

  const go = btn('av-go', { disabled: true }, 'Loading the city…');
  const aboutBtn = btn('av-about-btn', {}, 'Skip the game and read my résumé');
  const list = h('ul');
  for (const s of config.sections) { const li = h('li', {}, h('b', { text: s.name }), s.tagline); li.style.setProperty('--c', hex(s.color)); list.append(li); }
  for (const [name, sub, c] of [['Locals', 'Recommendations', '#ff3ea5'], ['Mailbox', 'Leave your email', '#3ef2ff']]) {
    const li = h('li', {}, h('b', { text: name }), sub); li.style.setProperty('--c', c); list.append(li);
  }
  const intro = h('div', { class: 'av-intro' }, h('div', { class: 'card' },
    h('div', { class: 'av-logo', text: config.cityName }),
    h('p', { class: 'who', text: `${config.owner.name} · ${config.owner.title}` }),
    h('p', { text: config.intro.welcome }), list, go, aboutBtn));

  const vClose = btn('av-v-close', { 'aria-label': 'Close' }, '×'), vPrev = btn('', { 'aria-label': 'Previous' }, '‹'), vNext = btn('', { 'aria-label': 'Next' }, '›');
  const vMedia = h('div', { class: 'av-v-media' }), vCap = h('figcaption', { class: 'av-v-cap' });
  const viewer = h('div', { class: 'av-viewer', role: 'dialog', 'aria-label': 'Photo viewer', hidden: true }, vClose, vPrev, h('figure', {}, vMedia, vCap), vNext);

  const cCount = h('span'), cCap = h('p', { class: 'av-c-cap' });
  const cPrev = btn('av-c-prev', { 'aria-label': 'Previous' }, '‹'), cPlay = btn('', {}, 'Pause'), cNext = btn('av-c-next', { 'aria-label': 'Next' }, '›');
  const cSound = btn('', { hidden: true }, 'Sound on'), cExit = btn('av-c-exit', {}, 'Leave theatre');
  const cinemaUI = h('div', { hidden: true },
    h('div', { class: 'av-c-top av-hud' }, h('b', { text: `${config.cityName} Theatre` }), cCount),
    h('div', { class: 'av-c-bottom' }, cCap, h('div', { class: 'av-c-bar av-hud' }, cPrev, cPlay, cNext, cSound, cExit)));
  const fade = h('div', { class: 'av-fade' });

  root.append(stage, tl, phoneBtn, mini, zone, act, hint, joy, phone, panel, talk, intro, viewer, cinemaUI, fade);
  return {
    root, stage, mini, zone, act, joy, knob, phone, phoneBtn, phTime, phHome, phContacts, phBack, apps, contacts,
    panel, pKicker, pTitle, pClose, pBody, pIntro, pItems, talk, tFace, tName, tRole, tText, tLink, tNext,
    intro, go, aboutBtn, viewer, vClose, vPrev, vNext, vMedia, vCap, cinemaUI, cCount, cCap, cPrev, cPlay, cNext, cSound, cExit, fade,
  };
}

export function appButton(id: string, label: string, color: string) {
  return h('button', { class: 'av-app', type: 'button', 'data-app': id }, (() => { const i = h('i'); i.style.background = hex(color); i.append(icon(ICON[id] || ICON.about)); return i; })(), label);
}

export function contactButton(i: number, local: Local) {
  const face = h('i'); face.style.background = hex(local.look.shirt);
  return h('button', { class: 'av-contact', type: 'button', 'data-npc': String(i) }, face, h('div', {}, h('b', { text: local.name }), h('span', { text: local.role || '' })));
}

/** One drawer card. */
export function entryNode(e: Entry, ownerEmail?: string): HTMLLIElement {
  const li = h('li');
  if (e.title) li.append(h('h3', { text: e.title }));
  if (e.meta) li.append(h('div', { class: 'meta', text: e.meta }));
  if (e.stats?.length) li.append(h('div', { class: 'av-stats' }, ...e.stats.map(s => h('div', {}, h('b', { text: s.value }), h('span', { text: s.label })))));
  if (e.text) li.append(h('p', { text: e.text }));
  if (e.bullets?.length) li.append(h('ul', { class: 'av-bul' }, ...e.bullets.map(b => h('li', { text: b }))));
  if (e.tags?.length) li.append(h('div', { class: 'av-tags' }, ...e.tags.map(t => h('span', { text: t }))));
  const links = (e.links || []).map(l => ({ l, href: safeUrl(l.url, ownerEmail) })).filter(x => x.href);
  if (links.length) li.append(h('div', { class: 'av-links' }, ...links.map(({ l, href }) => h('a', { href: href!, target: '_blank', rel: 'noopener noreferrer', text: l.label }))));
  return li;
}

export function galleryNode(media: MediaItem[]): HTMLLIElement {
  const items = media.filter(m => safeMedia(m.src));
  if (!items.length) {
    return h('li', {}, h('div', { class: 'av-gallery' }, ...Array.from({ length: 6 }, () => h('div', { class: 'av-tile empty', text: 'Coming soon' }))),
      h('p', { class: 'av-gal-note', text: 'The first photos and videos are on their way.' }));
  }
  return h('li', {}, h('div', { class: 'av-gallery' }, ...items.map((m, i) => {
    const src = safeMedia(m.src)!, poster = safeMedia(m.poster);
    const b = h('button', { class: 'av-tile', type: 'button', 'data-m': String(i), 'aria-label': m.caption || (m.type === 'video' ? 'Video' : 'Photo') });
    if (m.type === 'video') {
      b.append(poster ? h('img', { src: poster, alt: '', loading: 'lazy' }) : h('video', { src, preload: 'metadata', muted: true, playsinline: true }), h('span', { class: 'play', text: '▶ Video' }));
    } else b.append(h('img', { src, alt: m.caption || '', loading: 'lazy' }));
    return b;
  })));
}

export function contactNode(email: string | undefined) {
  const field = (label: string, input: HTMLElement) => h('label', {}, label, input);
  const name = h('input', { autocomplete: 'name' }), mail = h('input', { type: 'email', autocomplete: 'email', inputmode: 'email' });
  const msg = h('textarea', { rows: '4', placeholder: 'What would you like to talk about?' });
  const err = h('p', { class: 'av-cf-err', role: 'alert', hidden: true });
  const form = h('form', { class: 'av-cform', novalidate: true }, field('Your name', name), field('Your email', mail), field('Message (optional)', msg), err, h('button', { type: 'submit', text: 'Prepare my note' }));
  const open = h('a', { href: '#', target: '_blank', rel: 'noopener noreferrer', text: 'Open my email app' });
  const copy = h('button', { class: 'alt', type: 'button', text: 'Copy note' });
  const preview = h('pre', { class: 'av-cf-preview' });
  const done = h('div', { hidden: true }, h('h3', { text: 'Your note is ready' }),
    h('p', { text: 'Open it in your email app and press send. It goes straight to my inbox with your email address in it.' }),
    h('div', { class: 'av-links' }, open, copy), preview,
    h('p', { class: 'meta', style: 'margin-top:10px', text: email ? `Email app didn't open? Send it to ${email}.` : '' }));
  return { li: h('li', {}, form, done), form, name, mail, msg, err, done, open, copy, preview };
}
