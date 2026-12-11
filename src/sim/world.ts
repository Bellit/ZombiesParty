import {
  AMMO,
  AMMO_GUN,
  isAmmo,
  BUILDABLES,
  FINAL_WAVE,
  LOOT,
  WALL_FURNITURE_BOX,
  LOOT_RESPAWN,
  PLAYER,
  REPAIR_FRACTION,
  RESOURCE_LABEL,
  SPIKES,
  TURRET,
  WAVES,
  RAID,
  NOISE,
  ZOMBIE,
  BLUEPRINT_DROP,
  DECOR,
  BLUEPRINTS,
  STARTING_BUILDS,
  FIRE_TRAP,
  SEARCH_REACH,
  ESCORT,
  ASSAULT,
  ARMORY_KEY_CHANCE,
  CHEST_WEAPON_CHANCE,
  GUN_ORDER,
  AMMO_GUNS,
  HAMMER_STUN,
  CROWBAR,
  BOLT_RECOVER,
  ammoGun,
  GUNS,
  gunStats,
  SHOVE,
  MELEE,
  canAfford,
  costLabel,
  ZOMBIE_KINDS,
  EXPLODER,
  BARREL,
  DOCTOR, SCREAMER, SPITTER,
  BOSS,
  VEHICLES,
  VEHICLE_BLAST,
  bossHp,
  DEFAULT_OPTIONS,
  DIFFICULTY,
  type GameOptions,
  LOCKS,
  DOORS,
  RAID_DROPS,
  GROUND_REACH,
} from './constants';
import { ELITE_HP, MISSIONS_PER_RAID, type MissionDef, type MissionState, RAID_EVENT_CHANCE, RAID_EVENTS, type RaidEventId } from './missions';
import { type ZoneDef, type ZoneId, ZONES } from './zones';
import { rescueMission, SURVIVORS, type SurvivorId } from './survivors';
import { OWN_EXIT_R, OWN_VEHICLE_SEEN, OWN_VEHICLES, type OwnVehicleId } from './garage';
import {
  ARMOR,
  CONSUMABLE,
  ITEMS,
  type ArmorId,
  type BagId,
  type BagRow,
  type ItemId,
  type ItemStack,
  bagAdd,
  bagCount,
  bagRemove,
  bagRoom,
  bagStacks,
  bagWeight,
  bagMaxWeight,
  weightSpeed,
  fullDur,
  gunItem,
  meleeItem,
  newBag,
  rowAccepts,
  WEIGHT,
} from './items';
import { FlowField } from './flowfield';
import { SKILL_FX, TINKER, XP } from './skills';
import { DEFAULT_LOADOUT, type Loadout, modsFor } from './characters';
import { type BaseDef, type MapDef, WallStyle } from './map';
import { Rng } from './rng';
import {
  Tile,
  type AssaultState,
  type SavedDefense,
  type ActionCheck,
  type BuildAction,
  type BuildKind,
  type CellObject,
  type DoorState,
  Conn,
  type GameEvent,
  type GunId,
  type MeleeId,
  type MeleeItem,
  type WeaponId,
  type Resource,
  type LootKind,
  type Phase,
  type PickupKind,
  type PickupState,
  type PlayerInput,
  type PlayerState,
  type Vec,
  type SpitState,
  type ZombieKind,
  type ZombieState,
  type EscortState,
  type KillSource,
  type VehicleKind,
  type VehicleState,
  type RaidState,
  type ExitDef,
  type GrenadeState,
  type InvOp,
  type EquipSlot,
  RESOURCES,
  type Supply,
} from './types';

/** Lo que se lleva a una salida: mochila con lo que hay dentro, armas en la mano y ropa. */
export interface RaidKit {
  bag: BagId;
  items: ItemStack[];
  gun: GunId | null;
  melee: { weapon: MeleeId; dur: number } | null;
  head: ItemStack | null;
  body: ItemStack | null;
  /** Vehículo del garaje que te lleva (y espera en la entrada). */
  vehicle?: OwnVehicleId | null;
}

interface Circle {
  x: number;
  y: number;
  level: number;
}

/**
 * Estado completo de una partida y sus reglas. Avanza con step(dt, entradas).
 * No sabe nada de cómo se dibuja: el cliente lee el estado y los eventos.
 */
export class World {
  readonly width: number;
  readonly height: number;
  readonly tiles: Uint8Array;
  readonly players = new Map<string, PlayerState>();
  zombies: ZombieState[] = [];
  pickups: PickupState[] = [];
  /** Puertas de los edificios (solo en las salidas). */
  doors: DoorState[] = [];
  private doorCells = new Map<number, DoorState>();
  /** Llaves de puertas que lleva cada jugador en esta salida (no ocupan sitio en la mochila). */
  private keyring = new Map<string, Set<number>>();
  /** Escupitajos de ácido en el aire. */
  spits: SpitState[] = [];
  /** Granadas en el aire o en el suelo a punto de explotar. */
  grenades: GrenadeState[] = [];
  /** Coches y motos que alguien ha usado (los demás siguen siendo objetos del mapa). */
  vehicles: VehicleState[] = [];
  /** Último atropello de cada zombie (id → tiempo), para no golpearlo en cada tick. */
  private runHits = new Map<number, number>();
  /** Objetos por índice de casilla (y * width + x). */
  readonly objects = new Map<number, CellObject>();
  /** Eventos producidos desde la última vez que el cliente los leyó. */
  readonly events: GameEvent[] = [];

  base: BaseDef | null = null;
  phase: Phase = 'menu';
  wave = 0;
  /** Segundos que quedan de pausa. */
  timer = 0;
  kills = 0;
  time = 0;
  /** Defensas que el equipo sabe construir (planos encontrados). */
  readonly unlocked = new Set<BuildKind>(STARTING_BUILDS);
  /** Objetos rotos desde el último plano (sube la probabilidad del siguiente). */
  private blueprintMisses = 0;
  /** Botín saqueado: casilla → tipo y oleada en la que vuelve. */
  readonly depleted = new Map<number, { kind: LootKind; back: number }>();

  private toSpawn = 0;
  /** Zombies de la oleada en curso (para soltar al jefe a mitad). */
  private waveTotal = 0;
  /** Opciones de la partida elegidas en el menú. */
  options: GameOptions = DEFAULT_OPTIONS;
  /** El jefe sale cuando se ha soltado la mitad de la última oleada. */
  private bossPending = false;
  private spawnTimer = 0;
  private nextId = 1;
  private flowTimer = 0;
  private readonly rng: Rng;
  private readonly flow: FlowField;
  /** Salida en curso (modo extracción); null en el asedio. */
  raid: RaidState | null = null;
  /** Segundos desde que empezó la salida. */
  elapsed = 0;
  /** Ruido acumulado (atrae zombies de fuera) y dónde fue el último. */
  private heat = 0;
  private lastNoise: { x: number; y: number; l: number } | null = null;
  private minute = 0;
  private duskDone = false;
  /** Campo de distancias hacia los sitios que los zombies van a mirar. */
  private readonly huntFlow: FlowField;
  private huntTimer = 0;
  /** Misiones de esta salida (la de la historia, la primera si la hay). */
  missions: MissionState[] = [];
  /** Supervivientes de la salida (encerrados, siguiéndote o ya a salvo). */
  escorts: EscortState[] = [];
  /** Tu vehículo aparcado en la entrada de la salida (null si vienes a pie). */
  own: { id: OwnVehicleId; cell: number; x: number; y: number; wrecked: boolean } | null = null;
  /** Alguien ha salido en tu vehículo (el maletero vuelve a la base). */
  ownExtracted = false;
  /** Asalto a la base en marcha (null si no). */
  assault: AssaultState | null = null;
  private storeFlow: FlowField | null = null;
  private storeFlowT = 0;
  /** Zona de la salida en curso. */
  zone: ZoneDef = ZONES.pueblo;
  /** Evento al azar de esta salida, y dónde marcarlo (la caja del avión). */
  raidEvent: RaidEventId | null = null;
  eventMark: { x: number; y: number } | null = null;
  private eventEliteId: number | null = null;
  private packDone = false;

  constructor(
    readonly map: MapDef,
    seed: number,
  ) {
    this.width = map.width;
    this.height = map.height;
    this.tiles = map.tiles.slice();
    this.rng = new Rng(seed);
    this.flow = new FlowField(this.width, this.height, map.levels);
    this.huntFlow = new FlowField(this.width, this.height, map.levels);
    for (const o of map.objects) this.placeLoot(o.x, o.y, o.l, o.kind);
  }

  // ---------------------------------------------------------------- partida

  start(baseId: string, options: GameOptions = DEFAULT_OPTIONS): void {
    const base = this.map.bases.find((b) => b.id === baseId);
    if (!base) throw new Error(`Base desconocida: ${baseId}`);
    this.base = base;
    this.options = options;
    this.startPrep();
  }

  /**
   * Empieza una salida al pueblo: entras por una carretera al azar, hay dos salidas en
   * bordes lejanos y un coche que sale con gasolina. Zombies sueltos por el mapa.
   */
  startRaid(options: GameOptions = DEFAULT_OPTIONS, storyStep = -1, zone: ZoneId = 'pueblo', rescue: SurvivorId | null = null, own: OwnVehicleId | null = null): void {
    this.zone = ZONES[zone];
    this.options = { ...options };
    const r = this.map.raid;
    const entry = this.rng.pick(r.entries);
    const far = r.edges
      .filter((e) => e.id !== entry.id)
      .sort((a, b) => Math.hypot(b.x - entry.x, b.y - entry.y) - Math.hypot(a.x - entry.x, a.y - entry.y));
    const first = far[0];
    const second = far.find((e) => e !== first && Math.hypot(e.x - first.x, e.y - first.y) >= 30 && Math.hypot(e.x - entry.x, e.y - entry.y) >= 25) ?? far[1];
    const exits: ExitDef[] = [first, second].map((e) => ({ id: e.id, label: e.label, x: e.x, y: e.y, r: RAID.exitRadius, fuel: 0 }));
    // Tu vehículo (del garaje) espera aparcado junto a la entrada: maletero y salida.
    this.own = null;
    this.ownExtracted = false;
    if (own) {
      const spot = this.parkingSpot(entry.x, entry.y);
      if (spot) {
        const def = OWN_VEHICLES[own];
        const cell = this.idx(spot.x, spot.y, 0);
        this.objects.set(cell, { kind: def.kind, hp: def.hp, maxHp: def.hp, built: false, searched: true, contents: [] });
        this.own = { id: own, cell, x: spot.x + 0.5, y: spot.y + 0.5, wrecked: false };
        // Se sale por la puerta del conductor (a un lado): junto al resto, se usa el maletero sin irte.
        const door = [[0, 2], [2, 0], [0, -2], [-2, 0]]
          .map(([ox, oy]) => ({ x: spot.x + ox, y: spot.y + oy }))
          .find((c) => this.inBounds(c.x, c.y) && !this.blocks(c.x, c.y, 0, 'zombie') && !this.objects.has(this.idx(c.x, c.y, 0))) ?? { x: spot.x, y: spot.y + 2 };
        exits.push({ id: 'vehiculo', label: `Tu ${def.label.toLowerCase()}`, x: door.x + 0.5, y: door.y + 0.5, r: OWN_EXIT_R, fuel: 0 });
      }
    }
    this.raid = { zone, entry: { x: entry.x, y: entry.y }, exits, duration: this.zone.duration };
    this.phase = 'raid';
    this.timer = this.zone.duration;
    this.wave = 1;
    // Zombies sueltos, lejos de la entrada.
    const spots = [...this.map.wanderSpots];
    for (let tries = 0; tries < 400 && spots.length < 40; tries++) {
      const x = this.rng.int(1, this.width - 2);
      const y = this.rng.int(1, this.height - 2);
      if (!this.blocks(x, y, 0, 'zombie') && !this.objects.has(this.idx(x, y, 0))) spots.push({ x: x + 0.5, y: y + 0.5 });
    }
    const ok = spots.filter((s) => Math.hypot(s.x - entry.x, s.y - entry.y) > 18);
    for (let i = 0; i < (this.zone.crowd?.start ?? RAID.startWanderers) && ok.length > 0; i++) {
      const s = ok.splice(Math.floor(this.rng.next() * ok.length), 1)[0];
      this.spawnZombie(s.x + this.rng.range(-0.3, 0.3), s.y + this.rng.range(-0.3, 0.3), false);
    }
    // Zombies encerrados en las celdas: se quedan dentro hasta que se abra la reja.
    for (const c of this.map.caged ?? []) {
      this.spawnZombie(c.x, c.y, false);
      this.zombies[this.zombies.length - 1].caged = true;
    }
    this.events.push({ type: 'prepStarted', wave: 0 });
    this.setupMissions(storyStep, entry, rescue);
    this.setupEvent(entry);
    this.markDecor();
    this.setupDoors(entry);
  }

  // ---------------------------------------------------------------- puertas

  /** Pone una puerta en cada entrada de los edificios: abiertas, cerradas o con llave (y la llave, a veces, cerca). */
  private setupDoors(entry: Vec): void {
    this.doors = [];
    this.doorCells.clear();
    this.keyring.clear();
    const wall = (x: number, y: number) => this.inBounds(x, y) && this.tileAt(x, y, 0) === Tile.Wall;
    for (const b of this.map.buildings) {
      if (b.underground) continue;
      const left = b.doors.filter((d) => this.inBounds(d.x, d.y) && this.tileAt(d.x, d.y, 0) === Tile.Floor && !this.objects.has(this.idx(d.x, d.y, 0)) && !this.doorCells.has(this.idx(d.x, d.y, 0)));
      while (left.length > 0) {
        // Las hojas contiguas van juntas (puertas dobles).
        const g = [left.shift()!];
        for (let k = 0; k < g.length; k++) {
          for (let j = left.length - 1; j >= 0; j--) {
            if (Math.abs(left[j].x - g[k].x) + Math.abs(left[j].y - g[k].y) === 1) g.push(...left.splice(j, 1));
          }
        }
        const horiz = g.some((c) => c.y === g[0].y && c.x !== g[0].x) || wall(g[0].x - 1, g[0].y) || wall(g[0].x + 1, g[0].y);
        const shop = b.style === WallStyle.Shop || b.style === WallStyle.Market || b.style === WallStyle.Diner;
        const glass = shop || b.style === WallStyle.Hospital || (b.style === WallStyle.Cream && g.length >= 3);
        const lockP = glass ? DOORS.lockShop : b.style === WallStyle.Police ? DOORS.lockSecure : DOORS.lock;
        const d: DoorState = {
          id: this.doors.length,
          cells: g.map((c) => this.idx(c.x, c.y, 0)),
          axis: horiz ? 'x' : 'y',
          glass,
          open: false,
          locked: this.rng.next() < lockP,
          broken: false,
          hp: glass ? 1 : DOORS.hp,
          maxHp: glass ? 1 : DOORS.hp,
        };
        this.doors.push(d);
        for (const c of d.cells) this.doorCells.set(c, d);
        if (d.locked && this.rng.next() < (glass ? DOORS.keyNearShop : DOORS.keyNear)) d.keyNear = this.hideKey(d, entry);
      }
    }
    this.flowTimer = 0;
  }

  /** La llave, cerca de la puerta: en algo de fuera que se rebusca (coche, cubo, buzón…) o encima de un zombie que ronda. */
  private hideKey(d: DoorState, entry: Vec): boolean {
    const [dx, dy] = this.cellOf(d.cells[0]);
    const outside = (x: number, y: number) => !this.map.buildings.some((b) => x >= b.r.x0 && x <= b.r.x1 && y >= b.r.y0 && y <= b.r.y1);
    const n = this.width * this.height;
    const spots: CellObject[] = [];
    for (const [i, o] of this.objects) {
      if (i >= n || o.built || o.searched || o.doorKey !== undefined || LOCKS[o.kind as LootKind] || LOOT[o.kind as LootKind].search === undefined) continue;
      const [x, y] = this.cellOf(i);
      if (Math.hypot(x - dx, y - dy) < 10 && outside(x, y)) spots.push(o);
    }
    if (spots.length > 0 && this.rng.next() < 0.65) {
      const o = this.rng.pick(spots);
      o.doorKey = d.id;
      o.decor = false;
      return true;
    }
    // El dueño (o el encargado): un zombie que ronda la puerta, con la llave encima.
    for (let t = 0; t < 40; t++) {
      const x = dx + this.rng.int(-6, 6);
      const y = dy + this.rng.int(-6, 6);
      if (!this.inBounds(x, y) || !outside(x, y) || Math.hypot(x - dx, y - dy) < 2 || Math.hypot(x - entry.x, y - entry.y) < 12) continue;
      if (this.blocks(x, y, 0, 'zombie') || this.objects.has(this.idx(x, y, 0))) continue;
      this.spawnZombie(x + 0.5, y + 0.5, false);
      this.zombies[this.zombies.length - 1].doorKey = d.id;
      return true;
    }
    return false;
  }

  /** Casilla de la puerta cerrada cuya hoja corta el segmento, o -1. */
  doorCrossed(l: number, x0: number, y0: number, x1: number, y1: number): number {
    if (l !== 0 || this.doors.length === 0) return -1;
    for (let cy = Math.floor(Math.min(y0, y1)); cy <= Math.floor(Math.max(y0, y1)); cy++) {
      for (let cx = Math.floor(Math.min(x0, x1)); cx <= Math.floor(Math.max(x0, x1)); cx++) {
        const d = this.closedDoor(cx, cy, 0);
        if (!d) continue;
        // La hoja es la línea de en medio de la casilla.
        const [a0, a1, b0, b1, m] = d.axis === 'x' ? [x0, x1, y0, y1, cy + 0.5] : [y0, y1, x0, x1, cx + 0.5];
        if ((b0 - m) * (b1 - m) > 0 || b0 === b1) continue;
        const a = a0 + ((a1 - a0) * (m - b0)) / (b1 - b0);
        const lo = d.axis === 'x' ? cx : cy;
        if (a >= lo && a <= lo + 1) return this.idx(cx, cy, 0);
      }
    }
    return -1;
  }

  /** Puerta cerrada (ni abierta ni rota) en esa casilla. */
  closedDoor(cx: number, cy: number, l: number): DoorState | null {
    if (l !== 0 || !this.inBounds(cx, cy)) return null;
    const d = this.doorCells.get(this.idx(cx, cy, 0));
    return d && !d.open && !d.broken ? d : null;
  }

  doorAt(cx: number, cy: number, l: number): DoorState | null {
    if (l !== 0 || !this.inBounds(cx, cy)) return null;
    return this.doorCells.get(this.idx(cx, cy, 0)) ?? null;
  }

  hasDoorKey(p: PlayerState, d: DoorState): boolean {
    return this.keyring.get(p.id)?.has(d.id) ?? false;
  }

  /** Puerta al alcance para abrirla o cerrarla (la más cercana). */
  doorTarget(p: PlayerState): { door: DoorState; cell: number; d: number } | null {
    if (!this.raid || p.level !== 0 || this.doors.length === 0) return null;
    let best: { door: DoorState; cell: number; d: number } | null = null;
    for (let cy = Math.floor(p.y) - 1; cy <= Math.floor(p.y) + 1; cy++) {
      for (let cx = Math.floor(p.x) - 1; cx <= Math.floor(p.x) + 1; cx++) {
        const door = this.doorAt(cx, cy, 0);
        if (!door || door.broken) continue;
        const d = Math.hypot(cx + 0.5 - p.x, cy + 0.5 - p.y);
        if (d < DOORS.reach && (!best || d < best.d)) best = { door, cell: this.idx(cx, cy, 0), d };
      }
    }
    return best;
  }

  /** ¿Hay alguien en el hueco de la puerta? (Entonces no se puede cerrar.) */
  private doorBusy(d: DoorState): boolean {
    const movers: { x: number; y: number; level: number }[] = [...[...this.players.values()].filter((p) => p.alive), ...this.zombies.filter((z) => z.hp > 0), ...this.escorts];
    // Alguien que toca la hoja cerrada (la franja de en medio de la casilla).
    const [[u0, v0, u1, v1]] = d.axis === 'x' ? DOOR_X : DOOR_Y;
    return d.cells.some((c) => {
      const [cx, cy] = this.cellOf(c);
      return movers.some((e) => {
        if (e.level !== 0) return false;
        const px = Math.max(cx + u0, Math.min(e.x, cx + u1));
        const py = Math.max(cy + v0, Math.min(e.y, cy + v1));
        return Math.hypot(e.x - px, e.y - py) < 0.32;
      });
    });
  }

  private forceTool(p: PlayerState): boolean {
    return DOORS.force.tools.includes(this.heldMelee(p).weapon);
  }

  /** E junto a una puerta: abrir, cerrar, abrir con su llave o empezar a forzarla. */
  private useDoor(p: PlayerState, t: { door: DoorState; cell: number }): void {
    const d = t.door;
    const [cx, cy] = this.cellOf(t.cell);
    p.searchLatch = true;
    const ev = (what: 'open' | 'close' | 'unlock' | 'locked') => this.events.push({ type: 'door', playerId: p.id, cx, cy, what, glass: d.glass });
    if (d.open) {
      if (this.doorBusy(d)) {
        this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'No se puede cerrar: hay algo en medio' });
        return;
      }
      d.open = false;
      this.flowTimer = 0;
      ev('close');
      return;
    }
    if (!d.locked) {
      d.open = true;
      this.flowTimer = 0;
      ev('open');
      return;
    }
    if (this.hasDoorKey(p, d)) {
      d.locked = false;
      d.open = true;
      this.flowTimer = 0;
      ev('unlock');
      return;
    }
    if (d.glass) {
      ev('locked');
      return;
    }
    // Forzar la cerradura: mantener E, haciendo ruido.
    p.searchLatch = false;
    const total = ((this.forceTool(p) ? DOORS.force.toolTime : DOORS.force.time) / p.mods.search) * p.mods.lockTime;
    p.search = { cell: t.cell, t: 0, total, door: true };
  }

  /** Forzando una puerta: se corta si te alejas; ruido cada segundo; al acabar, abierta para siempre. */
  private updateForce(p: PlayerState, dt: number): void {
    const s = p.search!;
    const d = this.doorCells.get(s.cell);
    const [cx, cy] = this.cellOf(s.cell);
    if (!d || !d.locked || d.open || d.broken || p.level !== 0 || Math.hypot(cx + 0.5 - p.x, cy + 0.5 - p.y) > DOORS.reach + 0.3) {
      p.search = null;
      this.events.push({ type: 'searchStopped', playerId: p.id });
      return;
    }
    const loud = (this.forceTool(p) ? DOORS.force.toolNoise : DOORS.force.noise) * p.mods.quiet * p.mods.lockNoise;
    if (s.t === 0 || Math.floor(s.t) !== Math.floor(s.t + dt)) {
      this.noise(cx + 0.5, cy + 0.5, 0, loud);
      this.events.push({ type: 'door', playerId: p.id, cx, cy, what: 'hit', glass: false });
    }
    s.t += dt;
    if (s.t < s.total) return;
    p.search = null;
    p.searchLatch = true;
    d.locked = false;
    d.forced = true;
    d.open = true;
    this.flowTimer = 0;
    this.events.push({ type: 'door', playerId: p.id, cx, cy, what: 'forced', glass: false });
  }

  /** Golpe a una puerta cerrada. El cristal revienta al primero; la madera aguanta unos cuantos. */
  private damageDoor(d: DoorState, i: number, dmg: number, byPlayer: boolean): void {
    if (d.open || d.broken) return;
    const [cx, cy] = this.cellOf(i);
    d.hp -= d.glass ? d.hp : dmg;
    if (d.hp > 0) {
      this.events.push({ type: 'door', cx, cy, what: 'hit', glass: d.glass });
      if (byPlayer) this.noise(cx + 0.5, cy + 0.5, 0, DOORS.hitNoise);
      return;
    }
    d.broken = true;
    d.open = true;
    d.locked = false;
    this.flowTimer = 0;
    this.events.push({ type: 'door', cx, cy, what: 'broken', glass: d.glass });
    this.noise(cx + 0.5, cy + 0.5, 0, d.glass ? (byPlayer ? DOORS.glassNoise : DOORS.glassNoise * 0.5) : DOORS.breakNoise);
  }

  /** Te guardas la llave de una puerta (va al llavero de la salida, no a la mochila). */
  private giveKey(p: PlayerState, door: number, x: number, y: number): void {
    let ring = this.keyring.get(p.id);
    if (!ring) this.keyring.set(p.id, (ring = new Set()));
    ring.add(door);
    this.events.push({ type: 'keyFound', playerId: p.id, x, y });
  }

  /** Parte de los muebles y vehículos se quedan de adorno (salvo los de las misiones y el tuyo). */
  private markDecor(): void {
    const keep = new Set<number>();
    for (const ms of this.missions) {
      if (ms.cell !== null) keep.add(ms.cell);
      if (ms.clue !== null) keep.add(ms.clue);
    }
    if (this.own) keep.add(this.own.cell);
    for (const [i, o] of this.objects) {
      if (o.built || keep.has(i) || !DECOR.kinds.includes(o.kind as LootKind)) continue;
      // En el sitio de una misión de buscar algo, todo se puede rebuscar (ahí se esconde).
      if (this.missions.some((ms) => ms.def.kind === 'fetch' && this.inPlace(i, ms.def))) continue;
      if (this.rng.next() < DECOR.chance) o.decor = true;
    }
  }

  // ---------------------------------------------------------------- misiones

  private setupMissions(storyStep: number, entry: Vec, rescue: SurvivorId | null = null): void {
    this.missions = [];
    this.escorts = [];
    const used = new Set<number>();
    const story = this.zone.story[storyStep];
    if (story) {
      const ms = this.newMission(story, true, null);
      this.missions.push(ms);
      this.activate(ms, used);
    }
    // Cinco al azar, cada una con su pista escondida en algo que se rebusca.
    const pool = [...this.zone.missions];
    const spots = [...this.objects.entries()].filter(([i, o]) => {
      const [cx, cy] = this.cellOf(i);
      return !o.built && LOOT[o.kind as LootKind].search !== undefined && !LOCKS[o.kind as LootKind] && Math.hypot(cx - entry.x, cy - entry.y) > 8;
    });
    for (let k = 0; k < MISSIONS_PER_RAID && pool.length > 0 && spots.length > 0; k++) {
      const def = pool.splice(Math.floor(this.rng.next() * pool.length), 1)[0];
      // La pista, lejos del sitio de la misión (si lo tiene) y en un objeto distinto.
      const far = spots.filter(([i]) => !used.has(i) && !this.inPlace(i, def));
      const pick = far.length > 0 ? far : spots.filter(([i]) => !used.has(i));
      if (pick.length === 0) break;
      const [cell] = pick[Math.floor(this.rng.next() * pick.length)];
      used.add(cell);
      this.missions.push(this.newMission(def, false, cell));
    }
    // Un superviviente encerrado en algún sitio: su pista, como las demás, en algo que se rebusca.
    if (rescue) {
      const def = rescueMission(rescue);
      const free = spots.filter(([i]) => !used.has(i) && !this.inPlace(i, def));
      if (free.length > 0) {
        const [cell] = free[Math.floor(this.rng.next() * free.length)];
        used.add(cell);
        this.missions.push(this.newMission(def, false, cell));
      }
    }
  }

  private newMission(def: MissionDef, story: boolean, clue: number | null): MissionState {
    return { def, story, found: story, done: false, clue, cell: null, mark: null, guardId: null, count: 0 };
  }

  /** Rectángulos del sitio de la misión. */
  private placeRects(def: MissionDef) {
    return (this.map.places ?? []).filter((p) => p.id === def.place);
  }

  private inPlace(cell: number, def: MissionDef): boolean {
    const [cx, cy] = this.cellOf(cell);
    return this.placeRects(def).some((p) => cx >= p.r.x0 && cx <= p.r.x1 && cy >= p.r.y0 && cy <= p.r.y1);
  }

  /** Pista encontrada: la misión aparece y se prepara su objetivo. */
  private activate(ms: MissionState, used = new Set<number>()): void {
    ms.found = true;
    // Nunca en el objeto de otra misión (su pista o su objeto escondido).
    for (const o of this.missions) {
      if (o.clue !== null) used.add(o.clue);
      if (o.cell !== null) used.add(o.cell);
    }
    const def = ms.def;
    const rects = this.placeRects(def);
    const place = rects.length > 0 ? rects[Math.floor(this.rng.next() * rects.length)] : null;
    if (place) ms.mark = place.markAt ? { x: place.markAt.x + 0.5, y: place.markAt.y + 0.5 } : { x: (place.r.x0 + place.r.x1 + 1) / 2, y: (place.r.y0 + place.r.y1 + 1) / 2 };
    // Uno de los zombies encerrados lleva el objeto (si no queda ninguno, se esconde como siempre).
    const prisoners = def.carrier ? this.zombies.filter((z) => z.caged && z.hp > 0 && !z.carries) : [];
    if (def.carrier && prisoners.length > 0) {
      const z = prisoners[Math.floor(this.rng.next() * prisoners.length)];
      z.hp = z.maxHp = Math.round(z.maxHp * ELITE_HP);
      z.elite = def.carrier;
      z.carries = def.item;
    } else if (def.kind === 'fetch') {
      // El objeto, dentro de algo que se rebusca del sitio (en cualquier planta).
      const options = [...this.objects.entries()].filter(
        ([i, o]) => !used.has(i) && !o.built && !o.searched && !o.decor && LOOT[o.kind as LootKind].search !== undefined && !LOCKS[o.kind as LootKind] && this.inPlace(i, def) &&
          (!def.in || def.in.includes(o.kind as LootKind)) &&
          (def.level === undefined || this.cellOf(i)[2] === def.level),
      );
      if (options.length > 0) {
        ms.cell = options[Math.floor(this.rng.next() * options.length)][0];
        used.add(ms.cell);
        const [cx, cy] = this.cellOf(ms.cell);
        const own = rects.find((p) => cx >= p.r.x0 && cx <= p.r.x1 && cy >= p.r.y0 && cy <= p.r.y1);
        if (own) ms.mark = own.markAt ? { x: own.markAt.x + 0.5, y: own.markAt.y + 0.5 } : { x: (own.r.x0 + own.r.x1 + 1) / 2, y: (own.r.y0 + own.r.y1 + 1) / 2 };
      }
    }
    if (def.kind === 'rescue' && def.survivor && place) this.spawnEscort(def.survivor, place.r, def.level ?? 0);
    // El que lleva la llave ronda por la zona, lejos de los jugadores.
    if (def.keyHolder) {
      const players = [...this.players.values()];
      const far = this.map.wanderSpots.filter((s) => players.every((p) => Math.hypot(p.x - s.x, p.y - s.y) > 15));
      const spots = far.length > 0 ? far : this.map.wanderSpots;
      const s = spots[Math.floor(this.rng.next() * spots.length)];
      const id = this.spawnElite(s.x, s.y, def.keyHolder.kind, def.keyHolder.name);
      this.zombies.find((z) => z.id === id)!.carries = def.keyHolder.item;
    }
    if (def.guard && place) {
      // En su planta (los de arriba, en la planta de la misión) y en un sitio libre.
      const l = def.level ?? 0;
      const free: Vec[] = [];
      for (let y = place.r.y0 + 1; y < place.r.y1; y++) {
        for (let x = place.r.x0 + 1; x < place.r.x1; x++) {
          const t = this.tileAt(x, y, l);
          const ground = t !== Tile.Wall && t !== Tile.Void && t !== Tile.Stairs && t !== Tile.StairUp && t !== Tile.StairDown;
          if (ground && !this.blocks(x, y, l, 'zombie') && !this.objects.has(this.idx(x, y, l))) free.push({ x, y });
        }
      }
      const s = free.length > 0 ? free[Math.floor(this.rng.next() * free.length)] : { x: Math.floor(ms.mark!.x), y: place.r.y1 + 2 };
      ms.guardId = this.spawnElite(s.x + 0.5, s.y + 0.5, def.guard, def.guardName ?? 'Zombi duro', free.length > 0 ? l : 0);
    }
    this.events.push({ type: 'missionFound', id: def.id, title: def.title, text: def.clue, story: ms.story });
  }

  /** El superviviente, encerrado en un sitio libre del rectángulo (lejos de las paredes si se puede). */
  private spawnEscort(id: SurvivorId, r: { x0: number; y0: number; x1: number; y1: number }, l: number): void {
    const free: Vec[] = [];
    for (let y = r.y0 + 1; y < r.y1; y++) {
      for (let x = r.x0 + 1; x < r.x1; x++) {
        if (this.tileAt(x, y, l) === Tile.Floor && !this.blocks(x, y, l, 'zombie') && !this.objects.has(this.idx(x, y, l))) free.push({ x, y });
      }
    }
    const s = free.length > 0 ? free[Math.floor(this.rng.next() * free.length)] : { x: Math.floor((r.x0 + r.x1) / 2), y: r.y1 + 1 };
    this.escorts.push({
      id: this.nextId++,
      survivor: id,
      x: s.x + 0.5,
      y: s.y + 0.5,
      level: free.length > 0 ? l : 0,
      hp: ESCORT.hp,
      maxHp: ESCORT.hp,
      state: 'waiting',
      leader: null,
      trail: [],
      moving: false,
      hurtTimer: 0,
      riding: false,
    });
  }

  /** Superviviente que espera junto a ti (para que te siga con E). */
  escortNear(p: PlayerState): EscortState | null {
    return this.escorts.find((e) => e.state === 'waiting' && e.level === p.level && Math.hypot(e.x - p.x, e.y - p.y) < ESCORT.reach) ?? null;
  }

  /** Los que te siguen van por donde has pasado; si te subes a un coche, suben contigo. */
  private updateEscorts(dt: number): void {
    for (const e of this.escorts) {
      e.hurtTimer = Math.max(0, e.hurtTimer - dt);
      e.moving = false;
      if (e.state !== 'following') continue;
      const p = e.leader ? this.players.get(e.leader) : undefined;
      if (!p || !p.alive) {
        // Si muere quien lo llevaba, se queda quieto donde está.
        e.state = 'waiting';
        e.leader = null;
        e.trail = [];
        e.riding = false;
        continue;
      }
      if (p.vehicle !== null) {
        e.riding = true;
        e.x = p.x;
        e.y = p.y;
        e.level = p.level;
        e.trail = [];
        continue;
      }
      if (e.riding) {
        e.riding = false;
        e.x = p.x;
        e.y = p.y;
        e.level = p.level;
      }
      const last = e.trail[e.trail.length - 1] ?? { x: e.x, y: e.y, l: e.level };
      if (Math.hypot(p.x - last.x, p.y - last.y) > 0.45 || p.level !== last.l) e.trail.push({ x: p.x, y: p.y, l: p.level });
      if (e.trail.length > 400) e.trail.splice(0, e.trail.length - 400);
      if (p.level === e.level && Math.hypot(p.x - e.x, p.y - e.y) < ESCORT.keep) continue;
      while (e.trail.length > 0 && Math.hypot(e.trail[0].x - e.x, e.trail[0].y - e.y) < 0.3) {
        e.level = e.trail[0].l;
        e.trail.shift();
      }
      const t = e.trail[0];
      if (!t) continue;
      // Si le has cerrado la puerta, la abre para seguirte.
      const dc = this.doorCrossed(e.level, e.x, e.y, t.x, t.y);
      const shut = dc >= 0 ? this.doorCells.get(dc)! : null;
      if (shut && !shut.locked) {
        shut.open = true;
        this.flowTimer = 0;
        const [cx, cy] = this.cellOf(dc);
        this.events.push({ type: 'door', cx, cy, what: 'open', glass: shut.glass });
      }
      const dx = t.x - e.x;
      const dy = t.y - e.y;
      const m = Math.hypot(dx, dy) || 1;
      // Si se queda atrás, corre un poco más.
      const speed = ESCORT.speed * (e.trail.length > 8 ? 1.25 : 1);
      const step = Math.min(m, speed * dt);
      e.x += (dx / m) * step;
      e.y += (dy / m) * step;
      e.moving = true;
      if (m - step < 0.3) {
        e.level = t.l;
      }
    }
  }

  private hurtEscort(e: EscortState, dmg: number): void {
    if (e.state === 'guard') {
      e.hp -= dmg;
      e.hurtTimer = 0.2;
      this.events.push({ type: 'escortHurt', x: e.x, y: e.y, l: e.level });
      // En la base no mueren: quedan heridos hasta el siguiente asalto.
      if (e.hp <= 0) {
        e.hp = 0;
        e.state = 'down';
        this.events.push({ type: 'guardDown', name: SURVIVORS[e.survivor as SurvivorId].name });
      }
      return;
    }
    if (e.state !== 'waiting' && e.state !== 'following') return;
    e.hp -= dmg;
    e.hurtTimer = 0.2;
    this.events.push({ type: 'escortHurt', x: e.x, y: e.y, l: e.level });
    if (e.hp <= 0) {
      e.hp = 0;
      e.state = 'dead';
      this.events.push({ type: 'escortDied', name: SURVIVORS[e.survivor as SurvivorId].name, x: e.x, y: e.y, l: e.level });
    }
  }

  /** El superviviente más cercano a un zombi en su planta. */
  private nearestEscort(z: ZombieState): { e: EscortState; d: number } | null {
    let best: { e: EscortState; d: number } | null = null;
    for (const e of this.escorts) {
      if ((e.state !== 'waiting' && e.state !== 'following' && e.state !== 'guard') || e.riding || e.level !== z.level) continue;
      const d = Math.hypot(e.x - z.x, e.y - z.y);
      if (!best || d < best.d) best = { e, d };
    }
    return best;
  }

  private spawnElite(x: number, y: number, kind: ZombieState['kind'], name: string, level = 0): number {
    this.spawnZombie(x, y, false, kind, level);
    const z = this.zombies[this.zombies.length - 1];
    z.hp = z.maxHp = Math.round(z.maxHp * ELITE_HP);
    z.elite = name;
    return z.id;
  }

  private completeMission(ms: MissionState, p: PlayerState | undefined): void {
    if (ms.done) return;
    ms.done = true;
    const who = p ?? [...this.players.values()].find((q) => q.alive);
    if (who) this.gainXp(who, ms.def.reward.xp);
    this.events.push({ type: 'missionDone', id: ms.def.id, title: ms.def.title, after: ms.def.after });
  }

  /** Al rebuscar algo por primera vez: pistas, objetos de misión y cuentas de «rebusca N». */
  private missionSearch(p: PlayerState, cell: number, o: CellObject): void {
    for (const ms of this.missions) {
      if (ms.clue === cell && !ms.found) this.activate(ms);
      if (ms.found && !ms.done && ms.cell === cell && ms.def.item) (o.contents ??= []).unshift({ id: ms.def.item, n: 1 });
      if (ms.found && !ms.done && ms.def.kind === 'searches' && ms.def.target === o.kind) {
        ms.count++;
        if (ms.count >= (ms.def.n ?? 1)) this.completeMission(ms, p);
      }
    }
  }

  private missionKill(z: ZombieState): void {
    // Lo que llevaba (la llave del sheriff, la nota del atracador) se cae al suelo.
    if (z.carries) this.dropItem({ id: z.carries, n: 1 }, z.x, z.y, z.level);
    // El dueño de la casa llevaba la llave encima.
    if (z.doorKey !== undefined) {
      this.pickups.push({ id: this.nextId++, kind: 'item', item: 'doorKey', door: z.doorKey, amount: 1, x: z.x, y: z.y, level: z.level });
      z.doorKey = undefined;
    }
    for (const ms of this.missions) {
      if (!ms.found || ms.done) continue;
      if (ms.def.kind === 'hunt' && ms.guardId === z.id) this.completeMission(ms, undefined);
      if (ms.def.kind === 'kills' && (ms.def.target === 'any' || ms.def.target === z.kind)) {
        ms.count++;
        if (ms.count >= (ms.def.n ?? 1)) this.completeMission(ms, undefined);
      }
    }
    // El bruto del evento deja una caja de metal con buen botín.
    if (z.id === this.eventEliteId) {
      const cx = Math.floor(z.x);
      const cy = Math.floor(z.y);
      if (!this.objects.has(this.idx(cx, cy, z.level)) && !this.solid(cx, cy, z.level)) this.placeLoot(cx, cy, z.level, 'metalCrate');
    }
  }

  /** Llegar a un sitio, y volver con el objeto de la misión. */
  private updateMissions(): void {
    for (const ms of this.missions) {
      if (!ms.found || ms.done || ms.def.kind !== 'reach') continue;
      for (const p of this.players.values()) {
        if (!p.alive) continue;
        const cx = Math.floor(p.x);
        const cy = Math.floor(p.y);
        const inside = this.placeRects(ms.def).some((r) => cx > r.r.x0 && cx < r.r.x1 && cy > r.r.y0 && cy < r.r.y1);
        if (inside && (ms.def.level === undefined || p.level === ms.def.level)) this.completeMission(ms, p);
      }
    }
  }

  private missionExtract(p: PlayerState): void {
    const carried = this.carried(p);
    for (const ms of this.missions) {
      if (ms.found && !ms.done && ms.def.kind === 'fetch' && carried.some((s) => s.id === ms.def.item)) this.completeMission(ms, p);
    }
  }

  // ---------------------------------------------------------------- eventos

  private setupEvent(entry: Vec): void {
    this.raidEvent = null;
    this.eventMark = null;
    this.eventEliteId = null;
    this.packDone = false;
    if (this.rng.next() >= RAID_EVENT_CHANCE) return;
    const ids = Object.keys(RAID_EVENTS) as RaidEventId[];
    const ev = ids[Math.floor(this.rng.next() * ids.length)];
    this.raidEvent = ev;
    if (ev === 'elite') {
      const s = this.farSpot(entry, 25);
      if (s) this.eventEliteId = this.spawnElite(s.x + 0.5, s.y + 0.5, 'brute', 'Bruto acorazado');
    } else if (ev === 'airdrop') {
      const s = this.farSpot(entry, 20);
      if (s) {
        this.placeLoot(s.x, s.y, 0, 'metalCrate');
        this.eventMark = { x: s.x + 0.5, y: s.y + 0.5 };
      }
    }
    this.events.push({ type: 'raidEvent', text: RAID_EVENTS[ev].text });
  }

  /** Casilla libre en campo abierto, al menos a «min» de la entrada. */
  private farSpot(from: Vec, min: number): Vec | null {
    for (let tries = 0; tries < 400; tries++) {
      const x = this.rng.int(2, this.width - 3);
      const y = this.rng.int(2, this.height - 3);
      if (Math.hypot(x - from.x, y - from.y) < min) continue;
      const t = this.tileAt(x, y, 0);
      if (t !== Tile.Grass && t !== Tile.Asphalt && t !== Tile.Sidewalk && t !== Tile.Dirt) continue;
      if (this.objects.has(this.idx(x, y, 0)) || this.blocks(x, y, 0, 'zombie')) continue;
      return { x, y };
    }
    return null;
  }

  /** La manada llega a los dos minutos, hacia donde estés. */
  private updateEvent(): void {
    if (this.raidEvent !== 'pack' || this.packDone || this.elapsed < 120) return;
    this.packDone = true;
    const target = [...this.players.values()].find((p) => p.alive);
    if (!target) return;
    const s = this.hiddenSpot(target);
    if (!s) return;
    for (let k = 0; k < 7; k++) {
      this.spawnZombie(s.x + this.rng.range(-0.6, 0.6), s.y + this.rng.range(-0.6, 0.6), false, 'runner');
      const z = this.zombies[this.zombies.length - 1];
      z.hunt = true;
      z.tx = target.x;
      z.ty = target.y;
      z.tl = 0;
    }
    this.huntTimer = Math.min(this.huntTimer, 0.25);
    this.events.push({ type: 'raidEvent', text: '¡Llega la manada de corredores!' });
  }

  addPlayer(id: string, loadout: Loadout = DEFAULT_LOADOUT): PlayerState {
    const s = this.raid?.entry ?? this.base?.spawn ?? this.map.home?.spawn ?? { x: this.width / 2, y: this.height / 2 };
    const mods = modsFor(loadout, this.raid !== null);
    const p: PlayerState = {
      id,
      character: loadout.character,
      look: { ...loadout.look },
      mods,
      x: s.x + this.rng.range(-0.3, 0.3),
      y: s.y + this.rng.range(-0.3, 0.3),
      level: 0,
      hp: PLAYER.hp + mods.hp,
      maxHp: PLAYER.hp + mods.hp,
      aimX: s.x + 1,
      aimY: s.y,
      ammo: { pistol: Math.round(AMMO.pistol.start * mods.startAmmo), shotgun: AMMO.shotgun.start, rifle: AMMO.rifle.start, revolver: 0, smg: 0, crossbow: AMMO.crossbow.start },
      inventory: { wood: this.raid ? 0 : 4, metal: 0, parts: 0, fuel: 0, cloth: 0, chemicals: 0 },
      guns: ['pistol'],
      gun: 'pistol',
      melees: [{ weapon: 'bat', dur: 0 }],
      meleeSlot: 0,
      hand: 'gun',
      mag: {},
      reloading: null,
      gunUps: loadout.gunUps ?? {},
      shoveCd: 0,
      fireCd: 0,
      meleeCd: 0,
      alive: true,
      moving: false,
      hurtTimer: 0,
      search: null,
      vehicle: null,
      extract: 0,
      extracted: false,
      bag: null,
      armor: { head: null, body: null },
      regen: { rate: 0, t: 0 },
      boostT: 0,
      using: null,
      searchLatch: false,
      fullCd: 0,
      xp: 0,
    };
    // En una salida, el equipo gratis: riñonera con unas balas, pistola y bate.
    if (this.raid) {
      p.bag = newBag('fanny', mods.carry);
      bagAdd(p.bag, { id: 'ammo', n: RAID.freeAmmo });
      this.syncBag(p);
    }
    this.players.set(id, p);
    return p;
  }

  /** Munición máxima de un arma para este jugador (la policía y la mejora llevan más). */
  ammoMax(p: PlayerState, g: GunId): number {
    // En las salidas, la munición ocupa sitio en la mochila: el límite es el espacio.
    if (p.bag) return 9999;
    return Math.round(AMMO[g].max * p.mods.ammoMax);
  }

  /**
   * Equipo elegido antes de salir (sustituye al de serie). Sin arma de fuego, la
   * pistola; el bate va siempre.
   */
  equipRaid(p: PlayerState, kit: RaidKit): void {
    p.bag = newBag(kit.bag, p.mods.carry);
    bagAdd(p.bag, { id: 'ammo', n: RAID.freeAmmo });
    for (const s of kit.items) bagAdd(p.bag, { ...s });
    p.guns = [kit.gun ?? 'pistol'];
    p.gun = p.guns[0];
    p.melees = [{ weapon: 'bat', dur: 0 }];
    if (kit.melee && kit.melee.weapon !== 'bat') p.melees.push({ ...kit.melee });
    p.meleeSlot = p.melees.length - 1;
    p.armor = { head: kit.head ? { ...kit.head } : null, body: kit.body ? { ...kit.body } : null };
    this.syncBag(p);
  }

  /**
   * Todo lo que lleva encima (mochila, armas en la mano, ropa y la mochila misma),
   * para guardarlo en la base al volver. El bate, la riñonera y la pistola de serie
   * no se cuentan: son gratis.
   */
  carried(p: PlayerState): ItemStack[] {
    if (!p.bag) return [];
    const out = bagStacks(p.bag).map((s) => ({ ...s }));
    // Las balas gratis de la salida no se guardan: se descuentan de lo que traes.
    let free = RAID.freeAmmo;
    for (const s of out) {
      if (s.id !== 'ammo' || free <= 0) continue;
      const k = Math.min(free, s.n);
      s.n -= k;
      free -= k;
    }
    for (let i = out.length - 1; i >= 0; i--) if (out[i].n <= 0) out.splice(i, 1);
    for (const g of p.guns) if (g !== 'pistol') out.push({ id: gunItem(g), n: 1 });
    for (const m of p.melees) if (m.weapon !== 'bat') out.push({ id: meleeItem(m.weapon), n: 1, dur: m.dur });
    if (p.armor.head) out.push({ ...p.armor.head });
    if (p.armor.body) out.push({ ...p.armor.body });
    if (p.bag.kind !== 'fanny') out.push({ id: p.bag.kind, n: 1 });
    return out;
  }

  /** Lo que se salva al morir: lo del bolsillo seguro. */
  pocketOf(p: PlayerState): ItemStack[] {
    return p.bag ? p.bag.pocket.filter((s): s is ItemStack => s !== null).map((s) => ({ ...s })) : [];
  }

  /**
   * La munición y los materiales de la mochila son los que cuentan para disparar o
   * pagar: p.ammo y p.inventory se igualan a lo que hay dentro; si se gastó algo,
   * se quita de la mochila.
   */
  private settleBag(p: PlayerState): void {
    const bag = p.bag;
    if (!bag) return;
    for (const g of AMMO_GUNS) {
      const k = AMMO[g].pickup;
      const have = bagCount(bag, k);
      if (p.ammo[g] < have) bagRemove(bag, k, have - p.ammo[g]);
      p.ammo[g] = bagCount(bag, k);
    }
    for (const r of RESOURCES) {
      const have = bagCount(bag, r);
      if (p.inventory[r] < have) bagRemove(bag, r, have - p.inventory[r]);
      p.inventory[r] = bagCount(bag, r);
    }
  }

  /** Tras meter o sacar cosas de la mochila: munición y materiales, iguales a lo que hay dentro. */
  private syncBag(p: PlayerState): void {
    const bag = p.bag;
    if (!bag) return;
    for (const g of AMMO_GUNS) p.ammo[g] = bagCount(bag, AMMO[g].pickup);
    for (const r of RESOURCES) p.inventory[r] = bagCount(bag, r);
  }

  private bagFull(p: PlayerState): void {
    if (p.fullCd > 0) return;
    p.fullCd = 2.5;
    const heavy = p.bag && bagWeight(p.bag) > bagMaxWeight(p.bag) - 1;
    this.events.push({
      type: 'actionFailed',
      playerId: p.id,
      reason: heavy ? 'Llevas demasiado peso (Tab para soltar algo)' : 'Mochila llena (Tab para ordenarla)',
    });
  }

  /** Lo que le cuesta a este jugador una defensa (al carpintero, menos). */
  costFor(p: PlayerState, kind: BuildKind): Partial<Record<Resource, number>> {
    const out: Partial<Record<Resource, number>> = {};
    for (const [r, n] of Object.entries(BUILDABLES[kind].cost) as [Resource, number][]) {
      out[r] = p.mods.buildCost === 1 ? n : Math.max(1, Math.floor(n * p.mods.buildCost));
    }
    return out;
  }

  /** Carga máxima de una torreta o trampa (más si la cargó la mecánica, o si la carga ella). */
  deviceMax(o: CellObject, p?: PlayerState): number {
    const base = o.kind === 'turret' ? TURRET.maxAmmo : FIRE_TRAP.maxCharges;
    return Math.round(base * Math.max(o.boost ?? 1, p?.mods.deviceAmmo ?? 1));
  }

  /** Segundos de preparación entre oleadas con la dificultad elegida. */
  get prepTime(): number {
    return DIFFICULTY[this.options.difficulty].prepTime;
  }

  /** Zombies que faltan para acabar la oleada (vivos + por aparecer). */
  get waveRemaining(): number {
    return this.toSpawn + (this.bossPending ? 1 : 0) + this.zombies.filter((z) => z.fromWave).length;
  }

  step(dt: number, inputs: ReadonlyMap<string, PlayerInput>): void {
    if (this.phase !== 'prep' && this.phase !== 'wave' && this.phase !== 'raid' && this.phase !== 'horde' && this.phase !== 'home') return;
    this.time += dt;
    const firstEvent = this.events.length;

    for (const p of this.players.values()) {
      const input = inputs.get(p.id);
      if (input) this.updatePlayer(p, input, dt);
    }

    this.flowTimer -= dt;
    if (this.flowTimer <= 0) {
      this.flowTimer = 0.25;
      this.recomputeFlow();
    }
    if (this.raid) {
      this.huntTimer -= dt;
      if (this.huntTimer <= 0) {
        this.huntTimer = 1;
        this.recomputeHuntFlow();
      }
    }

    if (this.raid) this.updateEscorts(dt);
    if (this.assault) this.updateGuards(dt);
    this.updateZombies(dt);
    this.updateSpits(dt);
    this.updateGrenades(dt);
    this.updateTurrets(dt);
    this.updateFireTraps(dt);
    this.separate();
    this.zombies = this.zombies.filter((z) => z.hp > 0);
    this.updatePickups(dt);
    if (this.raid) {
      this.noiseFromEvents(firstEvent);
      this.updateRaid(dt);
      for (const p of this.players.values()) this.settleBag(p);
    } else if (this.phase !== 'home') {
      this.updatePhase(dt);
    } else if (this.assault) {
      this.updateAssault(dt);
    }
  }

  /** En la base principal: sin zombies ni reloj; solo pasear entre los edificios. */
  startHome(): void {
    this.phase = 'home';
  }

  /**
   * Construir en la base fuera de los asaltos: todo el patio vale (sin abrir huecos en la
   * valla) y se pueden usar los planos aprendidos.
   */
  enableHomeBuild(plans: BuildKind[]): void {
    const home = this.map.home;
    if (!home) return;
    this.base = { id: 'home', name: 'Tu base', pros: [], cons: [], zone: { x0: 1, y0: 1, x1: this.width - 2, y1: this.height - 2 }, spawn: home.spawn };
    for (const k of plans) this.unlocked.add(k);
  }

  /**
   * Asalto a la base: un rato para construir defensas (con lo del almacén) y luego oleadas
   * que entran por la puerta y por dos huecos de la valla. Unos van a por ti y otros al
   * almacén a robar. Los supervivientes disparan desde el camino.
   */
  startAssault(n: number, survivors: SurvivorId[], plans: BuildKind[]): void {
    const home = this.map.home;
    if (!home) return;
    const W = this.width;
    const H = this.height;
    this.phase = 'home';
    this.base = { id: 'home', name: 'Tu base', pros: [], cons: [], zone: { x0: 1, y0: 1, x1: W - 2, y1: H - 2 }, spawn: home.spawn };
    for (const k of plans) this.unlocked.add(k);
    // Dos huecos en la valla, a los lados del camino de arriba.
    for (const x of [0, W - 1]) this.objects.delete(this.idx(x, 12, 0));
    const storage = home.plots.find((pl) => pl.building === 'storage');
    const store = storage ? { x: storage.front.x, y: storage.front.y } : { x: W / 2, y: 12 };
    this.assault = {
      stage: 'prep',
      timer: ASSAULT.prep,
      span: ASSAULT.prep,
      wave: 0,
      waves: ASSAULT.waves[Math.min(n, ASSAULT.waves.length - 1)],
      toSpawn: 0,
      spawnT: 0,
      stolen: 0,
      store,
      gates: [{ x: 17.5, y: H - 0.6 }, { x: 18.5, y: H - 0.6 }, { x: 0.6, y: 12.5 }, { x: W - 0.6, y: 12.5 }],
      n,
    };
    this.storeFlow = new FlowField(this.width, this.height, this.map.levels);
    this.storeFlowT = 0;
    // Los supervivientes, repartidos por el camino de arriba.
    survivors.forEach((id, k) => {
      const x = 6 + ((k * 7 + 3) % 25);
      const hp = ASSAULT.guardHp * (SURVIVORS[id].guard?.hp ?? 1);
      this.escorts.push({ id: this.nextId++, survivor: id, x: x + 0.5, y: 12.2 + (k % 2) * 0.8, level: 0, hp, maxHp: hp, state: 'guard', leader: null, trail: [], moving: false, hurtTimer: 0, riding: false, cd: k * 0.2, face: 1 });
    });
  }

  /** Las defensas construidas en la base (para guardarlas al acabar un asalto). */
  builtDefenses(): SavedDefense[] {
    const out: SavedDefense[] = [];
    for (const [i, o] of this.objects) {
      if (!o.built) continue;
      const [x, y, l] = this.cellOf(i);
      if (l !== 0) continue;
      const d: SavedDefense = { x, y, kind: o.kind as BuildKind, hp: Math.max(1, Math.round(o.hp)) };
      if (o.ammo !== undefined) d.ammo = o.ammo;
      if (o.boost !== undefined) d.boost = o.boost;
      out.push(d);
    }
    return out;
  }

  /** Vuelve a poner en la base las defensas guardadas, con la vida que les quedó. */
  placeDefenses(list: readonly SavedDefense[]): void {
    for (const d of list) {
      const def = BUILDABLES[d.kind];
      if (!def || !this.inBounds(d.x, d.y)) continue;
      const i = this.idx(d.x, d.y, 0);
      if (this.objects.has(i) || this.tiles[i] === Tile.Wall || this.tiles[i] === Tile.Void) continue;
      const o: CellObject = { kind: d.kind, hp: Math.min(def.hp, d.hp), maxHp: def.hp, built: true };
      if (d.ammo !== undefined) o.ammo = d.ammo;
      if (d.boost !== undefined) o.boost = d.boost;
      if (d.kind === 'turret') {
        o.aim = Math.PI / 4;
        o.cd = 0;
      }
      if (d.kind === 'fireTrap') o.burn = 0;
      this.objects.set(i, o);
    }
    this.flowTimer = 0;
  }

  private updateAssault(dt: number): void {
    const a = this.assault!;
    if (a.stage === 'won' || a.stage === 'lost') return;
    if (this.players.size > 0 && ![...this.players.values()].some((p) => p.alive)) {
      a.stage = 'lost';
      this.events.push({ type: 'assaultEnd', won: false, stolen: a.stolen });
      return;
    }
    this.storeFlowT -= dt;
    if (this.storeFlowT <= 0 && this.storeFlow) {
      this.storeFlowT = 1;
      this.flowInto(this.storeFlow, [this.idx(Math.floor(a.store.x), Math.floor(a.store.y), 0)]);
    }
    if (a.stage === 'prep') {
      a.timer -= dt;
      if (a.timer > 0) return;
      a.wave++;
      a.stage = 'fight';
      a.toSpawn = ASSAULT.base + ASSAULT.perAssault * a.n + ASSAULT.perWave * (a.wave - 1);
      a.spawnT = 0;
      // Los especiales salen según lo fuerte que sea el asalto.
      this.wave = Math.min(14, 3 + a.n * 3 + a.wave * 2);
      this.events.push({ type: 'assaultWave', wave: a.wave, waves: a.waves });
      return;
    }
    if (a.toSpawn > 0) {
      a.spawnT -= dt;
      if (a.spawnT <= 0) {
        a.spawnT = ASSAULT.spawnEvery;
        const g = this.rng.pick(a.gates);
        this.spawnZombie(g.x + this.rng.range(-0.25, 0.25), g.y + this.rng.range(-0.25, 0.25), true, this.pickKind());
        const z = this.zombies[this.zombies.length - 1];
        z.aggro = true;
        z.thief = z.kind !== 'boss' && this.rng.next() < ASSAULT.thieves;
        a.toSpawn--;
      }
      return;
    }
    if (this.zombies.some((z) => z.fromWave)) return;
    if (a.wave >= a.waves) {
      a.stage = 'won';
      this.events.push({ type: 'assaultEnd', won: true, stolen: a.stolen });
      return;
    }
    a.stage = 'prep';
    a.timer = a.span = ASSAULT.between;
    this.events.push({ type: 'assaultBreak', next: a.wave + 1 });
  }

  /** Los supervivientes disparan al zombi más cercano que ven. */
  private updateGuards(dt: number): void {
    for (const e of this.escorts) {
      e.hurtTimer = Math.max(0, e.hurtTimer - dt);
      if (e.state !== 'guard') continue;
      e.cd = Math.max(0, (e.cd ?? 0) - dt);
      if (e.cd > 0) continue;
      let best: ZombieState | null = null;
      let bd = ASSAULT.guardRange;
      for (const z of this.zombies) {
        if (z.hp <= 0 || z.level !== e.level) continue;
        const d = Math.hypot(z.x - e.x, z.y - e.y);
        if (d < bd && this.lineOfSight(e.level, e.x, e.y, z.x, z.y)) {
          bd = d;
          best = z;
        }
      }
      if (!best) continue;
      e.cd = ASSAULT.guardCd;
      const dx = (best.x - e.x) / (bd || 1);
      const dy = (best.y - e.y) / (bd || 1);
      e.face = dx - dy;
      this.events.push({ type: 'shot', playerId: 'guard', x0: e.x, y0: e.y, x1: best.x, y1: best.y, l: e.level, hit: true });
      this.damageZombie(best, ASSAULT.guardDamage * (SURVIVORS[e.survivor as SurvivorId].guard?.damage ?? 1), dx * 0.3, dy * 0.3, 'other');
    }
  }

  /** Un ladrón: va a la puerta del almacén y, pegado a ella, roba. */
  private thiefMove(z: ZombieState, dt: number, slow: number): void {
    const a = this.assault!;
    const dx = a.store.x - z.x;
    const dy = a.store.y - z.y;
    const dd = Math.hypot(dx, dy);
    if (dd < ASSAULT.stealRange) {
      z.vx = 0;
      z.vy = 0;
      z.attacking = true;
      z.stealT = (z.stealT ?? 0) + dt;
      if (z.stealT >= ASSAULT.steal) {
        z.stealT = 0;
        a.stolen++;
        this.events.push({ type: 'stolen', x: z.x, y: z.y });
      }
      return;
    }
    let mx = dx;
    let my = dy;
    if (this.storeFlow && !(dd < 6 && this.lineOfSight(z.level, z.x, z.y, a.store.x, a.store.y))) {
      const step = this.downhill(this.storeFlow, z);
      if (step) {
        mx = step.x + 0.5 - z.x;
        my = step.y + 0.5 - z.y;
      }
    }
    const m = Math.hypot(mx, my) || 1;
    z.vx = (mx / m) * z.speed * slow;
    z.vy = (my / m) * z.speed * slow;
    z.x += z.vx * dt;
    z.y += z.vy * dt;
    this.resolveCollision(z, z.r);
  }

  /** La casilla vecina más baja de un campo de distancias (null si ninguna baja). */
  private downhill(field: FlowField, z: ZombieState): Vec | null {
    const dist = field.dist;
    const cx = Math.floor(z.x);
    const cy = Math.floor(z.y);
    const l = z.level;
    let best = dist[this.idx(cx, cy, l)];
    let out: Vec | null = null;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        if (ox === 0 && oy === 0) continue;
        const nx = cx + ox;
        const ny = cy + oy;
        if (!this.inBounds(nx, ny)) continue;
        if (ox !== 0 && oy !== 0 && (this.blocks(nx, cy, l, 'zombie') || this.blocks(cx, ny, l, 'zombie'))) continue;
        const nd = dist[this.idx(nx, ny, l)];
        if (nd < best) {
          best = nd;
          out = { x: nx, y: ny };
        }
      }
    }
    return out;
  }

  // ---------------------------------------------------------------- salida

  /** ¿Está en marcha una salida (modo extracción)? */
  get raiding(): boolean {
    return this.raid !== null;
  }

  /** Los ruidos de este paso: disparos, golpes, roturas, explosiones… atraen a los zombies. */
  private noiseFromEvents(from: number): void {
    for (let i = from; i < this.events.length; i++) {
      const e = this.events[i];
      switch (e.type) {
        case 'shot': {
          const p = this.players.get(e.playerId);
          if (p) this.noise(e.x0, e.y0, e.l, NOISE[p.gun]);
          break;
        }
        case 'melee':
          this.noise(e.x, e.y, e.l, NOISE.melee);
          break;
        case 'objectHit':
          this.noise(e.cx + 0.5, e.cy + 0.5, e.l, NOISE.hit * this.quietAt(e.cx + 0.5, e.cy + 0.5, e.l));
          break;
        case 'objectBroken':
          this.noise(e.cx + 0.5, e.cy + 0.5, e.l, NOISE.broken * this.quietAt(e.cx + 0.5, e.cy + 0.5, e.l));
          break;
        case 'explosion':
          this.noise(e.x, e.y, e.l, NOISE.explosion);
          break;
        case 'vehicle':
          if (e.on) {
            const p = this.players.get(e.playerId);
            if (p) this.noise(p.x, p.y, 0, NOISE.car);
          }
          break;
      }
    }
  }

  /** Un ruido: los zombies que lo oyen y no persiguen a nadie van a mirar qué ha sido. */
  noise(x: number, y: number, l: number, r: number): void {
    if (!this.raid) return;
    this.heat += r;
    this.lastNoise = { x, y, l };
    for (const z of this.zombies) {
      if (z.aggro || z.hp <= 0) continue;
      const reach = z.level === l ? r : r * 0.45;
      if (Math.hypot(z.x - x, z.y - y) > reach) continue;
      z.hunt = true;
      z.tx = x + this.rng.range(-1.2, 1.2);
      z.ty = y + this.rng.range(-1.2, 1.2);
      z.tl = l;
      z.searchT = 0;
    }
    this.huntTimer = Math.min(this.huntTimer, 0.25);
  }

  /** ¿Ve este zombie al jugador? De día ve más lejos; de noche, menos; un coche se ve de lejos. */
  private sees(z: ZombieState, p: PlayerState, d: number): boolean {
    if (z.level !== p.level) return false;
    if (d < RAID.closeSense) return true;
    const night = this.phase === 'horde' || this.timer <= RAID.duskAt;
    const range = p.vehicle !== null ? RAID.sightCar : night ? RAID.sightNight : RAID.sightDay;
    if (d > range) return false;
    return this.lineOfSight(z.level, z.x, z.y, p.x, p.y);
  }

  /** Un sitio para que aparezca un zombie sin que lo veas: lejos de todos y fuera de su vista. */
  private hiddenSpot(near?: { x: number; y: number }): Vec | null {
    const cands: Vec[] = [...this.map.zombieSpawns, ...this.map.wanderSpots];
    for (let i = 0; i < 40; i++) {
      const x = this.rng.int(1, this.width - 2);
      const y = this.rng.int(1, this.height - 2);
      if (!this.blocks(x, y, 0, 'zombie') && !this.objects.has(this.idx(x, y, 0))) cands.push({ x: x + 0.5, y: y + 0.5 });
    }
    const alive = [...this.players.values()].filter((p) => p.alive);
    const ok = cands.filter((c) => {
      if (near) {
        const d = Math.hypot(c.x - near.x, c.y - near.y);
        if (d < 10 || d > 28) return false;
      }
      return alive.every((p) => {
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        return d >= 15 && (d > 24 || !this.lineOfSight(0, c.x, c.y, p.x, p.y));
      });
    });
    return ok.length > 0 ? this.rng.pick(ok) : null;
  }

  /** Reloj de la salida: más zombies con el tiempo y con el ruido, anochecer, horda y salidas. */
  private updateRaid(dt: number): void {
    const players = [...this.players.values()];
    const extracted = players.filter((p) => p.extracted).length;
    if (players.length > 0 && !players.some((p) => p.alive)) {
      this.phase = extracted > 0 ? 'won' : 'lost';
      this.events.push({ type: 'gameOver', won: extracted > 0 });
      return;
    }
    this.elapsed += dt;
    this.heat = Math.max(0, this.heat - RAID.heatDecay * dt);
    this.updateMissions();
    this.updateEvent();

    if (this.phase === 'raid') {
      this.timer -= dt;
      // Cada minuto, zombies nuevos y algo peores.
      const minute = Math.floor(this.elapsed / 60);
      if (minute > this.minute) {
        this.minute = minute;
        this.wave = Math.min(6, 1 + minute);
        for (let i = 0; i < (this.zone.crowd?.perMinute ?? RAID.perMinute) && this.zombies.length < RAID.maxZombies; i++) {
          const s = this.hiddenSpot();
          if (s) this.spawnZombie(s.x, s.y, false, this.pickKind());
        }
      }
      // Mucho ruido trae zombies de fuera, que vienen a mirar.
      if (this.heat >= RAID.heatPerSpawn && this.lastNoise) {
        this.heat -= RAID.heatPerSpawn;
        const n = this.lastNoise;
        const s = this.zombies.length < RAID.maxZombies ? this.hiddenSpot(n) : null;
        if (s) {
          this.spawnZombie(s.x, s.y, false, this.pickKind());
          const z = this.zombies[this.zombies.length - 1];
          z.hunt = true;
          z.tx = n.x;
          z.ty = n.y;
          z.tl = n.l;
          this.huntTimer = Math.min(this.huntTimer, 0.25);
        }
      }
      if (!this.duskDone && this.timer <= RAID.duskAt) {
        this.duskDone = true;
        this.events.push({ type: 'dusk' });
      }
      if (this.timer <= 0) {
        this.timer = 0;
        this.phase = 'horde';
        this.wave = 8;
        this.spawnTimer = 0;
        for (const z of this.zombies) z.aggro = true;
        this.events.push({ type: 'hordeStarted' });
      }
    } else {
      // Horda: no para de llegar gente, y todos saben dónde estás.
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0 && this.zombies.length < RAID.hordeMax) {
        this.spawnTimer = RAID.hordeInterval;
        const s = this.hiddenSpot() ?? this.rng.pick(this.map.zombieSpawns);
        const kind = this.rng.next() < 0.45 ? 'runner' : this.pickKind();
        this.spawnZombie(s.x + this.rng.range(-0.3, 0.3), s.y + this.rng.range(-0.3, 0.3), true, kind);
      }
    }

    // Salidas: quedarse dentro el tiempo justo (el coche, además, con gasolina).
    for (const p of players) {
      if (!p.alive) continue;
      const exit = p.level === 0 ? this.raid!.exits.find((e) => Math.hypot(p.x - e.x, p.y - e.y) <= e.r) : undefined;
      if (!exit) {
        p.extract = 0;
        continue;
      }
      if (exit.fuel > 0 && p.inventory.fuel < exit.fuel) {
        if (p.extract === 0) {
          p.extract = -1; // avisa una sola vez mientras sigas dentro
          this.events.push({ type: 'actionFailed', playerId: p.id, reason: `El coche necesita ${exit.fuel} de gasolina` });
        }
        continue;
      }
      p.extract = Math.max(0, p.extract) + dt;
      if (p.extract >= RAID.extractTime) {
        if (exit.fuel > 0) p.inventory.fuel -= exit.fuel;
        if (exit.id === 'vehiculo') this.ownExtracted = true;
        if (p.vehicle !== null) this.leaveVehicle(p);
        this.missionExtract(p);
        // Los que te siguen y están cerca (o van en el coche) se salvan contigo.
        for (const e of this.escorts) {
          if (e.state !== 'following' || e.leader !== p.id) continue;
          if (!e.riding && (e.level !== p.level || Math.hypot(e.x - p.x, e.y - p.y) > ESCORT.saveRange)) continue;
          e.state = 'saved';
          this.events.push({ type: 'rescued', survivor: e.survivor, name: SURVIVORS[e.survivor as SurvivorId].name });
          const ms = this.missions.find((m) => m.def.kind === 'rescue' && m.def.survivor === e.survivor);
          if (ms) this.completeMission(ms, p);
        }
        this.gainXp(p, XP.extract);
        p.extracted = true;
        p.alive = false;
        p.search = null;
        this.events.push({ type: 'extracted', playerId: p.id, exit: exit.label });
      }
    }
  }

  /** Casilla libre de calle cerca de la entrada para aparcar tu vehículo. */
  private parkingSpot(ex: number, ey: number): Vec | null {
    let best: { x: number; y: number; d: number } | null = null;
    const cx0 = Math.floor(ex);
    const cy0 = Math.floor(ey);
    for (let y = cy0 - 7; y <= cy0 + 7; y++) {
      for (let x = cx0 - 7; x <= cx0 + 7; x++) {
        if (!this.inBounds(x, y) || x < 1 || y < 1 || x > this.width - 2 || y > this.height - 2) continue;
        const t = this.tileAt(x, y, 0);
        if (t !== Tile.Asphalt && t !== Tile.Road) continue;
        if (this.blocks(x, y, 0, 'zombie') || this.objects.has(this.idx(x, y, 0))) continue;
        const d = Math.hypot(x + 0.5 - ex, y + 0.5 - ey);
        if (d < 2.5) continue;
        if (!best || d < best.d) best = { x, y, d };
      }
    }
    return best;
  }

  /** ¿Es tu vehículo (el maletero)? */
  isTrunk(cell: number): boolean {
    return this.own !== null && !this.own.wrecked && this.own.cell === cell;
  }

  /** Casillas usadas y totales del maletero. */
  trunkFill(): { used: number; total: number } {
    if (!this.own) return { used: 0, total: 0 };
    return { used: this.objects.get(this.own.cell)?.contents?.length ?? 0, total: OWN_VEHICLES[this.own.id].slots };
  }

  /** Lo que hay en el maletero (para llevarlo a la base al salir en él). */
  trunkContents(): ItemStack[] {
    if (!this.own || this.own.wrecked) return [];
    return (this.objects.get(this.own.cell)?.contents ?? []).map((s) => ({ ...s }));
  }

  /** Mete una pila de la mochila en el maletero (junta con las iguales; lo que no cabe, se queda). */
  private putInto(p: PlayerState, cell: number, row: BagRow, i: number): void {
    if (!this.isTrunk(cell) || !p.bag) return;
    const o = this.objects.get(cell);
    if (!o?.contents) return;
    const [cx, cy, l] = this.cellOf(cell);
    if (l !== p.level || this.distToCell(cx, cy, l, p.x, p.y) > SEARCH_REACH + PLAYER.radius + 0.6) return;
    const list = p.bag[row];
    const s = list[i];
    if (!s) return;
    if (ITEMS[s.id].kind === 'quest') {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Lo de las misiones lo llevas tú encima' });
      return;
    }
    if (p.using && p.using.row === row && p.using.i === i) p.using = null;
    const max = ITEMS[s.id].stack;
    let n = s.n;
    if (s.dur === undefined) {
      for (const t of o.contents) {
        if (n === 0) break;
        if (t.id !== s.id || t.dur !== undefined || t.n >= max) continue;
        const k = Math.min(n, max - t.n);
        t.n += k;
        n -= k;
      }
    }
    const cap = OWN_VEHICLES[this.own!.id].slots;
    while (n > 0 && o.contents.length < cap) {
      const k = Math.min(n, max);
      o.contents.push(s.dur === undefined ? { id: s.id, n: k } : { id: s.id, n: k, dur: s.dur });
      n -= k;
    }
    if (n === s.n) {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'El maletero está lleno' });
      return;
    }
    if (n > 0) s.n = n;
    else list[i] = null;
    this.syncBag(p);
  }

  /** Un zombi que anda cerca (sin perseguirte) va a golpear tu vehículo. */
  private attackOwn(z: ZombieState, dt: number, slow: number): boolean {
    const v = this.own;
    if (!v || v.wrecked || z.level !== 0 || z.aggro) return false;
    const dx = v.x - z.x;
    const dy = v.y - z.y;
    const d = Math.hypot(dx, dy);
    if (d > OWN_VEHICLE_SEEN || (!z.hunt && d > OWN_VEHICLE_SEEN * 0.6)) return false;
    // El propio vehículo tapa su centro: se mira a un punto justo delante, del lado del zombi.
    if (d > 1.4 && !this.lineOfSight(0, z.x, z.y, v.x - (dx / d) * 0.9, v.y - (dy / d) * 0.9)) return false;
    const def = ZOMBIE_KINDS[z.kind];
    if (d <= 0.75 + z.r) {
      z.vx = 0;
      z.vy = 0;
      z.attacking = true;
      if (z.attackCd === 0) {
        z.attackCd = def.attackCooldown;
        const o = this.objects.get(v.cell);
        if (!o) return true;
        o.hp -= def.wallDamage;
        this.events.push({ type: 'ownHit', x: v.x, y: v.y });
        this.noise(v.x, v.y, 0, NOISE.hit);
        if (o.hp <= 0) this.wreckOwn();
      }
      return true;
    }
    const speed = z.speed * 0.8 * slow;
    z.vx = (dx / d) * speed;
    z.vy = (dy / d) * speed;
    z.x += z.vx * dt;
    z.y += z.vy * dt;
    this.resolveCollision(z, z.r);
    return true;
  }

  /** Tu vehículo, destrozado: se pierde lo del maletero y deja de ser salida. */
  private wreckOwn(): void {
    const v = this.own!;
    v.wrecked = true;
    this.objects.set(v.cell, { kind: 'wreck', hp: LOOT.wreck.hp, maxHp: LOOT.wreck.hp, built: false, searched: true });
    if (this.raid) this.raid.exits = this.raid.exits.filter((e) => e.id !== 'vehiculo');
    this.flowTimer = 0;
    this.events.push({ type: 'ownWrecked', label: OWN_VEHICLES[v.id].label, x: v.x, y: v.y });
  }

  /** Salida al punto de salida más cercano (para el aviso de la pantalla). */
  exitInfo(p: PlayerState): { exit: ExitDef; d: number } | null {
    if (!this.raid) return null;
    let best: { exit: ExitDef; d: number } | null = null;
    for (const e of this.raid.exits) {
      const d = Math.hypot(p.x - e.x, p.y - e.y);
      if (!best || d < best.d) best = { exit: e, d };
    }
    return best;
  }

  /** Entradas de la oleada: las que no quedan demasiado lejos de la base (el mapa es grande). */
  private waveSpawns(): Vec[] {
    if (this.assault) return this.assault.gates;
    const b = this.base!.spawn;
    const near = this.map.zombieSpawns.filter((s) => Math.hypot(s.x - b.x, s.y - b.y) <= WAVES.maxSpawnDistance);
    return near.length > 0 ? near : this.map.zombieSpawns;
  }

  private startPrep(): void {
    this.phase = 'prep';
    this.timer = this.prepTime;
    for (const p of this.players.values()) {
      if (p.alive) p.hp = Math.min(p.maxHp, p.hp + PLAYER.healOnPrep * p.mods.heal);
    }
    const wanderers = this.zombies.filter((z) => !z.fromWave).length;
    const wanted = Math.min(WAVES.maxWanderers, WAVES.wanderersBase + Math.floor(this.wave / 2));
    const spots = this.map.wanderSpots.filter((s) => {
      const b = this.base!.spawn;
      return Math.hypot(s.x - b.x, s.y - b.y) > 12;
    });
    for (let i = wanderers; i < wanted && spots.length > 0; i++) {
      // Cada errante en un sitio distinto.
      const s = spots.splice(Math.floor(this.rng.next() * spots.length), 1)[0];
      this.spawnZombie(s.x + this.rng.range(-0.4, 0.4), s.y + this.rng.range(-0.4, 0.4), false);
    }
    if (this.wave > 0) this.respawnLoot();
    this.events.push({ type: 'prepStarted', wave: this.wave });
  }

  /** Cada objeto saqueado vuelve a su sitio a las LOOT_RESPAWN.waves oleadas, si la casilla está libre. */
  private respawnLoot(): void {
    const base = this.base!.spawn;
    const farFromBase = (x: number, y: number) =>
      Math.hypot(x + 0.5 - base.x, y + 0.5 - base.y) >= LOOT_RESPAWN.minDistFromBase;

    for (const [i, d] of this.depleted) {
      if (d.back > this.wave) continue;
      const [cx, cy, l] = this.cellOf(i);
      const o = this.objects.get(i);
      if (o && !o.built && o.kind === d.kind && o.searched) {
        o.searched = false; // vehículo o cofre que se vuelve a llenar
      } else if (!o && !this.occupied(cx, cy, l)) {
        this.placeLoot(cx, cy, l, d.kind);
      } else {
        continue; // ocupado (una defensa, alguien encima): se reintenta en la siguiente pausa
      }
      this.depleted.delete(i);
    }

    // Cajas de munición en sitios nuevos, en campo abierto para no tapar puertas.
    let boxes = 0;
    for (let tries = 0; tries < 200 && boxes < LOOT_RESPAWN.ammoBoxes; tries++) {
      const x = this.rng.int(1, this.width - 2);
      const y = this.rng.int(1, this.height - 2);
      if (!farFromBase(x, y) || this.objects.has(this.idx(x, y, 0)) || this.occupied(x, y, 0)) continue;
      const t = this.tileAt(x, y, 0);
      if (t !== Tile.Grass && t !== Tile.Sidewalk) continue;
      let open = true;
      for (let dy = -1; dy <= 1 && open; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (this.tileAt(x + dx, y + dy, 0) === Tile.Wall) open = false;
        }
      }
      if (!open) continue;
      this.placeLoot(x, y, 0, 'ammoBox');
      boxes++;
    }
    this.flowTimer = 0;
  }

  private placeLoot(x: number, y: number, l: number, kind: LootKind): void {
    const hp = LOOT[kind].hp;
    this.objects.set(this.idx(x, y, l), { kind, hp, maxHp: hp, built: false });
  }

  /** Hay algún jugador o zombie (o un objeto recogible) en esa casilla de esa planta. */
  private occupied(cx: number, cy: number, l: number): boolean {
    const hit = (e: Circle, r: number) =>
      e.level === l && e.x + r > cx && e.x - r < cx + 1 && e.y + r > cy && e.y - r < cy + 1;
    for (const p of this.players.values()) if (p.alive && hit(p, PLAYER.radius)) return true;
    for (const z of this.zombies) if (hit(z, z.r)) return true;
    for (const k of this.pickups) if (hit(k, 0.2)) return true;
    return false;
  }

  private startWave(): void {
    this.wave++;
    this.phase = 'wave';
    this.timer = 0;
    this.waveTotal = Math.max(3, Math.round((WAVES.baseCount + WAVES.countPerWave * this.wave) * DIFFICULTY[this.options.difficulty].waveSize));
    this.toSpawn = this.waveTotal;
    this.spawnTimer = 0;
    this.bossPending = this.wave in BOSS.waves;
    for (const z of this.zombies) z.aggro = true;
    this.events.push({ type: 'waveStarted', wave: this.wave });
  }

  private updatePhase(dt: number): void {
    const anyAlive = [...this.players.values()].some((p) => p.alive);
    if (this.players.size > 0 && !anyAlive) {
      this.phase = 'lost';
      this.events.push({ type: 'gameOver', won: false });
      return;
    }

    if (this.phase === 'prep') {
      this.timer -= dt;
      if (this.timer <= 0) this.startWave();
      return;
    }

    if (this.toSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = Math.max(WAVES.minSpawnInterval, WAVES.spawnInterval - this.wave * 0.04);
        const s = this.rng.pick(this.waveSpawns());
        this.spawnZombie(s.x + this.rng.range(-0.3, 0.3), s.y + this.rng.range(-0.3, 0.3), true, this.pickKind());
        this.toSpawn--;
      }
    }
    if (this.bossPending && this.toSpawn <= Math.floor(this.waveTotal / 2)) {
      this.bossPending = false;
      const s = this.rng.pick(this.waveSpawns());
      this.spawnZombie(s.x, s.y, true, 'boss');
      this.events.push({ type: 'bossSpawned' });
    }
    if (this.toSpawn > 0 || this.bossPending) return;
    if (!this.zombies.some((z) => z.fromWave)) {
      if (this.wave >= FINAL_WAVE) {
        this.phase = 'won';
        this.events.push({ type: 'gameOver', won: true });
      } else {
        this.startPrep();
      }
    }
  }

  // --------------------------------------------------------------- jugador

  private updatePlayer(p: PlayerState, input: PlayerInput, dt: number): void {
    if (!p.alive) return;
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.shoveCd = Math.max(0, p.shoveCd - dt);
    p.meleeCd = Math.max(0, p.meleeCd - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);
    p.fullCd = Math.max(0, p.fullCd - dt);
    p.boostT = Math.max(0, p.boostT - dt);
    if (p.regen.t > 0) {
      const t = Math.min(dt, p.regen.t);
      p.regen.t -= t;
      p.hp = Math.min(p.maxHp, p.hp + p.regen.rate * t);
    }
    if (input.vehicle) this.toggleVehicle(p);
    if (p.vehicle !== null) {
      const v = this.vehicles.find((x) => x.id === p.vehicle);
      if (v) {
        this.drive(p, v, input, dt);
        return;
      }
      p.vehicle = null;
    }

    let mx = input.moveX;
    let my = input.moveY;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    p.moving = len > 0.01;
    const speed = PLAYER.speed * p.mods.speed * this.speedFactor(p);
    p.x += mx * speed * dt;
    p.y += my * speed * dt;
    this.resolveCollision(p, PLAYER.radius, 'player');
    this.pushOutOfVehicles(p, PLAYER.radius);
    this.takeStairs(p);
    this.takePortal(p, my);

    p.aimX = input.aimX;
    p.aimY = input.aimY;
    if (input.inv) this.invOp(p, input.inv);
    if (input.use !== undefined) this.useItem(p, 'quick', input.use);
    if (input.supply) this.useSupply(p, input.supply);
    this.updateUsing(p, dt);

    // Rueda: de la mano el arma de fuego a la de cuerpo a cuerpo y al revés.
    if (input.toggleHand) {
      p.hand = p.hand === 'gun' || p.guns.length === 0 ? 'melee' : 'gun';
      if (p.hand === 'gun') p.fireCd = Math.max(p.fireCd, 0.15);
      else p.meleeCd = Math.max(p.meleeCd, 0.15);
    }
    // Q: siguiente arma de fuego (y a la mano).
    if (input.switchGun && p.guns.length > 0) {
      const owned = GUN_ORDER.filter((g) => p.guns.includes(g));
      const k = owned.indexOf(p.gun);
      if (p.hand === 'gun') p.gun = owned[(k + input.switchGun + owned.length) % owned.length];
      p.hand = 'gun';
      p.fireCd = Math.max(p.fireCd, 0.2);
    }
    // F: siguiente arma de cuerpo a cuerpo (y a la mano).
    if (input.switchMelee && p.melees.length > 0) {
      if (p.hand === 'melee' && p.melees.length > 1) p.meleeSlot = (p.meleeSlot + 1) % p.melees.length;
      p.hand = 'melee';
      p.meleeCd = Math.max(p.meleeCd, 0.2);
    }
    if (input.grenade) this.throwFromBag(p);
    // Clic izquierdo: dispara o golpea según lo que haya en la mano; espacio, golpe rápido siempre.
    const melee = p.hand === 'melee' || p.guns.length === 0;
    const fire = input.shoot && !melee;
    const swing = (input.melee && melee) || (input.shoot && melee);
    // Espacio con el arma de fuego en la mano: empujón con el arma.
    const shove = input.melee && !melee && !input.action;
    if (input.dropMelee) this.dropMelee(p);
    // Recarga: se corta si cambias de arma o de mano.
    if (p.reloading && (p.reloading.gun !== p.gun || melee)) p.reloading = null;
    if (input.reload && !melee) this.startReload(p);
    this.updateReload(p, dt);
    if (input.action) {
      this.applyAction(p, input.action);
    } else if (fire && p.fireCd === 0 && p.reloading && GUNS[p.gun].oneByOne && this.loaded(p, p.gun) > 0) {
      // Escopeta: disparar corta la recarga con los cartuchos que ya lleve.
      p.reloading = null;
      this.shoot(p);
      if (this.loaded(p, p.gun) === 0) this.startReload(p);
    } else if (fire && p.fireCd === 0 && !p.reloading) {
      if (this.loaded(p, p.gun) > 0) {
        this.shoot(p);
        // Cargador vacío y quedan balas: recarga sola.
        if (this.loaded(p, p.gun) === 0) this.startReload(p);
      } else if (p.ammo[ammoGun(p.gun)] > 0) {
        this.startReload(p);
      } else {
        p.fireCd = 0.6;
        const other = p.guns.some((g) => g !== p.gun && p.ammo[ammoGun(g)] > 0);
        this.events.push({
          type: 'actionFailed',
          playerId: p.id,
          reason: other ? 'Sin munición: cambia de arma (Q)' : 'Sin munición: pasa al cuerpo a cuerpo (rueda del ratón)',
        });
      }
    }
    if (swing && p.meleeCd === 0 && !input.action) this.melee(p);
    if (shove && p.shoveCd === 0) this.shove(p);
    // Disparar o golpear corta lo que estuvieras usando (vendarte, comer...).
    if (p.using && (fire || swing || shove)) p.using = null;
    this.updateSearch(p, input.search, dt);
  }

  /** Velocidad a pie: la adrenalina acelera; vendarse o comer frena. */
  speedFactor(p: PlayerState): number {
    let f = 1;
    if (p.boostT > 0) f *= CONSUMABLE.adrenaline.speed;
    if (p.bag) f *= weightSpeed(p.bag);
    if (p.using) f *= 0.5;
    return f;
  }

  private slotRow(p: PlayerState, row: BagRow): (ItemStack | null)[] | null {
    return p.bag ? p.bag[row] : null;
  }

  /**
   * Usar lo que hay en una casilla: consumibles (se tarda un poco, salvo la granada),
   * ropa (te la pones), armas (cambias la de la mano) y mochilas (te cambias de mochila).
   */
  private useItem(p: PlayerState, row: BagRow, i: number): void {
    const list = this.slotRow(p, row);
    const s = list?.[i];
    if (!list || !s || p.vehicle !== null) return;
    const def = ITEMS[s.id];
    switch (def.kind) {
      case 'consumable': {
        if (s.id === 'grenade') {
          this.throwGrenade(p);
          s.n--;
          if (s.n <= 0) list[i] = null;
          return;
        }
        if (p.using) return;
        if (s.id !== 'adrenaline' && p.hp >= p.maxHp && p.regen.t <= 0) {
          this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Tienes la vida llena' });
          return;
        }
        const c = CONSUMABLE[s.id as 'food' | 'fruit' | 'bandage' | 'adrenaline'];
        p.using = { row, i, id: s.id, t: 0, total: s.id === 'bandage' ? c.use / p.mods.medic : c.use };
        return;
      }
      case 'armor': {
        const a = ARMOR[s.id as ArmorId];
        const old = p.armor[a.slot];
        p.armor[a.slot] = { ...s, n: 1 };
        list[i] = old;
        this.events.push({ type: 'itemUsed', playerId: p.id, item: s.id });
        return;
      }
      case 'gun': {
        const g = s.id.slice(4) as GunId;
        const old = p.guns[0];
        p.guns = [g];
        p.gun = g;
        p.fireCd = Math.max(p.fireCd, 0.3);
        list[i] = old ? { id: gunItem(old), n: 1 } : null;
        this.events.push({ type: 'itemUsed', playerId: p.id, item: s.id });
        return;
      }
      case 'melee': {
        const m = s.id.slice(6) as MeleeId;
        const held = p.melees.find((x) => x.weapon !== 'bat');
        const item = { weapon: m, dur: s.dur ?? MELEE[m].durability };
        if (held) {
          p.melees[p.melees.indexOf(held)] = item;
          list[i] = { id: meleeItem(held.weapon), n: 1, dur: held.dur };
        } else {
          p.melees.push(item);
          list[i] = null;
        }
        p.meleeSlot = p.melees.indexOf(item);
        this.events.push({ type: 'itemUsed', playerId: p.id, item: s.id });
        return;
      }
      case 'bag': {
        const bag = p.bag!;
        const kind = s.id as BagId;
        list[i] = null;
        const next = newBag(kind, bag.carry);
        const old = bag.kind;
        // Todo lo de la vieja pasa a la nueva (y la vieja, dentro, si no es la riñonera).
        const all = [...bag.slots, ...bag.quick, ...bag.belt].filter((x): x is ItemStack => x !== null);
        // El bolsillo seguro pasa al de la nueva; lo que no quepa ahí, a la mochila.
        const pocket = bag.pocket.filter((x): x is ItemStack => x !== null);
        pocket.forEach((x, k) => (k < next.pocket.length ? (next.pocket[k] = { ...x }) : all.push(x)));
        const extra: ItemStack[] = old !== 'fanny' ? [{ id: old, n: 1 }] : [];
        let fits = true;
        for (const x of [...all, ...extra]) if (bagAdd(next, { ...x }) > 0) fits = false;
        if (!fits) {
          list[i] = s;
          this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'No cabe todo en esa mochila' });
          return;
        }
        p.bag = next;
        this.events.push({ type: 'itemUsed', playerId: p.id, item: s.id });
        return;
      }
      case 'junk': {
        // Con la habilidad Manitas se desmonta aquí mismo (lleva un rato y hace ruido).
        if (this.raid && p.mods.tinker > 0 && !p.using) {
          p.using = { row, i, id: s.id, t: 0, total: TINKER[p.mods.tinker].time };
          return;
        }
        if (p.using) return;
        this.events.push({ type: 'actionFailed', playerId: p.id, reason: `${def.label}: se desmonta en la base (o aquí, con la habilidad Manitas)` });
        return;
      }
      default:
        this.events.push({ type: 'actionFailed', playerId: p.id, reason: `${def.label}: no se usa así` });
    }
  }

  /** Vendarse, comer o pincharse adrenalina lleva un momento; al acabar hace efecto. */
  private updateUsing(p: PlayerState, dt: number): void {
    const u = p.using;
    if (!u) return;
    const junk = ITEMS[u.id].kind === 'junk';
    // Desmontar hace ruido al empezar y cada segundo.
    if (junk && this.raid && (u.t === 0 || Math.floor(u.t) !== Math.floor(u.t + dt))) this.noise(p.x, p.y, p.level, TINKER[p.mods.tinker].noise);
    u.t += dt;
    if (u.t < u.total) return;
    p.using = null;
    if (u.supply) {
      // Suelto (asalto a la base): del montón sacado del almacén.
      const k = u.id as Supply;
      if ((p.supplies?.[k] ?? 0) <= 0) return;
      p.supplies![k]!--;
    } else {
      const list = this.slotRow(p, u.row);
      const s = list?.[u.i];
      if (!list || !s || s.id !== u.id) return;
      s.n--;
      if (s.n <= 0) list[u.i] = null;
    }
    if (junk) {
      this.finishDismantle(p, u.id);
      return;
    }
    const c = CONSUMABLE[u.id as 'food' | 'fruit' | 'bandage' | 'adrenaline'];
    const heal = c.heal * p.mods.medic;
    if (c.over > 0) {
      p.regen = { rate: heal / c.over, t: c.over };
    } else {
      p.hp = Math.min(p.maxHp, p.hp + heal);
    }
    if ('time' in c) p.boostT = c.time;
    this.events.push({ type: 'itemUsed', playerId: p.id, item: u.id });
  }

  /** Comer, vendarse o adrenalina sin mochila (asalto a la base). */
  private useSupply(p: PlayerState, id: Supply): void {
    if (p.using || p.vehicle !== null || (p.supplies?.[id] ?? 0) <= 0) return;
    if (id !== 'adrenaline' && p.hp >= p.maxHp && p.regen.t <= 0) {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Tienes la vida llena' });
      return;
    }
    const c = CONSUMABLE[id];
    p.using = { row: 'quick', i: -1, id, t: 0, total: id === 'bandage' ? c.use / p.mods.medic : c.use, supply: true };
  }

  /** Desmontar un trasto en la salida: según Manitas, sacas una parte de los materiales. */
  private finishDismantle(p: PlayerState, id: ItemId): void {
    const share = TINKER[p.mods.tinker].share;
    const got: ItemStack[] = [];
    for (const [r, n] of Object.entries(ITEMS[id].parts ?? {}) as [Resource, number][]) {
      const k = Math.floor(n * share + 1e-6);
      if (k > 0) got.push({ id: r, n: k });
    }
    // Al menos algo sale siempre.
    if (got.length === 0) {
      const first = Object.keys(ITEMS[id].parts ?? {})[0] as Resource | undefined;
      if (first) got.push({ id: first, n: 1 });
    }
    // Ojo de chatarrero: algún material más.
    const extra = SKILL_FX.scrapBonus[p.mods.scrap];
    if (extra > 0 && got.length > 0) got[0].n += extra;
    for (const g of got) {
      const left = bagAdd(p.bag!, { ...g });
      if (left > 0) this.dropItem({ id: g.id, n: left }, p.x, p.y, p.level, 0.8);
    }
    this.syncBag(p);
    this.gainXp(p, XP.dismantle);
    this.events.push({ type: 'itemUsed', playerId: p.id, item: id });
  }

  /** Suma experiencia de la salida y lo avisa (el número sale flotando donde pasó). */
  private gainXp(p: PlayerState, n: number, x = p.x, y = p.y, l = p.level): void {
    if (!this.raid || n <= 0) return;
    p.xp += n;
    this.events.push({ type: 'xp', playerId: p.id, n, x, y, l });
  }

  /** Cuánto se oye romper algo ahí: menos si hay cerca alguien con Sigilo. */
  private quietAt(x: number, y: number, l: number): number {
    let q = 1;
    for (const p of this.players.values()) {
      if (p.alive && p.level === l && Math.hypot(p.x - x, p.y - y) < 2.5) q = Math.min(q, p.mods.quiet);
    }
    return q;
  }

/** Clic derecho: lanza una granada del uso rápido o, si no hay, de la mochila. */
  private throwFromBag(p: PlayerState): void {
    if (p.vehicle !== null) return;
    for (const row of ['quick', 'slots', 'belt'] as BagRow[]) {
      const list = this.slotRow(p, row);
      const i = list?.findIndex((s) => s?.id === 'grenade') ?? -1;
      if (!list || i < 0) continue;
      this.throwGrenade(p);
      const s = list[i]!;
      s.n--;
      if (s.n <= 0) list[i] = null;
      return;
    }
    if (!p.bag && (p.grenades ?? 0) > 0) {
      this.throwGrenade(p);
      p.grenades!--;
      return;
    }
    this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'No llevas granadas' });
  }

  private throwGrenade(p: PlayerState): void {
    const g = CONSUMABLE.grenade;
    let dx = p.aimX - p.x;
    let dy = p.aimY - p.y;
    const d = Math.hypot(dx, dy);
    if (d > g.range) {
      dx *= g.range / d;
      dy *= g.range / d;
    }
    // Que no atraviese muros: se queda donde choca.
    let t = 1;
    const steps = Math.ceil(Math.hypot(dx, dy) / 0.1);
    for (let k = 1; k <= steps; k++) {
      const f = k / steps;
      if (this.solidAt(p.x + dx * f, p.y + dy * f, p.level)) {
        t = Math.max(0, (k - 1) / steps);
        break;
      }
    }
    this.grenades.push({
      id: this.nextId++,
      x0: p.x,
      y0: p.y,
      x1: p.x + dx * t,
      y1: p.y + dy * t,
      level: p.level,
      t: 0,
      flight: g.flight,
      fuse: g.fuse,
      owner: p.id,
    });
    this.events.push({ type: 'grenadeThrown', playerId: p.id });
  }

  private updateGrenades(dt: number): void {
    const g = CONSUMABLE.grenade;
    for (const gr of this.grenades) {
      gr.t += dt;
      if (gr.t < gr.fuse) continue;
      this.blast(gr.x1, gr.y1, gr.level, g.radius, g.playerDamage, 60, g.damage, 'player');
    }
    this.grenades = this.grenades.filter((gr) => gr.t < gr.fuse);
  }

  private invOp(p: PlayerState, op: InvOp): void {
    if (!p.bag) return;
    this.settleBag(p);
    if (op.op === 'take') {
      if (op.to !== undefined && op.j !== undefined && op.k >= 0) this.takeTo(p, op.cell, op.k, op.to, op.j);
      else this.takeFrom(p, op.cell, op.k);
      return;
    }
    if (op.op === 'pick') {
      this.pickUp(p, op.id, op.to, op.j);
      return;
    }
    if (op.op === 'put') {
      this.putInto(p, op.cell, op.row, op.i);
      return;
    }
    if (op.op === 'unequip') {
      this.unequip(p, op.what, op.to, op.j);
      return;
    }
    if (op.op === 'use') {
      this.useItem(p, op.row, op.i);
      return;
    }
    const list = p.bag[op.row];
    const s = list[op.i];
    if (!s) return;
    if (p.using && p.using.row === op.row && p.using.i === op.i) p.using = null;
    if (op.op === 'drop') {
      list[op.i] = null;
      this.syncBag(p);
      const { dx, dy } = this.aimDir(p);
      this.dropItem(s, p.x + dx * 0.9, p.y + dy * 0.9, p.level, 0, true);
      return;
    }
    // Mover: a una casilla vacía, juntar con la misma pila o intercambiar.
    const to = p.bag[op.to];
    if (!to || op.j < 0 || op.j >= to.length || (op.to === op.row && op.j === op.i)) return;
    const t = to[op.j];
    if (!rowAccepts(op.to, s.id) || (t && !rowAccepts(op.row, t.id))) {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Ahí solo van cosas de uso rápido' });
      return;
    }
    if (t && t.id === s.id && t.dur === undefined && s.dur === undefined) {
      const k = Math.min(s.n, ITEMS[s.id].stack - t.n);
      t.n += k;
      s.n -= k;
      if (s.n <= 0) list[op.i] = null;
      return;
    }
    to[op.j] = s;
    list[op.i] = t;
  }

  /**
   * Mete una pila en una casilla concreta: vacía, la misma pila (se junta) o, si es
   * otra cosa, se cambian (lo que había sale por out). Devuelve cuántos no entraron.
   */
  private putInSlot(p: PlayerState, s: ItemStack, row: BagRow, j: number, out: (old: ItemStack) => void): number {
    const bag = p.bag!;
    const list = bag[row];
    if (!list || j < 0 || j >= list.length) return s.n;
    if (!rowAccepts(row, s.id)) {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: row === 'belt' ? 'Ahí solo va munición' : 'Ahí solo van cosas de uso rápido' });
      return s.n;
    }
    const t = list[j];
    const def = ITEMS[s.id];
    const spare = bagMaxWeight(bag) - bagWeight(bag) + (t && t.id !== s.id ? WEIGHT[t.id] * t.n : 0);
    const byWeight = Math.max(0, Math.floor(spare / WEIGHT[s.id] + 1e-6));
    if (t && t.id === s.id && t.dur === undefined && s.dur === undefined) {
      const k = Math.min(s.n, def.stack - t.n, byWeight);
      t.n += k;
      if (k < s.n && k === byWeight) this.bagFull(p);
      return s.n - k;
    }
    const k = Math.min(s.n, def.stack, byWeight);
    if (k <= 0) {
      this.bagFull(p);
      return s.n;
    }
    list[j] = { id: s.id, n: k, dur: s.dur };
    if (t) out(t);
    return s.n - k;
  }

  /** Del mueble rebuscado a una casilla. */
  private takeTo(p: PlayerState, cell: number, k: number, row: BagRow, j: number): void {
    const o = this.objects.get(cell);
    const s = o?.contents?.[k];
    if (!o || !s) return;
    const [cx, cy, l] = this.cellOf(cell);
    if (l !== p.level || this.distToCell(cx, cy, l, p.x, p.y) > SEARCH_REACH + PLAYER.radius + 0.6) return;
    const before = s.n;
    s.n = this.putInSlot(p, s, row, j, (old) => o.contents!.push(old));
    if (s.n < before) this.events.push({ type: 'pickup', playerId: p.id, kind: 'item', item: s.id, amount: before - s.n, x: cx + 0.5, y: cy + 0.5, l });
    o.contents = o.contents!.filter((x) => x.n > 0);
    this.syncBag(p);
  }

  /** Coger del suelo (lo que está al alcance): a una casilla o a donde quepa. */
  private pickUp(p: PlayerState, id: number, row?: BagRow, j?: number): void {
    const k = this.pickups.find((x) => x.id === id);
    if (!k || k.level !== p.level || Math.hypot(k.x - p.x, k.y - p.y) > GROUND_REACH) return;
    const s = this.pickupStack(k);
    if (!s) return;
    k.delay = 0;
    if (row === undefined || j === undefined) {
      if (this.collect(p, k)) this.pickups = this.pickups.filter((x) => x !== k);
      return;
    }
    const left = this.putInSlot(p, s, row, j, (old) => this.dropItem(old, k.x, k.y, k.level, 0, true));
    if (left < s.n) this.events.push({ type: 'pickup', playerId: p.id, kind: k.kind, item: s.id, amount: s.n - left, x: k.x, y: k.y, l: k.level });
    k.amount = left;
    if (left <= 0) this.pickups = this.pickups.filter((x) => x !== k);
    this.syncBag(p);
  }

  /** Quitarse algo de la mano o lo puesto y dejarlo en una casilla (o cambiarlo por lo que hay). */
  private unequip(p: PlayerState, what: EquipSlot, row: BagRow, j: number): void {
    const bag = p.bag!;
    const list = bag[row];
    if (!list || j < 0 || j >= list.length || p.vehicle !== null) return;
    const t = list[j];
    // Si en la casilla hay algo que va en ese mismo sitio, es como ponérselo (se cambian).
    const fits = (id: ItemId) =>
      what === 'gun' ? ITEMS[id].kind === 'gun' : what === 'melee' ? ITEMS[id].kind === 'melee' : ITEMS[id].kind === 'armor' && ARMOR[id as ArmorId].slot === what;
    if (t && fits(t.id)) {
      this.useItem(p, row, j);
      return;
    }
    if (t) {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Esa casilla está ocupada' });
      return;
    }
    if (row !== 'slots' && row !== 'pocket') {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Ahí no va' });
      return;
    }
    let s: ItemStack | null = null;
    if (what === 'gun') {
      // Sin arma de fuego no se puede ir: solo se cambia por otra.
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'El arma solo se cambia por otra' });
      return;
    }
    if (what === 'melee') {
      const held = p.melees.find((x) => x.weapon !== 'bat');
      if (held) s = { id: meleeItem(held.weapon), n: 1, dur: held.dur };
    } else {
      const a = p.armor[what];
      if (a) s = { ...a, n: 1 };
    }
    if (!s) return;
    if (bagWeight(bag) + WEIGHT[s.id] > bagMaxWeight(bag) + 1e-6) {
      this.bagFull(p);
      return;
    }
    list[j] = s;
    if (what === 'melee') {
      p.melees = p.melees.filter((x) => x.weapon === 'bat');
      p.meleeSlot = 0;
    } else p.armor[what] = null;
    this.events.push({ type: 'itemUsed', playerId: p.id, item: s.id });
  }

  /** Suelta un objeto al suelo (tarda en poder recogerse, para que no vuelva solo a la mochila). */
  private dropItem(s: ItemStack, x: number, y: number, l: number, delay?: number, manual = false): void {
    const k: PickupState = {
      id: this.nextId++,
      kind: 'item',
      item: s.id,
      dur: s.dur,
      delay: delay || undefined,
      ...(manual ? { manual: true } : {}),
      amount: s.n,
      x: x + this.rng.range(-0.2, 0.2),
      y: y + this.rng.range(-0.2, 0.2),
      level: l,
    };
    this.resolveCollision(k, 0.15);
    this.pickups.push(k);
  }

  /** Coger de un mueble rebuscado (al alcance) la pila k, o todo lo que quepa con k = -1. */
  private takeFrom(p: PlayerState, cell: number, k: number): void {
    const o = this.objects.get(cell);
    if (!o?.contents) return;
    const [cx, cy, l] = this.cellOf(cell);
    if (l !== p.level || this.distToCell(cx, cy, l, p.x, p.y) > SEARCH_REACH + PLAYER.radius + 0.6) return;
    const picks = k < 0 ? o.contents.map((_, j) => j) : [k];
    let full = false;
    for (const j of picks) {
      const s = o.contents[j];
      if (!s) continue;
      const before = s.n;
      s.n = this.giveItem(p, s, true);
      if (s.n < before) {
        this.events.push({ type: 'pickup', playerId: p.id, kind: 'item', item: s.id, amount: before - s.n, x: cx + 0.5, y: cy + 0.5, l });
      }
      if (s.n > 0) full = true;
    }
    o.contents = o.contents.filter((s) => s.n > 0);
    if (full) this.bagFull(p);
  }

  /**
   * Da un objeto al jugador en una salida: las armas van a la mano si la tiene libre;
   * lo demás, a la mochila. Devuelve cuántos no cupieron.
   */
  private giveItem(p: PlayerState, s: ItemStack, quiet = false): number {
    const def = ITEMS[s.id];
    if (def.kind === 'gun') {
      const g = s.id.slice(4) as GunId;
      // Va a la mochila salvo que no lleves ninguna; se cambia con Tab.
      if (!p.guns.length) {
        p.guns = [g];
        p.gun = g;
        this.events.push({ type: 'weaponFound', playerId: p.id, weapon: g });
        return s.n - 1;
      }
    } else if (def.kind === 'melee') {
      const m = s.id.slice(6) as MeleeId;
      if (!p.melees.some((x) => x.weapon !== 'bat')) {
        p.melees.push({ weapon: m, dur: s.dur ?? MELEE[m].durability });
        p.meleeSlot = p.melees.length - 1;
        this.events.push({ type: 'weaponFound', playerId: p.id, weapon: m });
        return s.n - 1;
      }
    } else if (def.kind === 'armor') {
      const slot = ARMOR[s.id as ArmorId].slot;
      if (!p.armor[slot]) {
        p.armor[slot] = { id: s.id, n: 1, dur: s.dur ?? ARMOR[s.id as ArmorId].dur };
        this.events.push({ type: 'itemUsed', playerId: p.id, item: s.id });
        return s.n - 1;
      }
    }
    if (!p.bag) return s.n;
    this.settleBag(p);
    const left = bagAdd(p.bag, { id: s.id, n: s.n, dur: s.dur ?? fullDur(s.id, (m) => MELEE[m].durability) });
    this.syncBag(p);
    if (left > 0 && !quiet) this.bagFull(p);
    return left;
  }

  /** Lo que sale de un objeto rebuscado en una salida (se queda dentro hasta cogerlo). */
  private rollContents(kind: LootKind, p: PlayerState): ItemStack[] {
    const out: ItemStack[] = [];
    const add = (id: ItemId, n: number) => {
      const same = out.find((s) => s.id === id && ITEMS[id].stack > 1);
      if (same) same.n += n;
      else out.push({ id, n, dur: fullDur(id, (m) => MELEE[m].durability) });
    };
    for (const drop of LOOT[kind].drops) {
      if (this.rng.next() > drop.chance) continue;
      const n = this.rng.int(drop.min, drop.max);
      if (isAmmo(drop.kind)) add(drop.kind, n * AMMO[AMMO_GUN[drop.kind]].amount);
      else if (drop.kind !== 'blueprint' && drop.kind !== 'weapon' && drop.kind !== 'item') add(drop.kind, n);
    }
    for (const d of [...(RAID_DROPS[kind] ?? []), ...this.zone.extra]) {
      if (this.rng.next() < d.chance) add(d.item, this.rng.int(d.min, d.max));
    }
    // La llave de la armería: muy de vez en cuando, en cualquier sitio.
    if (this.rng.next() < ARMORY_KEY_CHANCE) add('armoryKey', 1);
    if ((kind === 'chest' && this.rng.next() < CHEST_WEAPON_CHANCE) || kind === 'gunRack') {
      const options: WeaponId[] = [...GUN_ORDER.filter((g) => g !== 'pistol' && !p.guns.includes(g)), 'axe', 'machete', 'crowbar', 'hammer', 'katana'];
      const w = this.rng.pick(options);
      if (w in GUNS) {
        add(gunItem(w as GunId), 1);
        add(AMMO[w as GunId].pickup, AMMO[w as GunId].withGun);
      } else {
        add(meleeItem(w as MeleeId), 1);
      }
    }
    return out;
  }

  /** Vehículo o cofre sin rebuscar al alcance del jugador (el más cercano). */
  searchTarget(p: PlayerState): number | null {
    let best: number | null = null;
    let bestD = SEARCH_REACH + PLAYER.radius;
    const px = Math.floor(p.x);
    const py = Math.floor(p.y);
    for (let cy = py - 1; cy <= py + 1; cy++) {
      for (let cx = px - 1; cx <= px + 1; cx++) {
        if (!this.inBounds(cx, cy)) continue;
        const i = this.idx(cx, cy, p.level);
        const o = this.objects.get(i);
        if (!o || o.built || o.decor || !LOOT[o.kind as LootKind].search) continue;
        // En una salida, lo rebuscado se puede volver a abrir mientras quede algo dentro.
        if (o.searched && !(o.contents && o.contents.length > 0) && !this.isTrunk(i)) continue;
        const d = this.distToCell(cx, cy, p.level, p.x, p.y);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    return best;
  }

  private updateSearch(p: PlayerState, holding: boolean, dt: number): void {
    if (this.phase === 'home') return;
    if (!holding) p.searchLatch = false;
    if (p.searchLatch) return;
    if (!holding) {
      if (p.search) {
        p.search = null;
        this.events.push({ type: 'searchStopped', playerId: p.id });
      }
      return;
    }
    if (p.search?.door) {
      this.updateForce(p, dt);
      return;
    }
    if (p.search) {
      const o = this.objects.get(p.search.cell);
      const [cx, cy, l] = this.cellOf(p.search.cell);
      // Se corta si te alejas, cambias de planta o el objeto ya no está.
      if (!o || (o.searched && !o.contents?.length && !this.isTrunk(p.search.cell)) || l !== p.level || this.distToCell(cx, cy, l, p.x, p.y) > SEARCH_REACH + PLAYER.radius + 0.2) {
        p.search = null;
        this.events.push({ type: 'searchStopped', playerId: p.id });
        return;
      }
      // En una salida, rebuscar hace ruido cada segundo (forzar una caja de metal, mucho).
      const loud = (LOOT[o.kind as LootKind].noise ?? 0) * p.mods.quiet * (o.kind === 'metalCrate' ? p.mods.lockNoise : 1);
      if (this.raid && loud > 0 && !o.searched && Math.floor(p.search.t) !== Math.floor(p.search.t + dt)) this.noise(cx + 0.5, cy + 0.5, l, loud);
      if (this.raid && loud > 0 && !o.searched && p.search.t === 0) this.noise(cx + 0.5, cy + 0.5, l, loud);
      p.search.t += dt;
      if (p.search.t >= p.search.total) {
        p.search = null;
        this.finishSearch(p, cx, cy, o);
      }
      return;
    }
    // Un superviviente esperando a tu lado: te sigue.
    const esc = this.raid ? this.escortNear(p) : null;
    if (esc) {
      esc.state = 'following';
      esc.leader = p.id;
      esc.trail = [];
      p.searchLatch = true;
      this.events.push({ type: 'escortJoin', name: SURVIVORS[esc.survivor as SurvivorId].name });
      return;
    }
    const target = this.searchTarget(p);
    // Una puerta más cerca que lo que haya para rebuscar: se abre, se cierra o se fuerza.
    const door = this.doorTarget(p);
    if (door && (target === null || door.d <= this.targetDist(p, target))) {
      this.useDoor(p, door);
      return;
    }
    if (target === null) return;
    const o = this.objects.get(target)!;
    // Una cerradura: sin su llave en la mochila no se abre.
    const lock = LOCKS[o.kind as LootKind];
    if (lock && (!lock.key || !p.bag || bagCount(p.bag, lock.key) === 0)) {
      p.searchLatch = true;
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: lock.closed });
      return;
    }
    // Ya rebuscado: se abre al momento.
    // Con la palanca en la mano, las cerraduras (cofres, cajas, coches…) se abren antes.
    const pry = this.heldMelee(p).weapon === 'crowbar' && CROWBAR.kinds.includes(o.kind as LootKind) ? CROWBAR.search : 1;
    const pick = o.kind === 'metalCrate' ? p.mods.lockTime : 1;
    const total = o.searched ? 0.05 : (LOOT[o.kind as LootKind].search! / p.mods.search) * pry * pick;
    p.search = { cell: target, t: 0, total };
  }

  /** Distancia del jugador al centro de la casilla de lo que va a rebuscar (para compararla con la de una puerta). */
  targetDist(p: PlayerState, cell: number): number {
    const [cx, cy] = this.cellOf(cell);
    return Math.hypot(cx + 0.5 - p.x, cy + 0.5 - p.y);
  }

  private finishSearch(p: PlayerState, cx: number, cy: number, o: CellObject): void {
    const kind = o.kind as LootKind;
    p.searchLatch = true;
    // Aquí estaba escondida la llave de una puerta.
    if (this.raid && o.doorKey !== undefined) {
      this.giveKey(p, o.doorKey, cx + 0.5, cy + 0.5);
      o.doorKey = undefined;
    }
    // Una cerradura con su llave: se abre. La de la armería se queda puesta; la del calabozo abre todas las celdas.
    const key = LOCKS[kind]?.key;
    if (key) {
      if (p.bag && ITEMS[key].kind === 'key') bagRemove(p.bag, key, 1);
      this.syncBag(p);
      this.objects.delete(this.idx(cx, cy, p.level));
      this.flowTimer = 0;
      this.events.push({ type: 'unlocked', playerId: p.id, cx, cy, l: p.level, kind });
      return;
    }
    // En una salida se abre una ventana con lo que hay y eliges qué coger.
    if (this.raid) {
      if (!o.searched) {
        o.contents = this.rollContents(kind, p);
        this.gainXp(p, kind === 'metalCrate' ? XP.metalCrate : XP.search);
        // Los planos solo salen al rebuscar (nunca al romper), y muy de vez en cuando.
        this.maybeDropBlueprint((p.x + cx + 0.5) / 2, (p.y + cy + 0.5) / 2, p.level);
        this.missionSearch(p, this.idx(cx, cy, p.level), o);
      }
      o.searched = true;
      this.events.push({ type: 'searched', playerId: p.id, cx, cy, l: p.level, kind });
      return;
    }
    o.searched = true;
    this.depleted.set(this.idx(cx, cy, p.level), { kind, back: this.wave + LOOT_RESPAWN.waves });
    this.events.push({ type: 'searched', playerId: p.id, cx, cy, l: p.level, kind });
    // El botín sale junto al jugador para que lo recoja al momento.
    const x = (p.x + cx + 0.5) / 2;
    const y = (p.y + cy + 0.5) / 2;
    this.dropLoot(kind, x, y, p.level);
    this.maybeDropBlueprint(x, y, p.level);
    if (kind === 'chest') this.maybeDropWeapon(p, x, y);
  }

  /** Los cofres pueden tener un arma que el jugador aún no tiene. */
  private maybeDropWeapon(p: PlayerState, x: number, y: number): void {
    if (this.rng.next() >= CHEST_WEAPON_CHANCE) return;
    const options: WeaponId[] = [
      ...GUN_ORDER.filter((g) => !p.guns.includes(g)),
      ...(Object.keys(MELEE) as MeleeId[]).filter((m) => !p.melees.some((it) => it.weapon === m)),
    ];
    if (options.length === 0) return;
    this.dropPickup('weapon', 1, x, y, p.level, undefined, this.rng.pick(options));
  }

  private dropLoot(kind: LootKind, x: number, y: number, l: number): void {
    for (const drop of LOOT[kind].drops) {
      if (this.rng.next() > drop.chance) continue;
      const n = this.rng.int(drop.min, drop.max);
      for (let k = 0; k < n; k++) {
        const amount = isAmmo(drop.kind) ? AMMO[AMMO_GUN[drop.kind]].amount : 1;
        this.dropPickup(drop.kind, amount, x, y, l);
      }
    }
    if (this.raid) {
      for (const d of RAID_DROPS[kind] ?? []) {
        if (this.rng.next() >= d.chance) continue;
        const id = d.item;
        this.dropItem({ id, n: this.rng.int(d.min, d.max), dur: fullDur(id, (m) => MELEE[m].durability) }, x, y, l);
      }
    }
  }

  private aimDir(p: PlayerState): { dx: number; dy: number } {
    const dx = p.aimX - p.x;
    const dy = p.aimY - p.y;
    const d = Math.hypot(dx, dy);
    return d < 1e-4 ? { dx: 1, dy: 0 } : { dx: dx / d, dy: dy / d };
  }

  private shoot(p: PlayerState): void {
    const gun = { ...GUNS[p.gun], damage: gunStats(p.gun, p.gunUps).damage };
    p.fireCd = gun.cooldown;
    p.mag[p.gun] = this.loaded(p, p.gun) - 1;
    p.ammo[ammoGun(p.gun)]--;
    const base = this.aimDir(p);
    for (let n = 0; n < gun.pellets; n++) this.fireBullet(p, gun, Math.atan2(base.dy, base.dx));
  }

  /** Balas en el cargador (nunca más que la munición que lleva; sin poner, lleno). */
  loaded(p: PlayerState, g: GunId): number {
    return Math.max(0, Math.min(p.mag[g] ?? gunStats(g, p.gunUps).mag, p.ammo[ammoGun(g)]));
  }

  /** Empieza a recargar si el cargador no está lleno y quedan balas. */
  private startReload(p: PlayerState, quiet = false): void {
    if (p.reloading || p.guns.length === 0) return;
    const st = gunStats(p.gun, p.gunUps);
    const have = this.loaded(p, p.gun);
    if (have >= st.mag || p.ammo[ammoGun(p.gun)] <= have) return;
    const t = st.reload * p.mods.reload;
    p.reloading = { gun: p.gun, t, total: t };
    if (!quiet) this.events.push({ type: 'reload', playerId: p.id, gun: p.gun, done: false });
  }

  private updateReload(p: PlayerState, dt: number): void {
    const r = p.reloading;
    if (!r) return;
    r.t -= dt;
    if (r.t > 0) return;
    p.reloading = null;
    const st = gunStats(r.gun, p.gunUps);
    if (GUNS[r.gun].oneByOne) {
      // Un cartucho más y, si cabe otro y quedan, a por el siguiente.
      p.mag[r.gun] = Math.min(this.loaded(p, r.gun) + 1, st.mag, p.ammo[ammoGun(r.gun)]);
      this.events.push({ type: 'reload', playerId: p.id, gun: r.gun, done: true });
      this.startReload(p, true);
      return;
    }
    p.mag[r.gun] = Math.min(st.mag, p.ammo[ammoGun(r.gun)]);
    this.events.push({ type: 'reload', playerId: p.id, gun: r.gun, done: true });
  }

  /** Empujón con el arma de fuego: poco daño, aparta a los de delante y los aturde un poco. */
  private shove(p: PlayerState): void {
    p.shoveCd = SHOVE.cooldown;
    const { dx, dy } = this.aimDir(p);
    const lv = Math.max(0, Math.min(3, p.mods.shove));
    const kb = SHOVE.knockback[lv];
    const minDot = Math.cos(SHOVE.arc / 2);
    let hit = false;
    for (const z of this.zombies) {
      if (z.level !== p.level || z.hp <= 0) continue;
      const zx = z.x - p.x;
      const zy = z.y - p.y;
      const d = Math.hypot(zx, zy);
      if (d > SHOVE.range + hitRadius(z)) continue;
      if (d > 0.2 && (zx * dx + zy * dy) / d < minDot) continue;
      if (this.wallBetween(p.level, p.x, p.y, z.x, z.y)) continue;
      // Hacia fuera desde el jugador (no solo hacia donde apunta), en pasos cortos para no atravesar paredes.
      const ux = d > 0.2 ? zx / d : dx;
      const uy = d > 0.2 ? zy / d : dy;
      this.damageZombie(z, SHOVE.damage, 0, 0);
      const big = z.kind === 'boss' || z.kind === 'brute' || z.elite;
      const push = kb * ZOMBIE_KINDS[z.kind].knockback * (big ? 0.35 : 1);
      const steps = Math.ceil(push / 0.25);
      for (let k = 0; k < steps && z.hp > 0; k++) {
        z.x += (ux * push) / steps;
        z.y += (uy * push) / steps;
        this.resolveCollision(z, z.r);
      }
      if (z.hp > 0) z.stun = Math.max(z.stun ?? 0, SHOVE.stun[lv] * (big ? 0.3 : 1));
      hit = true;
    }
    // Con la culata también se revienta un cristal (y se golpea una puerta).
    for (const reach of [0.55, 0.95]) {
      const cx = Math.floor(p.x + dx * reach);
      const cy = Math.floor(p.y + dy * reach);
      if (this.closedDoor(cx, cy, p.level)) {
        this.damageObject(this.idx(cx, cy, p.level), SHOVE.damage);
        hit = true;
        break;
      }
      if (this.solid(cx, cy, p.level)) break;
    }
    this.events.push({ type: 'shove', playerId: p.id, x: p.x, y: p.y, l: p.level, angle: Math.atan2(dy, dx), hit });
  }

  /** Un proyectil instantáneo: se para en muros y objetos; atraviesa hasta gun.pierce zombies. */
  private fireBullet(p: PlayerState, gun: (typeof GUNS)[GunId], aim: number): void {
    const spread = gun.spread * p.mods.aimSpread;
    const a = aim + this.rng.range(-spread, spread);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const ox = p.x + dx * 0.35;
    const oy = p.y + dy * 0.35;

    // Hasta dónde llega: muros de edificios y objetos saqueables la paran;
    // las defensas propias son bajas y las balas pasan por encima.
    let tStop = gun.range;
    let objCell = -1;
    for (let t = 0; t < gun.range; t += 0.05) {
      const cx = Math.floor(ox + dx * t);
      const cy = Math.floor(oy + dy * t);
      if (this.solidAt(ox + dx * t, oy + dy * t, p.level)) {
        tStop = t;
        if (this.closedDoor(cx, cy, p.level)) objCell = this.idx(cx, cy, p.level);
        break;
      }
      const o = this.objects.get(this.idx(cx, cy, p.level));
      if (o && !o.built) {
        tStop = t;
        objCell = this.idx(cx, cy, p.level);
        break;
      }
    }

    // Zombies en la línea, del más cercano al más lejano.
    const hits: { z: ZombieState; t: number }[] = [];
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.level !== p.level) continue;
      const hr = hitRadius(z);
      const r2 = hr * hr;
      const zx = z.x - ox;
      const zy = z.y - oy;
      const t = zx * dx + zy * dy;
      if (t < 0 || t > tStop + hr) continue;
      const perp2 = zx * zx + zy * zy - t * t;
      if (perp2 > r2) continue;
      hits.push({ z, t: Math.max(0, t - Math.sqrt(r2 - perp2)) });
    }
    hits.sort((a, b) => a.t - b.t);
    const struck = hits.slice(0, gun.pierce);
    for (const h of struck) this.damageZombie(h.z, gun.damage * p.mods.aimDamage, dx * 0.12, dy * 0.12);
    const stoppedByZombie = struck.length === gun.pierce && struck.length > 0;
    const endT = stoppedByZombie ? struck[struck.length - 1].t : tStop;
    if (!stoppedByZombie && objCell >= 0) this.damageObject(objCell, gun.damage * 0.5);
    this.events.push({
      type: 'shot',
      playerId: p.id,
      x0: ox,
      y0: oy,
      x1: ox + dx * endT,
      y1: oy + dy * endT,
      l: p.level,
      hit: struck.length > 0 || objCell >= 0,
    });
    // El virote de la ballesta se queda en el suelo, donde paró (a veces se rompe).
    if (p.gun === 'crossbow' && this.rng.next() < BOLT_RECOVER) {
      const t = Math.max(0.3, endT - 0.4);
      const bx = ox + dx * t;
      const by = oy + dy * t;
      if (this.raid) this.dropItem({ id: 'bolts', n: 1 }, bx, by, p.level);
      else this.dropPickup('bolts', 1, bx, by, p.level);
    }
  }

  /** Arma cuerpo a cuerpo que lleva en la mano. */
  heldMelee(p: PlayerState): MeleeItem {
    return p.melees[p.meleeSlot] ?? p.melees[0];
  }

  private melee(p: PlayerState): void {
    const item = this.heldMelee(p);
    const m = MELEE[item.weapon];
    p.meleeCd = m.cooldown;
    const { dx, dy } = this.aimDir(p);
    this.events.push({ type: 'melee', playerId: p.id, x: p.x, y: p.y, l: p.level, angle: Math.atan2(dy, dx), weapon: item.weapon });
    let hit = false;
    const minDot = Math.cos(m.arc / 2);
    for (const z of this.zombies) {
      if (z.level !== p.level) continue;
      const zx = z.x - p.x;
      const zy = z.y - p.y;
      const d = Math.hypot(zx, zy);
      if (d > m.range + hitRadius(z)) continue;
      if (d > 0.2 && (zx * dx + zy * dy) / d < minDot) continue;
      if (this.wallBetween(p.level, p.x, p.y, z.x, z.y)) continue;
      this.damageZombie(z, m.damage * p.mods.strike, dx * m.knockback, dy * m.knockback);
      if (item.weapon === 'hammer' && z.hp > 0) z.stun = z.kind === 'boss' || z.elite ? HAMMER_STUN.boss : HAMMER_STUN.normal;
      hit = true;
    }
    // Golpear lo que haya justo delante (cajas, coches, muebles...).
    for (const reach of [0.55, 0.95]) {
      const cx = Math.floor(p.x + dx * reach);
      const cy = Math.floor(p.y + dy * reach);
      if (!this.inBounds(cx, cy)) break;
      const i = this.idx(cx, cy, p.level);
      if (this.closedDoor(cx, cy, p.level)) {
        this.damageObject(i, m.damage * m.objects * p.mods.strength);
        hit = true;
        break;
      }
      const o = this.objects.get(i);
      if (o && !o.built) {
        this.damageObject(i, m.damage * m.objects * p.mods.strength);
        hit = true;
        break;
      }
      if (this.solid(cx, cy, p.level)) break;
    }
    if (hit) this.wearMelee(p, item);
  }

  /** Cada golpe que acierta desgasta el arma; al llegar a 0 se rompe y vuelves al bate. */
  private wearMelee(p: PlayerState, item: MeleeItem): void {
    if (MELEE[item.weapon].durability === 0) return;
    // Cuidado de armas: a veces el golpe no la gasta.
    if (p.mods.care > 0 && this.rng.next() < p.mods.care) return;
    item.dur--;
    if (item.dur > 0) return;
    p.melees.splice(p.melees.indexOf(item), 1);
    p.meleeSlot = 0;
    this.events.push({ type: 'weaponBroken', playerId: p.id, weapon: item.weapon });
  }

  /** Suelta delante el arma de la mano para que la coja otro (el bate no se suelta). */
  private dropMelee(p: PlayerState): void {
    const item = this.heldMelee(p);
    if (item.weapon === 'bat') {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'El bate no se suelta' });
      return;
    }
    p.melees.splice(p.melees.indexOf(item), 1);
    p.meleeSlot = 0;
    const { dx, dy } = this.aimDir(p);
    this.dropPickup('weapon', 1, p.x + dx * 0.9, p.y + dy * 0.9, p.level, undefined, item.weapon, item.dur);
  }

  /** ¿Hay armas cuerpo a cuerpo gastadas y material para repararlas? */
  private repairableMelees(p: PlayerState): MeleeItem[] {
    return p.melees.filter((it) => {
      const m = MELEE[it.weapon];
      return m.durability > 0 && it.dur < m.durability;
    });
  }

  /** Comprueba si el jugador puede construir o reparar en esa casilla. */
  checkAction(p: PlayerState, a: BuildAction): ActionCheck {
    if (!this.base) return { ok: false, repair: false, reason: this.raid ? 'En una salida no se construye' : 'Sin base' };
    if (!this.inBounds(a.cx, a.cy)) return { ok: false, repair: false, reason: 'Fuera del mapa' };
    const dist = Math.hypot(a.cx + 0.5 - p.x, a.cy + 0.5 - p.y);
    const l = p.level;
    const existing = this.objects.get(this.idx(a.cx, a.cy, l));

    if (a.demolish) {
      if (!existing?.built) return { ok: false, repair: false, reason: 'Ahí no hay ninguna defensa tuya' };
      if (dist > PLAYER.buildRange) return { ok: false, repair: false, reason: 'Demasiado lejos' };
      return { ok: true, repair: false };
    }

    if (existing?.built) {
      const def = BUILDABLES[existing.kind as BuildKind];
      if (dist > PLAYER.buildRange) return { ok: false, repair: true, reason: 'Demasiado lejos' };
      const damaged = existing.hp < existing.maxHp;
      const canRepair = damaged && p.inventory[def.repairWith] >= 1;
      // Las torretas también se recargan con la munición del jugador y las trampas con gasolina.
      const canReload =
        (existing.kind === 'turret' && (existing.ammo ?? 0) < this.deviceMax(existing, p) && p.ammo.pistol > 0) ||
        (existing.kind === 'fireTrap' && (existing.ammo ?? 0) < this.deviceMax(existing, p) && p.inventory.fuel > 0);
      const worn = existing.kind === 'workbench' ? this.repairableMelees(p) : [];
      const canFix = worn.some((it) => canAfford(p.inventory, MELEE[it.weapon].repairCost));
      if (canRepair || canReload || canFix) return { ok: true, repair: true };
      if (existing.kind === 'workbench' && !damaged) {
        return {
          ok: false,
          repair: true,
          reason: worn.length === 0 ? 'Tus armas están en buen estado' : `Reparar cuesta ${costLabel(MELEE[worn[0].weapon].repairCost)}`,
        };
      }
      if (existing.kind === 'fireTrap' && (existing.ammo ?? 0) < this.deviceMax(existing, p) && !damaged) {
        return { ok: false, repair: true, reason: 'Te falta gasolina para cargarla' };
      }
      if (existing.kind === 'turret' && (existing.ammo ?? 0) < this.deviceMax(existing, p) && !damaged) {
        return { ok: false, repair: true, reason: 'No te queda munición para recargarla' };
      }
      if (!damaged) return { ok: false, repair: true, reason: 'No necesita reparación' };
      return { ok: false, repair: true, reason: `Falta ${RESOURCE_LABEL[def.repairWith]}` };
    }

    if (p.vehicle !== null) return { ok: false, repair: false, reason: 'Baja del vehículo para construir' };
    const def = BUILDABLES[a.kind];
    if (!this.unlocked.has(a.kind)) {
      return { ok: false, repair: false, reason: `Te falta el plano: ${def.label.toLowerCase()}` };
    }
    const z = this.base.zone;
    if (a.cx < z.x0 || a.cx > z.x1 || a.cy < z.y0 || a.cy > z.y1) {
      return { ok: false, repair: false, reason: 'Solo se construye dentro de la base' };
    }
    if (existing) return { ok: false, repair: false, reason: 'Casilla ocupada' };
    const tile = this.tileAt(a.cx, a.cy, l);
    if (tile === Tile.Wall) return { ok: false, repair: false, reason: 'Casilla ocupada' };
    if (tile === Tile.Void) return { ok: false, repair: false, reason: 'Ahí no hay suelo' };
    if (tile === Tile.Stairs || tile === Tile.StairUp || tile === Tile.StairDown) {
      return { ok: false, repair: false, reason: 'En la escalera no: construye arriba o abajo de ella' };
    }
    if (dist > PLAYER.buildRange) return { ok: false, repair: false, reason: 'Demasiado lejos' };
    const overlaps = (e: Circle, r: number) =>
      e.level === l && e.x + r > a.cx && e.x - r < a.cx + 1 && e.y + r > a.cy && e.y - r < a.cy + 1;
    for (const pl of this.players.values()) {
      if (pl.alive && overlaps(pl, PLAYER.radius)) return { ok: false, repair: false, reason: 'Hay alguien en medio' };
    }
    for (const zb of this.zombies) {
      if (overlaps(zb, zb.r)) return { ok: false, repair: false, reason: 'Hay un zombie en medio' };
    }
    const missing = (Object.entries(this.costFor(p, a.kind)) as [Resource, number][])
      .filter(([r, n]) => p.inventory[r] < n)
      .map(([r, n]) => `${n - p.inventory[r]} de ${RESOURCE_LABEL[r]}`);
    if (missing.length > 0) return { ok: false, repair: false, reason: `Faltan ${missing.join(' y ')}` };
    return { ok: true, repair: false };
  }

  private applyAction(p: PlayerState, a: BuildAction): void {
    const check = this.checkAction(p, a);
    if (!check.ok) {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: check.reason ?? 'No se puede' });
      return;
    }
    const i = this.idx(a.cx, a.cy, p.level);
    if (a.demolish) {
      this.demolish(p, a.cx, a.cy);
      return;
    }
    if (check.repair) {
      const o = this.objects.get(i)!;
      const def = BUILDABLES[o.kind as BuildKind];
      if (o.hp < o.maxHp && p.inventory[def.repairWith] >= 1) {
        p.inventory[def.repairWith] -= 1;
        o.hp = Math.min(o.maxHp, o.hp + o.maxHp * REPAIR_FRACTION * p.mods.repair);
      }
      if ((o.kind === 'turret' || o.kind === 'fireTrap') && p.mods.deviceAmmo > (o.boost ?? 1)) o.boost = p.mods.deviceAmmo;
      if (o.kind === 'turret' && p.ammo.pistol > 0) {
        const n = Math.min(TURRET.reload, this.deviceMax(o) - (o.ammo ?? 0), p.ammo.pistol);
        o.ammo = (o.ammo ?? 0) + n;
        p.ammo.pistol -= n;
      }
      if (o.kind === 'fireTrap' && p.inventory.fuel > 0) {
        const n = Math.min(FIRE_TRAP.refill, this.deviceMax(o) - (o.ammo ?? 0), p.inventory.fuel);
        o.ammo = (o.ammo ?? 0) + n;
        p.inventory.fuel -= n;
      }
      if (o.kind === 'workbench') {
        // Cada arma gastada se repara entera pagando su coste.
        let fixed = false;
        for (const it of this.repairableMelees(p)) {
          const m = MELEE[it.weapon];
          if (!canAfford(p.inventory, m.repairCost)) continue;
          for (const [r, n] of Object.entries(m.repairCost) as [Resource, number][]) p.inventory[r] -= n;
          it.dur = m.durability;
          fixed = true;
        }
        if (fixed) this.events.push({ type: 'weaponsRepaired', playerId: p.id });
      }
      this.events.push({ type: 'repaired', cx: a.cx, cy: a.cy, l: p.level });
    } else {
      const def = BUILDABLES[a.kind];
      for (const [r, n] of Object.entries(this.costFor(p, a.kind)) as [Resource, number][]) p.inventory[r] -= n;
      const o: CellObject = { kind: a.kind, hp: def.hp, maxHp: def.hp, built: true };
      if ((a.kind === 'turret' || a.kind === 'fireTrap') && p.mods.deviceAmmo > 1) o.boost = p.mods.deviceAmmo;
      if (a.kind === 'turret') {
        o.ammo = Math.round(TURRET.startAmmo * p.mods.deviceAmmo);
        o.aim = Math.PI / 4;
        o.cd = 0;
      }
      if (a.kind === 'fireTrap') {
        o.ammo = Math.round(FIRE_TRAP.startCharges * p.mods.deviceAmmo);
        o.burn = 0;
      }
      this.objects.set(i, o);
      this.flowTimer = 0; // los zombies recalculan su camino
      this.events.push({ type: 'built', playerId: p.id, cx: a.cx, cy: a.cy, l: p.level, kind: a.kind });
    }
  }

  /**
   * Quita una defensa propia. Sin daños devuelve todo el material; dañada, la
   * parte proporcional a su vida. Una torreta devuelve también sus balas.
   */
  private demolish(p: PlayerState, cx: number, cy: number): void {
    const i = this.idx(cx, cy, p.level);
    const o = this.objects.get(i)!;
    const kind = o.kind as BuildKind;
    const fraction = o.hp / o.maxHp;
    for (const [r, n] of Object.entries(this.costFor(p, kind)) as [Resource, number][]) {
      p.inventory[r] += fraction >= 1 ? n : Math.floor(n * fraction);
    }
    if (kind === 'turret' && o.ammo) p.ammo.pistol = Math.min(this.ammoMax(p, 'pistol'), p.ammo.pistol + o.ammo);
    this.objects.delete(i);
    this.flowTimer = 0;
    this.events.push({ type: 'demolished', cx, cy, l: p.level, kind });
  }

  // --------------------------------------------------------------- zombies

  /** Sorteo del tipo de zombie entre los que ya pueden salir en esta oleada. */
  private pickKind(): ZombieKind {
    const kinds = (Object.keys(ZOMBIE_KINDS) as ZombieKind[]).filter(
      (k) => ZOMBIE_KINDS[k].weight > 0 && (ZOMBIE_KINDS[k].fromWave <= this.wave || (this.raid !== null && (this.zone.kinds[k] ?? 0) > 1)),
    );
    // Los especiales ganan peso con las oleadas que llevan saliendo.
    const weight = (k: ZombieKind) => {
      const d = ZOMBIE_KINDS[k];
      const zoneW = this.raid ? (this.zone.kinds[k] ?? 1) : 1;
      return (k === 'walker' ? d.weight : d.weight * (1 + 0.15 * Math.max(0, this.wave - d.fromWave))) * zoneW;
    };
    let roll = this.rng.next() * kinds.reduce((sum, k) => sum + weight(k), 0);
    for (const k of kinds) {
      roll -= weight(k);
      if (roll <= 0) return k;
    }
    return 'walker';
  }

  private spawnZombie(x: number, y: number, fromWave: boolean, kind: ZombieKind = 'walker', level = 0): void {
    const w = Math.max(1, this.wave);
    const def = ZOMBIE_KINDS[kind];
    const vest = this.raid ? this.zone.armored?.[kind] : undefined;
    const hp = Math.round(
      (vest ?? 1) *
      (kind === 'boss' ? bossHp(this.wave) : ZOMBIE.hp * def.hp * (1 + ZOMBIE.hpPerWave * (w - 1))) *
        DIFFICULTY[this.options.difficulty].zombieHp,
    );
    const speed = ZOMBIE.speed + Math.min(ZOMBIE.maxExtraSpeed, w * ZOMBIE.speedPerWave) + this.rng.range(0, 0.25);
    this.zombies.push({
      id: this.nextId++,
      kind,
      r: def.radius,
      specialCd: kind === 'boss' ? BOSS.stompEvery : kind === 'screamer' ? SCREAMER.firstDelay : kind === 'doctor' ? DOCTOR.firstDelay : this.rng.range(0.5, SPITTER.cooldown),
      x,
      y,
      level,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      speed: speed * def.speed,
      attackCd: 0,
      fromWave,
      aggro: fromWave,
      hurtTimer: 0,
      attacking: false,
      trapCd: 0,
      hunt: false,
      tx: x,
      ty: y,
      tl: level,
      searchT: 0,
      lostT: 0,
      ...(vest ? { armored: true } : {}),
    });
  }

  /** Casilla de un punto; pegado a un muro fino (un poco dentro de él), la de al lado más cercana. */
  private walkCell(x: number, y: number, l: number): number {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (!this.solid(cx, cy, l)) return this.idx(cx, cy, l);
    let best = this.idx(cx, cy, l);
    let bd = Infinity;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (!this.inBounds(nx, ny) || this.solid(nx, ny, l)) continue;
      const d = Math.hypot(nx + 0.5 - x, ny + 0.5 - y);
      if (d < bd) {
        bd = d;
        best = this.idx(nx, ny, l);
      }
    }
    return best;
  }

  private recomputeFlow(): void {
    const targets: number[] = [];
    for (const p of this.players.values()) {
      if (p.alive) targets.push(this.walkCell(p.x, p.y, p.level));
    }
    if (targets.length === 0) return;
    this.flowInto(this.flow, targets);
  }

  private flowInto(field: FlowField, targets: number[]): void {
    field.compute(targets, (i) => {
      const t = this.tiles[i];
      if (t === Tile.Wall || t === Tile.Void) return Infinity;
      const door = this.doorCells.get(i);
      if (door && !door.open && !door.broken) return DOORS.flowCost;
      const o = this.objects.get(i);
      if (!o) return 1;
      return o.built ? BUILDABLES[o.kind as BuildKind].flowCost : Infinity;
    }, (i) => this.stairLink(i), (i, j) => {
      const [cx, cy, l] = this.cellOf(i);
      const [nx, ny] = this.cellOf(j);
      return this.stairStep(cx, cy, nx, ny, l);
    });
  }

  /**
   * Para el campo de distancias (que va del jugador hacia fuera): desde (l, c) se llega
   * a la otra planta si alguien en esa otra planta cambiaría de planta al pisar c.
   */
  private stairLink(i: number): number {
    const n = this.width * this.height;
    const l = Math.floor(i / n);
    if (l > 0 && this.tiles[i - n] === Tile.StairUp) return i - n;
    if (l + 1 < this.map.levels && this.tiles[i + n] === Tile.StairDown) return i + n;
    return -1;
  }

  /** Jugador vivo más cercano en esa planta. */
  private nearestPlayer(x: number, y: number, l: number): { p: PlayerState | null; d: number } {
    let best: PlayerState | null = null;
    let bestD = Infinity;
    for (const p of this.players.values()) {
      if (!p.alive || p.level !== l) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { p: best, d: bestD };
  }

  private updateZombies(dt: number): void {
    const dist = this.flow.dist;
    const anyAlive = [...this.players.values()].some((p) => p.alive);
    for (const z of this.zombies) {
      z.attackCd = Math.max(0, z.attackCd - dt);
      z.hurtTimer = Math.max(0, z.hurtTimer - dt);
      z.attacking = false;
      const slow = this.applySpikes(z, dt) ? SPIKES.slow : 1;
      if (z.hp <= 0) continue;
      // Aturdido por el martillo: ni se mueve ni ataca.
      if ((z.stun ?? 0) > 0) {
        z.stun! -= dt;
        z.vx = 0;
        z.vy = 0;
        continue;
      }
      const def = ZOMBIE_KINDS[z.kind];
      z.specialCd = Math.max(0, z.specialCd - dt);
      // Solo ven a quien está en su planta; a los demás los buscan por el campo de distancias.
      const { p, d } = this.nearestPlayer(z.x, z.y, z.level);
      // Ladrones del asalto: al almacén, salvo que te acerques (entonces van a por ti).
      if (z.thief && this.assault) {
        if (p && d < ASSAULT.thiefNotice) z.thief = false;
        else {
          this.thiefMove(z, dt, slow);
          continue;
        }
      }

      if (this.raid) {
        // En una salida te persiguen si te ven; si te pierden, van a buscarte donde te vieron.
        if (p && this.sees(z, p, d)) {
          z.aggro = true;
          z.lostT = 0;
          z.hunt = false;
          z.tx = p.x;
          z.ty = p.y;
          z.tl = p.level;
        } else if (z.aggro && this.phase !== 'horde') {
          z.lostT += dt;
          if (z.lostT > RAID.loseAfter) {
            z.aggro = false;
            z.hunt = true;
            z.searchT = 0;
            this.huntTimer = Math.min(this.huntTimer, 0.25);
          }
        }
        // Un superviviente a la vista (encerrado o siguiéndote) también los atrae.
        if (this.escorts.length > 0) {
          const ne = this.nearestEscort(z);
          if (ne && ne.d < ESCORT.seen && this.lineOfSight(z.level, z.x, z.y, ne.e.x, ne.e.y)) {
            z.aggro = true;
            z.lostT = 0;
            z.hunt = false;
          }
        }
        if (this.own && this.attackOwn(z, dt, slow)) continue;
        if (!z.aggro && z.hunt) {
          this.huntMove(z, dt, slow);
          continue;
        }
      } else if (!z.aggro && p && d < ZOMBIE.aggroRadius) z.aggro = true;
      if (!z.aggro || !anyAlive) {
        // Errante: deambula despacio.
        if (this.rng.next() < dt * 0.5) {
          const a = this.rng.range(0, Math.PI * 2);
          const s = this.rng.next() < 0.4 ? 0 : 0.35;
          z.vx = Math.cos(a) * s;
          z.vy = Math.sin(a) * s;
        }
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        this.resolveCollision(z, z.r);
        this.takeStairs(z);
        continue;
      }

      // El chillón (y el doctor, el jefe del hospital): al verte se para, coge aire y aúlla (si no lo matas antes).
      if (z.kind === 'screamer' || z.kind === 'doctor') {
        const cfg = z.kind === 'doctor' ? DOCTOR : SCREAMER;
        if ((z.scream ?? 0) > 0) {
          z.vx = 0;
          z.vy = 0;
          z.scream = Math.max(0, z.scream! - dt);
          if (z.scream === 0) this.scream(z);
          continue;
        }
        const spotted =
          p &&
          (z.kind === 'doctor'
            ? d < DOCTOR.sight && p.level === z.level && (z.aggro || this.lineOfSight(z.level, z.x, z.y, p.x, p.y))
            : this.raid
              ? this.sees(z, p, d)
              : d < 9 && this.lineOfSight(z.level, z.x, z.y, p.x, p.y));
        if (spotted && z.specialCd === 0) {
          z.scream = cfg.windup;
          z.vx = 0;
          z.vy = 0;
          this.events.push({ type: 'screamStart', id: z.id, x: z.x, y: z.y, l: z.level });
          continue;
        }
      }

      // El jefe pisotea cada cierto tiempo si tiene a alguien cerca.
      if (z.kind === 'boss' && p && z.specialCd === 0 && d < 7) {
        z.specialCd = BOSS.stompEvery;
        this.stomp(z);
      }

      // El escupidor dispara de lejos por encima de todo y se aparta si te acercas.
      let keepAway = false;
      if (z.kind === 'spitter' && p && d <= SPITTER.range) {
        if (z.specialCd === 0) {
          z.specialCd = SPITTER.cooldown;
          this.spits.push({ id: this.nextId++, x0: z.x, y0: z.y, x1: p.x, y1: p.y, level: z.level, t: 0, dur: SPITTER.flight });
        }
        if (d >= SPITTER.keepAway) {
          z.vx = 0;
          z.vy = 0;
          continue;
        }
        keepAway = true;
      }

      // Los supervivientes también son presa: si hay uno más cerca que tú, van a por él.
      const near = (this.raid || this.assault) && this.escorts.length > 0 ? this.nearestEscort(z) : null;
      if (near && !keepAway && near.d < (p ? d : Infinity) && (z.aggro || z.hunt || near.d < 3)) {
        const e = near.e;
        if (near.d <= ZOMBIE.attackRange + ESCORT.radius + (z.r - 0.3) && !this.wallBetween(z.level, z.x, z.y, e.x, e.y)) {
          z.vx = 0;
          z.vy = 0;
          z.attacking = true;
          if (z.kind === 'exploder') {
            this.explode(z);
            continue;
          }
          if (z.attackCd === 0) {
            z.attackCd = def.attackCooldown;
            this.hurtEscort(e, def.damage);
          }
          continue;
        }
        if (near.d < 6 && this.lineOfSight(z.level, z.x, z.y, e.x, e.y)) {
          const m = near.d || 1;
          z.vx = ((e.x - z.x) / m) * z.speed * slow;
          z.vy = ((e.y - z.y) / m) * z.speed * slow;
          z.x += z.vx * dt;
          z.y += z.vy * dt;
          this.resolveCollision(z, z.r);
          continue;
        }
      }

      // Solo muerde si no hay una pared en medio (al otro lado de un tabique sigue buscando camino).
      if (p && !keepAway && d <= ZOMBIE.attackRange + PLAYER.radius + (z.r - 0.3) && !this.wallBetween(z.level, z.x, z.y, p.x, p.y)) {
        z.vx = 0;
        z.vy = 0;
        z.attacking = true;
        if (z.kind === 'exploder') {
          this.explode(z);
          continue;
        }
        if (z.attackCd === 0) {
          z.attackCd = def.attackCooldown;
          this.hurtPlayer(p, def.damage);
        }
        continue;
      }

      if (p && keepAway) {
        const m = d || 1;
        z.vx = ((z.x - p.x) / m) * z.speed * slow;
        z.vy = ((z.y - p.y) / m) * z.speed * slow;
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        this.resolveCollision(z, z.r);
        continue;
      }

      // Si te ve de cerca va derecho; si no, baja por el campo de distancias (escaleras incluidas).
      let tx = p ? p.x : z.x;
      let ty = p ? p.y : z.y;
      let wallCell = -1;
      const l = z.level;
      const zcx = Math.floor(z.x);
      const direct = p && d < 4 && this.lineOfSight(l, z.x, z.y, p.x, p.y) && this.stairStep(zcx, Math.floor(z.y), Math.floor(p.x), Math.floor(p.y), l);
      if (!direct) {
        const cx = Math.floor(z.x);
        const cy = Math.floor(z.y);
        const here = dist[this.idx(cx, cy, l)];
        let best = here;
        let bx = -1;
        let by = -1;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            if (!this.inBounds(nx, ny)) continue;
            if (dx !== 0 && dy !== 0 && (this.blocks(nx, cy, l, 'zombie') || this.blocks(cx, ny, l, 'zombie'))) continue;
            if (!this.stairStep(cx, cy, nx, ny, l)) continue;
            const nd = dist[this.idx(nx, ny, l)];
            if (nd < best) {
              best = nd;
              bx = nx;
              by = ny;
            }
          }
        }
        if (bx >= 0) {
          tx = bx + 0.5;
          ty = by + 0.5;
          const o = this.objects.get(this.idx(bx, by, l));
          if (o?.built && BUILDABLES[o.kind as BuildKind].blocksZombies) wallCell = this.idx(bx, by, l);
          else if (this.closedDoor(bx, by, l)) wallCell = this.idx(bx, by, l);
          // Pegado a una puerta cerrada (ya en su casilla): la aporrea si tiene que cruzarla.
          if (wallCell < 0) wallCell = this.doorCrossed(l, z.x, z.y, tx, ty);
        }
      }

      if (wallCell >= 0) {
        const [wx, wy] = this.cellOf(wallCell);
        // Golpea cuando está pegado a la pieza real (las defensas no llenan la casilla).
        if (this.distToCell(wx, wy, l, z.x, z.y) < z.r + 0.08) {
          z.vx = 0;
          z.vy = 0;
          z.attacking = true;
          if (z.kind === 'exploder') {
            this.explode(z);
            continue;
          }
          if (z.attackCd === 0) {
            z.attackCd = def.attackCooldown;
            const door = this.doorCells.get(wallCell);
            if (door) this.damageDoor(door, wallCell, def.wallDamage, false);
            else this.damageObject(wallCell, def.wallDamage);
          }
          continue;
        }
      }

      const mx = tx - z.x;
      const my = ty - z.y;
      const m = Math.hypot(mx, my) || 1;
      z.vx = (mx / m) * z.speed * slow;
      z.vy = (my / m) * z.speed * slow;
      z.x += z.vx * dt;
      z.y += z.vy * dt;
      this.resolveCollision(z, z.r);
      this.takeStairs(z);
    }
  }

  /** Va a mirar su sitio: derecho si lo ve, si no por el campo de distancias; al llegar, rebusca. */
  private huntMove(z: ZombieState, dt: number, slow: number): void {
    const dx = z.tx - z.x;
    const dy = z.ty - z.y;
    const dd = Math.hypot(dx, dy);
    let mx = 0;
    let my = 0;
    let speed = z.speed * 0.8 * slow;
    if (dd < 1.4 && z.level === z.tl) {
      // Rebusca por la zona dando vueltas.
      z.searchT += dt;
      if (z.searchT > RAID.searchFor) {
        z.hunt = false;
        z.vx = 0;
        z.vy = 0;
        return;
      }
      if (this.rng.next() < dt * 1.2) {
        const a = this.rng.range(0, Math.PI * 2);
        z.tx = z.x + Math.cos(a) * 2;
        z.ty = z.y + Math.sin(a) * 2;
      }
      speed = z.speed * 0.45 * slow;
      mx = dx;
      my = dy;
    } else {
      // Se cansa si tarda mucho en llegar.
      z.searchT += dt * 0.2;
      if (z.searchT > RAID.searchFor) {
        z.hunt = false;
        return;
      }
      if (z.level === z.tl && dd < 10 && this.lineOfSight(z.level, z.x, z.y, z.tx, z.ty)) {
        mx = dx;
        my = dy;
      } else {
        const dist = this.huntFlow.dist;
        const cx = Math.floor(z.x);
        const cy = Math.floor(z.y);
        const l = z.level;
        let best = dist[this.idx(cx, cy, l)];
        let bx = -1;
        let by = -1;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oy === 0) continue;
            const nx = cx + ox;
            const ny = cy + oy;
            if (!this.inBounds(nx, ny)) continue;
            if (ox !== 0 && oy !== 0 && (this.blocks(nx, cy, l, 'zombie') || this.blocks(cx, ny, l, 'zombie'))) continue;
            if (!this.stairStep(cx, cy, nx, ny, l)) continue;
            const nd = dist[this.idx(nx, ny, l)];
            if (nd < best) {
              best = nd;
              bx = nx;
              by = ny;
            }
          }
        }
        if (bx < 0) {
          mx = dx;
          my = dy;
        } else {
          mx = bx + 0.5 - z.x;
          my = by + 0.5 - z.y;
        }
      }
    }
    const m = Math.hypot(mx, my) || 1;
    z.vx = (mx / m) * speed;
    z.vy = (my / m) * speed;
    z.x += z.vx * dt;
    z.y += z.vy * dt;
    this.resolveCollision(z, z.r);
    this.takeStairs(z);
  }

  /** Campo de distancias hacia los sitios que van a mirar los zombies (ruidos, últimas vistas). */
  private recomputeHuntFlow(): void {
    const targets = new Set<number>();
    for (const z of this.zombies) {
      if (!z.hunt || z.aggro) continue;
      const cx = Math.min(this.width - 1, Math.max(0, Math.floor(z.tx)));
      const cy = Math.min(this.height - 1, Math.max(0, Math.floor(z.ty)));
      targets.add(this.idx(cx, cy, z.tl));
    }
    if (targets.size === 0) return;
    this.flowInto(this.huntFlow, [...targets]);
  }

  /** Revienta un explosivo: daña jugadores, defensas y zombies a su alrededor. */
  private explode(z: ZombieState): void {
    const self = z.hp > 0; // reventó al tocar algo (no cuenta como muerte tuya)
    z.hp = 0;
    if (self) this.events.push({ type: 'zombieDied', x: z.x, y: z.y, l: z.level, kind: z.kind, by: 'other' });
    this.blast(z.x, z.y, z.level, EXPLODER.radius, EXPLODER.playerDamage, EXPLODER.objectDamage, EXPLODER.zombieDamage, 'other', z);
  }

  /** Una explosión: daña jugadores, defensas y zombies en el radio (y la oyen de lejos). */
  private blast(x: number, y: number, l: number, r: number, playerDmg: number, objectDmg: number, zombieDmg: number, by: KillSource, except?: ZombieState): void {
    this.events.push({ type: 'explosion', x, y, l, r });
    for (const pl of this.players.values()) {
      if (pl.level === l && Math.hypot(pl.x - x, pl.y - y) < r) this.hurtPlayer(pl, playerDmg);
    }
    this.damageBuiltAround(x, y, l, r, objectDmg);
    for (const o of this.zombies) {
      if (o !== except && o.level === l && Math.hypot(o.x - x, o.y - y) < r) {
        const d = Math.hypot(o.x - x, o.y - y) || 1;
        this.damageZombie(o, zombieDmg, ((o.x - x) / d) * 0.4, ((o.y - y) / d) * 0.4, by);
      }
    }
  }

  /** Aullido del chillón: mucho ruido y corredores que llegan a la carrera hacia él. */
  private scream(z: ZombieState): void {
    const doctor = z.kind === 'doctor';
    const cfg = doctor ? DOCTOR : SCREAMER;
    z.specialCd = cfg.cooldown;
    this.events.push({ type: 'scream', x: z.x, y: z.y, l: z.level, r: cfg.noise, calls: cfg.calls, ...(doctor ? { doctor: true } : {}) });
    this.noise(z.x, z.y, z.level, cfg.noise);
    const room = this.raid ? Math.max(0, RAID.maxZombies + 10 - this.zombies.filter((o) => o.hp > 0).length) : cfg.calls;
    for (let i = 0; i < Math.min(cfg.calls, room); i++) {
      const s = (this.raid ? this.hiddenSpot({ x: z.x, y: z.y }) : null) ?? this.rng.pick(this.raid ? this.map.zombieSpawns : this.waveSpawns());
      this.spawnZombie(s.x + this.rng.range(-0.3, 0.3), s.y + this.rng.range(-0.3, 0.3), !this.raid, 'runner');
      const r = this.zombies[this.zombies.length - 1];
      // Vienen corriendo a donde aulló (y si te ven por el camino, a por ti).
      r.hunt = true;
      r.tx = z.x + this.rng.range(-1.5, 1.5);
      r.ty = z.y + this.rng.range(-1.5, 1.5);
      r.tl = z.level;
      r.searchT = 0;
    }
    this.huntTimer = Math.min(this.huntTimer, 0.25);
  }

  /** Pisotón del jefe: daña defensas y jugadores cercanos y llama a corredores. */
  private stomp(z: ZombieState): void {
    const r = BOSS.stompRadius;
    this.events.push({ type: 'stomp', x: z.x, y: z.y, l: z.level, r });
    this.damageBuiltAround(z.x, z.y, z.level, r, BOSS.stompObjectDamage);
    for (const pl of this.players.values()) {
      if (pl.level === z.level && Math.hypot(pl.x - z.x, pl.y - z.y) < r) this.hurtPlayer(pl, BOSS.stompPlayerDamage);
    }
    for (let i = 0; i < BOSS.calls; i++) {
      const s = this.rng.pick(this.waveSpawns());
      this.spawnZombie(s.x + this.rng.range(-0.3, 0.3), s.y + this.rng.range(-0.3, 0.3), true, 'runner');
    }
  }

  /** Daña las defensas construidas cuyas casillas tocan el círculo. */
  private damageBuiltAround(x: number, y: number, l: number, r: number, dmg: number): void {
    for (let cy = Math.floor(y - r); cy <= Math.floor(y + r); cy++) {
      for (let cx = Math.floor(x - r); cx <= Math.floor(x + r); cx++) {
        if (!this.inBounds(cx, cy) || this.distToCell(cx, cy, l, x, y) > r) continue;
        const i = this.idx(cx, cy, l);
        const o = this.objects.get(i);
        if ((o && (o.built || o.kind === 'barrel')) || this.closedDoor(cx, cy, l)) this.damageObject(i, dmg);
      }
    }
  }

  /** Los escupitajos caen donde estaba el jugador al lanzarlos; se pueden esquivar. */
  private updateSpits(dt: number): void {
    for (const sp of this.spits) {
      sp.t += dt;
      if (sp.t < sp.dur) continue;
      this.events.push({ type: 'acid', x: sp.x1, y: sp.y1, l: sp.level, r: SPITTER.radius });
      for (const pl of this.players.values()) {
        if (pl.level === sp.level && Math.hypot(pl.x - sp.x1, pl.y - sp.y1) < SPITTER.radius) this.hurtPlayer(pl, SPITTER.damage);
      }
      this.damageBuiltAround(sp.x1, sp.y1, sp.level, SPITTER.radius * 0.5, SPITTER.objectDamage);
    }
    this.spits = this.spits.filter((sp) => sp.t < sp.dur);
  }

  /** Daña al zombie si pisa unos pinchos. Devuelve true si está encima. */
  private applySpikes(z: ZombieState, dt: number): boolean {
    z.trapCd = Math.max(0, z.trapCd - dt);
    const i = this.idx(Math.floor(z.x), Math.floor(z.y), z.level);
    const o = this.objects.get(i);
    if (o?.kind !== 'spikes') return false;
    if (z.trapCd === 0) {
      z.trapCd = SPIKES.interval;
      this.damageZombie(z, SPIKES.damage, 0, 0, 'device');
      this.damageObject(i, SPIKES.wear);
    }
    return true;
  }

  // ------------------------------------------------------- trampas de fuego

  /** Se encienden al pisarlas un zombie (gastan una carga) y queman lo que hay encima. */
  private updateFireTraps(dt: number): void {
    for (const [i, o] of this.objects) {
      if (o.kind !== 'fireTrap') continue;
      const [cx, cy, l] = this.cellOf(i);
      const r = FIRE_TRAP.reach;
      const inside = (z: ZombieState) =>
        z.hp > 0 && z.level === l && z.x > cx - r && z.x < cx + 1 + r && z.y > cy - r && z.y < cy + 1 + r;
      if ((o.burn ?? 0) <= 0) {
        o.burn = 0;
        if ((o.ammo ?? 0) <= 0) continue;
        const stepped = this.zombies.some(
          (z) => z.hp > 0 && z.level === l && Math.floor(z.x) === cx && Math.floor(z.y) === cy,
        );
        if (!stepped) continue;
        o.ammo = (o.ammo ?? 0) - 1;
        o.burn = FIRE_TRAP.burnTime;
      }
      o.burn = Math.max(0, (o.burn ?? 0) - dt);
      // Quema a golpes de 0,25 s para no llenar de eventos cada tick.
      o.cd = (o.cd ?? 0) - dt;
      if (o.cd > 0) continue;
      o.cd = 0.25;
      for (const z of this.zombies) if (inside(z)) this.damageZombie(z, FIRE_TRAP.dps * 0.25, 0, 0, 'device');
    }
  }

  // -------------------------------------------------------------- torretas

  private updateTurrets(dt: number): void {
    for (const [i, o] of this.objects) {
      if (o.kind !== 'turret') continue;
      o.cd = Math.max(0, (o.cd ?? 0) - dt);
      const [cx, cy, l] = this.cellOf(i);
      const tx = cx + 0.5;
      const ty = cy + 0.5;
      let target: ZombieState | null = null;
      let best = TURRET.range;
      for (const z of this.zombies) {
        if (z.hp <= 0 || z.level !== l) continue;
        const d = Math.hypot(z.x - tx, z.y - ty);
        // Dispara por encima de las defensas, pero no a través de edificios ni objetos.
        if (d < best && this.clearShot(l, tx, ty, z.x, z.y)) {
          best = d;
          target = z;
        }
      }
      if (!target) continue;
      o.aim = Math.atan2(target.y - ty, target.x - tx);
      if (o.cd > 0 || (o.ammo ?? 0) <= 0) continue;
      o.cd = TURRET.cooldown;
      o.ammo = (o.ammo ?? 0) - 1;
      const dx = Math.cos(o.aim);
      const dy = Math.sin(o.aim);
      this.events.push({
        type: 'shot',
        playerId: 'turret',
        x0: tx + dx * 0.35,
        y0: ty + dy * 0.35,
        x1: target.x,
        y1: target.y,
        l,
        hit: true,
      });
      this.damageZombie(target, TURRET.damage, dx * 0.08, dy * 0.08, 'device');
    }
  }

  /** Línea de tiro que solo cortan los muros de edificios y los objetos saqueables. */
  private clearShot(l: number, x0: number, y0: number, x1: number, y1: number): boolean {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.ceil(d / 0.25);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const cx = Math.floor(x0 + (x1 - x0) * t);
      const cy = Math.floor(y0 + (y1 - y0) * t);
      if (this.solid(cx, cy, l)) return false;
      const o = this.objects.get(this.idx(cx, cy, l));
      if (o && !o.built) return false;
    }
    return true;
  }

  private hurtPlayer(p: PlayerState, dmg: number): void {
    if (!p.alive) return;
    // Conduciendo, los golpes se los lleva el vehículo.
    const v = p.vehicle !== null ? this.vehicles.find((x) => x.id === p.vehicle) : undefined;
    if (v) {
      this.damageVehicle(v, dmg);
      return;
    }
    // La ropa quita parte del daño y se gasta con cada golpe.
    let reduce = 0;
    for (const slot of ['head', 'body'] as const) {
      const a = p.armor[slot];
      if (!a) continue;
      reduce += ARMOR[a.id as ArmorId].reduce;
      a.dur = (a.dur ?? 0) - dmg;
      if (a.dur <= 0) {
        p.armor[slot] = null;
        this.events.push({ type: 'armorBroken', playerId: p.id, item: a.id });
      }
    }
    p.hp -= dmg * (1 - Math.min(0.6, reduce)) * p.mods.hide;
    p.hurtTimer = 0.25;
    // Un golpe corta el vendaje.
    if (p.using?.id === 'bandage') p.using = null;
    this.events.push({ type: 'playerHurt', playerId: p.id });
    if (p.search) {
      p.search = null;
      this.events.push({ type: 'searchStopped', playerId: p.id });
    }
    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      p.moving = false;
      this.events.push({ type: 'playerDied', playerId: p.id });
    }
  }

  private damageZombie(z: ZombieState, dmg: number, kx: number, ky: number, by: KillSource = 'player'): void {
    if (z.hp <= 0) return;
    z.hp -= dmg;
    z.hurtTimer = 0.12;
    z.aggro = true;
    z.lostT = 0;
    z.hunt = false;
    const kb = ZOMBIE_KINDS[z.kind].knockback;
    z.x += kx * kb;
    z.y += ky * kb;
    this.resolveCollision(z, z.r);
    this.events.push({ type: 'zombieHit', x: z.x, y: z.y, l: z.level });
    if (z.hp <= 0) {
      this.kills++;
      if (this.raid) for (const p of this.players.values()) if (p.alive) this.gainXp(p, XP.kill[z.kind], z.x, z.y, z.level);
      this.events.push({ type: 'zombieDied', x: z.x, y: z.y, l: z.level, kind: z.kind, by });
      if (this.raid) this.missionKill(z);
      if (z.kind === 'exploder') this.explode(z);
      if (this.rng.next() < ZOMBIE.ammoDropChance) this.dropPickup('ammo', ZOMBIE.ammoDropAmount, z.x, z.y, z.level);
    }
  }

  private separate(): void {
    const zs = this.zombies;
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i];
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j];
        if (b.level !== a.level) continue;
        const minD = a.r + b.r;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (minD - d) / 2;
        const nx = d2 > 0 ? dx / d : 1;
        const ny = d2 > 0 ? dy / d : 0;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
      // Los zombies no atraviesan a los jugadores (ni a los coches).
      this.pushOutOfVehicles(a, a.r);
      for (const p of this.players.values()) {
        if (!p.alive || p.level !== a.level || p.vehicle !== null) continue;
        const dx = a.x - p.x;
        const dy = a.y - p.y;
        const min = a.r + PLAYER.radius;
        const d = Math.hypot(dx, dy);
        if (d < min && d > 0) {
          a.x = p.x + (dx / d) * min;
          a.y = p.y + (dy / d) * min;
        }
      }
      this.resolveCollision(a, a.r);
    }
  }

  // ------------------------------------------------------ objetos y botín

  private damageObject(i: number, dmg: number): void {
    const door = this.doorCells.get(i);
    if (door && !door.open && !door.broken) {
      this.damageDoor(door, i, dmg, true);
      return;
    }
    const o = this.objects.get(i);
    if (!o) return;
    const [cx, cy, l] = this.cellOf(i);
    this.events.push({ type: 'objectHit', cx, cy, l, kind: o.kind });
    // Vehículos y cofres no se rompen: se rebuscan con E.
    if (!o.built && LOOT[o.kind as LootKind].search) return;
    o.hp -= dmg;
    if (o.hp > 0) return;
    this.objects.delete(i);
    this.flowTimer = 0;
    this.events.push({ type: 'objectBroken', cx, cy, l, kind: o.kind });
    if (o.built) return;
    const kind = o.kind as LootKind;
    // Un bidón revienta: daña todo alrededor y hace estallar los de al lado.
    if (kind === 'barrel') {
      this.blast(cx + 0.5, cy + 0.5, l, BARREL.radius, BARREL.playerDamage, BARREL.objectDamage, BARREL.zombieDamage, 'player');
      if (this.raid) this.noise(cx + 0.5, cy + 0.5, l, 14);
      return;
    }
    // Las cajas de munición sueltas no vuelven: aparecen otras nuevas en cada pausa.
    if (kind !== 'ammoBox') this.depleted.set(i, { kind, back: this.wave + LOOT_RESPAWN.waves });
    this.dropLoot(kind, cx + 0.5, cy + 0.5, l);
  }

  /** Planos que aún pueden salir: sin desbloquear, sin tirar ya y con su oleada alcanzada. */
  availableBlueprints(): BuildKind[] {
    const wave = this.phase === 'prep' ? this.wave + 1 : this.wave;
    const onGround = new Set(this.pickups.filter((k) => k.kind === 'blueprint').map((k) => k.build));
    return (Object.entries(BLUEPRINTS) as [BuildKind, { minWave: number }][])
      .filter(([kind, bp]) => !this.unlocked.has(kind) && !onGround.has(kind) && wave >= bp.minWave)
      .map(([kind]) => kind);
  }

  private maybeDropBlueprint(x: number, y: number, l: number): void {
    const options = this.availableBlueprints();
    if (options.length === 0) return;
    const chance = BLUEPRINT_DROP.chance + BLUEPRINT_DROP.pityStep * this.blueprintMisses;
    if (this.rng.next() >= chance) {
      this.blueprintMisses++;
      return;
    }
    this.blueprintMisses = 0;
    this.dropPickup('blueprint', 1, x, y, l, this.rng.pick(options));
  }

  private dropPickup(
    kind: PickupKind,
    amount: number,
    x: number,
    y: number,
    level: number,
    build?: BuildKind,
    weapon?: WeaponId,
    dur?: number,
  ): void {
    const p: PickupState = {
      id: this.nextId++,
      kind,
      build,
      weapon,
      dur,
      // Un arma soltada tarda en poder recogerse, para que no vuelva a tu mano.
      delay: dur !== undefined ? 1.5 : undefined,
      amount,
      x: x + this.rng.range(-0.45, 0.45),
      y: y + this.rng.range(-0.45, 0.45),
      level,
    };
    // Que no quede dentro de un muro.
    this.resolveCollision(p, 0.15);
    this.pickups.push(p);
  }

  private updatePickups(dt: number): void {
    this.pickups = this.pickups.filter((k) => {
      if (k.delay) {
        k.delay = Math.max(0, k.delay - dt);
        return true;
      }
      const { p, d } = this.nearestPlayer(k.x, k.y, k.level);
      if (!p) return true;
      // Lo soltado a propósito espera a que te alejes; luego se recoge como lo demás.
      if (k.manual) {
        if (d > PLAYER.magnetRadius + 1) k.manual = false;
        return true;
      }
      // La llave de una puerta va al llavero, no a la mochila.
      if (k.door !== undefined) {
        if (d >= PLAYER.pickupRadius) return true;
        this.giveKey(p, k.door, k.x, k.y);
        return false;
      }
      // Con la mochila llena, lo que no cabe se queda en el suelo.
      if (p.bag && k.kind !== 'blueprint' && this.roomFor(p, k) === 0) {
        if (d < PLAYER.pickupRadius) this.bagFull(p);
        return true;
      }
      if (d < PLAYER.pickupRadius) {
        return !this.collect(p, k);
      }
      if (d < PLAYER.magnetRadius) {
        const s = (7 * dt) / d;
        k.x += (p.x - k.x) * s;
        k.y += (p.y - k.y) * s;
      }
      return true;
    });
  }

  /** Lo que se recoge del suelo, como objeto de mochila (null si no va a la mochila). */
  private pickupStack(k: PickupState): ItemStack | null {
    if (k.kind === 'item') return { id: k.item!, n: k.amount, dur: k.dur };
    if (k.kind === 'weapon') {
      const w = k.weapon!;
      return w in GUNS ? { id: gunItem(w as GunId), n: 1 } : { id: meleeItem(w as MeleeId), n: 1, dur: k.dur ?? MELEE[w as MeleeId].durability };
    }
    if (k.kind === 'blueprint') return null;
    return { id: k.kind, n: k.amount };
  }

  /** Cuántos de un recogible le caben (armas y ropa a la mano cuentan como sitio). */
  private roomFor(p: PlayerState, k: PickupState): number {
    const s = this.pickupStack(k);
    if (!s || !p.bag) return k.amount;
    const def = ITEMS[s.id];
    if (def.kind === 'gun' && !p.guns.length) return 1;
    if (def.kind === 'melee' && !p.melees.some((x) => x.weapon !== 'bat')) return 1;
    if (def.kind === 'armor' && !p.armor[ARMOR[s.id as ArmorId].slot]) return 1;
    return bagRoom(p.bag, s);
  }

  /** Recoge algo del suelo. Devuelve true si se lo llevó entero (si no, queda el resto). */
  private collect(p: PlayerState, k: PickupState): boolean {
    if (p.bag && k.kind !== 'blueprint') {
      const s = this.pickupStack(k)!;
      const before = this.events.length;
      const left = this.giveItem(p, s);
      const got = s.n - left;
      // Si fue a la mano (arma o ropa) ya hay aviso; si fue a la mochila, el de recoger.
      const equipped = this.events.slice(before).some((e) => e.type === 'weaponFound' || e.type === 'itemUsed');
      if (got > 0 && !equipped) {
        this.events.push({ type: 'pickup', playerId: p.id, kind: k.kind, item: s.id, amount: got, x: k.x, y: k.y, l: k.level });
      }
      k.amount = left;
      return left <= 0;
    }
    this.collectSiege(p, k);
    return true;
  }

  private collectSiege(p: PlayerState, k: PickupState): void {
    if (k.kind === 'weapon') {
      const w = k.weapon!;
      if (w in GUNS) {
        const g = w as GunId;
        if (!p.guns.includes(g)) {
          p.guns.push(g);
          const src = ammoGun(g);
          p.ammo[src] = Math.min(this.ammoMax(p, src), p.ammo[src] + AMMO[g].withGun);
        }
        p.gun = g;
      } else {
        const weapon = w as MeleeId;
        p.melees.push({ weapon, dur: k.dur ?? MELEE[weapon].durability });
        p.meleeSlot = p.melees.length - 1;
      }
      this.events.push({ type: 'weaponFound', playerId: p.id, weapon: w });
      return;
    }
    if (k.kind === 'blueprint') {
      this.unlocked.add(k.build!);
      this.events.push({ type: 'blueprintFound', playerId: p.id, kind: k.build! });
      return;
    }
    if (isAmmo(k.kind)) {
      const gun = AMMO_GUN[k.kind];
      p.ammo[gun] = Math.min(this.ammoMax(p, gun), p.ammo[gun] + k.amount);
    } else if (k.kind !== 'item') {
      p.inventory[k.kind] += k.amount;
    }
    this.events.push({ type: 'pickup', playerId: p.id, kind: k.kind, amount: k.amount, x: k.x, y: k.y, l: k.level });
  }

  // ------------------------------------------------------------- utilidades

  /** Casilla (x, y) y planta de un índice. */
  cellOf(i: number): [number, number, number] {
    const n = this.width * this.height;
    const l = Math.floor(i / n);
    const r = i - l * n;
    const cx = r % this.width;
    return [cx, (r - cx) / this.width, l];
  }

  idx(cx: number, cy: number, l: number): number {
    return l * this.width * this.height + cy * this.width + cx;
  }

  inBounds(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < this.width && cy < this.height;
  }

  tileAt(cx: number, cy: number, l: number): number {
    return this.tiles[this.idx(cx, cy, l)];
  }

  /** Pared de edificio o vacío de una planta alta: nada pasa ni se ve a través. */
  solid(cx: number, cy: number, l: number): boolean {
    if (!this.inBounds(cx, cy)) return true;
    const t = this.tileAt(cx, cy, l);
    return t === Tile.Wall || t === Tile.Void;
  }

  /** ¿La casilla frena a este tipo de entidad? (Algo ocupa al menos parte de ella.) */
  blocks(cx: number, cy: number, l: number, mover: Mover): boolean {
    if (this.solid(cx, cy, l)) return true;
    if (this.closedDoor(cx, cy, l)) return true;
    const i = this.idx(cx, cy, l);
    const o = this.objects.get(i);
    if (!o) return false;
    if (!o.built) return true;
    const def = BUILDABLES[o.kind as BuildKind];
    return mover === 'player' ? def.blocksPlayers : def.blocksZombies;
  }

  /** ¿Una defensa en (cx, cy) se uniría con lo que hay en esta casilla vecina? */
  private connectsTo(cx: number, cy: number, l: number): boolean {
    if (!this.inBounds(cx, cy)) return false;
    if (this.tileAt(cx, cy, l) === Tile.Wall) return true;
    const o = this.objects.get(this.idx(cx, cy, l));
    return !!o?.built && BUILDABLES[o.kind as BuildKind].connects;
  }

  /**
   * Con qué vecinos se une la defensa de esta casilla (bits de Conn).
   * Se usa igual para la colisión y para el dibujo, así lo que ves es lo que choca.
   * Con `asKind` se calcula para una defensa que aún no existe (vista previa).
   */
  connections(cx: number, cy: number, l: number, asKind?: BuildKind): number {
    const kind = asKind ?? (this.objects.get(this.idx(cx, cy, l))?.kind as BuildKind | undefined);
    if (!kind || !BUILDABLES[kind]?.connects) return 0;
    let m = 0;
    if (this.connectsTo(cx, cy - 1, l)) m |= Conn.N;
    if (this.connectsTo(cx + 1, cy, l)) m |= Conn.E;
    if (this.connectsTo(cx, cy + 1, l)) m |= Conn.S;
    if (this.connectsTo(cx - 1, cy, l)) m |= Conn.W;
    return m;
  }

  /** Las puertas se orientan según sus vecinos: a lo largo de x salvo que solo haya vecinos en y. */
  doorAxis(mask: number): 'x' | 'y' {
    const alongX = (mask & (Conn.E | Conn.W)) !== 0;
    const alongY = (mask & (Conn.N | Conn.S)) !== 0;
    return alongY && !alongX ? 'y' : 'x';
  }

  /** Uniones de cada muro con sus vecinos (bits de Conn), calculadas una vez por casilla. */
  private wallMasks: Uint8Array | null = null;

  /**
   * Los muros de los edificios son finos (un cuarto de casilla) y van por el centro de la
   * casilla, unidos con los muros vecinos. Un hueco de una o dos casillas en un tramo recto
   * (una puerta) también une, para que el muro llegue hasta el marco.
   */
  private gateCells: Set<number> | null = null;

  wallMask(cx: number, cy: number, l: number): number {
    if (!this.wallMasks) this.wallMasks = new Uint8Array(this.width * this.height * this.map.levels).fill(255);
    const i = this.idx(cx, cy, l);
    if (this.wallMasks[i] !== 255) return this.wallMasks[i];
    const wall = (x: number, y: number) => this.inBounds(x, y) && this.tileAt(x, y, l) === Tile.Wall;
    const open = (x: number, y: number) => this.inBounds(x, y) && this.tileAt(x, y, l) === Tile.Floor;
    // Hueco recto: (dx, dy) es suelo y después vuelve el muro (a 1 o 2 casillas), con muro detrás de mí.
    const gap = (dx: number, dy: number) =>
      wall(cx - dx, cy - dy) && open(cx + dx, cy + dy) && (wall(cx + 2 * dx, cy + 2 * dy) || (open(cx + 2 * dx, cy + 2 * dy) && wall(cx + 3 * dx, cy + 3 * dy)));
    // Una reja o una puerta blindada al lado: el muro llega hasta ella (sin hueco).
    if (!this.gateCells) this.gateCells = new Set(this.map.objects.filter((o) => o.kind === 'cellBars' || o.kind === 'armoryDoor').map((o) => this.idx(o.x, o.y, o.l)));
    const gate = (x: number, y: number) => this.inBounds(x, y) && this.gateCells!.has(this.idx(x, y, l));
    let m = 0;
    if (wall(cx, cy - 1) || gap(0, -1) || gate(cx, cy - 1)) m |= Conn.N;
    if (wall(cx + 1, cy) || gap(1, 0) || gate(cx + 1, cy)) m |= Conn.E;
    if (wall(cx, cy + 1) || gap(0, 1) || gate(cx, cy + 1)) m |= Conn.S;
    if (wall(cx - 1, cy) || gap(-1, 0) || gate(cx - 1, cy)) m |= Conn.W;
    this.wallMasks[i] = m;
    return m;
  }

  /** ¿Es un muro fino (de edificio) y no una pared en ruinas? */
  thinWall(cx: number, cy: number, l: number): boolean {
    return this.inBounds(cx, cy) && this.tileAt(cx, cy, l) === Tile.Wall && this.map.wallStyle[this.idx(cx, cy, l)] !== RUIN_STYLE;
  }

  /** ¿El punto (x, y) choca con un muro? (Los muros finos solo ocupan su tabique.) */
  solidAt(x: number, y: number, l: number): boolean {
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    const door = this.closedDoor(cx, cy, l);
    if (door) {
      const [[u0, v0, u1, v1]] = door.axis === 'x' ? DOOR_X : DOOR_Y;
      const u = x - cx;
      const v = y - cy;
      return u >= u0 && u <= u1 && v >= v0 && v <= v1;
    }
    if (!this.solid(cx, cy, l)) return false;
    const u = x - cx;
    const v = y - cy;
    if (!this.thinWall(cx, cy, l)) {
      const o = this.objects.get(this.idx(cx, cy, l));
      const boxes = o && !o.built ? this.furnitureBoxes(cx, cy, l, o.kind as LootKind) : null;
      return !boxes || boxes.some(([u0, v0, u1, v1]) => u >= u0 && u <= u1 && v >= v0 && v <= v1);
    }
    return wallBoxes(this.wallMask(cx, cy, l)).some(([u0, v0, u1, v1]) => u >= u0 && u <= u1 && v >= v0 && v <= v1);
  }

  /** Cajas (en coordenadas de la casilla, 0..1) que ocupa lo que hay en ella. */
  private cellBoxes(cx: number, cy: number, l: number): Box[] {
    if (!this.inBounds(cx, cy)) return FULL;
    if (this.thinWall(cx, cy, l)) return wallBoxes(this.wallMask(cx, cy, l));
    const door = this.closedDoor(cx, cy, l);
    if (door) return door.axis === 'x' ? DOOR_X : DOOR_Y;
    const o = this.objects.get(this.idx(cx, cy, l));
    if (!o) return FULL;
    if (!o.built) return this.furnitureBoxes(cx, cy, l, o.kind as LootKind) ?? FULL;
    const def = BUILDABLES[o.kind as BuildKind];
    const a = def.inset;
    const b = 1 - a;
    if (o.kind === 'door') {
      return this.doorAxis(this.connections(cx, cy, l)) === 'x' ? [[0, a, 1, b]] : [[a, 0, b, 1]];
    }
    const boxes: Box[] = [[a, a, b, b]];
    const m = this.connections(cx, cy, l);
    if (m & Conn.N) boxes.push([a, 0, b, a]);
    if (m & Conn.S) boxes.push([a, b, b, 1]);
    if (m & Conn.W) boxes.push([0, a, a, b]);
    if (m & Conn.E) boxes.push([b, a, 1, b]);
    return boxes;
  }

  /**
   * Mueble pegado a la pared: solo la franja junto al muro (como se dibuja), no la casilla entera.
   * Mismo criterio que el dibujo para saber qué muro tiene detrás. null si no es de pared.
   */
  private furnitureBoxes(cx: number, cy: number, l: number, kind: LootKind): Box[] | null {
    const box = WALL_FURNITURE_BOX[kind];
    if (!box) return null;
    const wall = (x: number, y: number) => this.inBounds(x, y) && this.tileAt(x, y, l) === Tile.Wall;
    const sides: [number, number, number][] = [[0, 0, -1], [1, -1, 0], [2, 0, 1], [3, 1, 0]];
    const touching = sides.filter(([, dx, dy]) => wall(cx + dx, cy + dy));
    if (touching.length === 0) return null;
    const side = (touching.find(([, dx, dy]) => !wall(cx - dx, cy - dy)) ?? touching[0])[0];
    const [a0, a1, d] = box;
    if (side === 0) return [[a0, 0, a1, d]];
    if (side === 2) return [[a0, 1 - d, a1, 1]];
    if (side === 1) return [[0, a0, d, a1]];
    return [[1 - d, a0, 1, a1]];
  }

  /** Distancia de un punto a lo que ocupa la casilla. */
  private distToCell(cx: number, cy: number, l: number, x: number, y: number): number {
    let best = Infinity;
    for (const [u0, v0, u1, v1] of this.cellBoxes(cx, cy, l)) {
      const px = Math.max(cx + u0, Math.min(x, cx + u1));
      const py = Math.max(cy + v0, Math.min(y, cy + v1));
      best = Math.min(best, Math.hypot(x - px, y - py));
    }
    return best;
  }

  /** ¿Hay un muro (fino o entero) entre dos puntos cercanos? Para los golpes: no se pega a través de una pared. */
  private wallBetween(l: number, x0: number, y0: number, x1: number, y1: number): boolean {
    const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.05));
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (this.solidAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, l)) return true;
    }
    return false;
  }

  private lineOfSight(l: number, x0: number, y0: number, x1: number, y1: number): boolean {
    if (this.doorCrossed(l, x0, y0, x1, y1) >= 0) return false;
    const d = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.ceil(d / 0.25);
    const sx = Math.floor(x0);
    const sy = Math.floor(y0);
    const ex = Math.floor(x1);
    const ey = Math.floor(y1);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      const cx = Math.floor(x0 + (x1 - x0) * t);
      const cy = Math.floor(y0 + (y1 - y0) * t);
      // (Pegado a un muro fino se puede estar un poco dentro de su casilla.)
      if ((cx === sx && cy === sy) || (cx === ex && cy === ey)) continue;
      if (this.blocks(cx, cy, l, 'zombie')) return false;
    }
    return true;
  }

  /** Saca un círculo de lo que le bloquea y lo mantiene dentro del mapa. */
  private resolveCollision(e: Circle, r: number, mover: Mover = 'zombie'): void {
    const l = e.level;
    for (let iter = 0; iter < 2; iter++) {
      const x0 = Math.floor(e.x - r);
      const x1 = Math.floor(e.x + r);
      const y0 = Math.floor(e.y - r);
      const y1 = Math.floor(e.y + r);
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (!this.inBounds(cx, cy)) continue;
          // Barandillas: a una escalera solo se entra por sus extremos.
          if (this.isStair(cx, cy, l)) {
            const t = this.tileAt(cx, cy, l);
            const inside = Math.floor(e.x) === cx;
            for (const [u0, v0, u1, v1] of t === Tile.StairUp ? RAILS_TOP : RAILS) {
              // Quien ya va por la escalera choca con las barandillas desde dentro; quien está fuera, desde fuera.
              if (inside || u0 === u1) pushOut(e, r, cx + u0, cy + v0, cx + u1, cy + v1);
            }
          }
          if (!this.blocks(cx, cy, l, mover)) continue;
          for (const [u0, v0, u1, v1] of this.cellBoxes(cx, cy, l)) {
            pushOut(e, r, cx + u0, cy + v0, cx + u1, cy + v1);
          }
        }
      }
    }
    e.x = Math.max(r, Math.min(this.width - r, e.x));
    e.y = Math.max(r, Math.min(this.height - r, e.y));
  }

  // ------------------------------------------------------------ vehículos

  /** Coche o moto al alcance para subir: uno ya usado y aparcado, o uno del mapa. */
  vehicleTarget(p: PlayerState): { vehicle?: VehicleState; cell?: number } | null {
    // En las zonas de saqueo no se conduce (tu vehículo espera en la entrada).
    if (p.level !== 0 || this.raid) return null;
    let best: { vehicle?: VehicleState; cell?: number } | null = null;
    let bestD = 1.1;
    for (const v of this.vehicles) {
      if (v.driver) continue;
      const d = Math.hypot(v.x - p.x, v.y - p.y) - VEHICLES[v.kind].radius;
      if (d < bestD) {
        bestD = d;
        best = { vehicle: v };
      }
    }
    const px = Math.floor(p.x);
    const py = Math.floor(p.y);
    for (let cy = py - 1; cy <= py + 1; cy++) {
      for (let cx = px - 1; cx <= px + 1; cx++) {
        if (!this.inBounds(cx, cy)) continue;
        const i = this.idx(cx, cy, 0);
        const o = this.objects.get(i);
        if (!o || (o.kind !== 'car' && o.kind !== 'moto')) continue;
        const d = this.distToCell(cx, cy, 0, p.x, p.y);
        if (d < bestD) {
          bestD = d;
          best = { cell: i };
        }
      }
    }
    return best;
  }

  private toggleVehicle(p: PlayerState): void {
    if (p.vehicle !== null) {
      this.leaveVehicle(p);
      return;
    }
    const t = this.vehicleTarget(p);
    if (!t) return;
    if (!this.options.canDrive) {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Todavía no puedes conducir' });
      return;
    }
    let v = t.vehicle;
    if (!v && t.cell !== undefined) {
      // Del mapa a vehículo: deja de ser un objeto y ya no vuelve a su sitio.
      const o = this.objects.get(t.cell)!;
      const [cx, cy] = this.cellOf(t.cell);
      const kind = o.kind as VehicleKind;
      const def = VEHICLES[kind];
      const hp = Math.max(20, Math.round(def.hp * (o.hp / o.maxHp)));
      v = {
        id: this.nextId++,
        kind,
        x: cx + 0.5,
        y: cy + 0.5,
        level: 0,
        angle: this.roadAxis(cx, cy) ? 0 : Math.PI / 2,
        speed: 0,
        hp,
        maxHp: def.hp,
        driver: null,
        cx,
        cy,
        fuelDist: 0,
        hurtTimer: 0,
      };
      this.objects.delete(t.cell);
      this.flowTimer = 0;
      this.vehicles.push(v);
    }
    if (!v) return;
    if (p.search) p.search = null;
    v.driver = p.id;
    p.vehicle = v.id;
    p.x = v.x;
    p.y = v.y;
    this.events.push({ type: 'vehicle', playerId: p.id, on: true, kind: v.kind });
  }

  private leaveVehicle(p: PlayerState): void {
    const v = this.vehicles.find((x) => x.id === p.vehicle);
    p.vehicle = null;
    if (!v) return;
    v.driver = null;
    v.speed = 0;
    // Se baja por un lado; si está tapado, por el otro, por detrás o por delante.
    const r = VEHICLES[v.kind].radius + PLAYER.radius + 0.1;
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
      const x = v.x + Math.cos(v.angle + a) * r;
      const y = v.y + Math.sin(v.angle + a) * r;
      if (!this.blocks(Math.floor(x), Math.floor(y), 0, 'player')) {
        p.x = x;
        p.y = y;
        break;
      }
    }
    this.resolveCollision(p, PLAYER.radius, 'player');
    this.events.push({ type: 'vehicle', playerId: p.id, on: false, kind: v.kind });
  }

  /** ¿La calle junto a la casilla va en el eje x? (para orientar un coche aparcado). */
  private roadAxis(cx: number, cy: number): boolean {
    const road = (x: number, y: number) => {
      if (!this.inBounds(x, y)) return 0;
      const t = this.tileAt(x, y, 0);
      return t === Tile.Road || t === Tile.Asphalt ? 1 : 0;
    };
    const ex = road(cx - 1, cy) + road(cx + 1, cy) + road(cx - 2, cy) + road(cx + 2, cy);
    const ey = road(cx, cy - 1) + road(cx, cy + 1) + road(cx, cy - 2) + road(cx, cy + 2);
    return ex >= ey;
  }

  /** Conducir: girar hacia donde marcas, acelerar, gastar gasolina, chocar y atropellar. */
  private drive(p: PlayerState, v: VehicleState, input: PlayerInput, dt: number): void {
    const def = VEHICLES[v.kind];
    v.hurtTimer = Math.max(0, v.hurtTimer - dt);
    const len = Math.hypot(input.moveX, input.moveY);
    const fuel = p.inventory.fuel > 0;
    let throttle = 0;
    if (len > 0.1) {
      const want = Math.atan2(input.moveY, input.moveX);
      let diff = wrapAngle(want - v.angle);
      // Si marcas hacia atrás, marcha atrás (girando como un coche).
      if (Math.abs(diff) > Math.PI * 0.65 && v.speed < 1) {
        diff = wrapAngle(diff + Math.PI);
        throttle = -1;
      } else {
        throttle = 1;
      }
      const steer = Math.min(1, Math.abs(v.speed) / 2 + 0.25) * def.turn * dt;
      v.angle = wrapAngle(v.angle + Math.max(-steer, Math.min(steer, diff)));
    }
    if (throttle !== 0 && fuel) {
      const top = throttle > 0 ? def.maxSpeed : -def.reverse;
      v.speed += Math.sign(top - v.speed) * def.accel * dt;
      if (throttle > 0) v.speed = Math.min(v.speed, top);
      else v.speed = Math.max(v.speed, top);
    } else {
      const f = 5 * dt;
      v.speed = Math.abs(v.speed) <= f ? 0 : v.speed - Math.sign(v.speed) * f;
    }
    if (throttle !== 0 && !fuel && v.speed === 0 && p.fireCd === 0) {
      p.fireCd = 1.5;
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Sin gasolina: búscala en coches y gasolineras' });
    }
    const ox = v.x;
    const oy = v.y;
    v.x += Math.cos(v.angle) * v.speed * dt;
    v.y += Math.sin(v.angle) * v.speed * dt;
    const tx = v.x;
    const ty = v.y;
    this.resolveCollision(v, def.radius, 'player');
    this.pushOutOfVehicles(v, def.radius, v);
    // Choque: lo que la colisión ha corregido frena y daña.
    const bump = Math.hypot(v.x - tx, v.y - ty);
    if (bump > 0.004 && Math.abs(v.speed) > 1.5) {
      if (Math.abs(v.speed) > 4) this.damageVehicle(v, Math.abs(v.speed) * 2);
      v.speed *= -0.25;
    }
    // Gasolina: un litro cada tantas casillas recorridas.
    v.fuelDist += Math.hypot(v.x - ox, v.y - oy);
    // El motor se oye: cada segundo en marcha, un ruido.
    if (this.raid && Math.abs(v.speed) > 1) {
      v.noiseT = (v.noiseT ?? 0) - dt;
      if (v.noiseT <= 0) {
        v.noiseT = 1;
        this.noise(v.x, v.y, 0, NOISE.car);
      }
    }
    if (v.fuelDist >= def.tilesPerFuel) {
      v.fuelDist -= def.tilesPerFuel;
      p.inventory.fuel = Math.max(0, p.inventory.fuel - 1);
    }
    // Atropellos.
    for (const z of this.zombies) {
      if (z.hp <= 0 || z.level !== 0) continue;
      const dx = z.x - v.x;
      const dy = z.y - v.y;
      const min = def.radius + z.r;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const big = z.kind === 'brute' || z.kind === 'boss';
      if (Math.abs(v.speed) > 1.5 && this.time - (this.runHits.get(z.id) ?? -9) > 0.4) {
        this.runHits.set(z.id, this.time);
        const dmg = Math.abs(v.speed) * def.runDamage * (z.kind === 'boss' ? 0.4 : 1);
        const hx = Math.cos(v.angle) * Math.sign(v.speed);
        const hy = Math.sin(v.angle) * Math.sign(v.speed);
        this.damageZombie(z, dmg, hx * 0.6, hy * 0.6);
        this.damageVehicle(v, def.selfDamage * (big ? 3 : 1));
        v.speed *= big ? 0.3 : 0.85;
      }
    }
    if (!this.vehicles.includes(v)) return; // ha reventado
    p.x = v.x;
    p.y = v.y;
    p.level = 0;
    p.moving = Math.abs(v.speed) > 0.1;
    p.aimX = input.aimX;
    p.aimY = input.aimY;
    if (p.search) p.search = null;
  }

  /** Aparta un círculo de los coches (aparcados o en marcha), salvo del suyo. */
  private pushOutOfVehicles(e: Circle, r: number, except?: VehicleState): void {
    for (const v of this.vehicles) {
      if (v === except || v.level !== e.level) continue;
      if (except === undefined && v.driver !== null && 'id' in e && (e as { id: unknown }).id === v.driver) continue;
      const min = r + VEHICLES[v.kind].radius;
      const dx = e.x - v.x;
      const dy = e.y - v.y;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const nx = d > 1e-4 ? dx / d : 1;
      const ny = d > 1e-4 ? dy / d : 0;
      e.x = v.x + nx * min;
      e.y = v.y + ny * min;
    }
  }

  private damageVehicle(v: VehicleState, dmg: number): void {
    if (v.hp <= 0) return;
    v.hp -= dmg;
    v.hurtTimer = 0.15;
    this.events.push({ type: 'vehicleHit', id: v.id, x: v.x, y: v.y });
    if (v.hp > 0) return;
    // Revienta: explosión y el conductor sale despedido.
    this.vehicles = this.vehicles.filter((x) => x !== v);
    const r = VEHICLE_BLAST.radius;
    this.events.push({ type: 'explosion', x: v.x, y: v.y, l: 0, r });
    this.events.push({ type: 'vehicleBroken', playerId: v.driver, x: v.x, y: v.y });
    for (const z of this.zombies) {
      const d = Math.hypot(z.x - v.x, z.y - v.y);
      if (z.level === 0 && d < r) this.damageZombie(z, VEHICLE_BLAST.zombieDamage, ((z.x - v.x) / (d || 1)) * 0.5, ((z.y - v.y) / (d || 1)) * 0.5, 'other');
    }
    this.damageBuiltAround(v.x, v.y, 0, r * 0.6, 40);
    const p = v.driver ? this.players.get(v.driver) : undefined;
    if (p) {
      p.vehicle = null;
      this.resolveCollision(p, PLAYER.radius, 'player');
      this.hurtPlayer(p, VEHICLE_BLAST.driverDamage);
    }
  }

  /**
   * Escalera al sótano: al pisar una de las dos subiendo hacia el norte, apareces al pie de la otra (una casilla al sur),
   * y contigo los supervivientes que te siguen de cerca.
   */
  /** Escalera por la que acabas de pasar: no vuelve a llevarte hasta que dejas de avanzar fuera de ella. */
  private portalLock = new Map<string, { x: number; y: number }>();

  private takePortal(p: PlayerState, my: number): void {
    if (p.level !== 0 || !this.map.portals) return;
    // Tras pasar, hay que soltar el avance fuera de la escalera para volver a usarla (si no, rebotarías).
    const lock = this.portalLock.get(p.id);
    if (lock) {
      const on = Math.floor(p.x) === Math.floor(lock.x) && Math.floor(p.y) === Math.floor(lock.y);
      if (on || my <= -0.3) return;
      this.portalLock.delete(p.id);
    }
    // Como las escaleras: se entra de frente, andando hacia el norte.
    if (my > -0.3) return;
    const cx = Math.floor(p.x);
    const cy = Math.floor(p.y);
    for (const pt of this.map.portals) {
      const from = pt.a.x === cx && pt.a.y === cy ? pt.a : pt.b.x === cx && pt.b.y === cy ? pt.b : null;
      if (!from) continue;
      const to = from === pt.a ? pt.b : pt.a;
      const ox = p.x;
      const oy = p.y;
      p.x = to.x + 0.5;
      p.y = to.y + 1.5;
      this.portalLock.set(p.id, { x: to.x + 0.5, y: to.y + 0.5 });
      for (const e of this.escorts) {
        if (e.state !== 'following' || e.leader !== p.id || e.level !== 0 || Math.hypot(e.x - ox, e.y - oy) > 6) continue;
        e.x = p.x + (this.rng.next() - 0.5) * 0.6;
        e.y = p.y + 0.6;
      }
      this.events.push({ type: 'portal', playerId: p.id, down: to === pt.b });
      return;
    }
  }

  isStair(cx: number, cy: number, l: number): boolean {
    const t = this.tileAt(cx, cy, l);
    return t === Tile.Stairs || t === Tile.StairUp || t === Tile.StairDown;
  }

  /** Paso permitido entre casillas vecinas: en las escaleras solo se va en línea (norte-sur). */
  private stairStep(cx: number, cy: number, nx: number, ny: number, l: number): boolean {
    if (cx !== nx) {
      // Ni de lado ni en diagonal rozando una escalera.
      if (this.isStair(cx, cy, l) || this.isStair(nx, ny, l)) return false;
      return cy === ny || (!this.isStair(nx, cy, l) && !this.isStair(cx, ny, l));
    }
    // Al último escalón (el que sube) solo se llega desde el de debajo, no desde el norte.
    if (this.tileAt(cx, cy, l) === Tile.StairUp) return ny === cy + 1;
    if (this.inBounds(nx, ny) && this.tileAt(nx, ny, l) === Tile.StairUp) return cy === ny + 1;
    return true;
  }

  /** Al pisar el rellano de arriba de una escalera se sube; al pisar su primer escalón desde arriba, se baja. */
  private takeStairs(e: Circle): void {
    const t = this.tileAt(Math.floor(e.x), Math.floor(e.y), e.level);
    if (t === Tile.StairUp) e.level++;
    else if (t === Tile.StairDown) e.level--;
  }
}

type Mover = 'player' | 'zombie';

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Radio para los impactos: el jefe es más grande de lo que choca (cabe por las puertas). */
function hitRadius(z: ZombieState): number {
  return z.kind === 'boss' ? 0.75 : Math.max(0.3, z.r);
}
/** [x0, y0, x1, y1] dentro de la casilla. */
type Box = [number, number, number, number];
const FULL: Box[] = [[0, 0, 1, 1]];

/** Estilo de las paredes en ruinas (bloques enteros, no tabiques finos). */
const RUIN_STYLE = 10;

/** Grosor de los muros finos: van de WALL_A a WALL_B dentro de la casilla. */
export const WALL_A = 0.375;
export const WALL_B = 0.625;

const WALL_BOXES: Box[][] = [];
/** Tabique de un muro fino: el poste del centro y un brazo hacia cada vecino unido. */
export function wallBoxes(m: number): Box[] {
  if (WALL_BOXES[m]) return WALL_BOXES[m];
  const a = WALL_A;
  const b = WALL_B;
  const boxes: Box[] = [[a, a, b, b]];
  if (m & Conn.N) boxes.push([a, 0, b, a]);
  if (m & Conn.S) boxes.push([a, b, b, 1]);
  if (m & Conn.W) boxes.push([0, a, a, b]);
  if (m & Conn.E) boxes.push([b, a, 1, b]);
  WALL_BOXES[m] = boxes;
  return boxes;
}
/** Hoja de una puerta cerrada: en medio de la casilla, como los muros finos. */
const DOOR_X: Box[] = [[0, WALL_A, 1, WALL_B]];
const DOOR_Y: Box[] = [[WALL_A, 0, WALL_B, 1]];
/** Barandillas (cajas sin grosor) a los lados de una escalera; arriba también cierra el norte. */
const RAILS: Box[] = [[0, 0, 0, 1], [1, 0, 1, 1]];
const RAILS_TOP: Box[] = [...RAILS, [0, 0, 1, 0]];

/** Empuja un círculo fuera de una caja alineada con los ejes. */
function pushOut(e: Circle, r: number, bx0: number, by0: number, bx1: number, by1: number): void {
  const px = Math.max(bx0, Math.min(e.x, bx1));
  const py = Math.max(by0, Math.min(e.y, by1));
  const dx = e.x - px;
  const dy = e.y - py;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r) return;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    e.x += (dx / d) * (r - d);
    e.y += (dy / d) * (r - d);
    return;
  }
  // El centro está dentro de la caja: salir por el lado más cercano.
  const left = e.x - bx0;
  const right = bx1 - e.x;
  const top = e.y - by0;
  const bottom = by1 - e.y;
  const m = Math.min(left, right, top, bottom);
  if (m === left) e.x = bx0 - r;
  else if (m === right) e.x = bx1 + r;
  else if (m === top) e.y = by0 - r;
  else e.y = by1 + r;
}
