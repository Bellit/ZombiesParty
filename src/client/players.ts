import type Phaser from 'phaser';
import { HAIR_COLORS, type Look, PANTS_COLORS, SHIRT_COLORS } from '../sim/characters';
import { type G, make, OUTLINE, px, shade } from './pixel';

/**
 * Figura del jugador según su aspecto (colores, gorro y complemento en la cara).
 * Las texturas se generan la primera vez que hacen falta.
 */

const SKIN = 0xf0c49a;

export function lookId(l: Look): string {
  return `${l.shirt}_${l.pants}_${l.hair}_${l.hat}_${l.face}`;
}

export interface PlayerKeys {
  walk: [string, string];
  /** Sin el brazo de delante (lleva algo en una mano: ese brazo se dibuja con el arma). */
  walkOne: [string, string];
  /** Sin brazos (arma a dos manos). */
  walkNone: [string, string];
  dead: string;
}

/** Qué brazos se dibujan pegados al cuerpo. */
type Arms = 'both' | 'back' | 'none';

export function playerTextures(scene: Phaser.Scene, look: Look): PlayerKeys {
  const id = lookId(look);
  const keys: PlayerKeys = {
    walk: [`pl_${id}_0`, `pl_${id}_1`],
    walkOne: [`pl_${id}_0b`, `pl_${id}_1b`],
    walkNone: [`pl_${id}_0n`, `pl_${id}_1n`],
    dead: `pl_${id}_dead`,
  };
  if (!scene.textures.exists(keys.dead)) {
    for (let f = 0; f < 2; f++) {
      make(scene, keys.walk[f], 24, 42, (g) => drawPlayer(g, f, look, 'both'));
      make(scene, keys.walkOne[f], 24, 42, (g) => drawPlayer(g, f, look, 'back'));
      make(scene, keys.walkNone[f], 24, 42, (g) => drawPlayer(g, f, look, 'none'));
    }
    make(scene, keys.dead, 42, 24, (g) => drawDead(g, look));
  }
  return keys;
}

function drawPlayer(g: G, frame: number, look: Look, arms: Arms): void {
  const shirt = SHIRT_COLORS[look.shirt] ?? SHIRT_COLORS.teal;
  const dark = shade(shirt, 0.74);
  const light = shade(shirt, 1.2);
  const pants = PANTS_COLORS[look.pants] ?? PANTS_COLORS.navy;
  const hair = HAIR_COLORS[look.hair] ?? HAIR_COLORS.brown;
  const legA = frame === 0 ? 0 : 2;
  const legB = frame === 0 ? 2 : 0;
  // Silueta (contorno).
  px(g, 6, 3, 12, 15, OUTLINE);
  px(g, 4, 16, 16, 15, OUTLINE);
  px(g, 6, 29, 5, 12 - legA, OUTLINE);
  px(g, 13, 29, 5, 12 - legB, OUTLINE);
  // Piernas.
  px(g, 7, 30, 3, 9 - legA, pants);
  px(g, 14, 30, 3, 9 - legB, pants);
  px(g, 7, 39 - legA, 3, 1, 0x1f1f24);
  px(g, 14, 39 - legB, 3, 1, 0x1f1f24);
  // Cuerpo.
  px(g, 5, 17, 14, 13, shirt);
  px(g, 5, 26, 14, 4, dark);
  px(g, 11, 17, 2, 13, dark);
  px(g, 5, 17, 2, 9, light);
  if (look.shirt === 'camo') {
    for (const [x, y, c] of [[8, 19, 0x3e4a28], [14, 21, 0x7a6a44], [9, 24, 0x7a6a44], [15, 18, 0x3e4a28], [6, 22, 0x3e4a28]] as const) {
      px(g, x, y, 3, 2, c);
    }
  }
  if (look.shirt === 'patched') {
    px(g, 7, 19, 3, 3, 0x6a8a9a);
    px(g, 14, 22, 3, 3, 0xb0504a);
    px(g, 7, 19, 3, 1, 0x4a3a2a);
    px(g, 14, 22, 1, 3, 0x4a3a2a);
  }
  if (look.shirt === 'gold') {
    px(g, 8, 19, 1, 1, 0xfff6c0);
    px(g, 15, 23, 1, 1, 0xfff6c0);
  }
  // Brazos: el de atrás (izquierda) y el de delante (derecha, mira a la derecha).
  if (arms !== 'none') {
    px(g, 3, 18, 2, 9, dark);
    px(g, 3, 27, 2, 2, SKIN);
  }
  if (arms === 'both') {
    px(g, 19, 18, 2, 9, dark);
    px(g, 19, 27, 2, 2, SKIN);
  }
  // Cabeza.
  px(g, 7, 4, 10, 13, SKIN);
  px(g, 7, 4, 10, 4, hair);
  px(g, 7, 4, 2, 8, hair);
  px(g, 13, 10, 2, 2, OUTLINE);
  px(g, 16, 10, 1, 2, OUTLINE);
  px(g, 12, 14, 4, 1, 0xc9876a);
  drawFace(g, look.face);
  drawHat(g, look.hat);
}

function drawFace(g: G, face: Look['face']): void {
  switch (face) {
    case 'glasses':
      px(g, 12, 9, 6, 1, OUTLINE);
      px(g, 12, 10, 1, 2, OUTLINE);
      px(g, 15, 10, 1, 2, OUTLINE);
      px(g, 13, 10, 2, 2, 0x9ac0e8);
      px(g, 16, 10, 1, 2, 0x9ac0e8);
      px(g, 13, 10, 1, 1, OUTLINE);
      break;
    case 'sunglasses':
      px(g, 12, 9, 6, 3, 0x14151c);
      px(g, 13, 10, 1, 1, 0x4a5a78);
      px(g, 16, 10, 1, 1, 0x4a5a78);
      break;
    case 'mask':
      px(g, 11, 12, 6, 4, 0xe4eef2);
      px(g, 11, 15, 6, 1, 0xb8c8d0);
      px(g, 8, 12, 3, 1, 0xc8d0d4);
      break;
    case 'eyepatch':
      px(g, 12, 9, 4, 4, 0x14151c);
      px(g, 8, 8, 4, 1, 0x14151c);
      px(g, 16, 10, 1, 2, OUTLINE);
      break;
    case 'bandana':
      px(g, 9, 12, 8, 4, 0xc0443c);
      px(g, 10, 16, 6, 1, 0x9a3530);
      px(g, 12, 13, 1, 1, 0xf0e0d0);
      px(g, 15, 14, 1, 1, 0xf0e0d0);
      break;
    default:
  }
}

function drawHat(g: G, hat: Look['hat']): void {
  switch (hat) {
    case 'cap':
      px(g, 6, 2, 12, 3, 0xd9534f);
      px(g, 14, 4, 6, 2, 0xb8403c);
      break;
    case 'beanie':
      px(g, 6, 1, 12, 5, 0x3a5aa0);
      px(g, 6, 5, 12, 2, 0x2c4580);
      px(g, 11, 0, 2, 1, 0xd8d4c8);
      break;
    case 'police':
      px(g, 6, 1, 12, 4, 0x24304a);
      px(g, 11, 2, 2, 2, 0xe6c84a);
      px(g, 6, 5, 12, 1, 0x14151c);
      px(g, 14, 5, 6, 1, 0x14151c);
      break;
    case 'hardhat':
      px(g, 6, 1, 12, 5, 0xf0c020);
      px(g, 11, 1, 2, 5, 0xd8a810);
      px(g, 4, 5, 16, 2, 0xd8a810);
      break;
    case 'helmet':
      px(g, 5, 1, 14, 6, 0x5a6b3a);
      px(g, 5, 6, 14, 1, 0x3e4a28);
      px(g, 8, 2, 3, 1, 0x7a8a50);
      break;
    case 'viking':
      px(g, 6, 1, 12, 6, 0x8a909c);
      px(g, 6, 6, 12, 1, 0x5a5f6b);
      px(g, 11, 1, 2, 6, 0x6c727b);
      px(g, 3, 1, 3, 2, 0xe8e0c8);
      px(g, 3, 0, 1, 1, 0xe8e0c8);
      px(g, 18, 1, 3, 2, 0xe8e0c8);
      px(g, 20, 0, 1, 1, 0xe8e0c8);
      break;
    case 'miner':
      px(g, 6, 1, 12, 5, 0xe0c020);
      px(g, 5, 5, 14, 2, 0xb89a18);
      px(g, 12, 2, 4, 3, 0xfff6c0);
      px(g, 13, 3, 2, 1, 0xffffff);
      break;
    case 'skull':
      px(g, 7, 2, 10, 3, 0x2a2c34);
      px(g, 7, 0, 2, 2, 0x2a2c34);
      px(g, 11, 0, 2, 2, 0x2a2c34);
      px(g, 15, 0, 2, 2, 0x2a2c34);
      px(g, 10, 2, 4, 3, 0xe8e4d8);
      px(g, 10, 3, 1, 1, 0x14151c);
      px(g, 13, 3, 1, 1, 0x14151c);
      px(g, 7, 4, 10, 1, 0x8a1c1c);
      break;
    case 'crown':
      px(g, 7, 2, 10, 3, 0xe6c84a);
      px(g, 7, 0, 2, 2, 0xe6c84a);
      px(g, 11, 0, 2, 2, 0xe6c84a);
      px(g, 15, 0, 2, 2, 0xe6c84a);
      px(g, 11, 3, 2, 1, 0xd94c4c);
      px(g, 7, 4, 10, 1, 0xb89a2a);
      break;
    default:
  }
}

function drawDead(g: G, look: Look): void {
  px(g, 2, 8, 38, 12, OUTLINE);
  px(g, 3, 9, 10, 10, SKIN);
  px(g, 13, 9, 16, 10, SHIRT_COLORS[look.shirt] ?? SHIRT_COLORS.teal);
  px(g, 29, 10, 10, 8, PANTS_COLORS[look.pants] ?? PANTS_COLORS.navy);
}

/** Figura ampliada en un lienzo, para el menú. */
export function lookPreview(scene: Phaser.Scene, look: Look, canvas: HTMLCanvasElement, scale = 4): void {
  const keys = playerTextures(scene, look);
  const src = scene.textures.get(keys.walk[0]).getSourceImage() as CanvasImageSource;
  canvas.width = 24 * scale;
  canvas.height = 42 * scale;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0, 24 * scale, 42 * scale);
}
