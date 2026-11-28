/**
 * Builds the whole city scene from a CityConfig, without touching the DOM or a renderer.
 * Tests call this directly (with a stub canvas) to check collision and reachability.
 */
import * as THREE from 'three';
import { createCtx, dyn, type Ctx, type MakeCanvas } from './core';
import { bake, dotTexture, glows } from './bake';
import { LEGACY } from './lighting';
import { makeCars, updateCars, type Car } from './traffic';
import { LOOKS, makePerson, type Person } from './people';
import { WALKER_PATHS } from './layout';
import { buildWorld, type World } from './world';
import type { CityConfig } from './types';

export const SUN_DIR = new THREE.Vector3(-1, .5, .45).normalize();
const HAZE = 0xf6b28c;

export interface Walker extends Person { seg: [[number, number], [number, number]]; u: number; dir: number; len: number; wait: number }

export interface City extends World {
  ctx: Ctx;
  scene: THREE.Scene;
  sky: THREE.Mesh;
  sun: THREE.DirectionalLight;
  dot: THREE.Texture;
  drawGroups: number;
  clouds: THREE.Group[];
  cars: Car[];
  walkers: Walker[];
  me: Person;
}

export function buildCity(config: CityConfig, opts: { low: boolean; makeCanvas: MakeCanvas }): City {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 80, 250);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: SUN_DIR } },
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vP;uniform vec3 sun;void main(){vec3 d=normalize(vP);float h=d.y;
      vec3 hor=vec3(.965,.70,.55),mid=vec3(.93,.48,.60),top=vec3(.24,.22,.52);
      vec3 c=mix(hor,mid,smoothstep(.0,.22,h));c=mix(c,top,smoothstep(.2,.75,h));
      float s=max(dot(d,sun),0.);c+=vec3(1.,.62,.32)*pow(s,10.)*.55+vec3(1.,.93,.75)*smoothstep(.9965,.9985,s);
      if(h<0.)c=hor;gl_FragColor=vec4(c,1.);}`,
  }));
  dyn(sky); scene.add(sky);

  scene.add(new THREE.HemisphereLight(0xffc9b0, 0x4a3f7a, .42 * LEGACY));
  const sun = new THREE.DirectionalLight(0xffb070, 1.55 * LEGACY);
  sun.position.copy(SUN_DIR).multiplyScalar(160); sun.castShadow = true;
  const sm = opts.low ? 1024 : 2048; sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 380 });
  sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const ctx = createCtx(scene, opts);
  const world = buildWorld(ctx, config);
  const drawGroups = bake(scene);

  const dot = dotTexture(opts.makeCanvas);
  glows(scene, ctx.glowS, 2, .75, dot); glows(scene, ctx.glowL, 8, .5, dot);

  /* clouds */
  const { rand, pick, put, M, anim } = ctx;
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 8; i++) {
    const c = dyn(new THREE.Group()); c.position.set(-160 + rand() * 320, 55 + rand() * 25, -140 + rand() * 280); scene.add(c);
    for (let k = 0; k < 4; k++) {
      const r = 3 + rand() * 3, y = rand() * 1.6, z = rand() * 3;
      const m = put(new THREE.IcosahedronGeometry(r, 0), M('#ffd9d2', { roughness: 1, emissive: '#ff9f9a', emissiveIntensity: .55 }), k * 4.2 - 6, y, z, c, false); m.scale.y = .55;
    }
    c.userData.v = 1 + rand() * 1.5; clouds.push(c);
  }
  anim.push((_t, dt) => clouds.forEach(c => { c.position.x += c.userData.v * dt; if (c.position.x > 180) c.position.x = -180; }));

  const cars = makeCars(ctx);
  updateCars(cars, 0, 999, 999);

  /* strolling locals */
  const walkers: Walker[] = WALKER_PATHS.map(seg => {
    const look = {
      shirt: pick(LOOKS.shirt), pants: pick(LOOKS.pants), skin: pick(LOOKS.skin), hair: pick(LOOKS.hair),
      style: pick(['short', 'long', 'cap', 'bun'] as const), hat: pick(['#ff3ea5', '#3ef2ff', '#b14cff', '#ff9d3e', '#4dffb5']), shades: rand() < .5,
    };
    const w = makePerson(ctx, look, scene) as Walker;
    w.seg = seg; w.u = rand(); w.dir = rand() < .5 ? 1 : -1; w.len = Math.hypot(seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]); w.wait = 0;
    return w;
  });

  /* the player */
  const me = makePerson(ctx, { skin: '#c68c5a', shirt: '#ff3ea5', pants: '#2f3a56', hair: '#1b1410', shades: true }, scene);
  me.root.position.set(0, 0, 17); me.root.rotation.y = Math.PI;

  return { ...world, ctx, scene, sky, sun, dot, drawGroups, clouds, cars, walkers, me };
}

export function disposeScene(scene: THREE.Scene) {
  const mats = new Set<THREE.Material>();
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mt = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mt)) mt.forEach(x => mats.add(x)); else if (mt) mats.add(mt);
  });
  mats.forEach(m => m.dispose());
}
