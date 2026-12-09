import type Phaser from 'phaser';
import type { ZombieKind } from '../sim/types';
import { dot, type G, makeHi, OUTLINE, px, shade } from './pixel';

/**
 * Dibujos de los zombies: el normal, el corredor y el escupidor comparten
 * silueta con otra ropa y otra piel; el explosivo lleva barriga hinchada y el
 * bruto (y el jefe, que es un bruto más grande y rojizo) tiene su propio cuerpo.
 */

interface Palette {
  skin: number;
  shirt: number;
  pants: number;
  eye: number;
}

const LOOK: Record<Exclude<ZombieKind, 'brute' | 'boss'>, Palette> = {
  walker: { skin: 0x8fc46a, shirt: 0x8a6fb0, pants: 0x5a4a3a, eye: 0xd94c4c },
  runner: { skin: 0xb3c2a0, shirt: 0xd9534f, pants: 0x3a4a6a, eye: 0xffe08a },
  spitter: { skin: 0x7fae9a, shirt: 0x4a6a8a, pants: 0x4a3a2a, eye: 0xb8ff5a },
  exploder: { skin: 0xb6c94a, shirt: 0x7a6a4a, pants: 0x4a4a3a, eye: 0xff8a2a },
  screamer: { skin: 0xc8d0b8, shirt: 0xd8b84a, pants: 0x3a3a4a, eye: 0xf2efe4 },
  doctor: { skin: 0x9ab88a, shirt: 0xeceee8, pants: 0x4a7a8a, eye: 0xff4a3a },
};

/** El jefe usa el dibujo del bruto a esta escala. */
export const ZOMBIE_SCALE: Record<ZombieKind, number> = {
  walker: 1,
  runner: 0.92,
  spitter: 1,
  exploder: 1,
  brute: 1,
  boss: 1.75,
  screamer: 0.95,
  doctor: 1.25,
};

export function zombieKey(kind: ZombieKind, frame: number, soldier = false): string {
  return `z_${kind}_${frame}${soldier && SOLDIER_KINDS.includes(kind) ? '_mil' : ''}`;
}

/** Tipos que en la base militar llevan uniforme y casco (el jefe, boina de coronel). */
export const SOLDIER_KINDS: ZombieKind[] = ['walker', 'runner', 'brute', 'boss'];
const CAMO = { base: 0x5a6b3a, dark: 0x3f4a28, light: 0x7a8550, pants: 0x4a5530, helmet: 0x4f5e34 };

export function generateZombieTextures(scene: Phaser.Scene): void {
  for (let f = 0; f < 2; f++) {
    makeHi(scene, zombieKey('walker', f), 26, 42, (g) => drawBasic(g, f, LOOK.walker));
    makeHi(scene, zombieKey('runner', f), 26, 42, (g) => drawRunner(g, f));
    makeHi(scene, zombieKey('spitter', f), 26, 42, (g) => drawSpitter(g, f));
    makeHi(scene, zombieKey('exploder', f), 28, 42, (g) => drawExploder(g, f));
    makeHi(scene, zombieKey('screamer', f), 26, 42, (g) => drawScreamer(g, f));
    makeHi(scene, zombieKey('doctor', f), 38, 52, (g) => drawDoctor(g, f));
    makeHi(scene, zombieKey('brute', f), 38, 52, (g) => drawBrute(g, f, 0x6f9a52, 0x4a4038));
    makeHi(scene, zombieKey('boss', f), 38, 52, (g) => drawBrute(g, f, 0xa87a5a, 0x3a2a2a));
    // Soldados de la base militar.
    makeHi(scene, zombieKey('walker', f, true), 26, 42, (g) => drawSoldier(g, f, LOOK.walker.skin, LOOK.walker.eye));
    makeHi(scene, zombieKey('runner', f, true), 26, 42, (g) => drawSoldier(g, f, LOOK.runner.skin, LOOK.runner.eye));
    makeHi(scene, zombieKey('brute', f, true), 38, 52, (g) => drawBigSoldier(g, f, 0x6f9a52, false));
    makeHi(scene, zombieKey('boss', f, true), 38, 52, (g) => drawBigSoldier(g, f, 0xa87a5a, true));
  }
}

/** Soldado: uniforme de camuflaje, chaleco y casco. */
function drawSoldier(g: G, frame: number, skin: number, eye: number): void {
  drawBasic(g, frame, { skin, shirt: CAMO.base, pants: CAMO.pants, eye });
  // Manchas de camuflaje y el chaleco.
  px(g, 5, 18, 4, 3, CAMO.dark);
  px(g, 12, 24, 4, 2, CAMO.light);
  px(g, 9, 21, 3, 2, CAMO.light);
  px(g, 6, 17, 10, 1, 0x2a2e24);
  px(g, 6, 22, 10, 4, 0x3a4030);
  px(g, 8, 23, 2, 2, 0x2a2e24);
  px(g, 12, 23, 2, 2, 0x2a2e24);
  // Casco con el borde.
  px(g, 4, 1, 14, 6, OUTLINE);
  px(g, 5, 2, 12, 4, CAMO.helmet);
  px(g, 6, 2, 4, 1, CAMO.light);
  px(g, 3, 6, 16, 1, OUTLINE);
}

/** Bruto soldado (y el coronel, con boina roja y galones). */
function drawBigSoldier(g: G, frame: number, skin: number, colonel: boolean): void {
  drawBrute(g, frame, skin, CAMO.pants);
  // Camisa de camuflaje sobre el torso (deja ver los brazos).
  px(g, 7, 13, 22, 16, CAMO.base);
  px(g, 9, 15, 5, 4, CAMO.dark);
  px(g, 19, 22, 6, 3, CAMO.dark);
  px(g, 14, 24, 4, 3, CAMO.light);
  px(g, 23, 14, 4, 3, CAMO.light);
  px(g, 17, 13, 2, 16, 0x3a4030); // botonadura
  if (colonel) {
    // Galones dorados en los hombros y medallas.
    px(g, 4, 13, 5, 2, 0xe6c84a);
    px(g, 27, 13, 5, 2, 0xe6c84a);
    px(g, 10, 18, 2, 3, 0xd94c4c);
    px(g, 12, 18, 2, 3, 0xe6c84a);
    // Boina roja ladeada.
    px(g, 11, 0, 15, 5, OUTLINE);
    px(g, 12, 1, 13, 3, 0xa83030);
    px(g, 22, 1, 2, 2, 0xe6c84a);
  } else {
    px(g, 11, 0, 14, 6, OUTLINE);
    px(g, 12, 1, 12, 4, CAMO.helmet);
    px(g, 13, 1, 4, 1, CAMO.light);
    px(g, 10, 5, 16, 1, OUTLINE);
  }
}

/** Silueta normal: brazos estirados hacia delante. */
function drawBasic(g: G, frame: number, c: Palette): void {
  const skinDark = shade(c.skin, 0.78);
  const shirtDark = shade(c.shirt, 0.78);
  const legA = frame === 0 ? 0 : 2;
  const legB = frame === 0 ? 2 : 0;
  px(g, 5, 3, 12, 15, OUTLINE);
  px(g, 3, 16, 16, 15, OUTLINE);
  px(g, 17, 17, 9, 6, OUTLINE); // brazos estirados
  px(g, 5, 29, 5, 12 - legA, OUTLINE);
  px(g, 12, 29, 5, 12 - legB, OUTLINE);
  px(g, 6, 30, 3, 9 - legA, c.pants);
  px(g, 13, 30, 3, 9 - legB, c.pants);
  px(g, 4, 17, 14, 13, c.shirt);
  px(g, 4, 26, 14, 4, shirtDark);
  px(g, 8, 27, 2, 3, skinDark); // rotos
  px(g, 13, 22, 3, 2, skinDark);
  px(g, 18, 18, 7, 2, c.skin);
  px(g, 18, 20, 7, 2, skinDark);
  px(g, 6, 4, 10, 13, c.skin);
  px(g, 6, 4, 10, 2, skinDark);
  // Cuencas hundidas y ceño (a medio píxel), luego los ojos.
  const skinDeep = shade(c.skin, 0.58);
  dot(g, 10.5, 8.5, skinDeep, 3, 3);
  dot(g, 13.5, 8.5, skinDeep, 3, 3);
  dot(g, 10, 7.5, shade(c.skin, 0.5), 6.5, 0.5);
  px(g, 11, 9, 2, 2, c.eye);
  px(g, 14, 9, 2, 2, c.eye);
  px(g, 10, 13, 6, 2, OUTLINE);
  px(g, 11, 13, 1, 1, 0xf2efe4);
  px(g, 14, 13, 1, 1, 0xf2efe4);
  px(g, 7, 6, 2, 3, skinDark);
  // Oreja, nariz, mejilla hundida, mandíbula y mechones sueltos.
  dot(g, 7.5, 9.5, skinDark, 1.5, 3);
  dot(g, 8, 10, c.skin, 0.5, 2);
  dot(g, 16, 11, skinDeep, 0.5, 1);
  dot(g, 14, 11.5, skinDark, 1.5, 1);
  dot(g, 10, 15, shade(c.skin, 0.7), 6, 0.5);
  for (const [hx, hy, hw] of [[6.5, 3.5, 1.5], [9, 3, 1], [12.5, 3.5, 2], [15, 3, 0.5]] as const) dot(g, hx, hy, 0x3a3028, hw, 1);
  // Cuello de la camisa y mangas rotas en los brazos estirados.
  dot(g, 8, 17, shirtDark, 6, 0.5);
  dot(g, 10, 17, c.skin, 2, 1);
  px(g, 18, 18, 2.5, 4, c.shirt);
  dot(g, 18, 21.5, shirtDark, 2.5, 0.5);
  dot(g, 20.5, 18.5, c.shirt, 0.5, 1);
  dot(g, 20.5, 20.5, c.shirt, 0.5, 0.5);
  // Pliegues.
  dot(g, 7, 21, shirtDark, 0.5, 3);
  dot(g, 15.5, 19, shirtDark, 0.5, 4);
  // Zapatos y agujeros en el pantalón.
  for (const [lx, L] of [[6, legA], [13, legB]] as const) {
    px(g, lx, 38 - L, 3, 1, 0x3a2e26);
    dot(g, lx + 3, 38.5 - L, 0x3a2e26, 0.5, 0.5);
    dot(g, lx, 38 - L, 0x5a4a3e, 1.5, 0.5);
  }
  dot(g, 6.5, 33 - legA / 2, c.skin, 1.5, 1);
  dot(g, 14, 34.5 - legB / 2, skinDark, 1, 0.5);
  // Detalles finos (a doble resolución): pupilas y brillo, dientes, manchas, dedos, roturas y sangre.
  const eyeDark = shade(c.eye, 0.5);
  for (const ex of [11, 14]) {
    dot(g, ex + 0.5, 9.5, eyeDark, 1, 1);
    dot(g, ex, 9, 0xffffff);
  }
  dot(g, 12.5, 13, 0xd8d4c4);
  dot(g, 15, 13.5, 0xb8b4a4);
  dot(g, 10.5, 14, 0x5a1a1a, 4, 0.5);
  dot(g, 7.5, 10.5, skinDark, 1, 1);
  dot(g, 14.5, 6, skinDark, 1.5, 0.5);
  dot(g, 9, 15.5, shade(c.skin, 0.65), 1, 0.5);
  dot(g, 12, 5, shade(c.skin, 1.15), 3, 0.5);
  // Dedos de las manos estiradas.
  dot(g, 23, 19.5, skinDark, 2, 0.5);
  dot(g, 23.5, 20.5, shade(c.skin, 0.6), 1.5, 0.5);
  dot(g, 18, 18, shade(c.skin, 1.15), 5, 0.5);
  // Camisa: bajo deshilachado, costura y sangre.
  for (const x of [4.5, 7, 10.5, 13, 16.5]) dot(g, x, 29.5, x % 2 ? skinDark : OUTLINE, 1, 0.5);
  dot(g, 10.5, 17, shirtDark, 0.5, 9);
  dot(g, 15, 18, 0x8a2a2a, 0.5, 2);
  dot(g, 14.5, 20, 0x8a2a2a, 1, 0.5);
  dot(g, 6, 20.5, shade(c.shirt, 1.18), 2, 0.5);
}

/** Corredor: camiseta de deporte con raya y pelo de punta. */
function drawRunner(g: G, frame: number): void {
  drawBasic(g, frame, LOOK.runner);
  px(g, 4, 22, 14, 2, 0xf2efe4);
  px(g, 6, 1, 2, 3, OUTLINE);
  px(g, 10, 0, 2, 4, OUTLINE);
  px(g, 14, 1, 2, 3, OUTLINE);
  px(g, 6, 2, 10, 2, 0x3a2a1a);
}

/** Escupidor: boca abierta con ácido que gotea y bultos verdes en el cuello. */
function drawSpitter(g: G, frame: number): void {
  drawBasic(g, frame, LOOK.spitter);
  px(g, 10, 12, 6, 4, OUTLINE);
  px(g, 11, 13, 4, 2, 0x9cff4a);
  px(g, 12, 15, 2, 3 + frame, 0x9cff4a);
  px(g, 5, 15, 3, 3, 0x9cff4a);
  px(g, 15, 16, 2, 2, 0x7ad83a);
}

/** Chillón: flaco y pálido, pelo largo revuelto y una boca enorme abierta. */
function drawScreamer(g: G, frame: number): void {
  drawBasic(g, frame, LOOK.screamer);
  // Pelo largo y oscuro cayendo por los lados.
  px(g, 5, 2, 12, 3, 0x2a2a30);
  px(g, 4, 4, 3, 11, 0x2a2a30);
  px(g, 15, 4, 2, 8, 0x2a2a30);
  // Ojos en blanco y boca desencajada.
  px(g, 10, 11, 7, 6, OUTLINE);
  px(g, 11, 12, 5, 4, 0x5a1a1a);
  px(g, 12, 13, 3, 2, 0x2a0a0a);
  // Camisa rota.
  px(g, 6, 24, 3, 2, shade(LOOK.screamer.skin, 0.8));
}

/** Explosivo: barriga hinchada con pústulas naranjas que brillan. */
function drawExploder(g: G, frame: number): void {
  drawBasic(g, frame, LOOK.exploder);
  const belly = LOOK.exploder.skin;
  g.fillStyle(OUTLINE, 1);
  g.fillEllipse(11, 24, 20, 16);
  g.fillStyle(belly, 1);
  g.fillEllipse(11, 24, 17, 13);
  g.fillStyle(shade(belly, 0.8), 1);
  g.fillEllipse(12, 27, 13, 6);
  const glow = frame === 0 ? 0xff8a2a : 0xffc04a;
  px(g, 6, 21, 3, 3, glow);
  px(g, 13, 19, 2, 2, glow);
  px(g, 14, 25, 3, 3, glow);
  px(g, 9, 27, 2, 2, glow);
}

/** El doctor: cuerpo de bruto con bata blanca manchada, mascarilla y gorro de quirófano. */
function drawDoctor(g: G, frame: number): void {
  const c = LOOK.doctor;
  drawBrute(g, frame, c.skin, c.pants);
  // Bata blanca abierta sobre el torso y los brazos.
  px(g, 4, 13, 9, 24, c.shirt);
  px(g, 23, 13, 9, 24, c.shirt);
  px(g, 1, 16, 5, 14, shade(c.shirt, 0.85));
  px(g, 31, 16, 6, 14, shade(c.shirt, 0.85));
  px(g, 12, 13, 1, 24, shade(c.shirt, 0.7));
  px(g, 23, 13, 1, 24, shade(c.shirt, 0.7));
  px(g, 6, 26, 4, 5, 0xa83a3a); // sangre
  px(g, 26, 18, 3, 3, 0xa83a3a);
  // Gorro y mascarilla verdes.
  px(g, 13, 2, 10, 3, 0x4a9a7a);
  px(g, 14, 9, 8, 4, 0x6ab89a);
  px(g, 14, 9, 8, 1, shade(0x6ab89a, 0.8));
}

/** Bruto: espaldas anchas, brazos enormes y cabeza pequeña. */
function drawBrute(g: G, frame: number, skin: number, pants: number): void {
  const dark = shade(skin, 0.75);
  const legA = frame === 0 ? 0 : 3;
  const legB = frame === 0 ? 3 : 0;
  // Piernas.
  px(g, 8, 36, 8, 16 - legA, OUTLINE);
  px(g, 20, 36, 8, 16 - legB, OUTLINE);
  px(g, 9, 37, 6, 13 - legA, pants);
  px(g, 21, 37, 6, 13 - legB, pants);
  // Torso y brazos.
  px(g, 3, 12, 30, 27, OUTLINE);
  px(g, 0, 15, 7, 20, OUTLINE);
  px(g, 30, 15, 8, 20, OUTLINE);
  px(g, 4, 13, 28, 25, skin);
  px(g, 4, 31, 28, 7, pants);
  px(g, 4, 29, 28, 2, 0x2a2a2a); // cinturón
  px(g, 1, 16, 5, 18, dark);
  px(g, 31, 16, 6, 18, dark);
  px(g, 1, 31, 5, 3, skin);
  px(g, 31, 31, 6, 3, skin);
  px(g, 10, 18, 7, 2, dark); // pecho
  px(g, 19, 18, 7, 2, dark);
  px(g, 17, 21, 2, 7, dark);
  px(g, 8, 24, 4, 3, 0xa83a3a); // heridas
  px(g, 24, 15, 3, 2, 0xa83a3a);
  // Cabeza pequeña hundida entre los hombros.
  px(g, 12, 2, 12, 12, OUTLINE);
  px(g, 13, 3, 10, 10, skin);
  px(g, 13, 3, 10, 2, dark);
  px(g, 15, 7, 2, 2, 0xff4a3a);
  px(g, 20, 7, 2, 2, 0xff4a3a);
  px(g, 15, 10, 7, 2, OUTLINE);
  px(g, 16, 10, 1, 1, 0xf2efe4);
  px(g, 20, 10, 1, 1, 0xf2efe4);
  // Detalles finos: brillo en los ojos, dientes, músculos, venas y puntos de sutura.
  dot(g, 15, 7, 0xffd0c0);
  dot(g, 20, 7, 0xffd0c0);
  dot(g, 18, 10.5, 0xd8d4c4, 1, 0.5);
  dot(g, 10, 17.5, shade(skin, 1.18), 6, 0.5);
  dot(g, 19, 17.5, shade(skin, 1.18), 6, 0.5);
  dot(g, 13, 23, dark, 0.5, 4);
  dot(g, 22.5, 23, dark, 0.5, 4);
  dot(g, 2, 17, shade(skin, 1.15), 0.5, 12);
  dot(g, 32, 17, shade(skin, 1.15), 0.5, 12);
  dot(g, 3.5, 22, shade(skin, 0.6), 0.5, 3);
  dot(g, 34, 20, shade(skin, 0.6), 0.5, 4);
  for (let k = 0; k < 4; k++) dot(g, 7.5 + k, 25.5, OUTLINE, 0.5, 0.5);
  dot(g, 7.5, 25, OUTLINE, 3.5, 0.5);
  for (const x of [1.5, 3, 4.5]) dot(g, x, 33.5, shade(skin, 0.7), 0.5, 0.5);
  for (const x of [31.5, 33, 34.5, 36]) dot(g, x, 33.5, shade(skin, 0.7), 0.5, 0.5);
  dot(g, 24, 29.5, 0xc9a64a, 2, 1);
}
