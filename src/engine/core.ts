/**
 * Shared building blocks for the world: seeded random numbers, cached materials,
 * mesh helpers, the shared window texture and neon signs.
 *
 * The world is procedural and seeded. The order in which builders call rand()
 * decides every filler colour and palm position, so keep call order stable.
 */
import * as THREE from 'three';
import type { Collider } from './collision';

export type MakeCanvas = (w: number, h: number) => HTMLCanvasElement;

export interface Sign {
  c: HTMLCanvasElement;
  text: string;
  color: string;
  board: boolean;
  vertical: boolean;
  tex: THREE.CanvasTexture;
}

export type Glow = [number, number, number, string];
export type AnimFn = (t: number, dt: number) => void;
export interface CamBox { x0: number; x1: number; z0: number; z1: number; h: number }

export interface Ctx {
  scene: THREE.Scene;
  low: boolean;
  rand: () => number;
  pick: <T>(a: T[]) => T;
  makeCanvas: MakeCanvas;
  M: (c: string, o?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
  N: (c: string) => THREE.MeshBasicMaterial;
  put: (geo: THREE.BufferGeometry, mat: THREE.Material | string, x?: number, y?: number, z?: number, parent?: THREE.Object3D, cast?: boolean) => THREE.Mesh;
  winGeo: (w: number, h: number, d: number) => THREE.BoxGeometry;
  winMat: (c: string, o?: THREE.MeshStandardMaterialParameters) => THREE.MeshStandardMaterial;
  sign: (text: string, color: string, w: number, h: number, parent: THREE.Object3D, x: number, y: number, z: number, ry?: number, board?: boolean, vertical?: boolean) => THREE.Mesh;
  neonBox: (parent: THREE.Object3D, w: number, h: number, d: number, color: string, x: number, y: number, z: number) => void;
  cols: Collider[];
  camExtra: CamBox[];
  anim: AnimFn[];
  glowS: Glow[];
  glowL: Glow[];
  signs: Sign[];
  disposables: { dispose(): void }[];
}

export const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const Cy = (rt: number, rb: number, h: number, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
export const dyn = <T extends THREE.Object3D>(o: T): T => { o.userData.dyn = true; return o; };

export function gable(w: number, h: number, d: number) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g;
}

/** mulberry32, same seed as the prototype so the town comes out identical. */
export function createRand(seed: number) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export const PASTEL = ['#f7c3cf', '#bfe6d6', '#ffd6b0', '#cfc6f2', '#f6e6b8', '#b9dff2', '#f2b8a8'];
export const NEON = ['#ff3ea5', '#3ef2ff', '#b14cff', '#ff9d3e', '#4dffb5'];

const WIN = 24;

export function drawSign(S: Sign) {
  const g = S.c.getContext('2d'); if (!g) return;
  const W = S.c.width, H = S.c.height; g.clearRect(0, 0, W, H);
  if (S.vertical) {
    g.fillStyle = 'rgba(20,10,34,.92)'; rr(g, 6, 6, W - 12, H - 12, 30); g.fill(); g.lineWidth = 10; g.strokeStyle = S.color; g.stroke();
    const chars = [...S.text], n = chars.length || 1, step = (H - 40) / n;
    g.font = `${step * .92}px "Bebas Neue", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    ([[28, S.color], [28, S.color], [6, '#fff6fb']] as [number, string][]).forEach(([b, c]) => {
      g.shadowColor = S.color; g.shadowBlur = b; g.fillStyle = c;
      chars.forEach((ch, i) => g.fillText(ch, W / 2, 20 + step * (i + .55)));
    });
    S.tex.needsUpdate = true; return;
  }
  let fs = H * .62; g.font = `${fs}px Pacifico, cursive`;
  while (g.measureText(S.text).width > W * .9 && fs > 20) { fs -= 4; g.font = `${fs}px Pacifico, cursive`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (S.board) { g.fillStyle = 'rgba(20,10,34,.82)'; rr(g, 6, 6, W - 12, H - 12, 30); g.fill(); g.lineWidth = 8; g.strokeStyle = S.color; g.stroke(); }
  g.shadowColor = S.color; g.shadowBlur = 28; g.fillStyle = S.color;
  for (let i = 0; i < 2; i++) g.fillText(S.text, W / 2, H * .52);
  g.shadowBlur = 6; g.fillStyle = '#fff6fb'; g.fillText(S.text, W / 2, H * .52);
  S.tex.needsUpdate = true;
}

export function createCtx(scene: THREE.Scene, opts: { low: boolean; makeCanvas: MakeCanvas; seed?: number }): Ctx {
  const rand = createRand(opts.seed ?? 20261126);
  const pick = <T,>(a: T[]): T => a[(rand() * a.length) | 0];
  const mats: Record<string, THREE.Material> = {};
  const disposables: { dispose(): void }[] = [];
  const M = (c: string, o: THREE.MeshStandardMaterialParameters = {}) =>
    (mats[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .85, metalness: 0, ...o })) as THREE.MeshStandardMaterial;
  const N = (c: string) => (mats['n' + c] ||= new THREE.MeshBasicMaterial({ color: c, toneMapped: false })) as THREE.MeshBasicMaterial;
  function put(geo: THREE.BufferGeometry, mat: THREE.Material | string, x = 0, y = 0, z = 0, parent: THREE.Object3D = scene, cast = true) {
    const m = new THREE.Mesh(geo, typeof mat === 'string' ? M(mat) : mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m;
  }

  /* Window texture shared by every filler building */
  const WP = Array.from({ length: 64 }, () => rand());
  function winCanvas(emissive: boolean) {
    const c = opts.makeCanvas(256, 256), g = c.getContext('2d');
    if (g) {
      g.fillStyle = emissive ? '#000' : '#fff'; g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 64; i++) {
        const x = (i % 8) * 32, y = ((i / 8) | 0) * 32, lit = WP[i] < .3;
        g.fillStyle = emissive ? (lit ? '#ffcf86' : '#000') : (lit ? '#ffe6b8' : '#55637f');
        g.fillRect(x + 7, y + 7, 18, 19);
      }
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; disposables.push(t); return t;
  }
  const WT = winCanvas(false), WE = winCanvas(true);
  const winMat = (c: string, o: THREE.MeshStandardMaterialParameters = {}) =>
    (mats['w' + c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, map: WT, emissive: '#ffffff', emissiveMap: WE, emissiveIntensity: .85, roughness: .75, flatShading: true, ...o })) as THREE.MeshStandardMaterial;
  function winGeo(w: number, h: number, d: number) {
    const g = B(w, h, d), uv = g.attributes.uv, sz = [[d, h], [d, h], 0, 0, [w, h], [w, h]] as ([number, number] | 0)[];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k, s = sz[f];
      if (!s) uv.setXY(i, .005, .995); else uv.setXY(i, uv.getX(i) * s[0] / WIN, uv.getY(i) * s[1] / WIN);
    }
    return g;
  }

  const signs: Sign[] = [];
  function sign(text: string, color: string, w: number, h: number, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0, board = false, vertical = false) {
    const cw = vertical ? 256 : 1024, c = opts.makeCanvas(cw, Math.round(cw * h / w));
    const S: Sign = { c, text, color, board, vertical, tex: new THREE.CanvasTexture(c) };
    S.tex.anisotropy = 4; drawSign(S); signs.push(S); disposables.push(S.tex);
    const m = put(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: S.tex, transparent: true, toneMapped: false, depthWrite: false }), x, y, z, parent, false);
    m.rotation.y = ry; return m;
  }
  function neonBox(parent: THREE.Object3D, w: number, _h: number, d: number, color: string, x: number, y: number, z: number) {
    const t = .18;
    put(B(w, t, t), N(color), x, y, z + d / 2, parent, false); put(B(w, t, t), N(color), x, y, z - d / 2, parent, false);
    put(B(t, t, d), N(color), x + w / 2, y, z, parent, false); put(B(t, t, d), N(color), x - w / 2, y, z, parent, false);
  }

  return {
    scene, low: opts.low, rand, pick, makeCanvas: opts.makeCanvas, M, N, put, winGeo, winMat, sign, neonBox,
    cols: [], camExtra: [], anim: [], glowS: [], glowL: [], signs, disposables,
  };
}
