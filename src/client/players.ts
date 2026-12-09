import type Phaser from 'phaser';
import { HAIR_COLORS, type Look, PANTS_COLORS, SHIRT_COLORS } from '../sim/characters';
import { type G, HI, makeHi, OUTLINE, px, shade } from './pixel';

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
      makeHi(scene, keys.walk[f], 24, 42, (g) => drawPlayer(g, f, look, 'both'), false);
      makeHi(scene, keys.walkOne[f], 24, 42, (g) => drawPlayer(g, f, look, 'back'), false);
      makeHi(scene, keys.walkNone[f], 24, 42, (g) => drawPlayer(g, f, look, 'none'), false);
    }
    makeHi(scene, keys.dead, 42, 24, (g) => drawDead(g, look));
  }
  return keys;
}

/** Pinta en coordenadas de siempre, ampliadas ×2 (para gorros y complementos). */
type P = (x: number, y: number, w: number, h: number, c: number) => void;

/**
 * El jugador a doble resolución (48×84), mirando a la derecha: cara con ojos, ceja, nariz,
 * oreja y boca; camiseta con cuello, tapeta, pliegues y bajo; cinturón con hebilla;
 * pantalón con la pierna de atrás más oscura; zapatillas; y manos.
 */
function drawPlayer(g: G, frame: number, look: Look, arms: Arms): void {
  const shirt = SHIRT_COLORS[look.shirt] ?? SHIRT_COLORS.teal;
  const dark = shade(shirt, 0.74);
  const deep = shade(shirt, 0.6);
  const light = shade(shirt, 1.2);
  const pants = PANTS_COLORS[look.pants] ?? PANTS_COLORS.navy;
  const pantsBack = shade(pants, 0.82);
  const pantsLight = shade(pants, 1.22);
  const hair = HAIR_COLORS[look.hair] ?? HAIR_COLORS.brown;
  const hairLight = shade(hair, 1.35);
  const hairDark = shade(hair, 0.7);
  const skinDark = shade(SKIN, 0.84);
  const skinDeep = shade(SKIN, 0.7);
  const O = OUTLINE;
  const p = (x: number, y: number, w: number, h: number, c: number) => px(g, x, y, w, h, c);
  const LA = frame === 0 ? 0 : 4;
  const LB = frame === 0 ? 4 : 0;
  // Brazo de atrás (detrás del cuerpo).
  if (arms !== 'none') {
    p(4, 35, 8, 24, O);
    p(6, 36, 4, 16, deep);
    p(6, 50, 4, 2, shade(shirt, 0.5));
    p(6, 52, 4, 5, skinDark);
    p(6, 56, 4, 1, skinDeep);
  }
  // Piernas: la de atrás (A) más oscura.
  for (const [x, L, col] of [[12, LA, pantsBack], [26, LB, pants]] as const) {
    p(x, 58, 10, 24 - L, O);
    p(x + 2, 60, 6, 18 - L, col);
    p(x + 6, 60, 2, 16 - L, shade(col, 0.85));
    p(x + 3, 67 - L / 2, 3, 1, x === 12 ? pants : pantsLight);
    // Zapatilla con la puntera hacia delante, cordones y suela blanca.
    p(x + 1, 74 - L, 12, 7, O);
    p(x + 2, 75 - L, 10, 4, 0x4a4e5c);
    p(x + 2, 75 - L, 4, 1, 0x6a7080);
    p(x + 6, 75 - L, 1, 1, 0xe8e8e0);
    p(x + 8, 76 - L, 1, 1, 0xe8e8e0);
    p(x + 2, 79 - L, 10, 1, 0xe0ddd2);
  }
  // Torso.
  p(8, 32, 32, 30, O);
  p(10, 34, 28, 22, shirt);
  p(10, 36, 3, 16, light);
  p(12, 34, 8, 1, light);
  p(33, 36, 5, 18, dark);
  // Cuello redondo y tapeta con botones.
  p(19, 34, 12, 3, dark);
  p(21, 34, 8, 2, skinDark);
  p(24, 37, 1, 15, dark);
  for (const y of [40, 45, 50]) p(25, y, 1, 1, light);
  // Pliegues y bajo.
  p(15, 47, 1, 4, dark);
  p(31, 45, 1, 5, dark);
  p(10, 52, 28, 4, dark);
  p(16, 52, 1, 2, deep);
  p(29, 53, 1, 2, deep);
  if (look.shirt === 'camo') {
    for (const [x, y, w, h, c] of [[15, 38, 6, 4, 0x3e4a28], [28, 42, 6, 3, 0x7a6a44], [18, 48, 5, 3, 0x7a6a44], [30, 36, 5, 3, 0x3e4a28], [11, 44, 4, 4, 0x3e4a28], [34, 49, 3, 3, 0x3e4a28]] as const) {
      p(x, y, w, h, c);
      p(x + 1, y + h, w - 2, 1, c);
    }
  }
  if (look.shirt === 'patched') {
    p(13, 38, 6, 6, 0x6a8a9a);
    p(28, 44, 6, 6, 0xb0504a);
    for (let k = 0; k < 6; k += 2) {
      p(13 + k, 37, 1, 1, 0x4a3a2a);
      p(34, 44 + k, 1, 1, 0x4a3a2a);
    }
  }
  if (look.shirt === 'gold') {
    for (const [x, y] of [[16, 38], [30, 46], [20, 50], [34, 40]] as const) {
      p(x, y, 1, 1, 0xfff6c0);
      p(x - 1, y + 1, 3, 1, 0xfff0a0);
      p(x, y + 2, 1, 1, 0xfff6c0);
    }
  }
  // Cinturón con hebilla.
  p(10, 56, 28, 3, 0x3a2a1e);
  p(10, 56, 28, 1, 0x5a4230);
  p(26, 56, 5, 3, 0xc9a64a);
  p(27, 57, 3, 1, 0x6a5020);
  // Cabeza.
  p(12, 5, 26, 31, O);
  p(14, 7, 22, 27, SKIN);
  p(14, 7, 5, 27, skinDark);
  p(16, 32, 20, 2, skinDark);
  // Nariz que asoma por delante.
  p(36, 22, 2, 6, SKIN);
  p(36, 27, 2, 1, skinDark);
  p(38, 22, 2, 6, O);
  // Pelo: casco, nuca y flequillo desigual, con brillo.
  p(14, 7, 22, 8, hair);
  p(14, 7, 6, 17, hair);
  p(20, 15, 3, 2, hair);
  p(26, 15, 4, 1, hair);
  p(32, 15, 2, 2, hair);
  p(17, 9, 14, 1, hairLight);
  p(15, 11, 2, 6, hairLight);
  p(14, 22, 6, 2, hairDark);
  // Oreja.
  p(19, 19, 5, 8, skinDeep);
  p(20, 21, 3, 4, SKIN);
  // Ojos: el de delante entero y el de lejos asomando; cejas.
  p(26, 17, 6, 2, hairDark);
  p(33, 17, 3, 2, hairDark);
  p(26, 20, 5, 4, 0xf4f0e8);
  p(28, 20, 3, 4, 0x2a2230);
  p(29, 21, 1, 1, 0xffffff);
  p(33, 20, 3, 4, 0xf4f0e8);
  p(34, 20, 2, 4, 0x2a2230);
  // Boca y barbilla.
  p(27, 29, 7, 1, 0xa8604a);
  p(33, 28, 1, 1, 0xa8604a);
  p(28, 30, 4, 1, skinDark);
  // Brazo de delante (encima del cuerpo).
  if (arms === 'both') {
    p(36, 35, 8, 24, O);
    p(38, 36, 4, 16, shirt);
    p(38, 36, 1, 14, dark);
    p(41, 37, 1, 12, light);
    p(38, 50, 4, 2, dark);
    p(38, 52, 4, 5, SKIN);
    p(38, 56, 4, 1, skinDark);
  }
  const P2: P = (x, y, w, h, c) => px(g, x * HI, y * HI, w * HI, h * HI, c);
  drawFace(P2, look.face);
  drawHat(P2, look.hat);
}

function drawFace(p: P, face: Look['face']): void {
  switch (face) {
    case 'glasses':
      p(12, 9, 6, 1, OUTLINE);
      p(12, 10, 1, 2, OUTLINE);
      p(15, 10, 1, 2, OUTLINE);
      p(13, 10, 2, 2, 0x9ac0e8);
      p(16, 10, 1, 2, 0x9ac0e8);
      p(13, 10, 1, 1, OUTLINE);
      break;
    case 'sunglasses':
      p(12, 9, 6, 3, 0x14151c);
      p(13, 10, 1, 1, 0x4a5a78);
      p(16, 10, 1, 1, 0x4a5a78);
      break;
    case 'mask':
      p(11, 12, 6, 4, 0xe4eef2);
      p(11, 15, 6, 1, 0xb8c8d0);
      p(8, 12, 3, 1, 0xc8d0d4);
      break;
    case 'eyepatch':
      p(12, 9, 4, 4, 0x14151c);
      p(8, 8, 4, 1, 0x14151c);
      p(16, 10, 1, 2, OUTLINE);
      break;
    case 'bandana':
      p(9, 12, 8, 4, 0xc0443c);
      p(10, 16, 6, 1, 0x9a3530);
      p(12, 13, 1, 1, 0xf0e0d0);
      p(15, 14, 1, 1, 0xf0e0d0);
      break;
    default:
  }
}

function drawHat(p: P, hat: Look['hat']): void {
  switch (hat) {
    case 'cap':
      p(6, 2, 12, 3, 0xd9534f);
      p(14, 4, 6, 2, 0xb8403c);
      break;
    case 'beanie':
      p(6, 1, 12, 5, 0x3a5aa0);
      p(6, 5, 12, 2, 0x2c4580);
      p(11, 0, 2, 1, 0xd8d4c8);
      break;
    case 'police':
      p(6, 1, 12, 4, 0x24304a);
      p(11, 2, 2, 2, 0xe6c84a);
      p(6, 5, 12, 1, 0x14151c);
      p(14, 5, 6, 1, 0x14151c);
      break;
    case 'hardhat':
      p(6, 1, 12, 5, 0xf0c020);
      p(11, 1, 2, 5, 0xd8a810);
      p(4, 5, 16, 2, 0xd8a810);
      break;
    case 'helmet':
      p(5, 1, 14, 6, 0x5a6b3a);
      p(5, 6, 14, 1, 0x3e4a28);
      p(8, 2, 3, 1, 0x7a8a50);
      break;
    case 'viking':
      p(6, 1, 12, 6, 0x8a909c);
      p(6, 6, 12, 1, 0x5a5f6b);
      p(11, 1, 2, 6, 0x6c727b);
      p(3, 1, 3, 2, 0xe8e0c8);
      p(3, 0, 1, 1, 0xe8e0c8);
      p(18, 1, 3, 2, 0xe8e0c8);
      p(20, 0, 1, 1, 0xe8e0c8);
      break;
    case 'miner':
      p(6, 1, 12, 5, 0xe0c020);
      p(5, 5, 14, 2, 0xb89a18);
      p(12, 2, 4, 3, 0xfff6c0);
      p(13, 3, 2, 1, 0xffffff);
      break;
    case 'skull':
      p(7, 2, 10, 3, 0x2a2c34);
      p(7, 0, 2, 2, 0x2a2c34);
      p(11, 0, 2, 2, 0x2a2c34);
      p(15, 0, 2, 2, 0x2a2c34);
      p(10, 2, 4, 3, 0xe8e4d8);
      p(10, 3, 1, 1, 0x14151c);
      p(13, 3, 1, 1, 0x14151c);
      p(7, 4, 10, 1, 0x8a1c1c);
      break;
    case 'crown':
      p(7, 2, 10, 3, 0xe6c84a);
      p(7, 0, 2, 2, 0xe6c84a);
      p(11, 0, 2, 2, 0xe6c84a);
      p(15, 0, 2, 2, 0xe6c84a);
      p(11, 3, 2, 1, 0xd94c4c);
      p(7, 4, 10, 1, 0xb89a2a);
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
  // La textura es a doble resolución: al reducirla se suaviza para no perder detalles.
  ctx.imageSmoothingEnabled = scale < HI;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(src, 0, 0, 24 * scale, 42 * scale);
}
