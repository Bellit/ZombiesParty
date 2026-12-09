/**
 * Base principal: edificios fijos, cada uno en su parcela, que se levantan y
 * suben de nivel (1–3). Cuestan mucho: cada vez que estás en la base aportas
 * lo que tengas y el nivel sube al completarlo. También se fabrica aquí.
 */
import type { ItemId, PlanId } from './items';
import type { Resource } from './types';

export type BuildingId = 'workshop' | 'medbay' | 'garden' | 'armory' | 'storage' | 'barracks';
export const BUILDING_ORDER: BuildingId[] = ['workshop', 'storage', 'medbay', 'garden', 'armory', 'barracks'];
export const BUILDING_MAX = 3;

export type Cost = Partial<Record<Resource, number>>;

export interface BuildingLevel {
  cost: Cost;
  /** Qué da este nivel (texto para el jugador). */
  text: string;
  /** Lo que produce cada vez que vuelves de una salida. */
  makes?: { id: ItemId; n: number }[];
}

/** Casillas del almacén según el nivel del edificio (0 = sin construir). */
export const STORAGE_SLOTS = [40, 70, 110, 160];

export const BUILDINGS: Record<BuildingId, { label: string; about: string; levels: [BuildingLevel, BuildingLevel, BuildingLevel] }> = {
  workshop: {
    label: 'Taller',
    about: 'Desmonta trastos y mejora mochilas.',
    levels: [
      { cost: { wood: 150, metal: 50 }, text: 'Desmontar trastos; mejorar mochilas a nivel 2' },
      { cost: { wood: 500, metal: 300, parts: 60 }, text: 'Al desmontar sacas 1 material más; mochilas a nivel 3' },
      { cost: { wood: 1000, metal: 600, parts: 150, chemicals: 80 }, text: 'Reparar del todo las armas cuerpo a cuerpo del almacén' },
    ],
  },
  storage: {
    label: 'Almacén',
    about: 'Más espacio para guardar lo que traes.',
    levels: [
      { cost: { wood: 300, metal: 50 }, text: `Almacén de ${STORAGE_SLOTS[1]} casillas` },
      { cost: { wood: 600, metal: 200 }, text: `Almacén de ${STORAGE_SLOTS[2]} casillas` },
      { cost: { wood: 1000, metal: 500 }, text: `Almacén de ${STORAGE_SLOTS[3]} casillas` },
    ],
  },
  medbay: {
    label: 'Zona médica',
    about: 'Fabrica vendas y adrenalina, y las prepara mientras estás fuera.',
    levels: [
      { cost: { wood: 250, cloth: 120 }, text: 'Fabricar vendas; cada vez que vuelves, 1 venda', makes: [{ id: 'bandage', n: 1 }] },
      { cost: { wood: 400, cloth: 250, chemicals: 60 }, text: 'Cada vez que vuelves, 2 vendas', makes: [{ id: 'bandage', n: 2 }] },
      {
        cost: { wood: 700, cloth: 400, chemicals: 150, parts: 50 },
        text: 'Fabricar adrenalina; cada vez que vuelves, 2 vendas y 1 adrenalina',
        makes: [{ id: 'bandage', n: 2 }, { id: 'adrenaline', n: 1 }],
      },
    ],
  },
  garden: {
    label: 'Huerto',
    about: 'Da comida mientras estás fuera.',
    levels: [
      { cost: { wood: 200 }, text: 'Cada vez que vuelves, 2 frutas', makes: [{ id: 'fruit', n: 2 }] },
      { cost: { wood: 400, metal: 80, chemicals: 40 }, text: 'Cada vez que vuelves, 3 frutas y 1 lata', makes: [{ id: 'fruit', n: 3 }, { id: 'food', n: 1 }] },
      {
        cost: { wood: 800, metal: 200, chemicals: 100 },
        text: 'Cada vez que vuelves, 4 frutas y 2 latas',
        makes: [{ id: 'fruit', n: 4 }, { id: 'food', n: 2 }],
      },
    ],
  },
  barracks: {
    label: 'Barracones',
    about: 'Camas para los supervivientes que rescates. Sin construir caben 2, en tiendas de campaña.',
    levels: [
      { cost: { wood: 250, cloth: 80 }, text: '4 camas para supervivientes' },
      { cost: { wood: 500, metal: 100, cloth: 150 }, text: '6 camas para supervivientes' },
      { cost: { wood: 900, metal: 300, cloth: 250 }, text: '8 camas para supervivientes' },
    ],
  },
  armory: {
    label: 'Armería',
    about: 'Munición, granadas, ropa de protección y armas de los planos que encuentres.',
    levels: [
      { cost: { wood: 300, metal: 250, parts: 40 }, text: 'Balas y cartuchos; machete y hacha de sus planos' },
      { cost: { wood: 400, metal: 500, parts: 100, chemicals: 60 }, text: 'Granadas, chaqueta y balas de rifle; escopeta de su plano' },
      { cost: { wood: 600, metal: 1000, parts: 200, chemicals: 150 }, text: 'Casco y chaleco; rifle de su plano' },
    ],
  },
};

/** Edificios que vendrán más adelante (parcelas vacías). */
export const BUILDINGS_LATER: { label: string; when: string }[] = [
  { label: 'Cocina y granja', when: 'más comida y materiales' },
  { label: 'Garaje', when: 'vehículos para zonas lejanas' },
];

export type BaseLevels = Partial<Record<BuildingId, number>>;
/** Lo aportado ya para el siguiente nivel de cada edificio. */
export type BasePaid = Partial<Record<BuildingId, Cost>>;

export const levelIn = (b: BaseLevels | undefined, id: BuildingId): number => Math.max(0, Math.min(BUILDING_MAX, b?.[id] ?? 0));

/** Lo que falta por aportar para el siguiente nivel. */
export function remaining(cost: Cost, paid: Cost | undefined): Cost {
  const out: Cost = {};
  for (const [r, n] of Object.entries(cost) as [Resource, number][]) {
    const left = n - (paid?.[r] ?? 0);
    if (left > 0) out[r] = left;
  }
  return out;
}

/** Lo que producen todos los edificios al volver de una salida. */
export function production(b: BaseLevels): { from: BuildingId; id: ItemId; n: number }[] {
  const out: { from: BuildingId; id: ItemId; n: number }[] = [];
  for (const id of BUILDING_ORDER) {
    const lv = levelIn(b, id);
    if (lv > 0) for (const m of BUILDINGS[id].levels[lv - 1].makes ?? []) out.push({ from: id, ...m });
  }
  return out;
}

// ---------------------------------------------------------------- fabricar

export interface Recipe {
  makes: { id: ItemId; n: number };
  cost: Cost;
  /** Edificio y nivel que hacen falta. */
  at: BuildingId;
  level: number;
  /** Hace falta haber encontrado su plano. */
  plan?: PlanId;
  /** Tarda una salida: se encarga y está listo al volver. */
  slow?: boolean;
}

export const RECIPES: Recipe[] = [
  { makes: { id: 'bandage', n: 1 }, cost: { cloth: 3 }, at: 'medbay', level: 1 },
  { makes: { id: 'adrenaline', n: 1 }, cost: { chemicals: 4, parts: 2 }, at: 'medbay', level: 3 },
  { makes: { id: 'ammo', n: 20 }, cost: { metal: 2, chemicals: 1 }, at: 'armory', level: 1 },
  { makes: { id: 'shells', n: 8 }, cost: { metal: 3, chemicals: 1 }, at: 'armory', level: 1 },
  { makes: { id: 'melee_machete', n: 1 }, cost: { metal: 12, wood: 2 }, at: 'armory', level: 1, plan: 'plan_machete', slow: true },
  { makes: { id: 'melee_axe', n: 1 }, cost: { metal: 15, wood: 10 }, at: 'armory', level: 1, plan: 'plan_axe', slow: true },
  { makes: { id: 'grenade', n: 1 }, cost: { metal: 3, chemicals: 3 }, at: 'armory', level: 2 },
  { makes: { id: 'rifleAmmo', n: 8 }, cost: { metal: 4, chemicals: 2 }, at: 'armory', level: 2 },
  { makes: { id: 'jacket', n: 1 }, cost: { cloth: 12, metal: 2 }, at: 'armory', level: 2, slow: true },
  { makes: { id: 'gun_shotgun', n: 1 }, cost: { metal: 40, wood: 10, parts: 5 }, at: 'armory', level: 2, plan: 'plan_shotgun', slow: true },
  { makes: { id: 'helmet', n: 1 }, cost: { metal: 15, cloth: 4 }, at: 'armory', level: 3, slow: true },
  { makes: { id: 'vest', n: 1 }, cost: { metal: 30, cloth: 15, chemicals: 5 }, at: 'armory', level: 3, slow: true },
  { makes: { id: 'gun_rifle', n: 1 }, cost: { metal: 60, wood: 15, parts: 10 }, at: 'armory', level: 3, plan: 'plan_rifle', slow: true },
];
