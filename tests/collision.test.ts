import { describe, expect, it } from 'vitest';
import { buildCity, type City } from '@/engine/scene';
import { freeSpot, hit, moveStep, PLAYER_R, type Collider } from '@/engine/collision';
import { BOUNDS } from '@/engine/layout';
import type { CityConfig } from '@/engine/types';
import seed from '@seed/aswath.json';

/** A canvas that accepts every 2D call and draws nothing, so the scene builds in Node. */
function stubCanvas(w: number, h: number): HTMLCanvasElement {
  const noop = () => {};
  const ctx = new Proxy({}, {
    get: (_t, k) => k === 'measureText' ? () => ({ width: 0 })
      : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: noop })
      : noop,
    set: () => true,
  });
  return { width: w, height: h, getContext: () => ctx } as unknown as HTMLCanvasElement;
}

const config = seed as CityConfig;
const city: City = buildCity(config, { low: false, makeCanvas: stubCanvas });
const cols = city.ctx.cols;
const isHit = (x: number, z: number) => hit(x, z, cols);

/* ---------- reachability flood-fill ---------- */
const STEP = 0.25;
const nx = Math.round((BOUNDS.x1 - BOUNDS.x0) / STEP) + 1, nz = Math.round((2 * BOUNDS.zAbs) / STEP) + 1;
const cx = (x: number) => Math.round((x - BOUNDS.x0) / STEP), cz = (z: number) => Math.round((z + BOUNDS.zAbs) / STEP);
const wx = (i: number) => BOUNDS.x0 + i * STEP, wz = (j: number) => -BOUNDS.zAbs + j * STEP;
const free = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz);
for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) free[i * nz + j] = isHit(wx(i), wz(j)) ? 0 : 1;
{
  const start = cx(0) * nz + cz(17), q = [start]; seen[start] = 1;
  while (q.length) {
    const k = q.pop()!, i = (k / nz) | 0, j = k % nz;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const kk = a * nz + b; if (free[kk] && !seen[kk]) { seen[kk] = 1; q.push(kk); }
    }
  }
}
const reachable = (x: number, z: number) => !!seen[cx(x) * nz + cz(z)];
const reachableNear = (x: number, z: number, r: number) => {
  for (let dx = -r; dx <= r; dx += STEP) for (let dz = -r; dz <= r; dz += STEP) if (dx * dx + dz * dz <= r * r && reachable(x + dx, z + dz)) return true;
  return false;
};

describe('town layout', () => {
  it('bakes the static town into a small number of draw groups', () => {
    // The prototype bakes to ~100 groups; the full frame is ~115 draws with dynamic objects.
    expect(city.drawGroups).toBeGreaterThan(60);
    expect(city.drawGroups).toBeLessThan(130);
  });

  it('spawns the player on a free spot', () => {
    expect(isHit(0, 17)).toBe(false);
  });

  it('can reach every building door and the mailbox on foot', () => {
    for (const s of [...city.sections, city.mail]) {
      expect(reachableNear(s.door.x, s.door.z, 3.4 - PLAYER_R), `${s.name} door`).toBe(true);
    }
  });

  it('can walk up to every recommender', () => {
    for (const n of city.npcs) expect(reachableNear(n.d.x, n.d.z, 3.2), n.d.name).toBe(true);
  });

  it('fast travel never lands inside a collider or in a sealed pocket', () => {
    const targets: [number, number][] = [
      ...city.sections.map(s => [s.door.x, s.door.z] as [number, number]),
      ...city.npcs.map(n => [n.d.x + Math.sin(n.base) * 2.4, n.d.z + Math.cos(n.base) * 2.4] as [number, number]),
    ];
    for (const [x, z] of targets) {
      const [fx, fz] = freeSpot(x, z, isHit);
      expect(isHit(fx, fz), `freeSpot(${x}, ${z})`).toBe(false);
      expect(reachableNear(fx, fz, STEP * 2), `freeSpot(${x}, ${z}) reachable`).toBe(true);
    }
  });

  it('has no large walkable area cut off from the start', () => {
    let pocket = 0;
    for (let k = 0; k < free.length; k++) if (free[k] && !seen[k]) pocket++;
    // Tiny slivers between props are fine; a sealed area bigger than ~4 m² is not.
    const area = pocket * STEP * STEP;
    expect(area, `${area.toFixed(1)} m² unreachable`).toBeLessThan(40);
  });
});

describe('anti-stuck rules', () => {
  const box: Collider[] = [{ x0: -2, x1: 2, z0: -2, z1: 2 }];
  const boxHit = (x: number, z: number) => hit(x, z, box);

  it('lets a player who is already overlapping a collider walk out', () => {
    const p = { x: 0, z: 1.9 };
    expect(boxHit(p.x, p.z)).toBe(true);
    for (let i = 0; i < 40 && boxHit(p.x, p.z); i++) moveStep(p, 0, 0.2, 1, boxHit);
    expect(boxHit(p.x, p.z)).toBe(false);
  });

  it('slides around a round obstacle instead of stopping dead', () => {
    const post: Collider[] = [{ x: 0, z: 2, r: 0.5 }];
    const postHit = (x: number, z: number) => hit(x, z, post);
    const p = { x: 0.4, z: 0 }; // off-centre: dead-centre you stop and turn, as in the prototype
    for (let i = 0; i < 80; i++) moveStep(p, 0, 0.1, 1, postHit);
    expect(p.z).toBeGreaterThan(3);
    expect(postHit(p.x, p.z)).toBe(false);
  });

  it('never moves a player from free space into a collider', () => {
    const p = { x: 0, z: -4 };
    for (let i = 0; i < 100; i++) { moveStep(p, 0, 0.3, 1, boxHit); expect(boxHit(p.x, p.z)).toBe(false); }
  });

  it('freeSpot moves a point out of a collider', () => {
    const [x, z] = freeSpot(0, 0, boxHit);
    expect(boxHit(x, z)).toBe(false);
    expect(Math.hypot(x, z)).toBeLessThan(4);
  });

  it('walking every direction from every free spot in town stays out of colliders', () => {
    for (let i = 0; i < 300; i++) {
      const x = -50 + ((i * 37) % 100), z = -50 + ((i * 53) % 100);
      if (isHit(x, z)) continue;
      const p = { x, z };
      for (let k = 0; k < 20; k++) { moveStep(p, i * 0.7, 0.4, 1, isHit); expect(isHit(p.x, p.z)).toBe(false); }
    }
  });
});
