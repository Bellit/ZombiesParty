import type { AmmoKind, BuildKind, GunId, LootKind, MeleeId, PickupKind, Resource } from './types';

/** Paso fijo de la simulación (60 Hz). */
export const TICK = 1 / 60;
/** Duración de la pausa entre oleadas, en segundos. */
export const PREP_TIME = 90;
export const FINAL_WAVE = 20;

export const PLAYER = {
  speed: 4,
  radius: 0.3,
  hp: 100,
  pickupRadius: 0.7,
  magnetRadius: 2.2,
  buildRange: 6,
  healOnPrep: 35,
};

export interface GunDef {
  label: string;
  damage: number;
  cooldown: number;
  /** Balas por disparo (perdigones de la escopeta); cada disparo gasta 1 de munición. */
  pellets: number;
  spread: number;
  range: number;
  /** Zombies que atraviesa cada bala. */
  pierce: number;
}

export const GUNS: Record<GunId, GunDef> = {
  pistol: { label: 'Pistola', damage: 22, cooldown: 0.16, pellets: 1, spread: 0.05, range: 11, pierce: 1 },
  shotgun: { label: 'Escopeta', damage: 20, cooldown: 0.55, pellets: 7, spread: 0.22, range: 6, pierce: 1 },
  rifle: { label: 'Rifle', damage: 75, cooldown: 0.85, pellets: 1, spread: 0.01, range: 17, pierce: 4 },
};
export const GUN_ORDER: GunId[] = ['pistol', 'shotgun', 'rifle'];

export interface MeleeDef {
  label: string;
  damage: number;
  cooldown: number;
  range: number;
  arc: number;
  knockback: number;
  /** Multiplicador de daño contra objetos (el hacha tala árboles y rompe cajas antes). */
  objects: number;
  /** Golpes que aguanta antes de romperse (0 = no se rompe). */
  durability: number;
  /** Lo que cuesta dejarla nueva en el banco de trabajo. */
  repairCost: Partial<Record<Resource, number>>;
}

export const MELEE: Record<MeleeId, MeleeDef> = {
  bat: { label: 'Bate', damage: 34, cooldown: 0.42, range: 1.25, arc: Math.PI * 0.65, knockback: 0.45, objects: 1, durability: 0, repairCost: {} },
  axe: { label: 'Hacha', damage: 58, cooldown: 0.62, range: 1.3, arc: Math.PI * 0.5, knockback: 0.6, objects: 2.2, durability: 70, repairCost: { metal: 1, parts: 1 } },
  machete: { label: 'Machete', damage: 30, cooldown: 0.24, range: 1.2, arc: Math.PI * 0.85, knockback: 0.25, objects: 1.2, durability: 110, repairCost: { metal: 1, parts: 1 } },
};

/** Probabilidad de que un cofre tenga un arma que aún no tienes. */
export const CHEST_WEAPON_CHANCE = 0.55;

export const ZOMBIE = {
  radius: 0.3,
  hp: 50,
  hpPerWave: 0.08,
  speed: 1.3,
  speedPerWave: 0.03,
  maxExtraSpeed: 0.6,
  damage: 9,
  attackCooldown: 0.9,
  attackRange: 0.7,
  wallDamage: 12,
  aggroRadius: 7,
  ammoDropChance: 0.3,
  ammoDropAmount: 8,
};

export const WAVES = {
  baseCount: 5,
  /** Solo entran zombies por los puntos a esta distancia de la base como mucho. */
  maxSpawnDistance: 48,
  countPerWave: 3,
  spawnInterval: 1.0,
  minSpawnInterval: 0.3,
  wanderersBase: 2,
  maxWanderers: 7,
};

export interface BuildDef {
  label: string;
  /** Tecla para elegirla en el modo construcción. */
  key: string;
  cost: Partial<Record<Resource, number>>;
  hp: number;
  /**
   * Hueco libre a cada lado dentro de la casilla. Las defensas son estrechas para
   * que el bate (alcance 1,25) llegue a los zombies del otro lado, pero sus
   * garras (alcance 0,7) no lleguen al jugador.
   */
  inset: number;
  /** Se une con las defensas y muros vecinos (tramos continuos). */
  connects: boolean;
  blocksPlayers: boolean;
  blocksZombies: boolean;
  /** Coste para el cálculo de caminos de los zombies (1 = libre). */
  flowCost: number;
  /** Material que gasta cada reparación. */
  repairWith: Resource;
  hint: string;
}

export const BUILDABLES: Record<BuildKind, BuildDef> = {
  barricade: {
    label: 'Barricada',
    key: '1',
    cost: { wood: 4 },
    hp: 140,
    inset: 0.2,
    connects: true,
    blocksPlayers: true,
    blocksZombies: true,
    flowCost: 8,
    repairWith: 'wood',
    hint: 'Barata. Se une con las vecinas',
  },
  metalWall: {
    label: 'Muro de metal',
    key: '2',
    cost: { metal: 4 },
    hp: 320,
    inset: 0.15,
    connects: true,
    blocksPlayers: true,
    blocksZombies: true,
    flowCost: 10,
    repairWith: 'metal',
    hint: 'Aguanta mucho más',
  },
  door: {
    label: 'Puerta',
    key: '3',
    cost: { wood: 3, metal: 2 },
    hp: 220,
    inset: 0.3,
    connects: true,
    blocksPlayers: false,
    blocksZombies: true,
    flowCost: 8,
    repairWith: 'wood',
    hint: 'Tú pasas, los zombies no',
  },
  spikes: {
    label: 'Pinchos',
    key: '4',
    cost: { wood: 3 },
    hp: 100,
    inset: 0,
    connects: false,
    blocksPlayers: false,
    blocksZombies: false,
    flowCost: 2,
    repairWith: 'wood',
    hint: 'Dañan y frenan al pasar',
  },
  turret: {
    label: 'Torreta',
    key: '5',
    cost: { metal: 4, parts: 2 },
    hp: 180,
    inset: 0.18,
    connects: false,
    blocksPlayers: true,
    blocksZombies: true,
    flowCost: 8,
    repairWith: 'metal',
    hint: 'Dispara sola. Clic para recargarla con tu munición',
  },
  fireTrap: {
    label: 'Trampa de fuego',
    key: '6',
    cost: { metal: 2, fuel: 2 },
    hp: 120,
    inset: 0,
    connects: false,
    blocksPlayers: false,
    blocksZombies: false,
    flowCost: 2,
    repairWith: 'metal',
    hint: 'Arde al pisarla. Clic para cargarla con gasolina',
  },
  workbench: {
    label: 'Banco de trabajo',
    key: '7',
    cost: { wood: 4, metal: 2 },
    hp: 150,
    inset: 0.12,
    connects: false,
    blocksPlayers: true,
    blocksZombies: true,
    flowCost: 8,
    repairWith: 'wood',
    hint: 'Clic para reparar tus armas cuerpo a cuerpo',
  },
};

export const BUILD_ORDER: BuildKind[] = ['barricade', 'metalWall', 'door', 'spikes', 'turret', 'fireTrap', 'workbench'];

export const SPIKES = {
  /** Daño a cada zombie cada `interval` segundos mientras está encima. */
  damage: 9,
  interval: 0.5,
  /** Desgaste de los pinchos por cada pinchazo. */
  wear: 5,
  slow: 0.45,
};

export const TURRET = {
  range: 7,
  damage: 16,
  cooldown: 0.32,
  maxAmmo: 60,
  /** Munición con la que se construye. */
  startAmmo: 30,
  /** Balas que pasa el jugador en cada recarga. */
  reload: 30,
};

export const FIRE_TRAP = {
  /** Daño por segundo a los zombies en la casilla (y un poco alrededor). */
  dps: 28,
  /** Margen alrededor de la casilla que también quema. */
  reach: 0.45,
  burnTime: 3,
  /** Cargas de gasolina: cada vez que se enciende gasta una. */
  maxCharges: 4,
  startCharges: 2,
  /** Gasolina que pasa el jugador en cada clic (1 gasolina = 1 carga). */
  refill: 2,
};

/** Reparar cuesta 1 unidad del material y cura este porcentaje de la vida máxima. */
export const REPAIR_FRACTION = 0.35;

/** Munición de cada arma: objeto que la da, cuánto da cada uno, inicial, máxima y la que trae el arma al encontrarla. */
export const AMMO: Record<GunId, { pickup: AmmoKind; amount: number; start: number; max: number; withGun: number }> = {
  pistol: { pickup: 'ammo', amount: 12, start: 60, max: 240, withGun: 0 },
  shotgun: { pickup: 'shells', amount: 6, start: 0, max: 48, withGun: 8 },
  rifle: { pickup: 'rifleAmmo', amount: 4, start: 0, max: 32, withGun: 6 },
};

/** Arma a la que va cada tipo de munición. */
export const AMMO_GUN: Record<AmmoKind, GunId> = { ammo: 'pistol', shells: 'shotgun', rifleAmmo: 'rifle' };

export function isAmmo(kind: PickupKind): kind is AmmoKind {
  return kind in AMMO_GUN;
}

/**
 * Planos: al empezar solo se construye la barricada; el resto se desbloquea al
 * encontrar su plano, que sale al romper objetos del mapa. minWave es la primera
 * oleada en la que puede salir (la que se lucha, o la siguiente durante la pausa).
 * Los planos son de todo el equipo.
 */
export const BLUEPRINTS: Partial<Record<BuildKind, { minWave: number }>> = {
  metalWall: { minWave: 1 },
  workbench: { minWave: 1 },
  spikes: { minWave: 1 },
  door: { minWave: 3 },
  fireTrap: { minWave: 4 },
  turret: { minWave: 6 },
};
export const STARTING_BUILDS: BuildKind[] = ['barricade'];
export const BLUEPRINT_DROP = {
  /** Probabilidad al romper un objeto... */
  chance: 0.06,
  /** ...que sube con cada objeto roto sin que salga plano. */
  pityStep: 0.035,
};

export interface Drop {
  kind: PickupKind;
  min: number;
  max: number;
  chance: number;
}

/**
 * Objetos del mapa. Los que tienen `search` se rebuscan manteniendo E durante
 * esos segundos y quedan vacíos; el resto se rompe a golpes.
 */
export const LOOT: Record<LootKind, { hp: number; search?: number; label: string; drops: Drop[] }> = {
  crate: {
    hp: 40,
    label: 'caja',
    drops: [
      { kind: 'wood', min: 2, max: 3, chance: 1 },
      { kind: 'ammo', min: 1, max: 1, chance: 0.65 },
    ],
  },
  furniture: {
    hp: 55,
    label: 'mueble',
    drops: [
      { kind: 'wood', min: 2, max: 4, chance: 1 },
      { kind: 'parts', min: 1, max: 1, chance: 0.15 },
    ],
  },
  scrap: {
    hp: 50,
    label: 'chatarra',
    drops: [
      { kind: 'metal', min: 2, max: 3, chance: 1 },
      { kind: 'parts', min: 1, max: 1, chance: 0.4 },
    ],
  },
  ammoBox: {
    hp: 30,
    label: 'caja de munición',
    drops: [
      { kind: 'ammo', min: 2, max: 3, chance: 1 },
      { kind: 'shells', min: 1, max: 1, chance: 0.5 },
      { kind: 'rifleAmmo', min: 1, max: 1, chance: 0.3 },
    ],
  },
  tree: {
    hp: 110,
    label: 'árbol',
    drops: [{ kind: 'wood', min: 4, max: 6, chance: 1 }],
  },
  bush: {
    hp: 20,
    label: 'arbusto',
    drops: [{ kind: 'wood', min: 1, max: 1, chance: 1 }],
  },
  fence: {
    hp: 30,
    label: 'valla',
    drops: [{ kind: 'wood', min: 1, max: 2, chance: 1 }],
  },
  car: {
    hp: 110,
    search: 2.5,
    label: 'coche',
    drops: [
      { kind: 'metal', min: 3, max: 4, chance: 1 },
      { kind: 'parts', min: 1, max: 2, chance: 0.7 },
      { kind: 'fuel', min: 1, max: 2, chance: 0.6 },
      { kind: 'ammo', min: 1, max: 1, chance: 0.4 },
    ],
  },
  bus: {
    hp: 200,
    search: 4,
    label: 'autobús',
    drops: [
      { kind: 'metal', min: 4, max: 6, chance: 1 },
      { kind: 'parts', min: 1, max: 3, chance: 0.9 },
      { kind: 'fuel', min: 2, max: 3, chance: 0.9 },
      { kind: 'ammo', min: 1, max: 2, chance: 0.5 },
    ],
  },
  moto: {
    hp: 60,
    search: 1.5,
    label: 'moto',
    drops: [
      { kind: 'metal', min: 1, max: 2, chance: 1 },
      { kind: 'fuel', min: 1, max: 1, chance: 0.85 },
      { kind: 'parts', min: 1, max: 1, chance: 0.4 },
    ],
  },
  pump: {
    hp: 150,
    search: 3,
    label: 'surtidor',
    drops: [{ kind: 'fuel', min: 2, max: 4, chance: 1 }],
  },
  chest: {
    hp: 80,
    search: 2,
    label: 'cofre',
    drops: [
      { kind: 'ammo', min: 2, max: 3, chance: 1 },
      { kind: 'shells', min: 1, max: 2, chance: 0.7 },
      { kind: 'rifleAmmo', min: 1, max: 2, chance: 0.5 },
      { kind: 'parts', min: 1, max: 1, chance: 0.3 },
    ],
  },
};

/**
 * Cada objeto saqueado vuelve a su sitio unas oleadas después (si la casilla
 * está libre). Además, en cada pausa aparecen cajas de munición nuevas.
 */
export const LOOT_RESPAWN = {
  waves: 3,
  /** Cajas de munición nuevas en cada pausa (además de las anteriores). */
  ammoBoxes: 3,
  /** Distancia mínima a la base para las cajas de munición nuevas. */
  minDistFromBase: 9,
};

/** Distancia (al borde de la casilla) desde la que se puede rebuscar. */
export const SEARCH_REACH = 0.6;

export const RESOURCE_LABEL: Record<PickupKind, string> = {
  wood: 'madera',
  metal: 'metal',
  parts: 'electrónica',
  fuel: 'gasolina',
  ammo: 'balas',
  shells: 'cartuchos',
  rifleAmmo: 'balas de rifle',
  blueprint: 'plano',
  weapon: 'arma',
};

/** Color de cada recogible en los textos flotantes y el marcador. */
export const PICKUP_COLOR: Record<PickupKind, string> = {
  wood: '#e0bd85',
  metal: '#c8d0da',
  parts: '#7fd99a',
  fuel: '#f06a5c',
  ammo: '#e6c84a',
  shells: '#e07a5a',
  rifleAmmo: '#d8c07a',
  blueprint: '#8fbaff',
  weapon: '#ffffff',
};

/** ¿Le llega el inventario para pagar ese coste? */
export function canAfford(inv: Record<Resource, number>, cost: Partial<Record<Resource, number>>): boolean {
  return (Object.entries(cost) as [Resource, number][]).every(([r, n]) => inv[r] >= n);
}

/** Texto del coste: «3 madera + 2 metal». */
export function costLabel(cost: Partial<Record<Resource, number>>): string {
  return (Object.entries(cost) as [Resource, number][]).map(([r, n]) => `${n} ${RESOURCE_LABEL[r]}`).join(' + ');
}
