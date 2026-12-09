import type Phaser from 'phaser';
import type { BagType } from '../sim/items';
import type { GunId, MeleeId } from '../sim/types';
import { HI, markHi, OUTLINE, refine } from './pixel';

/**
 * Lo que el personaje lleva en las manos y a la espalda:
 * - el arma con el brazo (o los dos brazos) que la sujeta, apuntando a la derecha
 *   desde el hombro (el juego la gira hacia donde apuntas);
 * - la mochila, según su tipo y lo llena que va (tres tamaños).
 * Se pintan en un lienzo la primera vez que hacen falta.
 */

const SKIN = '#f0c49a';
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const OUT = hex(OUTLINE);

/** Armas de fuego que se cogen con las dos manos. */
export const TWO_HANDS: GunId[] = ['shotgun', 'rifle', 'smg', 'crossbow'];

/** Dónde cae el centro de giro (el hombro) en cada textura: origen x, y (0–1). */
const ORIGIN = new Map<string, [number, number]>();

export function heldOrigin(key: string): [number, number] {
  return ORIGIN.get(key) ?? [0, 0.5];
}

function rect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

/** Un trozo con su contorno: primero el borde y luego el relleno, un píxel dentro. */
function part(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  rect(c, x - 1, y - 1, w + 2, h + 2, OUT);
  rect(c, x, y, w, h, color);
}

function shade(color: number, k: number): string {
  const r = Math.min(255, Math.round(((color >> 16) & 255) * k));
  const g = Math.min(255, Math.round(((color >> 8) & 255) * k));
  const b = Math.min(255, Math.round((color & 255) * k));
  return `rgb(${r},${g},${b})`;
}

/**
 * Lienzo a doble resolución: se dibuja con las medidas de siempre (×2), los detalles finos
 * van en medios píxeles, y se le da el acabado (filos de luz y sombra, esquinas).
 */
function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): void {
  const tex = scene.textures.createCanvas(key, w * HI, h * HI);
  if (!tex) return;
  const c = tex.getContext();
  c.imageSmoothingEnabled = false;
  c.setTransform(HI, 0, 0, HI, 0, 0);
  draw(c);
  c.setTransform(1, 0, 0, 1, 0, 0);
  refine(c, w * HI, h * HI);
  tex.refresh();
  markHi(scene, key);
}

/** Línea fina (medio píxel de los de siempre). */
function fine(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  rect(c, x, y, w, h, color);
}

/** Mano con nudillos. */
function hand(c: CanvasRenderingContext2D, x: number, y: number): void {
  part(c, x, y, 3, 3, SKIN);
  fine(c, x + 0.5, y + 1, 2, 0.5, '#c9946a');
  fine(c, x, y + 2.5, 3, 0.5, '#d8a77c');
}

/** Arma de fuego en la mano, con el brazo de la manga del color de la camiseta. */
export function heldGunKey(scene: Phaser.Scene, gun: GunId, shirt: number): string {
  const key = `held_${gun}_${shirt}`;
  if (scene.textures.exists(key)) return key;
  const src = scene.textures.get(gun === 'pistol' ? 'gun' : `gun_${gun}`).getSourceImage() as HTMLCanvasElement;
  const gw = src.width;
  const gh = src.height;
  const W = 8 + gw;
  const H = Math.max(gh, 6) + 6;
  const mid = Math.floor(H / 2);
  const sleeve = shade(shirt, 0.8);
  canvasTexture(scene, key, W, H, (c) => {
    const gy = mid - Math.floor(gh / 2) - 1;
    // Brazo de atrás (el de la mano del gatillo).
    part(c, 1, mid - 1, 6, 3, sleeve);
    c.drawImage(src, 7, gy);
    // La mano sobre la empuñadura.
    hand(c, 8, mid);
    if (TWO_HANDS.includes(gun)) {
      // El otro brazo, por debajo, hasta el guardamanos.
      const hx = 7 + Math.round(gw * 0.58);
      part(c, 2, mid + 2, hx - 2, 2, sleeve);
      hand(c, hx, mid + 1);
    }
  });
  ORIGIN.set(key, [1 / W, mid / H]);
  return key;
}

/** Arma cuerpo a cuerpo en la mano (apuntando hacia fuera; el juego la levanta y la balancea). */
export function heldMeleeKey(scene: Phaser.Scene, weapon: MeleeId, shirt: number): string {
  const key = `heldm_${weapon}_${shirt}`;
  if (scene.textures.exists(key)) return key;
  const W = 34;
  const H = 14;
  const mid = 7;
  const sleeve = shade(shirt, 0.8);
  canvasTexture(scene, key, W, H, (c) => {
    part(c, 1, mid - 1, 6, 3, sleeve);
    const x = 7;
    switch (weapon) {
      case 'bat':
        part(c, x, mid, 9, 2, '#a87943');
        part(c, x + 9, mid - 1, 13, 4, '#c89a5c');
        rect(c, x, mid, 4, 2, '#3a3f47'); // cinta del mango
        for (let k = 0; k < 4; k += 1) fine(c, x + k + 0.5, mid, 0.5, 2, '#5a606a');
        fine(c, x + 10, mid - 0.5, 11, 0.5, '#e0b878');
        fine(c, x + 12, mid + 1, 6, 0.5, '#a87943');
        fine(c, x + 17, mid + 0.5, 3, 0.5, '#a87943');
        break;
      case 'axe':
        part(c, x, mid, 20, 2, '#8a5a3a');
        part(c, x + 16, mid - 5, 5, 8, '#9aa3ae');
        rect(c, x + 20, mid - 5, 1, 8, '#e8eef2');
        fine(c, x + 20.5, mid - 5, 0.5, 8, '#ffffff');
        fine(c, x + 17, mid - 4, 0.5, 6, '#6a727c');
        fine(c, x + 2, mid + 0.5, 12, 0.5, '#6a4228');
        break;
      case 'machete':
        part(c, x, mid, 6, 2, '#3a2a1a');
        part(c, x + 6, mid - 1, 15, 3, '#c8d0da');
        rect(c, x + 6, mid + 1, 15, 1, '#8a909c');
        fine(c, x + 6, mid - 1, 15, 0.5, '#ffffff');
        fine(c, x + 1, mid + 0.5, 0.5, 1, '#6a5a4a');
        fine(c, x + 3, mid + 0.5, 0.5, 1, '#6a5a4a');
        fine(c, x + 14, mid + 0.5, 3, 0.5, '#9a5a4a');
        break;
      case 'crowbar':
        part(c, x, mid, 20, 2, '#b03a3a');
        part(c, x + 19, mid - 3, 2, 3, '#b03a3a');
        rect(c, x, mid, 4, 2, '#3a3f47');
        break;
      case 'hammer':
        part(c, x, mid, 17, 2, '#8a5a3a');
        part(c, x + 15, mid - 4, 6, 9, '#7a8088');
        rect(c, x + 15, mid - 4, 6, 2, '#9aa3ae');
        fine(c, x + 20.5, mid - 4, 0.5, 9, '#c8d0da');
        fine(c, x + 2, mid + 0.5, 12, 0.5, '#6a4228');
        break;
      case 'katana':
        part(c, x, mid, 6, 2, '#2a2a6a');
        part(c, x + 6, mid - 1, 2, 4, '#c9a03a');
        part(c, x + 8, mid, 17, 2, '#e8eef2');
        rect(c, x + 24, mid, 1, 1, '#ffffff');
        fine(c, x + 8, mid, 16, 0.5, '#ffffff');
        fine(c, x + 9, mid + 1, 14, 0.5, '#b8c0ca');
        for (let k = 0; k < 6; k += 1.5) fine(c, x + k, mid + 0.5, 0.5, 1, '#c9a03a');
        break;
      default:
        part(c, x, mid, 18, 2, '#8a909c');
    }
    // La mano, agarrando el mango.
    hand(c, x + 1, mid - 1);
  });
  ORIGIN.set(key, [1 / W, mid / H]);
  return key;
}

/** Tamaño de la mochila según lo llena que va (0, 1 o 2). */
export function bagSize(fill: number): 0 | 1 | 2 {
  return fill < 0.34 ? 0 : fill < 0.67 ? 1 : 2;
}

const BAG_LOOK: Record<BagType | 'fanny', { color: number; w: [number, number, number]; h: [number, number, number] }> = {
  fanny: { color: 0x3a3f47, w: [5, 6, 7], h: [4, 5, 5] },
  sport: { color: 0x3a64b0, w: [5, 6, 8], h: [9, 11, 13] },
  tactical: { color: 0x5a6050, w: [6, 7, 9], h: [10, 12, 14] },
  hiker: { color: 0xc0703a, w: [5, 7, 8], h: [11, 14, 16] },
  military: { color: 0x5a6b3a, w: [7, 8, 10], h: [11, 13, 16] },
};

/**
 * Mochila vista de lado, a la espalda (el personaje mira a la derecha: la mochila va a la
 * izquierda). Cuanto más llena, más abulta. Origen: abajo a la derecha (pegada a la espalda).
 */
export function bagKey(scene: Phaser.Scene, type: BagType | 'fanny', size: 0 | 1 | 2): string {
  const key = `bagv_${type}_${size}`;
  if (scene.textures.exists(key)) return key;
  const look = BAG_LOOK[type];
  const w = look.w[size];
  const h = look.h[size];
  const W = w + 3;
  const H = h + 4;
  const body = hex(look.color);
  const dark = shade(look.color, 0.72);
  const light = shade(look.color, 1.2);
  canvasTexture(scene, key, W, H, (c) => {
    if (type === 'fanny') {
      part(c, 1, 1, w, h, body);
      rect(c, 1, 1, w, 1, light);
      rect(c, 2, 3, w - 2, 1, dark);
      return;
    }
    // Saco con la parte de abajo más ancha si va llena.
    part(c, 1, 2, w, h, body);
    rect(c, 1, 2, w, 1, light);
    rect(c, 1, h - 1, w, 2, dark);
    // Bolsillo de fuera y cremallera.
    part(c, 1, Math.floor(h * 0.55), Math.max(2, w - 3), Math.max(2, Math.floor(h * 0.3)), dark);
    rect(c, w - 1, 3, 1, h - 3, dark);
    for (let y = 3.5; y < h - 1; y += 1) fine(c, w - 0.5, y, 0.5, 0.5, '#c8c8c0');
    fine(c, 1.5, 3, w - 2, 0.5, light);
    fine(c, 1.5, Math.floor(h * 0.55) + 0.5, Math.max(1, w - 4), 0.5, light);
    if (type === 'hiker') {
      // Esterilla enrollada arriba.
      part(c, 0, 0, w + 1, 2, '#6a8a4a');
    }
    if (type === 'tactical' || type === 'military') {
      // Correas y bolsillos laterales.
      rect(c, 1, Math.floor(h * 0.35), w, 1, '#2a2e24');
      if (size > 0) part(c, 1, 4, 2, 3, dark);
    }
    if (type === 'military') {
      rect(c, 3, 5, 2, 2, '#3f4a28');
      rect(c, w - 3, h - 4, 2, 2, '#7a8550');
    }
  });
  ORIGIN.set(key, [1, 1]);
  return key;
}
