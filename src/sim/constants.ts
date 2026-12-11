import type { AmmoKind, BuildKind, GunId, LootKind, MeleeId, PickupKind, Resource, ZombieKind } from './types';
import type { ItemId } from './items';

/** Paso fijo de la simulación (60 Hz). */
export const TICK = 1 / 60;
/** Duración de la pausa entre oleadas, en segundos. */
export const PREP_TIME = 90;
export const FINAL_WAVE = 20;

export type Difficulty = 'easy' | 'normal' | 'hard';

/** Lo que cambia con la dificultad: vida de los zombies, tamaño de las oleadas y tiempo para prepararse. */
export const DIFFICULTY: Record<Difficulty, { label: string; zombieHp: number; waveSize: number; prepTime: number }> = {
  easy: { label: 'Fácil', zombieHp: 0.7, waveSize: 0.75, prepTime: 120 },
  normal: { label: 'Normal', zombieHp: 1, waveSize: 1, prepTime: PREP_TIME },
  hard: { label: 'Difícil', zombieHp: 1.4, waveSize: 1.3, prepTime: 60 },
};

/** Desafíos del asedio (ya quitado): solo quedan en partidas guardadas, para los logros. */
export type ChallengeId = 'melee' | 'noDevices' | 'night' | 'scarce';

/** Opciones elegidas en el menú antes de empezar. */
export interface GameOptions {
  /** Se puede conducir (se abre con un logro). */
  canDrive: boolean;
  difficulty: Difficulty;
}

export const DEFAULT_OPTIONS: GameOptions = { difficulty: 'normal', canDrive: false };

/** Coches y motos al conducirlos. Velocidades en casillas/s; la gasolina se gasta por distancia. */
export const VEHICLES = {
  car: { label: 'Coche', maxSpeed: 7.5, reverse: 2.5, accel: 6, turn: 3, radius: 0.55, hp: 260, tilesPerFuel: 14, runDamage: 13, selfDamage: 4 },
  moto: { label: 'Moto', maxSpeed: 10, reverse: 2, accel: 10, turn: 4.4, radius: 0.38, hp: 110, tilesPerFuel: 22, runDamage: 8, selfDamage: 7 },
};
/** Al reventar un vehículo. */
export const VEHICLE_BLAST = { radius: 2.2, zombieDamage: 70, driverDamage: 15 };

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
  /** Balas del cargador y segundos que tarda en recargar. */
  mag: number;
  reload: number;
  /** Recarga de una en una (reload = lo que tarda cada una); se puede disparar a medias. */
  oneByOne?: boolean;
}

export const GUNS: Record<GunId, GunDef> = {
  pistol: { label: 'Pistola', damage: 22, cooldown: 0.16, pellets: 1, spread: 0.05, range: 11, pierce: 1, mag: 12, reload: 1.2 },
  shotgun: { label: 'Escopeta', damage: 20, cooldown: 0.55, pellets: 7, spread: 0.22, range: 6, pierce: 1, mag: 6, reload: 0.4, oneByOne: true },
  rifle: { label: 'Rifle', damage: 75, cooldown: 0.85, pellets: 1, spread: 0.01, range: 17, pierce: 4, mag: 5, reload: 2 },
  /** Mucho daño y lento; gasta balas de pistola. */
  revolver: { label: 'Revólver', damage: 60, cooldown: 0.6, pellets: 1, spread: 0.03, range: 13, pierce: 2, mag: 6, reload: 1.8 },
  /** Ráfaga: muy rápido y poco preciso; gasta balas de pistola a puñados. */
  smg: { label: 'Subfusil', damage: 15, cooldown: 0.075, pellets: 1, spread: 0.13, range: 10, pierce: 1, mag: 30, reload: 1.6 },
  /** Silenciosa: casi no hace ruido; los virotes se pueden recoger. Un virote y a recargar. */
  crossbow: { label: 'Ballesta', damage: 90, cooldown: 0.2, pellets: 1, spread: 0.02, range: 14, pierce: 2, mag: 1, reload: 1 },
};

/** Mejoras de las armas de fuego en la armería: tres cosas, hasta 3 niveles cada una. */
export type GunUpId = 'mag' | 'reload' | 'damage';
export const GUN_UP_ORDER: GunUpId[] = ['mag', 'reload', 'damage'];
export const GUN_UP_MAX = 3;
export type GunUps = Partial<Record<GunId, Partial<Record<GunUpId, number>>>>;
export const GUN_UP: Record<GunUpId, { label: string; per: number; text: (n: number) => string }> = {
  mag: { label: 'Cargador', per: 0.25, text: (n) => `+${25 * n} % de balas en el cargador` },
  reload: { label: 'Recarga', per: 0.15, text: (n) => `Recarga un ${15 * n} % más rápido` },
  damage: { label: 'Daño', per: 0.1, text: (n) => `+${10 * n} % de daño` },
};
/** Lo que cuesta subir una mejora al nivel n (la armería tiene que estar al menos a ese nivel). */
export function gunUpCost(up: GunUpId, n: number): Partial<Record<Resource, number>> {
  if (up === 'mag') return { metal: 8 * n, parts: 2 * n };
  if (up === 'reload') return { metal: 6 * n, parts: 3 * n };
  return { metal: 10 * n, parts: 3 * n, chemicals: 2 * n };
}
export const gunUpLevel = (ups: GunUps | undefined, g: GunId, up: GunUpId): number => Math.max(0, Math.min(GUN_UP_MAX, ups?.[g]?.[up] ?? 0));
/** Cargador, recarga y daño de un arma con sus mejoras. */
export function gunStats(g: GunId, ups?: GunUps): { mag: number; reload: number; damage: number } {
  const d = GUNS[g];
  const lv = (u: GunUpId) => gunUpLevel(ups, g, u);
  return {
    mag: d.mag + Math.max(lv('mag'), Math.round(d.mag * GUN_UP.mag.per * lv('mag'))),
    reload: d.reload * (1 - GUN_UP.reload.per * lv('reload')),
    damage: d.damage * (1 + GUN_UP.damage.per * lv('damage')),
  };
}

/** Empujón con el arma de fuego (espacio): poco daño y aparta; la habilidad Empujón lo alarga. */
export const SHOVE = { damage: 4, range: 1.15, arc: Math.PI * 0.7, cooldown: 0.55, knockback: [0.9, 1.4, 1.9, 2.5], stun: [0.15, 0.25, 0.35, 0.6] };
/** Aturdir del martillo (s); al jefe, menos. Palanca: cuánto tarda en abrir cerraduras (x). */
export const HAMMER_STUN = { normal: 0.9, boss: 0.3 };
export const CROWBAR = { search: 0.5, kinds: ['chest', 'metalCrate', 'medCabinet', 'ammoBox', 'car', 'truck', 'van', 'patrol', 'ambulance', 'bus'] as LootKind[] };
/** Virotes que se pueden recoger después de disparar. */
export const BOLT_RECOVER = 0.75;
export const GUN_ORDER: GunId[] = ['pistol', 'revolver', 'smg', 'shotgun', 'crossbow', 'rifle'];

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
  /** Abre cofres, cajas metálicas y vitrinas más rápido (llevándola en la mano). */
  crowbar: { label: 'Palanca', damage: 28, cooldown: 0.38, range: 1.2, arc: Math.PI * 0.6, knockback: 0.4, objects: 1.6, durability: 140, repairCost: { metal: 1 } },
  /** Lento; deja aturdidos a los que golpea. */
  hammer: { label: 'Martillo', damage: 50, cooldown: 0.75, range: 1.15, arc: Math.PI * 0.5, knockback: 0.7, objects: 1.4, durability: 90, repairCost: { metal: 1, wood: 1 } },
  /** Rápida y fuerte, pero se gasta antes. */
  katana: { label: 'Katana', damage: 55, cooldown: 0.34, range: 1.35, arc: Math.PI * 0.8, knockback: 0.3, objects: 0.8, durability: 45, repairCost: { metal: 2, parts: 1 } },
};

/** Probabilidad de que un cofre tenga un arma que aún no tienes. */
export const CHEST_WEAPON_CHANCE = 0.55;

/**
 * Cerraduras: la puerta de la armería de la comisaría del pueblo se abre con su llave (que se
 * gasta); las rejas de las celdas, con la llave del calabozo que lleva el sheriff (no se gasta).
 */
export const LOCKS: Partial<Record<LootKind, { key: ItemId | null; closed: string }>> = {
  armoryDoor: { key: 'armoryKey', closed: 'Cerrada: hace falta la llave de la armería' },
  cellBars: { key: 'q_jailkey', closed: 'La celda está cerrada: la llave la lleva el sheriff' },
};
/**
 * Puertas de los edificios en las salidas. De madera: cerradas frenan a los zombies, que las
 * aporrean hasta romperlas; con llave se fuerzan manteniendo E (ruido; con palanca, hacha o
 * martillo, antes y con menos ruido). De cristal (tiendas): un golpe las revienta con estruendo.
 */
export const DOORS = {
  hp: 160,
  flowCost: 8,
  /** Cerradas con llave: casas, comisaría y tiendas (estas siempre). */
  lock: 0.5,
  lockSecure: 0.85,
  lockShop: 1,
  /** De las cerradas, cuántas tienen la llave cerca (en algo que se rebusca o en un zombie). */
  keyNear: 0.6,
  keyNearShop: 0.7,
  /** Forzar: segundos y ruido cada segundo, a mano o con herramienta. */
  force: { time: 4, toolTime: 2, noise: 7, toolNoise: 4, tools: ['crowbar', 'axe', 'hammer'] as MeleeId[] },
  /** Ruido al reventar el cristal (a golpes tuyos), al romper una de madera y cada golpe a una de madera. */
  glassNoise: 18,
  breakNoise: 9,
  hitNoise: 5,
  /** Hasta dónde llegas para abrirla o cerrarla (del centro de la casilla). */
  reach: 1.35,
};

/** La llave de la armería: sale muy de vez en cuando al rebuscar, en cualquier zona. */
export const ARMORY_KEY_CHANCE = 0.0015;

export const ZOMBIE = {
  hp: 50,
  hpPerWave: 0.08,
  speed: 1.3,
  speedPerWave: 0.03,
  maxExtraSpeed: 0.6,
  attackRange: 0.7,
  aggroRadius: 7,
  ammoDropChance: 0.3,
  ammoDropAmount: 8,
};

export interface ZombieKindDef {
  label: string;
  /** Multiplicadores sobre ZOMBIE (vida y velocidad). */
  hp: number;
  speed: number;
  radius: number;
  damage: number;
  wallDamage: number;
  attackCooldown: number;
  /** Cuánto le mueven los golpes (1 = normal). */
  knockback: number;
  /** Oleada desde la que aparece y su peso en el sorteo. */
  fromWave: number;
  weight: number;
}

export const ZOMBIE_KINDS: Record<ZombieKind, ZombieKindDef> = {
  walker: { label: 'Zombie', hp: 1, speed: 1, radius: 0.3, damage: 9, wallDamage: 12, attackCooldown: 0.9, knockback: 1, fromWave: 1, weight: 1 },
  runner: { label: 'Corredor', hp: 0.45, speed: 1.75, radius: 0.26, damage: 6, wallDamage: 6, attackCooldown: 0.6, knockback: 1.3, fromWave: 2, weight: 0.35 },
  exploder: { label: 'Explosivo', hp: 0.7, speed: 0.95, radius: 0.32, damage: 0, wallDamage: 0, attackCooldown: 1, knockback: 1, fromWave: 4, weight: 0.16 },
  spitter: { label: 'Escupidor', hp: 0.8, speed: 0.85, radius: 0.3, damage: 6, wallDamage: 6, attackCooldown: 1, knockback: 1, fromWave: 5, weight: 0.15 },
  brute: { label: 'Bruto', hp: 4.5, speed: 0.65, radius: 0.44, damage: 22, wallDamage: 45, attackCooldown: 1.3, knockback: 0.2, fromWave: 6, weight: 0.1 },
  // El jefe no sale en el sorteo: aparece una vez en la última oleada.
  screamer: { label: 'Chillón', hp: 0.6, speed: 0.9, radius: 0.28, damage: 5, wallDamage: 5, attackCooldown: 1, knockback: 1.2, fromWave: 3, weight: 0.1 },
  // El jefe del hospital: solo sale en su misión. Grande y lento, cada poco llama a corredores.
  doctor: { label: 'El doctor', hp: 5, speed: 0.7, radius: 0.46, damage: 28, wallDamage: 60, attackCooldown: 1.4, knockback: 0.1, fromWave: 99, weight: 0 },
  boss: { label: 'Bruto gigante', hp: 1, speed: 0.6, radius: 0.48, damage: 35, wallDamage: 120, attackCooldown: 1.5, knockback: 0, fromWave: 99, weight: 0 },
};

/** Explosivo: revienta al morir o al tocar una defensa o a un jugador. */
/** Bidón del polígono: explota al romperlo (a tiros o golpes) y revienta los de al lado. */
export const BARREL = { radius: 2.4, playerDamage: 40, objectDamage: 80, zombieDamage: 140 };

export const EXPLODER = { radius: 1.8, playerDamage: 30, objectDamage: 70, zombieDamage: 40, triggerRange: 0.15 };

/**
 * Chillón: cuando te ve se para, coge aire (windup) y aúlla: hace mucho ruido y
 * llama a unos corredores que vienen a la carrera hacia donde aulló. Si lo matas
 * antes, no aúlla. Después espera un rato antes de poder volver a hacerlo.
 */
export const SCREAMER = { windup: 1.6, calls: 4, noise: 16, cooldown: 25, firstDelay: 0.6 };

/** El doctor (jefe del hospital): grita más a menudo y llama a más corredores, pero tarda menos en coger aire. */
export const DOCTOR = { windup: 1.1, calls: 5, noise: 20, cooldown: 13, firstDelay: 2.5, sight: 14 };

/** Escupidor: se queda a distancia y lanza ácido por encima de los muros. */
export const SPITTER = { range: 7, keepAway: 4.5, cooldown: 2.8, flight: 0.9, radius: 0.8, damage: 12, objectDamage: 10 };

/** Jefes: oleada en la que salen (a mitad de oleada) y su vida. El de la 10 es un primer aviso, más flojo. */
/** Vida del jefe en una oleada: las de la tabla y, en el modo infinito, 1200 más cada 10 oleadas. */
export function bossHp(wave: number): number {
  return BOSS.waves[wave] ?? 1400 + (wave / 10 - 1) * 1200;
}

export const BOSS = {
  waves: { 10: 1400, 20: 2600 } as Record<number, number>,
  stompEvery: 8,
  stompRadius: 3,
  stompObjectDamage: 80,
  stompPlayerDamage: 15,
  calls: 3,
};

/** Salidas (modo extracción). */
export const RAID = {
  /** Segundos hasta que llega la horda. */
  duration: 420,
  /** Balas de pistola gratis en cada salida (con la pistola, el bate y la riñonera). */
  freeAmmo: 30,
  /** Anochece cuando quedan estos segundos. */
  duskAt: 60,
  /** Segundos dentro de un punto de salida para salir. */
  extractTime: 5,
  exitRadius: 1.7,
  /** Gasolina que pide el coche de la salida especial. */
  carFuel: 2,
  startWanderers: 16,
  /** Zombies nuevos cada minuto, y el máximo vivo a la vez antes de la horda. */
  perMinute: 3,
  maxZombies: 55,
  /** Vista de los zombies (casillas): de día, al anochecer y si vas en coche. */
  sightDay: 9,
  sightNight: 5.5,
  sightCar: 13,
  /** A esta distancia te notan aunque no te vean. */
  closeSense: 2,
  /** Sin verte este tiempo, dejan de perseguirte y van a buscarte donde te vieron. */
  loseAfter: 4,
  /** Tiempo que rebuscan por la zona de un ruido antes de volver a vagar. */
  searchFor: 9,
  /** Ruido acumulado que atrae a un zombie más desde fuera; se olvida poco a poco. */
  heatPerSpawn: 60,
  heatDecay: 3,
  hordeInterval: 0.5,
  hordeMax: 90,
};

/** Hasta dónde se oye cada ruido (casillas); los de otra planta, a menos de la mitad. */
export const NOISE = {
  pistol: 18,
  shotgun: 22,
  rifle: 24,
  revolver: 22,
  smg: 20,
  crossbow: 2,
  melee: 5,
  hit: 4,
  broken: 8,
  explosion: 26,
  car: 14,
  build: 8,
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
  // El revólver y el subfusil gastan las balas de la pistola (su munición es la de ella).
  revolver: { pickup: 'ammo', amount: 12, start: 0, max: 240, withGun: 12 },
  smg: { pickup: 'ammo', amount: 12, start: 0, max: 240, withGun: 30 },
  crossbow: { pickup: 'bolts', amount: 3, start: 0, max: 30, withGun: 6 },
};

/** Arma a la que va cada tipo de munición. */
export const AMMO_GUN: Record<AmmoKind, GunId> = { ammo: 'pistol', shells: 'shotgun', rifleAmmo: 'rifle', bolts: 'crossbow' };

/** Arma cuyo contador de munición usa g (las que comparten balas, el de la pistola). */
export const ammoGun = (g: GunId): GunId => AMMO_GUN[AMMO[g].pickup];

/** Armas con munición propia (una por tipo de munición). */
export const AMMO_GUNS: GunId[] = Object.values(AMMO_GUN);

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
/**
 * En las salidas, parte de los muebles y vehículos son solo de adorno (no se pueden rebuscar):
 * probabilidad de cada uno. Cofres, cajas y botiquines siempre se pueden.
 */
export const DECOR = {
  chance: 0.3,
  kinds: ['furniture', 'wardrobe', 'sofa', 'tv', 'shelf', 'machine', 'hospitalBed', 'bed', 'bookshelf', 'stove', 'car', 'bus', 'truck', 'van', 'patrol', 'ambulance', 'moto'] as LootKind[],
};

export const BLUEPRINT_DROP = {
  /** Probabilidad al rebuscar un objeto (romperlo nunca da planos)... */
  chance: 0.01,
  /** ...que sube un poco con cada rebusca sin que salga plano. */
  pityStep: 0.004,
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
export const LOOT: Record<LootKind, { hp: number; search?: number; noise?: number; label: string; drops: Drop[] }> = {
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
    noise: 3,
    label: 'coche',
    drops: [
      { kind: 'metal', min: 3, max: 4, chance: 1 },
      { kind: 'parts', min: 1, max: 2, chance: 0.7 },
      { kind: 'fuel', min: 1, max: 2, chance: 0.6 },
      { kind: 'ammo', min: 1, max: 1, chance: 0.4 },
    ],
  },
  burntCar: {
    hp: 110,
    search: 2,
    noise: 3,
    label: 'coche quemado',
    drops: [
      { kind: 'metal', min: 2, max: 4, chance: 1 },
      { kind: 'parts', min: 1, max: 1, chance: 0.4 },
    ],
  },
  bus: {
    hp: 200,
    search: 4,
    noise: 3,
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
    noise: 2,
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
    noise: 2,
    label: 'surtidor',
    drops: [{ kind: 'fuel', min: 2, max: 4, chance: 1 }],
  },
  chest: {
    hp: 80,
    search: 2,
    noise: 3,
    label: 'cofre',
    drops: [
      { kind: 'ammo', min: 2, max: 3, chance: 1 },
      { kind: 'shells', min: 1, max: 2, chance: 0.7 },
      { kind: 'rifleAmmo', min: 1, max: 2, chance: 0.5 },
      { kind: 'parts', min: 1, max: 1, chance: 0.3 },
    ],
  },
  // ---- Sitios nuevos donde rebuscar (fase B2). noise = casillas a las que se oye, cada segundo.
  wardrobe: {
    hp: 70,
    search: 2.5,
    noise: 3,
    label: 'armario',
    drops: [
      { kind: 'cloth', min: 1, max: 3, chance: 0.8 },
      { kind: 'wood', min: 1, max: 1, chance: 0.3 },
    ],
  },
  sofa: {
    hp: 60,
    search: 1.5,
    noise: 2,
    label: 'sofá',
    drops: [
      { kind: 'cloth', min: 1, max: 2, chance: 0.6 },
      { kind: 'ammo', min: 1, max: 1, chance: 0.15 },
    ],
  },
  tv: {
    hp: 40,
    search: 2,
    noise: 3,
    label: 'televisión',
    drops: [
      { kind: 'parts', min: 1, max: 2, chance: 1 },
      { kind: 'metal', min: 1, max: 1, chance: 0.4 },
    ],
  },
  shelf: {
    hp: 50,
    search: 1.5,
    noise: 2,
    label: 'estantería',
    drops: [{ kind: 'parts', min: 1, max: 1, chance: 0.15 }],
  },
  machine: {
    hp: 150,
    search: 3.5,
    noise: 7,
    label: 'máquina',
    drops: [
      { kind: 'metal', min: 2, max: 3, chance: 1 },
      { kind: 'parts', min: 1, max: 2, chance: 0.7 },
    ],
  },
  fruitTree: {
    hp: 90,
    search: 2,
    noise: 1,
    label: 'árbol frutal',
    drops: [{ kind: 'wood', min: 1, max: 1, chance: 0.3 }],
  },
  rubble: {
    hp: 200,
    search: 4,
    noise: 5,
    label: 'escombros',
    drops: [
      { kind: 'wood', min: 2, max: 4, chance: 1 },
      { kind: 'metal', min: 1, max: 2, chance: 0.6 },
    ],
  },
  truck: {
    hp: 300,
    search: 4,
    noise: 4,
    label: 'camión',
    drops: [
      { kind: 'metal', min: 3, max: 5, chance: 1 },
      { kind: 'fuel', min: 2, max: 3, chance: 0.8 },
      { kind: 'parts', min: 1, max: 2, chance: 0.6 },
    ],
  },
  patrol: {
    hp: 120,
    search: 2.5,
    noise: 3,
    label: 'coche patrulla',
    drops: [
      { kind: 'ammo', min: 2, max: 3, chance: 1 },
      { kind: 'shells', min: 1, max: 1, chance: 0.5 },
      { kind: 'fuel', min: 1, max: 1, chance: 0.5 },
    ],
  },
  van: {
    hp: 200,
    search: 3.5,
    noise: 3,
    label: 'furgón policial',
    drops: [
      { kind: 'ammo', min: 2, max: 4, chance: 1 },
      { kind: 'rifleAmmo', min: 1, max: 2, chance: 0.5 },
      { kind: 'shells', min: 1, max: 2, chance: 0.5 },
    ],
  },
  hospitalBed: {
    hp: 60,
    search: 2,
    noise: 2,
    label: 'camilla',
    drops: [{ kind: 'cloth', min: 1, max: 2, chance: 0.6 }],
  },
  medCabinet: {
    hp: 50,
    search: 2,
    noise: 3,
    label: 'vitrina de medicinas',
    drops: [{ kind: 'chemicals', min: 1, max: 2, chance: 0.6 }],
  },
  ambulance: {
    hp: 200,
    search: 3.5,
    noise: 3,
    label: 'ambulancia',
    drops: [
      { kind: 'chemicals', min: 1, max: 2, chance: 0.6 },
      { kind: 'fuel', min: 1, max: 1, chance: 0.4 },
    ],
  },
  bench: {
    hp: 500,
    label: 'mesa de trabajo',
    drops: [],
  },
  tent: {
    hp: 500,
    label: 'tienda de campaña',
    drops: [],
  },
  // ---- Casas por dentro. Se rebuscan la cama, la nevera, la cocina, la encimera, el lavabo y la
  // librería; el váter, la bañera, la mesa y la planta solo son de adorno (se pueden romper).
  bed: {
    hp: 70,
    search: 2,
    noise: 2,
    label: 'cama',
    drops: [{ kind: 'cloth', min: 1, max: 3, chance: 0.8 }],
  },
  fridge: {
    hp: 90,
    search: 1.5,
    noise: 2,
    label: 'nevera',
    drops: [{ kind: 'metal', min: 1, max: 2, chance: 0.6 }],
  },
  stove: {
    hp: 90,
    search: 2,
    noise: 3,
    label: 'cocina',
    drops: [
      { kind: 'metal', min: 1, max: 2, chance: 0.6 },
      { kind: 'fuel', min: 1, max: 1, chance: 0.15 },
    ],
  },
  counter: {
    hp: 70,
    search: 2,
    noise: 2,
    label: 'armario de cocina',
    drops: [
      { kind: 'wood', min: 1, max: 1, chance: 0.4 },
      { kind: 'chemicals', min: 1, max: 1, chance: 0.4 },
    ],
  },
  toilet: { hp: 40, label: 'váter', drops: [] },
  bathtub: { hp: 120, label: 'bañera', drops: [{ kind: 'metal', min: 1, max: 1, chance: 0.3 }] },
  washbasin: {
    hp: 40,
    search: 1.5,
    noise: 2,
    label: 'lavabo',
    drops: [{ kind: 'chemicals', min: 1, max: 1, chance: 0.4 }],
  },
  diningTable: { hp: 50, label: 'mesa', drops: [{ kind: 'wood', min: 1, max: 2, chance: 0.8 }] },
  plant: { hp: 12, label: 'planta', drops: [] },
  bookshelf: {
    hp: 60,
    search: 2.5,
    noise: 2,
    label: 'librería',
    drops: [{ kind: 'wood', min: 1, max: 2, chance: 0.7 }],
  },
  desk: {
    hp: 60,
    search: 2,
    noise: 2,
    label: 'escritorio',
    drops: [{ kind: 'wood', min: 1, max: 2, chance: 0.6 }],
  },
  register: {
    hp: 50,
    search: 1.5,
    noise: 3,
    label: 'caja registradora',
    drops: [{ kind: 'parts', min: 1, max: 1, chance: 0.5 }],
  },
  booth: { hp: 70, label: 'mesa con bancos', drops: [{ kind: 'wood', min: 1, max: 2, chance: 0.6 }] },
  pew: { hp: 60, label: 'banco', drops: [{ kind: 'wood', min: 1, max: 2, chance: 0.9 }] },
  altar: { hp: 140, label: 'altar', drops: [{ kind: 'wood', min: 1, max: 2, chance: 0.5 }] },
  dinerSign: { hp: 600, label: 'cartel', drops: [{ kind: 'metal', min: 2, max: 3, chance: 1 }] },
  locker: { hp: 999, label: 'taquilla', drops: [] },
  noticeBoard: { hp: 999, label: 'tablón', drops: [] },
  punchBag: { hp: 999, label: 'saco de boxeo', drops: [] },
  weightBench: { hp: 999, label: 'banco de pesas', drops: [] },
  // Cerraduras (LOCKS): se "rebuscan" para abrirlas, así no se rompen a golpes ni a tiros.
  cellBars: { hp: 999, search: 1, label: 'reja de la celda', drops: [] },
  armoryDoor: { hp: 999, search: 2, noise: 3, label: 'puerta de la armería', drops: [] },
  gunRack: {
    hp: 90,
    search: 2.5,
    noise: 3,
    label: 'armero',
    drops: [
      { kind: 'ammo', min: 2, max: 3, chance: 1 },
      { kind: 'shells', min: 1, max: 2, chance: 0.6 },
      { kind: 'rifleAmmo', min: 1, max: 2, chance: 0.5 },
    ],
  },
  // Tus vehículos: el maletero se abre al momento (la vida de verdad la pone la salida).
  ownCar: { hp: 300, search: 0.3, label: 'tu coche', drops: [] },
  ownVan: { hp: 450, search: 0.3, label: 'tu furgoneta', drops: [] },
  ownTruck: { hp: 650, search: 0.3, label: 'tu camión', drops: [] },
  barrel: {
    hp: 8,
    label: 'bidón',
    drops: [{ kind: 'fuel', min: 1, max: 1, chance: 0.3 }],
  },
  wreck: {
    hp: 300,
    search: 3,
    noise: 4,
    label: 'coches apilados',
    drops: [
      { kind: 'metal', min: 4, max: 6, chance: 1 },
      { kind: 'parts', min: 1, max: 2, chance: 0.6 },
      { kind: 'fuel', min: 1, max: 1, chance: 0.3 },
    ],
  },
  carStack: {
    hp: 2000,
    label: 'coches aplastados',
    drops: [{ kind: 'metal', min: 2, max: 3, chance: 1 }],
  },
  metalCrate: {
    hp: 200,
    search: 5,
    noise: 9,
    label: 'caja de metal',
    drops: [
      { kind: 'ammo', min: 1, max: 2, chance: 0.8 },
      { kind: 'shells', min: 1, max: 1, chance: 0.5 },
      { kind: 'rifleAmmo', min: 1, max: 1, chance: 0.35 },
      { kind: 'parts', min: 1, max: 1, chance: 0.4 },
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

/** Supervivientes a los que escoltas: vida, a qué distancia se pulsa E, cuánto se acercan, velocidad y a qué distancia de la salida se salvan contigo. */
/** Asaltos a la base: cada ASSAULT.every salidas; preparación, oleadas y robos. */
export const ASSAULT = {
  every: 5,
  /** Si hay menos defensas en la base, al empezar el asalto se completan gratis hasta tantas. */
  freeDefenses: 6,
  prep: 60,
  between: 12,
  /** Oleadas según los asaltos aguantados. */
  waves: [2, 3, 3, 4],
  base: 8,
  perAssault: 4,
  perWave: 3,
  spawnEvery: 0.8,
  /** Parte de los zombis que va a por el almacén. */
  thieves: 0.4,
  /** Se vuelven contra ti si te acercas a tanto. */
  thiefNotice: 2.5,
  /** Una cosa robada cada tantos segundos pegado a la puerta del almacén. */
  steal: 1.2,
  stealRange: 1.5,
  /** Si mueres, pierdes esta parte de cada montón del almacén. */
  lose: 0.25,
  guardHp: 60,
  guardRange: 9,
  guardCd: 0.9,
  guardDamage: 22,
};

export const ESCORT = { hp: 80, reach: 1.6, keep: 1.3, speed: 4.2, radius: 0.3, saveRange: 8, seen: 5 };

export const RESOURCE_LABEL: Record<PickupKind, string> = {
  wood: 'madera',
  metal: 'metal',
  parts: 'electrónica',
  fuel: 'gasolina',
  cloth: 'tela',
  chemicals: 'químicos',
  ammo: 'balas',
  shells: 'cartuchos',
  rifleAmmo: 'balas de rifle',
  bolts: 'virotes',
  blueprint: 'plano',
  weapon: 'arma',
  item: 'objeto',
};

/**
 * Lo que además puede salir en una salida al pueblo: comida, vendas, trastos para
 * desmontar, ropa y mochilas. Se suma a los drops normales de cada objeto.
 */
export const RAID_DROPS: Partial<Record<LootKind, { item: ItemId; min: number; max: number; chance: number }[]>> = {
  gunRack: [
    { item: 'vest', min: 1, max: 1, chance: 0.35 },
    { item: 'helmet', min: 1, max: 1, chance: 0.35 },
    { item: 'grenade', min: 1, max: 2, chance: 0.4 },
  ],
  crate: [
    { item: 'food', min: 1, max: 1, chance: 0.25 },
    { item: 'bandage', min: 1, max: 1, chance: 0.15 },
    { item: 'oldClothes', min: 1, max: 1, chance: 0.15 },
  ],
  furniture: [
    { item: 'oldClothes', min: 1, max: 2, chance: 0.3 },
    { item: 'sheets', min: 1, max: 1, chance: 0.25 },
    { item: 'cleaner', min: 1, max: 1, chance: 0.15 },
    { item: 'toaster', min: 1, max: 1, chance: 0.1 },
    { item: 'radio', min: 1, max: 1, chance: 0.08 },
    { item: 'food', min: 1, max: 1, chance: 0.12 },
  ],
  scrap: [
    { item: 'pipe', min: 1, max: 1, chance: 0.35 },
    { item: 'tools', min: 1, max: 1, chance: 0.15 },
    { item: 'battery', min: 1, max: 1, chance: 0.1 },
  ],
  ammoBox: [
    { item: 'grenade', min: 1, max: 1, chance: 0.15 },
    { item: 'bolts', min: 2, max: 4, chance: 0.15 },
  ],
  tree: [{ item: 'fruit', min: 1, max: 3, chance: 0.35 }],
  bush: [{ item: 'fruit', min: 1, max: 1, chance: 0.15 }],
  car: [
    { item: 'food', min: 1, max: 1, chance: 0.2 },
    { item: 'bandage', min: 1, max: 1, chance: 0.2 },
    { item: 'battery', min: 1, max: 1, chance: 0.25 },
    { item: 'tools', min: 1, max: 1, chance: 0.15 },
    { item: 'jacket', min: 1, max: 1, chance: 0.06 },
    { item: 'sport1', min: 1, max: 1, chance: 0.06 },
  ],
  bus: [
    { item: 'food', min: 1, max: 2, chance: 0.35 },
    { item: 'bandage', min: 1, max: 2, chance: 0.3 },
    { item: 'oldClothes', min: 1, max: 2, chance: 0.4 },
    { item: 'adrenaline', min: 1, max: 1, chance: 0.1 },
    { item: 'jacket', min: 1, max: 1, chance: 0.1 },
    { item: 'sport1', min: 1, max: 1, chance: 0.1 },
    { item: 'tactical1', min: 1, max: 1, chance: 0.05 },
  ],
  moto: [
    { item: 'helmet', min: 1, max: 1, chance: 0.15 },
    { item: 'battery', min: 1, max: 1, chance: 0.2 },
  ],
  pump: [
    { item: 'cleaner', min: 1, max: 1, chance: 0.3 },
    { item: 'food', min: 1, max: 1, chance: 0.2 },
  ],
  wardrobe: [
    { item: 'plan_crossbow', min: 1, max: 1, chance: 0.03 },
    { item: 'oldClothes', min: 1, max: 2, chance: 0.5 },
    { item: 'sheets', min: 1, max: 1, chance: 0.3 },
    { item: 'jacket', min: 1, max: 1, chance: 0.08 },
    { item: 'sport1', min: 1, max: 1, chance: 0.05 },
    { item: 'helmet', min: 1, max: 1, chance: 0.03 },
  ],
  bed: [
    { item: 'sheets', min: 1, max: 1, chance: 0.5 },
    { item: 'oldClothes', min: 1, max: 1, chance: 0.3 },
    { item: 'bandage', min: 1, max: 1, chance: 0.08 },
    { item: 'ammo', min: 3, max: 8, chance: 0.06 },
  ],
  fridge: [
    { item: 'food', min: 1, max: 2, chance: 0.55 },
    { item: 'egg', min: 1, max: 2, chance: 0.2 },
    { item: 'fruit', min: 1, max: 2, chance: 0.25 },
  ],
  stove: [
    { item: 'stew', min: 1, max: 1, chance: 0.08 },
    { item: 'toaster', min: 1, max: 1, chance: 0.15 },
  ],
  counter: [
    { item: 'food', min: 1, max: 2, chance: 0.4 },
    { item: 'cleaner', min: 1, max: 1, chance: 0.35 },
    { item: 'pipe', min: 1, max: 1, chance: 0.08 },
  ],
  washbasin: [
    { item: 'bandage', min: 1, max: 2, chance: 0.4 },
    { item: 'cleaner', min: 1, max: 1, chance: 0.3 },
    { item: 'adrenaline', min: 1, max: 1, chance: 0.04 },
  ],
  desk: [
    { item: 'battery', min: 1, max: 1, chance: 0.12 },
    { item: 'radio', min: 1, max: 1, chance: 0.06 },
    { item: 'bandage', min: 1, max: 1, chance: 0.15 },
  ],
  register: [
    { item: 'battery', min: 1, max: 1, chance: 0.15 },
    { item: 'food', min: 1, max: 1, chance: 0.2 },
  ],
  bookshelf: [
    { item: 'radio', min: 1, max: 1, chance: 0.08 },
    { item: 'battery', min: 1, max: 1, chance: 0.04 },
    { item: 'oldClothes', min: 1, max: 1, chance: 0.15 },
  ],
  sofa: [
    { item: 'food', min: 1, max: 1, chance: 0.1 },
    { item: 'bandage', min: 1, max: 1, chance: 0.1 },
  ],
  tv: [{ item: 'radio', min: 1, max: 1, chance: 0.1 }],
  shelf: [
    { item: 'food', min: 1, max: 2, chance: 0.5 },
    { item: 'fruit', min: 1, max: 2, chance: 0.2 },
    { item: 'bandage', min: 1, max: 1, chance: 0.25 },
    { item: 'cleaner', min: 1, max: 1, chance: 0.25 },
    { item: 'adrenaline', min: 1, max: 1, chance: 0.05 },
  ],
  machine: [
    { item: 'food', min: 1, max: 2, chance: 0.35 },
    { item: 'battery', min: 1, max: 1, chance: 0.15 },
    { item: 'tools', min: 1, max: 1, chance: 0.1 },
  ],
  fruitTree: [{ item: 'fruit', min: 2, max: 4, chance: 1 }],
  rubble: [
    { item: 'pipe', min: 1, max: 1, chance: 0.3 },
    { item: 'tools', min: 1, max: 1, chance: 0.15 },
    { item: 'oldClothes', min: 1, max: 1, chance: 0.3 },
    { item: 'radio', min: 1, max: 1, chance: 0.1 },
    { item: 'toaster', min: 1, max: 1, chance: 0.1 },
    { item: 'cleaner', min: 1, max: 1, chance: 0.15 },
    { item: 'food', min: 1, max: 1, chance: 0.1 },
  ],
  truck: [
    { item: 'plan_crowbar', min: 1, max: 1, chance: 0.012 },
    { item: 'plan_hammer', min: 1, max: 1, chance: 0.008 },
    { item: 'food', min: 1, max: 2, chance: 0.3 },
    { item: 'cloth', min: 2, max: 4, chance: 0.3 },
    { item: 'tools', min: 1, max: 1, chance: 0.08 },
  ],
  patrol: [
    { item: 'plan_revolver', min: 1, max: 1, chance: 0.06 },
    { item: 'bandage', min: 1, max: 1, chance: 0.25 },
    { item: 'helmet', min: 1, max: 1, chance: 0.06 },
    { item: 'grenade', min: 1, max: 1, chance: 0.08 },
  ],
  hospitalBed: [
    { item: 'sheets', min: 1, max: 1, chance: 0.35 },
    { item: 'bandage', min: 1, max: 1, chance: 0.25 },
    { item: 'oldClothes', min: 1, max: 1, chance: 0.2 },
  ],
  medCabinet: [
    { item: 'bandage', min: 1, max: 2, chance: 0.6 },
    { item: 'adrenaline', min: 1, max: 1, chance: 0.15 },
    { item: 'cleaner', min: 1, max: 1, chance: 0.2 },
  ],
  ambulance: [
    { item: 'bandage', min: 1, max: 2, chance: 0.5 },
    { item: 'adrenaline', min: 1, max: 1, chance: 0.2 },
    { item: 'battery', min: 1, max: 1, chance: 0.15 },
  ],
  van: [
    { item: 'vest', min: 1, max: 1, chance: 0.08 },
    { item: 'helmet', min: 1, max: 1, chance: 0.1 },
    { item: 'grenade', min: 1, max: 1, chance: 0.15 },
    { item: 'gun_shotgun', min: 1, max: 1, chance: 0.06 },
    { item: 'plan_revolver', min: 1, max: 1, chance: 0.05 },
    { item: 'plan_smg', min: 1, max: 1, chance: 0.03 },
    { item: 'gun_revolver', min: 1, max: 1, chance: 0.03 },
  ],
  wreck: [
    // En el polígono hay cientos de chatarras: muy de vez en cuando.
    { item: 'plan_crowbar', min: 1, max: 1, chance: 0.002 },
    { item: 'melee_crowbar', min: 1, max: 1, chance: 0.002 },
    { item: 'pipe', min: 1, max: 1, chance: 0.3 },
    { item: 'battery', min: 1, max: 1, chance: 0.2 },
    { item: 'tools', min: 1, max: 1, chance: 0.08 },
  ],
  metalCrate: [
    { item: 'grenade', min: 1, max: 1, chance: 0.3 },
    { item: 'adrenaline', min: 1, max: 1, chance: 0.2 },
    { item: 'bandage', min: 1, max: 2, chance: 0.2 },
    { item: 'tools', min: 1, max: 1, chance: 0.2 },
    { item: 'vest', min: 1, max: 1, chance: 0.08 },
    { item: 'military1', min: 1, max: 1, chance: 0.1 },
    { item: 'military2', min: 1, max: 1, chance: 0.04 },
    { item: 'tactical2', min: 1, max: 1, chance: 0.04 },
    // Las de nivel 3 y los planos de armas de fuego, solo aquí y muy de vez en cuando.
    { item: 'military3', min: 1, max: 1, chance: 0.015 },
    { item: 'tactical3', min: 1, max: 1, chance: 0.01 },
    { item: 'hiker3', min: 1, max: 1, chance: 0.01 },
    { item: 'sport3', min: 1, max: 1, chance: 0.01 },
    { item: 'plan_shotgun', min: 1, max: 1, chance: 0.05 },
    { item: 'plan_rifle', min: 1, max: 1, chance: 0.03 },
    { item: 'plan_smg', min: 1, max: 1, chance: 0.03 },
    { item: 'plan_katana', min: 1, max: 1, chance: 0.02 },
  ],
  chest: [
    { item: 'grenade', min: 1, max: 2, chance: 0.4 },
    { item: 'adrenaline', min: 1, max: 1, chance: 0.25 },
    { item: 'bandage', min: 1, max: 2, chance: 0.4 },
    { item: 'vest', min: 1, max: 1, chance: 0.1 },
    { item: 'helmet', min: 1, max: 1, chance: 0.12 },
    { item: 'tactical1', min: 1, max: 1, chance: 0.1 },
    { item: 'sport2', min: 1, max: 1, chance: 0.05 },
    { item: 'military1', min: 1, max: 1, chance: 0.06 },
    { item: 'hiker1', min: 1, max: 1, chance: 0.08 },
    { item: 'plan_machete', min: 1, max: 1, chance: 0.06 },
    { item: 'plan_axe', min: 1, max: 1, chance: 0.05 },
    { item: 'plan_crossbow', min: 1, max: 1, chance: 0.04 },
    { item: 'plan_katana', min: 1, max: 1, chance: 0.03 },
    { item: 'plan_hammer', min: 1, max: 1, chance: 0.04 },
    { item: 'bolts', min: 2, max: 5, chance: 0.2 },
  ],
};

/** Color de cada recogible en los textos flotantes y el marcador. */
export const PICKUP_COLOR: Record<PickupKind, string> = {
  wood: '#e0bd85',
  metal: '#c8d0da',
  parts: '#7fd99a',
  fuel: '#f06a5c',
  cloth: '#d9a0c8',
  chemicals: '#9fe0e0',
  ammo: '#e6c84a',
  shells: '#e07a5a',
  rifleAmmo: '#d8c07a',
  bolts: '#c8a070',
  blueprint: '#8fbaff',
  weapon: '#ffffff',
  item: '#d8e0ea',
};

/** ¿Le llega el inventario para pagar ese coste? */
export function canAfford(inv: Record<Resource, number>, cost: Partial<Record<Resource, number>>): boolean {
  return (Object.entries(cost) as [Resource, number][]).every(([r, n]) => inv[r] >= n);
}

/** Texto del coste: «3 madera + 2 metal». */
export function costLabel(cost: Partial<Record<Resource, number>>): string {
  return (Object.entries(cost) as [Resource, number][]).map(([r, n]) => `${n} ${RESOURCE_LABEL[r]}`).join(' + ');
}

/** Distancia a la que se ve y se coge lo que hay en el suelo desde la mochila abierta. */
export const GROUND_REACH = 2.2;

/**
 * Muebles que van contra la pared: se dibujan pegados al tabique (medio metidos en su casilla)
 * y solo ocupan esa franja de su casilla. [desde, hasta] a lo largo del muro y fondo desde el
 * muro, en casillas (lo que sale del dibujo).
 */
export const WALL_FURNITURE_BOX: Partial<Record<LootKind, [number, number, number]>> = {
  fridge: [0.2, 0.8, 0.2],
  stove: [0.2, 0.82, 0.17],
  sofa: [0.14, 0.86, 0.15],
  tv: [0.22, 0.8, 0.15],
  bed: [0.18, 0.82, 0.5],
  wardrobe: [0.18, 0.84, 0.15],
  counter: [0.14, 0.88, 0.21],
  toilet: [0.28, 0.7, 0.15],
  bathtub: [0.08, 0.94, 0.17],
  washbasin: [0.28, 0.76, 0.15],
  bookshelf: [0.2, 0.86, 0.15],
  medCabinet: [0.2, 0.85, 0.15],
  desk: [0.1, 0.9, 0.16],
  register: [0.14, 0.88, 0.21],
  gunRack: [0.1, 0.9, 0.15],
};
