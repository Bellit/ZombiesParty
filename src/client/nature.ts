import Phaser from 'phaser';
import { Rng } from '../sim/rng';
import { HI, makeHi, OUTLINE, px, shade, type G } from './pixel';

/**
 * Árboles, arbustos, tocones y restos a doble resolución. Las copas se hacen con matas de
 * hojas: cada una con su sombra abajo, su luz arriba a la izquierda y hojitas sueltas, para que
 * se vea el volumen. Todo en coordenadas dobles (w y h de siempre × HI).
 */

interface Clump {
  x: number;
  y: number;
  r: number;
}

interface Leaves {
  dark: number;
  base: number;
  light: number;
  shine: number;
}

/** Copa de matas de hojas (de atrás adelante). */
function foliage(g: G, rng: Rng, clumps: Clump[], c: Leaves): void {
  // Contorno de toda la copa primero: así las matas se funden en una sola silueta.
  g.fillStyle(OUTLINE, 1);
  for (const k of clumps) g.fillCircle(k.x, k.y, k.r + 2);
  const sorted = [...clumps].sort((a, b) => a.y - b.y);
  for (const k of sorted) {
    g.fillStyle(c.dark, 1);
    g.fillCircle(k.x, k.y, k.r);
    g.fillStyle(c.base, 1);
    g.fillCircle(k.x - k.r * 0.08, k.y - k.r * 0.16, k.r * 0.84);
    g.fillStyle(c.light, 1);
    g.fillCircle(k.x - k.r * 0.28, k.y - k.r * 0.36, k.r * 0.44);
    // Hojitas: claras arriba, oscuras abajo.
    const n = Math.round(k.r * 1.6);
    for (let i = 0; i < n; i++) {
      const a = rng.next() * Math.PI * 2;
      const d = Math.sqrt(rng.next()) * (k.r - 3);
      const x = Math.round(k.x + Math.cos(a) * d);
      const y = Math.round(k.y + Math.sin(a) * d);
      const up = y < k.y - k.r * 0.2;
      const col = up ? (rng.next() < 0.4 ? c.shine : c.light) : y > k.y + k.r * 0.3 ? shade(c.dark, 0.85) : rng.next() < 0.5 ? c.dark : c.light;
      px(g, x, y, 2, 2, col);
      if (!up) px(g, x + 1, y + 2, 1, 1, shade(c.dark, 0.8));
    }
  }
}

/** Tronco que se ensancha abajo, con corteza a rayas y raíces. */
function trunk(g: G, rng: Rng, cx: number, ground: number, top: number, w: number): void {
  const bark = 0x7a5232;
  const h = ground - top;
  for (let y = 0; y <= h; y++) {
    const t = y / h;
    const half = Math.round(w / 2 + t * t * 3);
    const yy = top + y;
    px(g, cx - half - 2, yy, half * 2 + 4, 1, OUTLINE);
    px(g, cx - half, yy, half * 2, 1, bark);
    px(g, cx - half, yy, Math.max(2, Math.round(half * 0.6)), 1, 0x93653f);
    px(g, cx + half - 3, yy, 3, 1, 0x5e3e25);
  }
  // Raíces a los lados.
  for (const s of [-1, 1]) {
    px(g, cx + s * (w / 2 + 3) - (s < 0 ? 4 : 0), ground - 3, 6, 4, OUTLINE);
    px(g, cx + s * (w / 2 + 3) - (s < 0 ? 3 : 0), ground - 2, 4, 2, s < 0 ? 0x93653f : 0x5e3e25);
  }
  // Vetas de la corteza.
  for (let i = 0; i < 7; i++) {
    const x = cx + rng.int(-w / 2 + 2, w / 2 - 2);
    const y = rng.int(top + 2, ground - 6);
    px(g, x, y, 1, rng.int(3, 7), 0x5a3a22);
  }
}

function shadowUnder(g: G, cx: number, ground: number, w: number, h: number): void {
  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(cx + 6, ground, w + 10, h + 4);
  g.fillStyle(0x000000, 0.14);
  g.fillEllipse(cx + 2, ground, w * 0.7, h * 0.7);
}

/** Variantes de árbol: el cliente elige una por casilla. */
export const TREE_VARIANTS = [
  { key: 'obj_tree', fw: 56, h: 74 },
  { key: 'obj_tree_tall', fw: 56, h: 104 },
  { key: 'obj_pine', fw: 56, h: 100 },
  { key: 'obj_birch', fw: 56, h: 86 },
  { key: 'obj_oak', fw: 80, h: 84 },
];

/** Pino: pisos de ramas en triángulo, con picos abajo y luz a la izquierda. */
function pine(g: G, rng: Rng, cx: number, ground: number, height: number): void {
  const tiers = 5;
  const top = ground - height;
  for (let k = 0; k < tiers; k++) {
    const t = k / (tiers - 1);
    const yb = top + 40 + t * (height - 70);
    const half = 14 + t * 24;
    const yt = yb - 30 - (1 - t) * 6;
    const tri = (dx: number, dy: number, grow: number, c: number) => {
      g.fillStyle(c, 1);
      g.fillTriangle(cx + dx, yt + dy - grow, cx - half + dx - grow, yb + dy + grow, cx + half + dx + grow, yb + dy + grow);
    };
    tri(0, 0, 2, OUTLINE);
    tri(0, 0, 0, 0x1f5a34);
    g.fillStyle(0x2c7142, 1);
    g.fillTriangle(cx, yt + 2, cx - half + 2, yb - 1, cx + 2, yb - 1);
    g.fillStyle(0x3d8a52, 1);
    g.fillTriangle(cx - 1, yt + 6, cx - half * 0.6, yb - 4, cx - 3, yb - 6);
    // Picos del borde de abajo.
    for (let x = -half + 4; x < half - 2; x += 6) {
      g.fillStyle(OUTLINE, 1);
      g.fillTriangle(cx + x - 3, yb, cx + x + 3, yb, cx + x, yb + 5);
      g.fillStyle(x < 0 ? 0x2c7142 : 0x1f5a34, 1);
      g.fillTriangle(cx + x - 2, yb - 1, cx + x + 2, yb - 1, cx + x, yb + 3);
    }
    for (let i = 0; i < 10 + k * 3; i++) {
      const x = cx + rng.int(-half + 6, half - 6);
      const y = rng.int(yt + 10, yb - 3);
      px(g, x, y, 2, 1, x < cx ? 0x4f9c62 : 0x174a2a);
    }
  }
}

export interface NatureSizes {
  tree: { key: string; fw: number; h: number };
  fruitTree: { key: string; fw: number; h: number };
  bush: { key: string; fw: number; h: number };
}

export function generateNature(scene: Phaser.Scene, s: NatureSizes): void {
  const hi = (key: string, w: number, h: number, draw: (g: G) => void) => makeHi(scene, key, w, h, draw, false);

  // Árbol: copa alta de varias matas.
  {
    const { fw, h } = s.tree;
    hi(s.tree.key, fw, fw / 2 + h, (g) => {
      const rng = new Rng(11);
      const cx = (fw / 2) * HI;
      const ground = (h + fw / 4) * HI;
      shadowUnder(g, cx, ground, 76, 26);
      trunk(g, rng, cx, ground, ground - 66, 14);
      foliage(
        g,
        rng,
        [
          { x: cx - 24, y: ground - 82, r: 24 },
          { x: cx + 24, y: ground - 84, r: 24 },
          { x: cx - 8, y: ground - 112, r: 26 },
          { x: cx + 14, y: ground - 118, r: 22 },
          { x: cx - 2, y: ground - 136, r: 18 },
          { x: cx - 30, y: ground - 102, r: 16 },
          { x: cx + 32, y: ground - 104, r: 15 },
          { x: cx + 2, y: ground - 80, r: 22 },
        ],
        { dark: 0x2f6a30, base: 0x3f8538, light: 0x58a44a, shine: 0x7cc464 },
      );
    });
  }

  // Chopo: alto y estrecho.
  {
    const t = TREE_VARIANTS[1];
    hi(t.key, t.fw, t.fw / 2 + t.h, (g) => {
      const rng = new Rng(13);
      const cx = (t.fw / 2) * HI;
      const ground = (t.h + t.fw / 4) * HI;
      shadowUnder(g, cx, ground, 56, 20);
      trunk(g, rng, cx, ground, ground - 70, 12);
      const clumps: { x: number; y: number; r: number }[] = [];
      for (let k = 0; k < 7; k++) clumps.push({ x: cx + (k % 2 ? 9 : -9) + rng.int(-3, 3), y: ground - 70 - k * 20, r: 20 - Math.abs(k - 2) * 1.6 });
      clumps.push({ x: cx, y: ground - 196, r: 11 });
      foliage(g, rng, clumps, { dark: 0x2a6230, base: 0x3a7c38, light: 0x52984a, shine: 0x74b85e });
    });
  }
  // Pino.
  {
    const t = TREE_VARIANTS[2];
    hi(t.key, t.fw, t.fw / 2 + t.h, (g) => {
      const rng = new Rng(17);
      const cx = (t.fw / 2) * HI;
      const ground = (t.h + t.fw / 4) * HI;
      shadowUnder(g, cx, ground, 66, 22);
      // El tronco sube hasta meterse bajo el piso de ramas de abajo (si no, se ve un hueco).
      trunk(g, rng, cx, ground, ground - 70, 10);
      pine(g, rng, cx, ground - 20, 176);
    });
  }
  // Abedul: tronco blanco con manchas negras y hojas claras.
  {
    const t = TREE_VARIANTS[3];
    hi(t.key, t.fw, t.fw / 2 + t.h, (g) => {
      const rng = new Rng(19);
      const cx = (t.fw / 2) * HI;
      const ground = (t.h + t.fw / 4) * HI;
      shadowUnder(g, cx, ground, 60, 20);
      for (let y = ground - 110; y <= ground; y++) {
        px(g, cx - 7, y, 14, 1, OUTLINE);
        px(g, cx - 5, y, 10, 1, 0xeeeae0);
        px(g, cx + 2, y, 3, 1, 0xc8c4ba);
      }
      for (let i = 0; i < 12; i++) px(g, cx - 5 + rng.int(0, 6), rng.int(ground - 106, ground - 4), rng.int(2, 5), 2, 0x2a2a2a);
      foliage(
        g,
        rng,
        [
          { x: cx - 18, y: ground - 100, r: 18 },
          { x: cx + 18, y: ground - 106, r: 18 },
          { x: cx - 4, y: ground - 128, r: 20 },
          { x: cx + 6, y: ground - 150, r: 15 },
          { x: cx - 22, y: ground - 126, r: 12 },
        ],
        { dark: 0x5a8a2e, base: 0x74a83a, light: 0x92c450, shine: 0xc0e07a },
      );
    });
  }
  // Roble: copa ancha y baja, tronco grueso.
  {
    const t = TREE_VARIANTS[4];
    hi(t.key, t.fw, t.fw / 2 + t.h, (g) => {
      const rng = new Rng(29);
      const cx = (t.fw / 2) * HI;
      const ground = (t.h + t.fw / 4) * HI;
      shadowUnder(g, cx, ground, 120, 36);
      trunk(g, rng, cx, ground, ground - 70, 20);
      foliage(
        g,
        rng,
        [
          { x: cx - 44, y: ground - 92, r: 24 },
          { x: cx + 44, y: ground - 94, r: 24 },
          { x: cx - 22, y: ground - 120, r: 30 },
          { x: cx + 22, y: ground - 124, r: 30 },
          { x: cx, y: ground - 148, r: 24 },
          { x: cx - 2, y: ground - 92, r: 26 },
          { x: cx - 50, y: ground - 116, r: 16 },
          { x: cx + 52, y: ground - 118, r: 16 },
        ],
        { dark: 0x2c5e28, base: 0x3c7832, light: 0x529444, shine: 0x78b45c },
      );
    });
  }

  // Frutal: más bajo y redondo, con manzanas brillantes.
  {
    const { fw, h } = s.fruitTree;
    hi(s.fruitTree.key, fw, fw / 2 + h, (g) => {
      const rng = new Rng(23);
      const cx = (fw / 2) * HI;
      const ground = (h + fw / 4) * HI;
      shadowUnder(g, cx, ground, 72, 24);
      trunk(g, rng, cx, ground, ground - 48, 12);
      foliage(
        g,
        rng,
        [
          { x: cx - 20, y: ground - 62, r: 22 },
          { x: cx + 20, y: ground - 64, r: 22 },
          { x: cx - 4, y: ground - 88, r: 24 },
          { x: cx + 2, y: ground - 60, r: 20 },
        ],
        { dark: 0x3d7a2e, base: 0x4f9439, light: 0x68ae4c, shine: 0x8fd06c },
      );
      for (const [x, y] of [[-24, -58], [12, -54], [-6, -78], [22, -74], [-18, -90], [8, -98], [30, -60], [-30, -72], [0, -66]]) {
        g.fillStyle(OUTLINE, 1);
        g.fillCircle(cx + x, ground + y, 4);
        g.fillStyle(0xc83a30, 1);
        g.fillCircle(cx + x, ground + y, 3);
        px(g, cx + x - 2, ground + y - 2, 2, 2, 0xff8a70);
        px(g, cx + x, ground + y - 5, 1, 2, 0x5a3a22);
      }
    });
  }

  // Arbusto: tres matas bajas y alguna flor.
  {
    const { fw, h } = s.bush;
    hi(s.bush.key, fw, fw / 2 + h, (g) => {
      const rng = new Rng(37);
      const cx = (fw / 2) * HI;
      const ground = (h + fw / 4) * HI;
      shadowUnder(g, cx, ground, 58, 18);
      foliage(
        g,
        rng,
        [
          { x: cx - 14, y: ground - 12, r: 14 },
          { x: cx + 14, y: ground - 12, r: 14 },
          { x: cx, y: ground - 22, r: 16 },
        ],
        { dark: 0x2f6a30, base: 0x3f8538, light: 0x5aa64c, shine: 0x80c668 },
      );
      for (const [x, y, c] of [[10, -26, 0xe38aa6], [-16, -14, 0xf0e070], [4, -12, 0xf4f0e4], [-6, -30, 0xe38aa6]] as const) {
        px(g, x + cx - 1, y + ground, 3, 3, c);
        px(g, x + cx, y + ground + 1, 1, 1, 0xf6d040);
      }
    });
  }

  // Tocón: anillos y corteza.
  hi('stump', 24, 16, (g) => {
    g.fillStyle(0x000000, 0.2);
    g.fillEllipse(26, 24, 34, 12);
    g.fillStyle(OUTLINE, 1);
    g.fillEllipse(24, 20, 32, 16);
    px(g, 8, 9, 32, 12, OUTLINE);
    px(g, 10, 10, 28, 11, 0x7a5232);
    px(g, 10, 10, 10, 11, 0x93653f);
    px(g, 32, 10, 6, 11, 0x5e3e25);
    g.fillStyle(OUTLINE, 1);
    g.fillEllipse(24, 10, 30, 12);
    g.fillStyle(0xc29358, 1);
    g.fillEllipse(24, 10, 26, 9);
    g.lineStyle(1, 0xa07440, 1);
    g.strokeEllipse(24, 10, 18, 6);
    g.strokeEllipse(24, 10, 9, 3);
    px(g, 23, 9, 2, 2, 0x8a6232);
  });

  // Restos de lo saqueado: cascotes con su luz y su sombra.
  hi('rubble', 40, 20, (g) => {
    const rng = new Rng(5);
    for (let i = 0; i < 14; i++) {
      const x = rng.int(16, 60);
      const y = rng.int(10, 28);
      const w = rng.int(3, 7);
      const h = rng.int(2, 4);
      const c = rng.pick([0x6f6a5e, 0x8a8374, 0x5a5448, 0x9a8f7a]);
      px(g, x + 1, y + h, w, 1, 0x000000, 0.25);
      px(g, x - 1, y - 1, w + 2, h + 2, OUTLINE);
      px(g, x, y, w, h, c);
      px(g, x, y, w, 1, shade(c, 1.2));
    }
  });
}
