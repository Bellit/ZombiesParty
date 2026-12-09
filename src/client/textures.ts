import Phaser from 'phaser';
import { Rng } from '../sim/rng';
import type { LootKind } from '../sim/types';
import { generateDefenseTextures } from './defenses';
import { generateProps } from './props';
import { generateZombieTextures } from './zombies';
import { generateWalls } from './walls';
import { make, OUTLINE, px, shade, type G } from './pixel';
import { generateItemIcons } from './item-icons';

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

export interface CubeTexture {
  key: string;
  fw: number;
  h: number;
}

/** Origen de un bloque para que su base quede centrada en la casilla. */
export function cubeOrigin(t: CubeTexture): { x: number; y: number } {
  return { x: 0.5, y: (t.h + t.fw / 4) / (t.fw / 2 + t.h) };
}

/**
 * Objetos del mapa dibujados como bloque sobre una casilla (árboles y arbustos).
 * Vehículos, cajas, muebles y cofres están en props.ts; las vallas, en defenses.ts.
 */
export const CUBES: Partial<Record<LootKind, CubeTexture>> = {
  tree: { key: 'obj_tree', fw: 56, h: 74 },
  fruitTree: { key: 'obj_fruitTree', fw: 56, h: 60 },
  bush: { key: 'obj_bush', fw: 40, h: 16 },
  fence: { key: 'obj_fence_0', fw: 64, h: 22 },
};

export const GROUND_KEYS = {
  grass: ['tile_grass0', 'tile_grass1', 'tile_grass2'],
  road: 'tile_road',
  roadLineX: 'tile_road_line_x',
  roadLineY: 'tile_road_line_y',
  sidewalk: 'tile_sidewalk',
  floor: 'tile_floor',
  asphalt: 'tile_asphalt',
  dirt: 'tile_dirt',
  field: 'tile_field',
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
  make(scene, GROUND_KEYS.dirt, T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0x9a7a52);
    speckle(g, rng, T, 70, [0xa88a60, 0x8a6a44, 0x7e6240]);
  });
  // Surcos en diagonal, de norte a sur.
  make(scene, GROUND_KEYS.field, T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0x6e5034);
    for (let y = 0; y < T / 2; y++) {
      for (let x = 0; x < T; x++) {
        if (!inDiamond(x, y, T, 1)) continue;
        if ((x - 2 * y + 64) % 8 < 2) px(g, x, y, 1, 1, 0x553c26);
      }
    }
    speckle(g, rng, T, 20, [0x7e5c3c, 0x5a7a3a]);
  });
  make(scene, 'tile_zone', T, T / 2, (g) => {
    diamondOutline(g, 0, 0, T, 0xffffff);
  });
  make(scene, 'tile_ghost', T, T / 2, (g) => {
    diamond(g, 0, 0, T, 0xffffff, 0.35);
    diamondOutline(g, 0, 0, T, 0xffffff);
  });

  // ---- Naturaleza
  {
    const { fw, h } = CUBES.tree!;
    make(scene, CUBES.tree!.key, fw, fw / 2 + h, (g) => {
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
  // Árbol frutal: más bajo y redondo, con manzanas rojas.
  {
    const { fw, h } = CUBES.fruitTree!;
    make(scene, CUBES.fruitTree!.key, fw, fw / 2 + h, (g) => {
      const cx = fw / 2;
      const ground = h + fw / 4;
      g.fillStyle(0x000000, 0.25);
      g.fillEllipse(cx, ground, 38, 13);
      px(g, cx - 4, ground - 22, 8, 23, OUTLINE);
      px(g, cx - 3, ground - 22, 6, 22, 0x7a5232);
      px(g, cx - 3, ground - 22, 2, 22, 0x936540);
      const blob = (x: number, y: number, rx: number, ry: number, c: number) => {
        g.fillStyle(OUTLINE, 1);
        g.fillEllipse(x, y, rx * 2 + 2, ry * 2 + 2);
        g.fillStyle(c, 1);
        g.fillEllipse(x, y, rx * 2, ry * 2);
      };
      blob(cx - 9, ground - 32, 13, 10, 0x4f8f3a);
      blob(cx + 9, ground - 33, 13, 10, 0x4a8a35);
      blob(cx, ground - 44, 16, 12, 0x5aa044);
      g.fillStyle(0x7cc86a, 1);
      g.fillEllipse(cx - 5, ground - 50, 12, 6);
      for (const [x, y] of [[-12, -30], [6, -28], [-3, -40], [11, -38], [-9, -46], [4, -50], [15, -31]]) {
        px(g, cx + x - 1, ground + y - 1, 4, 4, OUTLINE);
        px(g, cx + x, ground + y, 2, 2, 0xd9483b);
      }
    });
  }
  {
    const { fw, h } = CUBES.bush!;
    make(scene, CUBES.bush!.key, fw, fw / 2 + h, (g) => {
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

  // ---- Personajes: en players.ts, según el aspecto de cada uno.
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
  make(scene, 'gun_revolver', 17, 7, (g) => {
    px(g, 0, 1, 17, 4, OUTLINE);
    px(g, 1, 2, 4, 2, 0x6f452b); // cachas
    px(g, 5, 1, 4, 4, OUTLINE);
    px(g, 6, 2, 3, 2, 0x9aa3ae); // tambor
    px(g, 9, 2, 7, 1, 0x8a909c);
    px(g, 2, 4, 3, 3, OUTLINE);
  });
  make(scene, 'gun_smg', 19, 9, (g) => {
    px(g, 0, 1, 19, 4, OUTLINE);
    px(g, 1, 2, 17, 2, 0x3a3f47);
    px(g, 3, 2, 5, 1, 0x5a5f6b);
    px(g, 8, 4, 3, 5, OUTLINE); // cargador
    px(g, 9, 5, 1, 3, 0x5a5f6b);
    px(g, 3, 4, 3, 3, OUTLINE);
  });
  make(scene, 'gun_crossbow', 20, 11, (g) => {
    px(g, 0, 4, 20, 3, OUTLINE);
    px(g, 1, 5, 18, 1, 0x8a5a3a);
    px(g, 13, 0, 3, 11, OUTLINE); // arco
    px(g, 14, 1, 1, 9, 0x5a5f6b);
    px(g, 15, 5, 5, 1, 0xd8dde3);
  });
  // Armas en el suelo.
  const weaponIcon = (key: string, w: number, h: number, draw: (g: G) => void) => make(scene, key, w, h, draw);
  weaponIcon('pk_weapon_revolver', 16, 9, (g) => {
    px(g, 0, 1, 16, 4, OUTLINE);
    px(g, 1, 2, 4, 2, 0x6f452b);
    px(g, 5, 1, 4, 4, OUTLINE);
    px(g, 6, 2, 3, 2, 0x9aa3ae);
    px(g, 9, 2, 6, 1, 0xc8d0da);
    px(g, 2, 4, 3, 4, OUTLINE);
  });
  weaponIcon('pk_weapon_smg', 18, 10, (g) => {
    px(g, 0, 1, 18, 4, OUTLINE);
    px(g, 1, 2, 16, 2, 0x5a5f6b);
    px(g, 8, 4, 3, 6, OUTLINE);
    px(g, 9, 5, 1, 4, 0x8a909c);
  });
  weaponIcon('pk_weapon_crossbow', 18, 14, (g) => {
    px(g, 0, 6, 18, 3, OUTLINE);
    px(g, 1, 7, 16, 1, 0x8a5a3a);
    px(g, 12, 0, 3, 14, OUTLINE);
    px(g, 13, 1, 1, 12, 0x8a909c);
  });
  weaponIcon('pk_weapon_crowbar', 18, 14, (g) => {
    for (let i = 0; i < 13; i++) px(g, 2 + i, 12 - i, 2, 2, 0xb03a3a);
    px(g, 14, 0, 3, 3, 0xb03a3a);
    px(g, 1, 12, 3, 2, 0xb03a3a);
  });
  weaponIcon('pk_weapon_hammer', 16, 16, (g) => {
    for (let i = 0; i < 11; i++) px(g, 2 + i, 14 - i, 2, 2, 0x8a5a3a);
    px(g, 9, 0, 7, 6, OUTLINE);
    px(g, 10, 1, 5, 4, 0x8a909c);
  });
  weaponIcon('pk_weapon_katana', 22, 10, (g) => {
    px(g, 0, 6, 6, 3, OUTLINE);
    px(g, 1, 7, 4, 1, 0x2a2a6a);
    px(g, 6, 5, 2, 5, 0xc9a03a);
    px(g, 8, 3, 13, 4, OUTLINE);
    px(g, 9, 4, 12, 2, 0xe8eef2);
    px(g, 9, 5, 12, 1, 0xb0b8c2);
  });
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

  // Virotes de ballesta: tres flechas cortas con plumas.
  make(scene, 'pk_bolts', 14, 14, (g) => {
    for (let i = 0; i < 3; i++) {
      const y = 2 + i * 4;
      px(g, 0, y, 14, 3, OUTLINE);
      px(g, 1, y + 1, 10, 1, 0xc8a070);
      px(g, 11, y + 1, 2, 1, 0xd8dde3);
      px(g, 1, y, 2, 3, 0xd94c4c);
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

  // Tela: rollo rosado.
  make(scene, 'pk_cloth', 14, 12, (g) => {
    px(g, 0, 2, 14, 9, OUTLINE);
    px(g, 1, 3, 12, 7, 0xc77fb0);
    px(g, 1, 3, 12, 2, 0xe6a8d4);
    px(g, 4, 3, 1, 7, 0x9a5a88);
    px(g, 9, 3, 1, 7, 0x9a5a88);
  });
  // Químicos: frasco con líquido azul.
  make(scene, 'pk_chemicals', 10, 14, (g) => {
    px(g, 3, 0, 4, 4, OUTLINE);
    px(g, 0, 3, 10, 11, OUTLINE);
    px(g, 1, 4, 8, 9, 0xd8e8ea);
    px(g, 1, 8, 8, 5, 0x4ac0c8);
    px(g, 4, 1, 2, 3, 0x9a7a5a);
  });
  // Objeto cualquiera: un fardo claro que se tiñe con el color de su tipo.
  make(scene, 'pk_item', 14, 13, (g) => {
    px(g, 0, 2, 14, 11, OUTLINE);
    px(g, 1, 3, 12, 9, 0xe8e8e8);
    px(g, 1, 3, 12, 2, 0xffffff);
    px(g, 5, 0, 4, 4, OUTLINE);
    px(g, 6, 1, 2, 2, 0xc8c8c8);
    px(g, 1, 7, 12, 1, 0xb0b0b0);
  });

  generateItemIcons(scene);
  generateDefenseTextures(scene);
  generateZombieTextures(scene);
  generateProps(scene);
  generateWalls(scene);

  // Farola: poste fino con brazo y luminaria; y el brillo de la bombilla de noche.
  make(scene, 'lamp', 22, 70, (g) => {
    px(g, 3, 66, 8, 4, OUTLINE);
    px(g, 4, 66, 6, 3, 0x4a4f58);
    px(g, 5, 8, 4, 60, OUTLINE);
    px(g, 6, 9, 2, 58, 0x6c727b);
    px(g, 6, 9, 1, 58, 0x8a909c);
    px(g, 5, 4, 14, 5, OUTLINE);
    px(g, 6, 5, 12, 3, 0x5a5f68);
    px(g, 13, 7, 8, 5, OUTLINE);
    px(g, 14, 8, 6, 2, 0x3a3f47);
    px(g, 14, 10, 6, 1, 0xfff1b0);
  });
  make(scene, 'lamp_glow', 24, 16, (g) => {
    g.fillStyle(0xffe9a0, 0.35);
    g.fillEllipse(12, 8, 24, 16);
    g.fillStyle(0xfff6d0, 0.8);
    g.fillEllipse(12, 8, 10, 6);
  });

  // Partícula de 1 px que se escala.
  make(scene, 'px', 2, 2, (g) => px(g, 0, 0, 2, 2, 0xffffff));
}


