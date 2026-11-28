/** The rotating round minimap, drawn on a 300×300 canvas each frame. */
import type { Collider } from './collision';
import type { PlacedSection } from './buildings';
import type { Car } from './traffic';
import type { Npc } from './world';
import { PLOTS, ROADS, WALKS_ALL } from './layout';

const MW = 300;

export function drawMini(
  mg: CanvasRenderingContext2D, yaw: number, player: { x: number; z: number; ry: number },
  w: { cols: Collider[]; sections: PlacedSection[]; npcs: Npc[]; cars: Car[] },
) {
  const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw), k = 3.4, px = player.x, pz = player.z;
  mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, MW, MW);
  mg.save(); mg.beginPath(); mg.arc(150, 150, 150, 0, 7); mg.clip();
  mg.fillStyle = '#5f8a4a'; mg.fillRect(0, 0, MW, MW);
  mg.setTransform(rx * k, -fx * k, rz * k, -fz * k, 150 - (rx * px + rz * pz) * k, 150 + (fx * px + fz * pz) * k);
  mg.fillStyle = '#3f8fbf'; mg.fillRect(-400, -400, 342, 800);
  mg.fillStyle = '#ecd29c'; mg.fillRect(-58, -110, 10, 220);
  mg.fillStyle = '#d9d1c6'; WALKS_ALL.forEach(([a, b, c, d]) => mg.fillRect(a, c, b - a, d - c));
  mg.fillStyle = '#2e2d38'; ROADS.forEach(([a, b, c, d]) => mg.fillRect(a, c, b - a, d - c));
  mg.beginPath(); mg.arc(0, 0, 10.5, 0, 7); mg.fill(); mg.fillStyle = '#5f9a46'; mg.beginPath(); mg.arc(0, 0, 5.5, 0, 7); mg.fill();
  mg.fillStyle = '#c9bfb3'; w.cols.forEach(c => { if (c.r === undefined && c.x1 - c.x0 > 3 && c.z1 - c.z0 > 3) mg.fillRect(c.x0, c.z0, c.x1 - c.x0, c.z1 - c.z0); });
  w.sections.forEach(s => { mg.fillStyle = s.color; mg.fillRect(s.x - s.w / 2, s.z - s.d / 2, s.w, s.d); });
  mg.fillStyle = '#c9a776'; PLOTS.forEach(p => mg.fillRect(p.x - 6, p.z - 6, 12, 12));
  mg.lineWidth = .5; mg.strokeStyle = '#fff';
  w.npcs.forEach(n => { mg.fillStyle = '#ff3ea5'; mg.beginPath(); mg.arc(n.d.x, n.d.z, 1.5, 0, 7); mg.fill(); mg.stroke(); });
  mg.fillStyle = '#ffffff'; w.cars.forEach(c => { mg.beginPath(); mg.arc(c.x, c.z, 1, 0, 7); mg.fill(); });
  mg.setTransform(1, 0, 0, 1, 0, 0);
  const ry = player.ry, vx = Math.sin(ry), vz = Math.cos(ry), sx = vx * rx + vz * rz, sy = -(vx * fx + vz * fz);
  mg.translate(150, 150); mg.rotate(Math.atan2(sx, -sy));
  mg.fillStyle = '#fff'; mg.strokeStyle = '#160e26'; mg.lineWidth = 4;
  mg.beginPath(); mg.moveTo(0, -15); mg.lineTo(11, 11); mg.lineTo(0, 5); mg.lineTo(-11, 11); mg.closePath(); mg.stroke(); mg.fill();
  mg.restore();
  const nx = -rz, ny = fz, nl = Math.hypot(nx, ny);
  mg.fillStyle = '#160e26'; mg.beginPath(); mg.arc(150 + nx / nl * 128, 150 + ny / nl * 128, 15, 0, 7); mg.fill();
  mg.fillStyle = '#fff'; mg.font = '800 18px Barlow, sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillText('N', 150 + nx / nl * 128, 151 + ny / nl * 128);
}
