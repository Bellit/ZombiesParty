/**
 * Base principal (fase C): edificios fijos, cada uno en su parcela, que se
 * levantan y suben de nivel (1–3) con materiales del almacén.
 */
import type { ItemId } from './items';
import type { Resource } from './types';

export type BuildingId = 'workshop' | 'medbay' | 'garden';
export const BUILDING_ORDER: BuildingId[] = ['workshop', 'medbay', 'garden'];
export const BUILDING_MAX = 3;

export interface BuildingLevel {
  cost: Partial<Record<Resource, number>>;
  /** Qué da este nivel (texto para el jugador). */
  text: string;
  /** Lo que produce cada vez que vuelves de una salida. */
  makes?: { id: ItemId; n: number }[];
}

export const BUILDINGS: Record<BuildingId, { label: string; about: string; levels: [BuildingLevel, BuildingLevel, BuildingLevel] }> = {
  workshop: {
    label: 'Taller',
    about: 'Desmonta los trastos que traes en materiales.',
    levels: [
      { cost: { wood: 10, metal: 5 }, text: 'Desmontar trastos en la base' },
      { cost: { wood: 20, metal: 15, parts: 5 }, text: 'Al desmontar sacas 1 material más' },
      { cost: { wood: 30, metal: 30, parts: 10, chemicals: 5 }, text: 'Reparar del todo las armas cuerpo a cuerpo del almacén' },
    ],
  },
  medbay: {
    label: 'Zona médica',
    about: 'Prepara vendas y adrenalina mientras estás fuera.',
    levels: [
      { cost: { wood: 15, cloth: 10 }, text: 'Cada vez que vuelves: 1 venda', makes: [{ id: 'bandage', n: 1 }] },
      { cost: { wood: 20, cloth: 20, chemicals: 5 }, text: 'Cada vez que vuelves: 2 vendas', makes: [{ id: 'bandage', n: 2 }] },
      {
        cost: { wood: 30, cloth: 30, chemicals: 15, parts: 5 },
        text: 'Cada vez que vuelves: 2 vendas y 1 adrenalina',
        makes: [{ id: 'bandage', n: 2 }, { id: 'adrenaline', n: 1 }],
      },
    ],
  },
  garden: {
    label: 'Huerto',
    about: 'Da comida mientras estás fuera.',
    levels: [
      { cost: { wood: 15 }, text: 'Cada vez que vuelves: 2 frutas', makes: [{ id: 'fruit', n: 2 }] },
      { cost: { wood: 25, metal: 5, chemicals: 3 }, text: 'Cada vez que vuelves: 3 frutas y 1 lata', makes: [{ id: 'fruit', n: 3 }, { id: 'food', n: 1 }] },
      {
        cost: { wood: 40, metal: 10, chemicals: 8 },
        text: 'Cada vez que vuelves: 4 frutas y 2 latas',
        makes: [{ id: 'fruit', n: 4 }, { id: 'food', n: 2 }],
      },
    ],
  },
};

/** Edificios que vendrán en otras fases (se enseñan en la base como parcelas vacías). */
export const BUILDINGS_LATER: { label: string; when: string }[] = [
  { label: 'Almacén', when: 'más espacio y orden' },
  { label: 'Armería', when: 'fabricar y mejorar armas' },
  { label: 'Cocina y granja', when: 'más comida y materiales' },
  { label: 'Garaje', when: 'vehículos para zonas lejanas' },
  { label: 'Defensas', when: 'muros y torretas para los asaltos' },
];

export type BaseLevels = Partial<Record<BuildingId, number>>;

export const levelIn = (b: BaseLevels | undefined, id: BuildingId): number => Math.max(0, Math.min(BUILDING_MAX, b?.[id] ?? 0));

/** Lo que producen todos los edificios al volver de una salida. */
export function production(b: BaseLevels): { from: BuildingId; id: ItemId; n: number }[] {
  const out: { from: BuildingId; id: ItemId; n: number }[] = [];
  for (const id of BUILDING_ORDER) {
    const lv = levelIn(b, id);
    if (lv > 0) for (const m of BUILDINGS[id].levels[lv - 1].makes ?? []) out.push({ from: id, ...m });
  }
  return out;
}

// ---------------------------------------------------------------- fabricar (fase D)

export interface Recipe {
  makes: { id: ItemId; n: number };
  cost: Partial<Record<Resource, number>>;
  /** Nivel del taller que hace falta. */
  workshop: number;
}

/** Lo que se fabrica en el taller con materiales del almacén. */
export const RECIPES: Recipe[] = [
  { makes: { id: 'bandage', n: 1 }, cost: { cloth: 3 }, workshop: 1 },
  { makes: { id: 'ammo', n: 20 }, cost: { metal: 2, chemicals: 1 }, workshop: 1 },
  { makes: { id: 'shells', n: 8 }, cost: { metal: 3, chemicals: 1 }, workshop: 2 },
  { makes: { id: 'grenade', n: 1 }, cost: { metal: 3, chemicals: 3 }, workshop: 2 },
  { makes: { id: 'jacket', n: 1 }, cost: { cloth: 12, metal: 2 }, workshop: 2 },
  { makes: { id: 'rifleAmmo', n: 8 }, cost: { metal: 4, chemicals: 2 }, workshop: 3 },
  { makes: { id: 'adrenaline', n: 1 }, cost: { chemicals: 4, parts: 2 }, workshop: 3 },
  { makes: { id: 'helmet', n: 1 }, cost: { metal: 15, cloth: 4 }, workshop: 3 },
];
