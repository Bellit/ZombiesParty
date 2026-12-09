import Phaser from 'phaser';
import { type ItemId, QUEST_IDS } from '../sim/items';
import { make, OUTLINE, px, type G } from './pixel';

/**
 * Iconos en pixel art de los objetos de las salidas (16 × 16). Los materiales, la
 * munición y las armas usan los dibujos que ya tenían en el suelo (pk_*).
 */
const ICONS: Partial<Record<ItemId, (g: G) => void>> = {
  // Lata de comida: cilindro con etiqueta roja.
  food: (g) => {
    px(g, 3, 2, 10, 13, OUTLINE);
    px(g, 4, 3, 8, 11, 0xb8c0c8);
    px(g, 4, 6, 8, 5, 0xd9483b);
    px(g, 5, 7, 4, 1, 0xf2d27a);
    px(g, 4, 3, 8, 1, 0xe8eef2);
  },
  // Guiso: olla con caldo y verdura.
  stew: (g) => {
    px(g, 2, 6, 12, 8, OUTLINE);
    px(g, 1, 7, 14, 2, OUTLINE);
    px(g, 3, 7, 10, 6, 0x6a6e78);
    px(g, 3, 7, 10, 2, 0xb0643a);
    px(g, 5, 7, 2, 1, 0x5aa84a);
    px(g, 9, 8, 2, 1, 0xe8a040);
    px(g, 6, 3, 1, 3, 0xd8dde2);
    px(g, 9, 2, 1, 3, 0xd8dde2);
  },
  // Huevo.
  egg: (g) => {
    px(g, 5, 3, 6, 11, OUTLINE);
    px(g, 4, 5, 8, 8, OUTLINE);
    px(g, 6, 4, 4, 9, 0xf2ead8);
    px(g, 5, 6, 6, 6, 0xf2ead8);
    px(g, 6, 5, 2, 2, 0xffffff);
  },
  // Banquete: bandeja con pollo asado.
  feast: (g) => {
    px(g, 1, 10, 14, 4, OUTLINE);
    px(g, 2, 11, 12, 2, 0xc8ccd2);
    px(g, 4, 5, 8, 6, OUTLINE);
    px(g, 5, 6, 6, 5, 0xc07a3a);
    px(g, 6, 6, 3, 2, 0xe0a060);
    px(g, 11, 4, 3, 3, OUTLINE);
    px(g, 12, 5, 1, 1, 0xf2ead8);
    px(g, 3, 9, 2, 2, 0x5aa84a);
  },
  // Manzana con hoja.
  fruit: (g) => {
    px(g, 3, 5, 10, 10, OUTLINE);
    px(g, 2, 7, 12, 6, OUTLINE);
    px(g, 4, 6, 8, 8, 0xd9483b);
    px(g, 3, 8, 10, 4, 0xd9483b);
    px(g, 5, 7, 2, 2, 0xf08a7a);
    px(g, 7, 2, 2, 4, 0x6f452b);
    px(g, 9, 2, 4, 2, 0x5aa84a);
  },
  // Venda: rollo blanco con una tira suelta.
  bandage: (g) => {
    px(g, 2, 4, 9, 9, OUTLINE);
    px(g, 3, 5, 7, 7, 0xf2efe4);
    px(g, 5, 7, 3, 3, 0xc8c2b0);
    px(g, 10, 9, 5, 4, OUTLINE);
    px(g, 10, 10, 4, 2, 0xf2efe4);
    px(g, 6, 5, 1, 2, 0xd94c4c);
  },
  // Jeringuilla de adrenalina.
  adrenaline: (g) => {
    for (let i = 0; i < 10; i++) px(g, 2 + i, 12 - i, 3, 3, OUTLINE);
    for (let i = 0; i < 8; i++) px(g, 3 + i, 12 - i, 2, 2, 0xe6c84a);
    px(g, 12, 1, 2, 2, 0xc8d0da);
    px(g, 13, 0, 2, 1, 0xc8d0da);
    px(g, 1, 13, 3, 3, OUTLINE);
    px(g, 2, 14, 1, 1, 0x8a909c);
  },
  // Granada de piña con anilla.
  grenade: (g) => {
    px(g, 3, 4, 10, 11, OUTLINE);
    px(g, 4, 5, 8, 9, 0x4a5a3a);
    px(g, 4, 8, 8, 1, 0x2f3a24);
    px(g, 4, 11, 8, 1, 0x2f3a24);
    px(g, 7, 5, 1, 9, 0x2f3a24);
    px(g, 6, 1, 4, 4, OUTLINE);
    px(g, 7, 2, 2, 2, 0x8a909c);
    px(g, 10, 0, 4, 4, OUTLINE);
    px(g, 11, 1, 2, 2, 0x1f2430);
  },
  // Tostadora con dos rebanadas.
  toaster: (g) => {
    px(g, 4, 2, 3, 5, 0xd9a05a);
    px(g, 9, 2, 3, 5, 0xd9a05a);
    px(g, 1, 5, 14, 10, OUTLINE);
    px(g, 2, 6, 12, 8, 0xb8c0c8);
    px(g, 2, 6, 12, 2, 0xe8eef2);
    px(g, 4, 6, 3, 1, OUTLINE);
    px(g, 9, 6, 3, 1, OUTLINE);
    px(g, 12, 10, 2, 2, OUTLINE);
  },
  // Radio con antena y altavoz.
  radio: (g) => {
    px(g, 11, 0, 1, 5, OUTLINE);
    px(g, 1, 5, 14, 10, OUTLINE);
    px(g, 2, 6, 12, 8, 0x8a5a3a);
    px(g, 3, 7, 6, 6, 0x3a3f47);
    for (let i = 0; i < 3; i++) px(g, 4, 8 + i * 2, 4, 1, 0x6a707c);
    px(g, 10, 7, 3, 2, 0xe6c84a);
    px(g, 10, 10, 3, 3, 0x1f2430);
  },
  // Sábanas dobladas.
  sheets: (g) => {
    px(g, 1, 4, 14, 10, OUTLINE);
    px(g, 2, 5, 12, 3, 0x8fbaff);
    px(g, 2, 8, 12, 3, 0xdbe9ff);
    px(g, 2, 11, 12, 2, 0x8fbaff);
    px(g, 2, 7, 12, 1, 0x5a85c8);
    px(g, 2, 10, 12, 1, 0xa8bcd8);
  },
  // Tubería con codo.
  pipe: (g) => {
    px(g, 1, 9, 10, 6, OUTLINE);
    px(g, 6, 1, 6, 10, OUTLINE);
    px(g, 2, 10, 8, 4, 0x9aa3ae);
    px(g, 7, 2, 4, 9, 0x9aa3ae);
    px(g, 2, 10, 8, 1, 0xc8d0da);
    px(g, 7, 2, 1, 9, 0xc8d0da);
    px(g, 5, 2, 8, 2, 0x6a707c);
  },
  // Batería de coche con bornes.
  battery: (g) => {
    px(g, 3, 2, 3, 3, OUTLINE);
    px(g, 10, 2, 3, 3, OUTLINE);
    px(g, 4, 3, 1, 2, 0xd94c4c);
    px(g, 11, 3, 1, 2, 0xc8d0da);
    px(g, 1, 4, 14, 11, OUTLINE);
    px(g, 2, 5, 12, 9, 0x2a3040);
    px(g, 2, 5, 12, 2, 0x4a5262);
    px(g, 5, 9, 6, 2, 0xe6c84a);
  },
  // Botella de limpieza con pulverizador.
  cleaner: (g) => {
    px(g, 5, 0, 7, 4, OUTLINE);
    px(g, 6, 1, 5, 2, 0xd94c4c);
    px(g, 3, 3, 10, 12, OUTLINE);
    px(g, 4, 4, 8, 10, 0x4ac0c8);
    px(g, 5, 7, 6, 4, 0xf2efe4);
    px(g, 4, 4, 2, 10, 0x8ae0e6);
  },
  // Camiseta vieja con remiendo.
  oldClothes: (g) => {
    px(g, 0, 2, 16, 6, OUTLINE);
    px(g, 3, 2, 10, 13, OUTLINE);
    px(g, 1, 3, 14, 4, 0x7a8a5a);
    px(g, 4, 3, 8, 11, 0x7a8a5a);
    px(g, 6, 2, 4, 2, OUTLINE);
    px(g, 8, 9, 3, 3, 0xa87943);
  },
  // Caja de herramientas roja.
  tools: (g) => {
    px(g, 5, 1, 6, 4, OUTLINE);
    px(g, 6, 2, 4, 2, 0x1f2430);
    px(g, 1, 4, 14, 11, OUTLINE);
    px(g, 2, 5, 12, 9, 0xd9483b);
    px(g, 2, 8, 12, 1, 0x8a2a22);
    px(g, 7, 7, 2, 3, 0xc8d0da);
  },
  // Riñonera: bolsa alargada con correa.
  fanny: (g) => {
    px(g, 0, 7, 16, 2, OUTLINE);
    px(g, 2, 5, 12, 9, OUTLINE);
    px(g, 3, 6, 10, 7, 0xd96a9a);
    px(g, 3, 8, 10, 1, 0xa84a72);
    px(g, 7, 9, 2, 2, 0xe6c84a);
  },
  // Bolsa de deporte azul.
  sport1: (g) => {
    px(g, 4, 0, 8, 3, OUTLINE);
    px(g, 2, 2, 12, 14, OUTLINE);
    px(g, 3, 3, 10, 12, 0x3a7ad9);
    px(g, 4, 9, 8, 5, OUTLINE);
    px(g, 5, 10, 6, 3, 0x2a5aa8);
    px(g, 3, 3, 10, 2, 0x5a95ea);
    px(g, 7, 10, 2, 1, 0xe6c84a);
  },
  // Mochila de excursionista: alta, verde, con saco de dormir encima.
  hiker1: (g) => {
    px(g, 3, 0, 10, 4, OUTLINE);
    px(g, 4, 1, 8, 2, 0xd9883b);
    px(g, 2, 3, 12, 13, OUTLINE);
    px(g, 3, 4, 10, 11, 0x5a7a3a);
    px(g, 3, 4, 10, 2, 0x7a9a5a);
    px(g, 5, 8, 6, 6, 0x3a5a24);
    px(g, 3, 7, 10, 1, 0x2f3a24);
  },
  // Mochila táctica: negra con bolsillos y correas.
  tactical1: (g) => {
    px(g, 4, 0, 8, 3, OUTLINE);
    px(g, 2, 2, 12, 14, OUTLINE);
    px(g, 3, 3, 10, 12, 0x3a3f47);
    px(g, 3, 3, 10, 2, 0x555b66);
    px(g, 4, 7, 3, 4, 0x6a7a4a);
    px(g, 9, 7, 3, 4, 0x6a7a4a);
    px(g, 3, 12, 10, 1, 0x22262c);
  },
  // Maleta militar: caja verde con cartuchera de balas.
  military1: (g) => {
    px(g, 6, 2, 4, 2, OUTLINE);
    px(g, 1, 4, 14, 11, OUTLINE);
    px(g, 2, 5, 12, 9, 0x5a6a3a);
    px(g, 2, 5, 12, 2, 0x7a8a5a);
    for (let x = 3; x < 13; x += 2) px(g, x, 10, 1, 3, 0xe6c84a);
    px(g, 2, 9, 12, 1, 0x3a4a24);
  },
  // Plano: papel azul con líneas blancas.
  plan_machete: (g) => {
    px(g, 1, 2, 14, 12, OUTLINE);
    px(g, 2, 3, 12, 10, 0x3a6ab8);
    px(g, 3, 5, 10, 1, 0xd8e6ff);
    px(g, 3, 8, 7, 1, 0xd8e6ff);
    px(g, 3, 11, 9, 1, 0xd8e6ff);
    px(g, 11, 7, 2, 3, 0xd8e6ff);
  },
  // Chaqueta marrón abierta.
  jacket: (g) => {
    px(g, 0, 2, 16, 8, OUTLINE);
    px(g, 3, 2, 10, 14, OUTLINE);
    px(g, 1, 3, 14, 6, 0x8a5a3a);
    px(g, 4, 3, 8, 12, 0x8a5a3a);
    px(g, 7, 3, 2, 12, 0x3a2a1a);
    px(g, 5, 2, 2, 4, 0xb07a4a);
    px(g, 9, 2, 2, 4, 0xb07a4a);
  },
  // Casco militar verde.
  helmet: (g) => {
    px(g, 3, 3, 10, 9, OUTLINE);
    px(g, 1, 9, 14, 4, OUTLINE);
    px(g, 4, 4, 8, 7, 0x5a7a3a);
    px(g, 2, 10, 12, 2, 0x4a6a2a);
    px(g, 5, 5, 3, 2, 0x7a9a5a);
  },
  // Chaleco antibalas gris oscuro.
  vest: (g) => {
    px(g, 2, 1, 12, 15, OUTLINE);
    px(g, 3, 2, 3, 13, 0x4a5262);
    px(g, 10, 2, 3, 13, 0x4a5262);
    px(g, 3, 6, 10, 9, 0x4a5262);
    px(g, 4, 8, 8, 2, 0x6a7282);
    px(g, 4, 11, 8, 2, 0x6a7282);
    px(g, 6, 2, 4, 4, OUTLINE);
  },
};

// Los niveles 2 y 3 de cada mochila llevan su dibujo con puntos amarillos; los planos comparten dibujo.
for (const type of ['sport', 'tactical', 'hiker', 'military'] as const) {
  const base = ICONS[`${type}1`]!;
  for (const lv of [2, 3] as const) {
    ICONS[`${type}${lv}`] = (g) => {
      base(g);
      for (let k = 0; k < lv; k++) px(g, 12 - k * 3, 13, 2, 2, 0xf0d040);
    };
  }
}
for (const plan of ['plan_axe', 'plan_shotgun', 'plan_rifle', 'plan_revolver', 'plan_smg', 'plan_crossbow', 'plan_crowbar', 'plan_hammer', 'plan_katana'] as const) ICONS[plan] = ICONS.plan_machete;
// Objetos de misión: un paquete con una exclamación rosa.
const questIcon = (g: G) => {
  px(g, 2, 4, 12, 11, OUTLINE);
  px(g, 3, 5, 10, 9, 0xb08a5a);
  px(g, 3, 8, 10, 1, 0x8a6a3a);
  px(g, 7, 5, 2, 9, 0x8a6a3a);
  px(g, 11, 0, 4, 9, OUTLINE);
  px(g, 12, 1, 2, 5, 0xf0a8e0);
  px(g, 12, 7, 2, 1, 0xf0a8e0);
};
for (const q of QUEST_IDS) ICONS[q] = questIcon;

/** Textura del icono de un objeto (la suya, o la del suelo si es material, munición o arma). */
export function itemIconKey(id: ItemId): string {
  if (id.startsWith('gun_')) return `pk_weapon_${id.slice(4)}`;
  if (id.startsWith('melee_')) return `pk_weapon_${id.slice(6)}`;
  return ICONS[id] ? `it_${id}` : `pk_${id}`;
}

export function generateItemIcons(scene: Phaser.Scene): void {
  for (const [id, draw] of Object.entries(ICONS) as [ItemId, (g: G) => void][]) make(scene, `it_${id}`, 16, 16, draw);
}

/** Iconos como imágenes para el HTML (mochila, rebuscar y equipo). */
export function itemIconUrls(scene: Phaser.Scene, ids: ItemId[]): Map<ItemId, string> {
  const out = new Map<ItemId, string>();
  for (const id of ids) {
    const key = itemIconKey(id);
    if (!scene.textures.exists(key)) continue;
    const url = scene.textures.getBase64(key);
    if (typeof url === 'string' && url.startsWith('data:')) out.set(id, url);
  }
  return out;
}
