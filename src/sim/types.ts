import type { CharacterId, Look, Mods } from './characters';
import type { Bag, BagRow, ItemId, ItemStack } from './items';

/** Quién mata a un zombie: un jugador, una torreta o trampa, u otra cosa (explosiones). */
export type KillSource = 'player' | 'device' | 'other';

// Tipos compartidos de la simulación. No dependen de Phaser ni del navegador:
// la misma lógica podrá ejecutarse en el servidor (Colyseus) más adelante.

export interface Vec {
  x: number;
  y: number;
}

export const Tile = {
  Grass: 0,
  Road: 1,
  Sidewalk: 2,
  Floor: 3,
  Wall: 4,
  Asphalt: 5,
  /** Fuera de un edificio en las plantas altas (o hueco de escalera): no se pisa. */
  Void: 6,
  /** Tramo de escalera; sube hacia el norte (y menor). */
  Stairs: 7,
  /** Rellano al final de la escalera: al pisarlo subes a la planta de arriba. */
  StairUp: 8,
  /** Primer escalón visto desde arriba: al pisarlo bajas a la planta de abajo. */
  StairDown: 9,
  /** Camino de tierra (granja). */
  Dirt: 10,
  /** Tierra arada con surcos (campos de cultivo). */
  Field: 11,
} as const;
export type TileId = (typeof Tile)[keyof typeof Tile];

/** parts = piezas electrónicas (para torretas); fuel = gasolina (trampas de fuego); cloth = tela; chemicals = químicos. */
export type Resource = 'wood' | 'metal' | 'parts' | 'fuel' | 'cloth' | 'chemicals';
export const RESOURCES: Resource[] = ['wood', 'metal', 'parts', 'fuel', 'cloth', 'chemicals'];
/** Munición: ammo = balas de pistola, shells = cartuchos, rifleAmmo = balas de rifle. */
export type AmmoKind = 'ammo' | 'shells' | 'rifleAmmo' | 'bolts';
export type PickupKind = Resource | AmmoKind | 'blueprint' | 'weapon' | 'item';
export type GunId = 'pistol' | 'shotgun' | 'rifle' | 'revolver' | 'smg' | 'crossbow';
export type MeleeId = 'bat' | 'axe' | 'machete' | 'crowbar' | 'hammer' | 'katana';
export type WeaponId = GunId | MeleeId;
export type LootKind =
  | 'crate'
  | 'furniture'
  | 'scrap'
  | 'ammoBox'
  | 'tree'
  | 'bush'
  | 'fence'
  // Se rebuscan manteniendo E (no se rompen):
  | 'car'
  /** Coche quemado (de un choque): queda chatarra que rebuscar. */
  | 'burntCar'
  | 'bus'
  | 'moto'
  | 'chest'
  | 'pump'
  | 'wardrobe'
  | 'sofa'
  | 'tv'
  | 'shelf'
  | 'machine'
  | 'fruitTree'
  | 'rubble'
  | 'metalCrate'
  /** Polígono: bidón que explota al romperse, y coches aplastados apilados (desguace). */
  | 'barrel'
  | 'wreck'
  /** Desguace: coches aplastados que solo hacen de pared (no se rebuscan; casi no se rompen). */
  | 'carStack'
  /** Camión (polígono), coche patrulla y furgón policial (comisaría). */
  | 'truck'
  | 'patrol'
  | 'van'
  /** Hospital: camilla, vitrina de medicinas y ambulancia. */
  | 'hospitalBed'
  | 'medCabinet'
  | 'ambulance'
  /** Mesa de trabajo del taller de la base (se usa con E para desmontar). */
  | 'bench'
  /** Tienda de campaña (barracones sin construir). */
  | 'tent'
  /** Casas por dentro: dormitorio, cocina, baño y salón. */
  | 'bed'
  | 'fridge'
  | 'stove'
  | 'counter'
  | 'toilet'
  | 'bathtub'
  | 'washbasin'
  | 'diningTable'
  | 'plant'
  | 'bookshelf'
  /** Edificios: escritorio, caja registradora, mesa con bancos (cafetería), banco y altar (iglesia) y el cartel de la cafetería. */
  | 'desk'
  | 'register'
  | 'booth'
  | 'pew'
  | 'altar'
  | 'dinerSign'
  /** Comisaría del pueblo: reja de una celda (cerrada), puerta de la armería (con llave) y armero. */
  | 'cellBars'
  /** En la base: la taquilla del personaje y el tablón de los logros. */
  | 'locker'
  | 'noticeBoard'
  | 'punchBag'
  | 'weightBench'
  | 'armoryDoor'
  | 'gunRack'
  /** Tus vehículos (del garaje): aparcados en la entrada de una salida, con maletero. */
  | 'ownCar'
  | 'ownVan'
  | 'ownTruck';
export type BuildKind = 'barricade' | 'metalWall' | 'door' | 'spikes' | 'turret' | 'fireTrap' | 'workbench';
export type ObjectKind = LootKind | BuildKind;

/** Una defensa construida en la base que se guarda entre asaltos (con su desgaste). */
/** Consumibles que se pueden usar sueltos (sin mochila), en el asalto a la base. */
export type Supply = 'bandage' | 'food' | 'fruit' | 'adrenaline';
export const SUPPLY_ORDER: Supply[] = ['bandage', 'food', 'fruit', 'adrenaline'];

export interface SavedDefense {
  x: number;
  y: number;
  kind: BuildKind;
  hp: number;
  ammo?: number;
  boost?: number;
}

/** Objeto que ocupa una casilla: algo saqueable o una defensa construida. */
export interface CellObject {
  kind: ObjectKind;
  hp: number;
  maxHp: number;
  built: boolean;
  /** Torretas: munición cargada, ángulo del cañón y enfriamiento. Trampas de fuego: cargas de gasolina. */
  ammo?: number;
  /** Trampa de fuego: segundos que le quedan ardiendo. */
  burn?: number;
  /** Guarda la llave de esta puerta (en una salida): sale al rebuscarlo. */
  doorKey?: number;
  /** Vehículo o cofre ya rebuscado (vacío hasta que se reponga). */
  searched?: boolean;
  aim?: number;
  cd?: number;
  /** En una salida: lo que queda dentro después de rebuscarlo (se elige qué coger). */
  contents?: ItemStack[];
  /** Torretas y trampas cargadas por la mecánica: cuánto más caben (1,5 = +50 %). */
  boost?: number;
  /** En una salida: solo de adorno, no se puede rebuscar (al azar, para que no todo tenga algo). */
  decor?: boolean;
}

/**
 * Puerta de un edificio en una salida (una hoja por casilla; las dobles van juntas).
 * Cerrada choca y los zombies la aporrean hasta romperla. Con llave: se abre con su llave,
 * se fuerza (ruido) o, si es de cristal, se revienta de un golpe (mucho ruido).
 */
export interface DoorState {
  id: number;
  cells: number[];
  /** Hacia dónde va la hoja: 'x' si el muro va de oeste a este. */
  axis: 'x' | 'y';
  glass: boolean;
  open: boolean;
  locked: boolean;
  /** Rota (a golpes o el cristal reventado): abierta para siempre. */
  broken: boolean;
  /** Cerradura forzada: ya no se puede cerrar con llave. */
  forced?: boolean;
  hp: number;
  maxHp: number;
  /** Dónde está su llave (para la pista): 'cerca' si se puede encontrar. */
  keyNear?: boolean;
}

/** Bits de conexión con las casillas vecinas (para muros que se unen). */
export const Conn = { N: 1, E: 2, S: 4, W: 8 } as const;

/** Un arma cuerpo a cuerpo concreta, con su desgaste (usos que le quedan). */
export interface MeleeItem {
  weapon: MeleeId;
  dur: number;
}

export interface PlayerState {
  id: string;
  /** Personaje, su aspecto y lo que le cambian su ventaja y las mejoras. */
  character: CharacterId;
  look: Look;
  mods: Mods;
  x: number;
  y: number;
  /** Planta en la que está (0 = calle). */
  level: number;
  hp: number;
  maxHp: number;
  aimX: number;
  aimY: number;
  /** Munición de cada arma de fuego. */
  ammo: Record<GunId, number>;
  inventory: Record<Resource, number>;
  /** Armas de fuego que tiene y la que lleva en la mano. */
  guns: GunId[];
  gun: GunId;
  /** Armas cuerpo a cuerpo que lleva (el bate siempre) y la que tiene en la mano. */
  melees: MeleeItem[];
  meleeSlot: number;
  /** Lo que lleva en la mano: el arma de fuego o la de cuerpo a cuerpo (clic izquierdo usa esta). */
  hand: 'gun' | 'melee';
  /** Balas en el cargador de cada arma (sin poner: lleno). Nunca más que la munición que lleva. */
  mag: Partial<Record<GunId, number>>;
  /** Recargando: arma, tiempo que queda y total. */
  reloading: { gun: GunId; t: number; total: number } | null;
  /** Mejoras de armas de la armería. */
  gunUps: import('./constants').GunUps;
  /** Espera del empujón. */
  shoveCd: number;
  fireCd: number;
  meleeCd: number;
  alive: boolean;
  moving: boolean;
  hurtTimer: number;
  /** Rebuscando en un vehículo o cofre: casilla, tiempo hecho y tiempo total. */
  search: { cell: number; t: number; total: number; door?: boolean } | null;
  /** Vehículo que conduce, o null si va a pie. */
  vehicle: number | null;
  /** Salida: segundos que lleva dentro de un punto de salida, y si ya ha salido. */
  extract: number;
  extracted: boolean;
  /** Mochila (solo en las salidas; null en el asedio). */
  bag: Bag | null;
  /** Ropa puesta: cabeza y cuerpo (con su desgaste en dur). */
  armor: { head: ItemStack | null; body: ItemStack | null };
  /** Curación poco a poco: vida por segundo y segundos que le quedan. */
  regen: { rate: number; t: number };
  /** Segundos de adrenalina que quedan (más rápido). */
  boostT: number;
  /** Usando un objeto (vendándose, comiendo...): de qué casilla y cuánto lleva. */
  using: { row: BagRow; i: number; id: ItemId; t: number; total: number; supply?: boolean } | null;
  /** Granadas sueltas (en la base, sacadas del almacén para un asalto). */
  grenades?: number;
  /** Comida, vendas y adrenalina sueltas (en la base, del almacén para un asalto). */
  supplies?: Partial<Record<Supply, number>>;
  /** Tras rebuscar hay que soltar E antes de empezar otra vez. */
  searchLatch: boolean;
  /** Para no repetir el aviso de mochila llena. */
  fullCd: number;
  /** Experiencia ganada en esta salida. */
  xp: number;
}

export type VehicleKind = 'car' | 'moto';

/** Coche o moto que alguien ha usado: deja de ser un objeto del mapa y se mueve. */
export interface VehicleState {
  id: number;
  kind: VehicleKind;
  x: number;
  y: number;
  /** Siempre en la calle. */
  level: number;
  /** Hacia dónde apunta el morro (radianes, en el mundo). */
  angle: number;
  /** Velocidad a lo largo del morro (negativa = marcha atrás). */
  speed: number;
  hp: number;
  maxHp: number;
  driver: string | null;
  /** Casilla donde estaba aparcado (para dibujarlo con su color). */
  cx: number;
  cy: number;
  /** Distancia recorrida desde el último litro de gasolina. */
  fuelDist: number;
  hurtTimer: number;
  /** Tiempo hasta el siguiente ruido del motor (en una salida). */
  noiseT?: number;
}

/** walker = el normal; boss = el bruto gigante de la última oleada. */
export type ZombieKind = 'walker' | 'runner' | 'exploder' | 'spitter' | 'brute' | 'boss' | 'screamer' | 'doctor';

/** Superviviente en una salida: espera encerrado; con E te sigue y, si llega contigo a una salida, se salva. */
export interface EscortState {
  id: number;
  survivor: string;
  x: number;
  y: number;
  level: number;
  hp: number;
  maxHp: number;
  /** guard: defiende la base en un asalto; down: herido, fuera hasta el siguiente. */
  state: 'waiting' | 'following' | 'saved' | 'dead' | 'guard' | 'down';
  /** A quién sigue. */
  leader: string | null;
  /** Por dónde ha pasado el que sigue (lo recorre igual, escaleras incluidas). */
  trail: { x: number; y: number; l: number }[];
  moving: boolean;
  hurtTimer: number;
  /** En el coche con el que sigue. */
  riding: boolean;
  /** En un asalto: espera entre disparos y hacia dónde mira (x). */
  cd?: number;
  face?: number;
}

/** Asalto a la base: preparación, oleadas por la puerta y la valla, y lo robado del almacén. */
export interface AssaultState {
  stage: 'prep' | 'fight' | 'won' | 'lost';
  timer: number;
  /** Tiempo de la preparación (o del respiro) en curso, para la barra. */
  span: number;
  wave: number;
  waves: number;
  toSpawn: number;
  spawnT: number;
  /** Cosas robadas del almacén. */
  stolen: number;
  /** Puerta del almacén (adonde van los ladrones). */
  store: { x: number; y: number };
  gates: { x: number; y: number }[];
  /** Asaltos aguantados antes de este (sube la dificultad). */
  n: number;
}

export interface ZombieState {
  id: number;
  kind: ZombieKind;
  /** Radio de choque (depende del tipo). */
  r: number;
  level: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  attackCd: number;
  /** true si pertenece a la oleada; false si es un errante de la pausa. */
  fromWave: boolean;
  aggro: boolean;
  hurtTimer: number;
  attacking: boolean;
  /** Tiempo hasta el siguiente pinchazo si está sobre unos pinchos. */
  trapCd: number;
  /** Escupidor: tiempo hasta el siguiente escupitajo. Jefe: hasta el siguiente pisotón. */
  specialCd: number;
  /** En una salida: va a mirar un sitio (un ruido o donde te vio por última vez). */
  hunt: boolean;
  tx: number;
  ty: number;
  tl: number;
  /** Tiempo buscando por la zona, y tiempo sin verte mientras te persigue. */
  searchT: number;
  lostT: number;
  /** Zombi duro con nombre (misiones y eventos). */
  elite?: string;
  /** Aturdido (martillo): segundos que le quedan sin moverse ni atacar. */
  stun?: number;
  /** En un asalto: va a por el almacén (roba) en vez de a por ti. */
  thief?: boolean;
  stealT?: number;
  /** Con chaleco antibalas (brutos de la comisaría): más vida. */
  armored?: boolean;
  /** Chillón: segundos que le quedan cogiendo aire antes de aullar (0 = no está aullando). */
  scream?: number;
  /** Encerrado en una celda de los calabozos: no sale hasta que se abra la reja. */
  caged?: boolean;
  /** Lleva la llave de esta puerta (el dueño de la casa, el encargado de la tienda). */
  doorKey?: number;
  /** Lo que suelta al morir (la llave del sheriff, la nota del atracador). */
  carries?: ItemId;
}

/** Escupitajo de ácido en el aire: va de (x0, y0) a (x1, y1) por encima de todo. */
export interface SpitState {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  level: number;
  t: number;
  dur: number;
}

export interface PickupState {
  id: number;
  kind: PickupKind;
  /** Defensa que desbloquea, si es un plano. */
  build?: BuildKind;
  /** Objeto, si es un objeto de las salidas (amount = cuántos). */
  item?: ItemId;
  /** Arma, si es un arma. */
  weapon?: WeaponId;
  /** Desgaste que le queda a un arma cuerpo a cuerpo soltada. */
  dur?: number;
  /** Llave de una puerta (no va a la mochila: al llavero de la salida). */
  door?: number;
  /** Segundos durante los que nadie la recoge (al soltarla). */
  delay?: number;
  /** Soltado a propósito: no se recoge solo hasta que te alejas (se coge desde la ventana del suelo). */
  manual?: boolean;
  amount: number;
  x: number;
  y: number;
  level: number;
}

export interface BuildAction {
  cx: number;
  cy: number;
  kind: BuildKind;
  /** Derribar la defensa propia de esa casilla en lugar de construir. */
  demolish?: boolean;
}

/** Lo que cada jugador envía en cada tick. Es lo único que viajará por la red. */
export interface PlayerInput {
  /** Dirección de movimiento en coordenadas del mundo (longitud <= 1). */
  moveX: number;
  moveY: number;
  /** Punto del suelo al que apunta, en coordenadas del mundo. */
  aimX: number;
  aimY: number;
  shoot: boolean;
  melee: boolean;
  /** Mantener para rebuscar en el vehículo o cofre de al lado. */
  search: boolean;
  /** Cambiar de arma de fuego: +1 siguiente, -1 anterior (acción de un solo tick). */
  switchGun?: number;
  /** Cambiar de arma cuerpo a cuerpo (acción de un solo tick). */
  switchMelee?: boolean;
  /** Soltar el arma cuerpo a cuerpo de la mano (acción de un solo tick). */
  dropMelee?: boolean;
  /** Cambiar la mano entre el arma de fuego y la de cuerpo a cuerpo (rueda; un solo tick). */
  toggleHand?: boolean;
  /** Lanzar una granada hacia donde apunta (clic derecho; un solo tick). */
  grenade?: boolean;
  /** Recargar el arma de fuego (R; un solo tick). */
  reload?: boolean;
  /** Usar comida, venda o adrenalina sueltas (asalto a la base; un solo tick). */
  supply?: Supply;
  /** Construir, reparar o derribar (acción de un solo tick). */
  action: BuildAction | null;
  /** Subir o bajar del vehículo (pulsar E sin mantener; acción de un solo tick). */
  vehicle?: boolean;
  /** Usar la casilla de uso rápido n (teclas 1–5; acción de un solo tick). */
  use?: number;
  /** Mover, usar o soltar objetos de la mochila, o coger de un mueble (acción de un solo tick). */
  inv?: InvOp;
}

/** Cosas que se hacen con la mochila abierta o en la ventana de rebuscar. */
export type InvOp =
  | { op: 'use'; row: BagRow; i: number }
  | { op: 'drop'; row: BagRow; i: number }
  | { op: 'move'; row: BagRow; i: number; to: BagRow; j: number }
  /** Coger del mueble rebuscado la pila k (-1 = todo lo que quepa); con to/j, a esa casilla. */
  | { op: 'take'; cell: number; k: number; to?: BagRow; j?: number }
  /** Coger del suelo el recogible id (al alcance); con to/j, a esa casilla. */
  | { op: 'pick'; id: number; to?: BagRow; j?: number }
  /** Meter en el maletero de tu vehículo (cell) la pila i de la fila row. */
  | { op: 'put'; cell: number; row: BagRow; i: number }
  /** Quitarse lo de la mano o lo puesto y dejarlo en la casilla j de la fila to. */
  | { op: 'unequip'; what: EquipSlot; to: BagRow; j: number };

/** Lo que se lleva en la mano o puesto. */
export type EquipSlot = 'gun' | 'melee' | 'head' | 'body';

/** Granada en el aire: va de (x0, y0) a (x1, y1) y explota al acabar la mecha. */
export interface GrenadeState {
  id: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  level: number;
  t: number;
  flight: number;
  fuse: number;
  owner: string;
}

export type Phase = 'menu' | 'prep' | 'wave' | 'raid' | 'horde' | 'won' | 'lost' | 'home';

/** Punto de salida de una zona: quedarse dentro un rato te saca. */
export interface ExitDef {
  id: string;
  label: string;
  x: number;
  y: number;
  r: number;
  /** Gasolina que hace falta para salir por aquí (el coche); 0 si nada. */
  fuel: number;
}

/** Salida a una zona: por dónde entras, por dónde puedes salir y cuánto dura. */
export interface RaidState {
  zone: string;
  entry: Vec;
  exits: ExitDef[];
  duration: number;
}

export type GameEvent =
  | { type: 'shot'; playerId: string; x0: number; y0: number; x1: number; y1: number; l: number; hit: boolean }
  | { type: 'melee'; playerId: string; x: number; y: number; l: number; angle: number; weapon: MeleeId }
  | { type: 'shove'; playerId: string; x: number; y: number; l: number; angle: number; hit: boolean }
  | { type: 'reload'; playerId: string; gun: GunId; done: boolean }
  | { type: 'zombieHit'; x: number; y: number; l: number }
  | { type: 'zombieDied'; x: number; y: number; l: number; kind: ZombieKind; by: KillSource }
  | { type: 'explosion'; x: number; y: number; l: number; r: number }
  | { type: 'acid'; x: number; y: number; l: number; r: number }
  | { type: 'stomp'; x: number; y: number; l: number; r: number }
  /** Chillón: empieza a coger aire (aviso) y aúlla (llama a más zombis). */
  | { type: 'screamStart'; id: number; x: number; y: number; l: number }
  | { type: 'scream'; x: number; y: number; l: number; r: number; calls: number; doctor?: boolean }
  | { type: 'bossSpawned' }
  | { type: 'objectHit'; cx: number; cy: number; l: number; kind: ObjectKind }
  | { type: 'objectBroken'; cx: number; cy: number; l: number; kind: ObjectKind }
  | { type: 'pickup'; playerId: string; kind: PickupKind; amount: number; x: number; y: number; l: number; item?: ItemId }
  | { type: 'itemUsed'; playerId: string; item: ItemId }
  | { type: 'armorBroken'; playerId: string; item: ItemId }
  | { type: 'grenadeThrown'; playerId: string }
  | { type: 'blueprintFound'; playerId: string; kind: BuildKind }
  | { type: 'weaponFound'; playerId: string; weapon: WeaponId }
  | { type: 'weaponBroken'; playerId: string; weapon: MeleeId }
  | { type: 'weaponsRepaired'; playerId: string }
  | { type: 'searched'; playerId: string; cx: number; cy: number; l: number; kind: LootKind }
  | { type: 'unlocked'; playerId: string; cx: number; cy: number; l: number; kind: LootKind }
  | { type: 'door'; playerId?: string; cx: number; cy: number; what: 'open' | 'close' | 'unlock' | 'forced' | 'broken' | 'hit' | 'locked'; glass: boolean }
  | { type: 'keyFound'; playerId: string; x: number; y: number }
  /** Ha bajado al sótano (down) o ha subido de él por su escalera. */
  | { type: 'portal'; playerId: string; down: boolean }
  | { type: 'searchStopped'; playerId: string }
  | { type: 'playerHurt'; playerId: string }
  | { type: 'playerDied'; playerId: string }
  | { type: 'built'; playerId: string; cx: number; cy: number; l: number; kind: BuildKind }
  | { type: 'repaired'; cx: number; cy: number; l: number }
  | { type: 'demolished'; cx: number; cy: number; l: number; kind: BuildKind }
  | { type: 'actionFailed'; playerId: string; reason: string }
  | { type: 'vehicle'; playerId: string; on: boolean; kind: VehicleKind }
  | { type: 'vehicleHit'; id: number; x: number; y: number }
  | { type: 'vehicleBroken'; playerId: string | null; x: number; y: number }
  | { type: 'waveStarted'; wave: number }
  | { type: 'prepStarted'; wave: number }
  | { type: 'dusk' }
  | { type: 'hordeStarted' }
  | { type: 'extracted'; playerId: string; exit: string }
  /** Experiencia ganada (en una salida). */
  | { type: 'xp'; playerId: string; n: number; x: number; y: number; l: number }
  /** Misiones: pista encontrada, misión cumplida y evento de la salida. */
  | { type: 'missionFound'; id: string; title: string; text: string; story: boolean }
  | { type: 'missionDone'; id: string; title: string; after?: string }
  | { type: 'escortJoin'; name: string }
  | { type: 'escortHurt'; x: number; y: number; l: number }
  | { type: 'escortDied'; name: string; x: number; y: number; l: number }
  | { type: 'rescued'; survivor: string; name: string }
  | { type: 'assaultWave'; wave: number; waves: number }
  | { type: 'assaultBreak'; next: number }
  | { type: 'assaultEnd'; won: boolean; stolen: number }
  | { type: 'stolen'; x: number; y: number }
  | { type: 'guardDown'; name: string }
  | { type: 'ownHit'; x: number; y: number }
  | { type: 'ownWrecked'; label: string; x: number; y: number }
  | { type: 'raidEvent'; text: string }
  | { type: 'gameOver'; won: boolean };

export interface ActionCheck {
  ok: boolean;
  repair: boolean;
  reason?: string;
}
