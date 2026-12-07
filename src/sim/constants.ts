import type { BuildKind, LootKind, PickupKind, Resource } from './types';

/** Paso fijo de la simulación (60 Hz). */
export const TICK = 1 / 60;
/** Duración de la pausa entre oleadas, en segundos. */
export const PREP_TIME = 60;
export const FINAL_WAVE = 20;

export const PLAYER = {
  speed: 4,
  radius: 0.3,
  hp: 100,
  startAmmo: 60,
  maxAmmo: 240,
  fireCooldown: 0.16,
  bulletDamage: 22,
  bulletSpread: 0.05,
  range: 11,
  meleeDamage: 34,
  meleeRange: 1.25,
  meleeArc: Math.PI * 0.65,
  meleeCooldown: 0.42,
  meleeKnockback: 0.45,
  pickupRadius: 0.7,
  magnetRadius: 2.2,
  buildRange: 6,
  healOnPrep: 35,
};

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
};

export const BUILD_ORDER: BuildKind[] = ['barricade', 'metalWall', 'door', 'spikes', 'turret'];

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

/** Reparar cuesta 1 unidad del material y cura este porcentaje de la vida máxima. */
export const REPAIR_FRACTION = 0.35;

export const AMMO_PICKUP = 12;

/**
 * Planos: al empezar solo se construye la barricada; el resto se desbloquea al
 * encontrar su plano, que sale al romper objetos del mapa. minWave es la primera
 * oleada en la que puede salir (la que se lucha, o la siguiente durante la pausa).
 * Los planos son de todo el equipo.
 */
export const BLUEPRINTS: Partial<Record<BuildKind, { minWave: number }>> = {
  metalWall: { minWave: 1 },
  spikes: { minWave: 1 },
  door: { minWave: 3 },
  turret: { minWave: 6 },
};
export const STARTING_BUILDS: BuildKind[] = ['barricade'];
export const BLUEPRINT_DROP = {
  /** Probabilidad al romper un objeto... */
  chance: 0.06,
  /** ...que sube con cada objeto roto sin que salga plano. */
  pityStep: 0.035,
};

interface Drop {
  kind: PickupKind;
  min: number;
  max: number;
  chance: number;
}

export const LOOT: Record<LootKind, { hp: number; drops: Drop[] }> = {
  crate: {
    hp: 40,
    drops: [
      { kind: 'wood', min: 2, max: 3, chance: 1 },
      { kind: 'ammo', min: 1, max: 1, chance: 0.65 },
    ],
  },
  furniture: {
    hp: 55,
    drops: [
      { kind: 'wood', min: 2, max: 4, chance: 1 },
      { kind: 'parts', min: 1, max: 1, chance: 0.15 },
    ],
  },
  car: {
    hp: 110,
    drops: [
      { kind: 'metal', min: 3, max: 4, chance: 1 },
      { kind: 'parts', min: 1, max: 2, chance: 0.7 },
      { kind: 'ammo', min: 1, max: 2, chance: 0.6 },
    ],
  },
  scrap: {
    hp: 50,
    drops: [
      { kind: 'metal', min: 2, max: 3, chance: 1 },
      { kind: 'parts', min: 1, max: 1, chance: 0.4 },
    ],
  },
  ammoBox: {
    hp: 30,
    drops: [{ kind: 'ammo', min: 2, max: 3, chance: 1 }],
  },
};

/** En cada pausa reaparece parte del botín, lejos de la base. */
export const LOOT_RESPAWN = {
  base: 6,
  perWave: 1,
  max: 16,
  /** Cajas de munición nuevas en cada pausa (además de las anteriores). */
  ammoBoxes: 3,
  /** Distancia mínima a la base para que reaparezca algo. */
  minDistFromBase: 9,
};

export const RESOURCE_LABEL: Record<PickupKind, string> = {
  wood: 'madera',
  metal: 'metal',
  parts: 'electrónica',
  ammo: 'munición',
  blueprint: 'plano',
};

/** Texto del coste: «3 madera + 2 metal». */
export function costLabel(cost: Partial<Record<Resource, number>>): string {
  return (Object.entries(cost) as [Resource, number][]).map(([r, n]) => `${n} ${RESOURCE_LABEL[r]}`).join(' + ');
}
