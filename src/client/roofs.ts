import Phaser from 'phaser';
import { WallStyle, type MapDef, type WallStyleId } from '../sim/map';
import { depthOf, toScreen } from './iso';
import { OUTLINE, shade } from './pixel';
import { WALL_H } from './walls';

/**
 * Tejados de los edificios. Las casas, la iglesia, el granero y la tienda llevan
 * tejado a cuatro aguas; los edificios grandes, azotea plana con pretil. Un
 * tejado se vuelve transparente cuando estás dentro o cerca de una de sus
 * puertas, y semitransparente si estás detrás del edificio.
 */

interface RoofStyle {
  color: number;
  flat: boolean;
}

const ROOF: Record<WallStyleId, RoofStyle> = {
  [WallStyle.Brick]: { color: 0xa8483a, flat: false },
  [WallStyle.Cream]: { color: 0x7a4e36, flat: false },
  [WallStyle.Blue]: { color: 0x4a5a6e, flat: false },
  [WallStyle.Police]: { color: 0x8a8f98, flat: true },
  [WallStyle.Stone]: { color: 0x5a5f6b, flat: false },
  [WallStyle.Market]: { color: 0xb8b4ac, flat: true },
  [WallStyle.Metal]: { color: 0x7d8794, flat: true },
  [WallStyle.Shop]: { color: 0x2f6a3e, flat: false },
  [WallStyle.Flats]: { color: 0x9a948a, flat: true },
  [WallStyle.Hospital]: { color: 0xd8dcdf, flat: true },
  [WallStyle.Diner]: { color: 0xc8463c, flat: true },
  [WallStyle.Ruin]: { color: 0xa8483a, flat: true }, // sin tejado: no es un edificio
};

type P3 = [number, number, number];

interface Roof {
  g: Phaser.GameObjects.Graphics;
  /** Rectángulo exterior del edificio en casillas: x0..x1, y0..y1 (borde incluido). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  doors: { x: number; y: number }[];
  floors: number;
}

/** Separación de profundidad entre plantas: todo lo de una planta se pinta encima de la de abajo. */
export const LEVEL_DEPTH = 10_000;

export class Roofs {
  private readonly roofs: Roof[] = [];

  constructor(scene: Phaser.Scene, map: MapDef) {
    for (const b of map.buildings) {
      const g = scene.add.graphics();
      // Encima de todas las paredes del edificio (de su última planta), por debajo de lo que está más al sur.
      g.setDepth((b.floors - 1) * LEVEL_DEPTH + depthOf(b.r.x1 + 1, b.r.y1 + 1) + 5);
      const style = ROOF[b.style];
      const z = b.floors * WALL_H;
      // Bloque con azotea: su última planta ya es el techo (sin tejado encima).
      if (b.terrace || b.underground) {
        this.roofs.push({ g, x0: b.r.x0, y0: b.r.y0, x1: b.r.x1, y1: b.r.y1, doors: b.doors, floors: b.floors });
        continue;
      }
      if (style.flat) drawFlat(g, b.r.x0, b.r.y0, b.r.x1 + 1, b.r.y1 + 1, style.color, z);
      else drawHip(g, b.r.x0, b.r.y0, b.r.x1 + 1, b.r.y1 + 1, style.color, z);
      if (b.style === WallStyle.Police) drawPoliceRoof(g, b.r.x0, b.r.y0, b.r.x1 + 1, b.r.y1 + 1, z, b.r.x1 - b.r.x0 > 8 && b.windows !== false);
      if (b.chimney) drawChimney(g, b.r.x0, b.r.y0, b.r.x1 + 1, b.r.y1 + 1, style.flat, z);
      this.roofs.push({ g, x0: b.r.x0, y0: b.r.y0, x1: b.r.x1, y1: b.r.y1, doors: b.doors, floors: b.floors });
    }
  }

  /** Estás dentro (o en la puerta) de un edificio de varias plantas: se cortan las de encima. */
  insideTall(px: number, py: number): boolean {
    return this.roofs.some((r) => r.floors > 1 && this.open(r, px, py));
  }

  /**
   * En la calle, detrás de un edificio de varias plantas (al norte o al oeste, donde sus plantas
   * altas te tapan en pantalla): se transparentan, como al entrar.
   */
  behindTall(px: number, py: number, level: number): boolean {
    if (level !== 0) return false;
    return this.roofs.some((r) => {
      if (r.floors < 2 || (px >= r.x0 && py >= r.y0)) return false;
      if (px > r.x1 + 1 || py > r.y1 + 1) return false;
      // Columna de pantalla dentro del edificio y, hacia atrás, tan lejos como su altura.
      const d = px - py;
      if (d < r.x0 - r.y1 - 1.5 || d > r.x1 + 1 - r.y0 + 0.5) return false;
      const reach = r.floors * (WALL_H / 16);
      return px + py > r.x0 + r.y0 - reach;
    });
  }

  private open(r: Roof, px: number, py: number): boolean {
    const inside = px > r.x0 - 0.3 && px < r.x1 + 1.3 && py > r.y0 - 0.3 && py < r.y1 + 1.3;
    return inside || r.doors.some((d) => Math.hypot(d.x + 0.5 - px, d.y + 0.5 - py) < 2.5);
  }

  update(px: number, py: number, level: number, dt: number): void {
    const playerDepth = level * LEVEL_DEPTH + depthOf(px, py);
    for (const r of this.roofs) {
      const inside = px > r.x0 - 0.3 && px < r.x1 + 1.3 && py > r.y0 - 0.3 && py < r.y1 + 1.3;
      const atDoor = level === 0 && r.doors.some((d) => Math.hypot(d.x + 0.5 - px, d.y + 0.5 - py) < 2.5);
      // Detrás del edificio: el jugador queda tapado por el tejado.
      // (Delante ya se pinta por encima del tejado: solo cuenta estar al norte o al oeste.)
      const behind = !inside && playerDepth < r.g.depth && (px < r.x0 || py < r.y0) && px > r.x0 - 3 && py > r.y0 - 3 && px < r.x1 + 2 && py < r.y1 + 2;
      const target = inside || atDoor ? 0 : behind ? 0.45 : 1;
      const a = r.g.alpha + (target - r.g.alpha) * Math.min(1, dt * 10);
      r.g.setAlpha(a);
      r.g.setVisible(a > 0.02);
    }
  }
}

function pt(x: number, y: number, z: number): Phaser.Math.Vector2 {
  const s = toScreen(x, y);
  return new Phaser.Math.Vector2(s.x, s.y - z);
}

function face(g: Phaser.GameObjects.Graphics, pts: P3[], color: number): void {
  g.fillStyle(color, 1);
  g.fillPoints(
    pts.map(([x, y, z]) => pt(x, y, z)),
    true,
  );
}

function edge(g: Phaser.GameObjects.Graphics, a: P3, b: P3, color: number, width = 1): void {
  const pa = pt(...a);
  const pb = pt(...b);
  g.lineStyle(width, color, 1);
  g.lineBetween(pa.x, pa.y, pb.x, pb.y);
}

/** Tejado a cuatro aguas con alero, tejas en las caras que se ven y cumbrera. */
function drawHip(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, color: number, z: number): void {
  const e = 0.25; // alero
  const ax0 = x0 - e;
  const ay0 = y0 - e;
  const ax1 = x1 + e;
  const ay1 = y1 + e;
  const w = ax1 - ax0;
  const d = ay1 - ay0;
  const alongX = w >= d;
  const half = (alongX ? d : w) / 2;
  const rise = Math.min(34, half * 14);
  const zr = z + rise;
  // Cumbrera: a lo largo del lado largo.
  const r0: P3 = alongX ? [ax0 + half, ay0 + half, zr] : [ax0 + half, ay0 + half, zr];
  const r1: P3 = alongX ? [ax1 - half, ay0 + half, zr] : [ax0 + half, ay1 - half, zr];
  const nw: P3 = [ax0, ay0, z];
  const ne: P3 = [ax1, ay0, z];
  const se: P3 = [ax1, ay1, z];
  const sw: P3 = [ax0, ay1, z];
  const dark = shade(color, 0.72);
  const mid = shade(color, 0.86);
  const light = shade(color, 1.08);
  // De atrás adelante: norte, oeste, este, sur.
  if (alongX) {
    face(g, [nw, ne, r1, r0], light);
    face(g, [nw, r0, sw], mid);
    face(g, [ne, se, r1], dark);
    face(g, [sw, se, r1, r0], color);
  } else {
    face(g, [nw, ne, r0], light);
    face(g, [nw, r0, r1, sw], mid);
    face(g, [ne, se, r1, r0], dark);
    face(g, [sw, se, r1], color);
  }
  // Hileras de tejas: líneas paralelas al alero en las caras sur y este.
  const rows = 5;
  for (let i = 1; i < rows; i++) {
    const t = i / rows;
    const lerp = (a: P3, b: P3): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    if (alongX) {
      edge(g, lerp(sw, r0), lerp(se, r1), shade(color, 0.85));
      edge(g, lerp(ne, r1), lerp(se, r1), shade(dark, 0.85));
    } else {
      edge(g, lerp(sw, r1), lerp(se, r1), shade(color, 0.85));
      edge(g, lerp(ne, r0), lerp(se, r1), shade(dark, 0.85));
    }
  }
  edge(g, r0, r1, shade(color, 1.25), 2);
  edge(g, sw, se, OUTLINE);
  edge(g, ne, se, OUTLINE);
  edge(g, se, r1, shade(color, 1.15));
}

/** Azotea plana con pretil, rejilla de ventilación y bordes marcados. */
function drawFlat(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, color: number, z: number): void {
  const p = 0.3; // grosor del pretil
  const top = z + 5;
  // Pretil exterior y suelo de la azotea un poco más bajo.
  face(g, [[x0, y0, top], [x1, y0, top], [x1, y1, top], [x0, y1, top]], shade(color, 1.1));
  face(g, [[x0 + p, y0 + p, z], [x1 - p, y0 + p, z], [x1 - p, y1 - p, z], [x0 + p, y1 - p, z]], shade(color, 0.82));
  // Caras interiores del pretil que se ven (norte y oeste).
  face(g, [[x0 + p, y0 + p, z], [x1 - p, y0 + p, z], [x1 - p, y0 + p, top], [x0 + p, y0 + p, top]], shade(color, 0.95));
  face(g, [[x0 + p, y0 + p, z], [x0 + p, y1 - p, z], [x0 + p, y1 - p, top], [x0 + p, y0 + p, top]], shade(color, 0.9));
  // Caras exteriores del pretil (sur y este) sobre las paredes.
  face(g, [[x0, y1, z], [x1, y1, z], [x1, y1, top], [x0, y1, top]], shade(color, 0.92));
  face(g, [[x1, y0, z], [x1, y1, z], [x1, y1, top], [x1, y0, top]], shade(color, 0.75));
  // Unidad de ventilación.
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const box = (u0: number, v0: number, u1: number, v1: number, h: number, c: number) => {
    face(g, [[u1, v0, z], [u1, v1, z], [u1, v1, z + h], [u1, v0, z + h]], shade(c, 0.75));
    face(g, [[u0, v1, z], [u1, v1, z], [u1, v1, z + h], [u0, v1, z + h]], c);
    face(g, [[u0, v0, z + h], [u1, v0, z + h], [u1, v1, z + h], [u0, v1, z + h]], shade(c, 1.15));
  };
  box(cx - 1, cy - 0.8, cx + 0.6, cy + 0.6, 10, 0x9aa3ae);
  box(cx + 1.2, cy - 1.6, cx + 1.8, cy - 1, 8, 0x6c727b);
  edge(g, [x0, y1, top], [x1, y1, top], shade(color, 1.25));
  edge(g, [x1, y0, top], [x1, y1, top], shade(color, 1.25));
  edge(g, [x0, y1, z], [x1, y1, z], OUTLINE);
  edge(g, [x1, y0, z], [x1, y1, z], OUTLINE);
}

/**
 * Detalles de la azotea de una comisaría: franja azul en el pretil, claraboyas y, en el
 * edificio principal (big), antena de radio con luz roja y parabólica.
 */
function drawPoliceRoof(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, z: number, big: boolean): void {
  const top = z + 5;
  const blue = 0x2f5fa8;
  // Franja azul por fuera del pretil (las caras que se ven).
  face(g, [[x0, y1, top - 3], [x1, y1, top - 3], [x1, y1, top], [x0, y1, top]], blue);
  face(g, [[x1, y0, top - 3], [x1, y1, top - 3], [x1, y1, top], [x1, y0, top]], shade(blue, 0.78));
  const box = (u0: number, v0: number, u1: number, v1: number, h: number, c: number) => {
    face(g, [[u1, v0, z], [u1, v1, z], [u1, v1, z + h], [u1, v0, z + h]], shade(c, 0.75));
    face(g, [[u0, v1, z], [u1, v1, z], [u1, v1, z + h], [u0, v1, z + h]], c);
    face(g, [[u0, v0, z + h], [u1, v0, z + h], [u1, v1, z + h], [u0, v1, z + h]], shade(c, 1.15));
  };
  // Claraboyas en fila: marco claro y cristal azulado con un brillo.
  const n = Math.max(1, Math.floor((x1 - x0 - 3) / 3));
  for (let k = 0; k < n; k++) {
    const u = x0 + 1.6 + k * 3;
    const v = y1 - 2.2;
    box(u, v, u + 1.4, v + 0.9, 3, 0xb8bcc4);
    face(g, [[u + 0.12, v + 0.12, z + 3], [u + 1.28, v + 0.12, z + 3], [u + 1.28, v + 0.78, z + 3], [u + 0.12, v + 0.78, z + 3]], 0x4a6a8e);
    edge(g, [u + 0.3, v + 0.2, z + 3], [u + 0.7, v + 0.6, z + 3], 0x9ac0d8);
  }
  // Aparatos del aire.
  box(x0 + 1.2, y0 + 1.2, x0 + 2.4, y0 + 2.2, 8, 0x9aa3ae);
  box(x0 + 2.8, y0 + 1.3, x0 + 3.6, y0 + 2.1, 6, 0x7d8794);
  if (!big) return;
  // Antena de radio: mástil con tirantes y luz roja arriba.
  const ax = x1 - 2;
  const ay = y0 + 2;
  box(ax - 0.3, ay - 0.3, ax + 0.3, ay + 0.3, 3, 0x6c727b);
  edge(g, [ax, ay, z + 3], [ax, ay, z + 70], 0x3a3c48, 2);
  for (const h of [20, 38, 56]) edge(g, [ax - 0.2, ay, z + h], [ax + 0.2, ay, z + h], 0x3a3c48);
  edge(g, [ax, ay, z + 50], [ax - 1.6, ay, z], 0x5a5e66);
  edge(g, [ax, ay, z + 50], [ax, ay + 1.6, z], 0x5a5e66);
  const tip = pt(ax, ay, z + 72);
  g.fillStyle(0xff3a2a, 1);
  g.fillCircle(tip.x, tip.y, 2);
  // Parabólica mirando al sur.
  const dx = x1 - 3.6;
  const dy = y0 + 3.4;
  box(dx - 0.12, dy - 0.12, dx + 0.12, dy + 0.12, 7, 0x6c727b);
  const c = pt(dx, dy + 0.1, z + 11);
  g.fillStyle(0xd8dcdf, 1);
  g.fillEllipse(c.x, c.y, 16, 12);
  g.fillStyle(0xaab0b8, 1);
  g.fillEllipse(c.x + 1, c.y + 1, 10, 7);
}

/** Chimenea de ladrillo, un poco al noreste del centro, con humo oscuro en la boca. */
function drawChimney(g: Phaser.GameObjects.Graphics, x0: number, y0: number, x1: number, y1: number, flat: boolean, z: number): void {
  const cx = (x0 + x1) / 2 + 0.7;
  const cy = (y0 + y1) / 2 - 0.9;
  // En un tejado a cuatro aguas arranca de la altura del faldón en ese punto.
  let base = z;
  if (!flat) {
    const e = 0.25;
    const half = Math.min(x1 - x0, y1 - y0) / 2 + e;
    const rise = Math.min(34, half * 14);
    const off = Math.max(Math.abs(cx - (x0 + x1) / 2), Math.abs(cy - (y0 + y1) / 2));
    base = z + rise * (1 - off / half) - 2;
  }
  const s = 0.3;
  const top = base + (flat ? 26 : 20);
  const brick = 0x9a4a3a;
  const u0 = cx - s;
  const u1 = cx + s;
  const v0 = cy - s;
  const v1 = cy + s;
  face(g, [[u1, v0, base], [u1, v1, base], [u1, v1, top], [u1, v0, top]], shade(brick, 0.72));
  face(g, [[u0, v1, base], [u1, v1, base], [u1, v1, top], [u0, v1, top]], brick);
  face(g, [[u0 - 0.06, v0 - 0.06, top], [u1 + 0.06, v0 - 0.06, top], [u1 + 0.06, v1 + 0.06, top], [u0 - 0.06, v1 + 0.06, top]], shade(brick, 1.2));
  face(g, [[u0 + 0.1, v0 + 0.1, top], [u1 - 0.1, v0 + 0.1, top], [u1 - 0.1, v1 - 0.1, top], [u0 + 0.1, v1 - 0.1, top]], 0x2a2420);
  // Hiladas de ladrillo en la cara sur.
  for (let h = base + 5; h < top; h += 5) edge(g, [u0, v1, h], [u1, v1, h], shade(brick, 0.8));
  edge(g, [u0, v1, base], [u0, v1, top], OUTLINE);
  edge(g, [u1, v1, base], [u1, v1, top], OUTLINE);
  edge(g, [u1, v0, top], [u1, v0, base], OUTLINE);
}
