/**
 * The fixed town plan: where things stand. Content comes from CityConfig;
 * positions come from here, so every city shares the same streets.
 */
import type { SectionId } from './types';

export type BuildKind = 'tower' | 'workshop' | 'academy' | 'forge' | 'hall' | 'theatre';

export interface BuildingSlot { x: number; z: number; face: 1 | -1; build: BuildKind }

export const SECTION_ORDER: SectionId[] = ['career', 'projects', 'education', 'skills', 'certs', 'theatre'];

export const BUILDING_SLOTS: Record<SectionId, BuildingSlot> = {
  career: { x: -20, z: -15, face: 1, build: 'tower' },
  projects: { x: 20, z: -15, face: 1, build: 'workshop' },
  education: { x: 0, z: -47, face: 1, build: 'academy' },
  skills: { x: -20, z: 15, face: -1, build: 'forge' },
  certs: { x: 20, z: 15, face: -1, build: 'hall' },
  theatre: { x: 0, z: 46, face: -1, build: 'theatre' },
};

/** Where the recommenders stand, in the order of CityConfig.locals. */
export const LOCAL_SLOTS: { x: number; z: number }[] = [
  { x: -10, z: -9 }, { x: -51, z: -8 }, { x: 10, z: -9 }, { x: 7, z: -38.5 },
  { x: -10, z: 9 }, { x: 10, z: 9 }, { x: 47, z: 9 },
];

export interface Plot { x: number; z: number; fx: number; fz: number; name: string; sub: string }
export const PLOTS: Plot[] = [{ x: 54, z: 0, fx: -1, fz: 0, name: 'Home', sub: 'Personal life · coming soon' }];

export const MAIL_DOOR = { x: -4.9, z: 11.5 };
export const MAILBOX_POS = { x: -6.4, z: 11.5 };

export type Rect = [number, number, number, number]; // x0, x1, z0, z1

export const ROADS: Rect[] = [[-44, 44, -34, -26], [-44, 44, 26, 34], [-44, -36, -34, 34], [36, 44, -34, 34], [-36, 36, -4, 4], [-4, 4, -26, 26]];
export const PROM: Rect = [-48, -44, -36, 36];
export const WALKS: Rect[] = (() => {
  const w: Rect[] = [[-46, 46, -36, -34], [-46, 46, 34, 36], [44, 46, -36, 36], [-8, 8, -42, -36], [-8, 8, 36, 40], [46, 48, -6, 6]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const r = (a: number, b: number, c: number, d: number) => w.push([Math.min(a * sx, b * sx), Math.max(a * sx, b * sx), Math.min(c * sz, d * sz), Math.max(c * sz, d * sz)]);
    r(4, 36, 24, 26); r(34, 36, 4, 26); r(11, 36, 4, 6); r(4, 6, 11, 26);
  }
  return w;
})();
/** Sidewalks drawn before the promenade; WALKS_ALL adds it for height checks. */
export const WALKS_ALL: Rect[] = [...WALKS, PROM];

/** Ground height at a point: the roundabout island, a sidewalk, or the grass. */
export function onWalk(x: number, z: number): number {
  if (x * x + z * z < 30) return 0.34;
  for (const [x0, x1, z0, z1] of WALKS_ALL) if (x > x0 && x < x1 && z > z0 && z < z1) return 0.16;
  return 0;
}

export function roadHit(x: number, z: number, m: number): boolean {
  return ROADS.some(([x0, x1, z0, z1]) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m) || x * x + z * z < (11 + m) ** 2;
}

/** Walkable bounds of the world. */
export const BOUNDS = { x0: -57, x1: 63, zAbs: 60 };

export const WALKER_PATHS: [[number, number], [number, number]][] = [
  [[-34, -5.3], [-11, -5.3]], [[11, 5.3], [34, 5.3]], [[-46.4, -30], [-46.4, 28]],
  [[5.4, -24], [5.4, -11]], [[-34, 24.7], [-9, 24.7]], [[45.3, -30], [45.3, -9]],
];

export function zoneAt(x: number, z: number, sections: { x: number; z: number; name: string; kicker: string }[], city: string): [string, string] {
  if (x < -47.5) return ['Ocean Beach', 'West coast'];
  if (x < -35) return ['Ocean Drive', 'Beachfront promenade'];
  for (const s of sections) if (Math.hypot(x - s.x, z - s.z) < 14) return [s.name, s.kicker];
  for (const p of PLOTS) if (Math.hypot(x - p.x, z - p.z) < 10) return [p.name, p.sub];
  if (Math.hypot(x - MAILBOX_POS.x, z - MAILBOX_POS.z) < 4) return ['Mailbox', 'Leave your email'];
  if (Math.hypot(x, z) < 13) return ['Town Square', `Downtown ${city}`];
  if (Math.abs(x) < 45 && Math.abs(z) < 35) return ['Downtown', city];
  return ['Uptown', city];
}
