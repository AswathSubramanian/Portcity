/** Blocky people: the player, recommenders and strolling walkers. */
import * as THREE from 'three';
import { B, dyn, rr, type Ctx } from './core';
import type { Look } from './types';

export interface Person {
  root: THREE.Group;
  legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group;
  torso: THREE.Mesh; head: THREE.Group;
  phase: number; swing: number;
}

export function makePerson({ put, M }: Ctx, L: Look, parent: THREE.Object3D): Person {
  const root = dyn(new THREE.Group()); parent.add(root);
  const limb = (x: number, y: number, w: number, h: number, d: number, c: string, foot?: string) => {
    const piv = new THREE.Group(); piv.position.set(x, y, 0); root.add(piv); put(B(w, h, d), c, 0, -h / 2, 0, piv);
    if (foot) put(B(w + .04, .22, d + .15), foot, 0, -h + .05, .06, piv, false);
    return piv;
  };
  const legL = limb(-.24, 1.05, .34, 1, .38, L.pants, '#1f2228'), legR = limb(.24, 1.05, .34, 1, .38, L.pants, '#1f2228');
  const torso = put(B(.95, 1.05, .52), L.shirt, 0, 1.55, 0, root);
  const armL = limb(-.62, 2, .26, .95, .3, L.shirt), armR = limb(.62, 2, .26, .95, .3, L.shirt);
  [armL, armR].forEach(a => put(B(.24, .22, .26), L.skin, 0, -1.02, 0, a, false));
  const head = new THREE.Group(); head.position.y = 2.45; root.add(head);
  put(B(.72, .72, .72), L.skin, 0, 0, 0, head);
  const st = L.style || 'short';
  if (st === 'cap') {
    const hat = L.hat || L.hair;
    put(B(.8, .24, .8), hat, 0, .4, 0, head, false); put(B(.8, .08, .42), hat, 0, .3, .52, head, false); put(B(.78, .32, .2), L.hair, 0, .1, -.32, head, false);
  } else {
    put(B(.78, .26, .78), L.hair, 0, .36, -.02, head, false);
    put(B(.78, st === 'long' ? .95 : .4, .2), L.hair, 0, st === 'long' ? -.12 : .15, -.32, head, false);
    if (st === 'bun') put(B(.34, .3, .34), L.hair, 0, .62, -.2, head, false);
  }
  if (L.shades) put(B(.6, .14, .06), '#111', 0, .04, .38, head, false);
  else for (const x of [-.17, .17]) put(B(.1, .12, .05), '#1d2330', x, .02, .37, head, false);
  const sb = put(new THREE.CircleGeometry(.7, 12), M('#2a1840', { transparent: true, opacity: .22 }), 0, .02, 0, root, false); sb.rotation.x = -Math.PI / 2;
  return { root, legL, legR, armL, armR, torso, head, phase: 0, swing: 0 };
}

export function animPerson(p: Person, dt: number, moving: boolean, run: boolean) {
  if (moving) p.phase += dt * (run ? 13 : 9);
  p.swing += ((moving ? (run ? .9 : .65) : 0) - p.swing) * Math.min(1, dt * 10);
  const s = Math.sin(p.phase) * p.swing, bob = Math.abs(Math.cos(p.phase)) * .1 * p.swing / .65;
  p.legL.rotation.x = s; p.legR.rotation.x = -s; p.armL.rotation.x = -s * .9; p.armR.rotation.x = s * .9;
  p.torso.position.y = 1.55 + bob; p.head.position.y = 2.45 + bob; p.armL.position.y = p.armR.position.y = 2 + bob;
}

export function bubbleSprite(ctx: Ctx) {
  const c = ctx.makeCanvas(128, 112), g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#fff'; g.strokeStyle = '#ff3ea5'; g.lineWidth = 7; g.lineJoin = 'round';
    rr(g, 8, 8, 112, 70, 26); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(50, 76); g.lineTo(64, 102); g.lineTo(78, 76); g.fill(); g.stroke(); g.fillRect(50, 69, 28, 10);
    g.fillStyle = '#2a1840'; for (const x of [40, 64, 88]) { g.beginPath(); g.arc(x, 43, 8, 0, 7); g.fill(); }
  }
  const tex = new THREE.CanvasTexture(c); ctx.disposables.push(tex);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  sp.scale.set(1.25, 1.1, 1); return sp;
}

export const LOOKS = {
  shirt: ['#ff6b9a', '#3ec6ff', '#ffd23f', '#ffffff', '#9b7bff', '#ff8a3d', '#4dd6a5', '#f4a3c0'],
  pants: ['#2f3a56', '#3d3a4a', '#d9c8a8', '#24506b', '#5a3d5c'],
  skin: ['#f0c08e', '#c68c5a', '#8d5a3b', '#f3d2b3', '#b07650', '#e0ac7e'],
  hair: ['#1b1410', '#3b2a20', '#c9a15a', '#7a3b1e', '#111111', '#d8d8d8'],
};
