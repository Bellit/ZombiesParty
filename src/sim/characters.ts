/**
 * Personajes, mejoras permanentes y aspecto. Cada personaje tiene una ventaja
 * (unos multiplicadores sobre los valores normales) y su aspecto de serie.
 */

import { QUIET, rank, SKILL_FX, type SkillId, type Skills } from './skills';
import type { GunUps } from './constants';
export type CharacterId = 'survivor' | 'police' | 'carpenter' | 'mechanic' | 'athlete' | 'medic';
export const CHARACTER_ORDER: CharacterId[] = ['survivor', 'police', 'carpenter', 'mechanic', 'athlete', 'medic'];

/** Lo que cambia la ventaja del personaje y las mejoras. 1 (o 0 en vida) = como siempre. */
export interface Mods {
  /** Munición máxima de las armas. */
  ammoMax: number;
  /** Munición de pistola con la que se empieza. */
  startAmmo: number;
  /** Coste de las defensas. */
  buildCost: number;
  /** Carga de torretas y trampas de fuego que construye o recarga. */
  deviceAmmo: number;
  /** Vida que devuelve una reparación. */
  repair: number;
  speed: number;
  /** Vida máxima extra. */
  hp: number;
  /** Curación entre oleadas. */
  heal: number;
  /** Velocidad al rebuscar. */
  search: number;
  /** Peso que aguanta la mochila (habilidad Mula de carga). */
  carry: number;
  /** Ruido al rebuscar y romper cosas (Sigilo). */
  quiet: number;
  /** Curación de comida y vendas (Primeros auxilios). */
  medic: number;
  /** Nivel de Manitas: desmontar durante la salida. */
  tinker: number;
  /** Nivel de Empujón (0–3). */
  shove: number;
  /** Puntería: dispersión y daño de las armas de fuego. */
  aimSpread: number;
  aimDamage: number;
  /** Golpe firme: daño cuerpo a cuerpo. */
  strike: number;
  /** Recarga rápida: tiempo de recarga. */
  reload: number;
  /** Cuidado de armas: probabilidad de que un golpe no gaste el arma. */
  care: number;
  /** Fuerza: daño a muebles, cajas y puertas. */
  strength: number;
  /** Piel dura: daño que recibes. */
  hide: number;
  /** Cerrajero: tiempo y ruido al forzar. */
  lockTime: number;
  lockNoise: number;
  /** Nivel de Ojo de chatarrero (0–3). */
  scrap: number;
}

export const BASE_MODS: Mods = {
  ammoMax: 1,
  startAmmo: 1,
  buildCost: 1,
  deviceAmmo: 1,
  repair: 1,
  speed: 1,
  hp: 0,
  heal: 1,
  search: 1,
  carry: 1,
  quiet: 1,
  medic: 1,
  tinker: 0,
  shove: 0,
  aimSpread: 1,
  aimDamage: 1,
  strike: 1,
  reload: 1,
  care: 0,
  strength: 1,
  hide: 1,
  lockTime: 1,
  lockNoise: 1,
  scrap: 0,
};

// ---------------------------------------------------------------- aspecto

export type HatId = 'none' | 'cap' | 'beanie' | 'police' | 'hardhat' | 'helmet' | 'crown' | 'viking' | 'miner' | 'skull';
export type FaceId = 'none' | 'glasses' | 'sunglasses' | 'mask' | 'bandana' | 'eyepatch';
export const HAT_ORDER: HatId[] = ['none', 'cap', 'beanie', 'police', 'hardhat', 'helmet', 'crown', 'viking', 'miner', 'skull'];
export const FACE_ORDER: FaceId[] = ['none', 'glasses', 'mask', 'bandana', 'sunglasses', 'eyepatch'];
export const HAT_LABEL: Record<HatId, string> = {
  none: 'Nada',
  cap: 'Gorra',
  beanie: 'Gorro de lana',
  police: 'Gorra de policía',
  hardhat: 'Casco de obra',
  helmet: 'Casco militar',
  crown: 'Corona',
  viking: 'Casco vikingo',
  miner: 'Casco de minero',
  skull: 'Corona de calavera',
};
export const FACE_LABEL: Record<FaceId, string> = {
  none: 'Nada',
  glasses: 'Gafas',
  mask: 'Mascarilla',
  bandana: 'Pañuelo',
  sunglasses: 'Gafas de sol',
  eyepatch: 'Parche',
};

/** Colores de ropa: los normales y tres especiales que se ganan. */
export const SHIRT_COLORS: Record<string, number> = {
  teal: 0x2f8f9d,
  red: 0xc0443c,
  blue: 0x3a64b0,
  green: 0x4f8a3e,
  yellow: 0xd8a63a,
  purple: 0x7a4a9a,
  white: 0xd8d4c8,
  black: 0x3a3c44,
  gold: 0xe6c84a,
  camo: 0x5a6b3a,
  neon: 0x4af0a0,
  patched: 0x8a6a4a,
};
export const PANTS_COLORS: Record<string, number> = {
  navy: 0x2b3550,
  jeans: 0x3f5a86,
  black: 0x24262c,
  khaki: 0x8a7a54,
  brown: 0x5a3e2a,
  grey: 0x6a6e78,
};
export const HAIR_COLORS: Record<string, number> = {
  brown: 0x5a3a28,
  black: 0x1e1c22,
  blond: 0xd8b860,
  red: 0xb0502a,
  grey: 0xa8a8a8,
  blue: 0x3a7ad8,
};

export interface Look {
  shirt: string;
  pants: string;
  hair: string;
  hat: HatId;
  face: FaceId;
}

export interface CharacterDef {
  label: string;
  /** La ventaja, en una frase. */
  perk: string;
  mods: Partial<Mods>;
  look: Look;
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  survivor: {
    label: 'Superviviente',
    perk: 'Sin ventaja: lo aprende todo por el camino',
    mods: {},
    look: { shirt: 'teal', pants: 'navy', hair: 'brown', hat: 'cap', face: 'none' },
  },
  police: {
    label: 'Policía',
    perk: '+50 % de munición máxima y empieza con más balas',
    mods: { ammoMax: 1.5, startAmmo: 1.5 },
    look: { shirt: 'blue', pants: 'black', hair: 'black', hat: 'police', face: 'none' },
  },
  carpenter: {
    label: 'Carpintero',
    perk: 'Las defensas le cuestan un 25 % menos',
    mods: { buildCost: 0.75 },
    look: { shirt: 'red', pants: 'jeans', hair: 'blond', hat: 'hardhat', face: 'none' },
  },
  mechanic: {
    label: 'Mecánica',
    perk: 'Torretas y trampas con +50 % de carga; repara el doble',
    mods: { deviceAmmo: 1.5, repair: 2 },
    look: { shirt: 'yellow', pants: 'grey', hair: 'red', hat: 'beanie', face: 'glasses' },
  },
  athlete: {
    label: 'Atleta',
    perk: 'Corre un 20 % más',
    mods: { speed: 1.2 },
    look: { shirt: 'green', pants: 'black', hair: 'black', hat: 'none', face: 'bandana' },
  },
  medic: {
    label: 'Médica',
    perk: '+30 de vida y se cura el doble entre oleadas',
    mods: { hp: 30, heal: 2 },
    look: { shirt: 'white', pants: 'navy', hair: 'brown', hat: 'none', face: 'mask' },
  },
};

// ---------------------------------------------------------------- mejoras

export type UpgradeId = 'ammo' | 'search' | 'hp';
export const UPGRADE_ORDER: UpgradeId[] = ['ammo', 'search', 'hp'];
export const UPGRADES: Record<UpgradeId, { label: string; step: string }> = {
  ammo: { label: 'Munición máxima', step: '+10 %' },
  search: { label: 'Rebuscar más rápido', step: '+10 %' },
  hp: { label: 'Vida', step: '+10' },
};
export const UPGRADE_MAX = 3;
/** Zombies eliminados (en total) por cada punto de mejora. */
export const KILLS_PER_POINT = 250;

/** Lo que lleva un jugador a la partida: personaje, mejoras y aspecto. */
export interface Loadout {
  character: CharacterId;
  upgrades: Record<UpgradeId, number>;
  look: Look;
  /** Habilidades ganadas con la experiencia (solo cuentan en las salidas). */
  skills?: Skills;
  /** Mejoras de las armas de fuego hechas en la armería. */
  gunUps?: GunUps;
}

export const DEFAULT_LOADOUT: Loadout = {
  character: 'survivor',
  upgrades: { ammo: 0, search: 0, hp: 0 },
  look: { ...CHARACTERS.survivor.look },
};

/** Ventaja del personaje más las mejoras. */
export function modsFor(l: Loadout, raid = false): Mods {
  const m: Mods = { ...BASE_MODS, ...CHARACTERS[l.character].mods };
  const lv = (u: UpgradeId) => Math.max(0, Math.min(UPGRADE_MAX, l.upgrades[u] ?? 0));
  m.ammoMax += 0.1 * lv('ammo');
  m.search += 0.1 * lv('search');
  m.hp += 10 * lv('hp');
  if (raid) {
    const sk = (s: SkillId) => rank(l.skills, s);
    m.search *= 1 + 0.15 * sk('hands');
    m.quiet = QUIET[sk('quiet')];
    m.carry = 1 + 0.15 * sk('mule');
    m.hp += 10 * sk('tough');
    m.medic = 1 + 0.2 * sk('medic');
    m.tinker = sk('tinker');
    m.shove = sk('shove');
    m.aimSpread = SKILL_FX.aimSpread[sk('aim')];
    m.aimDamage = SKILL_FX.aimDamage[sk('aim')];
    m.strike = SKILL_FX.strike[sk('strike')];
    m.reload = SKILL_FX.reload[sk('reload')];
    m.care = SKILL_FX.care[sk('care')];
    m.speed *= SKILL_FX.legs[sk('legs')];
    m.strength = SKILL_FX.strength[sk('strength')];
    m.hide = SKILL_FX.hide[sk('hide')];
    m.lockTime = SKILL_FX.lockTime[sk('locksmith')];
    m.lockNoise = SKILL_FX.lockNoise[sk('locksmith')];
    m.scrap = sk('scrap');
  }
  return m;
}
