import Phaser from 'phaser';
import { BUILDABLES } from '../sim/constants';
import { Conn, type BuildKind } from '../sim/types';
import { make, OUTLINE, px, shade, type G } from './pixel';

/**
 * Gráficos provisionales de las defensas construidas. Todas usan una textura
 * de 64 px de ancho (una casilla) para que los tramos unidos encajen.
 */


/** Altura máxima (px) de cada defensa: alto de la textura = 32 + H. */
export const DEFENSE_H: Record<BuildKind, number> = {
  barricade: 28,
  metalWall: 38,
  door: 38,
  spikes: 10,
  turret: 34,
  fireTrap: 8,
};

/** Altura de las vallas de las casas (objeto del mapa, no defensa). */
export const FENCE_H = 22;

export function fenceKey(mask: number): string {
  return `obj_fence_${mask}`;
}

export function fenceOrigin(): { x: number; y: number } {
  return { x: 0.5, y: (FENCE_H + 16) / (32 + FENCE_H) };
}

export function defenseOrigin(kind: BuildKind): { x: number; y: number } {
  const H = DEFENSE_H[kind];
  return { x: 0.5, y: (H + 16) / (32 + H) };
}

/** Clave de textura de una defensa según sus vecinos (y si la puerta está abierta). */
export function defenseKey(kind: BuildKind, mask: number, open = false): string {
  switch (kind) {
    case 'barricade':
    case 'metalWall':
      return `def_${kind}_${mask}`;
    case 'door': {
      const alongY = (mask & (Conn.N | Conn.S)) !== 0 && (mask & (Conn.E | Conn.W)) === 0;
      return `def_door_${alongY ? 'y' : 'x'}${open ? '_open' : ''}`;
    }
    default:
      return `def_${kind}`;
  }
}

interface Colors {
  top: number;
  left: number;
  right: number;
}

/**
 * Prisma isométrico dentro de una casilla: (u, v) en 0..1, altura h en px.
 * Se dibujan solo las caras visibles: arriba, sur (izquierda) y este (derecha).
 */
class Painter {
  constructor(
    readonly g: G,
    readonly H: number,
  ) {}

  p(u: number, v: number, z: number): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(32 + (u - v) * 32, this.H + (u + v) * 16 - z);
  }

  prism(u0: number, v0: number, u1: number, v1: number, h: number, c: Colors, z0 = 0): void {
    const { g } = this;
    const zt = z0 + h;
    g.fillStyle(c.right, 1);
    g.fillPoints([this.p(u1, v0, z0), this.p(u1, v1, z0), this.p(u1, v1, zt), this.p(u1, v0, zt)], true);
    g.fillStyle(c.left, 1);
    g.fillPoints([this.p(u0, v1, z0), this.p(u1, v1, z0), this.p(u1, v1, zt), this.p(u0, v1, zt)], true);
    g.fillStyle(c.top, 1);
    g.fillPoints([this.p(u0, v0, zt), this.p(u1, v0, zt), this.p(u1, v1, zt), this.p(u0, v1, zt)], true);
    // Bordes: claro arriba, oscuro abajo.
    g.lineStyle(1, shade(c.top, 1.18), 1);
    g.lineBetween(this.p(u0, v1, zt).x, this.p(u0, v1, zt).y, this.p(u1, v1, zt).x, this.p(u1, v1, zt).y);
    g.lineBetween(this.p(u1, v0, zt).x, this.p(u1, v0, zt).y, this.p(u1, v1, zt).x, this.p(u1, v1, zt).y);
    g.lineStyle(1, OUTLINE, 0.9);
    g.lineBetween(this.p(u0, v1, z0).x, this.p(u0, v1, z0).y, this.p(u1, v1, z0).x, this.p(u1, v1, z0).y);
    g.lineBetween(this.p(u1, v0, z0).x, this.p(u1, v0, z0).y, this.p(u1, v1, z0).x, this.p(u1, v1, z0).y);
  }

  /** Línea horizontal sobre las caras sur y este de un prisma, a la altura z. */
  stripe(u0: number, v0: number, u1: number, v1: number, z: number, left: number, right: number): void {
    const { g } = this;
    g.lineStyle(1, left, 1);
    g.lineBetween(this.p(u0, v1, z).x, this.p(u0, v1, z).y, this.p(u1, v1, z).x, this.p(u1, v1, z).y);
    g.lineStyle(1, right, 1);
    g.lineBetween(this.p(u1, v0, z).x, this.p(u1, v0, z).y, this.p(u1, v1, z).x, this.p(u1, v1, z).y);
  }

  dot(u: number, v: number, z: number, color: number, size = 2): void {
    const q = this.p(u, v, z);
    px(this.g, Math.round(q.x), Math.round(q.y), size, size, color);
  }
}

type Rect = [number, number, number, number];

/** Piezas de un tramo de muro: brazos detrás, poste, brazos delante (orden de pintado). */
function wallPieces(inset: number, mask: number): Rect[] {
  const a = inset;
  const b = 1 - inset;
  const back: Rect[] = [];
  const front: Rect[] = [];
  if (mask & Conn.N) back.push([a, 0, b, a]);
  if (mask & Conn.W) back.push([0, a, a, b]);
  if (mask & Conn.E) front.push([b, a, 1, b]);
  if (mask & Conn.S) front.push([a, b, b, 1]);
  return [...back, [a, a, b, b], ...front];
}

function drawBarricade(g: G, mask: number): void {
  const H = DEFENSE_H.barricade;
  const P = new Painter(g, H);
  const c = { top: 0xd9b07a, left: 0xb98a52, right: 0x9a6e3e };
  const h = 26;
  for (const [u0, v0, u1, v1] of wallPieces(BUILDABLES.barricade.inset, mask)) {
    P.prism(u0, v0, u1, v1, h, c);
    for (let z = 7; z < h; z += 7) P.stripe(u0, v0, u1, v1, z, 0x7a5430, 0x654423);
  }
  // Clavos en el poste.
  const a = BUILDABLES.barricade.inset;
  P.dot(0.5, 1 - a, 10, 0x3a3a3a);
  P.dot(0.5, 1 - a, 18, 0x3a3a3a);
  P.dot(1 - a, 0.5, 14, 0x3a3a3a);
}

function drawMetalWall(g: G, mask: number): void {
  const H = DEFENSE_H.metalWall;
  const P = new Painter(g, H);
  const c = { top: 0xa9b2bd, left: 0x7d8794, right: 0x636c78 };
  const h = 36;
  for (const [u0, v0, u1, v1] of wallPieces(BUILDABLES.metalWall.inset, mask)) {
    P.prism(u0, v0, u1, v1, h, c);
    P.stripe(u0, v0, u1, v1, 12, 0x6c7581, 0x555d68);
    P.stripe(u0, v0, u1, v1, 24, 0x6c7581, 0x555d68);
  }
  const a = BUILDABLES.metalWall.inset;
  for (const z of [6, 18, 30]) {
    P.dot(0.3, 1 - a, z, 0xc8d0da);
    P.dot(0.7, 1 - a, z, 0xc8d0da);
    P.dot(1 - a, 0.5, z, 0x9aa3ae);
  }
}

/** Puerta orientada a lo largo de x (o de y con swap). */
function drawDoor(g: G, alongY: boolean, open: boolean): void {
  const P = new Painter(g, DEFENSE_H.door);
  const post = { top: 0x8a5a3a, left: 0x6f452b, right: 0x5a3722 };
  const panel = { top: 0xc89a5c, left: 0xa87943, right: 0x8a6234 };
  const r = (u0: number, v0: number, u1: number, v1: number): Rect => (alongY ? [v0, u0, v1, u1] : [u0, v0, u1, v1]);
  const a = BUILDABLES.door.inset;
  const pieces: [Rect, number, Colors][] = [
    [r(0, a, 0.14, 1 - a), 36, post],
    [r(0.86, a, 1, 1 - a), 36, post],
  ];
  if (!open) pieces.splice(1, 0, [r(0.14, 0.42, 0.86, 0.58), 30, panel]);
  // Orden de pintado de atrás adelante: por u + v del centro.
  pieces.sort((p, q) => p[0][0] + p[0][1] + p[0][2] + p[0][3] - (q[0][0] + q[0][1] + q[0][2] + q[0][3]));
  for (const [[u0, v0, u1, v1], h, c] of pieces) {
    P.prism(u0, v0, u1, v1, h, c);
    if (c === panel) {
      P.stripe(u0, v0, u1, v1, 8, 0x5a5f6b, 0x4a4f5a);
      P.stripe(u0, v0, u1, v1, 22, 0x5a5f6b, 0x4a4f5a);
    }
  }
  // Umbral en el suelo.
  const [u0, v0, u1, v1] = r(0.14, 0.4, 0.86, 0.6);
  if (open) P.prism(u0, v0, u1, v1, 2, { top: 0x6f452b, left: 0x5a3722, right: 0x4a2d1b });
}

function drawSpikes(g: G): void {
  const P = new Painter(g, DEFENSE_H.spikes);
  P.prism(0.1, 0.1, 0.9, 0.9, 2, { top: 0x6f452b, left: 0x5a3722, right: 0x4a2d1b });
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const q = P.p(0.2 + i * 0.2, 0.2 + j * 0.2, 2);
      const x = Math.round(q.x);
      const y = Math.round(q.y);
      px(g, x - 1, y - 5, 3, 5, 0x8d939c);
      px(g, x, y - 8, 1, 3, 0xd8dde3);
      px(g, x - 1, y, 3, 1, OUTLINE);
    }
  }
}

/** Altura (px) del eje del cañón de la torreta sobre el suelo. */
export const TURRET_GUN_Z = 30;

/** Valla de madera blanca: postes y dos travesaños que se unen con las vecinas. */
function drawFence(g: G, mask: number): void {
  const P = new Painter(g, FENCE_H);
  const c = { top: 0xf2ede0, left: 0xd8d0bd, right: 0xbdb39e };
  const rail = { top: 0xe6dfcc, left: 0xcac1ab, right: 0xaea38c };
  const a = 0.44;
  const b = 0.56;
  const back: Rect[] = [];
  const front: Rect[] = [];
  if (mask & Conn.N) back.push([a, 0, b, a]);
  if (mask & Conn.W) back.push([0, a, a, b]);
  if (mask & Conn.E) front.push([b, a, 1, b]);
  if (mask & Conn.S) front.push([a, b, b, 1]);
  const railsOf = (r: Rect) => {
    P.prism(r[0], r[1], r[2], r[3], 3, rail, 6);
    P.prism(r[0], r[1], r[2], r[3], 3, rail, 14);
  };
  for (const r of back) railsOf(r);
  P.prism(0.38, 0.38, 0.62, 0.62, 20, c);
  for (const r of front) railsOf(r);
}

function drawFireTrap(g: G): void {
  const P = new Painter(g, DEFENSE_H.fireTrap);
  // Placa de metal con rejilla y boquillas.
  P.prism(0.1, 0.1, 0.9, 0.9, 3, { top: 0x5a616b, left: 0x464c55, right: 0x383d45 });
  for (let i = 0; i < 4; i++) {
    const q0 = P.p(0.18 + i * 0.2, 0.15, 3);
    const q1 = P.p(0.18 + i * 0.2, 0.85, 3);
    g.lineStyle(1, 0x2a2e34, 1);
    g.lineBetween(q0.x, q0.y, q1.x, q1.y);
  }
  for (const [u, v] of [
    [0.3, 0.3],
    [0.7, 0.3],
    [0.3, 0.7],
    [0.7, 0.7],
  ]) {
    P.prism(u - 0.06, v - 0.06, u + 0.06, v + 0.06, 4, { top: 0xd9483b, left: 0xa8332a, right: 0x86271f }, 3);
  }
}

function drawTurretBase(g: G): void {
  const P = new Painter(g, DEFENSE_H.turret);
  // Anillo de sacos terreros: dos hileras.
  const bags = { top: 0xc2b083, left: 0xa29066, right: 0x857550 };
  P.prism(0.08, 0.08, 0.92, 0.92, 14, bags);
  P.stripe(0.08, 0.08, 0.92, 0.92, 7, 0x7f714d, 0x6a5e40);
  for (const u of [0.3, 0.52, 0.74]) P.dot(u, 0.92, 4, 0x6a5e40, 1);
  for (const v of [0.3, 0.52, 0.74]) P.dot(0.92, v, 11, 0x5c5137, 1);
  // Pedestal metálico con franja de aviso.
  const steel = { top: 0x6c7581, left: 0x505862, right: 0x3e444d };
  P.prism(0.32, 0.32, 0.68, 0.68, 14, steel, 14);
  P.stripe(0.32, 0.32, 0.68, 0.68, 20, 0xe6c84a, 0xc9ab35);
  P.stripe(0.32, 0.32, 0.68, 0.68, 21, 0x2a2a2a, 0x222222);
}

export function generateDefenseTextures(scene: Phaser.Scene): void {
  for (let mask = 0; mask < 16; mask++) {
    make(scene, defenseKey('barricade', mask), 64, 32 + DEFENSE_H.barricade, (g) => drawBarricade(g, mask));
    make(scene, defenseKey('metalWall', mask), 64, 32 + DEFENSE_H.metalWall, (g) => drawMetalWall(g, mask));
  }
  for (const alongY of [false, true]) {
    for (const open of [false, true]) {
      const mask = alongY ? Conn.N : Conn.E;
      make(scene, defenseKey('door', mask, open), 64, 32 + DEFENSE_H.door, (g) => drawDoor(g, alongY, open));
    }
  }
  make(scene, defenseKey('spikes', 0), 64, 32 + DEFENSE_H.spikes, drawSpikes);
  make(scene, defenseKey('fireTrap', 0), 64, 32 + DEFENSE_H.fireTrap, drawFireTrap);
  for (let mask = 0; mask < 16; mask++) make(scene, fenceKey(mask), 64, 32 + FENCE_H, (g) => drawFence(g, mask));
  make(scene, defenseKey('turret', 0), 64, 32 + DEFENSE_H.turret, drawTurretBase);
  // Cabeza giratoria de la torreta (apunta a la derecha; se rota en el juego).
  make(scene, 'turret_head', 40, 18, (g) => {
    // Cuerpo con visor, cañón largo con bocacha. El eje de giro está en x = 11.
    px(g, 0, 1, 22, 16, OUTLINE);
    px(g, 1, 2, 20, 14, 0x6c7581);
    px(g, 1, 2, 20, 5, 0xa9b2bd);
    px(g, 1, 13, 20, 3, 0x4a515b);
    px(g, 20, 6, 16, 6, OUTLINE);
    px(g, 21, 7, 14, 4, 0x3a3f47);
    px(g, 21, 7, 14, 1, 0x6c7581);
    px(g, 34, 5, 6, 8, OUTLINE);
    px(g, 35, 6, 4, 6, 0x2a2e34);
    px(g, 5, 7, 5, 4, 0xd94c4c);
    px(g, 6, 7, 2, 1, 0xff9a9a);
  });
}
