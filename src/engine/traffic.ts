/** Cars on two loops. They stop for the player and keep a gap to the car ahead. */
import * as THREE from 'three';
import { B, Cy, dyn, type Ctx } from './core';

interface Loop { p: [number, number][]; step: number; len: number }
export interface Car { g: THREE.Group; wheels: THREE.Mesh[]; loop: number; s: number; v: number; x: number; z: number; hx: number; hz: number }

export function loopPath(pts: [number, number][], r: number): Loop {
  const dense: [number, number][] = [];
  pts.forEach((p1, i) => {
    const p0 = pts[(i + pts.length - 1) % pts.length], p2 = pts[(i + 1) % pts.length];
    const n = (a: [number, number], b: [number, number]) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); return [dx / l, dz / l]; };
    const d0 = n(p0, p1), d1 = n(p1, p2), a = [p1[0] - d0[0] * r, p1[1] - d0[1] * r], b = [p1[0] + d1[0] * r, p1[1] + d1[1] * r];
    for (let k = 0; k <= 10; k++) { const u = k / 10, v = 1 - u; dense.push([v * v * a[0] + 2 * v * u * p1[0] + u * u * b[0], v * v * a[1] + 2 * v * u * p1[1] + u * u * b[1]]); }
  });
  const out: [number, number][] = [], step = .25; let carry = 0;
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i], b = dense[(i + 1) % dense.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let s = carry; while (s < L) { const u = s / L; out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); s += step; }
    carry = s - L;
  }
  return { p: out, step, len: out.length * step };
}

const LOOPS = [loopPath([[-38, -28], [38, -28], [38, 28], [-38, 28]], 6), loopPath([[-42, -32], [-42, 32], [42, 32], [42, -32]], 8)];
const CARC = ['#ff5d8f', '#1fb5c9', '#ffd23f', '#f4f4f4', '#7b5cff', '#ff8a3d', '#2f3a56', '#3ccf8e'];

export function makeCars({ scene, put, M, N }: Ctx): Car[] {
  const cars: Car[] = [];
  for (let L = 0; L < 2; L++) for (let i = 0; i < 4; i++) {
    const g = dyn(new THREE.Group()); scene.add(g);
    const col = CARC[L * 4 + i], body = M(col, { roughness: .35, metalness: .3 });
    put(B(2, .7, 4.3), body, 0, .7, 0, g); put(B(1.75, .62, 2.1), M('#1b2233', { roughness: .15, metalness: .4 }), 0, 1.35, -.25, g); put(B(1.8, .1, 2.1), body, 0, 1.7, -.25, g);
    for (const x of [-.6, .6]) { put(B(.4, .2, .06), N('#fff6d8'), x, .78, 2.16, g, false); put(B(.4, .16, .06), N('#ff2b4a'), x, .8, -2.16, g, false); }
    const wheels: THREE.Mesh[] = [];
    for (const [x, z] of [[-.95, 1.35], [.95, 1.35], [-.95, -1.35], [.95, -1.35]]) { const w = put(Cy(.38, .38, .3, 10), '#1c1c22', x, .38, z, g, false); w.rotation.z = Math.PI / 2; wheels.push(w); }
    cars.push({ g, wheels, loop: L, s: LOOPS[L].len * i / 4 + L * 9, v: 9, x: 0, z: 0, hx: 0, hz: 1 });
  }
  return cars;
}

export function updateCars(cars: Car[], dt: number, px: number, pz: number) {
  for (const c of cars) {
    const P = LOOPS[c.loop]; let v = 9.5;
    const dx = px - c.x, dz = pz - c.z, f = dx * c.hx + dz * c.hz, l = Math.abs(dx * c.hz - dz * c.hx);
    if (f > 0 && f < 8 && l < 2) v = 0;
    for (const o of cars) if (o !== c && o.loop === c.loop) { const gap = (o.s - c.s + P.len) % P.len; if (gap < 10) v = Math.min(v, Math.max(0, (gap - 6.5) * 2)); }
    c.v += (v - c.v) * Math.min(1, dt * (v < c.v ? 5 : 1.5)); c.s = (c.s + c.v * dt) % P.len;
    const i = Math.floor(c.s / P.step) % P.p.length, a = P.p[i], b = P.p[(i + 4) % P.p.length];
    c.x = a[0]; c.z = a[1]; const hx = b[0] - a[0], hz = b[1] - a[1], hl = Math.hypot(hx, hz) || 1; c.hx = hx / hl; c.hz = hz / hl;
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = Math.atan2(c.hx, c.hz);
    c.wheels.forEach(w => { w.rotation.x += c.v * dt / .38; });
  }
}
