import { WALL_FURNITURE_BOX } from '../sim/constants';
import Phaser from 'phaser';
import { Rng } from '../sim/rng';
import type { LootKind } from '../sim/types';
import { drawOriented, type IsoPainter, type Orient, PROP_W, propOrigin, propPainter, propSize, tones, type Colors } from './iso-paint';
import { makeHi as make, OUTLINE, shade, type G } from './pixel';

/**
 * Dibujos de los objetos del mapa (vehículos, cajas, muebles, cofres...). Cada
 * uno tiene variantes de color y, los vehículos, de orientación. El cliente
 * elige la variante según la casilla, así que siempre se ve igual.
 */

/** Altura máxima (px) de cada objeto: decide el tamaño de la textura. */
/** Color de tus vehículos. */
const OWN_COLOR = 0x6b7d3a;

export const PROP_H: Partial<Record<LootKind, number>> = {
  car: 22,
  burntCar: 20,
  bus: 34,
  moto: 16,
  crate: 22,
  furniture: 26,
  scrap: 16,
  chest: 20,
  ammoBox: 16,
  pump: 34,
  wardrobe: 32,
  sofa: 20,
  tv: 22,
  shelf: 30,
  machine: 34,
  rubble: 14,
  metalCrate: 20,
  barrel: 22,
  wreck: 30,
  carStack: 30,
  truck: 40,
  bench: 20,
  patrol: 24,
  van: 30,
  hospitalBed: 18,
  medCabinet: 30,
  ambulance: 32,
  tent: 22,
  bed: 16,
  fridge: 36,
  stove: 18,
  counter: 18,
  toilet: 18,
  bathtub: 14,
  washbasin: 24,
  diningTable: 18,
  plant: 26,
  bookshelf: 34,
  desk: 26,
  register: 24,
  booth: 20,
  pew: 18,
  altar: 28,
  dinerSign: 150,
  cellBars: 30,
  armoryDoor: 34,
  gunRack: 30,
  locker: 36,
  noticeBoard: 34,
  punchBag: 44,
  weightBench: 22,
  ownCar: 22,
  ownVan: 30,
  ownTruck: 40,
};

const CAR_COLORS = [0xc8463c, 0x3a6fb0, 0xe8e4da, 0x4e8a4a, 0xd9a23a, 0x5a5f6b];
const MOTO_COLORS = [0x3a6fb0, 0xc8463c, 0x2a2a2a];
const FURNITURE_TYPES = ['cabinet', 'sofa', 'table', 'shelf'] as const;
const SOFA_COLORS = [0x8a4a5a, 0x4a6a8a, 0x6a8a4a];

const GLASS: Colors = { top: 0x5a7fa8, left: 0x2b3a55, right: 0x22304a };
const TYRE: Colors = { top: 0x3a3a40, left: 0x26262b, right: 0x1c1c20 };

/**
 * Convierte coordenadas de vehículo (a: a lo largo, b: a lo ancho) a (u, v)
 * según la orientación. alongU: el vehículo va en el eje u (de noroeste a sureste en pantalla).
 */
/** Tapacubos en la cara de fuera de una rueda del lado que se ve. */
function hub(P: IsoPainter, alongU: boolean, a0: number, a1: number, b1: number, h: number): void {
  const am = (a0 + a1) / 2;
  const ar = (a1 - a0) * 0.3;
  const zc = h / 2;
  const zr = h * 0.28;
  const face = alongU ? P.south.bind(P) : P.east.bind(P);
  face(b1, am - ar, am + ar, zc - zr, zc + zr, 0x8a9098);
  face(b1, am - ar, am + ar * 0.2, zc, zc + zr, 0xb8bec6);
  face(b1, am - ar * 0.35, am + ar * 0.35, zc - zr * 0.35, zc + zr * 0.35, 0x3a3e46);
}

/** Cristales con reflejos: dos franjas claras en diagonal sobre los colores de luna. */
const GLASS_TONES = new Set([0x5a7fa8, 0x2b3a55, 0x22304a, 0x9ac0d8]);
function glassShine(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 250 || !GLASS_TONES.has((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])) continue;
      const k = (((x + y * 2) % 40) + 40) % 40;
      const t = k < 5 ? 0.42 : k > 8 && k < 11 ? 0.25 : 0;
      if (!t) continue;
      d[i] += (190 - d[i]) * t;
      d[i + 1] += (215 - d[i + 1]) * t;
      d[i + 2] += (235 - d[i + 2]) * t;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function axis(alongU: boolean) {
  return (a0: number, b0: number, a1: number, b1: number): [number, number, number, number] =>
    alongU ? [a0, b0, a1, b1] : [b0, a0, b1, a1];
}

function drawCar(g: G, color: number, alongU: boolean, height = PROP_H.car!): void {
  const P = propPainter(g, height);
  const R = axis(alongU);
  const body = tones(color);
  const box = (a0: number, b0: number, a1: number, b1: number, h: number, c: Colors, z0 = 0) => {
    const [u0, v0, u1, v1] = R(a0, b0, a1, b1);
    P.prism(u0, v0, u1, v1, h, c, z0);
  };
  const [su0, sv0, su1, sv1] = R(-0.05, 0.2, 1.05, 0.8);
  P.shadow(su0, sv0, su1, sv1);
  // Ruedas del lado lejano, carrocería, ruedas del lado cercano.
  box(0.1, 0.2, 0.28, 0.3, 7, TYRE);
  box(0.72, 0.2, 0.9, 0.3, 7, TYRE);
  box(-0.05, 0.23, 1.05, 0.77, 9, body, 3);
  { box(0.1, 0.7, 0.28, 0.8, 7, TYRE); hub(P, alongU, 0.1, 0.28, 0.8, 7); }
  { box(0.72, 0.7, 0.9, 0.8, 7, TYRE); hub(P, alongU, 0.72, 0.9, 0.8, 7); }
  // Cabina: lunas oscuras con techo del color del coche.
  box(0.27, 0.27, 0.7, 0.73, 7, { top: body.top, left: GLASS.left, right: GLASS.right }, 12);
  // Montantes de las puertas.
  if (alongU) {
    P.line([0.48, 0.73, 12], [0.48, 0.73, 19], body.left);
    P.east(0.7, 0.27, 0.73, 12, 13, body.right);
  } else {
    P.line([0.73, 0.48, 12], [0.73, 0.48, 19], body.right);
  }
  // Parachoques y rejilla delante, piloto rojo detrás y manilla en la puerta.
  box(1.03, 0.25, 1.09, 0.75, 2, tones(0x44474f), 3);
  if (alongU) {
    P.east(1.05, 0.38, 0.62, 6, 9, 0x2a2c32);
    for (let v = 0.41; v < 0.6; v += 0.05) P.line([1.05, v, 6], [1.05, v, 9], 0x5a5e66, 0.5);
    P.south(0.77, -0.05, 0.03, 8, 11, 0xd03a3a);
    P.south(0.77, 0.36, 0.42, 10, 11, shade(color, 0.6));
    P.south(0.77, 0.56, 0.62, 10, 11, shade(color, 0.6));
  } else {
    P.south(1.05, 0.38, 0.62, 6, 9, 0x2a2c32);
    for (let u = 0.41; u < 0.6; u += 0.05) P.line([u, 1.05, 6], [u, 1.05, 9], 0x5a5e66, 0.5);
    P.east(0.77, -0.05, 0.03, 8, 11, 0xd03a3a);
    P.east(0.77, 0.36, 0.42, 10, 11, shade(color, 0.6));
    P.east(0.77, 0.56, 0.62, 10, 11, shade(color, 0.6));
  }
  // Faros delante (el extremo que se ve) y una franja en el lateral.
  if (alongU) {
    P.dot(1.05, 0.3, 9, 0xfff1b0);
    P.dot(1.05, 0.66, 9, 0xfff1b0);
    P.line([-0.05, 0.77, 7], [1.05, 0.77, 7], shade(color, 0.7));
  } else {
    P.dot(0.3, 1.05, 9, 0xfff1b0);
    P.dot(0.66, 1.05, 9, 0xfff1b0);
    P.line([0.77, -0.05, 7], [0.77, 1.05, 7], shade(color, 0.6));
  }
}

/** Coche quemado: chapa negra y oxidada, sin lunas ni ruedas (sobre las llantas) y hollín. */
function drawBurntCar(g: G, alongU: boolean, seed: number): void {
  const P = propPainter(g, PROP_H.burntCar!);
  const R = axis(alongU);
  const rng = new Rng(seed);
  const box = (a0: number, b0: number, a1: number, b1: number, h: number, c: Colors, z0 = 0) => {
    const [u0, v0, u1, v1] = R(a0, b0, a1, b1);
    P.prism(u0, v0, u1, v1, h, c, z0);
  };
  const [su0, sv0, su1, sv1] = R(-0.1, 0.12, 1.1, 0.88);
  P.shadow(su0, sv0, su1, sv1, 0.45);
  const rim = tones(0x4a4644);
  for (const [a, b] of [[0.12, 0.22], [0.72, 0.22], [0.12, 0.7], [0.72, 0.7]]) box(a, b, a + 0.16, b + 0.08, 4, rim);
  const body = tones(0x3a3532);
  box(-0.05, 0.23, 1.05, 0.77, 8, body, 1);
  // Cabina hueca: marcos negros sin cristales y el techo hundido.
  box(0.27, 0.27, 0.7, 0.73, 5, { top: 0x2a2624, left: 0x141212, right: 0x100e0e }, 9);
  // Manchas de óxido y hollín.
  const rust = [0x7a3a22, 0x8a4a2a, 0x5a2a1a];
  for (let k = 0; k < 7; k++) {
    const a = rng.range(0, 1);
    const z = rng.int(2, 8);
    const c = rng.pick(rust);
    if (alongU) P.dot(a, 0.77, z, c, 2);
    else P.dot(0.77, a, z, c, 2);
  }
  for (let k = 0; k < 5; k++) {
    const [u, v] = R(rng.range(0, 1), rng.range(0.25, 0.75), 0, 0);
    P.dot(u, v, 9, rng.pick([0x1a1816, 0x5a5048, 0x6a3a22]), 2);
  }
}

function drawBus(g: G, alongU: boolean): void {
  const H = PROP_H.bus!;
  const P = propPainter(g, H);
  const R = axis(alongU);
  const yellow = tones(0xe8b830);
  const box = (a0: number, b0: number, a1: number, b1: number, h: number, c: Colors, z0 = 0) => {
    const [u0, v0, u1, v1] = R(a0, b0, a1, b1);
    P.prism(u0, v0, u1, v1, h, c, z0);
  };
  const [su0, sv0, su1, sv1] = R(-0.4, 0.12, 1.4, 0.88);
  P.shadow(su0, sv0, su1, sv1);
  box(-0.2, 0.13, 0.05, 0.22, 9, TYRE);
  box(0.95, 0.13, 1.2, 0.22, 9, TYRE);
  box(-0.4, 0.15, 1.4, 0.85, 28, yellow, 4);
  { box(-0.2, 0.78, 0.05, 0.87, 9, TYRE); hub(P, alongU, -0.2, 0.05, 0.87, 9); }
  { box(0.95, 0.78, 1.2, 0.87, 9, TYRE); hub(P, alongU, 0.95, 1.2, 0.87, 9); }
  // Banda de ventanillas en las dos caras visibles, con montantes.
  const winLo = 18;
  const winHi = 28;
  if (alongU) {
    for (let a = -0.32; a < 1.3; a += 0.24) P.south(0.85, a, a + 0.19, winLo, winHi, GLASS.left);
    P.east(1.4, 0.2, 0.8, winLo - 2, winHi + 1, GLASS.right);
    P.line([-0.4, 0.85, 13], [1.4, 0.85, 13], OUTLINE);
    P.south(0.85, 1.12, 1.3, 5, 16, shade(0xe8b830, 0.6)); // puerta
    P.dot(1.4, 0.24, 10, 0xfff1b0);
    P.dot(1.4, 0.72, 10, 0xfff1b0);
  } else {
    for (let a = -0.32; a < 1.3; a += 0.24) P.east(0.85, a, a + 0.19, winLo, winHi, GLASS.right);
    P.south(1.4, 0.2, 0.8, winLo - 2, winHi + 1, GLASS.left);
    P.line([0.85, -0.4, 13], [0.85, 1.4, 13], OUTLINE);
    P.east(0.85, 1.12, 1.3, 5, 16, shade(0xe8b830, 0.5));
    P.dot(0.24, 1.4, 10, 0xfff1b0);
    P.dot(0.72, 1.4, 10, 0xfff1b0);
  }
  // Rótulo en el techo.
  const [ru0, rv0, ru1, rv1] = R(0.1, 0.35, 0.9, 0.65);
  P.prism(ru0, rv0, ru1, rv1, 1, tones(0xf2d060), H - 2, false);
}

const TRUCK_COLORS = [0xe8e4da, 0xc8463c, 0x3a6fb0, 0x4e8a4a];

/** Camión: cabina delante y remolque largo detrás. */
function drawTruck(g: G, color: number, alongU: boolean): void {
  const H = PROP_H.truck!;
  const P = propPainter(g, H);
  const R = axis(alongU);
  const box = (a0: number, b0: number, a1: number, b1: number, h: number, c: Colors, z0 = 0) => {
    const [u0, v0, u1, v1] = R(a0, b0, a1, b1);
    P.prism(u0, v0, u1, v1, h, c, z0);
  };
  const [su0, sv0, su1, sv1] = R(-0.5, 0.12, 1.5, 0.88);
  P.shadow(su0, sv0, su1, sv1);
  for (const a of [-0.35, 0.05, 1.2]) box(a, 0.13, a + 0.22, 0.22, 9, TYRE);
  // Remolque (caja alta) y cabina (más baja, con luna).
  box(-0.5, 0.14, 0.95, 0.86, 30, tones(color), 5);
  box(1.0, 0.18, 1.5, 0.82, 22, tones(0x5a5f6b), 4);
  box(1.0, 0.18, 1.5, 0.82, 6, { top: 0x5a7fa8, left: GLASS.left, right: GLASS.right }, 17);
  for (const a of [-0.35, 0.05, 1.2]) { box(a, 0.78, a + 0.22, 0.87, 9, TYRE); hub(P, alongU, a, a + 0.22, 0.87, 9); }
  // Franja en el lateral del remolque y faros.
  if (alongU) {
    P.south(0.86, -0.45, 0.9, 12, 15, shade(color, 0.7));
    P.dot(1.5, 0.28, 8, 0xfff1b0);
    P.dot(1.5, 0.72, 8, 0xfff1b0);
  } else {
    P.east(0.86, -0.45, 0.9, 12, 15, shade(color, 0.6));
    P.dot(0.28, 1.5, 8, 0xfff1b0);
    P.dot(0.72, 1.5, 8, 0xfff1b0);
  }
}

/** Coche patrulla: blanco con franja azul y luces en el techo. */
function drawPatrol(g: G, alongU: boolean): void {
  drawCar(g, 0xe8e4da, alongU, PROP_H.patrol!);
  const P = propPainter(g, PROP_H.patrol!);
  const R = axis(alongU);
  const [u0, v0, u1, v1] = R(0.42, 0.34, 0.56, 0.5);
  P.prism(u0, v0, u1, v1, 3, tones(0xd03a3a), 19, false);
  const [w0, x0, w1, x1] = R(0.42, 0.5, 0.56, 0.66);
  P.prism(w0, x0, w1, x1, 3, tones(0x3a6fd0), 19, false);
  if (alongU) P.line([-0.05, 0.77, 8], [1.05, 0.77, 8], 0x2a4a9a);
  else P.line([0.77, -0.05, 8], [0.77, 1.05, 8], 0x2a4a9a);
}

/** Furgón policial: alto, blanco y azul, con rejilla en las ventanillas. */
/** Furgón (el policial por defecto: blanco, franja azul y luz); own: tu furgoneta, sin luz. */
function drawVan(g: G, alongU: boolean, own = false): void {
  const H = PROP_H.van!;
  const P = propPainter(g, H);
  const R = axis(alongU);
  const box = (a0: number, b0: number, a1: number, b1: number, h: number, c: Colors, z0 = 0) => {
    const [u0, v0, u1, v1] = R(a0, b0, a1, b1);
    P.prism(u0, v0, u1, v1, h, c, z0);
  };
  const [su0, sv0, su1, sv1] = R(-0.2, 0.15, 1.2, 0.85);
  P.shadow(su0, sv0, su1, sv1);
  box(0.0, 0.16, 0.2, 0.24, 8, TYRE);
  box(0.8, 0.16, 1.0, 0.24, 8, TYRE);
  box(-0.2, 0.18, 1.2, 0.82, 22, tones(own ? OWN_COLOR : 0xe8e4da), 4);
  { box(0.0, 0.76, 0.2, 0.84, 8, TYRE); hub(P, alongU, 0.0, 0.2, 0.84, 8); }
  { box(0.8, 0.76, 1.0, 0.84, 8, TYRE); hub(P, alongU, 0.8, 1.0, 0.84, 8); }
  if (!own) box(0.4, 0.4, 0.6, 0.6, 3, tones(0x3a6fd0), 26);
  const stripe = own ? [0x4a5a28, 0x3e4c22] : [0x2a4a9a, 0x1f3a7a];
  if (alongU) {
    P.south(0.82, -0.2, 1.2, 10, 14, stripe[0]);
    for (let a = -0.1; a < 0.8; a += 0.25) P.south(0.82, a, a + 0.18, 17, 23, GLASS.left);
    P.east(1.2, 0.25, 0.75, 16, 24, GLASS.right);
  } else {
    P.east(0.82, -0.2, 1.2, 10, 14, stripe[1]);
    for (let a = -0.1; a < 0.8; a += 0.25) P.east(0.82, a, a + 0.18, 17, 23, GLASS.right);
    P.south(1.2, 0.25, 0.75, 16, 24, GLASS.left);
  }
}

/** Ambulancia: furgón blanco, franja roja, cruz verde en el techo y luces. */
function drawAmbulance(g: G, alongU: boolean): void {
  const H = PROP_H.ambulance!;
  const P = propPainter(g, H);
  const R = axis(alongU);
  const box = (a0: number, b0: number, a1: number, b1: number, h: number, c: Colors, z0 = 0) => {
    const [u0, v0, u1, v1] = R(a0, b0, a1, b1);
    P.prism(u0, v0, u1, v1, h, c, z0);
  };
  const [su0, sv0, su1, sv1] = R(-0.25, 0.15, 1.25, 0.85);
  P.shadow(su0, sv0, su1, sv1);
  box(0.0, 0.16, 0.2, 0.24, 8, TYRE);
  box(0.8, 0.16, 1.0, 0.24, 8, TYRE);
  box(-0.25, 0.18, 0.9, 0.82, 24, tones(0xf0eee8), 4); // caja de atrás
  box(0.9, 0.2, 1.25, 0.8, 16, tones(0xf0eee8), 4); // cabina
  { box(0.0, 0.76, 0.2, 0.84, 8, TYRE); hub(P, alongU, 0.0, 0.2, 0.84, 8); }
  { box(0.8, 0.76, 1.0, 0.84, 8, TYRE); hub(P, alongU, 0.8, 1.0, 0.84, 8); }
  box(0.05, 0.4, 0.25, 0.6, 2, tones(0x4ab86a), 28); // cruz en el techo
  box(0.3, 0.45, 0.6, 0.55, 2, tones(0x4ab86a), 28);
  box(0.82, 0.3, 0.9, 0.42, 3, tones(0xd9483b), 28); // luces
  box(0.82, 0.58, 0.9, 0.7, 3, tones(0x3a7ad9), 28);
  if (alongU) {
    P.south(0.82, -0.25, 1.25, 11, 14, 0xd9483b);
    P.south(0.82, 0.2, 0.45, 15, 25, 0x4ab86a);
    P.south(0.82, 0.28, 0.37, 17, 23, 0xf0eee8);
    P.south(0.8, 0.95, 1.2, 12, 19, GLASS.left);
    P.east(1.25, 0.28, 0.72, 11, 19, GLASS.right);
  } else {
    P.east(0.82, -0.25, 1.25, 11, 14, 0xb83a2f);
    P.east(0.82, 0.2, 0.45, 15, 25, 0x3a9a5a);
    P.east(0.82, 0.28, 0.37, 17, 23, 0xd8d6d0);
    P.east(0.8, 0.95, 1.2, 12, 19, GLASS.right);
    P.south(1.25, 0.28, 0.72, 11, 19, GLASS.left);
  }
}

/** Tienda de campaña canadiense: lona verde con la puerta abierta. */
function drawTent(g: G): void {
  const P = propPainter(g, PROP_H.tent!);
  P.shadow(0.06, 0.12, 0.96, 0.92, 0.22);
  const canvas = 0x5a7a4a;
  // Dos faldones inclinados (de la cumbrera a cada lado), en capas.
  for (let k = 0; k <= 10; k++) {
    const t = k / 10;
    const z = 18 * (1 - t);
    P.prism(0.1, 0.5 - 0.4 * t, 0.9, 0.5 - 0.4 * t + 0.02, 1, tones(shade(canvas, 1.08)), z, false);
    P.prism(0.1, 0.5 + 0.4 * t - 0.02, 0.9, 0.5 + 0.4 * t, 1, tones(shade(canvas, 0.86)), z, false);
  }
  P.line([0.1, 0.5, 19], [0.9, 0.5, 19], shade(canvas, 0.6), 2);
  // Puerta abierta en el frente (este).
  P.east(0.9, 0.38, 0.62, 0, 10, 0x2a2e24);
  P.line([0.9, 0.5, 0], [0.9, 0.5, 19], 0x8a6a4a);
}

/** Camilla de hospital: patas de metal, colchón blanco con sábana azul y almohada. */
function drawHospitalBed(g: G): void {
  const P = propPainter(g, PROP_H.hospitalBed!);
  const steel = tones(0xb8c0c8);
  P.shadow(0.1, 0.25, 0.92, 0.78, 0.2);
  for (const [u, v] of [[0.14, 0.3], [0.84, 0.3], [0.14, 0.7], [0.84, 0.7]]) P.prism(u - 0.02, v - 0.02, u + 0.02, v + 0.02, 8, steel);
  P.prism(0.1, 0.27, 0.9, 0.73, 2, steel, 8);
  P.prism(0.12, 0.29, 0.88, 0.71, 3, tones(0xf2f2ee), 10);
  P.prism(0.35, 0.29, 0.88, 0.71, 1, tones(0x7aa8d8), 13); // sábana
  P.prism(0.14, 0.35, 0.3, 0.65, 2, tones(0xffffff), 13); // almohada
  P.prism(0.08, 0.29, 0.12, 0.71, 7, steel, 8); // cabecero
}

/** Vitrina de medicinas: armario blanco con puertas de cristal, frascos y una cruz verde. */
function drawMedCabinet(g: G): void {
  const P = propPainter(g, PROP_H.medCabinet!);
  P.shadow(0.2, 0.3, 0.85, 0.72, 0.2);
  P.prism(0.24, 0.34, 0.8, 0.68, 28, tones(0xe8ecef));
  P.south(0.68, 0.28, 0.76, 6, 26, 0x9ac0d8); // cristal
  P.line([0.52, 0.68, 6], [0.52, 0.68, 26], 0xc8ccd4);
  const jars = [0xd9483b, 0xe6c84a, 0x3a7ad9, 0x4ab86a, 0xf2efe4];
  for (const z of [8, 15, 21]) {
    for (let i = 0; i < 4; i++) P.south(0.68, 0.3 + i * 0.11, 0.36 + i * 0.11, z, z + 4, jars[(i + z) % jars.length]);
  }
  P.east(0.8, 0.44, 0.58, 18, 20, 0x4ab86a); // cruz
  P.east(0.8, 0.49, 0.53, 15, 23, 0x4ab86a);
}

function drawMoto(g: G, color: number, alongU: boolean): void {
  const P = propPainter(g, PROP_H.moto!);
  const R = axis(alongU);
  const c = tones(color);
  const box = (a0: number, b0: number, a1: number, b1: number, h: number, col: Colors, z0 = 0) => {
    const [u0, v0, u1, v1] = R(a0, b0, a1, b1);
    P.prism(u0, v0, u1, v1, h, col, z0);
  };
  const [su0, sv0, su1, sv1] = R(0.1, 0.38, 0.9, 0.62);
  P.shadow(su0, sv0, su1, sv1);
  { box(0.12, 0.45, 0.32, 0.55, 9, TYRE); hub(P, alongU, 0.12, 0.32, 0.55, 9); }
  box(0.25, 0.44, 0.75, 0.56, 4, tones(0x5a5f6b), 5); // chasis
  box(0.48, 0.42, 0.72, 0.58, 4, c, 9); // depósito
  box(0.28, 0.43, 0.5, 0.57, 2, tones(0x2a2a2a), 10); // asiento
  { box(0.68, 0.45, 0.88, 0.55, 9, TYRE); hub(P, alongU, 0.68, 0.88, 0.55, 9); }
  // Manillar.
  const [hu, hv] = alongU ? [0.78, 0.5] : [0.5, 0.78];
  P.line([hu, hv, 9], [hu, hv, 16], OUTLINE, 2);
  if (alongU) P.line([0.78, 0.36, 16], [0.78, 0.64, 16], OUTLINE, 2);
  else P.line([0.36, 0.78, 16], [0.64, 0.78, 16], OUTLINE, 2);
  P.dot(alongU ? 0.9 : 0.5, alongU ? 0.5 : 0.9, 12, 0xfff1b0);
}

function drawCrate(g: G): void {
  const P = propPainter(g, PROP_H.crate!);
  const wood = { top: 0xd2a668, left: 0xb0834a, right: 0x8f6638 };
  P.shadow(0.18, 0.18, 0.86, 0.86);
  P.prism(0.2, 0.2, 0.8, 0.8, 20, wood);
  // Tablas horizontales y cruz de refuerzo en las dos caras.
  for (const z of [7, 14]) P.stripe(0.2, 0.2, 0.8, 0.8, z, 0x7a5430, 0x654423);
  P.line([0.2, 0.8, 1], [0.8, 0.8, 19], 0x8a6234, 2);
  P.line([0.8, 0.2, 1], [0.8, 0.8, 19], 0x6e4a26, 2);
  // Marco de la tapa.
  P.line([0.25, 0.25, 20], [0.75, 0.25, 20], 0xa87943);
  P.line([0.25, 0.25, 20], [0.25, 0.75, 20], 0xa87943);
}

function drawAmmoBox(g: G): void {
  const P = propPainter(g, PROP_H.ammoBox!);
  const olive = { top: 0x8a9752, left: 0x6b773f, right: 0x535d31 };
  P.shadow(0.2, 0.28, 0.86, 0.8);
  P.prism(0.22, 0.3, 0.8, 0.72, 13, olive);
  P.prism(0.2, 0.28, 0.82, 0.74, 3, tones(0x5f6b3a), 13);
  P.south(0.72, 0.3, 0.72, 5, 8, 0xe6c84a);
  P.east(0.8, 0.34, 0.68, 5, 8, 0xc9ad3c);
  P.dot(0.48, 0.5, 17, 0xe6c84a, 3);
  P.dot(0.6, 0.45, 17, 0xb07a3a, 2);
}

function drawScrap(g: G, seed: number): void {
  const P = propPainter(g, PROP_H.scrap!);
  const rng = new Rng(seed);
  P.shadow(0.12, 0.12, 0.9, 0.9, 0.18);
  const rust = [0x8d5a3a, 0x9aa3ae, 0x6c6e73, 0xb0603a, 0x7d8794];
  // Montón de chapas y una rueda vieja.
  const pieces: [number, number, number, number, number, number][] = [];
  for (let i = 0; i < 7; i++) {
    const u = rng.range(0.15, 0.65);
    const v = rng.range(0.15, 0.65);
    pieces.push([u, v, u + rng.range(0.15, 0.3), v + rng.range(0.1, 0.25), rng.int(3, 7), rng.int(0, 6)]);
  }
  pieces.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  for (const [u0, v0, u1, v1, h, z0] of pieces) P.prism(u0, v0, u1, v1, h, tones(rng.pick(rust)), z0);
  P.prism(0.55, 0.6, 0.8, 0.85, 4, TYRE, 0);
  P.dot(0.66, 0.72, 5, 0x5a5f6b, 3);
}

function drawChest(g: G): void {
  const P = propPainter(g, PROP_H.chest!);
  const wood = { top: 0xa8743f, left: 0x8a5a30, right: 0x6e4524 };
  const band = 0x5a5f6b;
  P.shadow(0.18, 0.26, 0.86, 0.82);
  P.prism(0.2, 0.3, 0.8, 0.74, 11, wood);
  // Tapa algo más ancha.
  P.prism(0.18, 0.28, 0.82, 0.76, 6, { top: 0xb88450, left: 0x96643a, right: 0x7a4f2a }, 11);
  for (const u of [0.3, 0.68]) P.south(0.76, u, u + 0.06, 0, 17, band);
  P.east(0.82, 0.38, 0.43, 0, 17, shade(band, 0.8));
  P.east(0.82, 0.62, 0.67, 0, 17, shade(band, 0.8));
  // Cerradura dorada.
  P.south(0.76, 0.46, 0.54, 8, 14, 0xe6c84a);
  P.dot(0.5, 0.76, 10, 0x6e4a26, 1);
}

function drawFurniture(g: G, type: (typeof FURNITURE_TYPES)[number], tint: number): void {
  const P = propPainter(g, PROP_H.furniture!);
  const dark = { top: 0x8a5a3a, left: 0x6f452b, right: 0x5a3722 };
  P.shadow(0.15, 0.15, 0.88, 0.88, 0.18);
  switch (type) {
    case 'cabinet':
      P.prism(0.22, 0.22, 0.8, 0.78, 24, dark);
      P.stripe(0.22, 0.22, 0.8, 0.78, 12, 0x4a2d1b, 0x3e2616);
      P.line([0.51, 0.78, 0], [0.51, 0.78, 24], 0x4a2d1b);
      P.dot(0.45, 0.78, 18, 0xd4b06a);
      P.dot(0.57, 0.78, 18, 0xd4b06a);
      P.dot(0.8, 0.5, 6, 0xb8954f);
      break;
    case 'sofa': {
      const c = tones(tint);
      P.prism(0.15, 0.25, 0.85, 0.75, 9, c);
      P.prism(0.15, 0.25, 0.85, 0.4, 9, tones(shade(tint, 0.9)), 9); // respaldo
      P.prism(0.15, 0.4, 0.27, 0.75, 4, c, 9); // brazos
      P.prism(0.73, 0.4, 0.85, 0.75, 4, c, 9);
      P.line([0.5, 0.75, 9], [0.5, 0.4, 9], shade(tint, 0.7));
      break;
    }
    case 'table':
      for (const [u, v] of [
        [0.2, 0.2],
        [0.72, 0.2],
        [0.2, 0.72],
        [0.72, 0.72],
      ]) {
        P.prism(u, v, u + 0.08, v + 0.08, 12, dark);
      }
      P.prism(0.15, 0.15, 0.85, 0.85, 3, { top: 0xb08050, left: 0x8f6440, right: 0x744f32 }, 12);
      P.prism(0.42, 0.4, 0.55, 0.52, 4, tones(0xd8dde3), 15); // jarrón
      break;
    case 'shelf':
      P.prism(0.25, 0.3, 0.8, 0.62, 26, dark);
      for (const z of [8, 16]) {
        P.south(0.62, 0.28, 0.77, z, z + 6, 0x3e2616);
        for (let i = 0; i < 4; i++) P.south(0.62, 0.3 + i * 0.11, 0.37 + i * 0.11, z, z + 5, [0xc8463c, 0x3a6fb0, 0xe6c84a, 0x4e8a4a][(i + z) % 4]);
      }
      break;
  }
}

function drawPump(g: G): void {
  const P = propPainter(g, PROP_H.pump!);
  P.shadow(0.25, 0.3, 0.8, 0.75);
  P.prism(0.22, 0.28, 0.78, 0.72, 4, tones(0x9a978e)); // isleta
  P.prism(0.32, 0.38, 0.68, 0.62, 26, tones(0xd9483b), 4);
  P.prism(0.3, 0.36, 0.7, 0.64, 3, tones(0xe8e4da), 30);
  // Pantalla, manguera y logotipo.
  P.south(0.62, 0.38, 0.62, 18, 25, 0x22304a);
  P.south(0.62, 0.42, 0.56, 20, 23, 0x7fd99a);
  P.east(0.68, 0.42, 0.58, 8, 14, 0xf0ede4);
  P.line([0.68, 0.5, 16], [0.82, 0.5, 6], OUTLINE, 2);
  P.dot(0.82, 0.5, 6, 0x2a2a2a, 3);
}

// ---- Sitios nuevos donde rebuscar (fase B2)

const WARDROBE_WOOD = [0x8a5a3a, 0xb08050, 0x6a5a4a];

function drawWardrobe(g: G, wood: number): void {
  const P = propPainter(g, PROP_H.wardrobe!);
  const c = tones(wood);
  P.shadow(0.18, 0.25, 0.86, 0.8, 0.2);
  P.prism(0.2, 0.28, 0.82, 0.72, 30, c);
  P.prism(0.18, 0.26, 0.84, 0.74, 2, tones(shade(wood, 0.85)), 30); // cornisa
  // Dos puertas con tiradores y un cajón abajo.
  P.line([0.51, 0.72, 7], [0.51, 0.72, 29], shade(wood, 0.6));
  P.stripe(0.2, 0.28, 0.82, 0.72, 7, shade(wood, 0.6), shade(wood, 0.5));
  P.dot(0.45, 0.72, 18, 0xd4b06a);
  P.dot(0.57, 0.72, 18, 0xd4b06a);
  P.dot(0.5, 0.72, 3, 0xd4b06a);
}

// ---------------------------------------------------------------- casas por dentro

const WHITE = tones(0xeeeee8);
const WOOD = tones(0x9a6a42);
const BLANKETS = [0x4a6a9a, 0x9a4a5a, 0x5a8a5a];

/** Cama: patas y cabecero de madera, colchón, manta de color y almohada. */
function drawBed(g: G, blanket: number): void {
  const P = propPainter(g, PROP_H.bed!);
  P.shadow(0.16, 0.06, 0.84, 0.96, 0.2);
  P.prism(0.06 + 0.12, 0.08, 0.82, 0.94, 5, WOOD);
  P.prism(0.2, 0.1, 0.8, 0.92, 4, WHITE, 5);
  P.prism(0.2, 0.36, 0.8, 0.92, 1.5, tones(blanket), 9); // manta
  P.line([0.2, 0.92, 7], [0.8, 0.92, 7], shade(blanket, 0.7));
  P.prism(0.26, 0.13, 0.74, 0.3, 2, tones(0xffffff), 9); // almohada
  P.prism(0.18, 0.06, 0.82, 0.1, 14, WOOD); // cabecero, contra la pared
}

/** Nevera: alta y blanca, con dos puertas y tiradores. */
function drawFridge(g: G): void {
  const P = propPainter(g, PROP_H.fridge!);
  P.shadow(0.18, 0.2, 0.84, 0.82, 0.22);
  P.prism(0.2, 0.22, 0.8, 0.78, 34, WHITE);
  P.south(0.78, 0.2, 0.8, 21.5, 22.5, 0xb8b8b0); // junta entre puertas
  P.south(0.78, 0.66, 0.7, 24, 31, 0x8a909c); // tiradores
  P.south(0.78, 0.66, 0.7, 12, 19, 0x8a909c);
  P.south(0.78, 0.3, 0.36, 26, 29, 0xd9483b); // imanes
  P.south(0.78, 0.42, 0.46, 15, 17, 0x3a7ad9);
}

/** Cocina de gas: fogones negros encima y horno con cristal. */
function drawStove(g: G): void {
  const P = propPainter(g, PROP_H.stove!);
  P.shadow(0.18, 0.22, 0.86, 0.82, 0.2);
  P.prism(0.2, 0.25, 0.82, 0.78, 16, WHITE);
  P.prism(0.22, 0.27, 0.8, 0.76, 0.5, tones(0x2a2c32), 16);
  for (const [u, v] of [[0.36, 0.4], [0.64, 0.4], [0.36, 0.64], [0.64, 0.64]]) {
    P.poly([[u - 0.07, v - 0.07, 16.6], [u + 0.07, v - 0.07, 16.6], [u + 0.07, v + 0.07, 16.6], [u - 0.07, v + 0.07, 16.6]], 0x4a4e56);
  }
  P.south(0.78, 0.28, 0.74, 3, 11, 0x2a2c32); // horno
  P.south(0.78, 0.32, 0.7, 4.5, 9.5, 0x4a3a2a);
  P.south(0.78, 0.3, 0.72, 12, 13, 0x8a909c); // asa
  for (const u of [0.32, 0.44, 0.56, 0.68]) P.south(0.78, u, u + 0.05, 14, 15.5, 0x2a2c32); // mandos
}

/** Encimera con fregadero: armario de madera, encimera gris, pila y grifo. */
function drawCounter(g: G): void {
  const P = propPainter(g, PROP_H.counter!);
  P.shadow(0.14, 0.22, 0.9, 0.82, 0.2);
  P.prism(0.16, 0.25, 0.86, 0.78, 15, WOOD);
  P.prism(0.14, 0.23, 0.88, 0.8, 1.5, tones(0x9a9e9a), 15);
  P.poly([[0.38, 0.36, 16.6], [0.68, 0.36, 16.6], [0.68, 0.66, 16.6], [0.38, 0.66, 16.6]], 0x6a7a88); // pila
  P.poly([[0.42, 0.4, 16.6], [0.64, 0.4, 16.6], [0.64, 0.62, 16.6], [0.42, 0.62, 16.6]], 0x8aa0b4);
  P.line([0.52, 0.32, 16.5], [0.52, 0.32, 21], 0xc8ccd4, 1); // grifo
  P.line([0.52, 0.32, 21], [0.52, 0.42, 21], 0xc8ccd4, 1);
  P.line([0.5, 0.78, 3], [0.5, 0.78, 13], shade(0x9a6a42, 0.6)); // puertas
  P.dot(0.44, 0.78, 11, 0xd4b06a, 1);
  P.dot(0.56, 0.78, 11, 0xd4b06a, 1);
}

/** Váter: taza blanca con tapa y cisterna detrás. */
function drawToilet(g: G): void {
  const P = propPainter(g, PROP_H.toilet!);
  P.shadow(0.26, 0.3, 0.78, 0.76, 0.18);
  P.prism(0.32, 0.4, 0.66, 0.7, 7, WHITE);
  P.prism(0.3, 0.38, 0.68, 0.74, 1.5, tones(0xf8f8f4), 7); // tapa
  P.prism(0.28, 0.3, 0.7, 0.4, 16, WHITE); // cisterna
  P.dot(0.5, 0.3, 16.5, 0xb8c0c8, 1);
}

/** Bañera: blanca y larga, con agua y grifo. */
function drawBathtub(g: G): void {
  const P = propPainter(g, PROP_H.bathtub!);
  P.shadow(0.06, 0.22, 0.96, 0.82, 0.2);
  P.prism(0.08, 0.25, 0.94, 0.78, 12, WHITE);
  P.poly([[0.14, 0.31, 12.2], [0.88, 0.31, 12.2], [0.88, 0.72, 12.2], [0.14, 0.72, 12.2]], 0xc8ccd0);
  P.poly([[0.17, 0.34, 9], [0.85, 0.34, 9], [0.85, 0.69, 9], [0.17, 0.69, 9]], 0x7ab0d8);
  P.dot(0.11, 0.5, 15, 0xc8ccd4);
}

/** Lavabo con pie y un armarito con espejo encima. */
function drawWashbasin(g: G): void {
  const P = propPainter(g, PROP_H.washbasin!);
  P.shadow(0.28, 0.3, 0.76, 0.72, 0.18);
  P.prism(0.44, 0.44, 0.56, 0.56, 10, WHITE); // pie
  P.prism(0.3, 0.32, 0.74, 0.7, 4, WHITE, 10);
  P.poly([[0.36, 0.38, 14.2], [0.68, 0.38, 14.2], [0.68, 0.64, 14.2], [0.36, 0.64, 14.2]], 0x9ab4c8);
  P.prism(0.3, 0.28, 0.74, 0.34, 9, tones(0xe8e4da), 15); // armarito
  P.south(0.34, 0.33, 0.71, 16, 23, 0xa8c8e0); // espejo
  P.line([0.36, 0.34, 22], [0.44, 0.34, 17], 0xe0f0ff);
}

/** Mesa de comedor con dos sillas. */
function drawDiningTable(g: G): void {
  const P = propPainter(g, PROP_H.diningTable!);
  P.shadow(0.1, 0.2, 0.92, 0.84, 0.2);
  const chair = (u0: number, v0: number) => {
    P.prism(u0, v0, u0 + 0.16, v0 + 0.16, 6, WOOD);
    P.prism(u0, v0, u0 + 0.03, v0 + 0.16, 13, WOOD);
  };
  chair(0.1, 0.42);
  for (const [u, v] of [[0.26, 0.3], [0.74, 0.3], [0.26, 0.7], [0.74, 0.7]]) P.prism(u - 0.025, v - 0.025, u + 0.025, v + 0.025, 10, WOOD);
  P.prism(0.22, 0.26, 0.78, 0.74, 2, tones(0xb07a4a), 10);
  P.poly([[0.42, 0.4, 12.1], [0.58, 0.4, 12.1], [0.58, 0.56, 12.1], [0.42, 0.56, 12.1]], 0xf0ece4); // mantelito
  P.dot(0.5, 0.48, 13, 0xd9483b); // jarrón
  chair(0.8, 0.42);
}

/** Planta en maceta de barro. */
function drawPlant(g: G): void {
  const P = propPainter(g, PROP_H.plant!);
  P.shadow(0.34, 0.36, 0.7, 0.68, 0.2);
  P.prism(0.38, 0.4, 0.62, 0.64, 8, tones(0xb8643a));
  P.prism(0.36, 0.38, 0.64, 0.66, 1.5, tones(0xc87448), 8);
  const leaf = (a: [number, number, number], b: [number, number, number], c: number) => P.line(a, b, c, 2);
  leaf([0.5, 0.52, 9], [0.32, 0.44, 22], 0x3f8538);
  leaf([0.5, 0.52, 9], [0.7, 0.5, 21], 0x3a7535);
  leaf([0.5, 0.52, 9], [0.46, 0.36, 26], 0x58a44a);
  leaf([0.5, 0.52, 9], [0.58, 0.72, 18], 0x4b9444);
  leaf([0.5, 0.52, 9], [0.36, 0.66, 17], 0x58a44a);
}

/** Escritorio con cajonera, pantalla, teclado y papeles. */
function drawDesk(g: G): void {
  const P = propPainter(g, PROP_H.desk!);
  P.shadow(0.1, 0.2, 0.9, 0.74, 0.2);
  P.prism(0.14, 0.26, 0.2, 0.7, 13, WOOD); // pata
  P.prism(0.58, 0.26, 0.86, 0.7, 13, WOOD); // cajonera
  P.south(0.7, 0.6, 0.84, 9, 9.6, 0x6a4a2e);
  P.south(0.7, 0.6, 0.84, 4.5, 5.1, 0x6a4a2e);
  P.dot(0.72, 0.7, 11, 0xd4b06a, 1);
  P.dot(0.72, 0.7, 6.5, 0xd4b06a, 1);
  P.prism(0.1, 0.22, 0.9, 0.74, 2, tones(0xb07a4a), 13); // tablero
  P.prism(0.44, 0.38, 0.52, 0.44, 3, tones(0x3a3a40), 15); // pie de la pantalla
  P.prism(0.3, 0.3, 0.66, 0.36, 10, tones(0x2a2c32), 17); // pantalla
  P.south(0.36, 0.33, 0.63, 18.5, 25.5, 0x3a6a8a);
  P.prism(0.32, 0.5, 0.64, 0.6, 0.8, tones(0xd8d8d0), 15); // teclado
  P.poly([[0.68, 0.48, 15.2], [0.84, 0.48, 15.2], [0.84, 0.66, 15.2], [0.68, 0.66, 15.2]], 0xf4f0e4); // papeles
}

/** Caja registradora sobre un mostrador. */
function drawRegister(g: G): void {
  const P = propPainter(g, PROP_H.register!);
  P.shadow(0.14, 0.22, 0.9, 0.82, 0.2);
  P.prism(0.16, 0.25, 0.86, 0.78, 15, tones(0x7a5a8a));
  P.prism(0.14, 0.23, 0.88, 0.8, 1.5, tones(0xd8d4cc), 15);
  P.prism(0.34, 0.34, 0.66, 0.6, 5, tones(0x5a5f6b), 16.5); // caja
  P.prism(0.36, 0.3, 0.64, 0.36, 5, tones(0x3a3e46), 21.5); // pantalla
  P.south(0.36, 0.4, 0.6, 23, 25.5, 0x6ad48a);
  for (const u of [0.4, 0.48, 0.56]) P.dot(u, 0.48, 21.6, 0xe8e4da, 1); // teclas
  P.south(0.6, 0.36, 0.64, 17, 19, 0x8a909c); // cajón del dinero
}

/** Mesa de cafetería con dos bancos rojos acolchados, uno a cada lado. */
function drawBooth(g: G): void {
  const P = propPainter(g, PROP_H.booth!);
  P.shadow(0.08, 0.04, 0.92, 0.96, 0.2);
  const red = tones(0xc8463c);
  P.prism(0.1, 0.02, 0.9, 0.1, 18, red); // respaldo de atrás
  P.prism(0.1, 0.1, 0.9, 0.28, 8, red);
  P.prism(0.46, 0.44, 0.54, 0.56, 10, tones(0x9aa0a8)); // pie
  P.prism(0.16, 0.34, 0.84, 0.66, 1.5, tones(0xf0ece4), 10); // tablero
  P.line([0.16, 0.66, 10.5], [0.84, 0.66, 10.5], 0xb8bcc4);
  P.dot(0.34, 0.48, 12, 0xd9483b, 2); // kétchup
  P.dot(0.42, 0.5, 12, 0xe6c84a, 2); // mostaza
  P.prism(0.6, 0.44, 0.72, 0.56, 1, tones(0xffffff), 11.5); // plato
  P.prism(0.1, 0.72, 0.9, 0.9, 8, red);
  P.prism(0.1, 0.9, 0.9, 0.98, 18, red); // respaldo de delante
}

/** Banco de iglesia: asiento y respaldo de madera oscura (se mira al altar, al sur). */
function drawPew(g: G): void {
  const P = propPainter(g, PROP_H.pew!);
  P.shadow(0.02, 0.28, 0.98, 0.66, 0.2);
  const wood = tones(0x6a4428);
  P.prism(0.02, 0.28, 0.08, 0.64, 12, wood); // lado
  P.prism(0.02, 0.3, 0.98, 0.36, 17, wood); // respaldo
  P.prism(0.02, 0.36, 0.98, 0.62, 7, wood); // asiento
  P.line([0.02, 0.62, 6.5], [0.98, 0.62, 6.5], shade(0x6a4428, 0.7));
  P.prism(0.92, 0.28, 0.98, 0.64, 12, wood);
}

// ---------------------------------------------------------------- comisaría

/** Una caja a lo largo de un eje: a va a lo largo (u si alongU), b a lo ancho. */
function axisBox(P: IsoPainter, alongU: boolean, a0: number, a1: number, b0: number, b1: number, h: number, c: Colors, z0 = 0): void {
  if (alongU) P.prism(a0, b0, a1, b1, h, c, z0);
  else P.prism(b0, a0, b1, a1, h, c, z0);
}

/** Reja de celda: barrotes entre dos travesaños, con la cerradura en medio. */
function drawCellBars(g: G, alongU: boolean): void {
  const P = propPainter(g, PROP_H.cellBars!);
  const iron = tones(0x4a4f58);
  axisBox(P, alongU, 0, 1, 0.45, 0.55, 2, iron);
  for (let a = 0.07; a < 1; a += 0.143) axisBox(P, alongU, a - 0.02, a + 0.02, 0.48, 0.52, 27, iron, 2);
  axisBox(P, alongU, 0, 1, 0.45, 0.55, 2, iron, 28);
  axisBox(P, alongU, 0.42, 0.58, 0.44, 0.56, 4, tones(0x6a6f78), 13); // cerradura
}

/** Puerta blindada de la armería: verde oliva, franjas de aviso, candado y luz roja. */
function drawArmoryDoor(g: G, alongU: boolean): void {
  const P = propPainter(g, PROP_H.armoryDoor!);
  axisBox(P, alongU, 0, 1, 0.42, 0.58, 34, tones(0x4a5a4a));
  axisBox(P, alongU, 0.08, 0.92, 0.4, 0.6, 30, tones(0x5e6e58), 2);
  const face = (a0: number, a1: number, z0: number, z1: number, color: number) =>
    alongU ? P.south(0.6, a0, a1, z0, z1, color) : P.east(0.6, a0, a1, z0, z1, color);
  for (let k = 0; k < 6; k++) face(0.1 + k * 0.135, 0.17 + k * 0.135, 3, 7, k % 2 ? 0x2a2a2a : 0xe8c040);
  face(0.4, 0.6, 22, 27, 0xd8d4c8); // placa
  face(0.44, 0.56, 13, 18, 0xd4b06a); // candado
  face(0.47, 0.53, 30, 32, 0xe84a3a); // luz
}

/** Armero: panel contra la pared con fusiles en pie sobre un zócalo. */
function drawGunRack(g: G): void {
  const P = propPainter(g, PROP_H.gunRack!);
  P.shadow(0.1, 0.06, 0.9, 0.4, 0.2);
  P.prism(0.1, 0.06, 0.9, 0.16, 30, tones(0x5a4a3a)); // panel
  P.prism(0.1, 0.16, 0.9, 0.36, 4, tones(0x6a6f78)); // zócalo
  for (const u of [0.22, 0.38, 0.54, 0.7]) {
    P.prism(u - 0.035, 0.2, u + 0.035, 0.3, 7, tones(0x7a5432), 4); // culata
    P.line([u, 0.24, 11], [u, 0.2, 27], 0x22252a, 2); // cañón
  }
  P.prism(0.1, 0.06, 0.9, 0.2, 1.5, tones(0x6a6f78), 22); // soporte de arriba
}

// ---------------------------------------------------------------- la base

/** Taquilla metálica: dos puertas con rejillas de ventilación, una con candado. */
function drawLocker(g: G): void {
  const P = propPainter(g, PROP_H.locker!);
  P.shadow(0.16, 0.24, 0.86, 0.78, 0.22);
  P.prism(0.2, 0.28, 0.82, 0.74, 34, tones(0x5a7a6a));
  P.south(0.74, 0.505, 0.515, 1, 33, 0x3a4a42); // junta de las puertas
  for (const u0 of [0.26, 0.56]) for (let k = 0; k < 4; k++) P.south(0.74, u0, u0 + 0.18, 27 - k * 2.4, 27.8 - k * 2.4, 0x3a4a42); // rejillas
  P.dot(0.47, 0.74, 17, 0xd4b06a, 2); // candado
  P.dot(0.55, 0.74, 17, 0xb8c0c8, 1);
}

/** Tablón de los méritos: corcho sobre dos patas con medallas colgadas de sus cintas. */
function drawNoticeBoard(g: G): void {
  const P = propPainter(g, PROP_H.noticeBoard!);
  P.shadow(0.12, 0.42, 0.88, 0.62, 0.18);
  for (const u of [0.18, 0.78]) P.prism(u, 0.48, u + 0.05, 0.54, 30, WOOD);
  P.prism(0.12, 0.46, 0.88, 0.52, 20, tones(0xb88a54), 12); // corcho
  P.prism(0.1, 0.44, 0.9, 0.54, 1.5, WOOD, 32); // marco de arriba
  const face = (u0: number, u1: number, z0: number, z1: number, c: number) => P.south(0.52, u0, u1, z0, z1, c);
  // Medallas: cinta de colores y el disco dorado, plateado o de bronce.
  const medals: [number, number, number, number][] = [
    [0.2, 29, 0xd94c4c, 0xe8c040],
    [0.35, 29, 0x3a7ad9, 0xc8ccd4],
    [0.5, 29, 0x4caf50, 0xc88a4a],
    [0.65, 29, 0xd94c4c, 0xe8c040],
    [0.8, 29, 0x8a4ad9, 0xc8ccd4],
    [0.27, 21, 0x3a7ad9, 0xc88a4a],
    [0.43, 21, 0xe8c040, 0xe8c040],
    [0.58, 21, 0x4caf50, 0xc8ccd4],
    [0.73, 21, 0xd94c4c, 0xc88a4a],
  ];
  for (const [u, z, ribbon, disc] of medals) {
    face(u - 0.025, u + 0.025, z - 3, z, ribbon);
    face(u - 0.035, u + 0.035, z - 6.5, z - 3, disc);
    P.dot(u - 0.01, 0.52, z - 4.5, 0xffffff, 1);
  }
}

/** Saco de boxeo colgado de un soporte. */
function drawPunchBag(g: G): void {
  const P = propPainter(g, PROP_H.punchBag!);
  P.shadow(0.2, 0.2, 0.8, 0.8, 0.2);
  const steel = tones(0x4a4f58);
  P.prism(0.16, 0.16, 0.24, 0.24, 44, steel); // poste
  P.prism(0.16, 0.16, 0.6, 0.24, 2.5, steel, 41); // brazo
  P.prism(0.2, 0.12, 0.3, 0.3, 2, steel); // base
  P.line([0.52, 0.2, 41], [0.52, 0.5, 34], 0x2a2a2a, 1); // cadena
  P.prism(0.4, 0.4, 0.64, 0.64, 24, tones(0xb03a30), 8); // saco
  P.prism(0.4, 0.4, 0.64, 0.64, 2, tones(0x2a2a2a), 28);
  P.prism(0.4, 0.4, 0.64, 0.64, 2, tones(0x2a2a2a), 10);
}

/** Banco de pesas con una barra cargada. */
function drawWeightBench(g: G): void {
  const P = propPainter(g, PROP_H.weightBench!);
  P.shadow(0.1, 0.2, 0.9, 0.8, 0.2);
  const steel = tones(0x6a6f78);
  for (const u of [0.32, 0.68]) P.prism(u - 0.03, 0.45, u + 0.03, 0.55, 8, steel); // patas
  P.prism(0.25, 0.42, 0.75, 0.58, 3, tones(0x2a2e3a), 8); // asiento
  for (const u of [0.2, 0.8]) P.prism(u - 0.02, 0.3, u + 0.02, 0.36, 16, steel); // soportes
  P.prism(0.06, 0.32, 0.94, 0.35, 1.5, tones(0xb8c0c8), 16); // barra
  for (const u of [0.08, 0.86]) P.prism(u, 0.25, u + 0.06, 0.42, 8, tones(0x22252a), 12); // discos
}

/** Altar: mesa de piedra con mantel blanco, velas y una cruz. */
function drawAltar(g: G): void {
  const P = propPainter(g, PROP_H.altar!);
  P.shadow(0.12, 0.26, 0.9, 0.78, 0.22);
  P.prism(0.16, 0.3, 0.84, 0.72, 14, tones(0xc8c0b0));
  P.prism(0.14, 0.28, 0.86, 0.74, 1.5, tones(0xf4f2ec), 14); // mantel
  P.south(0.74, 0.42, 0.58, 6, 15.5, 0xa83a3a); // tira roja
  P.prism(0.47, 0.34, 0.53, 0.4, 13, tones(0xd4b06a), 15.5); // cruz
  P.prism(0.4, 0.34, 0.6, 0.4, 2.5, tones(0xd4b06a), 24);
  for (const u of [0.24, 0.76]) {
    P.prism(u - 0.03, 0.5, u + 0.03, 0.56, 5, tones(0xf4f0e0), 15.5); // vela
    P.dot(u, 0.53, 21.5, 0xffc84a, 1);
  }
}

/** Cartel alto de la cafetería: poste de chapa y un letrero grande con el nombre. */
const SIGN = { u0: -0.25, u1: 1.25, v: 0.54, z0: 104, z1: 146 };
function drawDinerSign(g: G): void {
  const P = propPainter(g, PROP_H.dinerSign!);
  P.shadow(0.3, 0.3, 0.7, 0.7, 0.25);
  P.prism(0.36, 0.36, 0.64, 0.64, 4, tones(0x8a8f98)); // base
  P.prism(0.44, 0.44, 0.56, 0.56, SIGN.z0, tones(0xb8bcc4)); // poste
  P.prism(SIGN.u0, 0.46, SIGN.u1, SIGN.v, SIGN.z1 - SIGN.z0, tones(0xd24a3e), SIGN.z0);
  P.south(SIGN.v, SIGN.u0 + 0.06, SIGN.u1 - 0.06, SIGN.z0 + 3, SIGN.z1 - 3, 0x2a2440);
  // Bombillas alrededor del letrero.
  for (let u = SIGN.u0 + 0.08; u < SIGN.u1 - 0.04; u += 0.12) {
    P.dot(u, SIGN.v, SIGN.z1 - 1.5, 0xffe08a, 1);
    P.dot(u, SIGN.v, SIGN.z0 + 1.5, 0xffe08a, 1);
  }
}

/** El nombre del cartel, escrito sobre la cara que se ve (inclinada como el letrero). */
function signText(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  glassShine(ctx, w, h);
  const H = PROP_H.dinerSign!;
  const hi = w / PROP_W;
  const x0 = PROP_W / 2 + (SIGN.u0 + 0.06 - SIGN.v) * 32;
  const y0 = 24 + H + (SIGN.u0 + 0.06 + SIGN.v) * 16 - (SIGN.z1 - 3);
  const width = (SIGN.u1 - SIGN.u0 - 0.12) * 32;
  ctx.save();
  ctx.setTransform(hi, 0.5 * hi, 0, hi, x0 * hi, y0 * hi);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff7ab8';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText('STARLIGHT', width / 2, 10, width - 4);
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('DINER', width / 2, 24, width - 6);
  ctx.fillStyle = '#7ae0ff';
  ctx.font = 'bold 5px sans-serif';
  ctx.fillText('ABIERTO 24 H', width / 2, 33.5, width - 8);
  ctx.restore();
}

/** Librería de madera con libros de colores. */
function drawBookshelf(g: G): void {
  const P = propPainter(g, PROP_H.bookshelf!);
  P.shadow(0.2, 0.3, 0.86, 0.72, 0.2);
  P.prism(0.24, 0.34, 0.8, 0.66, 32, WOOD);
  const books = [0xd9483b, 0x3a7ad9, 0xe6c84a, 0x5aa84a, 0xe8e4da, 0x8a4a9a, 0x3a3a3a];
  [3, 13, 23].forEach((z, k) => {
    P.south(0.66, 0.27, 0.77, z, z + 8, 0x4a3020);
    for (let i = 0; i < 8; i++) {
      const u = 0.28 + i * 0.06;
      P.south(0.66, u, u + 0.045, z, z + 6 + ((i + k) % 3), books[(i * 3 + k) % books.length]);
    }
  });
}

function drawSofa(g: G, tint: number): void {
  const P = propPainter(g, PROP_H.sofa!);
  const c = tones(tint);
  P.shadow(0.12, 0.25, 0.9, 0.8, 0.2);
  P.prism(0.14, 0.28, 0.86, 0.76, 7, c);
  P.prism(0.14, 0.28, 0.86, 0.42, 9, tones(shade(tint, 0.9)), 7); // respaldo
  P.prism(0.14, 0.42, 0.26, 0.76, 4, c, 7); // brazos
  P.prism(0.74, 0.42, 0.86, 0.76, 4, c, 7);
  P.prism(0.27, 0.43, 0.49, 0.74, 2, tones(shade(tint, 1.1)), 7); // cojines
  P.prism(0.51, 0.43, 0.73, 0.74, 2, tones(shade(tint, 1.1)), 7);
}

function drawTv(g: G): void {
  const P = propPainter(g, PROP_H.tv!);
  const wood = { top: 0x8a5a3a, left: 0x6f452b, right: 0x5a3722 };
  P.shadow(0.2, 0.3, 0.85, 0.75, 0.2);
  P.prism(0.22, 0.32, 0.8, 0.72, 8, wood); // mueble
  P.prism(0.3, 0.42, 0.72, 0.6, 13, tones(0x2a2d36), 8); // tele de tubo
  P.south(0.6, 0.34, 0.68, 10, 19, 0x3a4a5a); // pantalla
  P.south(0.6, 0.38, 0.46, 15, 18, 0x6a8aa8);
  P.line([0.5, 0.5, 21], [0.4, 0.45, 27], 0x8a909c); // antena
  P.line([0.5, 0.5, 21], [0.62, 0.48, 27], 0x8a909c);
}

function drawShelf(g: G): void {
  const P = propPainter(g, PROP_H.shelf!);
  const steel = { top: 0xb8c0c8, left: 0x9aa3ae, right: 0x7a838e };
  P.shadow(0.15, 0.3, 0.9, 0.72, 0.2);
  for (const [u, v] of [[0.16, 0.34], [0.84, 0.34], [0.16, 0.66], [0.84, 0.66]]) P.prism(u - 0.02, v - 0.02, u + 0.02, v + 0.02, 30, steel);
  const goods = [0xd9483b, 0x3a7ad9, 0xe6c84a, 0x5aa84a, 0xe8e4da, 0xd96a9a];
  [2, 11, 20].forEach((z, k) => {
    P.prism(0.14, 0.32, 0.86, 0.68, 2, steel, z);
    for (let i = 0; i < 5; i++) {
      const u = 0.18 + i * 0.13;
      P.prism(u, 0.4, u + 0.09, 0.62, 5 + ((i + k) % 3), tones(goods[(i * 2 + k) % goods.length]), z + 2, false);
    }
  });
}

const MACHINE_COLORS = [0xc8463c, 0x3a6fb0, 0xe8e4da];

function drawMachine(g: G, color: number, kind: number): void {
  const P = propPainter(g, PROP_H.machine!);
  P.shadow(0.2, 0.25, 0.85, 0.8, 0.22);
  if (kind === 0) {
    // Máquina expendedora: alta, con cristal y botones.
    P.prism(0.24, 0.3, 0.78, 0.72, 32, tones(color));
    P.south(0.72, 0.28, 0.6, 10, 29, 0x22304a);
    for (const z of [14, 19, 24]) P.south(0.72, 0.3, 0.58, z, z + 2, [0xe6c84a, 0xd9483b, 0x7fd99a][z % 3]);
    P.south(0.72, 0.64, 0.74, 18, 26, 0x3a3f47);
    P.south(0.72, 0.3, 0.6, 4, 7, 0x1a1c2c);
  } else {
    // Lavadora o máquina de taller: cubo blanco con ojo de buey.
    P.prism(0.24, 0.3, 0.78, 0.72, 20, tones(0xd8dde3));
    P.south(0.72, 0.36, 0.66, 4, 16, 0x5a6a7a);
    P.south(0.72, 0.42, 0.6, 6, 14, 0x8fbaff);
    P.south(0.72, 0.3, 0.74, 17, 19, color);
  }
}

function drawRubble(g: G, seed: number): void {
  const P = propPainter(g, PROP_H.rubble!);
  const rng = new Rng(seed);
  P.shadow(0.08, 0.08, 0.92, 0.92, 0.2);
  const mats = [0xa8553f, 0x8a4535, 0x9a978e, 0x7a7870, 0x8a6234, 0xc8b89a];
  const pieces: [number, number, number, number, number, number][] = [];
  for (let i = 0; i < 9; i++) {
    const u = rng.range(0.1, 0.7);
    const v = rng.range(0.1, 0.7);
    pieces.push([u, v, u + rng.range(0.1, 0.25), v + rng.range(0.08, 0.2), rng.int(2, 5), rng.int(0, 7)]);
  }
  pieces.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  for (const [u0, v0, u1, v1, h, z0] of pieces) P.prism(u0, v0, u1, v1, h, tones(rng.pick(mats)), z0);
  // Una viga de madera atravesada.
  P.prism(0.2, 0.45, 0.85, 0.53, 3, tones(0x7a5232), 6);
}

function drawMetalCrate(g: G): void {
  const P = propPainter(g, PROP_H.metalCrate!);
  const metal = { top: 0x7a8a6a, left: 0x5f6e52, right: 0x4a5640 };
  P.shadow(0.14, 0.24, 0.9, 0.82);
  P.prism(0.16, 0.28, 0.86, 0.76, 16, metal);
  P.prism(0.14, 0.26, 0.88, 0.78, 3, tones(0x6a7a5a), 16);
  // Nervios, esquinas reforzadas y un candado.
  for (const u of [0.3, 0.5, 0.7]) P.south(0.76, u, u + 0.03, 1, 16, 0x4a5640);
  for (const v of [0.4, 0.62]) P.east(0.86, v, v + 0.03, 1, 16, 0x3a4432);
  P.south(0.78, 0.47, 0.55, 9, 14, 0xc9a03a);
  P.dot(0.51, 0.78, 8, 0x3a3f47, 2);
  P.south(0.76, 0.18, 0.82, 4, 5, 0xe6c84a);
}

/** Bidón rojo con franjas amarillas y el símbolo de peligro. */
function drawBarrel(g: G): void {
  const P = propPainter(g, PROP_H.barrel!);
  P.shadow(0.22, 0.22, 0.82, 0.82);
  P.prism(0.28, 0.28, 0.76, 0.76, 20, tones(0xc0392b));
  // Aros y franja de peligro.
  for (const z of [4, 15]) {
    P.south(0.76, 0.28, 0.76, z, z + 1, 0x7a1f18);
    P.east(0.76, 0.28, 0.76, z, z + 1, 0x5a1712);
  }
  P.south(0.76, 0.36, 0.68, 8, 12, 0xe6c84a);
  P.dot(0.52, 0.76, 10, OUTLINE, 2);
  P.prism(0.34, 0.34, 0.44, 0.44, 1, tones(0x3a3a40), 20);
}

/** Mesa de trabajo: tablero de madera con un tornillo de banco y herramientas. */
function drawBench(g: G): void {
  const P = propPainter(g, PROP_H.bench!);
  P.shadow(0.06, 0.18, 0.96, 0.86);
  const leg = tones(0x4a4f5a);
  for (const [u, v] of [[0.1, 0.22], [0.84, 0.22], [0.1, 0.76], [0.84, 0.76]]) P.prism(u, v, u + 0.06, v + 0.06, 10, leg);
  P.prism(0.08, 0.3, 0.92, 0.74, 2, tones(0x8a6a4a), 3);
  P.prism(0.04, 0.18, 0.96, 0.86, 3, tones(0xb08050), 10);
  // Tornillo de banco, caja de herramientas roja y una llave.
  P.prism(0.12, 0.24, 0.26, 0.38, 5, tones(0x5a6a7a), 13);
  P.prism(0.5, 0.5, 0.82, 0.72, 4, tones(0xc0392b), 13);
  P.line([0.32, 0.32, 13.5], [0.46, 0.62, 13.5], 0xc8ccd4);
}

/** Dos coches aplastados uno encima de otro, oxidados. */
function drawWreck(g: G, seed: number): void {
  const P = propPainter(g, PROP_H.wreck!);
  const rng = new Rng(seed);
  P.shadow(0.02, 0.06, 1, 0.96, 0.3);
  const rust = [0x8a4a2a, 0x6a5a4a, 0x7a3a2a, 0x5a6a7a, 0x9a7a3a];
  let z = 0;
  for (let k = 0; k < 3; k++) {
    const off = rng.range(-0.06, 0.06);
    const h = rng.int(7, 9);
    const c = rng.pick(rust);
    P.prism(0.04 + off, 0.1 - off, 0.98 + off, 0.92 - off, h, tones(c), z);
    // Ventanillas aplastadas y manchas de óxido.
    P.south(0.92 - off, 0.25 + off, 0.75 + off, z + 2, z + 4, 0x2b3a55);
    P.dot(rng.range(0.2, 0.8), 0.92 - off, z + rng.int(1, h - 1), shade(c, 0.7), 2);
    z += h;
  }
}

export interface PropLook {
  key: string;
  ox: number;
  oy: number;
}

function look(kind: LootKind, key: string): PropLook {
  const o = propOrigin(PROP_H[kind]!);
  return { key, ox: o.x, oy: o.y };
}

function hash(cx: number, cy: number): number {
  let h = (cx * 73856093) ^ (cy * 19349663);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  return (h ^ (h >>> 15)) >>> 0;
}

/**
 * Textura de un objeto del mapa en (cx, cy). alongU indica si un vehículo va
 * en el eje u; si no se sabe, se decide por la casilla.
 */
/** Muebles que van contra la pared: se giran y se pegan al muro que tengan detrás. */
export const WALL_FURNITURE = new Set<LootKind>(Object.keys(WALL_FURNITURE_BOX) as LootKind[]);

/** Con orient, la versión pegada al muro de ese lado (0 N, 1 O, 2 S, 3 E). */
export function propLook(kind: LootKind, cx: number, cy: number, alongU?: boolean, orient?: Orient): PropLook | null {
  const base = propLookBase(kind, cx, cy, alongU);
  if (!base || orient === undefined || !WALL_FURNITURE.has(kind)) return base;
  return { ...base, key: `${base.key}_o${orient}` };
}

function propLookBase(kind: LootKind, cx: number, cy: number, alongU?: boolean): PropLook | null {
  const h = hash(cx, cy);
  const dir = alongU ?? (h & 1) === 0;
  switch (kind) {
    case 'car':
      return look(kind, `prop_car_${(h >>> 7) % CAR_COLORS.length}_${dir ? 'u' : 'v'}`);
    case 'bus':
      return look(kind, `prop_bus_${dir ? 'u' : 'v'}`);
    case 'burntCar':
      return look(kind, `prop_burntCar_${(h >>> 7) % 2}_${dir ? 'u' : 'v'}`);
    case 'truck':
      return look(kind, `prop_truck_${(h >>> 7) % TRUCK_COLORS.length}_${dir ? 'u' : 'v'}`);
    case 'patrol':
    case 'van':
    case 'ambulance':
      return look(kind, `prop_${kind}_${dir ? 'u' : 'v'}`);
    case 'ownCar':
    case 'ownVan':
    case 'ownTruck':
      return look(kind, `prop_${kind}_${dir ? 'u' : 'v'}`);
    case 'moto':
      return look(kind, `prop_moto_${(h >>> 7) % MOTO_COLORS.length}_${dir ? 'u' : 'v'}`);
    case 'crate':
    case 'ammoBox':
    case 'chest':
    case 'pump':
      return look(kind, `prop_${kind}`);
    case 'scrap':
      return look(kind, `prop_scrap_${h % 3}`);
    case 'furniture':
      return look(kind, `prop_furniture_${h % FURNITURE_TYPES.length}_${(h >>> 3) % SOFA_COLORS.length}`);
    case 'wardrobe':
      return look(kind, `prop_wardrobe_${h % WARDROBE_WOOD.length}`);
    case 'sofa':
      return look(kind, `prop_sofa_${h % SOFA_COLORS.length}`);
    case 'tv':
    case 'shelf':
    case 'metalCrate':
    case 'hospitalBed':
    case 'medCabinet':
    case 'tent':
      return look(kind, `prop_${kind}`);
    case 'bed':
      return look(kind, `prop_bed_${h % BLANKETS.length}`);
    case 'fridge':
    case 'stove':
    case 'counter':
    case 'toilet':
    case 'bathtub':
    case 'washbasin':
    case 'diningTable':
    case 'plant':
    case 'bookshelf':
    case 'desk':
    case 'register':
    case 'booth':
    case 'pew':
    case 'altar':
    case 'dinerSign':
    case 'gunRack':
    case 'locker':
    case 'noticeBoard':
    case 'punchBag':
    case 'weightBench':
      return look(kind, `prop_${kind}`);
    case 'cellBars':
    case 'armoryDoor':
      return look(kind, `prop_${kind}_${dir ? 'u' : 'v'}`);
    case 'machine':
      return look(kind, `prop_machine_${h % 2}_${(h >>> 3) % MACHINE_COLORS.length}`);
    case 'rubble':
      return look(kind, `prop_rubble_${h % 3}`);
    case 'barrel':
      return look(kind, 'prop_barrel');
    case 'bench':
      return look(kind, 'prop_bench');
    case 'wreck':
    case 'carStack':
      return look(kind, `prop_wreck_${h % 3}`);
    default:
      return null;
  }
}

export function generateProps(scene: Phaser.Scene): void {
  const sized = (kind: LootKind, key: string, draw: (g: G) => void) => {
    const s = propSize(PROP_H[kind]!);
    make(scene, key, s.w, s.h, draw, true, true, glassShine);
  };
  // Muebles de pared: el normal (suelto) y uno pegado a cada muro posible, girado.
  const sizedO = (kind: LootKind, key: string, draw: (g: G) => void) => {
    sized(kind, key, draw);
    for (const o of [0, 1, 2, 3] as Orient[]) sized(kind, `${key}_o${o}`, (g) => drawOriented(o, true, () => draw(g)));
  };
  for (const dir of [true, false]) {
    const d = dir ? 'u' : 'v';
    CAR_COLORS.forEach((c, i) => sized('car', `prop_car_${i}_${d}`, (g) => drawCar(g, c, dir)));
    MOTO_COLORS.forEach((c, i) => sized('moto', `prop_moto_${i}_${d}`, (g) => drawMoto(g, c, dir)));
    sized('bus', `prop_bus_${d}`, (g) => drawBus(g, dir));
    for (let i = 0; i < 2; i++) sized('burntCar', `prop_burntCar_${i}_${d}`, (g) => drawBurntCar(g, dir, 77 + i * 13));
    TRUCK_COLORS.forEach((c, i) => sized('truck', `prop_truck_${i}_${d}`, (g) => drawTruck(g, c, dir)));
    sized('patrol', `prop_patrol_${d}`, (g) => drawPatrol(g, dir));
    sized('van', `prop_van_${d}`, (g) => drawVan(g, dir));
    sized('ambulance', `prop_ambulance_${d}`, (g) => drawAmbulance(g, dir));
    // Tus vehículos: verde oliva, para distinguirlos de los del mapa.
    sized('ownCar', `prop_ownCar_${d}`, (g) => drawCar(g, OWN_COLOR, dir, PROP_H.ownCar));
    sized('ownVan', `prop_ownVan_${d}`, (g) => drawVan(g, dir, true));
    sized('ownTruck', `prop_ownTruck_${d}`, (g) => drawTruck(g, OWN_COLOR, dir));
  }
  sized('crate', 'prop_crate', drawCrate);
  sized('ammoBox', 'prop_ammoBox', drawAmmoBox);
  sized('chest', 'prop_chest', drawChest);
  sized('pump', 'prop_pump', drawPump);
  for (let i = 0; i < 3; i++) sized('scrap', `prop_scrap_${i}`, (g) => drawScrap(g, 100 + i * 17));
  WARDROBE_WOOD.forEach((c, i) => sizedO('wardrobe', `prop_wardrobe_${i}`, (g) => drawWardrobe(g, c)));
  SOFA_COLORS.forEach((c, i) => sizedO('sofa', `prop_sofa_${i}`, (g) => drawSofa(g, c)));
  sizedO('tv', 'prop_tv', drawTv);
  sized('shelf', 'prop_shelf', drawShelf);
  sized('metalCrate', 'prop_metalCrate', drawMetalCrate);
  sized('hospitalBed', 'prop_hospitalBed', drawHospitalBed);
  sized('tent', 'prop_tent', drawTent);
  sizedO('medCabinet', 'prop_medCabinet', drawMedCabinet);
  for (let k = 0; k < 2; k++) MACHINE_COLORS.forEach((c, i) => sized('machine', `prop_machine_${k}_${i}`, (g) => drawMachine(g, c, k)));
  for (let i = 0; i < 3; i++) sized('rubble', `prop_rubble_${i}`, (g) => drawRubble(g, 300 + i * 29));
  sized('barrel', 'prop_barrel', drawBarrel);
  BLANKETS.forEach((c, i) => sizedO('bed', `prop_bed_${i}`, (g) => drawBed(g, c)));
  sizedO('fridge', 'prop_fridge', drawFridge);
  sizedO('stove', 'prop_stove', drawStove);
  sizedO('counter', 'prop_counter', drawCounter);
  sizedO('toilet', 'prop_toilet', drawToilet);
  sizedO('bathtub', 'prop_bathtub', drawBathtub);
  sizedO('washbasin', 'prop_washbasin', drawWashbasin);
  sized('diningTable', 'prop_diningTable', drawDiningTable);
  sized('plant', 'prop_plant', drawPlant);
  sizedO('bookshelf', 'prop_bookshelf', drawBookshelf);
  sized('bench', 'prop_bench', drawBench);
  sizedO('desk', 'prop_desk', drawDesk);
  sizedO('register', 'prop_register', drawRegister);
  sized('booth', 'prop_booth', drawBooth);
  sized('pew', 'prop_pew', drawPew);
  sized('altar', 'prop_altar', drawAltar);
  sizedO('gunRack', 'prop_gunRack', drawGunRack);
  sized('locker', 'prop_locker', drawLocker);
  sized('noticeBoard', 'prop_noticeBoard', drawNoticeBoard);
  sized('punchBag', 'prop_punchBag', drawPunchBag);
  sized('weightBench', 'prop_weightBench', drawWeightBench);
  for (const dir of [true, false]) {
    sized('cellBars', `prop_cellBars_${dir ? 'u' : 'v'}`, (g) => drawCellBars(g, dir));
    sized('armoryDoor', `prop_armoryDoor_${dir ? 'u' : 'v'}`, (g) => drawArmoryDoor(g, dir));
  }
  {
    const sz = propSize(PROP_H.dinerSign!);
    make(scene, 'prop_dinerSign', sz.w, sz.h, drawDinerSign, true, true, signText);
  }
  for (let i = 0; i < 3; i++) sized('wreck', `prop_wreck_${i}`, (g) => drawWreck(g, 500 + i * 31));
  FURNITURE_TYPES.forEach((t, i) =>
    SOFA_COLORS.forEach((c, j) => sized('furniture', `prop_furniture_${i}_${j}`, (g) => drawFurniture(g, t, c))),
  );
}

