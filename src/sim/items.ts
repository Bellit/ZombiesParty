/**
 * Objetos de las salidas: qué hay, cuánto se apila cada uno y qué dan al desmontarlos.
 * La mochila (Bag) guarda pilas de objetos en casillas; los de uso rápido van en sus
 * propias casillas, y el bolsillo seguro no se pierde al morir.
 */
import type { AmmoKind, GunId, MeleeId, Resource } from './types';

export type ConsumableId = 'food' | 'fruit' | 'bandage' | 'adrenaline' | 'grenade' | 'stew' | 'egg' | 'feast';
export type JunkId = 'toaster' | 'radio' | 'sheets' | 'pipe' | 'battery' | 'cleaner' | 'oldClothes' | 'tools';
/** Tipos de mochila: cada uno potencia una cosa. Todas, salvo la riñonera, tienen niveles 1–3. */
export type BagType = 'sport' | 'tactical' | 'hiker' | 'military';
export const BAG_TYPES: BagType[] = ['sport', 'tactical', 'hiker', 'military'];
export type BagId = 'fanny' | `${BagType}${1 | 2 | 3}`;
export const BAG_IDS: BagId[] = ['fanny', ...BAG_TYPES.flatMap((t) => [1, 2, 3].map((l) => `${t}${l}` as BagId))];
/** Planos de armas: se encuentran en las salidas y se fabrican en la armería. */
export type PlanId = 'plan_machete' | 'plan_axe' | 'plan_shotgun' | 'plan_rifle' | 'plan_revolver' | 'plan_smg' | 'plan_crossbow' | 'plan_crowbar' | 'plan_hammer' | 'plan_katana';
/** Objetos de misión: se llevan a la base para cumplirla y no se guardan en el almacén. */
export type QuestId = 'q_insulin' | 'q_photo' | 'q_keys' | 'q_diary' | 'q_tape' | 'q_ring' | 'q_cashbox' | 'q_radio' | 'q_map' | 'q_letter'
  | 'q_walkie' | 'q_seeds' | 'q_vaccine' | 'q_logbook' | 'q_tractorkey' | 'q_honey' | 'q_toy' | 'q_recipe' | 'q_eggs'
  | 'q_truckbattery' | 'q_codes' | 'q_forkliftkey' | 'q_invoice' | 'q_manifest' | 'q_toolbox' | 'q_wallet' | 'q_thermos'
  | 'q_badge' | 'q_evidence' | 'q_cellkeys' | 'q_cctv' | 'q_ledger' | 'q_pills' | 'q_patrolradio' | 'q_dispatch'
  | 'q_genkey' | 'q_antibiotics' | 'q_defib' | 'q_chart' | 'q_teddy' | 'q_notes' | 'q_ambradio' | 'q_bloodbags' | 'q_keycard'
  | 'q_masterkey' | 'q_babyfood' | 'q_walkman' | 'q_ticket' | 'q_dress' | 'q_console' | 'q_tent' | 'q_payroll'
  | 'q_bunkerkey' | 'q_dogtags' | 'q_orders' | 'q_codebook' | 'q_medkit' | 'q_flare' | 'q_logmil' | 'q_map2'
  | 'q_jailkey' | 'q_robbernote';
export const QUEST_LABEL: Record<QuestId, string> = {
  q_insulin: 'Insulina',
  q_photo: 'Foto de familia',
  q_keys: 'Llaves del taller',
  q_diary: 'Diario del cura',
  q_tape: 'Cinta de vídeo',
  q_ring: 'Anillo de boda',
  q_cashbox: 'Caja del dinero',
  q_radio: 'Radio de la policía',
  q_map: 'Mapa con marcas',
  q_letter: 'Carta sin abrir',
  q_walkie: 'Walkie de la granja',
  q_seeds: 'Semillas',
  q_vaccine: 'Vacuna veterinaria',
  q_logbook: 'Cuaderno del capataz',
  q_tractorkey: 'Llave del tractor',
  q_honey: 'Tarro de miel',
  q_toy: 'Peluche',
  q_recipe: 'Recetario de la abuela',
  q_eggs: 'Huevos frescos',
  q_truckbattery: 'Batería de camión',
  q_codes: 'Códigos de acceso',
  q_forkliftkey: 'Llave de la carretilla',
  q_invoice: 'Albaranes',
  q_manifest: 'Manifiesto de carga',
  q_toolbox: 'Caja de herramientas',
  q_wallet: 'Cartera del camionero',
  q_thermos: 'Termo del vigilante',
  q_badge: 'Placa de agente',
  q_evidence: 'Bolsa de pruebas',
  q_cellkeys: 'Llaves de las celdas',
  q_cctv: 'Grabación de las cámaras',
  q_ledger: 'Libro de cuentas',
  q_pills: 'Pastillas de la vecina',
  q_patrolradio: 'Emisora del patrulla',
  q_dispatch: 'Registro de salidas',
  q_genkey: 'Llave del generador',
  q_antibiotics: 'Antibióticos',
  q_defib: 'Desfibrilador',
  q_chart: 'Historial del paciente',
  q_teddy: 'Osito de peluche',
  q_notes: 'Notas del cirujano',
  q_ambradio: 'Emisora de la ambulancia',
  q_bloodbags: 'Bolsas de sangre',
  q_keycard: 'Tarjeta de acceso',
  q_masterkey: 'Llave maestra',
  q_babyfood: 'Potitos',
  q_walkman: 'Walkman',
  q_ticket: 'Entrada de cine',
  q_dress: 'Vestido de novia',
  q_console: 'Videoconsola',
  q_tent: 'Tienda de campaña',
  q_payroll: 'Caja de la recaudación',
  q_bunkerkey: 'Llave del búnker',
  q_dogtags: 'Chapas de identificación',
  q_orders: 'Órdenes selladas',
  q_codebook: 'Libro de claves',
  q_medkit: 'Botiquín militar',
  q_flare: 'Pistola de bengalas',
  q_logmil: 'Diario de guardia',
  q_map2: 'Mapa de evacuación',
  q_jailkey: 'Llave del calabozo',
  q_robbernote: 'Nota del atracador',
};
export const QUEST_IDS = Object.keys(QUEST_LABEL) as QuestId[];
export type ArmorId = 'jacket' | 'helmet' | 'vest';
/** Llaves que se guardan en el almacén hasta usarlas. */
export type KeyId = 'armoryKey' | 'doorKey';
export type ItemId = Resource | AmmoKind | ConsumableId | JunkId | BagId | ArmorId | PlanId | QuestId | KeyId | `gun_${GunId}` | `melee_${MeleeId}`;

export type ItemKind = 'material' | 'ammo' | 'consumable' | 'junk' | 'bag' | 'armor' | 'gun' | 'melee' | 'plan' | 'quest' | 'key';

export interface ItemDef {
  label: string;
  kind: ItemKind;
  /** Cuántos caben en una casilla. */
  stack: number;
  /** Lo que da al desmontarlo en la base. */
  parts?: Partial<Record<Resource, number>>;
}

/** Una pila de objetos en una casilla (o en el suelo, o dentro de un mueble). */
export interface ItemStack {
  id: ItemId;
  n: number;
  /** Desgaste que le queda (armas cuerpo a cuerpo y ropa). */
  dur?: number;
}

export interface Bag {
  kind: BagId;
  slots: (ItemStack | null)[];
  /** Casillas de uso rápido: solo consumibles (teclas 1–5). */
  quick: (ItemStack | null)[];
  /** Bolsillo seguro: lo que haya aquí no se pierde al morir. */
  pocket: (ItemStack | null)[];
  /** Cartuchera (maleta militar): casillas solo para munición. */
  belt: (ItemStack | null)[];
  /** Peso extra que aguanta (habilidad Mula de carga): 1 = normal. */
  carry?: number;
}

export interface BagDef {
  slots: number;
  quick: number;
  /** Bolsillo seguro: lo que no se pierde al morir. */
  pocket: number;
  /** Casillas solo para munición. */
  belt: number;
  maxWeight: number;
}

/** Casillas, uso rápido, bolsillo seguro, cartuchera y peso máximo (kg) de cada mochila. */
export const BAGS: Record<BagId, BagDef> = {
  fanny: { slots: 6, quick: 2, pocket: 1, belt: 0, maxWeight: 20 },
  // Bolsa de deporte: muchas casillas.
  sport1: { slots: 10, quick: 2, pocket: 1, belt: 0, maxWeight: 30 },
  sport2: { slots: 13, quick: 2, pocket: 1, belt: 0, maxWeight: 38 },
  sport3: { slots: 16, quick: 3, pocket: 1, belt: 0, maxWeight: 46 },
  // Táctica: mucho uso rápido.
  tactical1: { slots: 7, quick: 4, pocket: 1, belt: 0, maxWeight: 25 },
  tactical2: { slots: 8, quick: 5, pocket: 1, belt: 0, maxWeight: 30 },
  tactical3: { slots: 10, quick: 5, pocket: 2, belt: 0, maxWeight: 35 },
  // De excursionista: bolsillo seguro grande y aguanta peso.
  hiker1: { slots: 8, quick: 2, pocket: 2, belt: 0, maxWeight: 35 },
  hiker2: { slots: 10, quick: 3, pocket: 3, belt: 0, maxWeight: 45 },
  hiker3: { slots: 12, quick: 3, pocket: 4, belt: 0, maxWeight: 55 },
  // Maleta militar: cartuchera solo para munición.
  military1: { slots: 7, quick: 2, pocket: 1, belt: 3, maxWeight: 30 },
  military2: { slots: 9, quick: 3, pocket: 1, belt: 4, maxWeight: 38 },
  military3: { slots: 11, quick: 3, pocket: 1, belt: 6, maxWeight: 46 },
};

export const BAG_TYPE_LABEL: Record<BagType, string> = {
  sport: 'Bolsa de deporte',
  tactical: 'Mochila táctica',
  hiker: 'Mochila de excursionista',
  military: 'Maleta militar',
};

/** Tipo y nivel de una mochila (la riñonera no tiene tipo). */
export function bagInfo(id: BagId): { type: BagType | null; level: number } {
  if (id === 'fanny') return { type: null, level: 1 };
  return { type: id.slice(0, -1) as BagType, level: Number(id.slice(-1)) };
}

/** La misma mochila un nivel más arriba (null si ya está al máximo). */
export function bagNext(id: BagId): BagId | null {
  const { type, level } = bagInfo(id);
  return type && level < 3 ? (`${type}${level + 1}` as BagId) : null;
}

/** Con más de esta parte del peso máximo empiezas a ir más lento... */
export const WEIGHT_SLOW_FROM = 0.7;
/** ...hasta ir a esta velocidad con la mochila al tope. */
export const WEIGHT_SLOWEST = 0.6;

/** Peso de cada unidad (kg). */
export const WEIGHT: Record<ItemId, number> = {
  wood: 0.5, metal: 0.5, parts: 0.2, fuel: 0.5, cloth: 0.1, chemicals: 0.3,
  ammo: 0.01, shells: 0.04, rifleAmmo: 0.03, bolts: 0.05,
  food: 0.4, fruit: 0.2, bandage: 0.1, adrenaline: 0.1, grenade: 0.4, stew: 0.6, egg: 0.06, feast: 1.5,
  toaster: 1.5, radio: 1, sheets: 0.6, pipe: 1.5, battery: 4, cleaner: 0.6, oldClothes: 0.4, tools: 3,
  fanny: 0.3,
  sport1: 0.8, sport2: 0.9, sport3: 1,
  tactical1: 1, tactical2: 1.1, tactical3: 1.2,
  hiker1: 1.2, hiker2: 1.4, hiker3: 1.6,
  military1: 1.5, military2: 1.7, military3: 2,
  plan_machete: 0.05, plan_axe: 0.05, plan_shotgun: 0.05, plan_rifle: 0.05,
  plan_revolver: 0.05, plan_smg: 0.05, plan_crossbow: 0.05, plan_crowbar: 0.05, plan_hammer: 0.05, plan_katana: 0.05,
  ...(Object.fromEntries(QUEST_IDS.map((q) => [q, q === 'q_cashbox' || q === 'q_radio' || q === 'q_toolbox' || q === 'q_payroll' || q === 'q_tent' ? 2 : q === 'q_truckbattery' ? 4 : 0.2])) as Record<QuestId, number>),
  jacket: 1.5, helmet: 1.2, vest: 4,
  armoryKey: 0.05,
  doorKey: 0.02,
  gun_pistol: 1, gun_shotgun: 3, gun_rifle: 3.5, gun_revolver: 1.3, gun_smg: 2.5, gun_crossbow: 2.8,
  melee_bat: 1, melee_axe: 1.8, melee_machete: 0.8, melee_crowbar: 1.4, melee_hammer: 2, melee_katana: 1.1,
};

/** Peso de lo que hay en la mochila (casillas, uso rápido y bolsillo). */
export function bagWeight(bag: Bag): number {
  let w = 0;
  for (const row of bagRows(bag)) for (const s of row) if (s) w += WEIGHT[s.id] * s.n;
  return w;
}

/** Velocidad según el peso: normal hasta el 70 % y luego más lento, hasta un 60 % al tope. */
export function weightSpeed(bag: Bag): number {
  const f = bagWeight(bag) / bagMaxWeight(bag);
  if (f <= WEIGHT_SLOW_FROM) return 1;
  const k = Math.min(1, (f - WEIGHT_SLOW_FROM) / (1 - WEIGHT_SLOW_FROM));
  return 1 - (1 - WEIGHT_SLOWEST) * k;
}

export const ARMOR: Record<ArmorId, { slot: 'head' | 'body'; reduce: number; dur: number }> = {
  jacket: { slot: 'body', reduce: 0.15, dur: 120 },
  vest: { slot: 'body', reduce: 0.35, dur: 260 },
  helmet: { slot: 'head', reduce: 0.2, dur: 150 },
};

/** Efecto de cada consumible. */
export const CONSUMABLE = {
  food: { heal: 25, over: 5, use: 0.6 },
  fruit: { heal: 10, over: 3, use: 0.4 },
  bandage: { heal: 35, over: 0, use: 2.5 },
  adrenaline: { heal: 10, over: 1, use: 0.4, speed: 1.35, time: 12 },
  grenade: { range: 8, flight: 0.6, fuse: 1.2, radius: 2.6, damage: 120, playerDamage: 30 },
  /** De la cocina: guiso (cura mucho), huevo (las gallinas) y banquete (si te lo llevas, cura del todo). */
  stew: { heal: 70, over: 10, use: 1.2 },
  egg: { heal: 8, over: 2, use: 0.3 },
  feast: { heal: 120, over: 20, use: 2 },
};

export const ITEMS: Record<ItemId, ItemDef> = {
  wood: { label: 'Madera', kind: 'material', stack: 50 },
  metal: { label: 'Metal', kind: 'material', stack: 50 },
  parts: { label: 'Electrónica', kind: 'material', stack: 20 },
  fuel: { label: 'Gasolina', kind: 'material', stack: 20 },
  cloth: { label: 'Tela', kind: 'material', stack: 50 },
  chemicals: { label: 'Químicos', kind: 'material', stack: 20 },
  ammo: { label: 'Balas', kind: 'ammo', stack: 120 },
  shells: { label: 'Cartuchos', kind: 'ammo', stack: 40 },
  rifleAmmo: { label: 'Balas de rifle', kind: 'ammo', stack: 40 },
  bolts: { label: 'Virotes', kind: 'ammo', stack: 20 },
  food: { label: 'Lata de comida', kind: 'consumable', stack: 3 },
  fruit: { label: 'Fruta', kind: 'consumable', stack: 5 },
  bandage: { label: 'Venda', kind: 'consumable', stack: 4 },
  adrenaline: { label: 'Adrenalina', kind: 'consumable', stack: 2 },
  grenade: { label: 'Granada', kind: 'consumable', stack: 3 },
  stew: { label: 'Guiso', kind: 'consumable', stack: 2 },
  egg: { label: 'Huevo', kind: 'consumable', stack: 12 },
  feast: { label: 'Banquete', kind: 'consumable', stack: 1 },
  toaster: { label: 'Tostadora', kind: 'junk', stack: 1, parts: { metal: 2, parts: 1 } },
  radio: { label: 'Radio', kind: 'junk', stack: 1, parts: { parts: 3, metal: 1 } },
  sheets: { label: 'Sábanas', kind: 'junk', stack: 2, parts: { cloth: 3 } },
  pipe: { label: 'Tubería', kind: 'junk', stack: 2, parts: { metal: 3 } },
  battery: { label: 'Batería de coche', kind: 'junk', stack: 1, parts: { chemicals: 2, metal: 2, parts: 1 } },
  cleaner: { label: 'Productos de limpieza', kind: 'junk', stack: 2, parts: { chemicals: 2 } },
  oldClothes: { label: 'Ropa vieja', kind: 'junk', stack: 3, parts: { cloth: 2 } },
  tools: { label: 'Herramientas viejas', kind: 'junk', stack: 1, parts: { metal: 2, parts: 1, wood: 1 } },
  fanny: { label: 'Riñonera', kind: 'bag', stack: 1 },
  ...(Object.fromEntries(
    BAG_IDS.filter((b) => b !== 'fanny').map((b) => [b, { label: `${BAG_TYPE_LABEL[bagInfo(b).type!]} ${'I'.repeat(bagInfo(b).level)}`, kind: 'bag', stack: 1 }]),
  ) as Record<Exclude<BagId, 'fanny'>, ItemDef>),
  plan_machete: { label: 'Plano: machete', kind: 'plan', stack: 1 },
  plan_axe: { label: 'Plano: hacha', kind: 'plan', stack: 1 },
  plan_shotgun: { label: 'Plano: escopeta', kind: 'plan', stack: 1 },
  plan_rifle: { label: 'Plano: rifle', kind: 'plan', stack: 1 },
  plan_revolver: { label: 'Plano: revólver', kind: 'plan', stack: 1 },
  plan_smg: { label: 'Plano: subfusil', kind: 'plan', stack: 1 },
  plan_crossbow: { label: 'Plano: ballesta', kind: 'plan', stack: 1 },
  plan_crowbar: { label: 'Plano: palanca', kind: 'plan', stack: 1 },
  plan_hammer: { label: 'Plano: martillo', kind: 'plan', stack: 1 },
  plan_katana: { label: 'Plano: katana', kind: 'plan', stack: 1 },
  ...(Object.fromEntries(QUEST_IDS.map((q) => [q, { label: QUEST_LABEL[q], kind: 'quest', stack: 1 }])) as Record<QuestId, ItemDef>),
  armoryKey: { label: 'Llave de la armería', kind: 'key', stack: 1 },
  doorKey: { label: 'Llave', kind: 'key', stack: 1 },
  jacket: { label: 'Chaqueta', kind: 'armor', stack: 1 },
  helmet: { label: 'Casco', kind: 'armor', stack: 1 },
  vest: { label: 'Chaleco', kind: 'armor', stack: 1 },
  gun_pistol: { label: 'Pistola', kind: 'gun', stack: 1 },
  gun_shotgun: { label: 'Escopeta', kind: 'gun', stack: 1 },
  gun_rifle: { label: 'Rifle', kind: 'gun', stack: 1 },
  gun_revolver: { label: 'Revólver', kind: 'gun', stack: 1 },
  gun_smg: { label: 'Subfusil', kind: 'gun', stack: 1 },
  gun_crossbow: { label: 'Ballesta', kind: 'gun', stack: 1 },
  melee_bat: { label: 'Bate', kind: 'melee', stack: 1 },
  melee_axe: { label: 'Hacha', kind: 'melee', stack: 1 },
  melee_machete: { label: 'Machete', kind: 'melee', stack: 1 },
  melee_crowbar: { label: 'Palanca', kind: 'melee', stack: 1 },
  melee_hammer: { label: 'Martillo', kind: 'melee', stack: 1 },
  melee_katana: { label: 'Katana', kind: 'melee', stack: 1 },
};

/** Color de cada tipo de objeto en la pantalla (casillas y objetos en el suelo). */
export const ITEM_COLOR: Record<ItemKind, number> = {
  material: 0xc89a5c,
  ammo: 0xe6c84a,
  consumable: 0x7fd99a,
  junk: 0xa9b2bd,
  bag: 0x8a6a4a,
  armor: 0x5a7fb0,
  gun: 0x3a3f47,
  melee: 0x9a6a3a,
  plan: 0x8fbaff,
  key: 0xe8c860,
  quest: 0xf0a8e0,
};

export const isConsumable = (id: ItemId): id is ConsumableId => ITEMS[id].kind === 'consumable';
export const gunItem = (g: GunId): ItemId => `gun_${g}`;
export const meleeItem = (m: MeleeId): ItemId => `melee_${m}`;

/** Peso que aguanta la mochila (con la habilidad Mula de carga). */
export function bagMaxWeight(bag: Bag): number {
  return Math.round(BAGS[bag.kind].maxWeight * (bag.carry ?? 1) * 10) / 10;
}

export function newBag(kind: BagId, carry = 1): Bag {
  return {
    kind,
    carry,
    slots: Array(BAGS[kind].slots).fill(null),
    quick: Array(BAGS[kind].quick).fill(null),
    pocket: Array(BAGS[kind].pocket).fill(null),
    belt: Array(BAGS[kind].belt).fill(null),
  };
}

/** Todas las filas de la mochila. */
export const bagRows = (bag: Bag): (ItemStack | null)[][] => [bag.slots, bag.quick, bag.pocket, bag.belt];

/** Cuántos hay de un objeto en la mochila (casillas, uso rápido y bolsillo). */
export function bagCount(bag: Bag, id: ItemId): number {
  let n = 0;
  for (const row of bagRows(bag)) for (const s of row) if (s && s.id === id) n += s.n;
  return n;
}

/**
 * Mete objetos en la mochila: primero completa pilas, luego casillas vacías (los
 * consumibles prefieren las de uso rápido). Devuelve los que no caben.
 */
export function bagAdd(bag: Bag, stack: ItemStack): number {
  const def = ITEMS[stack.id];
  // Lo que no quepa por peso se queda fuera.
  const spare = bagMaxWeight(bag) - bagWeight(bag);
  const byWeight = Math.max(0, Math.floor(spare / WEIGHT[stack.id] + 1e-6));
  const over = Math.max(0, stack.n - byWeight);
  let left = stack.n - over;
  const rows = isConsumable(stack.id) ? [bag.quick, bag.slots] : def.kind === 'ammo' ? [bag.belt, bag.slots] : [bag.slots];
  // Completar pilas (las cosas con desgaste no se apilan).
  if (stack.dur === undefined) {
    for (const row of [...rows, bag.pocket]) {
      for (const s of row) {
        if (left <= 0) break;
        if (s && s.id === stack.id && s.n < def.stack) {
          const k = Math.min(left, def.stack - s.n);
          s.n += k;
          left -= k;
        }
      }
    }
  }
  for (const row of rows) {
    for (let i = 0; i < row.length && left > 0; i++) {
      if (row[i]) continue;
      const k = Math.min(left, def.stack);
      row[i] = { id: stack.id, n: k, dur: stack.dur };
      left -= k;
    }
  }
  return left + over;
}

/** Saca n de un objeto (de las últimas casillas primero; el bolsillo, lo último). Devuelve cuántos sacó. */
export function bagRemove(bag: Bag, id: ItemId, n: number): number {
  let left = n;
  for (const row of [bag.slots, bag.belt, bag.quick, bag.pocket]) {
    for (let i = row.length - 1; i >= 0 && left > 0; i--) {
      const s = row[i];
      if (!s || s.id !== id) continue;
      const k = Math.min(left, s.n);
      s.n -= k;
      left -= k;
      if (s.n <= 0) row[i] = null;
    }
  }
  return n - left;
}

/** Casillas ocupadas y totales (sin contar el uso rápido ni el bolsillo). */
export function bagFill(bag: Bag): { used: number; total: number } {
  return { used: bag.slots.filter(Boolean).length, total: bag.slots.length };
}

export type BagRow = 'slots' | 'quick' | 'pocket' | 'belt';

/** ¿Puede ir este objeto en esa fila? Uso rápido: solo consumibles; cartuchera: solo munición. */
export function rowAccepts(row: BagRow, id: ItemId): boolean {
  if (row === 'quick') return isConsumable(id);
  if (row === 'belt') return ITEMS[id].kind === 'ammo';
  return true;
}

/** Cuántos de n caben en la mochila (sin meterlos). */
export function bagRoom(bag: Bag, stack: ItemStack): number {
  const copy: Bag = { kind: bag.kind, carry: bag.carry, slots: bag.slots.map(clone), quick: bag.quick.map(clone), pocket: bag.pocket.map(clone), belt: bag.belt.map(clone) };
  return stack.n - bagAdd(copy, { ...stack });
}

const clone = (s: ItemStack | null): ItemStack | null => (s ? { ...s } : null);

/** Todo lo que hay en la mochila, pila a pila. */
export function bagStacks(bag: Bag): ItemStack[] {
  return bagRows(bag).flat().filter((s): s is ItemStack => s !== null);
}

/** Junta pilas del mismo objeto (para el almacén y el resumen del botín). */
export function mergeStacks(list: ItemStack[]): ItemStack[] {
  const out: ItemStack[] = [];
  for (const s of list) {
    const same = s.dur === undefined ? out.find((o) => o.id === s.id && o.dur === undefined) : undefined;
    if (same) same.n += s.n;
    else out.push({ ...s });
  }
  return out;
}

/** Desgaste de serie de un objeto (armas cuerpo a cuerpo y ropa); undefined si no se gasta. */
export function fullDur(id: ItemId, meleeDur: (m: MeleeId) => number): number | undefined {
  if (id in ARMOR) return ARMOR[id as ArmorId].dur;
  if (id.startsWith('melee_')) {
    const d = meleeDur(id.slice(6) as MeleeId);
    return d > 0 ? d : undefined;
  }
  return undefined;
}
