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

/**
 * inset: hueco libre a cada lado dentro de la casilla. Las defensas son estrechas
 * para que el bate (alcance 1,25) llegue a los zombies del otro lado, pero sus
 * garras (alcance 0,7) no lleguen al jugador.
 */
export const BUILDABLES: Record<
  BuildKind,
  { label: string; resource: Resource; cost: number; hp: number; inset: number }
> = {
  barricade: { label: 'Barricada', resource: 'wood', cost: 4, hp: 140, inset: 0.2 },
  metalWall: { label: 'Muro de metal', resource: 'metal', cost: 4, hp: 320, inset: 0.15 },
};

/** Reparar cuesta 1 unidad del material y cura este porcentaje de la vida máxima. */
export const REPAIR_FRACTION = 0.35;

export const AMMO_PICKUP = 12;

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
    drops: [{ kind: 'wood', min: 2, max: 4, chance: 1 }],
  },
  car: {
    hp: 110,
    drops: [
      { kind: 'metal', min: 3, max: 4, chance: 1 },
      { kind: 'ammo', min: 1, max: 2, chance: 0.6 },
    ],
  },
  scrap: {
    hp: 50,
    drops: [{ kind: 'metal', min: 2, max: 3, chance: 1 }],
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
  ammo: 'munición',
};
