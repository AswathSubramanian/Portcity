/** The six portfolio buildings. Each builder works in the building's local frame (door at +z). */
import * as THREE from 'three';
import { B, Cy, dyn, gable, type Ctx } from './core';
import type { BuildKind, BuildingSlot } from './layout';

export interface PlacedSection extends BuildingSlot {
  id: string;
  name: string;
  kicker: string;
  color: string;
  door: { x: number; z: number };
  w: number; d: number; h: number;
}

export interface Marker { m: THREE.Group; chev: THREE.Mesh; ring: THREE.Mesh }

type Builder = (ctx: Ctx, g: THREE.Group, s: PlacedSection, extra: { marquee: string }) => { w: number; d: number; h: number };

export const BUILD: Record<BuildKind, Builder> = {
  tower({ put, M, N, winGeo, winMat, neonBox, sign, anim, glowL }, g, s) {
    put(B(13, 6, 12), '#efe2d2', 0, 3, 0, g);
    put(B(13.4, .4, 12.4), '#ffffff', 0, 6.2, 0, g);
    put(B(9, 3.5, .2), M('#26344f', { roughness: .25 }), 0, 1.75, 6.02, g);
    put(B(2.4, 2.8, .2), '#151b2a', 0, 1.4, 6.1, g);
    put(winGeo(9, 24, 9), winMat('#8fb4e0', { roughness: .3, metalness: .35 }), 0, 18.4, -.5, g);
    for (let y = 10; y < 30; y += 4) put(B(9.5, .3, 9.5), '#f2f4f8', 0, y, -.5, g);
    put(B(7, 2, 7), '#f2f4f8', 0, 31.4, -.5, g);
    neonBox(g, 7.2, 0, 7.2, '#3ef2ff', 0, 32.5, -.5);
    put(Cy(.12, .12, 5, 6), '#a9b0bf', 0, 34.9, -.5, g);
    const tip = dyn(put(new THREE.SphereGeometry(.32, 6, 4), N('#ff4040'), 0, 37.5, -.5, g, false));
    anim.push(t => { tip.visible = (t % 1.2) < .6; });
    sign(s.name, '#3ef2ff', 8.5, 2, g, 0, 4.8, 6.12);
    glowL.push([s.x, 33, s.z, '#3ef2ff']);
    return { w: 13, d: 12, h: 37 };
  },
  workshop({ put, N, sign, anim, glowL }, g, s) {
    put(B(12, 6, 10), '#bfe6d6', 0, 3, 0, g);
    put(B(12.4, 1.8, .7), '#e9f7f1', 0, 6.9, 4.85, g); put(B(5.2, 1.3, .7), '#e9f7f1', 0, 8.4, 4.85, g);
    put(B(5.6, 3.9, .2), '#8c929e', -2.2, 1.95, 5.05, g);
    for (let y = .5; y < 3.9; y += .55) put(B(5.6, .07, .26), '#737a87', -2.2, y, 5.1, g, false);
    put(B(1.4, 2.6, .2), '#2f3a56', 3.5, 1.3, 5.05, g);
    put(B(3.2, .18, 1.5), '#ff6b9a', 3.5, 3.1, 5.75, g);
    sign(s.name, '#ff9d3e', 8, 1.6, g, 0, 6.9, 5.22);
    const gear = dyn(new THREE.Group()); gear.position.set(0, 8.4, 5.25); g.add(gear);
    const disc = put(Cy(.9, .9, .2, 12), N('#ff9d3e'), 0, 0, 0, gear, false); disc.rotation.x = Math.PI / 2;
    const hub = put(Cy(.35, .35, .3, 8), '#2f3a56', 0, 0, .05, gear, false); hub.rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, tt = put(B(.36, .4, .2), N('#ff9d3e'), Math.cos(a) * 1.02, Math.sin(a) * 1.02, 0, gear, false); tt.rotation.z = a; }
    anim.push((_t, dt) => { gear.rotation.z -= dt * .9; });
    put(B(3, .2, 1.2), '#a0703f', 3.3, 1.1, 6.6, g);
    for (const x of [2, 4.6]) put(B(.2, 1, 1), '#7a4e2c', x, .5, 6.6, g);
    put(B(.6, .5, .5), '#4f7fd0', 2.8, 1.45, 6.6, g); put(B(.4, .7, .4), '#e5534b', 3.9, 1.55, 6.5, g);
    glowL.push([s.x, 8.4, s.z + 5.6, '#ff9d3e']);
    return { w: 12, d: 10, h: 10 };
  },
  academy({ put, M, N, sign, anim }, g, s) {
    put(B(18, 7, 11), '#ffd2b0', 0, 3.5, 0, g);
    for (const y of [2.6, 5, 7.1]) put(B(18.4, .3, 11.4), '#fff6ec', 0, y, 0, g);
    for (const x of [-7.4, -5, 5, 7.4]) for (const y of [1.5, 3.9]) put(B(1.4, 1.5, .15), '#5b7fa6', x, y, 5.53, g);
    put(B(6, 14, 6), '#ffc49a', 0, 7, 2.5, g);
    put(B(4.6, 2, 4.6), '#ffd2b0', 0, 15, 2.5, g); put(B(3.2, 2, 3.2), '#ffc49a', 0, 17, 2.5, g);
    put(Cy(.08, .35, 3.4, 6), '#fff6ec', 0, 19.7, 2.5, g);
    for (const x of [-2.2, 2.2]) put(B(.2, 6.4, .2), N('#ff3ea5'), x, 10, 5.56, g, false);
    const clock = put(Cy(1.15, 1.15, .2, 16), '#fbf8f0', 0, 11, 5.58, g); clock.rotation.x = Math.PI / 2;
    const hand = dyn(put(B(.12, .85, .08), '#2a2f3a', 0, 11, 5.72, g, false)), hand2 = dyn(put(B(.1, .55, .08), '#2a2f3a', 0, 11, 5.74, g, false));
    hand.geometry.translate(0, .38, 0); hand2.geometry.translate(0, .25, 0);
    anim.push(t => { hand.rotation.z = -t * .5; hand2.rotation.z = -t * .04; });
    put(B(2.6, 3.2, .2), '#3a2a22', 0, 1.6, 5.56, g);
    sign(s.name, '#ff3ea5', 5.6, 1.5, g, 0, 4.4, 5.62);
    for (let i = 0; i < 3; i++) put(B(6 - i, .22, 1.2 - i * .3), '#e9dfd2', 0, .11 + i * .22, 6.1 - i * .15, g);
    put(Cy(.08, .08, 8, 6), '#c8ccd4', 7.5, 4, 7.2, g);
    const flag = dyn(put(new THREE.PlaneGeometry(2.2, 1.3, 4, 1), M(s.color, { side: THREE.DoubleSide }), 7.55, 7.3, 7.2, g));
    flag.geometry.translate(1.1, 0, 0); anim.push(t => { flag.rotation.y = Math.sin(t * 2.4) * .25; });
    return { w: 18, d: 11, h: 21 };
  },
  forge({ put, M, N, sign, anim, glowL }, g, s) {
    put(B(13, 7, 12), '#cfc6f2', 0, 3.5, 0, g);
    put(B(13.3, 1, 12.3), '#9d93c9', 0, .5, 0, g);
    for (const x of [-4.33, 0, 4.33]) put(gable(4.33, 2, 12), '#5b5f7a', x, 7, 0, g);
    put(B(2, 11, 2), '#b86b5a', 4, 5.5, -3, g); put(B(2.4, .5, 2.4), '#8f5244', 4, 11.2, -3, g);
    put(B(3.2, 3.8, .3), '#4a4560', 0, 1.9, 6.02, g);
    put(B(2.6, 3.3, .2), N('#ff7a1a'), 0, 1.65, 6.1, g, false);
    for (const x of [-4.4, 4.4]) put(new THREE.PlaneGeometry(1.2, 2.6), M(s.color, { side: THREE.DoubleSide }), x, 3, 6.08, g, false);
    put(B(.8, .8, .6), '#3b3e44', -3, .4, 7.4, g); put(B(1.7, .45, .7), '#2f3237', -3, 1, 7.4, g);
    sign(s.name, '#4dffd2', 8, 1.6, g, 0, 5.4, 6.12);
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 7; i++) puffs.push(dyn(put(new THREE.IcosahedronGeometry(.6, 0), M('#ece6f2', { transparent: true, opacity: .8 }).clone(), 4, 12, -3, g, false)));
    anim.push(t => puffs.forEach((p, i) => {
      const k = (t * .35 + i / 7) % 1;
      p.position.set(4 + Math.sin(k * 5 + i) * .6, 11.6 + k * 6, -3 + k * 1.5); p.scale.setScalar(.6 + k * 1.6);
      (p.material as THREE.MeshStandardMaterial).opacity = .75 * (1 - k);
    }));
    glowL.push([s.x, 1.8, s.z - 6.5, '#ff7a1a']);
    return { w: 13, d: 12, h: 13 };
  },
  hall({ put, M, neonBox, sign, anim }, g, s) {
    ([[15, 11], [14, 10], [13, 9]] as [number, number][]).forEach(([w, d], i) => put(B(w, .4, d), '#e8e1d5', 0, .2 + i * .4, 0, g));
    put(B(11, 5.6, 6), '#bfe6d6', 0, 4, -1.2, g);
    put(B(2.2, 3.4, .2), '#2f3a3a', 0, 2.9, 1.85, g);
    for (let i = 0; i < 6; i++) { const x = -5 + i * 2; put(Cy(.45, .52, 5.6, 8), '#f8f4ec', x, 4, 3.5, g); put(B(1.1, .3, 1.1), '#e9e2d5', x, 6.95, 3.5, g); }
    put(B(13.6, 1.8, 9.4), '#f4efe6', 0, 7.95, 0, g);
    neonBox(g, 13.8, 0, 9.6, '#ffd23f', 0, 7.05, 0);
    sign(s.name, '#ffd23f', 9.5, 1.5, g, 0, 7.95, 4.76);
    put(gable(13.6, 2.3, 9.4), '#efe8dc', 0, 8.85, 0, g);
    const medal = dyn(put(Cy(.7, .7, .2, 16), M('#d9a520', { metalness: .6, roughness: .3 }), 0, 9.75, 4.72, g)); medal.rotation.x = Math.PI / 2;
    anim.push(t => { medal.rotation.y = Math.sin(t) * .3; });
    return { w: 15, d: 11, h: 11 };
  },
  theatre({ put, M, N, neonBox, sign, glowS, glowL, camExtra }, g, s, extra) {
    const W = (lx: number, y: number, lz: number, c: string): [number, number, number, string] => [s.x + lx * s.face, y, s.z + lz * s.face, c];
    put(B(16, 10, 12), '#e6d3f7', 0, 5, 0, g);
    put(B(16.4, .5, 12.4), '#fff4fb', 0, 10.25, 0, g);
    neonBox(g, 16.5, 0, 12.5, '#b14cff', 0, 10.6, 0);
    for (const y of [3.1, 6.6]) put(B(16.2, .25, 12.2), '#d7bff0', 0, y, 0, g);
    put(B(5, 16, 1.6), '#d7bff0', 0, 8, 5.4, g); put(B(3.6, 2, 1.4), '#e6d3f7', 0, 17, 5.4, g);
    put(Cy(.1, .4, 3, 6), '#fff4fb', 0, 19.5, 5.4, g);
    sign(s.name.toUpperCase().slice(0, 10), '#ff3ea5', 2.3, 8.6, g, 0, 11.4, 6.22, 0, false, true);
    put(B(6, 3.2, .2), M('#2a1840', { roughness: .3 }), 0, 1.6, 6.05, g);
    for (const x of [-3, -1.5, 0, 1.5, 3]) put(B(.1, 3.2, .26), '#d9a520', x, 1.6, 6.1, g);
    put(B(12, 1.6, 3.2), '#2a1840', 0, 4.4, 7.6, g);
    for (const y of [3.62, 5.18]) neonBox(g, 12.1, 0, 3.3, '#ffd23f', 0, y, 7.6);
    sign(extra.marquee, '#3ef2ff', 11.4, 1.3, g, 0, 4.4, 9.22);
    for (let x = -5.6; x <= 5.65; x += .7) { put(B(.16, .16, .16), N('#fff1b0'), x, 3.45, 9.25, g, false); if (Math.round(x / .7) % 2 === 0) glowS.push(W(x, 3.45, 9.3, '#ffe9a0')); }
    for (const x of [-5.6, 5.6]) { put(B(2, 2.8, .15), '#d9a520', x, 2.2, 6.08, g); put(B(1.7, 2.5, .1), x < 0 ? '#ff6b9a' : '#3ec6ff', x, 2.2, 6.17, g, false); }
    put(B(3, .04, 4.4), '#c41e3a', 0, .19, 8.4, g, false);
    for (const x of [-1.9, 1.9]) for (const z of [6.8, 9.8]) put(Cy(.07, .1, 1, 6), '#d9a520', x, .66, z, g);
    for (const x of [-1.9, 1.9]) put(B(.06, .06, 3), '#8a1530', x, .95, 8.3, g, false);
    glowL.push(W(0, 11.4, 6.5, '#ff3ea5'), W(0, 4.4, 9.4, '#3ef2ff'));
    { const [x0, , z0] = W(-6.1, 0, 6, ''), [x1, , z1] = W(6.1, 0, 9.4, ''); camExtra.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), h: 5.4 }); }
    return { w: 16, d: 12, h: 20 };
  },
};

export function makeBuilding(ctx: Ctx, s: PlacedSection, extra: { marquee: string }): Marker {
  const { scene, put, N, cols, glowS } = ctx;
  const g = new THREE.Group(); g.position.set(s.x, 0, s.z); g.rotation.y = s.face > 0 ? 0 : Math.PI; scene.add(g);
  const { w, d, h } = BUILD[s.build](ctx, g, s, extra);
  cols.push({ x0: s.x - w / 2, x1: s.x + w / 2, z0: s.z - d / 2, z1: s.z + d / 2, h });
  s.door = { x: s.x, z: s.z + s.face * (d / 2 + 2.3) }; s.w = w; s.d = d; s.h = h;
  /* mission-style marker at the door */
  const m = dyn(new THREE.Group()); m.position.set(s.door.x, 0, s.door.z); scene.add(m);
  const beam = new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, forceSinglePass: true });
  put(new THREE.CylinderGeometry(1.15, 1.15, 2.4, 20, 1, true), beam, 0, 1.4, 0, m, false);
  const ring = put(new THREE.RingGeometry(.95, 1.2, 28), new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: .85, toneMapped: false, depthWrite: false }), 0, .2, 0, m, false); ring.rotation.x = -Math.PI / 2;
  const chev = put(new THREE.ConeGeometry(.45, .8, 4), N(s.color), 0, 3.3, 0, m, false); chev.rotation.x = Math.PI;
  glowS.push([s.door.x, 1.2, s.door.z, s.color]);
  return { m, chev, ring };
}
