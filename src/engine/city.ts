/**
 * mountCity(): renders a CityConfig into a container element and runs it.
 * Returns a handle with destroy() so React can unmount it cleanly.
 */
import * as THREE from 'three';
import { drawSign } from './core';
import { freeSpot, hit, moveStep } from './collision';
import { animPerson } from './people';
import { updateCars } from './traffic';
import { drawMini } from './minimap';
import { Cinema } from './cinema';
import { buildCity, disposeScene, SUN_DIR, type City } from './scene';
import { onWalk, zoneAt } from './layout';
import { appButton, buildDom, contactButton, contactNode, entryNode, galleryNode, h, hex, safeMedia, safeUrl } from './ui';
import type { PlacedSection } from './buildings';
import type { MailTarget, Npc } from './world';
import type { CityConfig, Section } from './types';

export interface CityHandle {
  destroy(): void;
  stats(): { drawGroups: number; calls: number; triangles: number; pixelRatio: number; shadows: boolean };
}

export interface MountOptions {
  /** Called once the first frame has rendered. */
  onReady?: () => void;
  /** Editor preview: skip the intro card and only take keys while focus is inside the city. */
  preview?: boolean;
}

type PanelTarget = { id: string; name: string; kicker: string; color: string; intro: string; kind: 'about' | 'section' | 'mail'; section?: Section };
type Near = PlacedSection | MailTarget | Npc | null;
const isNpc = (n: Near): n is Npc => !!n && 'bub' in n;

export function mountCity(container: HTMLElement, config: CityConfig, opts: MountOptions = {}): CityHandle {
  ThreeSetup();
  const touch = matchMedia('(pointer:coarse)').matches;
  const LOW = touch || (navigator.hardwareConcurrency || 8) <= 4;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ownerEmail = config.owner.email;

  const dom = buildDom(container, config);
  if (touch) dom.root.classList.add('av-touch');
  const cleanups: (() => void)[] = [];
  const on = <K extends keyof WindowEventMap>(t: Window, ev: K, fn: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(ev, fn as EventListener, o); cleanups.push(() => t.removeEventListener(ev, fn as EventListener, o)); };
  const onEl = <K extends keyof HTMLElementEventMap>(t: HTMLElement, ev: K, fn: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(ev, fn as EventListener, o); cleanups.push(() => t.removeEventListener(ev, fn as EventListener, o)); };

  /* ---------- Renderer and scene ---------- */
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !LOW, powerPreference: 'high-performance' });
  } catch {
    dom.root.append(h('div', { class: 'av-err', text: "The 3D engine couldn't start on this device. You can still read everything below." }));
    return { destroy() { container.replaceChildren(); container.classList.remove('av-root'); }, stats: () => ({ drawGroups: 0, calls: 0, triangles: 0, pixelRatio: 0, shadows: false }) };
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, LOW ? 1.25 : 2));
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  dom.stage.appendChild(renderer.domElement);

  const makeCanvas = (w: number, hh: number) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; };
  const city: City = buildCity(config, { low: LOW, makeCanvas });
  const { scene, sky, sun, sections, mail, markers, npcs, cars, walkers, me, ctx } = city;
  const player = me.root;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1000);

  const cinemaUI = {
    setCount: (t: string) => { dom.cCount.textContent = t; },
    setCaption: (t: string) => { dom.cCap.textContent = t; },
    setSoundVisible: (v: boolean) => { dom.cSound.hidden = !v; },
    setSoundLabel: (m: boolean) => { dom.cSound.textContent = m ? 'Sound on' : 'Sound off'; },
    setPlayLabel: (p: boolean) => { dom.cPlay.textContent = p ? 'Pause' : 'Play'; },
  };
  const media = config.theatre.media.filter(m => safeMedia(m.src)).map(m => ({ ...m, src: safeMedia(m.src)!, poster: safeMedia(m.poster) || undefined }));
  const cin = new Cinema(media, cinemaUI, city.dot, makeCanvas, config.cityName);

  const resize = () => {
    const w = container.clientWidth || 1, hh = container.clientHeight || 1;
    renderer.setSize(w, hh); camera.aspect = w / hh; camera.updateProjectionMatrix();
    cin.resize(w / hh);
    dom.root.classList.toggle('av-narrow', w <= 600);
  };
  const ro = new ResizeObserver(resize); ro.observe(container); cleanups.push(() => ro.disconnect());
  resize();

  /* ---------- State ---------- */
  const keys: Record<string, boolean> = {};
  const state = { ui: 'intro' as 'intro' | 'play' | 'panel' | 'talk' | 'cinema', yaw: 0, look: 0, dist: 11, near: null as Near, zone: '' };
  const tl = { n: null as Npc | null, i: 0, timer: 0 as ReturnType<typeof setInterval> | 0, full: true };
  const isHit = (x: number, z: number) => hit(x, z, ctx.cols, cars);
  const clearKeys = () => { for (const k in keys) keys[k] = false; };

  /* ---------- Input ---------- */
  on(window, 'keydown', e => {
    if (!dom.viewer.hidden) { if (e.code === 'Escape') closeViewer(); if (e.code === 'ArrowLeft') openViewer(vi - 1); if (e.code === 'ArrowRight') openViewer(vi + 1); return; }
    if (isTyping(e)) return;
    if (opts.preview && !dom.root.contains(document.activeElement) && document.activeElement !== document.body) return;
    if (state.ui === 'cinema') {
      if (e.code === 'Escape') exitCinema();
      else if (e.code === 'ArrowLeft') cin.show(cin.i - 1);
      else if (e.code === 'ArrowRight') cin.show(cin.i + 1);
      else if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); cin.togglePlay(); }
      return;
    }
    if (state.ui === 'panel' && e.code === 'Escape') return closePanel();
    if (state.ui === 'talk') {
      if (e.code === 'Escape') return closeTalk();
      if (e.code === 'KeyE' || (e.code === 'Enter' || e.code === 'Space') && document.activeElement !== dom.tNext) { e.preventDefault(); advance(); }
      return;
    }
    if (e.code === 'Escape' && !dom.phone.hidden) return togglePhone(false);
    if (state.ui !== 'play') return;
    if (e.code === 'KeyP') return togglePhone();
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (state.near && (e.code === 'KeyE' || e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON')) { e.preventDefault(); openNear(); }
  });
  on(window, 'keyup', e => { keys[e.code] = false; });
  on(window, 'blur', clearKeys);
  const cv = renderer.domElement; let drag: { id: number; x: number; y: number } | null = null;
  onEl(cv, 'pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); togglePhone(false); });
  onEl(cv, 'pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (state.ui === 'cinema') { cin.look(e.clientX - drag.x, e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY; return; }
    state.look = Math.max(-Math.PI, Math.min(Math.PI, state.look - (e.clientX - drag.x) * .006)); drag.x = e.clientX;
  });
  onEl(cv, 'pointerup', () => { drag = null; }); onEl(cv, 'pointercancel', () => { drag = null; });
  onEl(cv, 'wheel', e => { e.preventDefault(); state.dist = Math.max(6, Math.min(26, state.dist + e.deltaY * .02)); }, { passive: false });
  const joy = { x: 0, y: 0, id: null as number | null };
  onEl(dom.joy, 'pointerdown', e => { joy.id = e.pointerId; dom.joy.setPointerCapture(e.pointerId); moveJoy(e); });
  onEl(dom.joy, 'pointermove', e => { if (e.pointerId === joy.id) moveJoy(e); });
  const endJoy = () => { joy.id = null; joy.x = joy.y = 0; dom.knob.style.transform = ''; };
  onEl(dom.joy, 'pointerup', endJoy); onEl(dom.joy, 'pointercancel', endJoy);
  function moveJoy(e: PointerEvent) {
    const r = dom.joy.getBoundingClientRect(); let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    const l = Math.hypot(dx, dy), max = 46; if (l > max) { dx *= max / l; dy *= max / l; }
    dom.knob.style.transform = `translate(${dx}px,${dy}px)`; joy.x = dx / max; joy.y = -dy / max;
  }

  /* ---------- Panel ---------- */
  const ABOUT: PanelTarget = { id: 'about', name: config.owner.name, kicker: config.about.kicker, color: config.about.color, intro: config.about.intro, kind: 'about' };
  const sectionTarget = (s: Section): PanelTarget => ({ id: s.id, name: s.name, kicker: s.kicker, color: s.color, intro: s.intro, kind: 'section', section: s });
  const sectionById = (id: string) => config.sections.find(s => s.id === id)!;
  let curMedia: typeof media = [];

  function openPanel(t: PanelTarget) {
    dom.panel.style.setProperty('--acc', hex(t.color));
    dom.pKicker.textContent = t.kicker; dom.pTitle.textContent = t.name; dom.pIntro.textContent = t.intro;
    const items: HTMLLIElement[] = [];
    if (t.kind === 'about') {
      config.about.entries.forEach(e => items.push(entryNode(e, ownerEmail)));
      const jumps = h('div', { class: 'av-links' }, ...config.sections.map(s => h('button', { class: 'alt', type: 'button', 'data-open': s.id, text: s.kicker })),
        h('button', { class: 'alt', type: 'button', 'data-open': 'mail', text: 'Leave your email' }));
      items.push(h('li', {}, h('h3', { text: 'Read every section' }), jumps));
    } else if (t.kind === 'mail') {
      items.push(contactForm());
    } else if (t.section?.id === 'theatre') {
      curMedia = media; items.push(galleryNode(media));
    } else t.section?.entries.forEach(e => items.push(entryNode(e, ownerEmail)));
    dom.pItems.replaceChildren(...items);
    dom.pBody.scrollTop = 0;
    dom.panel.classList.add('open'); dom.panel.setAttribute('aria-hidden', 'false'); state.ui = 'panel';
    clearKeys(); endJoy(); togglePhone(false); dom.pClose.focus();
  }
  onEl(dom.pItems, 'click', e => {
    const el = e.target as HTMLElement;
    const b = el.closest<HTMLElement>('[data-open]'); if (b) return b.dataset.open === 'mail' ? openContact() : openPanel(sectionTarget(sectionById(b.dataset.open!)));
    const t = el.closest<HTMLElement>('[data-m]'); if (t) return openViewer(+t.dataset.m!);
  });
  function closePanel() { dom.panel.classList.remove('open'); dom.panel.setAttribute('aria-hidden', 'true'); state.ui = 'play'; (document.activeElement as HTMLElement | null)?.blur(); }
  onEl(dom.pClose, 'click', closePanel);

  function contactForm() {
    const f = contactNode(ownerEmail);
    const body = () => `Hi ${config.owner.firstName},\n\n${f.msg.value.trim() || `I visited ${config.cityName} and would like to get in touch.`}\n\nName: ${f.name.value.trim()}\nEmail: ${f.mail.value.trim()}`;
    f.form.addEventListener('submit', e => {
      e.preventDefault();
      const name = f.name.value.trim(), email = f.mail.value.trim();
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { f.err.hidden = false; f.err.textContent = !name ? 'Please add your name.' : 'That email address looks incomplete.'; return; }
      f.err.hidden = true;
      if (ownerEmail) f.open.href = `mailto:${ownerEmail}?subject=${encodeURIComponent(`Hello from ${config.cityName}: ${name}`)}&body=${encodeURIComponent(body())}`;
      f.preview.textContent = body();
      f.form.hidden = true; f.done.hidden = false; f.open.focus();
    });
    f.copy.addEventListener('click', () => {
      const txt = `To: ${ownerEmail || ''}\n\n${body()}`;
      navigator.clipboard?.writeText(txt).then(() => { f.copy.textContent = 'Copied'; }, () => { f.copy.textContent = 'Copy failed: select the text below'; });
    });
    return f.li;
  }
  const openContact = () => openPanel({ id: 'mail', name: mail.name, kicker: config.mailbox.kicker, color: config.mailbox.color, intro: config.mailbox.intro, kind: 'mail' });

  /* ---------- Photo viewer ---------- */
  let vi = 0;
  function openViewer(i: number) {
    const list = curMedia; if (!list.length) return;
    vi = (i + list.length) % list.length; const m = list[vi];
    dom.vMedia.replaceChildren(m.type === 'video'
      ? h('video', { src: m.src, poster: m.poster, controls: true, autoplay: true, playsinline: true })
      : h('img', { src: m.src, alt: m.caption || '' }));
    dom.vCap.textContent = m.caption || ''; dom.viewer.hidden = false; dom.vClose.focus();
  }
  function closeViewer() { dom.vMedia.replaceChildren(); dom.viewer.hidden = true; }
  onEl(dom.vClose, 'click', closeViewer);
  onEl(dom.vPrev, 'click', () => openViewer(vi - 1)); onEl(dom.vNext, 'click', () => openViewer(vi + 1));

  /* ---------- Talking to locals ---------- */
  onEl(dom.act, 'click', () => openNear());
  function openNear() {
    const n = state.near; if (!n) return;
    if (isNpc(n)) return openTalk(n);
    if ('contact' in n) return openContact();
    if (n.id === 'theatre') return enterCinema();
    openPanel(sectionTarget(sectionById(n.id)));
  }
  function openTalk(n: Npc) {
    state.ui = 'talk'; clearKeys(); endJoy(); togglePhone(false);
    tl.n = n; tl.i = 0;
    dom.tName.textContent = n.d.name; dom.tRole.textContent = n.d.role || ''; dom.tFace.style.background = hex(n.d.look.shirt);
    const link = safeUrl(n.d.link); if (link) { dom.tLink.href = link; dom.tLink.hidden = false; } else dom.tLink.hidden = true;
    dom.talk.hidden = false; typeLine(); dom.tNext.focus();
  }
  function typeLine() {
    const lines = tl.n!.d.lines, txt = lines[tl.i] || '', el = dom.tText; if (tl.timer) clearInterval(tl.timer);
    dom.tNext.textContent = tl.i < lines.length - 1 ? 'Next' : 'Goodbye';
    if (reduced) { el.textContent = txt; tl.full = true; return; }
    let k = 0; tl.full = false; el.textContent = '';
    tl.timer = setInterval(() => { k += 2; el.textContent = txt.slice(0, k); if (k >= txt.length) { clearInterval(tl.timer); tl.full = true; } }, 22);
  }
  function advance() {
    if (!tl.n) return;
    if (!tl.full) { if (tl.timer) clearInterval(tl.timer); dom.tText.textContent = tl.n.d.lines[tl.i]; tl.full = true; return; }
    if (tl.i < tl.n.d.lines.length - 1) { tl.i++; typeLine(); } else closeTalk();
  }
  function closeTalk() { if (tl.timer) clearInterval(tl.timer); dom.talk.hidden = true; tl.n = null; state.ui = 'play'; (document.activeElement as HTMLElement | null)?.blur(); }
  onEl(dom.tNext, 'click', advance);

  /* ---------- Phone ---------- */
  dom.apps.replaceChildren(
    appButton('about', 'About', config.about.color),
    ...config.sections.map(s => appButton(s.id, s.shortName, s.color)),
    appButton('people', 'Locals', '#ff3ea5'), appButton('mail', 'Contact', '#1fb5c9'));
  dom.contacts.replaceChildren(...npcs.map((n, i) => contactButton(i, n.d)));
  function togglePhone(open = dom.phone.hidden) {
    dom.phone.hidden = !open; dom.phoneBtn.setAttribute('aria-expanded', String(open));
    if (open) { dom.phHome.hidden = false; dom.phContacts.hidden = true; dom.phTime.textContent = new Date().toTimeString().slice(0, 5); }
  }
  function startPlay() { if (state.ui === 'intro') { dom.intro.hidden = true; state.ui = 'play'; } }
  function travel(x: number, z: number, ry: number, look?: [number, number]) {
    [x, z] = freeSpot(x, z, isHit); if (look) ry = Math.atan2(look[0] - x, look[1] - z);
    player.position.set(x, onWalk(x, z), z); player.rotation.y = ry; state.look = 0; state.yaw = ry + Math.PI; snapCam(); togglePhone(false);
  }
  onEl(dom.phoneBtn, 'click', () => { if (state.ui === 'talk') closeTalk(); togglePhone(); });
  onEl(dom.apps, 'click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-app]'); if (!b) return; const id = b.dataset.app!;
    if (id === 'about') { togglePhone(false); startPlay(); return openPanel(ABOUT); }
    if (id === 'people') { dom.phHome.hidden = true; dom.phContacts.hidden = false; return; }
    if (id === 'mail') { togglePhone(false); startPlay(); return openContact(); }
    const s = sections.find(x => x.id === id)!; startPlay();
    travel(s.door.x, s.door.z, s.face > 0 ? Math.PI : 0, [s.x, s.z]);
  });
  onEl(dom.phBack, 'click', () => { dom.phHome.hidden = false; dom.phContacts.hidden = true; });
  onEl(dom.contacts, 'click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-npc]'); if (!b) return; const n = npcs[+b.dataset.npc!], bs = n.base;
    startPlay(); travel(n.d.x + Math.sin(bs) * 2.4, n.d.z + Math.cos(bs) * 2.4, 0, [n.d.x, n.d.z]);
  });
  onEl(dom.aboutBtn, 'click', () => { startPlay(); openPanel(ABOUT); });
  onEl(dom.go, 'click', () => { startPlay(); (document.activeElement as HTMLElement | null)?.blur(); });

  let zoneT: ReturnType<typeof setTimeout> | undefined;
  function showZone([a, b]: [string, string]) {
    dom.zone.querySelector('b')!.textContent = a; dom.zone.querySelector('span')!.textContent = b;
    dom.zone.classList.add('show'); clearTimeout(zoneT); zoneT = setTimeout(() => dom.zone.classList.remove('show'), 3200);
  }

  /* ---------- Theatre ---------- */
  const TH = sections.find(s => s.id === 'theatre')!;
  let fadeT: ReturnType<typeof setTimeout> | undefined;
  function fadeTo(fn: () => void) { dom.fade.classList.add('on'); fadeT = setTimeout(() => { fn(); requestAnimationFrame(() => dom.fade.classList.remove('on')); }, reduced ? 0 : 380); }
  function enterCinema() {
    if (!cin.scene) { cin.build(); resize(); }
    clearKeys(); endJoy(); togglePhone(false);
    fadeTo(() => { state.ui = 'cinema'; dom.root.classList.add('av-cinema'); dom.cinemaUI.hidden = false; cin.enter(); });
  }
  function exitCinema() {
    fadeTo(() => {
      cin.stopVideo(); dom.root.classList.remove('av-cinema'); dom.cinemaUI.hidden = true; state.ui = 'play';
      travel(TH.door.x, TH.door.z, TH.face > 0 ? 0 : Math.PI); (document.activeElement as HTMLElement | null)?.blur();
    });
  }
  onEl(dom.cPrev, 'click', () => cin.show(cin.i - 1));
  onEl(dom.cNext, 'click', () => cin.show(cin.i + 1));
  onEl(dom.cPlay, 'click', () => cin.togglePlay());
  onEl(dom.cSound, 'click', () => cin.toggleSound());
  onEl(dom.cExit, 'click', exitCinema);

  /* ---------- Camera ---------- */
  const camTarget = new THREE.Vector3();
  let camBlocked = false;
  const boxes = ctx.cols.filter((c): c is Extract<typeof c, { x0: number }> => c.r === undefined && !!c.h).map(c => ({ x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1, h: c.h! })).concat(ctx.camExtra);
  function camGoal() {
    const p = player.position, hx = p.x, hy = p.y + 3, hz = p.z;
    const gx = p.x + Math.sin(state.yaw) * state.dist, gy = p.y + state.dist * .3 + 2.6, gz = p.z + Math.cos(state.yaw) * state.dist;
    let f = 1;
    for (let i = 1; i <= 24 && f === 1; i++) {
      const u = i / 24, x = hx + (gx - hx) * u, y = hy + (gy - hy) * u, z = hz + (gz - hz) * u;
      for (const b of boxes) if (y < b.h + .6 && x > b.x0 - .7 && x < b.x1 + .7 && z > b.z0 - .7 && z < b.z1 + .7) { f = Math.max(.1, (i - 1.5) / 24); break; }
    }
    camBlocked = f < 1;
    return camTarget.set(hx + (gx - hx) * f, hy + (gy - hy) * f, hz + (gz - hz) * f);
  }
  const lookPoint = (): [number, number, number] => { const p = player.position; return [p.x - Math.sin(state.yaw) * 3, p.y + 2.4, p.z - Math.cos(state.yaw) * 3]; };
  function snapCam() { camera.position.copy(camGoal()); camera.lookAt(...lookPoint()); }
  snapCam();

  /* ---------- Walkers ---------- */
  function updateWalkers(dt: number, px: number, pz: number) {
    for (const w of walkers) {
      const [a, b] = w.seg, hx = (b[0] - a[0]) / w.len * w.dir, hz = (b[1] - a[1]) / w.len * w.dir;
      const x = a[0] + (b[0] - a[0]) * w.u, z = a[1] + (b[1] - a[1]) * w.u;
      const ahead = (px - x) * hx + (pz - z) * hz, side = Math.abs((px - x) * hz - (pz - z) * hx);
      const blockedBy = ahead > 0 && ahead < 1.8 && side < 1;
      if (w.wait > 0) w.wait -= dt;
      const moving = !blockedBy && w.wait <= 0;
      if (moving) { w.u += w.dir * 1.6 * dt / w.len; if (w.u > 1 || w.u < 0) { w.u = Math.max(0, Math.min(1, w.u)); w.dir *= -1; w.wait = 1 + ctx.rand() * 2; } }
      w.root.position.set(x, onWalk(x, z), z);
      let d = Math.atan2(hx, hz) - w.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); w.root.rotation.y += d * Math.min(1, dt * 6);
      animPerson(w, dt, moving, false);
    }
  }

  /* ---------- Per-frame update ---------- */
  const doors: (PlacedSection | MailTarget)[] = [...sections, mail];
  let shownNear: Near = null;
  function update(dt: number, t: number) {
    let fwd = 0, turn = 0;
    if (state.ui === 'play') {
      if (keys.KeyW || keys.ArrowUp) fwd += 1; if (keys.KeyS || keys.ArrowDown) fwd -= 1;
      if (keys.KeyA || keys.ArrowLeft) turn += 1; if (keys.KeyD || keys.ArrowRight) turn -= 1;
      fwd += joy.y; turn -= joy.x;
    }
    fwd = Math.max(-1, Math.min(1, fwd)); turn = Math.max(-1, Math.min(1, turn));
    const mag = Math.abs(fwd), run = !!(keys.ShiftLeft || keys.ShiftRight || touch && joy.y > .92) && fwd > 0, p = player.position;
    player.rotation.y += turn * (touch ? 2 : 2.4) * dt;
    const ry = player.rotation.y;
    if (mag > .05) moveStep(p, ry, (fwd > 0 ? (run ? 13 : 8) : 4.5) * fwd * dt, fwd, isHit);
    if (!drag) state.look *= Math.exp(-dt * (mag > .05 || Math.abs(turn) > .05 ? 4 : 1.2));
    let dy = ry + Math.PI + state.look - state.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    state.yaw += dy * Math.min(1, dt * 9);
    p.y += (onWalk(p.x, p.z) - p.y) * Math.min(1, dt * 14);
    animPerson(me, mag > .05 ? dt : dt * .6, mag > .05 || Math.abs(turn) > .05, run);
    camera.position.lerp(camGoal(), 1 - Math.exp(-dt * (camBlocked ? 14 : 6)));
    camera.lookAt(...lookPoint());
    sky.position.copy(camera.position);
    sun.position.copy(SUN_DIR).multiplyScalar(160).add(p); sun.target.position.copy(p);

    updateCars(cars, dt, p.x, p.z); updateWalkers(dt, p.x, p.z);
    markers.forEach(({ chev, ring }, i) => { chev.position.y = 3.3 + Math.sin(t * 3 + i) * .2; chev.rotation.y = t * 2; ring.scale.setScalar(1 + (t * .8 + i * .2) % 1 * .35); });

    let near: Near = null, best = 3.4;
    for (const s of doors) { const d = Math.hypot(p.x - s.door.x, p.z - s.door.z); if (d < best) { best = d; near = s; } }
    for (const n of npcs) {
      const dx = p.x - n.root.position.x, dz = p.z - n.root.position.z, d = Math.hypot(dx, dz), talking = tl.n === n;
      if (d < Math.min(best, 3.2)) { best = d; near = n; }
      const close = d < 7 || talking;
      let dd = (close ? Math.atan2(dx, dz) : n.base) - n.root.rotation.y; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      n.root.rotation.y += dd * Math.min(1, dt * 4);
      n.wave += ((d < 7 && d > 3.2 && !talking ? 1 : 0) - n.wave) * Math.min(1, dt * 5);
      n.armR.rotation.z = n.wave * (2.5 + Math.sin(t * 9) * .35);
      const br = Math.sin(t * 2 + n.seed) * .025;
      n.torso.position.y = 1.55 + br; n.head.position.y = 2.45 + br; n.armL.position.y = n.armR.position.y = 2 + br;
      n.head.rotation.y += ((close ? 0 : Math.sin(t * .5 + n.seed) * .5) - n.head.rotation.y) * Math.min(1, dt * 4);
      n.bub.position.y = 3.7 + Math.sin(t * 2.5 + n.seed) * .12; n.bub.visible = !talking;
    }
    /* The action button shows whatever is near, but only while walking. (The prototype
       kept it hidden after closing a drawer until you walked away; this brings it back.) */
    state.near = near;
    const show = state.ui === 'play' ? near : null, a = dom.act;
    if (show !== shownNear) {
      shownNear = show;
      if (show) {
        a.hidden = false; a.style.setProperty('--acc', hex(isNpc(show) ? '#ff3ea5' : show.color));
        const label = isNpc(show) ? `Talk to ${show.d.name}` : 'contact' in show ? 'Leave your email' : show.id === 'theatre' ? `Take a seat in the ${show.name}` : `Enter ${show.name}`;
        a.replaceChildren(label + ' ', h('kbd', { text: 'E' }));
      } else a.hidden = true;
    }
    if (state.ui === 'play') { const z = zoneAt(p.x, p.z, sections, config.cityName); if (z[0] !== state.zone) { state.zone = z[0]; showZone(z); } }
  }

  /* ---------- Loop, with automatic quality fallback ---------- */
  const mg = dom.mini.getContext('2d')!;
  let last = performance.now(), T = 0, raf = 0, alive = true;
  const perf = { n: 0, sum: 0, done: false };
  function tick(now: number) {
    if (!alive) return;
    const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now; T += dt;
    if (state.ui === 'cinema' && cin.scene) { cin.tick(dt, T, !!drag); renderer.render(cin.scene, cin.cam!); raf = requestAnimationFrame(tick); return; }
    update(dt, T); ctx.anim.forEach(f => f(T, dt));
    drawMini(mg, state.yaw, { x: player.position.x, z: player.position.z, ry: player.rotation.y }, { cols: ctx.cols, sections, npcs, cars });
    renderer.render(scene, camera);
    if (state.ui !== 'intro' && !perf.done) {
      perf.n++; perf.sum += raw;
      if (perf.n === 90) {
        if (perf.sum / 90 > 1 / 38) {
          if (renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); resize(); }
          else if (sun.castShadow) sun.castShadow = false; else perf.done = true;
        } else perf.done = true;
        perf.n = perf.sum = 0;
      }
    }
    raf = requestAnimationFrame(tick);
  }
  renderer.compile(scene, camera);
  if (opts.preview) { dom.intro.hidden = true; state.ui = 'play'; }
  raf = requestAnimationFrame(now => {
    last = now; tick(now);
    dom.go.disabled = false; dom.go.textContent = `Enter ${config.cityName}`;
    opts.onReady?.();
  });

  const fonts = document.fonts
    ? Promise.all([document.fonts.load('60px Pacifico'), document.fonts.load('60px "Bebas Neue"'), document.fonts.load('800 18px Barlow')])
    : Promise.resolve();
  Promise.race([fonts, new Promise(r => setTimeout(r, 3000))]).catch(() => {}).then(() => { if (alive) ctx.signs.forEach(drawSign); });

  return {
    destroy() {
      alive = false; cancelAnimationFrame(raf); clearTimeout(zoneT); clearTimeout(fadeT); if (tl.timer) clearInterval(tl.timer);
      cleanups.forEach(f => f());
      cin.dispose(); disposeScene(scene); ctx.disposables.forEach(d => d.dispose()); city.dot.dispose();
      renderer.dispose(); renderer.forceContextLoss();
      container.replaceChildren(); container.classList.remove('av-root', 'av-touch', 'av-cinema', 'av-narrow');
    },
    stats: () => ({
      drawGroups: city.drawGroups, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
      pixelRatio: renderer.getPixelRatio(), shadows: sun.castShadow,
    }),
  };
}

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable) && e.code !== 'Escape';
}

let threeReady = false;
/** r128 had no colour management; match it so hex colours render as authored. */
function ThreeSetup() {
  if (threeReady) return; threeReady = true;
  THREE.ColorManagement.enabled = false;
}

