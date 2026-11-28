/**
 * bake(): merge every static mesh into one draw call per material (and shadow flag).
 * Anything tagged with dyn() (or under a dyn parent) is left alone. This is what keeps
 * the city at ~115 draws and running on phones.
 */
import * as THREE from 'three';
import type { Glow } from './core';

export function bake(scene: THREE.Scene): number {
  scene.updateMatrixWorld(true);
  const groups = new Map<string, { mat: THREE.Material; cast: boolean; list: THREE.Mesh[] }>(), kill: THREE.Mesh[] = [];
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.userData.dyn) return;
    for (let p = o.parent; p; p = p.parent) if (p.userData.dyn) return;
    const mat = m.material as THREE.Material;
    const key = mat.uuid + (m.castShadow ? 'c' : 'n');
    if (!groups.has(key)) groups.set(key, { mat, cast: m.castShadow, list: [] });
    groups.get(key)!.list.push(m); kill.push(m);
  });
  for (const { mat, cast, list } of groups.values()) {
    let n = 0;
    const geos = list.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld); n += g.attributes.position.count; return g; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
    geos.forEach(g => {
      pos.set(g.attributes.position.array as Float32Array, o * 3); nor.set(g.attributes.normal.array as Float32Array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array as Float32Array, o * 2);
      o += g.attributes.position.count; g.dispose();
    });
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); bg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    bg.computeBoundingSphere();
    const mesh = new THREE.Mesh(bg, mat); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; scene.add(mesh);
  }
  const shared = new Set<THREE.BufferGeometry>();
  kill.forEach(m => { m.parent!.remove(m); shared.add(m.geometry); });
  shared.forEach(g => g.dispose());
  return groups.size;
}

export function dotTexture(makeCanvas: (w: number, h: number) => HTMLCanvasElement) {
  const c = makeCanvas(64, 64), g = c.getContext('2d');
  if (g) {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(c);
}

/** Every lamp and neon halo in one THREE.Points draw. */
export function glows(scene: THREE.Scene, list: Glow[], size: number, op: number, dot: THREE.Texture) {
  const g = new THREE.BufferGeometry(), p: number[] = [], c: number[] = [], col = new THREE.Color();
  list.forEach(([x, y, z, h]) => { p.push(x, y, z); col.set(h); c.push(col.r, col.g, col.b); });
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
}
