import Phaser from 'phaser';
import { Rng } from '../sim/rng';
import { HI, markHi } from './pixel';

/**
 * Suelos a doble resolución. Todas las baldosas van en una sola textura ('ground') con un
 * fotograma por tipo, y el mapa se pinta con un Blitter dentro de un contenedor a media escala
 * (así no hace falta una imagen enorme del mapa entero a doble resolución).
 *
 * Cada baldosa se pinta píxel a píxel en coordenadas de casilla (u, v de 0 a 1): las juntas de
 * las losas, los tablones o los surcos siguen los ejes del mapa, y el ruido de fondo se repite
 * cada casilla, así que las baldosas casan sin costuras.
 */

/** Tamaño de la baldosa a doble resolución y el margen que se rellena alrededor. */
const TW = 64 * HI;
const TH = 32 * HI;
const PAD = 2;
const FW = TW + PAD * 2;
const FH = TH + PAD * 2;

export const GROUND_TEX = 'ground';

type RGB = [number, number, number];
type Paint = (u: number, v: number, x: number, y: number) => RGB;

const rgb = (c: number): RGB => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a: RGB, f: number): RGB => [a[0] * f, a[1] * f, a[2] * f];

function hash(x: number, y: number, s: number): number {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Ruido suave que se repite en cada casilla (n celdas por lado). */
function noise(u: number, v: number, n: number, seed: number): number {
  const x = u * n;
  const y = v * n;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const w = (a: number) => ((a % n) + n) % n;
  const h = (a: number, b: number) => hash(w(a), w(b), seed);
  const top = h(x0, y0) + (h(x0 + 1, y0) - h(x0, y0)) * sx;
  const bot = h(x0, y0 + 1) + (h(x0 + 1, y0 + 1) - h(x0, y0 + 1)) * sx;
  return top + (bot - top) * sy;
}

/** Grano fino por píxel (de -1 a 1). */
const grain = (x: number, y: number, s: number) => hash(x, y, s) * 2 - 1;
const frac = (a: number) => a - Math.floor(a);

/** Lienzo de una baldosa: se pinta lo de dentro del rombo y luego se añaden detalles. */
class Tile {
  readonly d: Uint8ClampedArray;
  constructor(
    readonly img: ImageData,
    readonly ox: number,
  ) {
    this.d = img.data;
  }

  /** Coordenadas de casilla del centro del píxel (x, y) de la baldosa. */
  static uv(x: number, y: number): [number, number] {
    const a = (x + 0.5 - TW / 2) / (TW / 2);
    const b = (y + 0.5) / (TH / 2);
    return [(b + a) / 2, (b - a) / 2];
  }

  static inside(x: number, y: number): boolean {
    const [u, v] = Tile.uv(x, y);
    return u >= 0 && u < 1 && v >= 0 && v < 1;
  }

  private i(x: number, y: number): number {
    return ((y + PAD) * this.img.width + this.ox + x + PAD) * 4;
  }

  fill(paint: Paint): void {
    for (let y = 0; y < TH; y++) {
      for (let x = 0; x < TW; x++) {
        if (!Tile.inside(x, y)) continue;
        const [u, v] = Tile.uv(x, y);
        const c = paint(u, v, x, y);
        const i = this.i(x, y);
        this.d[i] = c[0];
        this.d[i + 1] = c[1];
        this.d[i + 2] = c[2];
        this.d[i + 3] = 255;
      }
    }
  }

  /** Pinta encima donde toca (con algo de desgaste): para las líneas del suelo. */
  paint(where: (u: number, v: number) => boolean, c: RGB, seed: number): void {
    for (let y = 0; y < TH; y++) {
      for (let x = 0; x < TW; x++) {
        if (!Tile.inside(x, y)) continue;
        const [u, v] = Tile.uv(x, y);
        if (where(u, v)) this.set(x, y, c, hash(x, y, seed) < 0.12 ? 0.45 : 0.9);
      }
    }
  }

  /** Borra lo que no cumple keep (para baldosas a medias). */
  cut(keep: (u: number, v: number) => boolean): void {
    for (let y = 0; y < TH; y++) {
      for (let x = 0; x < TW; x++) {
        if (!Tile.inside(x, y)) continue;
        const [u, v] = Tile.uv(x, y);
        if (!keep(u, v)) this.d[this.i(x, y) + 3] = 0;
      }
    }
  }

  get(x: number, y: number): RGB | null {
    if (x < 0 || y < 0 || x >= TW || y >= TH || !Tile.inside(x, y)) return null;
    const i = this.i(x, y);
    return [this.d[i], this.d[i + 1], this.d[i + 2]];
  }

  /** Un píxel (solo dentro del rombo, para no salirse de la casilla). */
  set(x: number, y: number, c: RGB | number, alpha = 1): void {
    x = Math.round(x);
    y = Math.round(y);
    const cur = this.get(x, y);
    if (!cur) return;
    const col = typeof c === 'number' ? rgb(c) : c;
    const out = alpha >= 1 ? col : mix(cur, col, alpha);
    const i = this.i(x, y);
    this.d[i] = out[0];
    this.d[i + 1] = out[1];
    this.d[i + 2] = out[2];
  }

  /** Oscurece o aclara un píxel. */
  tone(x: number, y: number, f: number): void {
    const cur = this.get(Math.round(x), Math.round(y));
    if (cur) this.set(x, y, mul(cur, f));
  }

  /** Posición en la baldosa de unas coordenadas de casilla. */
  static at(u: number, v: number): [number, number] {
    return [TW / 2 + (u - v) * (TW / 2), (u + v) * (TH / 2)];
  }

  /**
   * Rellena el margen con el color del borde más cercano, para que al suavizar (zoom no entero)
   * no se vean rayas entre baldosas.
   */
  bleed(): void {
    for (let pass = 0; pass < PAD; pass++) {
      const src = new Uint8ClampedArray(this.d);
      for (let y = -PAD; y < TH + PAD; y++) {
        for (let x = -PAD; x < TW + PAD; x++) {
          const i = this.i(x, y);
          if (src[i + 3] > 0) continue;
          for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < -PAD || ny < -PAD || nx >= TW + PAD || ny >= TH + PAD) continue;
            const j = this.i(nx, ny);
            if (src[j + 3] === 0) continue;
            this.d[i] = src[j];
            this.d[i + 1] = src[j + 1];
            this.d[i + 2] = src[j + 2];
            this.d[i + 3] = 255;
            break;
          }
        }
      }
    }
  }
}

// ------------------------------------------------------------------ cada suelo

const GRASS = rgb(0x5d9e4a);

/** Hierba: manchas suaves, briznas y alguna flor. Las manchas son iguales en todas las variantes. */
function grass(t: Tile, seed: number): void {
  const dark = rgb(0x4c8a3c);
  const light = rgb(0x6cae57);
  t.fill((u, v, x, y) => {
    const n = noise(u, v, 3, 7) * 0.65 + noise(u, v, 7, 8) * 0.35;
    const c = n < 0.5 ? mix(dark, GRASS, n * 2) : mix(GRASS, light, (n - 0.5) * 2);
    return mul(c, 1 + grain(x, y, seed) * 0.035);
  });
  const r = new Rng(seed);
  // Briznas: matas de 2 o 3 hojas, con la punta clara y la base oscura.
  for (let k = 0; k < 34; k++) {
    const [x, y] = Tile.at(r.next(), r.next());
    const blades = r.int(2, 3);
    for (let b = 0; b < blades; b++) {
      const bx = x + (b - 1) * 2 + r.int(-1, 1);
      const h = r.int(2, 4);
      const lean = r.pick([-1, 0, 0, 1]);
      t.tone(bx, y + 1, 0.82);
      for (let s = 0; s < h; s++) t.set(bx + (s === h - 1 ? lean : 0), y - s, s === h - 1 ? 0x86c46a : s === 0 ? 0x4a8638 : 0x67a852);
    }
  }
  // Flores (pocas, en 2 de cada 6 variantes).
  if (seed % 3 === 0) {
    for (let k = 0; k < 3; k++) {
      const [x, y] = Tile.at(0.15 + r.next() * 0.7, 0.15 + r.next() * 0.7);
      const c = r.pick([0xf0e070, 0xf4f0e4, 0xe38aa6, 0xb8a4f0]);
      t.set(x, y - 1, c);
      t.set(x - 1, y, c);
      t.set(x + 1, y, c);
      t.set(x, y + 1, c);
      t.set(x, y, 0xf6d040);
      t.tone(x, y + 2, 0.8);
    }
  }
  // Alguna piedrecita.
  for (let k = 0; k < 2; k++) {
    const [x, y] = Tile.at(r.next(), r.next());
    t.set(x, y, 0x9c9a88);
    t.set(x + 1, y, 0x84826f);
    t.tone(x, y + 1, 0.75);
    t.tone(x + 1, y + 1, 0.75);
  }
}

const ROAD = rgb(0x4b4f5c);

function asphaltBase(t: Tile, base: RGB, seed: number): void {
  t.fill((u, v, x, y) => {
    const n = noise(u, v, 4, 21) - 0.5;
    let c = mul(base, 1 + n * 0.1 + grain(x, y, seed) * 0.05);
    // Grava: puntitos claros y oscuros.
    const g = hash(x, y, seed + 1);
    if (g > 0.965) c = mul(c, 1.22);
    else if (g < 0.03) c = mul(c, 0.8);
    return c;
  });
}

/** Grieta: una línea quebrada oscura con un filo claro debajo. */
function crack(t: Tile, r: Rng, len: number): void {
  let [x, y] = Tile.at(0.2 + r.next() * 0.6, 0.2 + r.next() * 0.6);
  let dx = r.pick([-1, 1]);
  for (let s = 0; s < len; s++) {
    t.tone(x, y, 0.6);
    t.tone(x, y + 1, 1.12);
    if (r.next() < 0.3) dx = -dx;
    x += dx;
    if (r.next() < 0.5) y += r.pick([-1, 1]);
    if (r.next() < 0.12) {
      // Ramita.
      t.tone(x + dx, y + 1, 0.7);
      t.tone(x + 2 * dx, y + 2, 0.75);
    }
  }
}

function road(t: Tile, seed: number, line?: 'u' | 'v'): void {
  asphaltBase(t, ROAD, seed);
  const r = new Rng(seed);
  if (seed % 3 === 1) crack(t, r, 26);
  if (seed % 3 === 2) {
    // Bache parcheado.
    const [cx, cy] = Tile.at(0.3 + r.next() * 0.4, 0.3 + r.next() * 0.4);
    for (let y = -4; y <= 4; y++) for (let x = -9; x <= 9; x++) if ((x / 9) ** 2 + (y / 4) ** 2 <= 1) t.set(cx + x, cy + y, mul(ROAD, 0.86 + grain(x, y, 5) * 0.04));
  }
  if (!line) return;
  // Raya amarilla discontinua en el centro, con el borde un poco gastado.
  t.fill((u, v, x, y) => {
    const cur = t.get(x, y)!;
    const across = line === 'u' ? v : u;
    const along = line === 'u' ? u : v;
    if (Math.abs(across - 0.5) < 0.04 && along > 0.18 && along < 0.82) {
      const worn = hash(x, y, 77) < 0.12;
      return worn ? mix(cur, rgb(0xe6c84a), 0.4) : mul(rgb(0xe6c84a), 1 + grain(x, y, 3) * 0.05);
    }
    return cur;
  });
}

/** Acera: losas de 2×2 por casilla, con juntas, bisel claro y algún tono distinto. */
function sidewalk(t: Tile, seed: number): void {
  const base = rgb(0x9a978e);
  t.fill((u, v, x, y) => {
    const su = u * 2;
    const sv = v * 2;
    const fu = frac(su);
    const fv = frac(sv);
    const k = hash(Math.floor(su), Math.floor(sv), seed);
    let c = mul(base, 0.96 + k * 0.08 + grain(x, y, seed) * 0.03);
    if (fu < 0.035 || fv < 0.035) return mul(base, 0.74);
    if (fu < 0.075 || fv < 0.075) c = mul(c, 1.1);
    else if (fu > 0.95 || fv > 0.95) c = mul(c, 0.93);
    return c;
  });
  const r = new Rng(seed);
  if (seed % 2 === 1) crack(t, r, 10);
  // Manchitas de chicle y suciedad.
  for (let k = 0; k < 5; k++) {
    const [x, y] = Tile.at(r.next(), r.next());
    t.tone(x, y, 0.86);
    t.tone(x + 1, y, 0.9);
  }
}

/** Suelo de madera: tablones a lo largo de u, con vetas, juntas y clavos. */
function floor(t: Tile, seed: number): void {
  const base = rgb(0x9c6b43);
  const PL = 5;
  t.fill((u, v, x, y) => {
    const pv = v * PL;
    const k = Math.floor(pv);
    const f = frac(pv);
    if (f < 0.07) return mul(base, 0.62);
    // Cada tablón empieza en un sitio distinto.
    const cut = frac(u + hash(k, 0, seed) * 0.9);
    if (cut < 0.025) return mul(base, 0.66);
    const tone = 0.9 + hash(k, 1, seed) * 0.18;
    const vein = Math.sin(u * 40 + noise(u, v, 4, k + seed) * 7 + k * 3) * 0.5 + 0.5;
    let c = mul(base, tone * (0.95 + vein * 0.07) + grain(x, y, seed) * 0.02);
    if (f < 0.16) c = mul(c, 1.08);
    else if (f > 0.9) c = mul(c, 0.92);
    return c;
  });
  // Clavos junto a las juntas.
  for (let k = 0; k < PL; k++) {
    for (const u of [0.1, 0.9]) {
      const [x, y] = Tile.at(u, (k + 0.5) / PL);
      t.set(x, y, 0x5e3f26);
    }
  }
}

/** Asfalto de aparcamiento: más claro y con manchas de aceite. */
function asphalt(t: Tile, seed: number): void {
  const base = rgb(0x5b5e66);
  asphaltBase(t, base, seed);
  const r = new Rng(seed);
  if (seed % 3 === 0) return;
  if (seed % 3 === 1) {
    const [cx, cy] = Tile.at(0.3 + r.next() * 0.4, 0.3 + r.next() * 0.4);
    for (let y = -6; y <= 6; y++) {
      for (let x = -12; x <= 12; x++) {
        const d = (x / 12) ** 2 + (y / 6) ** 2 + (noise((x + 12) / 24, (y + 6) / 12, 3, seed) - 0.5) * 0.6;
        if (d <= 1) t.set(cx + x, cy + y, mul(base, 0.72), 0.7);
      }
    }
  } else crack(t, r, 18);
}

/** Tierra: manchas, terrones y piedrecitas con luz arriba y sombra abajo. */
function dirt(t: Tile, seed: number): void {
  const base = rgb(0x9a7a52);
  t.fill((u, v, x, y) => {
    const n = noise(u, v, 4, 31) * 0.7 + noise(u, v, 9, 32) * 0.3;
    return mul(base, 0.88 + n * 0.22 + grain(x, y, seed) * 0.04);
  });
  const r = new Rng(seed);
  for (let k = 0; k < 14; k++) {
    const [x, y] = Tile.at(r.next(), r.next());
    const c = r.pick([0xb39770, 0x8e7a62, 0xa8a090]);
    const w = r.int(1, 3);
    for (let i = 0; i < w; i++) {
      t.set(x + i, y, c);
      t.tone(x + i, y + 1, 0.72);
    }
    t.set(x, y - 1, rgb(c).map((n) => Math.min(255, n * 1.15)) as RGB);
  }
}

/** Huerto: surcos a lo largo de u, con caballón claro, fondo oscuro y algún brote. */
function field(t: Tile, seed: number): void {
  const base = rgb(0x6e5034);
  const N = 4;
  t.fill((_u, v, x, y) => {
    const f = frac(v * N);
    const prof = Math.sin(f * Math.PI * 2);
    let c = mul(base, 1 + prof * 0.16 + grain(x, y, seed) * 0.05);
    if (f > 0.68 && f < 0.82) c = mul(c, 0.78);
    return c;
  });
  const r = new Rng(seed);
  for (let k = 0; k < N; k++) {
    for (let s = 0; s < 4; s++) {
      if (r.next() < 0.45) continue;
      const [x, y] = Tile.at(0.1 + s * 0.25 + r.next() * 0.05, (k + 0.25) / N);
      t.set(x, y, 0x6aa84a);
      t.set(x - 1, y - 1, 0x86c46a);
      t.set(x + 1, y - 1, 0x5a9a3e);
    }
  }
}

// ------------------------------------------------------------------ atlas

/** Fotogramas del suelo (las mismas claves de siempre, ahora con variantes). */
export const GROUND = {
  grass: ['tile_grass0', 'tile_grass1', 'tile_grass2', 'tile_grass3', 'tile_grass4', 'tile_grass5'],
  road: ['tile_road', 'tile_road1', 'tile_road2'],
  roadLineX: 'tile_road_line_x',
  roadLineY: 'tile_road_line_y',
  sidewalk: ['tile_sidewalk', 'tile_sidewalk1'],
  floor: 'tile_floor',
  asphalt: ['tile_asphalt', 'tile_asphalt1', 'tile_asphalt2'],
  dirt: ['tile_dirt', 'tile_dirt1'],
  field: 'tile_field',
  /** Azotea: tela asfáltica clara con grava. */
  roof: 'tile_roof',
  roofCut: (outside: number) => `tile_roof_o${outside}`,
  /** Plaza de aparcamiento: asfalto con la raya blanca al oeste (w), al este (e) o a los dos lados. */
  park: { w: 'tile_park_w', e: 'tile_park_e', we: 'tile_park_we' } as Record<'w' | 'e' | 'we', string>,
  /** Suelo bajo un muro fino: solo la parte de dentro (bits N E S W: lados que dan fuera). */
  floorCut: (outside: number) => `tile_floor_o${outside}`,
};

export function generateGround(scene: Phaser.Scene): void {
  const list: [string, (t: Tile) => void][] = [
    ...GROUND.grass.map((k, i): [string, (t: Tile) => void] => [k, (t) => grass(t, 100 + i * 3)]),
    ...GROUND.road.map((k, i): [string, (t: Tile) => void] => [k, (t) => road(t, 300 + i)]),
    [GROUND.roadLineX, (t) => road(t, 300, 'u')],
    [GROUND.roadLineY, (t) => road(t, 300, 'v')],
    ...GROUND.sidewalk.map((k, i): [string, (t: Tile) => void] => [k, (t) => sidewalk(t, 400 + i)]),
    [GROUND.floor, (t) => floor(t, 500)],
    ...GROUND.asphalt.map((k, i): [string, (t: Tile) => void] => [k, (t) => asphalt(t, 600 + i)]),
    ...GROUND.dirt.map((k, i): [string, (t: Tile) => void] => [k, (t) => dirt(t, 700 + i)]),
    [GROUND.field, (t) => field(t, 800)],
    [GROUND.roof, (t) => asphaltBase(t, rgb(0x8c8a84), 900)],
    ...(['w', 'e', 'we'] as const).map((side): [string, (t: Tile) => void] => [
      GROUND.park[side],
      (t) => {
        asphaltBase(t, rgb(0x5b5e66), 610);
        const line = rgb(0xe8e4d8);
        if (side.includes('w')) t.paint((u) => u < 0.07, line, 911);
        if (side.includes('e')) t.paint((u) => u > 0.93, line, 912);
      },
    ]),
    ...Array.from({ length: 16 }, (_, m): [string, (t: Tile) => void] => [
      GROUND.roofCut(m),
      (t) => {
        asphaltBase(t, rgb(0x8c8a84), 900);
        t.cut((u, v) => !((m & 1 && v < 0.5) || (m & 4 && v >= 0.5) || (m & 8 && u < 0.5) || (m & 2 && u >= 0.5)));
      },
    ]),
    ...Array.from({ length: 16 }, (_, m): [string, (t: Tile) => void] => [
      GROUND.floorCut(m),
      (t) => {
        floor(t, 500);
        t.cut((u, v) => !((m & 1 && v < 0.5) || (m & 4 && v >= 0.5) || (m & 8 && u < 0.5) || (m & 2 && u >= 0.5)));
      },
    ]),
  ];
  const canvas = document.createElement('canvas');
  canvas.width = FW * list.length;
  canvas.height = FH;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(canvas.width, canvas.height);
  list.forEach(([, draw], i) => {
    const t = new Tile(img, i * FW);
    draw(t);
    t.bleed();
  });
  ctx.putImageData(img, 0, 0);
  if (scene.textures.exists(GROUND_TEX)) scene.textures.remove(GROUND_TEX);
  const tex = scene.textures.addCanvas(GROUND_TEX, canvas)!;
  list.forEach(([key], i) => tex.add(key, 0, i * FW, 0, FW, FH));
  markHi(scene, GROUND_TEX);
}

/**
 * Capa de suelo: un Blitter dentro de un contenedor a media escala. put(x, y, frame) pone una
 * baldosa con la esquina de arriba del rombo en (x, y) del mundo.
 */
export class GroundLayer {
  readonly box: Phaser.GameObjects.Container;
  private blit: Phaser.GameObjects.Blitter;

  constructor(scene: Phaser.Scene, depth: number, y = 0) {
    this.blit = scene.make.blitter({ x: 0, y: 0, key: GROUND_TEX }, false);
    this.box = scene.add.container(0, y, [this.blit]).setScale(1 / HI).setDepth(depth);
  }

  put(x: number, y: number, frame: string): void {
    this.blit.create((x - TW / HI / 2) * HI - PAD, y * HI - PAD, frame);
  }
}
