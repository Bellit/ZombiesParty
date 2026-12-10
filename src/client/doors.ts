import type Phaser from 'phaser';
import type { DoorState } from '../sim/types';
import { IsoPainter as Painter, type Colors } from './iso-paint';
import { makeHi as make, type G } from './pixel';

/**
 * Puertas de los edificios en las salidas: de madera o de cristal, cerradas, abiertas
 * (la hoja pegada al marco, hacia dentro) o rotas. Una textura de una casilla por estado.
 */

/** Alto de la textura por encima de la casilla (la hoja mide algo menos que el muro). */
const H = 44;
const LEAF_H = 36;

/** Abierta hacia -v (A) o +v (B); con R, la bisagra al otro lado (la segunda hoja de una doble). */
export type DoorLook = 'closed' | 'openA' | 'openB' | 'openAR' | 'openBR' | 'broken';
const LOOKS: DoorLook[] = ['closed', 'openA', 'openB', 'openAR', 'openBR', 'broken'];

export function doorKey(glass: boolean, axis: 'x' | 'y', look: DoorLook): string {
  return `door_${glass ? 'glass' : 'wood'}_${axis}_${look}`;
}

export function doorOrigin(): { x: number; y: number } {
  return { x: 0.5, y: (H + 16) / (32 + H) };
}

/** Cómo se ve ahora una puerta; `inward` es hacia dónde queda el interior (-1 o 1 en el eje que cruza). */
export function doorLook(d: DoorState, inward: number, hingeRight = false): DoorLook {
  if (d.broken) return 'broken';
  if (!d.open) return 'closed';
  return ((inward < 0 ? 'openA' : 'openB') + (hingeRight ? 'R' : '')) as DoorLook;
}

type Rect = [number, number, number, number];

const WOOD: Colors = { top: 0xb07a48, left: 0x93622f, right: 0x744b22 };
const WOOD_DARK = 0x5e3c1c;
const FRAME: Colors = { top: 0x9aa3ad, left: 0x6f7883, right: 0x555d67 };
const GLASS = 0x9fd4ec;

function draw(g: G, glass: boolean, axis: 'x' | 'y', look: DoorLook): void {
  const P = new Painter(g, H);
  // r(): rectángulo en coordenadas de la hoja (u a lo largo del muro, v a través) a casilla.
  const r = (u0: number, v0: number, u1: number, v1: number): Rect => (axis === 'y' ? [v0, u0, v1, u1] : [u0, v0, u1, v1]);
  const prism = (rect: Rect, h: number, c: Colors, z0 = 0) => P.prism(rect[0], rect[1], rect[2], rect[3], h, c, z0);
  const flat = (pts: [number, number][], z: number, color: number, alpha = 1) =>
    P.poly(pts.map(([u, v]) => (axis === 'y' ? [v, u, z] : [u, v, z]) as [number, number, number]), color, alpha);
  // Plano de la hoja: cara vertical en v (cerrada) entre u0 y u1.
  const pane = (v: number, u0: number, u1: number, z0: number, z1: number, color: number, alpha = 1) =>
    P.poly(
      [[u0, v, z0], [u1, v, z0], [u1, v, z1], [u0, v, z1]].map(([u, vv, z]) => (axis === 'y' ? [vv, u, z] : [u, vv, z]) as [number, number, number]),
      color,
      alpha,
    );
  // Hoja girada: plano en u (perpendicular al muro) entre v0 y v1.
  const paneOpen = (u: number, v0: number, v1: number, z0: number, z1: number, color: number, alpha = 1) =>
    P.poly(
      [[u, v0, z0], [u, v1, z0], [u, v1, z1], [u, v0, z1]].map(([uu, v, z]) => (axis === 'y' ? [v, uu, z] : [uu, v, z]) as [number, number, number]),
      color,
      alpha,
    );

  if (!glass) {
    if (look === 'closed') {
      prism(r(0.04, 0.44, 0.96, 0.56), LEAF_H, WOOD);
      // Cuarterones y pomo en las dos caras que se ven.
      for (const v of [0.56]) {
        pane(v, 0.16, 0.46, 6, 16, WOOD_DARK, 0.45);
        pane(v, 0.54, 0.84, 6, 16, WOOD_DARK, 0.45);
        pane(v, 0.16, 0.46, 20, 31, WOOD_DARK, 0.45);
        pane(v, 0.54, 0.84, 20, 31, WOOD_DARK, 0.45);
      }
      const k = axis === 'y' ? P.p(0.56, 0.84, 17) : P.p(0.84, 0.56, 17);
      g.fillStyle(0xe6c84a, 1);
      g.fillRect(Math.round(k.x) - 1, Math.round(k.y) - 1, 2, 2);
      return;
    }
    if (look === 'broken') {
      // Un trozo colgando de la bisagra y tablones por el suelo.
      prism(r(0.04, 0.44, 0.22, 0.56), 26, WOOD);
      flat([[0.3, 0.2], [0.75, 0.28], [0.72, 0.36], [0.27, 0.28]], 1, WOOD.left);
      flat([[0.4, 0.62], [0.9, 0.7], [0.86, 0.78], [0.38, 0.7]], 1, WOOD.right);
      flat([[0.2, 0.75], [0.45, 0.82], [0.44, 0.86], [0.19, 0.8]], 1, WOOD_DARK);
      return;
    }
    // Abierta: la hoja girada hacia dentro, pegada a la bisagra.
    const [v0, v1] = look.startsWith('openA') ? [0.04, 0.5] : [0.5, 0.96];
    const [h0, h1] = look.endsWith('R') ? [0.86, 0.96] : [0.04, 0.14];
    prism(r(h0, v0, h1, v1), LEAF_H, WOOD);
    return;
  }

  // Cristal: marco metálico y la luna azulada (con brillo); rota, quedan picos y trozos por el suelo.
  if (look === 'closed') {
    prism(r(0.02, 0.46, 0.1, 0.54), LEAF_H, FRAME);
    prism(r(0.9, 0.46, 0.98, 0.54), LEAF_H, FRAME);
    pane(0.5, 0.1, 0.9, 2, LEAF_H - 2, GLASS, 0.42);
    prism(r(0.1, 0.46, 0.9, 0.54), 3, FRAME);
    prism(r(0.1, 0.46, 0.9, 0.54), 3, FRAME, LEAF_H - 3);
    // Brillos en diagonal y el tirador.
    const a = (u: number, z: number) => (axis === 'y' ? P.p(0.5, u, z) : P.p(u, 0.5, z));
    g.lineStyle(1, 0xffffff, 0.75);
    let p0 = a(0.22, 12);
    let p1 = a(0.4, 30);
    g.lineBetween(p0.x, p0.y, p1.x, p1.y);
    p0 = a(0.3, 9);
    p1 = a(0.44, 23);
    g.lineBetween(p0.x, p0.y, p1.x, p1.y);
    prism(r(0.74, 0.54, 0.78, 0.58), 14, { top: 0xd8dde3, left: 0xb8c0c8, right: 0x8d939c }, 10);
    return;
  }
  if (look === 'broken') {
    prism(r(0.02, 0.46, 0.1, 0.54), LEAF_H, FRAME);
    prism(r(0.9, 0.46, 0.98, 0.54), LEAF_H, FRAME);
    prism(r(0.1, 0.46, 0.9, 0.54), 3, FRAME);
    prism(r(0.1, 0.46, 0.9, 0.54), 3, FRAME, LEAF_H - 3);
    // Picos de cristal que quedan en el marco.
    const tri = (pts: [number, number][]) =>
      P.poly(pts.map(([u, z]) => (axis === 'y' ? [0.5, u, z] : [u, 0.5, z]) as [number, number, number]), GLASS, 0.55);
    tri([[0.1, 3], [0.24, 3], [0.1, 15]]);
    tri([[0.9, 3], [0.74, 3], [0.9, 11]]);
    tri([[0.1, LEAF_H - 3], [0.3, LEAF_H - 3], [0.1, LEAF_H - 14]]);
    tri([[0.9, LEAF_H - 3], [0.8, LEAF_H - 3], [0.9, LEAF_H - 9]]);
    // Trozos por el suelo, a los dos lados.
    const bits: [number, number][] = [[0.2, 0.2], [0.45, 0.3], [0.7, 0.18], [0.35, 0.72], [0.6, 0.8], [0.82, 0.66], [0.15, 0.62], [0.55, 0.6], [0.5, 0.38]];
    for (const [u, v] of bits) flat([[u, v], [u + 0.07, v + 0.02], [u + 0.03, v + 0.06]], 0, 0xd8f0fa, 0.85);
    return;
  }
  const [v0, v1] = look.startsWith('openA') ? [0.06, 0.5] : [0.5, 0.94];
  const right = look.endsWith('R');
  prism(r(right ? 0.9 : 0.02, v0, right ? 0.98 : 0.1, v1), LEAF_H, FRAME);
  paneOpen(right ? 0.94 : 0.06, v0, v1, 3, LEAF_H - 3, GLASS, 0.42);
}

export function generateDoorTextures(scene: Phaser.Scene): void {
  for (const glass of [false, true]) {
    for (const axis of ['x', 'y'] as const) {
      for (const look of LOOKS) {
        make(scene, doorKey(glass, axis, look), 64, 32 + H, (g) => draw(g, glass, axis, look));
      }
    }
  }
}
