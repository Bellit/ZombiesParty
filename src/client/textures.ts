import Phaser from 'phaser';
import { Rng } from '../sim/rng';
import type { LootKind } from '../sim/types';
import { generateDefenseTextures } from './defenses';
import { generateProps } from './props';
import { generateWalls } from './walls';
import { make, OUTLINE, px, shade, type G } from './pixel';

/**
 * Gráficos provisionales generados por código. Cada clave de textura se
 * sustituirá más adelante por su sprite definitivo sin tocar la lógica.
 */

/** Rombo isométrico píxel a píxel (bordes en escalera 2:1, sin antialias). */
function diamond(g: G, ox: number, oy: number, w: number, color: number, alpha = 1): void {
  const h = w / 2;
  const half = h / 2;
  g.fillStyle(color, alpha);
  for (let row = 0; row < h; row++) {
    const k = row < half ? row + 1 : h - row;
    const hw = k * 2;
    g.fillRect(ox + w / 2 - hw, oy + row, hw * 2, 1);
  }
}

function diamondOutline(g: G, ox: number, oy: number, w: number, color: number, alpha = 1): void {
  const h = w / 2;
  const half = h / 2;
  g.fillStyle(color, alpha);
  for (let row = 0; row < h; row++) {
    const k = row < half ? row + 1 : h - row;
    const hw = k * 2;
    g.fillRect(ox + w / 2 - hw, oy + row, 2, 1);
    g.fillRect(ox + w / 2 + hw - 2, oy + row, 2, 1);
  }
}

function inDiamond(x: number, y: number, w: number, margin = 2): boolean {
  const h = w / 2;
  return Math.abs(x - w / 2) / (w / 2 - margin) + Math.abs(y - h / 2) / (h / 2 - margin / 2) <= 1;
}

function speckle(g: G, rng: Rng, w: number, count: number, colors: number[], size = 1): void {
  for (let i = 0; i < count; i++) {
    const x = rng.int(0, w - 1);
    const y = rng.int(0, w / 2 - 1);
    if (!inDiamond(x, y, w)) continue;
    px(g, x, y, size, 1, rng.pick(colors));
  }
}

interface CubeStyle {
  top: number;
  left: number;
  right: number;
  outline?: number;
}

/**
 * Bloque isométrico: rombo superior de ancho fw y caras laterales de alto h.
 * Tamaño de la textura: fw x (fw/2 + h).
 */
function cube(g: G, fw: number, h: number, s: CubeStyle): void {
  const half = fw / 2;
  const q = fw / 4;
  for (let x = 0; x < half; x++) {
    const top = q + Math.floor(x / 2);
    px(g, x, top, 1, h, s.left);
  }
  for (let x = half; x < fw; x++) {
    const top = half - Math.floor((x - half) / 2) - 1;
    px(g, x, top, 1, h + 1, s.right);
  }
  diamond(g, 0, 0, fw, s.top);
  const o = s.outline ?? OUTLINE;
  // Contorno exterior para que lea bien sobre el suelo.
  for (let x = 0; x < half; x++) px(g, x, q + Math.floor(x / 2) + h, 1, 1, o);
  for (let x = half; x < fw; x++) px(g, x, half - Math.floor((x - half) / 2) - 1 + h, 1, 1, o);
  px(g, 0, q, 1, h, o);
  px(g, fw - 1, q, 1, h, o);
  diamondOutline(g, 0, 0, fw, shade(s.top, 1.15));
}

export interface CubeTexture {
  key: string;
  fw: number;
  h: number;
}

/** Origen de un bloque para que su base quede centrada en la casilla. */
export function cubeOrigin(t: CubeTexture): { x: number; y: number } {
  return { x: 0.5, y: (t.h + t.fw / 4) / (t.fw / 2 + t.h) };
}

export const CUBES: Record<LootKind | 'wall', CubeTexture> = {
  wall: { key: 'obj_wall', fw: 64, h: 44 },
  crate: { key: 'obj_crate', fw: 40, h: 22 },
  furniture: { key: 'obj_furniture', fw: 48, h: 24 },
  car: { key: 'obj_car', fw: 60, h: 18 },
  scrap: { key: 'obj_scrap', fw: 44, h: 12 },
  ammoBox: { key: 'obj_ammoBox', fw: 36, h: 18 },
  tree: { key: 'obj_tree', fw: 56, h: 74 },
  bush: { key: 'obj_bush', fw: 40, h: 16 },
  // La valla usa texturas por vecinos (defenses.ts); esto solo da su altura.
  fence: { key: 'obj_fence_0', fw: 64, h: 22 },
  bus: { key: 'obj_bus', fw: 64, h: 38 },
  moto: { key: 'obj_moto', fw: 36, h: 14 },
  chest: { key: 'obj_chest', fw: 38, h: 18 },
  pump: { key: 'prop_pump', fw: 40, h: 34 },
};

export const GROUND_KEYS = {
  grass: ['tile_grass0', 'tile_grass1', 'tile_grass2'],
  road: 'tile_road',
  roadLineX: 'tile_road_line_x',
  roadLineY: 'tile_road_line_y',
  sidewalk: 'tile_sidewalk',
  floor: 'tile_floor',
  asphalt: 'tile_asphalt',
};

export function generateTextures(scene: Phaser.Scene): void {
  const rng = new Rng(42);
  const T = 64;

  // ---- Suelo
  const grassCols = [0x5d9e4a, 0x5a9a47, 0x62a44e];
  grassCols.forEach((base, i) =>
    make(scene, GROUND_KEYS.grass[i], T, T / 2, (g) => {
      diamond(g, 0, 0, T, base);
      speckle(g, rng, T, 90, [shade(base, 1.15), shade(base, 0.85), shade(base, 0.92)]);
      speckle(g, rng, T, 6, [0xe8d86a, 0xf0f0e0, 0xd97a9a]);
    }),
  );
  make(scene, GROUND_KEYS.road, T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0x4b4f5c);
    speckle(g, rng, T, 70, [0x555a68, 0x434753, 0x3e414c]);
  });
  // Línea discontinua amarilla en el centro, siguiendo la dirección de la carretera.
  make(scene, GROUND_KEYS.roadLineX, T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0x4b4f5c);
    speckle(g, rng, T, 70, [0x555a68, 0x434753]);
    for (let i = 0; i < 8; i++) px(g, 22 + i * 2, 11 + i, 2, 1, 0xe6c84a);
  });
  make(scene, GROUND_KEYS.roadLineY, T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0x4b4f5c);
    speckle(g, rng, T, 70, [0x555a68, 0x434753]);
    for (let i = 0; i < 8; i++) px(g, 40 - i * 2, 11 + i, 2, 1, 0xe6c84a);
  });
  make(scene, GROUND_KEYS.sidewalk, T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0x9a978e);
    speckle(g, rng, T, 40, [0xa8a59b, 0x8c8980]);
    for (let x = 4; x < T - 4; x += 2) if (inDiamond(x, 16, T)) px(g, x, 16, 1, 1, 0x7d7a72);
  });
  make(scene, GROUND_KEYS.floor, T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0x9c6b43);
    // Tablones en diagonal.
    for (let y = 0; y < T / 2; y++) {
      for (let x = 0; x < T; x++) {
        if (!inDiamond(x, y, T, 1)) continue;
        if ((x + 2 * y) % 12 === 0) px(g, x, y, 1, 1, 0x7e5433);
      }
    }
    speckle(g, rng, T, 30, [0xa87650, 0x8f6140]);
  });
  make(scene, GROUND_KEYS.asphalt, T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0x5b5e66);
    speckle(g, rng, T, 60, [0x666a73, 0x50535b, 0x3d3f45]);
  });
  make(scene, 'tile_zone', T, T / 2, (g) => {
    diamondOutline(g, 0, 0, T, 0xffffff);
  });
  make(scene, 'tile_ghost', T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0xffffff, 0.35);
    diamondOutline(g, 0, 0, T, 0xffffff);
  });

  // ---- Objetos (bloques)
  make(scene, CUBES.wall.key, 64, 32 + CUBES.wall.h, (g) => {
    const h = CUBES.wall.h;
    cube(g, 64, h, { top: 0xc9b48f, left: 0xb0745a, right: 0x8f5a45 });
    // Ladrillos en las caras.
    for (let row = 0; row < h; row += 6) {
      for (let x = 1; x < 32; x++) {
        const y = 16 + Math.floor(x / 2) + row;
        if (row > 0) px(g, x, y, 1, 1, 0x93604b);
        if (((x + (row / 6) * 4) % 8) === 0) px(g, x, y, 1, 6, 0x93604b);
      }
      for (let x = 32; x < 63; x++) {
        const y = 31 - Math.floor((x - 32) / 2) + row;
        if (row > 0) px(g, x, y, 1, 1, 0x74483a);
        if (((x + (row / 6) * 4) % 8) === 0) px(g, x, y, 1, 6, 0x74483a);
      }
    }
  });
  make(scene, CUBES.crate.key, 40, 20 + CUBES.crate.h, (g) => {
    cube(g, 40, CUBES.crate.h, { top: 0xc89a5c, left: 0xa87943, right: 0x8a6234 });
    // Tablas.
    px(g, 4, 14, 14, 1, 0x6e4a26);
    px(g, 22, 14, 14, 1, 0x5c3d1f);
    diamondOutline(g, 6, 3, 28, 0x9c7240);
  });
  make(scene, CUBES.furniture.key, 48, 24 + CUBES.furniture.h, (g) => {
    cube(g, 48, CUBES.furniture.h, { top: 0x8a5a3a, left: 0x6f452b, right: 0x5a3722 });
    px(g, 6, 22, 16, 2, 0xd4b06a); // tiradores
    px(g, 28, 22, 14, 2, 0xb8954f);
  });
  make(scene, CUBES.car.key, 60, 30 + CUBES.car.h, (g) => {
    cube(g, 60, CUBES.car.h, { top: 0xc8463c, left: 0xa3352d, right: 0x842a24 });
    diamond(g, 12, 6, 36, 0x2b3a55); // cristales
    diamondOutline(g, 12, 6, 36, 0x7fa3c9);
    px(g, 4, 30, 6, 6, OUTLINE); // ruedas
    px(g, 22, 39, 6, 6, OUTLINE);
    px(g, 34, 39, 6, 6, OUTLINE);
    px(g, 50, 30, 6, 6, OUTLINE);
  });
  make(scene, CUBES.scrap.key, 44, 22 + CUBES.scrap.h, (g) => {
    cube(g, 44, CUBES.scrap.h, { top: 0x8d8f94, left: 0x6c6e73, right: 0x55575b });
    for (let i = 0; i < 14; i++) {
      px(g, rng.int(6, 36), rng.int(4, 16), rng.int(2, 5), rng.int(1, 3), rng.pick([0xb0603a, 0xa3a5aa, 0x6c4a3a]));
    }
  });
  {
    // Caja de munición militar.
    const { fw, h } = CUBES.ammoBox;
    const hw = fw / 2;
    make(scene, CUBES.ammoBox.key, fw, hw + h, (g) => {
      cube(g, fw, h, { top: 0x7d8a4a, left: 0x5f6b3a, right: 0x4b552e });
      // Franja amarilla y balas en la tapa.
      for (let x = 2; x < hw; x++) px(g, x, fw / 4 + Math.floor(x / 2) + 7, 1, 3, 0xe6c84a);
      for (let x = hw; x < fw - 2; x++) px(g, x, hw - 1 - Math.floor((x - hw) / 2) + 7, 1, 3, 0xc9ad3c);
      for (let i = 0; i < 3; i++) {
        px(g, hw - 7 + i * 5, hw / 2 - 2, 3, 3, 0xe6c84a);
        px(g, hw - 7 + i * 5, hw / 2 - 2, 3, 1, 0xb07a3a);
      }
    });
  }

  // ---- Naturaleza
  {
    const { fw, h } = CUBES.tree;
    make(scene, CUBES.tree.key, fw, fw / 2 + h, (g) => {
      const cx = fw / 2;
      const ground = h + fw / 4; // centro de la casilla
      g.fillStyle(0x000000, 0.25);
      g.fillEllipse(cx, ground, 40, 14);
      px(g, cx - 5, ground - 30, 10, 31, OUTLINE);
      px(g, cx - 4, ground - 30, 8, 30, 0x7a5232);
      px(g, cx - 4, ground - 30, 3, 30, 0x936540);
      const blob = (x: number, y: number, rx: number, ry: number, c: number) => {
        g.fillStyle(OUTLINE, 1);
        g.fillEllipse(x, y, rx * 2 + 2, ry * 2 + 2);
        g.fillStyle(c, 1);
        g.fillEllipse(x, y, rx * 2, ry * 2);
      };
      blob(cx - 11, ground - 40, 14, 12, 0x3f7f3a);
      blob(cx + 11, ground - 42, 14, 12, 0x3a7535);
      blob(cx, ground - 56, 18, 15, 0x4b9444);
      g.fillStyle(0x6cb85e, 1);
      g.fillEllipse(cx - 5, ground - 62, 14, 8);
      g.fillEllipse(cx - 15, ground - 44, 8, 5);
    });
  }
  {
    const { fw, h } = CUBES.bush;
    make(scene, CUBES.bush.key, fw, fw / 2 + h, (g) => {
      const cx = fw / 2;
      const ground = h + fw / 4;
      g.fillStyle(OUTLINE, 1);
      g.fillEllipse(cx, ground - 7, 34, 20);
      g.fillStyle(0x3f7f3a, 1);
      g.fillEllipse(cx, ground - 7, 32, 18);
      g.fillStyle(0x56a04c, 1);
      g.fillEllipse(cx - 4, ground - 11, 18, 9);
      px(g, cx + 6, ground - 12, 2, 2, 0xd97a9a);
      px(g, cx - 9, ground - 6, 2, 2, 0xe8d86a);
    });
  }

  // ---- Vehículos y cofres (se rebuscan)
  {
    const { fw, h } = CUBES.bus;
    make(scene, CUBES.bus.key, fw, fw / 2 + h, (g) => {
      cube(g, fw, h, { top: 0xe8b830, left: 0xcf9f22, right: 0xa87f18 });
      // Ventanillas en las dos caras y franja negra.
      for (let x = 3; x < fw / 2 - 2; x++) {
        const y = fw / 4 + Math.floor(x / 2) + 6;
        if (x % 7 !== 0) px(g, x, y, 1, 9, 0x2b3a55);
        px(g, x, y + 16, 1, 2, 0x1f1f24);
      }
      for (let x = fw / 2 + 2; x < fw - 3; x++) {
        const y = fw / 2 - 1 - Math.floor((x - fw / 2) / 2) + 6;
        if (x % 7 !== 0) px(g, x, y, 1, 9, 0x22304a);
        px(g, x, y + 16, 1, 2, 0x1f1f24);
      }
      px(g, 5, fw / 4 + h - 2, 7, 7, OUTLINE);
      px(g, 22, fw / 4 + 8 + h - 2, 7, 7, OUTLINE);
      px(g, 36, fw / 4 + 8 + h - 2, 7, 7, OUTLINE);
      px(g, 52, fw / 4 + h - 2, 7, 7, OUTLINE);
    });
  }
  {
    const { fw, h } = CUBES.moto;
    make(scene, CUBES.moto.key, fw, fw / 2 + h, (g) => {
      const ground = h + fw / 4;
      g.fillStyle(0x000000, 0.25);
      g.fillEllipse(fw / 2, ground, 30, 9);
      // Ruedas y cuerpo de lado (en diagonal).
      px(g, 4, ground - 8, 8, 8, OUTLINE);
      px(g, 6, ground - 6, 4, 4, 0x5a5f6b);
      px(g, 24, ground - 14, 8, 8, OUTLINE);
      px(g, 26, ground - 12, 4, 4, 0x5a5f6b);
      px(g, 8, ground - 15, 20, 7, OUTLINE);
      px(g, 9, ground - 14, 18, 5, 0x3a6fb0);
      px(g, 12, ground - 18, 8, 4, OUTLINE); // asiento
      px(g, 13, ground - 17, 6, 2, 0x2a2a2a);
      px(g, 26, ground - 21, 2, 8, OUTLINE); // manillar
      px(g, 24, ground - 22, 6, 2, OUTLINE);
    });
  }
  {
    const { fw, h } = CUBES.chest;
    make(scene, CUBES.chest.key, fw, fw / 2 + h, (g) => {
      cube(g, fw, h, { top: 0x9a6a3c, left: 0x7d532c, right: 0x654222 });
      // Flejes de metal y cerradura dorada.
      for (const k of [0.25, 0.75]) {
        const x = Math.round((fw / 2) * k);
        px(g, x, fw / 4 + Math.floor(x / 2), 2, h, 0x5a5f6b);
        const x2 = Math.round(fw / 2 + (fw / 2) * k);
        px(g, x2, fw / 2 - 1 - Math.floor((x2 - fw / 2) / 2), 2, h + 1, 0x4a4f5a);
      }
      px(g, fw / 4 - 1, fw / 4 + Math.floor(fw / 8) + 3, 4, 5, 0xe6c84a);
      diamondOutline(g, 4, 2, fw - 8, 0x5a5f6b);
    });
  }
  // Restos de lo saqueado (marca en el suelo de que ya no queda nada).
  make(scene, 'rubble', 40, 20, (g) => {
    for (let i = 0; i < 9; i++) px(g, rng.int(8, 30), rng.int(5, 14), rng.int(2, 4), rng.int(1, 3), rng.pick([0x6f6a5e, 0x8a8374, 0x5a5448]));
  });
  make(scene, 'stump', 24, 16, (g) => {
    g.fillStyle(OUTLINE, 1);
    g.fillEllipse(12, 10, 16, 8);
    px(g, 5, 4, 14, 7, OUTLINE);
    px(g, 6, 5, 12, 6, 0x7a5232);
    g.fillStyle(0xb98a52, 1);
    g.fillEllipse(12, 5, 12, 5);
  });

  // ---- Personajes (dos fotogramas de andar cada uno)
  for (let f = 0; f < 2; f++) {
    make(scene, `player_${f}`, 24, 42, (g) => drawPlayer(g, f));
    make(scene, `zombie_${f}`, 26, 42, (g) => drawZombie(g, f));
  }
  make(scene, 'player_dead', 42, 24, (g) => {
    px(g, 2, 8, 38, 12, OUTLINE);
    px(g, 3, 9, 10, 10, 0xf0c49a);
    px(g, 13, 9, 16, 10, 0x2f8f9d);
    px(g, 29, 10, 10, 8, 0x2b3550);
  });
  make(scene, 'gun_shotgun', 22, 7, (g) => {
    px(g, 0, 1, 22, 5, OUTLINE);
    px(g, 1, 2, 9, 3, 0x8a5a3a); // culata
    px(g, 10, 2, 11, 2, 0x5a5f6b);
    px(g, 10, 4, 9, 1, 0x3a3f47);
    px(g, 12, 2, 6, 1, 0x8a909c);
  });
  make(scene, 'gun_rifle', 26, 7, (g) => {
    px(g, 0, 1, 26, 4, OUTLINE);
    px(g, 1, 2, 8, 2, 0x6f452b);
    px(g, 9, 2, 16, 2, 0x3a3f47);
    px(g, 11, 0, 7, 2, OUTLINE); // mira
    px(g, 12, 0, 5, 1, 0x8a909c);
    px(g, 10, 4, 3, 3, OUTLINE);
  });
  // Armas en el suelo.
  const weaponIcon = (key: string, w: number, h: number, draw: (g: G) => void) => make(scene, key, w, h, draw);
  weaponIcon('pk_weapon_shotgun', 22, 8, (g) => {
    px(g, 0, 2, 22, 5, OUTLINE);
    px(g, 1, 3, 9, 3, 0x8a5a3a);
    px(g, 10, 3, 11, 2, 0x8a909c);
  });
  weaponIcon('pk_weapon_rifle', 26, 8, (g) => {
    px(g, 0, 2, 26, 4, OUTLINE);
    px(g, 1, 3, 8, 2, 0x6f452b);
    px(g, 9, 3, 16, 2, 0x5a5f6b);
    px(g, 12, 0, 6, 2, OUTLINE);
  });
  weaponIcon('pk_weapon_pistol', 16, 8, (g) => {
    px(g, 0, 1, 16, 4, OUTLINE);
    px(g, 1, 2, 14, 2, 0x8a909c);
    px(g, 3, 4, 3, 3, OUTLINE);
  });
  weaponIcon('pk_weapon_axe', 18, 18, (g) => {
    for (let i = 0; i < 14; i++) px(g, 2 + i, 15 - i, 2, 2, 0x8a5a3a);
    px(g, 10, 1, 7, 8, OUTLINE);
    px(g, 11, 2, 5, 6, 0xc8d0da);
    px(g, 15, 2, 1, 6, 0xffffff);
  });
  weaponIcon('pk_weapon_machete', 20, 12, (g) => {
    px(g, 0, 7, 6, 4, OUTLINE);
    px(g, 1, 8, 4, 2, 0x2a2a2a);
    px(g, 5, 4, 15, 5, OUTLINE);
    px(g, 6, 5, 13, 3, 0xd8dde3);
    px(g, 6, 7, 13, 1, 0x9aa3ae);
  });
  weaponIcon('pk_weapon_bat', 18, 8, (g) => {
    px(g, 0, 3, 18, 3, 0xc89a5c);
  });

  make(scene, 'gun', 16, 6, (g) => {
    px(g, 0, 1, 16, 4, OUTLINE);
    px(g, 1, 2, 14, 2, 0x5a5f6b);
    px(g, 2, 2, 6, 1, 0x8a909c);
    px(g, 3, 4, 3, 2, OUTLINE);
  });
  make(scene, 'shadow', 26, 10, (g) => {
    g.fillStyle(0x000000, 0.3);
    g.fillEllipse(13, 5, 24, 9);
  });
  make(scene, 'splat', 30, 14, (g) => {
    g.fillStyle(0x3f6b2a, 0.75);
    g.fillEllipse(15, 7, 24, 10);
    g.fillStyle(0x2f5320, 0.8);
    g.fillEllipse(10, 6, 8, 4);
    g.fillEllipse(21, 9, 6, 3);
  });

  // ---- Recogibles
  make(scene, 'pk_wood', 16, 12, (g) => {
    px(g, 0, 2, 16, 9, OUTLINE);
    px(g, 1, 3, 14, 3, 0xc89a5c);
    px(g, 1, 7, 14, 3, 0xa87943);
    px(g, 13, 3, 2, 3, 0xe0bd85);
  });
  make(scene, 'pk_metal', 14, 12, (g) => {
    px(g, 0, 1, 14, 10, OUTLINE);
    px(g, 1, 2, 12, 8, 0x9aa3ae);
    px(g, 1, 2, 12, 2, 0xc8d0da);
    px(g, 3, 6, 2, 2, 0x5a616b);
    px(g, 9, 6, 2, 2, 0x5a616b);
  });
  make(scene, 'pk_ammo', 14, 12, (g) => {
    px(g, 0, 2, 14, 10, OUTLINE);
    px(g, 1, 3, 12, 8, 0x5f6b3a);
    for (let i = 0; i < 3; i++) {
      px(g, 2 + i * 4, 0, 2, 4, 0xe6c84a);
      px(g, 2 + i * 4, 0, 2, 1, 0xb07a3a);
    }
    px(g, 3, 7, 8, 1, 0xa8b46a);
  });

  // Cartuchos rojos con culote dorado.
  make(scene, 'pk_shells', 14, 12, (g) => {
    px(g, 0, 1, 14, 11, OUTLINE);
    for (let i = 0; i < 3; i++) {
      px(g, 1 + i * 4, 2, 3, 6, 0xe07a5a);
      px(g, 1 + i * 4, 8, 3, 3, 0xc9a03a);
    }
  });
  // Peine de balas de rifle, largas y finas.
  make(scene, 'pk_rifleAmmo', 14, 14, (g) => {
    px(g, 0, 9, 14, 5, OUTLINE);
    px(g, 1, 10, 12, 3, 0x5a5f6b);
    for (let i = 0; i < 4; i++) {
      px(g, 1 + i * 3, 0, 2, 10, OUTLINE);
      px(g, 1 + i * 3, 1, 2, 8, 0xd8c07a);
      px(g, 1 + i * 3, 1, 2, 2, 0xb07a3a);
    }
  });

  make(scene, 'pk_parts', 14, 12, (g) => {
    px(g, 0, 1, 14, 11, OUTLINE);
    px(g, 1, 2, 12, 9, 0x2f8a4a);
    px(g, 3, 4, 4, 3, 0x1f1f24);
    px(g, 8, 6, 3, 3, 0x1f1f24);
    px(g, 2, 8, 9, 1, 0xd9b44a);
    px(g, 7, 3, 1, 4, 0xd9b44a);
    px(g, 11, 3, 1, 1, 0xd94c4c);
  });

  // Plano: hoja azul con dibujo blanco y una esquina doblada.
  make(scene, 'pk_blueprint', 18, 14, (g) => {
    px(g, 0, 0, 18, 14, OUTLINE);
    px(g, 1, 1, 16, 12, 0x2f6fd0);
    px(g, 1, 1, 16, 2, 0x5a95ea);
    px(g, 3, 4, 8, 1, 0xdbe9ff);
    px(g, 3, 4, 1, 6, 0xdbe9ff);
    px(g, 3, 9, 8, 1, 0xdbe9ff);
    px(g, 10, 4, 1, 6, 0xdbe9ff);
    px(g, 12, 6, 3, 1, 0xdbe9ff);
    px(g, 12, 8, 3, 1, 0xdbe9ff);
    px(g, 14, 10, 3, 3, 0x1d4c96);
  });

  make(scene, 'pk_fuel', 12, 14, (g) => {
    px(g, 0, 2, 12, 12, OUTLINE);
    px(g, 1, 3, 10, 10, 0xd9483b);
    px(g, 1, 3, 10, 3, 0xf06a5c);
    px(g, 7, 0, 4, 3, OUTLINE);
    px(g, 3, 7, 5, 1, 0xa8332a);
  });

  generateDefenseTextures(scene);
  generateProps(scene);
  generateWalls(scene);

  // Partícula de 1 px que se escala.
  make(scene, 'px', 2, 2, (g) => px(g, 0, 0, 2, 2, 0xffffff));
}

function drawPlayer(g: G, frame: number): void {
  const skin = 0xf0c49a;
  const jacket = 0x2f8f9d;
  const jacketDark = 0x226a75;
  const pants = 0x2b3550;
  const hair = 0x5a3a28;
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
  px(g, 5, 17, 14, 13, jacket);
  px(g, 5, 26, 14, 4, jacketDark);
  px(g, 11, 17, 2, 13, jacketDark);
  px(g, 5, 17, 2, 9, 0x3fa9b8);
  // Brazos.
  px(g, 3, 18, 2, 9, jacketDark);
  px(g, 19, 18, 2, 9, jacketDark);
  px(g, 3, 27, 2, 2, skin);
  px(g, 19, 27, 2, 2, skin);
  // Cabeza.
  px(g, 7, 4, 10, 13, skin);
  px(g, 7, 4, 10, 4, hair);
  px(g, 7, 4, 2, 8, hair);
  px(g, 13, 10, 2, 2, OUTLINE);
  px(g, 16, 10, 1, 2, OUTLINE);
  px(g, 12, 14, 4, 1, 0xc9876a);
  // Gorra.
  px(g, 6, 2, 12, 3, 0xd9534f);
  px(g, 14, 4, 6, 2, 0xb8403c);
}

function drawZombie(g: G, frame: number): void {
  const skin = 0x8fc46a;
  const skinDark = 0x6a9c4c;
  const shirt = 0x8a6fb0;
  const shirtDark = 0x6a5390;
  const pants = 0x5a4a3a;
  const legA = frame === 0 ? 0 : 2;
  const legB = frame === 0 ? 2 : 0;
  px(g, 5, 3, 12, 15, OUTLINE);
  px(g, 3, 16, 16, 15, OUTLINE);
  px(g, 17, 17, 9, 6, OUTLINE); // brazos estirados
  px(g, 5, 29, 5, 12 - legA, OUTLINE);
  px(g, 12, 29, 5, 12 - legB, OUTLINE);
  px(g, 6, 30, 3, 9 - legA, pants);
  px(g, 13, 30, 3, 9 - legB, pants);
  px(g, 4, 17, 14, 13, shirt);
  px(g, 4, 26, 14, 4, shirtDark);
  px(g, 8, 27, 2, 3, skinDark); // rotos
  px(g, 13, 22, 3, 2, skinDark);
  px(g, 18, 18, 7, 2, skin);
  px(g, 18, 20, 7, 2, skinDark);
  px(g, 6, 4, 10, 13, skin);
  px(g, 6, 4, 10, 2, skinDark);
  px(g, 11, 9, 2, 2, 0xd94c4c);
  px(g, 14, 9, 2, 2, 0xd94c4c);
  px(g, 10, 13, 6, 2, OUTLINE);
  px(g, 11, 13, 1, 1, 0xf2efe4);
  px(g, 14, 13, 1, 1, 0xf2efe4);
  px(g, 7, 6, 2, 3, skinDark);
}
