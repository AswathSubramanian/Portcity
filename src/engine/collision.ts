/**
 * Player collision. Pure functions with no three.js, so they can be unit tested.
 *
 * Anti-stuck rules (all three are load-bearing; see Ashville.md):
 *  1. If the player already overlaps something, movement is free until clear.
 *  2. If both axes are blocked, try sliding at angles around the obstacle.
 *  3. freeSpot() makes sure fast travel never lands inside a collider.
 */
import { BOUNDS } from './layout';

export type Collider =
  | { x: number; z: number; r: number; x0?: undefined }
  | { x0: number; x1: number; z0: number; z1: number; h?: number; r?: undefined };

export interface CarBody { x: number; z: number; hx: number; hz: number }

export const PLAYER_R = 0.55;

export function hit(x: number, z: number, cols: readonly Collider[], cars: readonly CarBody[] = []): boolean {
  const r = PLAYER_R;
  if (x < BOUNDS.x0 || x > BOUNDS.x1 || Math.abs(z) > BOUNDS.zAbs) return true;
  for (const c of cols) {
    if (c.r !== undefined) { if ((x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + r) ** 2) return true; }
    else { const cx = Math.max(c.x0, Math.min(x, c.x1)), cz = Math.max(c.z0, Math.min(z, c.z1)); if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true; }
  }
  for (const c of cars) for (const o of [-1.1, 1.1]) if ((x - c.x - c.hx * o) ** 2 + (z - c.z - c.hz * o) ** 2 < 1.7 ** 2) return true;
  return false;
}

/** Nearest free point to (x, z), searching rings out to 8 units. */
export function freeSpot(x: number, z: number, isHit: (x: number, z: number) => boolean): [number, number] {
  if (!isHit(x, z)) return [x, z];
  for (let r = .4; r < 8; r += .4) for (let a = 0; a < 24; a++) {
    const xx = x + Math.cos(a / 24 * 6.2832) * r, zz = z + Math.sin(a / 24 * 6.2832) * r;
    if (!isHit(xx, zz)) return [xx, zz];
  }
  return [x, z];
}

/**
 * Move the player `sp` units along heading `ry` (sp is negative when walking back).
 * Mutates and returns p.
 */
export function moveStep(p: { x: number; z: number }, ry: number, sp: number, fwd: number, isHit: (x: number, z: number) => boolean) {
  const nx = p.x + Math.sin(ry) * sp, nz = p.z + Math.cos(ry) * sp;
  const inside = isHit(p.x, p.z), ox = p.x, oz = p.z;
  if (inside || !isHit(nx, p.z)) p.x = nx;
  if (inside || !isHit(p.x, nz)) p.z = nz;
  if (p.x === ox && p.z === oz) for (const da of [.7, -.7, 1.3, -1.3]) {
    const a = ry + da * Math.sign(fwd), tx = p.x + Math.sin(a) * Math.abs(sp) * .7, tz = p.z + Math.cos(a) * Math.abs(sp) * .7;
    if (!isHit(tx, tz)) { p.x = tx; p.z = tz; break; }
  }
  return p;
}
