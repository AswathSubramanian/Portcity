/**
 * Inside the Theatre: a raked auditorium, built lazily on first entry, with a slideshow
 * on a curved screen. Photos show for 6 s; videos play to the end, letterboxed onto a canvas.
 */
import * as THREE from 'three';
import { B, Cy } from './core';
import { LEGACY, legacyFalloff } from './lighting';
import type { MediaItem } from './types';

interface Card { card: true; kicker?: string; title?: string; sub?: string; caption?: string }
type Slide = Card | (MediaItem & { card?: false });

export interface CinemaUI {
  setCount(text: string): void;
  setCaption(text: string): void;
  setSoundVisible(v: boolean): void;
  setSoundLabel(muted: boolean): void;
  setPlayLabel(playing: boolean): void;
}

const SW = 1536, SH = 640;
const RAKE = .55, SEAT = { x: 0, y: 12 * RAKE + 2.05, z: 8 + 12 * 1.2 + .05 };

export class Cinema {
  scene: THREE.Scene | null = null;
  cam: THREE.PerspectiveCamera | null = null;
  yaw = 0; pitch = 0; i = 0; t = 0; playing = true; fade = 1; muted = false;
  private video: HTMLVideoElement | null = null;
  private cache: Record<string, HTMLImageElement> = {};
  private scr: HTMLCanvasElement;
  private sg: CanvasRenderingContext2D;
  private tex!: THREE.CanvasTexture;
  private mat!: THREE.MeshBasicMaterial;
  private cards: Card[];

  constructor(private media: MediaItem[], private ui: CinemaUI, private dot: THREE.Texture, private makeCanvas: (w: number, h: number) => HTMLCanvasElement, cityName: string) {
    this.scr = makeCanvas(SW, SH); this.sg = this.scr.getContext('2d')!;
    this.cards = [
      { card: true, kicker: `${cityName} Theatre presents`, title: 'Life outside work', sub: 'Photos and videos from my world' },
      { card: true, kicker: 'Coming soon', title: 'The first reels', sub: 'Photos and videos are on their way. Check back soon.' },
    ];
  }

  slides(): Slide[] { return this.media.length ? this.media : this.cards; }

  build() {
    const S = new THREE.Scene(); S.background = new THREE.Color(0x040305); S.fog = new THREE.Fog(0x040305, 34, 80);
    const cam = new THREE.PerspectiveCamera(55, 1, .1, 200);
    S.add(new THREE.HemisphereLight(0x55404e, 0x5a1008, .85 * LEGACY));
    const fill = new THREE.PointLight(0xffc0b0, .9 * LEGACY, 40, 1.2); fill.position.set(0, 15, 25); S.add(fill);
    const glow = new THREE.PointLight(0xffe6dc, 1.4 * LEGACY, 48, 1.4); glow.position.set(0, 8.5, 5); S.add(glow);
    const sideL = new THREE.PointLight(0xff5a3c, .6 * LEGACY, 26, 2); sideL.position.set(0, 2, 4); S.add(sideL);
    const std = (o: THREE.MeshStandardMaterialParameters) => legacyFalloff(new THREE.MeshStandardMaterial(o));
    const P = (geo: THREE.BufferGeometry, c: string | THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, typeof c === 'string' ? std({ color: c, roughness: .9, flatShading: true }) : c); m.position.set(x, y, z); S.add(m); return m;
    };
    P(B(30, .2, 34), '#3a0d09', 0, -.1, 10);
    P(B(28, .3, 7.2), '#c2381f', 0, .15, 3.4);
    for (const x of [-14, 14]) P(B(.4, 18, 34), '#8e1a12', x, 9, 10);
    P(B(30, 18, .4), '#0b090b', 0, 9, -.7); P(B(30, .4, 34), '#08070a', 0, 17.2, 10); P(B(30, 18, .4), '#0b090b', 0, 9, 28.5);
    for (const x of [-13.3, 13.3]) for (let k = 0; k < 7; k++) P(Cy(.24, .24, 17, 6), k % 2 ? '#a51f15' : '#8a1810', x, 8.5, .4 + k * .42);
    const geo = new THREE.PlaneGeometry(23, 9.6, 40, 1), pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, x * x / 60); }
    this.tex = new THREE.CanvasTexture(this.scr); this.tex.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false });
    P(geo, this.mat, 0, 9.4, 0);
    P(B(24.4, 11, .2), '#020203', 0, 9.4, -.3);
    /* raked rows of seats: four instanced parts, four draw calls */
    const ROWS = 13, PER = 26, n = ROWS * PER, o = new THREE.Object3D();
    const parts: [THREE.BufferGeometry, string][] = [[B(.72, 1.34, .24), '#d02a1e'], [B(.5, .5, .05), '#141217'], [B(.62, .18, .6), '#c0241a'], [B(.09, .34, .6), '#18161b']];
    const inst = parts.map(([g, c]) => {
      const m = new THREE.InstancedMesh(g, std({ color: c, roughness: .7, emissive: c === '#18161b' ? '#000' : '#4a0805' }), n);
      m.frustumCulled = false; S.add(m); return m;
    });
    let k = 0;
    for (let r = 0; r < ROWS; r++) {
      if (r) P(B(27.6, r * RAKE, 1.2), '#1c0807', 0, r * RAKE / 2, 8 + r * 1.2);
      for (let c = 0; c < PER; c++) {
        const x = (c - (PER - 1) / 2) * .82, z = 8 + r * 1.2 + x * x / 140, y = r * RAKE;
        const set = (m: THREE.InstancedMesh, dx: number, dy: number, dz: number) => { o.position.set(x + dx, y + dy, z + dz); o.rotation.set(0, -x / 140, 0); o.updateMatrix(); m.setMatrixAt(k, o.matrix); };
        set(inst[0], 0, .97, .32); set(inst[1], 0, 1.3, .455); set(inst[2], 0, .42, 0); set(inst[3], .41, .58, 0);
        k++;
      }
    }
    /* a few people already watching */
    const hm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.25, 1), std({ color: '#24180f', roughness: .7, flatShading: true }), 12);
    [[2, 6], [3, 18], [4, 9], [5, 14], [6, 3], [6, 21], [7, 11], [8, 7], [8, 16], [9, 12], [9, 22], [3, 12]].forEach(([r, c], i) => {
      const x = (c - 12.5) * .82; o.position.set(x, r * RAKE + 1.78, 8 + r * 1.2 + x * x / 140 + .05); o.rotation.set(0, 0, 0); o.updateMatrix(); hm.setMatrixAt(i, o.matrix);
    });
    hm.frustumCulled = false; S.add(hm);
    /* rows of small ceiling lights */
    const lp: number[] = [];
    for (let z = -.2; z <= 26; z += 2.6) for (let x = -12.6; x <= 12.7; x += 2.1) lp.push(x + (z * 3 % 1), 16.95, z);
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    S.add(new THREE.Points(lg, new THREE.PointsMaterial({ size: .5, map: this.dot, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })));
    this.scene = S; this.cam = cam;
  }

  resize(aspect: number) {
    const c = this.cam; if (!c) return;
    c.aspect = aspect; c.fov = Math.max(54, Math.min(100, 2 * Math.atan(Math.tan(41 * Math.PI / 180) / aspect) * 180 / Math.PI)); c.updateProjectionMatrix();
  }

  private drawCard(c: { kicker?: string; title?: string; sub?: string }) {
    const sg = this.sg;
    sg.fillStyle = '#060508'; sg.fillRect(0, 0, SW, SH);
    const gr = sg.createRadialGradient(SW / 2, SH / 2, 50, SW / 2, SH / 2, SW * .6); gr.addColorStop(0, 'rgba(120,40,110,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, SW, SH);
    sg.textAlign = 'center'; sg.textBaseline = 'middle';
    sg.fillStyle = '#c9b6e6'; sg.font = '700 34px Barlow, sans-serif'; sg.fillText(c.kicker || '', SW / 2, 190);
    sg.shadowColor = '#ff3ea5'; sg.shadowBlur = 30; sg.fillStyle = '#ffe3f3'; sg.font = '120px Pacifico, cursive'; sg.fillText(c.title || '', SW / 2, 320); sg.shadowBlur = 0;
    sg.fillStyle = '#e6dcf2'; sg.font = '600 34px Barlow, sans-serif'; sg.fillText(c.sub || '', SW / 2, 455);
    this.tex.needsUpdate = true;
  }

  private drawFit(src: CanvasImageSource, w: number, h: number) {
    if (!w || !h) return; const sg = this.sg; sg.fillStyle = '#000'; sg.fillRect(0, 0, SW, SH);
    const k = Math.min(SW / w, SH / h), dw = w * k, dh = h * k; sg.drawImage(src, (SW - dw) / 2, (SH - dh) / 2, dw, dh); this.tex.needsUpdate = true;
  }

  stopVideo() { const v = this.video; if (v) { v.pause(); v.removeAttribute('src'); v.load(); this.video = null; } }

  show(i: number) {
    this.stopVideo();
    const list = this.slides(); this.i = (i + list.length) % list.length; const s = list[this.i]; this.t = 0; this.fade = 0;
    this.ui.setCount(list.length > 1 ? `${this.i + 1} / ${list.length}` : '');
    this.ui.setCaption(s.caption || ''); this.ui.setSoundVisible(!s.card && s.type === 'video');
    if (s.card) return this.drawCard(s);
    if (s.type === 'video') {
      this.drawCard({ kicker: 'Loading' });
      const v = document.createElement('video'); v.crossOrigin = 'anonymous'; v.src = s.src; v.playsInline = true; v.muted = this.muted; v.preload = 'auto';
      v.onended = () => { if (this.video === v) this.show(this.i + 1); };
      v.onerror = () => { if (this.video === v) { this.video = null; this.drawCard({ title: 'Oops', sub: "This video couldn't load." }); } };
      this.video = v; v.play().catch(() => { v.muted = this.muted = true; v.play().catch(() => {}); this.ui.setSoundLabel(this.muted); });
      if (!this.playing) v.pause(); this.ui.setSoundLabel(this.muted); return;
    }
    let img = this.cache[s.src]; if (!img) { img = new Image(); img.crossOrigin = 'anonymous'; img.src = s.src; this.cache[s.src] = img; }
    const go = () => { if (this.slides()[this.i] === s) this.drawFit(img, img.naturalWidth, img.naturalHeight); };
    if (img.complete && img.naturalWidth) go();
    else { this.drawCard({ kicker: 'Loading' }); img.onload = go; img.onerror = () => { if (this.slides()[this.i] === s) this.drawCard({ title: 'Oops', sub: "This photo couldn't load." }); }; }
    const nx = list[(this.i + 1) % list.length]; if (nx && !nx.card && nx.type === 'photo' && !this.cache[nx.src]) { const pre = new Image(); pre.crossOrigin = 'anonymous'; pre.src = nx.src; this.cache[nx.src] = pre; }
  }

  togglePlay() {
    this.playing = !this.playing;
    if (this.video) { if (this.playing) this.video.play().catch(() => {}); else this.video.pause(); }
    this.ui.setPlayLabel(this.playing);
  }
  toggleSound() { this.muted = !this.muted; if (this.video) this.video.muted = this.muted; this.ui.setSoundLabel(this.muted); }

  enter() { this.yaw = this.pitch = 0; this.playing = true; this.ui.setPlayLabel(true); this.show(0); }

  look(dx: number, dy: number) {
    this.yaw = Math.max(-.75, Math.min(.75, this.yaw + dx * .003)); this.pitch = Math.max(-.3, Math.min(.35, this.pitch - dy * .003));
  }

  tick(dt: number, t: number, dragging: boolean) {
    const s = this.slides()[this.i];
    this.fade = Math.min(1, this.fade + dt * 2.2); this.mat.color.setScalar(this.fade);
    const v = this.video;
    if (v && v.readyState >= 2) this.drawFit(v, v.videoWidth, v.videoHeight);
    if (this.playing && !v) { this.t += dt; if (this.t > (s.card ? 5.5 : 6)) this.show(this.i + 1); }
    if (!dragging) { this.yaw *= Math.exp(-dt * .8); this.pitch *= Math.exp(-dt * .8); }
    const c = this.cam!; c.position.set(SEAT.x, SEAT.y + Math.sin(t * .9) * .015, SEAT.z);
    c.lookAt(SEAT.x + Math.sin(this.yaw) * 22, 4.8 + this.pitch * 22, SEAT.z - Math.cos(this.yaw) * 22);
  }

  dispose() {
    this.stopVideo();
    this.scene?.traverse(o => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mt = m.material as THREE.Material | undefined; if (mt) mt.dispose(); });
    this.tex?.dispose();
  }
}
