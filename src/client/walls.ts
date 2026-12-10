import type Phaser from 'phaser';
import { WallStyle, type WallStyleId } from '../sim/map';
import { IsoPainter } from './iso-paint';
import { makeHi as make, OUTLINE, shade, type G } from './pixel';

/**
 * Paredes de los edificios. Cada edificio tiene su estilo (ladrillo, yeso,
 * piedra, chapa...) y cada cara visible de una pared puede ser exterior lisa,
 * exterior con ventana o interior (papel pintado), según lo que tenga delante.
 */

export const WALL_H = 44;

/** Qué se ve en una cara: exterior lisa, exterior con ventana o interior. */
export const Face = { Plain: 0, Window: 1, Inside: 2 } as const;
export type FaceId = (typeof Face)[keyof typeof Face];

interface Style {
  top: number;
  south: number;
  east: number;
  /** Papel pintado del interior. */
  inside: number;
  detail?: (P: IsoPainter, face: 'south' | 'east') => void;
}

/** Hiladas de ladrillo o bloques de piedra sobre una cara. */
function courses(rows: number, step: number, color: number, joint: number) {
  return (P: IsoPainter, face: 'south' | 'east') => {
    for (let z = rows; z < WALL_H; z += rows) {
      if (face === 'south') P.line([0, 1, z], [1, 1, z], color);
      else P.line([1, 0, z], [1, 1, z], color);
      const off = (z / rows) % 2 === 0 ? 0 : step / 2;
      for (let t = off; t < 1; t += step) {
        if (face === 'south') P.line([t, 1, z], [t, 1, z - rows], joint);
        else P.line([1, t, z], [1, t, z - rows], joint);
      }
    }
  };
}

function band(z0: number, z1: number, south: number, east: number) {
  return (P: IsoPainter, face: 'south' | 'east') => {
    if (face === 'south') P.south(1, 0, 1, z0, z1, south);
    else P.east(1, 0, 1, z0, z1, east);
  };
}

const STYLES: Record<WallStyleId, Style> = {
  [WallStyle.Brick]: {
    top: 0xc9b48f,
    south: 0xb0745a,
    east: 0x8f5a45,
    inside: 0xd8c8a0,
    detail: courses(6, 0.25, 0x93604b, 0x93604b),
  },
  [WallStyle.Cream]: {
    top: 0x7a4e36,
    south: 0xe3d3a8,
    east: 0xc2b088,
    inside: 0xc8d8b0,
    detail: (P, face) => band(0, 4, 0x9a8a68, 0x7f7152)(P, face),
  },
  [WallStyle.Blue]: {
    top: 0x6a5a4a,
    south: 0x8fb0c8,
    east: 0x6f8fa8,
    inside: 0xe0d0b8,
    detail: (P, face) => {
      // Tablas horizontales de madera pintada.
      for (let z = 5; z < WALL_H; z += 5) {
        if (face === 'south') P.line([0, 1, z], [1, 1, z], 0x7a9ab4);
        else P.line([1, 0, z], [1, 1, z], 0x5c7a92);
      }
    },
  },
  [WallStyle.Police]: {
    top: 0x5a616b,
    south: 0xb8bcc4,
    east: 0x969aa3,
    inside: 0xc8ccd4,
    detail: (P, face) => {
      band(30, 35, 0x2f5fa8, 0x244c88)(P, face);
      band(0, 3, 0x6c727b, 0x5a5f68)(P, face);
    },
  },
  [WallStyle.Hospital]: {
    top: 0x9aa3ae,
    south: 0xeef0f2,
    east: 0xcdd2d8,
    inside: 0xe4ecea,
    detail: (P, face) => {
      band(28, 32, 0x3a9a6a, 0x2f7f57)(P, face);
      band(0, 3, 0x8a929c, 0x737a84)(P, face);
    },
  },
  [WallStyle.Stone]: {
    top: 0x8a8578,
    south: 0xa8a294,
    east: 0x878275,
    inside: 0xd8d0c0,
    detail: courses(9, 0.34, 0x8f897b, 0x7a7568),
  },
  [WallStyle.Market]: {
    top: 0xb0aaa0,
    south: 0xece8e0,
    east: 0xc8c4bc,
    inside: 0xf0ece4,
    detail: (P, face) => band(32, 38, 0xc8463c, 0xa3352d)(P, face),
  },
  [WallStyle.Metal]: {
    top: 0x6c727b,
    south: 0x8d939c,
    east: 0x6c727b,
    inside: 0x9aa0a8,
    detail: (P, face) => {
      // Chapa ondulada: líneas verticales.
      for (let t = 0.06; t < 1; t += 0.12) {
        if (face === 'south') P.line([t, 1, 1], [t, 1, WALL_H - 1], 0x767c85);
        else P.line([1, t, 1], [1, t, WALL_H - 1], 0x5a6068);
      }
    },
  },
  [WallStyle.Diner]: {
    top: 0x9a3a32,
    south: 0xd24a3e,
    east: 0xa8382e,
    inside: 0xf0e8d8,
    // Rojo con una franja blanca y un zócalo de chapa brillante.
    detail: (P, face) => {
      band(30, 36, 0xf4f0e8, 0xd4d0c8)(P, face);
      band(0, 5, 0xc8ccd4, 0x9aa0a8)(P, face);
    },
  },
  [WallStyle.Shop]: {
    top: 0x2f6a3e,
    south: 0xe8e4da,
    east: 0xc4c0b6,
    inside: 0xe8e0cc,
    detail: (P, face) => band(34, 40, 0x2f8a4a, 0x246e3a)(P, face),
  },
  [WallStyle.Flats]: {
    top: 0x8a6a58,
    south: 0xd89a7a,
    east: 0xb47c62,
    inside: 0xe4dcc8,
    // Revoque color salmón con una moldura entre plantas.
    detail: (P, face) => {
      band(0, 3, 0x9a6a54, 0x7e5644)(P, face);
      band(40, 44, 0xece4d4, 0xc8c0b0)(P, face);
    },
  },
  // No se usa: las ruinas se dibujan aparte (drawRuin).
  [WallStyle.Ruin]: { top: 0xa0705a, south: 0xb0745a, east: 0x8f5a45, inside: 0xd8c8a0 },
};

/** Variantes de pared derrumbada (se elige una por casilla). */
export const RUIN_VARIANTS = 4;

/**
 * Trozo de pared derrumbada: ladrillo en una rejilla de 4×4 bloques de alturas
 * distintas, más bajo que una pared entera y con el borde de arriba roto.
 */
function drawRuin(g: G, variant: number): void {
  const P = new IsoPainter(g, WALL_H);
  let seed = 97 + variant * 7919;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const N = 4;
  const hs: number[] = [];
  // Cada variante se inclina hacia un lado (un extremo más entero) y lleva ruido encima.
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const t = variant === 0 ? i : variant === 1 ? N - 1 - i : variant === 2 ? j : N - 1 - j;
      const base = 6 + (t / (N - 1)) * 14;
      hs.push(Math.max(3, Math.round(base + (rnd() - 0.5) * 12)));
    }
  }
  // De atrás adelante para que los bloques delanteros tapen a los de detrás.
  const order: [number, number][] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) order.push([i, j]);
  order.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  const d = 1 / N;
  for (const [i, j] of order) {
    const h = hs[j * N + i];
    const k = 0.9 + rnd() * 0.2;
    const u0 = i * d;
    const v0 = j * d;
    const c = { top: shade(0xa0705a, k), left: shade(0xb0745a, k), right: shade(0x8f5a45, k) };
    P.prism(u0, v0, u0 + d, v0 + d, h, c, 0, false);
    // Hiladas de ladrillo en las caras que se ven.
    for (let z = 5; z < h; z += 5) {
      P.line([u0, v0 + d, z], [u0 + d, v0 + d, z], 0x93604b);
      P.line([u0 + d, v0, z], [u0 + d, v0 + d, z], 0x744838);
    }
    P.line([u0, v0 + d, h], [u0 + d, v0 + d, h], shade(c.top, 1.15));
  }
  // Cascotes al pie.
  for (let n = 0; n < 5; n++) P.dot(0.1 + rnd() * 0.85, 0.92 + rnd() * 0.08, 0, rnd() < 0.5 ? 0x8a7a68 : 0x9a5a45, 2);
  P.line([0, 1, 0], [1, 1, 0], OUTLINE);
  P.line([1, 0, 0], [1, 1, 0], OUTLINE);
}

export function ruinKey(x: number, y: number): string {
  return `ruin_${(x * 7 + y * 13) % RUIN_VARIANTS}`;
}

/** Detalles de una cara (papel pintado, ladrillo, ventana...) sobre el plano 1 del pintor. */
function paintFace(P: IsoPainter, s: Style, face: 'south' | 'east', mode: FaceId): void {
  {
    if (mode === Face.Inside) {
      // Papel pintado a rayas y rodapié.
      const stripe = shade(face === 'south' ? s.inside : shade(s.inside, 0.82), 0.92);
      for (let t = 0.1; t < 1; t += 0.2) {
        if (face === 'south') P.line([t, 1, 4], [t, 1, WALL_H - 2], stripe);
        else P.line([1, t, 4], [1, t, WALL_H - 2], stripe);
      }
      band(0, 4, 0x6f452b, 0x5a3722)(P, face);
      return;
    }
    s.detail?.(P, face);
    if (mode === Face.Window) {
      const glass = face === 'south' ? 0x4a6f98 : 0x3a5a80;
      const frame = 0xf0ede4;
      if (face === 'south') {
        P.south(1, 0.26, 0.74, 14, 34, frame);
        P.south(1, 0.3, 0.7, 16, 32, glass);
        P.line([0.5, 1, 16], [0.5, 1, 32], frame);
        P.line([0.3, 1, 24], [0.7, 1, 24], frame);
        P.line([0.34, 1, 30], [0.44, 1, 20], 0x9ac0e8); // reflejo
        P.south(1, 0.24, 0.76, 12, 14, shade(frame, 0.75)); // alféizar
      } else {
        P.east(1, 0.26, 0.74, 14, 34, shade(frame, 0.85));
        P.east(1, 0.3, 0.7, 16, 32, glass);
        P.line([1, 0.5, 16], [1, 0.5, 32], shade(frame, 0.85));
        P.line([1, 0.3, 24], [1, 0.7, 24], shade(frame, 0.85));
        P.east(1, 0.24, 0.76, 12, 14, shade(frame, 0.65));
      }
    }
  }
}

/** Grosor de los muros finos (igual que en la simulación: de A a B dentro de la casilla). */
const TA = 0.375;
const TB = 0.625;
const N = 1;
const E = 2;
const S = 4;
const W = 8;

/**
 * Muro fino: un tabique de un cuarto de casilla por el centro, con brazos hacia los muros
 * vecinos (mask, bits N E S W). south y east dicen qué se ve en sus caras: los detalles
 * (ladrillo, ventanas, papel pintado) solo en los tramos rectos enteros.
 */
function drawThinWall(g: G, style: WallStyleId, mask: number, south: FaceId, east: FaceId, h = WALL_H): void {
  const s = STYLES[style];
  const P = new IsoPainter(g, WALL_H);
  const col = (mode: FaceId, face: 'south' | 'east') =>
    mode === Face.Inside ? (face === 'south' ? s.inside : shade(s.inside, 0.82)) : face === 'south' ? s.south : s.east;
  const c = { top: s.top, left: col(south, 'south'), right: col(east, 'east') };
  const ew = (mask & (E | W)) !== 0;
  const ns = (mask & (N | S)) !== 0;
  if (ew) {
    if (mask & N) P.prism(TA, 0, TB, TA, h, c);
    P.prism(mask & W ? 0 : TA, TA, mask & E ? 1 : TB, TB, h, c);
    if (mask & S) P.prism(TA, TB, TB, 1, h, c);
  } else {
    P.prism(TA, mask & N ? 0 : TA, TB, mask & S ? 1 : TB, h, c);
  }
  // Detalles en el plano de la cara (el pintor se corre para que su plano 1 caiga en TB); el pretil bajo de una azotea va liso.
  const d = TB - 1;
  if (h === WALL_H && ew && mask & E && mask & W) paintFace(new IsoPainter(g, WALL_H, 32 - d * 32, d * 16), s, 'south', south);
  if (h === WALL_H && ns && mask & N && mask & S) paintFace(new IsoPainter(g, WALL_H, 32 + d * 32, d * 16), s, 'east', east);
  // Remate de arriba.
  const top = shade(s.top, 0.8);
  if (ew) P.line([mask & W ? 0 : TA, TB, h - 1], [mask & E ? 1 : TB, TB, h - 1], top, 0.5);
  if (ns) P.line([TB, mask & N ? 0 : TA, h - 1], [TB, mask & S ? 1 : TB, h - 1], shade(s.top, 0.65), 0.5);
}

export function thinWallKey(style: number, mask: number, south: FaceId, east: FaceId, low = false): string {
  return `thin_${style || WallStyle.Brick}_${mask}_${south}_${east}${low ? '_low' : ''}`;
}

/** Alto del pretil de una azotea. */
export const PARAPET_H = 12;

/** Las texturas de muro fino se hacen al usarlas por primera vez (hay muchas combinaciones). */
export function ensureThinWall(scene: Phaser.Scene, style: number, mask: number, south: FaceId, east: FaceId, low = false): string {
  const key = thinWallKey(style, mask, south, east, low);
  if (!scene.textures.exists(key)) make(scene, key, 64, 32 + WALL_H, (g) => drawThinWall(g, (style || WallStyle.Brick) as WallStyleId, mask, south, east, low ? PARAPET_H : WALL_H));
  return key;
}

export function wallOrigin(): { x: number; y: number } {
  return { x: 0.5, y: (WALL_H + 16) / (32 + WALL_H) };
}

export function generateWalls(scene: Phaser.Scene): void {
  for (let v = 0; v < RUIN_VARIANTS; v++) make(scene, `ruin_${v}`, 64, 32 + WALL_H, (g) => drawRuin(g, v));
  // Felpudo para las puertas.
  make(scene, 'doormat', 64, 32, (g) => {
    const P = new IsoPainter(g, 0);
    P.poly([[0.22, 0.22, 0], [0.78, 0.22, 0], [0.78, 0.78, 0], [0.22, 0.78, 0]], 0x8a4a3a);
    P.poly([[0.3, 0.3, 0], [0.7, 0.3, 0], [0.7, 0.7, 0], [0.3, 0.7, 0]], 0xa85a44);
  });
}
