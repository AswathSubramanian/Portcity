/**
 * Builds the static town in a fixed order (the order matters: it drives the seeded rand()).
 * Returns the placed sections, markers and recommender NPCs; the runtime adds the rest.
 */
import * as THREE from 'three';
import { B, Cy, dyn, gable, NEON, PASTEL, type Ctx } from './core';
import { makeBuilding, type Marker, type PlacedSection } from './buildings';
import { bubbleSprite, makePerson, type Person } from './people';
import {
  BUILDING_SLOTS, LOCAL_SLOTS, MAIL_DOOR, MAILBOX_POS, PLOTS, PROM, ROADS, SECTION_ORDER, WALKS, onWalk, roadHit,
} from './layout';
import type { CityConfig, Local } from './types';

export interface Npc extends Person {
  d: Local & { x: number; z: number };
  base: number; wave: number; seed: number;
  bub: THREE.Sprite;
}

export interface MarkerRef extends Marker { target: PlacedSection | MailTarget }
export interface MailTarget { id: 'mail'; name: string; kicker: string; color: string; door: { x: number; z: number }; contact: true }

export interface World {
  sections: PlacedSection[];
  mail: MailTarget;
  markers: MarkerRef[];
  npcs: Npc[];
}

export function buildWorld(ctx: Ctx, config: CityConfig): World {
  const { scene, put, M, N, sign, neonBox, winGeo, winMat, rand, pick, cols, anim, glowS, glowL, low } = ctx;

  /* ---------- Ground, roads, sidewalks ---------- */
  put(new THREE.PlaneGeometry(900, 900), '#4f8a3c', 0, 0, 0, scene, false).rotation.x = -Math.PI / 2;
  const ASPH = M('#3a3b46', { roughness: .62 });
  ROADS.forEach(([x0, x1, z0, z1]) => put(B(x1 - x0, .06, z1 - z0), ASPH, (x0 + x1) / 2, .03, (z0 + z1) / 2, scene, false));
  put(Cy(10.5, 10.5, .07, 40), ASPH, 0, .035, 0, scene, false);
  const CONC = M('#d9d1c6');
  WALKS.forEach(([x0, x1, z0, z1]) => put(B(x1 - x0, .16, z1 - z0), CONC, (x0 + x1) / 2, .08, (z0 + z1) / 2, scene, false));
  put(B(PROM[1] - PROM[0], .16, PROM[3] - PROM[2]), '#f2b4a2', (PROM[0] + PROM[1]) / 2, .08, 0, scene, false);
  for (let z = -34; z < 35; z += 2) put(B(3.8, .17, .08), '#e59a88', -46, .085, z, scene, false);
  /* markings */
  const YEL = M('#f2c230'), WHT = M('#f4efe6');
  for (const z of [-30, 30]) for (const o of [-.2, .2]) put(B(72, .07, .14), YEL, 0, .04, z + o, scene, false);
  for (const x of [-40, 40]) for (const o of [-.2, .2]) put(B(.14, .07, 52), YEL, x + o, .04, 0, scene, false);
  for (let x = -34; x <= 34; x += 5) if (Math.abs(x) > 14) put(B(2.4, .07, .16), WHT, x, .04, 0, scene, false);
  for (let z = -24; z <= 24; z += 5) if (Math.abs(z) > 14) put(B(.16, .07, 2.4), WHT, 0, .04, z, scene, false);
  const zebra = (cx: number, cz: number, alongX: boolean) => {
    for (let k = -3.2; k <= 3.3; k += .95) put(alongX ? B(2.6, .07, .5) : B(.5, .07, 2.6), WHT, cx + (alongX ? 0 : k), .045, cz + (alongX ? k : 0), scene, false);
  };
  zebra(-13, 0, true); zebra(13, 0, true); zebra(0, -13, false); zebra(0, 13, false);
  zebra(-40, 12, false); zebra(40, -12, false); zebra(0, -30, true); zebra(0, 30, true);
  /* roundabout island and fountain */
  put(Cy(5.9, 5.9, .3, 28), '#e6ded2', 0, .15, 0, scene, false);
  put(Cy(5.5, 5.5, .34, 28), '#5f9a46', 0, .17, 0, scene, false);
  {
    put(Cy(2.6, 2.8, .7, 14), '#efe6da', 0, .55, 0);
    const water = dyn(put(Cy(2.3, 2.3, .1, 14), M('#45b9e0', { roughness: .2 }), 0, .88, 0, scene, false));
    put(Cy(.35, .5, 2, 8), '#efe6da', 0, 1.5, 0);
    put(Cy(1.1, .6, .35, 10), '#efe6da', 0, 2.5, 0);
    const spray = dyn(put(new THREE.ConeGeometry(.42, 1.2, 8), M('#cdf2ff', { transparent: true, opacity: .75 }), 0, 3.2, 0, scene, false));
    anim.push(t => { spray.scale.y = 1 + Math.sin(t * 6) * .12; water.position.y = .88 + Math.sin(t * 2) * .02; });
    cols.push({ x: 0, z: 0, r: 2.9 });
  }

  /* ---------- Beach and ocean ---------- */
  put(B(13, .1, 220), '#f3d9a8', -54.5, .03, 0, scene, false);
  const ocean = dyn(put(new THREE.PlaneGeometry(320, 520, 32, 52), M('#2f8fb8', { roughness: .18, metalness: .15 }), -218, .18, 0, scene, false));
  ocean.rotation.x = -Math.PI / 2; ocean.receiveShadow = false;
  {
    const op = ocean.geometry.attributes.position as THREE.BufferAttribute;
    const bx = Float32Array.from({ length: op.count }, (_, i) => op.getX(i)), by = Float32Array.from({ length: op.count }, (_, i) => op.getY(i));
    anim.push(t => { for (let i = 0; i < op.count; i++) op.setZ(i, Math.sin(bx[i] * .16 + t * 1.3) * .22 + Math.cos(by[i] * .21 + t) * .16); op.needsUpdate = true; });
  }
  for (let i = 0; i < 9; i++) {   // umbrellas and towels
    const x = -53 - rand() * 4, z = -30 + i * 7.5 + rand() * 2, c = pick(['#ff3ea5', '#3ec6ff', '#ffd23f', '#ff8a3d', '#ffffff']);
    put(Cy(.06, .06, 2.4, 5), '#f4efe6', x, 1.2, z); const u = put(new THREE.ConeGeometry(1.5, .7, 8), c, x, 2.45, z); u.rotation.y = rand();
    put(B(1, .05, 2), pick(['#ffffff', '#3ef2ff', '#ff9ec4', '#ffd23f']), x + 1.2, .1, z + .4, scene, false);
    cols.push({ x, z, r: .3 });
  }
  for (const z of [-14, 20]) {     // lifeguard towers
    const g = new THREE.Group(); g.position.set(-56, 0, z); g.rotation.y = -Math.PI / 2; scene.add(g);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(B(.2, 2.6, .2), '#f4efe6', a * 1.1, 1.3, b * 1.1, g);
    put(B(2.8, .2, 2.8), '#f4efe6', 0, 2.7, 0, g); put(B(2.5, 1.8, 2.3), '#ff9ec4', 0, 3.7, -.1, g);
    put(B(2.1, .9, .1), '#2b3a5a', 0, 3.9, 1.06, g); put(gable(3, 1, 2.9), '#3ec6c6', 0, 4.6, -.1, g);
    const ramp = put(B(1, .12, 3.4), '#f4efe6', 0, 1.3, 2.9, g); ramp.rotation.x = .75;
    cols.push({ x: -56, z, r: 1.8 });
  }

  /* ---------- Portfolio buildings ---------- */
  const markers: MarkerRef[] = [];
  const sections: PlacedSection[] = SECTION_ORDER.map(id => {
    const c = config.sections.find(s => s.id === id)!;
    return { ...BUILDING_SLOTS[id], id, name: c.name, kicker: c.kicker, color: c.color, door: { x: 0, z: 0 }, w: 0, d: 0, h: 0 };
  });
  sections.forEach(s => markers.push({ ...makeBuilding(ctx, s, { marquee: config.theatre.marquee }), target: s }));
  put(B(16, .17, 6), CONC, 0, .085, -39, scene, false);

  /* ---------- Plots ---------- */
  PLOTS.forEach(pl => {
    put(B(12, .07, 12), '#c9a776', pl.x, .035, pl.z, scene, false);
    const H = 6;
    ([[1, 0], [-1, 0], [0, 1], [0, -1]] as [number, number][]).forEach(([sx, sz]) => {
      const open = sx === pl.fx && sz === pl.fz, alongZ = sx !== 0;
      (open ? [[-H, -2.2], [2.2, H]] : [[-H, H]]).forEach(([a, b]) => {
        const len = b - a, mid = (a + b) / 2, cx = alongZ ? pl.x + sx * H : pl.x + mid, cz = alongZ ? pl.z + mid : pl.z + sz * H;
        for (const y of [.45, .95]) put(alongZ ? B(.14, .14, len) : B(len, .14, .14), '#f4efe6', cx, y, cz);
        cols.push(alongZ ? { x0: cx - .2, x1: cx + .2, z0: pl.z + a, z1: pl.z + b } : { x0: pl.x + a, x1: pl.x + b, z0: cz - .2, z1: cz + .2 });
      });
    });
    const sx = pl.x + pl.fx * 4.2 + (pl.fz ? 3.4 : 0), sz = pl.z + pl.fz * 4.2 + (pl.fx ? 3.4 : 0), ry = Math.atan2(pl.fx, pl.fz);
    for (const o of [-1, 1]) put(B(.18, 3, .18), '#4a4560', sx + Math.cos(ry) * o * 1.4, 1.5, sz - Math.sin(ry) * o * 1.4);
    sign(pl.name === 'Home' ? 'Home soon' : 'Coming soon', '#ff3ea5', 3.6, 1.4, scene, sx + pl.fx * .1, 2.7, sz + pl.fz * .1, ry, true);
    cols.push({ x: sx, z: sz, r: 1.5 });
  });

  /* ---------- Filler buildings ---------- */
  function filler(x: number, z: number, w: number, d: number, h: number, col: string, nocol?: boolean) {
    put(winGeo(w, h, d), winMat(col), x, h / 2, z);
    put(B(w + .4, .5, d + .4), '#f6f1ea', x, h + .25, z);
    put(B(w + .3, 1.1, d + .3), '#ece4d8', x, .55, z);
    if (rand() < .55) { const c = pick(NEON); neonBox(scene, w + .5, 0, d + .5, c, x, h + .6, z); glowL.push([x - w / 2, h + .8, z + d / 2, c], [x + w / 2, h + .8, z - d / 2, c]); }
    if (!nocol) cols.push({ x0: x - w / 2 - .2, x1: x + w / 2 + .2, z0: z - d / 2 - .2, z1: z + d / 2 + .2, h: h + 1 });
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const h = 9 + rand() * 6; filler(31 * sx, 15 * sz, 5, 14, h, pick(PASTEL)); }
  [[-36, -46], [-22, -46], [22, -46], [36, -46], [-36, 46], [-20, 46], [20, 46], [36, 46]].forEach(([x, z]) => { const h = 8 + rand() * 12; filler(x, z, 10, 12, h, pick(PASTEL)); });
  [[54, -36], [54, -20], [54, 20], [54, 36]].forEach(([x, z]) => { const h = 8 + rand() * 10; filler(x, z, 12, 10, h, pick(PASTEL)); });
  { /* city sign on a rooftop */
    put(B(10, 18, 12), winMat('#f7c3cf'), 22, 9, -60); cols.push({ x0: 17, x1: 27, z0: -66, z1: -54, h: 23 });
    for (const x of [-4, 4]) put(B(.25, 3, .25), '#4a4560', 22 + x, 19.5, -58);
    sign(config.cityName, '#ff3ea5', 14, 4.2, scene, 22, 21.5, -57.8);
    glowL.push([22, 21.5, -57.5, '#ff3ea5']);
  }
  /* skyline beyond the city */
  for (let i = 0, n = low ? 26 : 46; i < n; i++) {
    const a = -Math.PI * .62 + rand() * Math.PI * 1.24, r = 82 + rand() * 60, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const w = 8 + rand() * 9, h = 18 + rand() * 55;
    const d = w * (.7 + rand() * .5);
    filler(x, z, w, d, h, pick([...PASTEL, '#9fb8dc', '#b6a6d9']), true);
    if (rand() < .3) put(Cy(.15, .3, 6, 5), '#e9e4f0', x, h + 3.5, z);
  }

  /* ---------- Street furniture ---------- */
  function lamp(x: number, z: number) {
    put(Cy(.09, .13, 5, 6), '#2e2a3a', x, 2.5, z);
    put(B(.35, .25, .9), N('#ffe3a8'), x, 5, z, scene, false);
    glowS.push([x, 4.9, z, '#ffc76a']); cols.push({ x, z, r: .3 });
  }
  for (const s of [-1, 1]) {
    for (const x of [12, 22, 31]) { lamp(x * s, 4.4); lamp(x * s, -4.4); }
    for (const z of [14, 22]) { lamp(4.4, z * s); lamp(-4.4, z * s); }
    for (let x = -36; x <= 36; x += 18) { if (x) lamp(x, 34.4 * s); lamp(x + 9, 25.6 * s); }
    for (let z = -30; z <= 30; z += 15) { lamp(44.4, z); lamp(35.6 * s, z + 7); }
  }
  for (let z = -32; z <= 32; z += 12) lamp(-44.4, z);
  const mail: MailTarget = { id: 'mail', name: 'Mailbox', kicker: config.mailbox.kicker, color: config.mailbox.color, door: { ...MAIL_DOOR }, contact: true };
  { /* the mailbox */
    const g = new THREE.Group(); g.position.set(MAILBOX_POS.x, 0, MAILBOX_POS.z); g.rotation.y = Math.PI / 2; scene.add(g);
    for (const x of [-.35, .35]) for (const z of [-.3, .3]) put(B(.1, .5, .1), '#2a1840', x, .25, z, g);
    put(B(1, 1.1, .9), mail.color, 0, 1.05, 0, g);
    const top = put(Cy(.5, .5, .9, 12), mail.color, 0, 1.6, 0, g); top.rotation.x = Math.PI / 2;
    put(B(.6, .08, .05), '#2a1840', 0, 1.6, .47, g, false);
    put(B(.12, 3.6, .12), '#2a1840', .9, 1.8, -.2, g);
    sign(config.mailbox.kicker, '#3ef2ff', 3, .9, g, .9, 3.4, -.1, 0, true);
    cols.push({ x: MAILBOX_POS.x, z: MAILBOX_POS.z, r: .8 });
    const m = dyn(new THREE.Group()); m.position.set(mail.door.x, 0, mail.door.z); scene.add(m);
    const ring = put(new THREE.RingGeometry(.75, .95, 24), new THREE.MeshBasicMaterial({ color: mail.color, transparent: true, opacity: .85, toneMapped: false, depthWrite: false }), 0, .2, 0, m, false); ring.rotation.x = -Math.PI / 2;
    const chev = put(new THREE.ConeGeometry(.35, .6, 4), N(mail.color), 0, 2.6, 0, m, false); chev.rotation.x = Math.PI;
    markers.push({ m, chev, ring, target: mail }); glowS.push([mail.door.x, 1, mail.door.z, mail.color]);
  }
  for (let z = -30; z <= 30; z += 10) {   // promenade benches facing the sea
    const b = new THREE.Group(); b.position.set(-47.3, .16, z + 5); b.rotation.y = -Math.PI / 2; scene.add(b);
    put(B(2.2, .14, .6), '#f4efe6', 0, .55, 0, b); put(B(2.2, .5, .1), '#f4efe6', 0, .9, -.28, b);
    for (const bx of [-.9, .9]) put(B(.12, .55, .55), '#3b3550', bx, .28, 0, b);
    cols.push({ x: -47.3, z: z + 5, r: 1 });
  }

  /* ---------- Townspeople (recommenders) ---------- */
  const npcs: Npc[] = config.locals.slice(0, LOCAL_SLOTS.length).map((local, i) => {
    const { x, z } = LOCAL_SLOTS[i];
    const n = makePerson(ctx, local.look, scene) as Npc;
    n.root.position.set(x, onWalk(x, z), z); n.base = Math.atan2(-x, -z); n.root.rotation.y = n.base;
    n.d = { ...local, x, z }; n.wave = 0; n.seed = i * 1.7;
    n.bub = bubbleSprite(ctx); n.bub.position.y = 3.7; n.root.add(n.bub);
    cols.push({ x, z, r: .7 });
    return n;
  });

  /* ---------- Palms and plants ---------- */
  const doors = [...sections, mail];
  function blocked(x: number, z: number, m: number) {
    if (roadHit(x, z, m)) return true;
    for (const c of cols) {
      if (c.r !== undefined) { if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + m) ** 2) return true; }
      else if (x > c.x0 - m && x < c.x1 + m && z > c.z0 - m && z < c.z1 + m) return true;
    }
    return doors.some(s => Math.hypot(x - s.door.x, z - s.door.z) < 3.5 + m) || PLOTS.some(p => Math.abs(x - p.x) < 7 + m && Math.abs(z - p.z) < 7 + m);
  }
  const FROND = B(.7, .06, 2.4); FROND.translate(0, 0, 1.2);
  function palm(x: number, z: number, s = 1, collide = true) {
    const g = new THREE.Group(); g.position.set(x, onWalk(x, z), z); g.scale.setScalar(s); g.rotation.y = rand() * 6.28; scene.add(g);
    const lean = .05 + rand() * .09; let px = 0, py = 0;
    for (let i = 0; i < 5; i++) {
      const seg = put(Cy(.19 - i * .02, .24 - i * .02, 1.55, 6), i % 2 ? '#a07a55' : '#8e6a48', px, py + .75, 0, g);
      seg.rotation.z = -lean * i; px += Math.sin(lean * i) * 1.45; py += Math.cos(lean * i) * 1.45;
    }
    const gr = pick(['#2f7a3a', '#3a8a40', '#276c33', '#45934a']);
    for (let i = 0; i < 8; i++) {
      const f = put(FROND, gr, px, py + .1, 0, g); f.rotation.order = 'YXZ'; f.rotation.y = i / 8 * Math.PI * 2 + rand() * .3; f.rotation.x = .35 + rand() * .35;
    }
    for (let i = 0; i < 3; i++) put(new THREE.IcosahedronGeometry(.18, 0), '#6b4a2a', px + Math.cos(i * 2) * .25, py - .15, Math.sin(i * 2) * .25, g, false);
    if (collide) cols.push({ x, z, r: .45 * s });
  }
  for (const s of [-1, 1]) {
    for (const x of [11, 29]) for (const z of [7.6, -7.6]) if (!blocked(x * s, z, .6)) palm(x * s, z);
  }
  for (let z = -34; z <= 34; z += 6.5) palm(-47.7, z, 1.05 + rand() * .2);
  for (let i = 0; i < 4; i++) palm(Math.cos(i * 1.57 + .78) * 4.2, Math.sin(i * 1.57 + .78) * 4.2, .75, false);
  for (let n = 0, tries = 0; n < (low ? 26 : 40) && tries < 3000; tries++) {
    const x = -52 + rand() * 116, z = -62 + rand() * 124;
    if (x > -49 && x < -43 || Math.abs(x) < 36 && Math.abs(z) < 26 || blocked(x, z, 1.6)) continue; palm(x, z, .85 + rand() * .45); n++;
  }
  for (let n = 0, tries = 0; n < 60 && tries < 2000; tries++) {
    const x = -42 + rand() * 100, z = -56 + rand() * 112; if (blocked(x, z, .9)) continue;
    put(new THREE.IcosahedronGeometry(.55 + rand() * .45, 0), pick(['#3f8f47', '#4fa452', '#2f7a3a']), x, .35, z); n++;
  }

  return { sections, mail, markers, npcs };
}
