import Phaser from 'phaser';
import { BUILD_ORDER, BUILDABLES, type GameOptions, GUNS, LOCKS, LOOT, MELEE, PICKUP_COLOR, RAID, RESOURCE_LABEL, STARTING_BUILDS, TICK } from '../sim/constants';
import { buildTownMap, WallStyle } from '../sim/map';
import {
  Tile,
  type BuildKind,
  type CellObject,
  type GameEvent,
  type LootKind,
  type ObjectKind,
  type PlayerInput,
  type PickupState,
  type InvOp,
  type Vec,
} from '../sim/types';
import { type RaidKit, World } from '../sim/world';
import { CONSUMABLE, ITEM_COLOR, ITEMS, type ItemId, type ItemStack, mergeStacks } from '../sim/items';
import { freeSkillPoints, levelOf } from '../sim/skills';
import { ICON_URL, showLoadout } from './inventory';
import { itemIconKey, itemIconUrls } from './item-icons';
import { defenseKey, DEFENSE_H, defenseOrigin, fenceKey, fenceOrigin, TURRET_GUN_Z } from './defenses';
import { doorKey, doorLook, doorOrigin } from './doors';
import { type Hud, showAchievements, showSkills } from './hud';
import { depthOf, TILE_H, TILE_W, toScreen, toWorld } from './iso';
import { CUBES, cubeOrigin, generateTextures } from './textures';
import { GroundLayer, GROUND } from './ground';
import type { Orient } from './iso-paint';
import { TREE_VARIANTS } from './nature';

/** Clase de árbol de una casilla: casi la mitad el de siempre, el resto repartido. */
function treeVariant(cx: number, cy: number): number {
  let h = (cx * 73856093) ^ (cy * 19349663);
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  const r = ((h ^ (h >>> 15)) >>> 0) % 100;
  return r < 40 ? 0 : r < 55 ? 1 : r < 72 ? 2 : r < 86 ? 3 : 4;
}
import { PROP_H, propLook , WALL_FURNITURE } from './props';
import { VEHICLES } from '../sim/constants';
import { ensureThinWall, Face, type FaceId, ruinKey, WALL_H, wallOrigin } from './walls';
import { Minimap } from './minimap';
import { LEVEL_DEPTH, Roofs } from './roofs';
import { ZOMBIE_SCALE, zombieKey } from './zombies';
import { lookPreview, type PlayerKeys, playerTextures } from './players';
import { hiFilter } from './pixel';
import { type Light, Lighting } from './lighting';
import { type SfxName, sound } from './audio';
import { achievements, addHaul, counts, type Haul, loadoutOf, loadProgress, type Progress, saveProgress, stashUsed, UNLOCK_KIND_LABEL, UNLOCKS, unlockedKeys, upgradePoints, validOptions } from './progress';
import { BUILDINGS, type BuildingId, levelIn, production } from '../sim/base';
import { BENCH_SPOT, BOARD_SPOT, buildHomeMap, GYM, LOCKER_SPOT, PILE_SPOT, SKILL_SPOT } from '../sim/home-map';
import { isZone, nextZone, type ZoneId, ZONES } from '../sim/zones';
import { showZones } from './zones-ui';
import { showPile } from './pile-ui';
import { showBase, storageCap } from './base-ui';
import { BARRACKS_BEDS, SURVIVOR_ORDER, SURVIVORS, type SurvivorId } from '../sim/survivors';
import { ASSAULT, MELEE as MELEE_DEFS } from '../sim/constants';
import { OWN_VEHICLES } from '../sim/garage';
import { FEAST_HP } from '../sim/base';
import { type DoorState, type MeleeId, type Resource, type SavedDefense, type Supply, SUPPLY_ORDER } from '../sim/types';
import { AMMO, AMMO_GUNS, ammoGun, GUN_ORDER } from '../sim/constants';
import { stashTake } from './progress';
import { bagKey, bagSize, heldGunKey, heldMeleeKey, heldOrigin, TWO_HANDS } from './held';
import { bagCount, bagInfo, bagMaxWeight, bagRows, bagWeight } from '../sim/items';
import { SHIRT_COLORS } from '../sim/characters';

/** Lo que se llevan los ladrones de un asalto: materiales, munición, comida y chatarra (no armas ni equipo). */
const STEALABLE = new Set(['material', 'ammo', 'consumable', 'junk']);
/** Altura (px) a la que se dibujan el arma y los disparos respecto a los pies. */
const GUN_HEIGHT = 18;
const FX_DEPTH = 1_000_000;
const OUTLINE_COLOR = 0x1a1c2c;
/** Altura en pantalla de una planta y separación de profundidad entre plantas. */
const FH = WALL_H;
const LV = LEVEL_DEPTH;

interface ActorView {
  /** Texturas del jugador según su aspecto. */
  keys?: PlayerKeys;
  shadow: Phaser.GameObjects.Image;
  body: Phaser.GameObjects.Image;
  gun?: Phaser.GameObjects.Image;
  /** Mochila a la espalda (solo jugadores). */
  bag?: Phaser.GameObjects.Image;
}

interface ObjectView {
  img: Phaser.GameObjects.Image;
  /** Planta en la que está. */
  l: number;
  kind: CellObject['kind'];
  baseX: number;
  shake: number;
  /** Cabeza giratoria de las torretas. */
  head?: Phaser.GameObjects.Image;
  /** Retroceso de la cabeza al disparar (1 → 0). */
  recoil?: number;
}

interface Tracer {
  /** Fogonazo grande (torretas). */
  flash?: boolean;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  ttl: number;
}

interface Swing {
  weapon: keyof typeof MELEE;
  l: number;
  x: number;
  y: number;
  angle: number;
  ttl: number;
}

type Keys = Record<
  'W' | 'A' | 'S' | 'D' | 'E' | 'UP' | 'DOWN' | 'LEFT' | 'RIGHT' | 'SPACE',
  Phaser.Input.Keyboard.Key
>;

/** Lo que se usa con E en la base. */
type HomeTarget = BuildingId | 'gate' | 'pile' | 'stash' | 'bench' | 'skills' | 'locker' | 'board';

export class GameScene extends Phaser.Scene {
  private world!: World;
  private hud!: Hud;
  private readonly localId = 'p1';
  private readonly inputs = new Map<string, PlayerInput>();

  private players = new Map<string, ActorView>();
  /** Cuándo dio cada jugador su último golpe (para mover el arma). */
  private swingAt = new Map<string, number>();
  private zombieViews = new Map<number, ActorView>();
  /** Nombre encima de los zombis duros de las misiones. */
  private eliteTags = new Map<number, Phaser.GameObjects.Text>();
  /** Supervivientes: los de la salida (por id) y los que pasean por la base. */
  private escortViews = new Map<number, { actor: ActorView; keys: PlayerKeys; tag: Phaser.GameObjects.Text }>();
  /** Dibujos de cada salida (la de tu vehículo se quita si lo destrozan). */
  private exitViews = new Map<string, Phaser.GameObjects.GameObject[]>();
  private lastOwnHit = -99;
  private homeFolk: { id: SurvivorId; x: number; y: number; path: { x: number; y: number }[]; wait: number; actor: ActorView; keys: PlayerKeys; tag: Phaser.GameObjects.Text }[] = [];
  /** Marcas de las misiones descubiertas en el mapa («!» rosa), por misión. */
  private missionMarks = new Map<string, Phaser.GameObjects.Text>();
  private pickupViews = new Map<number, Phaser.GameObjects.Image>();
  private vehicleViews = new Map<number, Phaser.GameObjects.Image>();
  /** Pulsar E (sin mantener) sube o baja del vehículo. */
  private eDownAt = -1;
  /** En la base: lo que tienes delante para pulsar E (una parcela o la puerta). */
  private homeTarget: HomeTarget | null = null;
  private pendingVehicle = false;
  private objectViews = new Map<number, ObjectView>();
  /** Marcas en el suelo de lo saqueado que aún no ha vuelto. */
  private depletedViews = new Map<number, Phaser.GameObjects.Image>();
  private searchPrompt!: Phaser.GameObjects.Text;
  /** Una imagen por hoja de puerta (en las salidas), con hacia dónde queda el interior. */
  private doorViews: { img: Phaser.GameObjects.Image; door: DoorState; inward: number; right: boolean; key: string }[] | null = null;
  /** Muros: con su textura normal y la baja (el murete que queda cuando te tapan). */
  private wallImages: { img: Phaser.GameObjects.Image; l: number; key: string; low: string | null; h: number }[] = [];
  /** Suelos de las plantas de arriba (índice = planta) y escaleras dibujadas. */
  private slabs: Phaser.GameObjects.Container[] = [];
  private stairGfx: { g: Phaser.GameObjects.Graphics; l: number }[] = [];
  /** Opacidad de cada planta: las de encima de la tuya se ocultan cuando estás dentro del bloque. */
  private levelAlpha: number[] = [];
  /** Planta en la que estás. */
  private viewLevel = 0;
  private zoneLayers = new Map<string, Phaser.GameObjects.Container>();
  private splats: Phaser.GameObjects.Image[] = [];
  private tracers: Tracer[] = [];
  /** Ondas de explosiones y pisotones (en casillas). */
  private rings: { x: number; y: number; l: number; r: number; ttl: number; max: number; color: number }[] = [];
  private swings: Swing[] = [];

  private bars!: Phaser.GameObjects.Graphics;
  private fx!: Phaser.GameObjects.Graphics;
  private ghost!: Phaser.GameObjects.Image;
  private ghostPreview!: Phaser.GameObjects.Image;
  private lighting!: Lighting;
  /** Bombillas de las farolas (para encenderlas de noche) y sus puntos de luz. */
  private lampGlows: Phaser.GameObjects.Image[] = [];
  private lampLights: Light[] = [];
  private emitters!: Record<'blood' | 'wood' | 'metal' | 'dust' | 'spark' | 'fire' | 'acid' | 'boom', Phaser.GameObjects.Particles.ParticleEmitter>;
  private keys!: Keys;

  private acc = 0;
  private buildMode = false;
  private buildKind: BuildKind = 'barricade';
  private pendingAction: PlayerInput['action'] = null;
  private pendingSwitch = 0;
  private paused = false;
  /** Con qué entraste a la salida (para saber qué es botín al volver). */
  private exitUsed = '';
  private lastTick = -1;
  private pendingMelee: 'switch' | 'drop' | null = null;
  /** Cosas de la mochila por mandar (una por paso) y casilla rápida por usar. */
  private pendingInv: InvOp[] = [];
  private pendingUse = -1;
  private minimap: Minimap | null = null;
  private roofs!: Roofs;
  private ended = false;
  /** Progreso guardado entre partidas y lo de esta partida para los récords. */
  private progress!: Progress;
  private unlockedBefore = new Set<string>();
  private runSaved = false;
  /** Líneas de experiencia para la pantalla final de la salida. */
  private xpLines: string[] = [];

  constructor() {
    super('Game');
  }

  create(data?: { baseId?: string; options?: GameOptions; raid?: boolean; home?: boolean; kit?: RaidKit; zone?: ZoneId; at?: Vec }): void {
    if (!this.textures.exists('px')) generateTextures(this);
    if (ICON_URL.size === 0) for (const [id, url] of itemIconUrls(this, Object.keys(ITEMS) as ItemId[])) ICON_URL.set(id, url);
    this.hud = this.registry.get('hud') as Hud;
    this.resetState();

    this.progress = loadProgress();
    this.homeTarget = null;
    const zone: ZoneId = isZone(data?.zone) && ZONES[data.zone].build ? data.zone : 'pueblo';
    const map = data?.home ? buildHomeMap(this.progress.base, this.progress.pile.length > 0, stashUsed(this.progress.stash) / storageCap(this.progress)) : data?.raid ? ZONES[zone].build!() : buildTownMap();
    this.world = new World(map, (Math.random() * 2 ** 32) >>> 0);

    // Antes que nada de lo que se dibuja: la profundidad de lo que hay delante de cada edificio
    // (si no, los muros usaban la del mapa anterior y alguno salía por encima de un tejado).
    this.computeFrontDepth();
    this.drawGround();
    this.createZones();
    this.createWalls();
    this.roofs = new Roofs(this, this.world.map);
    this.syncObjects();

    this.bars = this.add.graphics().setDepth(FX_DEPTH + 2);
    this.fx = this.add.graphics().setDepth(FX_DEPTH + 1);
    this.ghost = this.add.image(0, 0, 'tile_ghost').setOrigin(0.5, 0).setDepth(-800).setVisible(false);
    this.ghostPreview = this.add.image(0, 0, defenseKey('barricade', 0)).setAlpha(0.55).setVisible(false);
    this.lighting = new Lighting(this, FX_DEPTH + 10);
    this.events.once('shutdown', () => this.lighting.destroy());
    this.events.once('shutdown', () => (this.doorViews = null));
    this.createLamps();
    this.createEmitters();
    this.setupInput();
    this.setupCamera();

    this.hud.onBuildKind = (k) => (this.buildKind = k);
    this.hud.drawLook = (look, canvas, scale) => lookPreview(this, look, canvas, scale);
    if (data?.home) {
      sound.setEngine(null, 0);
      this.startHome(data.at);
      return;
    }
    // Una salida (desde la base o el menú) empieza en el mapa de su zona.
    if (data?.raid) {
      sound.setEngine(null, 0);
      this.startRaid(data.options ?? validOptions(this.progress), data.kit, zone);
      return;
    }
    const bases = this.world.map.bases;
    const last = bases.find((b) => b.id === this.progress.lastBase) ?? bases[0];
    this.focusBase(last.id, false);
    sound.setEngine(null, 0);
    sound.setListener(null);
    sound.setMusic('menu');
    sound.setAmbient(false, false);
    // Jugar lleva a la base: desde allí se sale a saquear, se entrena y se cambia de personaje.
    this.hud.showMenu(this.progress, () => this.scene.restart({ home: true }));
  }

  /** La base principal: paseas entre los edificios; E en una parcela la abre y en la puerta sales. */
  private startHome(at?: Vec): void {
    this.world.startHome();
    this.world.placeDefenses(this.progress.defenses);
    this.world.enableHomeBuild(this.progress.stash.blueprints);
    this.world.addPlayer(this.localId, loadoutOf(this.progress));
    // Para construir fuera de los asaltos: los materiales del almacén.
    {
      const me0 = this.world.players.get(this.localId);
      if (me0) for (const r of Object.keys(me0.inventory) as Resource[]) me0.inventory[r] = this.progress.stash.items[r] ?? 0;
      this.homeRes = me0 ? { ...me0.inventory } : null;
    }
    this.createAssaultZone();
    this.zoneLayers.get('home')?.setAlpha(0);
    // Al volver de una pantalla de la base, sigues donde estabas.
    const me = this.world.players.get(this.localId);
    if (me && at) {
      me.x = at.x;
      me.y = at.y;
    }
    this.hud.startHome(this.progress.assault.left);
    sound.setMusic('menu');
    sound.setAmbient(true, false);
    const home = this.world.map.home!;
    const style = { fontFamily: '"Chakra Petch", sans-serif', fontStyle: 'bold', fontSize: '14px', color: '#f0d040', stroke: '#1a1c2c', strokeThickness: 4, align: 'center' };
    for (const pl of home.plots) {
      const lv = pl.building ? levelIn(this.progress.base, pl.building) : 0;
      const heap = pl.building === 'storage' && lv === 0;
      const text = !pl.building
        ? `${pl.label}\npróximamente`
        : lv > 0
          ? `${pl.label} · nivel ${lv}`
          : heap
            ? `${pl.label} sin construir\n(cajas amontonadas)`
            : pl.building === 'barracks'
              ? `${pl.label} sin construir\n(tiendas: 2 camas)`
            : `${pl.label}\nsin construir`;
      const s = this.scr((pl.r.x0 + pl.r.x1 + 1) / 2, (pl.r.y0 + pl.r.y1 + 1) / 2, 0);
      this.add.text(s.x, s.y - (lv > 0 ? (pl.building === 'garden' ? 62 : 70) : heap ? 56 : 20), text, style).setOrigin(0.5, 1).setDepth(FX_DEPTH + 3);
    }
    const g = this.scr(home.gate.x, home.gate.y, 0);
    const full = this.progress.pile.length > 0;
    this.add
      .text(g.x, g.y - 30, full ? 'Salir a saquear\n(primero vacía la pila)' : 'Salir a saquear', { ...style, color: full ? '#f08a6a' : '#8ff0b0' })
      .setOrigin(0.5, 1)
      .setDepth(FX_DEPTH + 3);
    // El gimnasio: un cartel encima con lo que hay por gastar y las medallas.
    const free = freeSkillPoints(this.progress.xp, this.progress.skills);
    const pts = upgradePoints(this.progress).free;
    const done = achievements().filter((u) => u.done(this.progress)).length;
    const news: string[] = [];
    if (free > 0) news.push(`¡${free === 1 ? '1 punto' : `${free} puntos`} de habilidad!`);
    if (pts > 0) news.push(`¡${pts === 1 ? '1 mejora' : `${pts} mejoras`} en la taquilla!`);
    const gs = this.scr((GYM.x0 + GYM.x1 + 1) / 2, GYM.y0, 0);
    this.add
      .text(gs.x, gs.y - 56, ['Gimnasio', ...news, `medallas ${done}/${achievements().length}`].join('\n'), { ...style, color: news.length > 0 ? '#f0d040' : '#c8d0da' })
      .setOrigin(0.5, 1)
      .setDepth(FX_DEPTH + 3);
    if (full) {
      const ps = this.scr(PILE_SPOT.x - 1, PILE_SPOT.y - 1, 0);
      this.add.text(ps.x, ps.y - 40, 'Pila: no cabía en el almacén', { ...style, color: '#f08a6a' }).setOrigin(0.5, 1).setDepth(FX_DEPTH + 3);
    }
    // Toca asalto: empieza antes de dibujar (así no salen paseando).
    if (this.progress.assault.left <= 0) this.beginAssault();
    this.syncViews(0, 0);
    const view = this.players.get(this.localId)!;
    this.cameras.main.startFollow(view.body, true, 0.12, 0.12, 0, 20);
    this.handleEvents();
  }

  /** E en la base: abrir la parcela que tienes delante o salir por la puerta. */
  private useHome(): void {
    const t = this.homeTarget;
    if (!t) return;
    this.paused = true;
    const back = () => this.backHome();
    if (t === 'pile') showPile(this.progress, back);
    else if (t === 'stash') showPile(this.progress, back, '', 'stash', () => showBase(this.progress, back, 'storage'));
    else if (t === 'bench') showPile(this.progress, back, '', 'bench');
    else if (t === 'skills') showSkills(this.progress, back);
    else if (t === 'locker') this.hud.showCharacter(this.progress, back);
    else if (t === 'board') showAchievements(this.progress, back);
    else if (t === 'gate') {
      if (this.progress.pile.length > 0) this.openLoadout(validOptions(this.progress), true);
      else showZones(this.progress, (z) => this.openLoadout(validOptions(this.progress), true, z), back);
    }
    else showBase(this.progress, back, t);
  }

  /** Vuelve a la base dejando al personaje donde estaba. */
  private backHome(): void {
    const me = this.world.players.get(this.localId);
    this.scene.restart({ home: true, at: me && this.world.map.home ? { x: me.x, y: me.y } : undefined });
  }

  /** Antes de salir al pueblo: elegir qué te llevas del almacén. */
  private openLoadout(options: GameOptions, fromHome = false, zone: ZoneId = 'pueblo'): void {
    // Con cosas en la pila de la puerta no se sale: primero hay que guardarlas o tirarlas.
    if (this.progress.pile.length > 0) {
      showPile(this.progress, () => (fromHome ? this.backHome() : this.scene.restart({})), 'No puedes salir hasta vaciar la pila.');
      return;
    }
    showLoadout(
      this.progress,
      // La salida empieza en el mapa de su zona.
      (kit) => this.scene.restart({ raid: true, options, kit, zone }),
      () => (fromHome ? this.backHome() : this.scene.restart({})),
      `a ${ZONES[zone].label.toLowerCase()}`.replace('a el ', 'al '),
    );
  }

  private resetState(): void {
    this.players = new Map();
    this.zombieViews = new Map();
    this.eliteTags = new Map();
    this.escortViews = new Map();
    this.homeFolk = [];
    this.exitViews = new Map();
    this.missionMarks = new Map();
    this.pickupViews = new Map();
    this.vehicleViews = new Map();
    this.eDownAt = -1;
    this.pendingVehicle = false;
    this.pendingInv = [];
    this.pendingUse = -1;
    this.objectViews = new Map();
    this.depletedViews = new Map();
    this.wallImages = [];
    this.slabs = [];
    this.stairGfx = [];
    this.levelAlpha = [];
    this.viewLevel = 0;
    this.zoneLayers = new Map();
    this.splats = [];
    this.tracers = [];
    this.rings = [];
    this.swings = [];
    this.acc = 0;
    this.buildMode = false;
    this.paused = false;
    this.pendingSwitch = 0;
    this.pendingMelee = null;
    this.buildKind = 'barricade';
    this.pendingAction = null;
    this.ended = false;
    this.runSaved = false;
    this.inputs.clear();
  }

  // ------------------------------------------------------------- plantas

  /** Altura en px sobre el suelo: la planta y, en una escalera, lo que llevas subido. */
  private lift(x: number, y: number, l: number): number {
    const w = this.world;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (w.inBounds(cx, cy) && w.tileAt(cx, cy, l) === Tile.Stairs) {
      const st = w.map.stairs.find((d) => d.l === l && d.x === cx && cy <= d.y && cy >= d.y - 2);
      if (st) return l * FH + Phaser.Math.Clamp((st.y + 1 - y) / 3, 0, 1) * FH;
    }
    return l * FH;
  }

  private scr(x: number, y: number, l: number): { x: number; y: number } {
    const s = toScreen(x, y);
    s.y -= this.lift(x, y, l);
    return s;
  }

  private dep(x: number, y: number, l: number): number {
    const d = l * LV + depthOf(x, y);
    if (l !== 0 || !this.frontDepth) return d;
    const W = this.world.width;
    const cx = Math.floor(x);
    const cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= W || cy >= this.world.height) return d;
    const f = this.frontDepth[cy * W + cx];
    // Delante de un edificio: por encima de su tejado (sin perder el orden entre lo de delante).
    return f > d ? f + depthOf(x, y) * 0.001 : d;
  }

  /**
   * Profundidad mínima de lo que está delante de un edificio (al sur o al este de él, cerca):
   * el tejado es una sola pieza con la profundidad de su esquina sur, y sin esto tapaba los
   * árboles, vallas y personajes que tiene delante.
   */
  private frontDepth: Float32Array | null = null;

  private computeFrontDepth(): void {
    const W = this.world.width;
    const H = this.world.height;
    const out = new Float32Array(W * H);
    const R = 8;
    // Lo que está dentro de otro edificio lo tapa su propio tejado: no se sube por encima.
    const indoor = new Uint8Array(W * H);
    for (const b of this.world.map.buildings) {
      for (let y = Math.max(0, b.r.y0); y <= Math.min(H - 1, b.r.y1); y++) for (let x = Math.max(0, b.r.x0); x <= Math.min(W - 1, b.r.x1); x++) indoor[y * W + x] = 1;
    }
    for (const b of this.world.map.buildings) {
      const { x0, y0, x1, y1 } = b.r;
      const roof = (b.floors - 1) * LV + depthOf(x1 + 1, y1 + 1) + 6;
      for (let y = y0; y <= Math.min(H - 1, y1 + R); y++) {
        for (let x = x0; x <= Math.min(W - 1, x1 + R); x++) {
          const i = y * W + x;
          if ((x <= x1 && y <= y1) || indoor[i]) continue;
          if (roof > out[i]) out[i] = roof;
        }
      }
    }
    this.frontDepth = out;
  }

  /** Se ve lo de tu planta y lo de abajo (lo de abajo lo tapan los suelos donde toca). */
  private shown(l: number): boolean {
    return l <= this.viewLevel;
  }

  // ------------------------------------------------------------ escenario

  private drawGround(): void {
    const { width: W, height: H } = this.world;
    const ground = new GroundLayer(this, -1000);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        // Fuera del pueblo (alrededor del sótano) no hay suelo: negro.
        if (this.world.tileAt(x, y, 0) === Tile.Void) continue;
        const s = toScreen(x, y);
        const cut = this.wallFloor(x, y, 0);
        if (cut === null) ground.put(s.x, s.y, this.groundKey(x, y));
        else {
          // Bajo un muro fino: el suelo de fuera y, encima, el de dentro.
          if (cut.under) ground.put(s.x, s.y, cut.under);
          ground.put(s.x, s.y, GROUND.floorCut(cut.outside));
        }
      }
    }
    // Suelos de las plantas de arriba, cada uno en su franja de profundidad.
    for (let l = 1; l < this.world.map.levels; l++) {
      const slab = new GroundLayer(this, l * LV - 1000, -l * FH);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const t = this.world.tileAt(x, y, l);
          const cut = t === Tile.Wall ? this.wallFloor(x, y, l) : null;
          if (t !== Tile.Floor && !cut) continue;
          const sc = toScreen(x, y);
          if (this.isTerrace(x, y, l)) slab.put(sc.x, sc.y, cut ? GROUND.roofCut(cut.outside) : GROUND.roof);
          else slab.put(sc.x, sc.y, cut ? GROUND.floorCut(cut.outside) : GROUND.floor);
        }
      }
      this.slabs[l] = slab.box;
    }
  }

  /**
   * Suelo bajo un muro fino: qué lados dan fuera (bits N E S W) y qué suelo hay fuera.
   * null si no es un muro fino.
   */
  private wallFloor(x: number, y: number, l: number): { outside: number; under: string } | null {
    const w = this.world;
    if (!w.thinWall(x, y, l)) return null;
    const indoor = (cx: number, cy: number) => {
      if (!w.inBounds(cx, cy)) return false;
      const t = w.tileAt(cx, cy, l);
      return t === Tile.Floor || t === Tile.Wall || t === Tile.Stairs || t === Tile.StairUp || t === Tile.StairDown;
    };
    let outside = 0;
    let under: string = GROUND.floor;
    const dirs: [number, number, number][] = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
    let voidOut = l === 0;
    for (const [dx, dy, bit] of dirs) {
      if (indoor(x + dx, y + dy)) continue;
      outside |= bit;
      if (!w.inBounds(x + dx, y + dy) || w.tileAt(x + dx, y + dy, 0) !== Tile.Void) voidOut = false;
      if (l === 0 && under === GROUND.floor && w.inBounds(x + dx, y + dy) && w.tileAt(x + dx, y + dy, 0) !== Tile.Void) under = this.groundKey(x + dx, y + dy);
    }
    // Muro que da al vacío (el sótano): fuera no hay suelo.
    return { outside, under: outside && voidOut ? '' : under };
  }

  private groundKey(x: number, y: number): string {
    const t = this.world.tileAt(x, y, 0);
    const h = Math.abs((x * 73856093) ^ (y * 19349663));
    const any = (list: string[]) => list[(h >>> 3) % list.length];
    switch (t) {
      case Tile.Road:
        if (y === 23 && (x < 22 || x > 24)) return GROUND.roadLineX;
        if (x === 23 && (y < 22 || y > 24)) return GROUND.roadLineY;
        // Casi todo liso; las grietas y parches, de vez en cuando.
        return h % 5 === 0 ? any(GROUND.road) : GROUND.road[0];
      case Tile.Sidewalk:
        return any(GROUND.sidewalk);
      case Tile.Floor:
      case Tile.Wall:
      case Tile.Stairs:
      case Tile.StairUp:
      case Tile.StairDown:
        return GROUND.floor;
      case Tile.Asphalt: {
        // Plazas de aparcamiento: raya a cada lado de la fila de plazas.
        const row = this.world.map.parking?.find((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
        if (row) return x === row.x1 ? GROUND.park.we : GROUND.park.w;
        return h % 4 === 0 ? any(GROUND.asphalt) : GROUND.asphalt[0];
      }
      case Tile.Dirt:
        return any(GROUND.dirt);
      case Tile.Field:
        return GROUND.field;
      default:
        return any(GROUND.grass);
    }
  }

  private createZones(): void {
    for (const b of this.world.map.bases) {
      const c = this.add.container(0, 0).setDepth(-900).setAlpha(0);
      for (let y = b.zone.y0; y <= b.zone.y1; y++) {
        for (let x = b.zone.x0; x <= b.zone.x1; x++) {
          const s = toScreen(x, y);
          c.add(this.add.image(s.x, s.y, 'tile_zone').setOrigin(0.5, 0).setTint(0xe6c84a));
        }
      }
      this.zoneLayers.set(b.id, c);
    }
  }

/** Asalto: la cuadrícula amarilla marca el suelo libre de la base donde se puede construir. */
  private createAssaultZone(): void {
    const b = this.world.base;
    if (!b) return;
    this.zoneLayers.get(b.id)?.destroy();
    const c = this.add.container(0, 0).setDepth(-900).setAlpha(0.25);
    const w = this.world;
    for (let y = b.zone.y0; y <= b.zone.y1; y++) {
      for (let x = b.zone.x0; x <= b.zone.x1; x++) {
        const i = w.idx(x, y, 0);
        const t = w.tiles[i];
        if (w.objects.has(i) || t === Tile.Wall || t === Tile.Void || t === Tile.Stairs || t === Tile.StairUp || t === Tile.StairDown) continue;
        const s = toScreen(x, y);
        c.add(this.add.image(s.x, s.y, 'tile_zone').setOrigin(0.5, 0).setTint(0xe6c84a));
      }
    }
    this.zoneLayers.set(b.id, c);
  }

  private createLamps(): void {
    this.lampGlows = [];
    this.lampLights = [];
    for (const l of this.world.map.lamps) {
      const s = toScreen(l.x + 0.5, l.y + 0.5);
      this.add.image(s.x, s.y + 2, 'lamp').setOrigin(0.3, 1).setDepth(this.dep(l.x + 0.5, l.y + 0.5, 0));
      this.lampGlows.push(
        this.add.image(s.x + 10, s.y - 58, 'lamp_glow').setDepth(FX_DEPTH + 11).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD),
      );
      this.lampLights.push({ x: s.x + 8, y: s.y + 6, r: 100, power: 0.85 });
    }
  }

  /** De noche en las oleadas; amanece en la pausa. Juntamos todas las luces del momento. */
  private updateLighting(time: number, dt: number): void {
    const ph = this.world.phase;
    const dusk = ph === 'raid' && this.world.timer <= RAID.duskAt ? 0.75 * (1 - this.world.timer / RAID.duskAt) : 0;
    // En un sótano (zona a oscuras) se ve como de noche: solo con la linterna.
    const me = this.world.players.get(this.localId);
    const cave = !!me && (this.world.map.dark ?? []).some((r) => me.level < (r.floors ?? 1) && me.x > r.x0 && me.x < r.x1 + 1 && me.y > r.y0 && me.y < r.y1 + 1);
    this.lighting.fade(Math.max(cave ? 0.93 : 0, ph === 'wave' || ph === 'horde' ? 0.94 : dusk), cave ? dt * 3 : dt);
    const dark = this.lighting.darkness;
    for (const gl of this.lampGlows) gl.setAlpha(dark);
    if (dark <= 0.01) {
      this.lighting.draw([]);
      return;
    }
    const lights: Light[] = [...this.lampLights];
    for (const p of this.world.players.values()) {
      if (!this.shown(p.level)) continue;
      const s = this.scr(p.x, p.y, p.level);
      lights.push({ x: s.x, y: s.y - 6, r: p.alive ? 105 : 60, power: 0.95 });
      if (!p.alive) continue;
      // Linterna hacia donde apunta (el ángulo en pantalla).
      const a = this.scr(p.aimX, p.aimY, p.level);
      lights.push({ x: s.x, y: s.y - 8, r: 280, power: 0.9, angle: Math.atan2(a.y - s.y, a.x - s.x) });
    }
    for (const [i, o] of this.world.objects) {
      if (o.kind !== 'turret' && o.kind !== 'fireTrap') continue;
      const [cx, cy, l] = this.world.cellOf(i);
      if (!this.shown(l)) continue;
      const s = this.scr(cx + 0.5, cy + 0.5, l);
      if (o.kind === 'turret') lights.push({ x: s.x, y: s.y, r: 55, power: 0.5 });
      else if ((o.burn ?? 0) > 0) lights.push({ x: s.x, y: s.y, r: 120 + Math.sin(time * 20 + i) * 10, power: 1 });
    }
    // Faros de los vehículos en marcha.
    for (const v of this.world.vehicles) {
      if (!v.driver || !this.shown(0)) continue;
      const s = this.scr(v.x, v.y, 0);
      const a = this.scr(v.x + Math.cos(v.angle), v.y + Math.sin(v.angle), 0);
      lights.push({ x: s.x, y: s.y - 8, r: 260, power: 0.9, angle: Math.atan2(a.y - s.y, a.x - s.x) });
    }
    for (const t of this.tracers) if (t.flash) lights.push({ x: t.x0, y: t.y0 + GUN_HEIGHT, r: 110, power: 0.8 });
    for (const r of this.rings) {
      const s = this.scr(r.x, r.y, r.l);
      lights.push({ x: s.x, y: s.y, r: 260, power: r.ttl / r.max });
    }
    for (const sp of this.world.spits) {
      if (!this.shown(sp.level)) continue;
      const t = Math.min(1, sp.t / sp.dur);
      const s = this.scr(sp.x0 + (sp.x1 - sp.x0) * t, sp.y0 + (sp.y1 - sp.y0) * t, sp.level);
      lights.push({ x: s.x, y: s.y, r: 40, power: 0.6 });
    }
    this.lighting.draw(lights);
  }

  /**
   * Muro fino de (x, y): qué hay a cada lado decide su cara (papel pintado dentro; liso o con
   * ventana fuera). Si al lado hay otro muro (una esquina), se mira en diagonal.
   */
  /** Casillas de azotea (suelo y pretil de la última planta de un bloque con azotea). */
  private terrace: Uint8Array | null = null;

  private isTerrace(x: number, y: number, l: number): boolean {
    const w = this.world;
    if (!this.terrace) {
      const N = w.width * w.height;
      this.terrace = new Uint8Array(N * w.map.levels);
      const top = new Int8Array(N).fill(-1);
      // Si dos edificios se tocan, la casilla compartida es del más alto.
      for (const b of w.map.buildings) {
        for (let cy = b.r.y0; cy <= b.r.y1; cy++) for (let cx = b.r.x0; cx <= b.r.x1; cx++) top[cy * w.width + cx] = Math.max(top[cy * w.width + cx], b.floors - 1);
      }
      for (const b of w.map.buildings) {
        if (!b.terrace) continue;
        const L = b.floors - 1;
        for (let cy = b.r.y0; cy <= b.r.y1; cy++) for (let cx = b.r.x0; cx <= b.r.x1; cx++) if (top[cy * w.width + cx] === L) this.terrace[L * N + cy * w.width + cx] = 1;
      }
    }
    return w.inBounds(x, y) && this.terrace[w.idx(x, y, l)] === 1;
  }

  /** Textura del muro fino y la de su versión baja (sin ventanas), o null si ya es bajo. */
  private thinWall(x: number, y: number, l: number, style: number, isWall: (x: number, y: number) => boolean, blind: Set<number>, indoor: Set<number>): [string, string | null] {
    const w = this.world;
    const mask = w.wallMask(x, y, l);
    // Pretil de azotea: bajo y liso por los dos lados.
    if (this.isTerrace(x, y, l)) return [ensureThinWall(this, style, mask, Face.Plain, Face.Plain, true), null];
    const side = (cands: [number, number][], full: boolean, straight: boolean, k: number): FaceId => {
      const c = cands.find(([cx, cy]) => w.inBounds(cx, cy) && !isWall(cx, cy));
      if (!c) return Face.Plain;
      if (indoor.has(w.tileAt(c[0], c[1], l))) return Face.Inside;
      return full && straight && k % 2 === 1 && !blind.has(y * w.width + x) ? Face.Window : Face.Plain;
    };
    const south = side([[x, y + 1], [x + 1, y + 1], [x - 1, y + 1]], (mask & 10) === 10, isWall(x - 1, y) && isWall(x + 1, y), x);
    const east = side([[x + 1, y], [x + 1, y + 1], [x + 1, y - 1]], (mask & 5) === 5, isWall(x, y - 1) && isWall(x, y + 1), y);
    const plain = (f: FaceId) => (f === Face.Window ? Face.Plain : f);
    return [ensureThinWall(this, style, mask, south, east), ensureThinWall(this, style, mask, plain(south), plain(east), true)];
  }

  private createWalls(): void {
    const o = wallOrigin();
    const w = this.world;
    const indoor = new Set<number>([Tile.Floor, Tile.Stairs, Tile.StairUp, Tile.StairDown]);
    // Edificios sin ventanas (los de la base a nivel 1).
    const blind = new Set<number>();
    for (const b of w.map.buildings) {
      if (b.windows !== false) continue;
      for (let y = b.r.y0; y <= b.r.y1; y++) for (let x = b.r.x0; x <= b.r.x1; x++) blind.add(y * w.width + x);
    }
    for (let l = 0; l < w.map.levels; l++) {
      const isWall = (x: number, y: number) => w.inBounds(x, y) && w.tileAt(x, y, l) === Tile.Wall;
      for (let y = 0; y < w.height; y++) {
        for (let x = 0; x < w.width; x++) {
          if (!isWall(x, y)) continue;
          const style = w.map.wallStyle[w.idx(x, y, l)];
          const [key, low] = style === WallStyle.Ruin ? [ruinKey(x, y), null] : this.thinWall(x, y, l, style, isWall, blind, indoor);
          const s = this.scr(x + 0.5, y + 0.5, l);
          const img = this.add.image(s.x, s.y, key).setOrigin(o.x, o.y).setDepth(this.dep(x + 0.5, y + 0.5, l));
          this.wallImages.push({ img, l, key, low, h: img.displayHeight });
        }
      }
    }
    for (const pt of w.map.portals ?? []) {
      this.drawStairsDown(pt.a.x, pt.a.y);
      this.drawStairsUp(pt.b.x, pt.b.y);
    }
    for (const st of w.map.stairs) {
      this.stairGfx.push({ g: this.drawStair(st.l, st.x, st.y), l: st.l });
      // La que sube a una azotea sale por una caseta que tapa el hueco.
      if (this.isTerrace(st.x, st.y - 3, st.l + 1)) this.stairGfx.push({ g: this.drawStairHouse(st.l + 1, st.x, st.y), l: st.l + 1 });
    }
    // Felpudos en las puertas.
    for (const d of w.map.doors) {
      const s = toScreen(d.x, d.y);
      this.add.image(s.x, s.y, 'doormat').setOrigin(0.5, 0).setDepth(-690);
    }
  }

  /** Escalera que baja al sótano: un hueco en el suelo con escalones que se pierden en lo oscuro. */
  private drawStairsDown(x: number, y: number): void {
    const g = this.add.graphics().setDepth(-640);
    const pt = (px: number, py: number, z = 0) => {
      const s = toScreen(px, py);
      return new Phaser.Math.Vector2(s.x, s.y - z);
    };
    const quad = (pts: [number, number][], color: number) => {
      g.fillStyle(color, 1);
      g.fillPoints(pts.map(([a, b]) => pt(a, b)), true);
    };
    quad([[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], 0x0c0d12);
    // Escalones: del borde sur hacia el norte, cada vez más oscuros (bajan).
    const n = 6;
    for (let i = 0; i < n; i++) {
      const v0 = y + 1 - (i + 1) / n;
      const v1 = v0 + 0.6 / n;
      const c = Phaser.Display.Color.GetColor(150 - i * 22, 124 - i * 19, 96 - i * 15);
      quad([[x + 0.1, v0], [x + 0.9, v0], [x + 0.9, v1], [x + 0.1, v1]], c);
    }
    // Barandillas a los lados.
    const rail = this.add.graphics().setDepth(this.dep(x + 0.5, y + 1, 0));
    rail.lineStyle(2, 0x3a3c48, 1);
    for (const u of [x + 0.04, x + 0.96]) {
      const a = pt(u, y + 1, 16);
      const b = pt(u, y, 16);
      rail.lineBetween(a.x, a.y, b.x, b.y);
      for (const v of [y + 1, y + 0.5, y]) {
        const p0 = pt(u, v, 0);
        const p1 = pt(u, v, 16);
        rail.lineBetween(p0.x, p0.y, p1.x, p1.y);
      }
    }
  }

  /** Escalera del sótano que sube a la comisaría: tramo hacia el norte que acaba en la oscuridad. */
  private drawStairsUp(x: number, y: number): void {
    const g = this.add.graphics().setDepth(this.dep(x + 0.5, y + 0.5, 0));
    const pt = (px: number, py: number, z: number) => {
      const s = toScreen(px, py);
      return new Phaser.Math.Vector2(s.x, s.y - z);
    };
    const quad = (pts: [number, number, number][], color: number) => {
      g.fillStyle(color, 1);
      g.fillPoints(pts.map(([a, b, c]) => pt(a, b, c)), true);
    };
    const steps = 6;
    const run = 1 / steps;
    const rise = 30 / steps;
    for (let i = 0; i < steps; i++) {
      const ya = y + 1 - i * run;
      quad([[x + 1, ya, 0], [x + 1, ya - run, 0], [x + 1, ya - run, (i + 1) * rise], [x + 1, ya, (i + 1) * rise]], 0x5a5048);
    }
    for (let i = steps - 1; i >= 0; i--) {
      const ya = y + 1 - i * run;
      const z = (i + 1) * rise;
      quad([[x, ya - run, z], [x + 1, ya - run, z], [x + 1, ya, z], [x, ya, z]], i % 2 ? 0x8a8478 : 0x9a9488);
      quad([[x, ya, z - rise], [x + 1, ya, z - rise], [x + 1, ya, z], [x, ya, z]], 0x6a645a);
    }
    g.lineStyle(2, 0x3a3c48, 1);
    const a = pt(x + 0.06, y + 1, 18);
    const b = pt(x + 0.06, y, 48);
    g.lineBetween(a.x, a.y, b.x, b.y);
  }

  /** Caseta de la escalera en una azotea (planta l): tapa el hueco y se abre al norte, por donde sales. */
  private drawStairHouse(l: number, x: number, y: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics().setDepth(l * LV + depthOf(x + 0.5, y + 0.5));
    const pt = (px: number, py: number, z: number) => {
      const s = toScreen(px, py);
      return new Phaser.Math.Vector2(s.x, s.y - l * FH - z);
    };
    const quad = (pts: [number, number, number][], color: number) => {
      g.fillStyle(color, 1);
      g.fillPoints(pts.map(([a, b, c]) => pt(a, b, c)), true);
    };
    const h = 30;
    const x0 = x - 0.05;
    const x1 = x + 1.05;
    const y0 = y - 1;
    const y1 = y + 1.05;
    const c = 0x9a968e;
    quad([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]], 0x7a766f); // este
    quad([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]], c); // sur
    quad([[x0 - 0.08, y0 - 0.08, h], [x1 + 0.08, y0 - 0.08, h], [x1 + 0.08, y1 + 0.08, h], [x0 - 0.08, y1 + 0.08, h]], 0xb4b0a8); // techo
    // Rejilla de ventilación en la cara sur y el canto del techo.
    quad([[x + 0.3, y1, 12], [x + 0.7, y1, 12], [x + 0.7, y1, 20], [x + 0.3, y1, 20]], 0x5f5c57);
    g.lineStyle(1, 0x3a3c48, 1);
    const a = pt(x0, y1, 0);
    const b = pt(x0, y1, h);
    g.lineBetween(a.x, a.y, b.x, b.y);
    const e = pt(x1, y1, 0);
    const f = pt(x1, y1, h);
    g.lineBetween(e.x, e.y, f.x, f.y);
    return g;
  }

  /**
   * Tramo de escalera de la planta l: sube hacia el norte desde el borde sur de (x, y)
   * hasta el borde sur de (x, y - 3), donde empieza la planta de arriba.
   */
  private drawStair(l: number, x: number, y: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics().setDepth(l * LV + depthOf(x, y - 2) - 5);
    const pt = (px: number, py: number, z: number) => {
      const s = toScreen(px, py);
      return new Phaser.Math.Vector2(s.x, s.y - l * FH - z);
    };
    const quad = (pts: [number, number, number][], color: number) => {
      g.fillStyle(color, 1);
      g.fillPoints(pts.map(([a, b, c]) => pt(a, b, c)), true);
    };
    const steps = 9;
    const run = 3 / steps;
    const rise = FH / steps;
    const y0 = y + 1;
    // Lateral este (se ve) en forma de cuña escalonada.
    for (let i = 0; i < steps; i++) {
      const ya = y0 - i * run;
      quad([[x + 1, ya, 0], [x + 1, ya - run, 0], [x + 1, ya - run, (i + 1) * rise], [x + 1, ya, (i + 1) * rise]], 0x6a5040);
    }
    // Peldaños de atrás adelante: huella y tabica.
    for (let i = steps - 1; i >= 0; i--) {
      const ya = y0 - i * run;
      const z = (i + 1) * rise;
      quad([[x, ya - run, z], [x + 1, ya - run, z], [x + 1, ya, z], [x, ya, z]], i % 2 ? 0xb89470 : 0xc8a47e);
      quad([[x, ya, z - rise], [x + 1, ya, z - rise], [x + 1, ya, z], [x, ya, z]], 0x8a6a50);
    }
    // Barandilla en el lado oeste.
    g.lineStyle(2, 0x3a3c48, 1);
    const a = pt(x + 0.06, y0, 22);
    const b = pt(x + 0.06, y0 - 3, FH + 22);
    g.lineBetween(a.x, a.y, b.x, b.y);
    for (let i = 0; i <= 3; i++) {
      const p0 = pt(x + 0.06, y0 - i, (i / 3) * FH);
      const p1 = pt(x + 0.06, y0 - i, (i / 3) * FH + 22);
      g.lineBetween(p0.x, p0.y, p1.x, p1.y);
    }
    return g;
  }

  private createEmitters(): void {
    const mk = (tint: number[], cfg: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig = {}) =>
      this.add
        .particles(0, 0, 'px', {
          speed: { min: 40, max: 150 },
          angle: { min: 200, max: 340 },
          lifespan: { min: 250, max: 550 },
          gravityY: 420,
          scale: { start: 1.6, end: 0.6 },
          tint,
          emitting: false,
          ...cfg,
        })
        .setDepth(FX_DEPTH);
    this.emitters = {
      blood: mk([0x5d8a3c, 0x3f6b2a, 0x8fc46a]),
      wood: mk([0xc89a5c, 0x8a6234, 0xe0bd85]),
      metal: mk([0xa9b2bd, 0x6c6e73, 0xc8d0da]),
      dust: mk([0xb9a98a, 0x9a8c70], { gravityY: -20, speed: { min: 10, max: 40 }, angle: { min: 0, max: 360 }, scale: { start: 2.5, end: 0 } }),
      spark: mk([0xffe08a, 0xffb347], { lifespan: { min: 100, max: 220 }, gravityY: 0, speed: { min: 60, max: 160 }, angle: { min: 0, max: 360 } }),
      fire: mk([0xffd860, 0xff8a2a, 0xe0401f], { gravityY: -120, speed: { min: 10, max: 45 }, angle: { min: 240, max: 300 }, lifespan: { min: 250, max: 500 }, scale: { start: 3, end: 0 } }),
      acid: mk([0x9cff4a, 0x7ad83a, 0xd8ff8a], { speed: { min: 30, max: 110 }, scale: { start: 2, end: 0.4 } }),
      boom: mk([0xffe08a, 0xff8a2a, 0xe0401f, 0x5a5050], { gravityY: 60, speed: { min: 60, max: 260 }, angle: { min: 0, max: 360 }, lifespan: { min: 300, max: 700 }, scale: { start: 4, end: 0 } }),
    };
    this.searchPrompt = this.add
      .text(0, 0, '', { fontFamily: '"Chakra Petch", sans-serif', fontStyle: 'bold', fontSize: '12px', color: '#ffffff', backgroundColor: '#1a1c2ccc', padding: { x: 4, y: 2 }, align: 'center' })
      .setOrigin(0.5, 1)
      .setDepth(FX_DEPTH + 1)
      .setResolution(2)
      .setVisible(false);
  }

  // -------------------------------------------------------- cámara e input

  private zoomFor(): number {
    const z = Math.round((this.scale.height / 720) * 2) / 2;
    return Phaser.Math.Clamp(z, 1, 3);
  }

  private setupCamera(): void {
    const { width: W, height: H } = this.world;
    const cam = this.cameras.main;
    const pad = 160;
    cam.setBounds(-H * (TILE_W / 2) - pad, -pad, (W + H) * (TILE_W / 2) + pad * 2, (W + H) * (TILE_H / 2) + pad * 2);
    cam.setZoom(this.zoomFor());
    hiFilter(this, cam.zoom);
    const onResize = () => {
      cam.setZoom(this.zoomFor());
      hiFilter(this, cam.zoom);
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));
  }

  private setupInput(): void {
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,E,UP,DOWN,LEFT,RIGHT,SPACE', false) as Keys;
    this.input.mouse?.disableContextMenu();

    kb.on('keydown-B', () => this.toggleBuild());
    kb.on('keydown-Q', () => (this.pendingSwitch = 1));
    // E: un toque sube o baja del vehículo; mantenerla rebusca.
    kb.on('keydown-E', (ev: KeyboardEvent) => {
      if (this.world.phase === 'home') {
        if (!ev.repeat && this.playing && !this.fighting) this.useHome();
        return;
      }
      if (!ev.repeat) this.eDownAt = this.time.now;
    });
    kb.on('keyup-E', () => {
      if (this.eDownAt >= 0 && this.time.now - this.eDownAt < 250) this.pendingVehicle = true;
      this.eDownAt = -1;
    });
    kb.on('keydown-M', () => {
      const muted = sound.toggleMute();
      if (this.world.phase !== 'menu') this.hud.toast(muted ? 'Sonido quitado (M para volver a ponerlo)' : 'Sonido activado');
    });
    kb.on('keydown-F', () => (this.pendingMelee = 'switch'));
    // Mochila (solo en las salidas): Tab la abre; R coge todo de lo rebuscado.
    kb.addCapture('TAB');
    kb.on('keydown-TAB', () => {
      if (this.playing && this.world.raiding) this.hud.bag.toggle();
    });
    // R: con lo rebuscado abierto, coger todo; si no, recargar.
    kb.on('keydown-R', () => {
      if (!this.playing) return;
      if (this.hud.bag.lootCell !== null) this.hud.bag.takeAll();
      else this.pendingReload = true;
    });
    this.hud.bag.onFail = (msg) => this.hud.toast(msg);
    this.hud.bag.onOp = (op) => {
      if (this.playing) this.pendingInv.push(op);
    };
    kb.on('keydown-G', () => (this.pendingMelee = 'drop'));
    // Rueda: la mano pasa del arma de fuego a la de cuerpo a cuerpo y al revés.
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (dy !== 0 && !this.hud.bag.busy) this.pendingHand = true;
    });
    // Escape: primero sale del modo construcción; si no, pausa o reanuda.
    kb.on('keydown-ESC', () => {
      if (this.buildMode && !this.paused) this.toggleBuild(false);
      else this.setPaused(!this.paused);
    });
    // Si cambias de pestaña o minimizas, la partida se pausa sola.
    const onHide = () => {
      if (document.hidden) this.setPaused(true);
    };
    document.addEventListener('visibilitychange', onHide);
    this.events.once('shutdown', () => document.removeEventListener('visibilitychange', onHide));
    const numbers = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE'];
    BUILD_ORDER.forEach((kind, n) =>
      kb.on(`keydown-${numbers[n]}`, () => {
        // En una salida, los números usan las casillas de uso rápido.
        if (this.world.raiding) {
          if (this.playing) this.pendingUse = n;
        } else if (this.fighting && !this.buildMode && n < SUPPLY_ORDER.length) {
          // Asalto, sin construir: 1 venda, 2 comida, 3 fruta, 4 adrenalina (del almacén).
          if (this.playing) this.pendingSupply = SUPPLY_ORDER[n];
        } else this.selectBuild(kind);
      }),
    );

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      // Clic derecho fuera del modo construcción: lanzar una granada.
      if (!this.buildMode && this.playing && p.rightButtonDown() && !this.hud.bag.busy && !(this.world.phase === 'home' && !this.fighting)) this.pendingGrenade = true;
      if (!this.buildMode || !this.playing) return;
      const cell = this.cursorCell();
      // Clic derecho en el modo construcción: derribar.
      if (p.rightButtonDown()) this.pendingAction = { cx: cell.x, cy: cell.y, kind: this.buildKind, demolish: true };
      else if (p.leftButtonDown()) this.pendingAction = { cx: cell.x, cy: cell.y, kind: this.buildKind };
    });
  }

  private get playing(): boolean {
    const ph = this.world.phase;
    return !this.paused && (ph === 'prep' || ph === 'wave' || ph === 'raid' || ph === 'horde' || ph === 'home');
  }

  private setPaused(on: boolean): void {
    if (on === this.paused) return;
    if (on && !this.playing) return; // solo se pausa una partida en marcha
    this.paused = on;
    this.acc = 0;
    this.pendingAction = null;
    this.pendingSwitch = 0;
    this.pendingMelee = null;
    if (!on) {
      this.hud.hidePause();
      return;
    }
    this.hud.showPause({
      resume: () => this.setPaused(false),
      menu: () => {
        this.finishRun(false);
        this.scene.restart({});
      },
    });
  }

  private toggleBuild(on = !this.buildMode): void {
    if (!this.playing) return;
    if (this.world.raiding && on) {
      this.hud.toast('En una salida no se construye: se construye en la base');
      return;
    }
    this.buildMode = on;
  }

  private selectBuild(kind: BuildKind): void {
    if (!this.playing || this.world.raiding) return;
    if (!this.world.unlocked.has(kind)) {
      this.hud.toast(`Te falta el plano: ${BUILDABLES[kind].label.toLowerCase()}. Rompe objetos para encontrarlo`);
      return;
    }
    this.buildKind = kind;
    this.buildMode = true;
  }

  private cursorWorld(offset = 0): { x: number; y: number } {
    const p = this.input.activePointer;
    const wp = this.cameras.main.getWorldPoint(p.x, p.y);
    const me = this.world.players.get(this.localId);
    const up = me ? this.lift(me.x, me.y, me.level) : 0;
    return toWorld(wp.x, wp.y + offset + up);
  }

  private cursorCell(): { x: number; y: number } {
    const w = this.cursorWorld();
    return { x: Math.floor(w.x), y: Math.floor(w.y) };
  }

  private takeVehicle(): boolean {
    const v = this.pendingVehicle;
    this.pendingVehicle = false;
    return v;
  }

  private takeUse(): number | undefined {
    const u = this.pendingUse;
    this.pendingUse = -1;
    return u >= 0 ? u : undefined;
  }

  private pendingHand = false;
  private pendingGrenade = false;
  private pendingReload = false;
  private pendingSupply: Supply | undefined;

  /** Lee y borra una acción de un solo tick. */
  private takeFlag(k: 'pendingHand' | 'pendingGrenade' | 'pendingReload'): boolean {
    const v = this[k];
    this[k] = false;
    return v;
  }

  private takeSwitch(): number {
    const s = this.pendingSwitch;
    this.pendingSwitch = 0;
    return s;
  }

  private readInput(): PlayerInput {
    const k = this.keys;
    const sx = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    const sy = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    // Arriba en pantalla = (-1, -1) en el mundo; derecha = (1, -1).
    let mx = sx + sy;
    let my = sy - sx;
    const l = Math.hypot(mx, my);
    if (l > 0) {
      mx /= l;
      my /= l;
    }
    const aim = this.cursorWorld(GUN_HEIGHT);
    const pointer = this.input.activePointer;
    const home = this.world.phase === 'home' && !this.fighting;
    const action = this.pendingAction;
    this.pendingAction = null;
    const meleeAction = this.pendingMelee;
    this.pendingMelee = null;
    return {
      moveX: mx,
      moveY: my,
      aimX: aim.x,
      aimY: aim.y,
      shoot: !home && !this.buildMode && !this.hud.bag.busy && pointer.leftButtonDown(),
      melee: !home && k.SPACE.isDown,
      use: this.takeUse(),
      inv: this.pendingInv.shift(),
      search: k.E.isDown,
      switchGun: this.takeSwitch(),
      toggleHand: this.takeFlag('pendingHand'),
      grenade: this.takeFlag('pendingGrenade'),
      reload: this.takeFlag('pendingReload'),
      supply: (() => {
        const s = this.pendingSupply;
        this.pendingSupply = undefined;
        return s;
      })(),
      switchMelee: meleeAction === 'switch',
      dropMelee: meleeAction === 'drop',
      vehicle: this.takeVehicle(),
      action,
    };
  }

  // -------------------------------------------------------------- partida

  private focusBase(id: string, animate: boolean): void {
    const b = this.world.map.bases.find((x) => x.id === id);
    if (!b) return;
    // De fondo del menú: el pueblo, sin la cuadrícula de construir.
    for (const layer of this.zoneLayers.values()) layer.setVisible(false);
    const s = toScreen((b.zone.x0 + b.zone.x1 + 1) / 2, (b.zone.y0 + b.zone.y1 + 1) / 2);
    const cam = this.cameras.main;
    if (animate) cam.pan(s.x, s.y + 60, 700, 'Sine.easeInOut', true);
    else cam.centerOn(s.x, s.y + 60);
  }

  /** Superviviente que se puede rescatar en la zona: tras la historia del hospital, si queda sitio en los barracones. */
  private rescueFor(zone: ZoneId): SurvivorId | null {
    const p = this.progress;
    if ((p.story.hospital ?? 0) < ZONES.hospital.story.length) return null;
    if (p.survivors.length >= this.beds()) return null;
    return SURVIVOR_ORDER.find((id) => SURVIVORS[id].zone === zone && !p.survivors.includes(id)) ?? null;
  }

  /** ¿Hay un asalto a la base en marcha (preparando o luchando)? */
  private get fighting(): boolean {
    const a = this.world.assault;
    return !!a && (a.stage === 'prep' || a.stage === 'fight');
  }

  private assaultNote(escaped: boolean): string[] {
    if (!escaped) return [];
    const left = this.progress.assault.left;
    return [left > 0 ? `Asalto a la base: dentro de ${left} ${left === 1 ? 'salida' : 'salidas'}` : '¡Al volver, los zombis asaltan la base!'];
  }

  /** Materiales al construir en la base fuera de un asalto (para pasar al almacén lo gastado). */
  private homeRes: Record<Resource, number> | null = null;

  /**
   * Construir en la base sin asalto: lo gastado (o lo devuelto al derribar) se apunta en el
   * almacén y las defensas se guardan enseguida, para no perder nada si se cierra la pestaña.
   */
  private syncHomeBuild(): void {
    if (!this.homeRes || this.world.assault || this.world.phase !== 'home') return;
    const me = this.world.players.get(this.localId);
    if (!me) return;
    let changed = false;
    const st = this.progress.stash;
    for (const r of Object.keys(this.homeRes) as Resource[]) {
      const d = me.inventory[r] - this.homeRes[r];
      if (d === 0) continue;
      changed = true;
      if (d < 0) stashTake(st, r, -d);
      else st.items[r] = (st.items[r] ?? 0) + d;
      this.homeRes[r] = me.inventory[r];
    }
    const n = this.world.builtDefenses().length;
    if (!changed && n === this.progress.defenses.length) return;
    this.progress.defenses = this.world.builtDefenses();
    saveProgress(this.progress);
  }

  /** Materiales del almacén al empezar el asalto (lo que falte al acabar se gastó en defensas). */
  private assaultRes: Partial<Record<Resource, number>> = {};
  private lastStolenNote = -99;

  private beginAssault(): void {
    // Lo construido antes en la base, ya apuntado; desde aquí manda el asalto.
    this.syncHomeBuild();
    this.homeRes = null;
    this.buildMode = false;
    const pr = this.progress;
    this.unlockedBefore = unlockedKeys(pr);
    this.world.startAssault(pr.assault.done, pr.survivors, pr.stash.blueprints);
    const me = this.world.players.get(this.localId);
    if (me) {
      for (const r of Object.keys(me.inventory) as Resource[]) {
        me.inventory[r] = pr.stash.items[r] ?? 0;
        this.assaultRes[r] = me.inventory[r];
      }
    }
    this.armForAssault();
    this.freeDefenses();
    this.createAssaultZone();
    // De entrada, la primera defensa que se pueda pagar (si no, todo el suelo saldría en rojo).
    if (me) {
      const can = BUILD_ORDER.find((k) => this.world.unlocked.has(k) && (Object.entries(this.world.costFor(me, k)) as [Resource, number][]).every(([r, n]) => me.inventory[r] >= n));
      if (can) this.buildKind = can;
    }
    this.hud.startAssault();
    sound.setMusic('tense');
    this.hud.banner('¡Asalto a la base!', `Tienes ${ASSAULT.prep} s: ${pr.defenses.length > 0 ? 'repara tus defensas y construye más' : 'construye defensas'} (B) con lo del almacén. Unos irán a por ti y otros al almacén a robar`, true);
  }

/** Lo que se sacó del almacén para defender (para descontar lo gastado al acabar). */
  private assaultGear: Partial<Record<ItemId, number>> = {};

  /** En el asalto luchas con lo del almacén: sus armas de fuego, la munición y las granadas. */
  private armForAssault(): void {
    const me = this.world.players.get(this.localId);
    if (!me) return;
    const st = this.progress.stash;
    this.assaultGear = {};
    me.guns = GUN_ORDER.filter((g) => g === 'pistol' || (st.items[`gun_${g}` as ItemId] ?? 0) > 0);
    for (const g of AMMO_GUNS) {
      const id = AMMO[g].pickup as ItemId;
      me.ammo[g] = st.items[id] ?? 0;
      this.assaultGear[id] = me.ammo[g];
    }
    me.mag = {};
    // En la mano, la mejor que tenga munición.
    me.gun = [...me.guns].reverse().find((g) => me.ammo[ammoGun(g)] > 0) ?? 'pistol';
    me.grenades = st.items.grenade ?? 0;
    this.assaultGear.grenade = me.grenades;
    me.supplies = {};
    for (const s of SUPPLY_ORDER) {
      me.supplies[s] = st.items[s] ?? 0;
      this.assaultGear[s] = me.supplies[s];
    }
  }

  /** Con pocas defensas, unas cuantas gratis (pinchos y barricadas) alrededor de la puerta del almacén. */
  private freeDefenses(): void {
    const a = this.world.assault;
    if (!a) return;
    const have = this.world.builtDefenses().length;
    const want = ASSAULT.freeDefenses - have;
    if (want <= 0) return;
    const sx = Math.floor(a.store.x);
    const sy = Math.floor(a.store.y);
    const spots: { x: number; y: number }[] = [];
    for (let r = 2; r <= 4 && spots.length < 40; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r) spots.push({ x: sx + dx, y: sy + dy });
    }
    const list: SavedDefense[] = [];
    for (const s of spots) {
      if (list.length >= want) break;
      const i = this.world.idx(s.x, s.y, 0);
      if (!this.world.inBounds(s.x, s.y) || this.world.objects.has(i)) continue;
      const t = this.world.tiles[i];
      if (t === Tile.Wall || t === Tile.Void || t === Tile.Stairs || t === Tile.StairUp || t === Tile.StairDown) continue;
      // Pinchos casi todo (no cierran el paso); alguna barricada.
      const kind: BuildKind = list.length % 3 === 2 ? 'barricade' : 'spikes';
      list.push({ x: s.x, y: s.y, kind, hp: BUILDABLES[kind].hp });
    }
    this.world.placeDefenses(list);
    if (list.length > 0) this.hud.toast(`Defensas gratis: ${list.length} junto al almacén (pinchos y barricadas)`);
  }

  private endAssault(won: boolean, stolen: number): void {
    if (this.ended) return;
    this.ended = true;
    this.buildMode = false;
    const pr = this.progress;
    const st = pr.stash;
    const n = pr.assault.done;
    const lines: string[] = [];
    const me = this.world.players.get(this.localId);
    // Lo gastado en defensas sale del almacén.
    const spent: string[] = [];
    for (const [r, had] of Object.entries(this.assaultRes) as [Resource, number][]) {
      const k = had - (me?.inventory[r] ?? had);
      if (k > 0) spent.push(`${ITEMS[r].label.toLowerCase()} ×${stashTake(st, r, k)}`);
    }
    if (spent.length > 0) lines.push(`Gastado en defensas: ${spent.join(', ')}`);
    // Munición y granadas gastadas, también del almacén.
    const used: string[] = [];
    for (const [id, had] of Object.entries(this.assaultGear) as [ItemId, number][]) {
      const left = id === 'grenade' ? (me?.grenades ?? had) : (SUPPLY_ORDER as string[]).includes(id) ? (me?.supplies?.[id as Supply] ?? had) : (() => { const g = AMMO_GUNS.find((x) => AMMO[x].pickup === id); return g && me ? me.ammo[g] : had; })();
      const k = had - left;
      if (k > 0) used.push(`${ITEMS[id].label.toLowerCase()} ×${stashTake(st, id, k)}`);
    }
    if (used.length > 0) lines.push(`Gastado en la pelea: ${used.join(', ')}`);
    // Cada robo se lleva hasta 5 de un montón al azar; si caes, además una parte de todo.
    const taken = new Map<ItemId, number>();
    const take = (id: ItemId, k: number) => {
      const got = stashTake(st, id, k);
      if (got > 0) taken.set(id, (taken.get(id) ?? 0) + got);
    };
    for (let i = 0; i < stolen; i++) {
      const ids = (Object.keys(st.items) as ItemId[]).filter((id) => (st.items[id] ?? 0) > 0 && STEALABLE.has(ITEMS[id].kind));
      if (ids.length === 0) break;
      take(ids[Math.floor(Math.random() * ids.length)], 5);
    }
    if (!won) for (const id of Object.keys(st.items) as ItemId[]) take(id, Math.floor((st.items[id] ?? 0) * ASSAULT.lose));
    if (taken.size > 0) lines.push(`${won ? 'Te han robado' : 'Has perdido'}: ${[...taken].map(([id, k]) => `${ITEMS[id].label.toLowerCase()} ×${k}`).join(', ')}`);
    else if (won) lines.push('No han robado nada del almacén.');
    if (won) {
      const reward: ItemStack[] = [
        { id: 'ammo', n: 20 + 10 * n },
        { id: 'metal', n: 10 + 5 * n },
        { id: 'parts', n: 2 + n },
      ];
      addHaul(st, { items: reward, blueprints: [] }, storageCap(pr));
      const xp = 60 + 30 * n;
      pr.xp += xp;
      pr.assault.done++;
      lines.push(`Premio: ${reward.map((s) => `${ITEMS[s.id].label.toLowerCase()} ×${s.n}`).join(', ')} y ${xp} de experiencia`);
    }
    const down = this.world.escorts.filter((e) => e.state === 'down').length;
    if (down > 0) lines.push(`${down === 1 ? 'Un superviviente quedó herido' : `${down} supervivientes quedaron heridos`}: se recuperan para el siguiente asalto.`);
    // Lo construido se queda en la base (con lo que le quede de vida) para el siguiente asalto.
    pr.defenses = this.world.builtDefenses();
    if (pr.defenses.length > 0) lines.push(`Defensas en pie: ${pr.defenses.length} (se quedan; repáralas en la próxima preparación).`);
    pr.assault.left = ASSAULT.every;
    lines.push(`Siguiente asalto: dentro de ${ASSAULT.every} salidas.`);
    pr.kills += this.world.kills;
    const after = unlockedKeys(pr);
    for (const u of UNLOCKS) if (after.has(`${u.kind}:${u.target}`) && !this.unlockedBefore.has(`${u.kind}:${u.target}`)) lines.push(`¡Desbloqueado! ${UNLOCK_KIND_LABEL[u.kind]}: ${u.label}`);
    saveProgress(pr);
    sound.setMusic('off');
    sound.play(won ? 'win' : 'lose');
    this.time.delayedCall(1200, () => this.hud.showAssaultEnd(won, lines, () => this.scene.restart({ home: true })));
  }

  private beds(): number {
    return BARRACKS_BEDS[levelIn(this.progress.base, 'barracks')];
  }

  /** Salida al pueblo (modo extracción). */
  private startRaid(options: GameOptions, kit?: RaidKit, zone: ZoneId = 'pueblo'): void {
    // Tu vehículo: gasta su gasolina del almacén (si no hay, vas a pie).
    let own = kit?.vehicle ?? null;
    if (own && (this.progress.garage.wrecked.includes(own) || (this.progress.stash.items.fuel ?? 0) < OWN_VEHICLES[own].fuel)) own = null;
    if (own) stashTake(this.progress.stash, 'fuel', OWN_VEHICLES[own].fuel);
    this.world.startRaid(options, this.progress.story[zone] ?? 0, zone, this.rescueFor(zone), own);
    // Los planos que ya tienes no vuelven a salir.
    for (const k of this.progress.stash.blueprints) this.world.unlocked.add(k);
    this.unlockedBefore = unlockedKeys(this.progress);
    const p = this.world.addPlayer(this.localId, loadoutOf(this.progress));
    if (kit) this.world.equipRaid(p, kit);
    // Un banquete de la cocina: te lo comes antes de salir (más vida máxima esta salida).
    let feast = false;
    if (stashTake(this.progress.stash, 'feast', 1) > 0) {
      p.maxHp += FEAST_HP;
      p.hp = p.maxHp;
      feast = true;
    }
    this.progress.raids.played++;
    this.progress.zoneRuns[zone] = (this.progress.zoneRuns[zone] ?? 0) + 1;
    saveProgress(this.progress);
    for (const layer of this.zoneLayers.values()) layer.setVisible(false);
    this.hud.startGame();
    this.createExits();
    sound.setMusic('tense');
    sound.setAmbient(true, false);
    this.minimap = new Minimap(document.getElementById('minimap') as HTMLCanvasElement, this.world);
    this.syncViews(0, 0);
    const view = this.players.get(this.localId)!;
    this.cameras.main.startFollow(view.body, true, 0.12, 0.12, 0, 20);
    this.handleEvents();
    if (feast) this.time.delayedCall(4200, () => this.hud.notice('Banquete', `Has comido bien antes de salir: +${FEAST_HP} de vida máxima en esta salida.`, 4));
    if (own) this.time.delayedCall(own && feast ? 9000 : 4200, () => this.hud.notice(`Tu ${OWN_VEHICLES[own!].label.toLowerCase()}`, 'Espera junto a la entrada: mantén E a su lado para usar el maletero. Es una salida más, pero los zombis que lo oyen lo golpean.', 5));
  }

  /** Puntos de salida: un círculo verde que late, su nombre encima y una luz para la noche. */
  private createExits(): void {
    for (const e of this.world.raid?.exits ?? []) {
      const s = this.scr(e.x, e.y, 0);
      const g = this.add.graphics().setDepth(-650);
      const views: Phaser.GameObjects.GameObject[] = [g];
      this.exitViews.set(e.id, views);
      const rx = e.r * TILE_W * 0.7;
      const ry = e.r * TILE_H * 0.7;
      g.fillStyle(0x4ad07a, 0.18).fillEllipse(s.x, s.y, rx * 2, ry * 2);
      g.lineStyle(3, 0x4ad07a, 0.9).strokeEllipse(s.x, s.y, rx * 2, ry * 2);
      this.tweens.add({ targets: g, alpha: 0.45, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const label = e.fuel > 0 ? `Salida: coche (${e.fuel} de gasolina)` : `Salida: ${e.label.toLowerCase()}`;
      const t = this.add
        .text(s.x, s.y - 46, label, { fontFamily: '"Chakra Petch", sans-serif', fontStyle: 'bold', fontSize: '14px', color: '#8ff0b0', stroke: '#1a1c2c', strokeThickness: 4 })
        .setOrigin(0.5, 1)
        .setDepth(FX_DEPTH + 3);
      views.push(t);
      this.lampLights.push({ x: s.x, y: s.y, r: 110, power: 0.8 });
    }
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.1);
    if (this.playing) {
      this.acc += dt;
      while (this.acc >= TICK) {
        this.inputs.set(this.localId, this.readInput());
        this.world.step(TICK, this.inputs);
        this.acc -= TICK;
      }
    }
    this.handleEvents();
    this.syncHomeBuild();
    this.updateAudio(dt);
    this.syncViews(time / 1000, dt);
    if (this.world.phase !== 'menu') {
      this.hud.update(this.world, this.localId, this.buildMode, this.buildKind, dt);
      if (this.fighting) this.hud.assaultHint(this.world.players.get(this.localId));
      this.minimap?.update(this.localId, dt);
    }
  }

  /** Oído en el jugador, motor, gemidos, latidos y la cuenta atrás de la pausa. */
  private updateAudio(dt: number): void {
    const me = this.world.players.get(this.localId);
    if (!me || this.world.phase === 'menu') return;
    sound.setListener({ x: me.x, y: me.y, l: me.level });
    const v = me.vehicle !== null ? this.world.vehicles.find((x) => x.id === me.vehicle) : undefined;
    sound.setEngine(v && this.playing ? v.kind : null, v?.speed ?? 0);
    if (!this.playing) return;
    sound.tick(dt, this.world.zombies, { hpFrac: me.hp / me.maxHp, alive: me.alive, searching: me.search !== null });
    if (this.world.phase === 'prep') {
      const left = Math.ceil(this.world.timer);
      if (left !== this.lastTick && left <= 5 && left >= 1) sound.play(left === 1 ? 'tickLast' : 'tick');
      this.lastTick = left;
    }
  }

  private sfx(name: SfxName, x: number, y: number, l: number, vol = 1): void {
    sound.play(name, { x, y, l }, vol);
  }

  private sfxAtPlayer(id: string, name: SfxName): void {
    const p = this.world.players.get(id);
    if (p) this.sfx(name, p.x, p.y, p.level);
  }

  private handleEvents(): void {
    const events = this.world.events.splice(0);
    for (const e of events) this.onEvent(e);
  }

  private onEvent(e: GameEvent): void {
    switch (e.type) {
      case 'shot': {
        if (!this.shown(e.l)) break;
        const a = this.scr(e.x0, e.y0, e.l);
        const b = this.scr(e.x1, e.y1, e.l);
        const turret = e.playerId === 'turret';
        const shooter = this.world.players.get(e.playerId);
        this.sfx(turret ? 'turret' : (shooter?.gun ?? 'pistol'), e.x0, e.y0, e.l, turret ? 0.7 : 1);
        if (turret) {
          // Fogonazo en la boca del cañón y retroceso de la cabeza.
          const v = this.objectViews.get(this.world.idx(Math.floor(e.x0), Math.floor(e.y0), e.l));
          if (v) v.recoil = 1;
          const ang = Math.atan2(b.y - GUN_HEIGHT - (a.y - TURRET_GUN_Z), b.x - a.x);
          const mx = a.x + Math.cos(ang) * 18;
          const my = a.y - TURRET_GUN_Z + Math.sin(ang) * 18;
          this.tracers.push({ x0: mx, y0: my, x1: b.x, y1: b.y - GUN_HEIGHT, ttl: 0.07, flash: true });
          this.emitters.spark.explode(4, mx, my);
        } else {
          this.tracers.push({ x0: a.x, y0: a.y - GUN_HEIGHT, x1: b.x, y1: b.y - GUN_HEIGHT, ttl: 0.06 });
        }
        if (e.hit) this.emitters.spark.explode(3, b.x, b.y - GUN_HEIGHT);
        break;
      }
      case 'shove':
        this.sfx('swing', e.x, e.y, e.l);
        this.swingAt.set(e.playerId, -this.time.now);
        if (e.hit) this.cameras.main.shake(60, 0.002);
        break;
      case 'reload':
        if (e.playerId === this.localId) sound.play(e.done ? 'reloadDone' : 'reload');
        break;
      case 'melee':
        this.sfx('swing', e.x, e.y, e.l);
        this.swings.push({ x: e.x, y: e.y, l: e.l, angle: e.angle, ttl: 0.14, weapon: e.weapon });
        this.swingAt.set(e.playerId, this.time.now);
        break;
      case 'zombieHit': {
        this.sfx('zombieHit', e.x, e.y, e.l);
        if (!this.shown(e.l)) break;
        const s = this.scr(e.x, e.y, e.l);
        this.emitters.blood.explode(5, s.x, s.y - 16);
        break;
      }
      case 'zombieDied': {
        if (e.by === 'device' && this.ranked) this.progress.deviceKills++;
        const s = this.scr(e.x, e.y, e.l);
        const big = e.kind === 'brute' || e.kind === 'boss';
        this.sfx(big ? 'zombieDieBig' : 'zombieDie', e.x, e.y, e.l);
        if (this.shown(e.l)) this.emitters.blood.explode(big ? 40 : 14, s.x, s.y - (big ? 24 : 12));
        this.addSplat(s.x, s.y, e.l);
        if (e.kind === 'boss') this.hud.banner('¡El bruto gigante ha caído!', 'Acaba con los que quedan');
        break;
      }
      case 'explosion': {
        this.sfx('explosion', e.x, e.y, e.l);
        const s = this.scr(e.x, e.y, e.l);
        if (this.shown(e.l)) this.emitters.boom.explode(50, s.x, s.y - 12);
        this.addSplat(s.x, s.y, e.l, 0x2a2420);
        this.rings.push({ x: e.x, y: e.y, l: e.l, r: e.r, ttl: 0.3, max: 0.3, color: 0xffb347 });
        this.shake(e.x, e.y, 0.012);
        break;
      }
      case 'acid': {
        this.sfx('acid', e.x, e.y, e.l);
        const s = this.scr(e.x, e.y, e.l);
        if (this.shown(e.l)) this.emitters.acid.explode(16, s.x, s.y - 4);
        this.addSplat(s.x, s.y, e.l, 0x7ad83a);
        break;
      }
      case 'screamStart':
        this.sfx('screamIn', e.x, e.y, e.l);
        break;
      case 'scream': {
        this.sfx('scream', e.x, e.y, e.l, 1.4);
        this.rings.push({ x: e.x, y: e.y, l: e.l, r: 4, ttl: 0.6, max: 0.6, color: 0xffe08a });
        this.shake(e.x, e.y, 0.015);
        const p = this.world.players.get(this.localId);
        if (e.doctor) this.hud.notice('¡El doctor llama a sus pacientes!', 'Llegan corredores por las escaleras. Muévete o acaba con él rápido.', 4);
        else if (p && Math.hypot(p.x - e.x, p.y - e.y) < 24) this.hud.notice('¡Un chillón ha aullado!', 'Vienen corredores a la carrera hacia donde estaba.', 4);
        break;
      }
      case 'stomp': {
        this.sfx('stomp', e.x, e.y, e.l);
        const s = this.scr(e.x, e.y, e.l);
        if (this.shown(e.l)) this.emitters.dust.explode(40, s.x, s.y);
        this.rings.push({ x: e.x, y: e.y, l: e.l, r: e.r, ttl: 0.45, max: 0.45, color: 0xd8c8a0 });
        this.shake(e.x, e.y, 0.02);
        break;
      }
      case 'bossSpawned':
        sound.play('boss');
        sound.setMusic('boss');
        this.hud.banner('¡Bruto gigante!', 'Pisotea las defensas y llama a los corredores', true);
        break;
      case 'objectHit': {
        this.sfx(this.metallic(e.kind) ? 'metal' : 'wood', e.cx + 0.5, e.cy + 0.5, e.l, 0.8);
        const v = this.objectViews.get(this.world.idx(e.cx, e.cy, e.l));
        if (v) v.shake = 0.15;
        if (!this.shown(e.l)) break;
        const s = this.scr(e.cx + 0.5, e.cy + 0.5, e.l);
        this.debris(e.kind).explode(4, s.x, s.y - 14);
        break;
      }
      case 'objectBroken': {
        this.sfx(this.metallic(e.kind) ? 'metalBreak' : 'woodBreak', e.cx + 0.5, e.cy + 0.5, e.l);
        if (!this.shown(e.l)) break;
        const s = this.scr(e.cx + 0.5, e.cy + 0.5, e.l);
        this.debris(e.kind).explode(18, s.x, s.y - 10);
        this.emitters.dust.explode(10, s.x, s.y - 6);
        break;
      }
      case 'pickup': {
        if (e.playerId !== this.localId) break;
        sound.play(e.kind === 'ammo' || e.kind === 'shells' || e.kind === 'rifleAmmo' || e.kind === 'bolts' ? 'pickupAmmo' : 'pickup', undefined, 0.8);
        const s = this.scr(e.x, e.y, e.l);
        const name = e.item ? ITEMS[e.item].label.toLowerCase() : RESOURCE_LABEL[e.kind];
        const color = e.item && ITEMS[e.item].kind !== 'material' && ITEMS[e.item].kind !== 'ammo' ? '#d8e0ea' : PICKUP_COLOR[e.item && e.item in PICKUP_COLOR ? (e.item as keyof typeof PICKUP_COLOR) : e.kind];
        this.floatText(s.x, s.y - 20, `+${e.amount} ${name}`, color);
        break;
      }
      case 'missionFound': {
        sound.play('found');
        this.hud.notice(e.story ? e.title : `Pista: ${e.title}`, e.text, e.story ? 6 : 5.5);
        break;
      }
      case 'ownHit':
        this.sfx('metal', e.x, e.y, 0, 0.8);
        if (this.world.time - this.lastOwnHit > 6) {
          this.lastOwnHit = this.world.time;
          const o = this.world.own ? this.world.objects.get(this.world.own.cell) : undefined;
          this.hud.toast(`¡Están golpeando tu vehículo!${o ? ` (${Math.ceil((o.hp / o.maxHp) * 100)} %)` : ''}`);
        }
        break;
      case 'ownWrecked': {
        this.sfx('metalBreak', e.x, e.y, 0);
        this.hud.notice(`Han destrozado tu ${e.label.toLowerCase()}`, 'Lo del maletero se ha perdido. Repáralo en el garaje.', 5);
        for (const v of this.exitViews.get('vehiculo') ?? []) v.destroy();
        this.exitViews.delete('vehiculo');
        break;
      }
      case 'assaultWave':
        sound.setMusic('action');
        this.hud.banner(`Oleada ${e.wave} de ${e.waves}`, '¡Ya vienen! Por la puerta y por los huecos de la valla', true);
        break;
      case 'assaultBreak':
        sound.setMusic('tense');
        this.hud.banner('Un respiro', `La oleada ${e.next} llega en ${ASSAULT.between} s: repara y recarga`);
        break;
      case 'assaultEnd':
        this.endAssault(e.won, e.stolen);
        break;
      case 'stolen':
        if (this.world.time - this.lastStolenNote > 5) {
          this.lastStolenNote = this.world.time;
          this.hud.toast('¡Te están robando del almacén! Ve a su puerta');
        }
        break;
      case 'guardDown':
        this.hud.toast(`${e.name} está herido y deja de disparar`);
        break;
      case 'escortJoin':
        sound.play('unlock');
        this.hud.notice(`${e.name} te sigue`, 'Llévalo a una salida. Los zombis también van a por él: protégelo.', 4);
        break;
      case 'escortHurt':
        this.sfx('hurt', e.x, e.y, e.l);
        break;
      case 'escortDied': {
        this.hud.notice(`${e.name} ha muerto`, 'No ha podido ser. Puede que otra vez encuentres a alguien.', 5);
        const s = this.scr(e.x, e.y, e.l);
        this.addSplat(s.x, s.y, e.l, 0x8a1f1f);
        break;
      }
      case 'rescued':
        this.hud.notice(`¡${e.name} a salvo!`, 'Se queda a vivir en tu base.', 5);
        break;
      case 'missionDone': {
        sound.play('unlock');
        this.hud.notice(`¡Misión cumplida!`, `${e.title}${e.after ? ` · ${e.after}` : ''} · el premio, al volver con vida`, 5);
        break;
      }
      case 'raidEvent': {
        sound.play('boss');
        this.hud.notice('¡Atención!', e.text, 5);
        break;
      }
      case 'xp': {
        if (e.playerId !== this.localId) break;
        const s = this.scr(e.x, e.y, e.l);
        this.floatText(s.x + 14, s.y - 40, `+${e.n} exp`, '#c9a0ff');
        const p = this.world.players.get(this.localId);
        const total = this.progress.xp + (p?.xp ?? 0);
        const now = levelOf(total).level;
        if (now > levelOf(total - e.n).level) {
          sound.play('unlock');
          this.hud.banner(`¡Nivel ${now}!`, 'Vuelve con vida para quedártelo y gastar el punto en la base');
        }
        break;
      }
      case 'door': {
        const x = e.cx + 0.5;
        const y = e.cy + 0.5;
        const mine = e.playerId === this.localId;
        if (e.what === 'open' || e.what === 'unlock') this.sfx('doorOpen', x, y, 0);
        else if (e.what === 'close') this.sfx('doorClose', x, y, 0);
        else if (e.what === 'hit') this.sfx(e.glass ? 'metal' : 'wood', x, y, 0);
        else if (e.what === 'forced') this.sfx('woodBreak', x, y, 0);
        else if (e.what === 'broken') {
          this.sfx(e.glass ? 'glassBreak' : 'woodBreak', x, y, 0);
          if (this.shown(0)) {
            const s = this.scr(x, y, 0);
            if (e.glass) this.emitters.spark.explode(16, s.x, s.y - 18);
            else this.emitters.wood.explode(18, s.x, s.y - 14);
            this.emitters.dust.explode(8, s.x, s.y - 6);
          }
          const me = this.world.players.get(this.localId);
          if (e.glass && me && Math.hypot(me.x - x, me.y - y) < 8) this.hud.toast('¡Cristal roto! Eso se ha oído desde lejos');
        }
        if (!mine) break;
        if (e.what === 'unlock') this.hud.toast('Abres con la llave');
        else if (e.what === 'forced') this.hud.toast('Cerradura forzada: ya está abierta');
        else if (e.what === 'locked') {
          sound.play('fail', undefined, 0.6);
          this.hud.toast('Cerrada con llave: rómpela de un golpe (hará mucho ruido) o busca la llave');
        }
        break;
      }
      case 'keyFound': {
        if (e.playerId !== this.localId) break;
        sound.play('found', undefined, 0.8);
        this.hud.toast('¡Una llave! Abre alguna puerta de por aquí');
        break;
      }
      case 'portal': {
        if (e.playerId !== this.localId) break;
        // Fundido a negro corto y la cámara salta al otro lado (sin cruzar el mapa deslizándose).
        const me = this.world.players.get(this.localId);
        const cam = this.cameras.main;
        if (me) {
          const s = this.scr(me.x, me.y, me.level);
          cam.centerOn(s.x, s.y - 20);
        }
        cam.fadeIn(450, 0, 0, 0);
        this.hud.toast(e.down ? 'Bajas al sótano de la comisaría' : 'Subes a la comisaría');
        break;
      }
      case 'unlocked': {
        if (e.playerId === this.localId) {
          sound.play('found');
          this.hud.toast(e.kind === 'armoryDoor' ? 'Has abierto la armería' : 'Has abierto la reja');
        }
        const s = this.scr(e.cx + 0.5, e.cy + 0.5, e.l);
        this.emitters.dust.explode(10, s.x, s.y - 10);
        break;
      }
      case 'searched': {
        if (e.playerId === this.localId) sound.play('searched');
        // En una salida se abre la ventana con lo que hay dentro.
        if (e.playerId === this.localId && this.world.raiding) this.hud.bag.openLoot(this.world.idx(e.cx, e.cy, e.l));
        const s = this.scr(e.cx + 0.5, e.cy + 0.5, e.l);
        this.emitters.dust.explode(10, s.x, s.y - 10);
        break;
      }
      case 'weaponFound': {
        if (e.playerId !== this.localId) break;
        sound.play('found');
        if (this.ranked && !this.progress.weapons.includes(e.weapon)) {
          this.progress.weapons.push(e.weapon);
          saveProgress(this.progress);
        }
        if (e.weapon in GUNS) {
          const g = GUNS[e.weapon as keyof typeof GUNS];
          this.hud.banner(`¡${g.label}!`, 'Cambia de arma de fuego con Q');
        } else {
          const m = MELEE[e.weapon as keyof typeof MELEE];
          this.hud.banner(`¡${m.label}!`, 'Cambia de arma cuerpo a cuerpo con F; suéltala con G');
        }
        break;
      }
      case 'weaponBroken':
        if (e.playerId === this.localId) sound.play('weaponBroken');
        if (e.playerId === this.localId) this.hud.banner(`¡Se ha roto: ${MELEE[e.weapon].label.toLowerCase()}!`, 'Repara tus armas en el banco de trabajo');
        break;
      case 'itemUsed':
        if (e.playerId === this.localId) {
          sound.play(ITEMS[e.item].kind === 'consumable' ? 'pickup' : 'build', undefined, 0.7);
          const p = this.world.players.get(e.playerId);
          if (p) {
            const s = this.scr(p.x, p.y, p.level);
            this.floatText(s.x, s.y - 34, ITEMS[e.item].label, '#7fd99a');
          }
        }
        break;
      case 'armorBroken':
        if (e.playerId === this.localId) {
          sound.play('weaponBroken');
          this.hud.toast(`Se ha roto: ${ITEMS[e.item].label.toLowerCase()}`);
        }
        break;
      case 'grenadeThrown':
        this.sfxAtPlayer(e.playerId, 'swing');
        break;
      case 'weaponsRepaired':
        if (e.playerId === this.localId) this.hud.toast('Armas reparadas');
        break;
      case 'blueprintFound': {
        sound.play('found');
        const def = BUILDABLES[e.kind];
        this.hud.banner('¡Plano encontrado!', `Ya puedes construir: ${def.label.toLowerCase()} (tecla ${def.key})`);
        const p = this.world.players.get(e.playerId);
        if (p) {
          const s = this.scr(p.x, p.y, p.level);
          this.floatText(s.x, s.y - 34, `Plano: ${def.label.toLowerCase()}`, '#8fbaff');
          this.emitters.spark.explode(14, s.x, s.y - 20);
        }
        break;
      }
      case 'playerHurt':
        if (e.playerId === this.localId) {
          sound.play('hurt');
          this.cameras.main.shake(120, 0.004);
          this.hud.hurt();
        }
        break;
      case 'built':
      case 'repaired': {
        if (e.type === 'built' && e.playerId === this.localId && this.ranked) this.progress.built++;
        this.sfx(e.type === 'built' ? 'build' : 'repair', e.cx + 0.5, e.cy + 0.5, e.l);
        const s = this.scr(e.cx + 0.5, e.cy + 0.5, e.l);
        this.emitters.dust.explode(12, s.x, s.y - 4);
        break;
      }
      case 'demolished': {
        this.sfx('demolish', e.cx + 0.5, e.cy + 0.5, e.l);
        const s = this.scr(e.cx + 0.5, e.cy + 0.5, e.l);
        this.emitters.dust.explode(16, s.x, s.y - 4);
        this.emitters[e.kind === 'barricade' || e.kind === 'spikes' ? 'wood' : 'metal'].explode(8, s.x, s.y - 10);
        break;
      }
      case 'vehicle':
        if (e.playerId === this.localId) {
          sound.play('carDoor');
          if (e.on) sound.play('carStart', undefined, 0.8);
          if (e.on) this.hud.toast(`${VEHICLES[e.kind].label}: atropella zombies. Gasta gasolina · E para bajar`);
        }
        break;
      case 'vehicleHit':
        this.sfx('carHit', e.x, e.y, 0);
        this.emitters.metal.explode(3, this.scr(e.x, e.y, 0).x, this.scr(e.x, e.y, 0).y - 12);
        break;
      case 'vehicleBroken':
        if (e.playerId === this.localId) this.hud.banner('¡Ha reventado!', 'Te has quedado a pie');
        break;
      case 'actionFailed':
        if (e.playerId === this.localId) {
          sound.play('fail');
          this.hud.toast(e.reason);
        }
        break;
      case 'waveStarted':
        sound.play('waveStart');
        sound.setMusic('action');
        sound.setAmbient(true, true);
        this.hud.banner(`Oleada ${e.wave}`, '¡Que vienen! Defiende la base', true);
        break;
      case 'dusk':
        sound.setAmbient(true, true);
        this.hud.banner('Anochece', 'La horda llega en un minuto: ve hacia una salida', true);
        break;
      case 'hordeStarted':
        sound.play('waveStart');
        sound.setMusic('action');
        this.hud.banner('¡La horda!', 'Ya no se acaban: corre a una salida', true);
        break;
      case 'extracted':
        if (e.playerId === this.localId) {
          this.exitUsed = e.exit;
          sound.play('carStart');
        }
        break;
      case 'prepStarted':
        if (this.world.raiding) {
          this.hud.banner(ZONES[this.world.raid!.zone as ZoneId].label, `Saquea y llega a una salida antes de ${this.world.raid!.duration / 60} minutos. El ruido los atrae`);
          break;
        }
        if (e.wave > 0) sound.play('waveClear');
        sound.setMusic('tense');
        sound.setAmbient(true, false);
        this.hud.banner(
          e.wave === 0 ? 'Prepárate' : `Oleada ${e.wave} superada`,
          `Tienes ${this.world.prepTime} s para saquear y fortificar`,
        );
        break;
      case 'gameOver':
        this.endGame(e.won);
        break;
      case 'playerDied':
        break;
    }
  }

  private endGame(won: boolean): void {
    if (this.ended) return;
    this.ended = true;
    this.buildMode = false;
    // Solo hay salidas: el asalto a la base acaba por su lado (endAssault).
    if (this.world.raiding) this.endRaid(won);
  }

  /** Fin de la salida: si has vuelto, el botín va al almacén; si no, se pierde. */
  private endRaid(escaped: boolean): void {
    const haul = this.finishRun(escaped);
    sound.setMusic('off');
    sound.setEngine(null, 0);
    sound.play(escaped ? 'win' : 'lose');
    const after = unlockedKeys(this.progress);
    const fresh = UNLOCKS.filter((u) => after.has(`${u.kind}:${u.target}`) && !this.unlockedBefore.has(`${u.kind}:${u.target}`)).map(
      (u) => `${UNLOCK_KIND_LABEL[u.kind]}: ${u.label}`,
    );
    if (fresh.length > 0) this.time.delayedCall(2600, () => sound.play('unlock'));
    this.time.delayedCall(1200, () =>
      this.hud.showRaidEnd(escaped, this.exitUsed, this.world.kills, haul, [...this.xpLines, ...fresh.map((u) => `¡Desbloqueado! ${u}`), ...this.assaultNote(escaped)], () =>
        this.scene.restart({ home: true }),
      ),
    );
  }

  /** Lo que se guarda al acabar: todo lo que llevas si has vuelto; si no, el bolsillo seguro. */
  private haulOf(escaped: boolean): Haul | null {
    const p = this.world.players.get(this.localId);
    if (!p) return null;
    return {
      // Los objetos de misión se entregan al volver: no van al almacén.
      // Si sales en tu vehículo, vuelve también lo del maletero.
      items: mergeStacks([...(escaped ? this.world.carried(p) : this.world.pocketOf(p)), ...(escaped && this.world.ownExtracted ? this.world.trunkContents() : [])]).filter(
        (s) => ITEMS[s.id].kind !== 'quest',
      ),
      blueprints: escaped ? [...this.world.unlocked].filter((b) => !STARTING_BUILDS.includes(b)) : [],
    };
  }

  /** La partida cuenta para logros y puntos de mejora (en fácil, no). */
  private get ranked(): boolean {
    return counts(this.world.options.difficulty);
  }

  /** Al acabar (o abandonar) una salida: bajas, botín y experiencia, una sola vez. */
  private finishRun(won: boolean): Haul | null {
    if (this.runSaved) return null;
    if (this.world.raiding) {
      // Salida: abandonarla o morir pierde lo que llevas; volver lo guarda.
      this.runSaved = true;
      if (this.ranked) this.progress.kills += this.world.kills;
      const haul = this.haulOf(won);
      const cap = storageCap(this.progress);
      const st = this.progress.stash;
      const plansBefore = st.plans.length;
      const lost = haul ? addHaul(st, haul, cap) : [];
      if (won) this.progress.raids.extracted++;
      // Tu vehículo destrozado: hay que repararlo en el garaje.
      if (this.world.own?.wrecked && !this.progress.garage.wrecked.includes(this.world.own.id)) this.progress.garage.wrecked.push(this.world.own.id);
      // Cada salida de la que vuelves acerca el siguiente asalto a la base.
      if (won) this.progress.assault.left = Math.max(0, this.progress.assault.left - 1);
      const made: string[] = [];
      for (const p of st.plans.slice(plansBefore)) made.push(`¡Aprendido! ${ITEMS[p].label} (se fabrica en la armería)`);
      // Los encargos están listos al volver, salgas como salgas.
      for (const o of this.progress.orders.splice(0)) {
        lost.push(...addHaul(st, { items: [o], blueprints: [] }, cap));
        made.push(`Encargo listo: ${ITEMS[o.id].label}`);
      }
      // Lo que han hecho los edificios de la base mientras estabas fuera (solo si vuelves).
      if (won) {
        for (const m of production(this.progress.base)) {
          lost.push(...addHaul(st, { items: [{ id: m.id, n: m.n }], blueprints: [] }, cap));
          made.push(`${BUILDINGS[m.from].label}: ${ITEMS[m.id].label} ×${m.n}`);
        }
        // Lo que traen o hacen los supervivientes de la base.
        for (const id of this.progress.survivors) {
          const s = SURVIVORS[id];
          for (const it of s.gives) lost.push(...addHaul(st, { items: [it], blueprints: [] }, cap));
          if (s.gives.length > 0) made.push(`${s.name}: ${s.gives.map((g) => `${ITEMS[g.id].label.toLowerCase()} ×${g.n}`).join(', ')}`);
          if (s.repairs) {
            let k = 0;
            for (const g of st.gear) {
              if (!g.id.startsWith('melee_') || g.dur === undefined) continue;
              const max = MELEE_DEFS[g.id.slice(6) as MeleeId].durability;
              if (g.dur >= max) continue;
              g.dur = Math.min(max, g.dur + Math.ceil(max * s.repairs));
              k++;
            }
            if (k > 0) made.push(`${s.name}: ${k === 1 ? 'repara un arma' : `repara ${k} armas`} del almacén`);
          }
        }
      }
      // Misiones: el premio solo si vuelves; la historia avanza un paso.
      const done = this.world.missions.filter((ms) => ms.done);
      if (won) {
        for (const ms of done) {
          const r = ms.def.reward.items;
          for (const it of r) lost.push(...addHaul(st, { items: [it], blueprints: [] }, cap));
          made.push(`Misión cumplida: ${ms.def.title}${r.length > 0 ? ` (${r.map((s) => `${ITEMS[s.id].label.toLowerCase()} ×${s.n}`).join(', ')})` : ''}`);
          // Rescatado: se queda a vivir en la base.
          if (ms.def.kind === 'rescue' && ms.def.survivor && !this.progress.survivors.includes(ms.def.survivor)) {
            this.progress.survivors.push(ms.def.survivor);
            if (ms.def.after) made.push(ms.def.after);
          }
          if (ms.story) {
            const z = this.world.raid!.zone as ZoneId;
            this.progress.story[z] = (this.progress.story[z] ?? 0) + 1;
            if (ms.def.after) made.push(ms.def.after);
            // Al acabar el hospital, la doctora se viene a la base y empiezan los rescates.
            if (z === 'hospital' && this.progress.story[z]! >= ZONES[z].story.length && !this.progress.survivors.includes('lucia')) {
              this.progress.survivors.push('lucia');
              made.push(`${SURVIVORS.lucia.name} se queda en tu base (${SURVIVORS.lucia.perk.toLowerCase()}). Desde ahora puedes rescatar supervivientes en todas las zonas: busca sus pistas al rebuscar.`);
            }
            const next = nextZone(z);
            if (next && this.progress.story[z]! >= ZONES[z].story.length && !this.progress.zones.includes(next)) {
              this.progress.zones.push(next);
              made.push(`¡Zona desbloqueada: ${ZONES[next].label.toLowerCase()}!${ZONES[next].build ? ' Elígela en el mapa de zonas al salir.' : ' (Llegará en otra parte de esta fase.)'}`);
            }
          }
        }
      } else if (done.length > 0) {
        made.push(`Sin volver, se pierde el premio de ${done.length === 1 ? 'la misión cumplida' : `las ${done.length} misiones cumplidas`}`);
      }
      if (lost.length > 0) {
        // Lo que no cabe espera en la pila de la puerta.
        this.progress.pile = mergeStacks([...this.progress.pile, ...lost]);
        made.push(`No cabe en el almacén (queda en la pila de la puerta): ${mergeStacks(lost).map((s) => `${ITEMS[s.id].label.toLowerCase()} ×${s.n}`).join(', ')}`);
      }
      // La experiencia solo cuenta si vuelves con vida.
      const earned = this.world.players.get(this.localId)?.xp ?? 0;
      const gained = won ? earned : 0;
      const before = levelOf(this.progress.xp).level;
      this.progress.xp += gained;
      const after = levelOf(this.progress.xp);
      this.xpLines = [...made];
      if (!won && earned > 0) this.xpLines.push(`Pierdes los ${earned} de experiencia de esta salida`);
      if (gained > 0) this.xpLines.push(`+${gained} de experiencia · nivel ${after.level} (${after.into} / ${after.need})`);
      if (after.level > before) {
        const pts = freeSkillPoints(this.progress.xp, this.progress.skills);
        this.xpLines.push(`¡Subes al nivel ${after.level}! ${pts === 1 ? 'Tienes 1 punto' : `Tienes ${pts} puntos`} de habilidad para gastar`);
      }
      saveProgress(this.progress);
      return haul;
    }
    return null;
  }

  private metallic(kind: CellObject['kind']): boolean {
    return kind === 'car' || kind === 'burntCar' || kind === 'bus' || kind === 'moto' || kind === 'scrap' || kind === 'machine' || kind === 'metalCrate' || kind === 'barrel' || kind === 'wreck' || kind === 'carStack' || kind === 'truck' || kind === 'patrol' || kind === 'van' || kind === 'ambulance' || kind === 'ownCar' || kind === 'ownVan' || kind === 'ownTruck' || kind === 'shelf' || kind === 'metalWall' || kind === 'turret' || kind === 'fireTrap';
  }

  private debris(kind: CellObject['kind']): Phaser.GameObjects.Particles.ParticleEmitter {
    return this.metallic(kind)
      ? this.emitters.metal
      : this.emitters.wood;
  }

  /** Sacude la cámara si el golpe ha sido cerca del jugador. */
  private shake(x: number, y: number, intensity: number): void {
    const me = this.world.players.get(this.localId);
    if (!me) return;
    const d = Math.hypot(me.x - x, me.y - y);
    if (d < 12) this.cameras.main.shake(220, intensity * (1 - d / 12));
  }

  private addSplat(x: number, y: number, l: number, tint?: number): void {
    const img = this.add.image(x, y, 'splat').setDepth(l * LV - 700).setFlipX(Math.random() < 0.5).setData('l', l);
    if (tint !== undefined) img.setTint(tint);
    this.splats.push(img);
    if (this.splats.length > 60) this.splats.shift()?.destroy();
    this.tweens.add({ targets: img, alpha: 0, delay: 12000, duration: 2000, onComplete: () => img.destroy() });
  }

  private floatText(x: number, y: number, text: string, color: string): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: '"Chakra Petch", sans-serif',
        fontStyle: 'bold',
        fontSize: '13px',
        color,
        stroke: '#1a1c2c',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setResolution(2)
      .setDepth(FX_DEPTH + 3);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 900, ease: 'Sine.easeOut', onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------ dibujado

  private syncViews(time: number, dt: number): void {
    const me = this.world.players.get(this.localId);
    this.viewLevel = me?.level ?? 0;
    this.syncObjects(dt);
    this.syncPlayers(time);
    this.syncZombies(time);
    this.syncEscorts(time);
    this.syncHomeFolk(time, dt);
    this.syncPickups(time);
    this.syncVehicles();
    this.drawFx(dt);
    this.drawBars();
    this.updateGhost();
    this.updateLevels(dt);
    this.fadeOccluders();
    if (me) this.roofs.update(me.x, me.y, me.level, dt);
    this.updateLighting(time, dt);
  }

  /** Puertas de los edificios: se crean al empezar la salida y cambian de dibujo con su estado. */
  private syncDoors(): void {
    const w = this.world;
    if (!this.doorViews) {
      if (w.doors.length === 0) return;
      this.doorViews = [];
      const o = doorOrigin();
      for (const door of w.doors) {
        for (const c of door.cells) {
          const [cx, cy] = w.cellOf(c);
          const b = w.map.buildings.find((q) => cx >= q.r.x0 && cx <= q.r.x1 && cy >= q.r.y0 && cy <= q.r.y1);
          const mid = b ? (door.axis === 'x' ? (b.r.y0 + b.r.y1 + 1) / 2 - (cy + 0.5) : (b.r.x0 + b.r.x1 + 1) / 2 - (cx + 0.5)) : -1;
          const s = this.scr(cx + 0.5, cy + 0.5, 0);
          const img = this.add.image(s.x, s.y, '__DEFAULT').setOrigin(o.x, o.y).setDepth(this.dep(cx + 0.5, cy + 0.5, 0));
          // En una doble, las hojas del final giran sobre el otro lado (se abren hacia fuera del hueco).
          const along = (c2: number) => (door.axis === 'x' ? w.cellOf(c2)[0] : w.cellOf(c2)[1]);
          const here = door.axis === 'x' ? cx : cy;
          const lo = Math.min(...door.cells.map(along));
          const hi = Math.max(...door.cells.map(along));
          const right = hi > lo && here > (lo + hi) / 2;
          this.doorViews.push({ img, door, inward: mid < 0 ? -1 : 1, right, key: '' });
        }
      }
    }
    for (const v of this.doorViews) {
      const key = doorKey(v.door.glass, v.door.axis, doorLook(v.door, v.inward, v.right));
      if (key !== v.key) {
        v.key = key;
        v.img.setTexture(key);
      }
    }
  }

  private syncObjects(dt = 0): void {
    this.syncDoors();
    const seen = new Set<number>();
    for (const [i, o] of this.world.objects) {
      seen.add(i);
      let v = this.objectViews.get(i);
      const [cx, cy, l] = this.world.cellOf(i);
      const look = this.objectLook(o.kind, cx, cy, l);
      if (!v || v.kind !== o.kind) {
        this.destroyObjectView(v);
        const s = this.scr(cx + 0.5, cy + 0.5, l);
        const img = this.add.image(s.x, s.y, look.key).setOrigin(look.ox, look.oy);
        // Los pinchos van a ras de suelo: siempre por debajo de quien los pisa.
        img.setDepth(o.kind === 'spikes' || o.kind === 'fireTrap' ? l * LV - 650 : this.dep(cx + 0.5, cy + 0.5, l));
        v = { img, l, kind: o.kind, baseX: s.x, shake: 0 };
        if (o.kind === 'turret') {
          v.head = this.add
            .image(s.x, s.y - TURRET_GUN_Z, 'turret_head')
            .setOrigin(11 / 40, 0.5)
            .setDepth(img.depth + 0.2);
        }
        this.objectViews.set(i, v);
      }
      // Los muros cambian de forma al unirse con vecinos nuevos y las puertas se abren.
      if (v.img.texture.key !== look.key) v.img.setTexture(look.key);
      if (v.head && o.aim !== undefined) {
        // Ángulo del mundo a la pantalla isométrica.
        const dx = Math.cos(o.aim);
        const dy = Math.sin(o.aim);
        const a = Math.atan2((dx + dy) * (TILE_H / 2), (dx - dy) * (TILE_W / 2));
        v.head.setRotation(a).setFlipY(Math.cos(a) < 0);
        v.recoil = Math.max(0, (v.recoil ?? 0) - dt * 12);
        const k = (v.recoil ?? 0) * 3;
        v.head.setPosition(v.baseX - Math.cos(a) * k, v.img.y - TURRET_GUN_Z - Math.sin(a) * k);
      }
      v.shake = Math.max(0, v.shake - dt);
      v.img.x = v.baseX + (v.shake > 0 ? Math.sin(v.shake * 90) * 1.5 : 0);
      // Las defensas se oscurecen al dañarse; lo ya rebuscado se ve apagado.
      if (o.built) {
        const f = 0.55 + 0.45 * (o.hp / o.maxHp);
        const c = Math.round(255 * f);
        v.img.setTint((c << 16) | (c << 8) | c);
      } else if (o.searched || o.kind === 'carStack') {
        // Lo rebuscado y los coches que solo hacen de pared, apagados: lo que se puede rebuscar destaca.
        v.img.setTint(0x7a7a80);
      } else {
        v.img.clearTint();
      }
      // Trampa de fuego encendida.
      if (o.kind === 'fireTrap' && (o.burn ?? 0) > 0 && this.shown(l) && Math.random() < dt * 40) {
        const s = this.scr(cx + 0.2 + Math.random() * 0.6, cy + 0.2 + Math.random() * 0.6, l);
        this.emitters.fire.explode(2, s.x, s.y - 4);
      }
    }
    this.syncDepleted();
    for (const [i, v] of this.objectViews) {
      if (!seen.has(i)) {
        this.destroyObjectView(v);
        this.objectViews.delete(i);
      }
    }
  }

  /** Tocón o restos donde había algo saqueado, hasta que vuelve. */
  private syncDepleted(): void {
    for (const [i, d] of this.world.depleted) {
      if (this.depletedViews.has(i) || this.world.objects.has(i)) continue;
      const [cx, cy, l] = this.world.cellOf(i);
      const s = this.scr(cx + 0.5, cy + 0.5, l);
      const img = this.add.image(s.x, s.y, d.kind === 'tree' ? 'stump' : 'rubble').setOrigin(0.5, 0.7).setDepth(l * LV - 660).setData('l', l);
      this.depletedViews.set(i, img);
    }
    for (const [i, img] of this.depletedViews) {
      if (this.world.depleted.has(i) && !this.world.objects.has(i)) continue;
      img.destroy();
      this.depletedViews.delete(i);
    }
  }

  private destroyObjectView(v: ObjectView | undefined): void {
    v?.img.destroy();
    v?.head?.destroy();
  }

  /** Textura y origen de un objeto en una casilla (las defensas dependen de sus vecinos). */
  private objectLook(kind: ObjectKind, cx: number, cy: number, l: number): { key: string; ox: number; oy: number } {
    if (kind in BUILDABLES) {
      const k = kind as BuildKind;
      const mask = this.world.connections(cx, cy, l, k);
      const open = k === 'door' && this.someoneIn(cx, cy, l);
      const o = defenseOrigin(k);
      return { key: defenseKey(k, mask, open), ox: o.x, oy: o.y };
    }
    if (kind === 'fence') {
      const o = fenceOrigin();
      return { key: fenceKey(this.fenceMask(cx, cy, l)), ox: o.x, oy: o.y };
    }
    const gate = kind === 'cellBars' || kind === 'armoryDoor';
    const prop = propLook(kind as LootKind, cx, cy, gate ? this.gateAxis(cx, cy, l) : this.vehicleAxis(cx, cy), WALL_FURNITURE.has(kind as LootKind) ? this.wallBehind(cx, cy, l) : undefined);
    if (prop) return prop;
    // Árboles de varias clases, según la casilla.
    const t = kind === 'tree' ? TREE_VARIANTS[treeVariant(cx, cy)] : CUBES[kind as LootKind]!;
    const o = cubeOrigin(t);
    return { key: t.key, ox: o.x, oy: o.y };
  }

  /**
   * Muro que tiene detrás un mueble (0 N, 1 O, 2 S, 3 E): uno pegado que no tenga otro muro
   * enfrente (así el mueble mira hacia la habitación). Sin muro al lado, undefined.
   */
  private wallBehind(cx: number, cy: number, l: number): Orient | undefined {
    const wall = (x: number, y: number) => this.world.inBounds(x, y) && this.world.tileAt(x, y, l) === Tile.Wall;
    const sides: [Orient, number, number][] = [[0, 0, -1], [1, -1, 0], [2, 0, 1], [3, 1, 0]];
    const touching = sides.filter(([, dx, dy]) => wall(cx + dx, cy + dy));
    if (touching.length === 0) return undefined;
    const open = touching.find(([, dx, dy]) => !wall(cx - dx, cy - dy));
    return (open ?? touching[0])[0];
  }

  /** Rejas y puertas van a lo largo de su muro: true si el muro va en el eje x. */
  private gateAxis(cx: number, cy: number, l: number): boolean {
    const wall = (x: number, y: number) => this.world.inBounds(x, y) && this.world.tileAt(x, y, l) === Tile.Wall;
    return wall(cx - 1, cy) || wall(cx + 1, cy) || !(wall(cx, cy - 1) || wall(cx, cy + 1));
  }

  /** Los vehículos se orientan según la carretera: true si va en el eje x del mundo. */
  private vehicleAxis(cx: number, cy: number): boolean | undefined {
    const m = this.world.map;
    const set = m.vehicleAxes?.find((a) => a.x === cx && a.y === cy);
    if (set) return set.u;
    if (m.parking?.some((r) => cx >= r.x0 && cx <= r.x1 && cy >= r.y0 && cy <= r.y1)) return false;
    const road = (x: number, y: number) => {
      if (!this.world.inBounds(x, y)) return 0;
      const t = this.world.tileAt(x, y, 0);
      return t === Tile.Road || t === Tile.Asphalt ? 1 : 0;
    };
    const ex = road(cx - 1, cy) + road(cx + 1, cy) + road(cx - 2, cy) + road(cx + 2, cy);
    const ey = road(cx, cy - 1) + road(cx, cy + 1) + road(cx, cy - 2) + road(cx, cy + 2);
    if (ex === ey) return undefined;
    return ex > ey;
  }

  /** Vecinos que también son valla (para unir los tramos). */
  private fenceMask(cx: number, cy: number, l: number): number {
    const is = (x: number, y: number) =>
      this.world.inBounds(x, y) && this.world.objects.get(this.world.idx(x, y, l))?.kind === 'fence';
    return (is(cx, cy - 1) ? 1 : 0) | (is(cx + 1, cy) ? 2 : 0) | (is(cx, cy + 1) ? 4 : 0) | (is(cx - 1, cy) ? 8 : 0);
  }

  /** Algún jugador está cruzando esta casilla (para abrir las puertas). */
  private someoneIn(cx: number, cy: number, l: number): boolean {
    for (const p of this.world.players.values()) {
      if (p.alive && p.level === l && p.x > cx - 0.35 && p.x < cx + 1.35 && p.y > cy - 0.35 && p.y < cy + 1.35) return true;
    }
    return false;
  }

  private objectHeight(kind: ObjectKind): number {
    if (kind in BUILDABLES) return DEFENSE_H[kind as BuildKind];
    return PROP_H[kind as LootKind] ?? (kind === 'tree' ? 100 : CUBES[kind as LootKind]?.h) ?? 20;
  }

  private makeActor(texture: string, withGun: boolean): ActorView {
    return {
      shadow: this.add.image(0, 0, 'shadow'),
      // Las texturas a doble resolución se muestran a la mitad solas (installHiScale).
      body: this.add.image(0, 0, texture).setOrigin(0.5, 1),
      gun: withGun ? this.add.image(0, 0, 'gun').setOrigin(0.15, 0.5) : undefined,
    };
  }

  private syncPlayers(time: number): void {
    for (const p of this.world.players.values()) {
      let v = this.players.get(p.id);
      if (!v) {
        const keys = playerTextures(this, p.look);
        v = this.makeActor(keys.walk[0], true);
        v.keys = keys;
        v.bag = this.add.image(0, 0, '__DEFAULT').setVisible(false);
        this.players.set(p.id, v);
      }
      const s = this.scr(p.x, p.y, p.level);
      const depth = this.dep(p.x, p.y, p.level);
      const vis = (p.id === this.localId || this.shown(p.level)) && p.vehicle === null && !p.extracted;
      v.shadow.setPosition(s.x, s.y).setDepth(depth - 1).setVisible(vis);
      v.body.setVisible(vis);
      if (!vis) {
        v.gun?.setVisible(false);
        v.bag?.setVisible(false);
        continue;
      }
      if (!p.alive) {
        v.body.setTexture(v.keys!.dead).setOrigin(0.5, 0.7).setPosition(s.x, s.y).setDepth(depth).clearTint();
        v.gun?.setVisible(false);
        v.bag?.setVisible(false);
        continue;
      }
      const frame = p.moving ? Math.floor(time * 8) % 2 : 0;
      const bob = p.moving ? Math.abs(Math.sin(time * 16)) * -1.5 : 0;
      const dx = p.aimX - p.x;
      const dy = p.aimY - p.y;
      const sdx = (dx - dy) * (TILE_W / 2);
      const sdy = (dx + dy) * (TILE_H / 2);
      v.body
        .setTexture(v.keys!.walk[frame])
        .setPosition(s.x, s.y + bob)
        .setDepth(depth)
        .setFlipX(sdx < 0);
      if (p.hurtTimer > 0) v.body.setTintFill(0xff6060);
      else v.body.clearTint();
      const left = sdx < 0;
      const shirt = SHIRT_COLORS[p.look.shirt] ?? SHIRT_COLORS.teal;
      if (v.gun) {
        // Lo que lleva en la mano, sujeto con el brazo (o los dos).
        let angle = Math.atan2(sdy, sdx);
        const melee = p.hand === 'melee' || p.guns.length === 0;
        const m = p.melees[p.meleeSlot];
        let key: string;
        if (melee && m) {
          key = heldMeleeKey(this, m.weapon, shirt);
          // Levantada en reposo; al golpear barre de arriba abajo.
          const at = this.swingAt.get(p.id) ?? -1e9;
        const k = at > 0 ? (this.time.now - at) / 180 : 99;
          const lift = k < 1 ? -1.4 + 2.3 * Math.sin((k * Math.PI) / 2) : -0.8;
          angle += left ? -lift : lift;
        } else {
          key = heldGunKey(this, p.gun, shirt);
          // Recargando: el arma baja un poco.
          if (p.reloading) angle += left ? -0.7 : 0.7;
        }
        // Empujón: el arma sale hacia delante y vuelve.
        const sh = this.swingAt.get(p.id) ?? 0;
        const sk = sh < 0 ? (this.time.now + sh) / 160 : 99;
        const thrust = sk < 1 ? Math.sin(sk * Math.PI) * 6 : 0;
        const show = (!this.buildMode || p.id !== this.localId) && !(melee && !m);
        // Con algo en la mano, ese brazo va con el arma: el cuerpo se pinta sin él (sin los dos si es a dos manos).
        if (show) {
          const two = !melee && TWO_HANDS.includes(p.gun);
          v.body.setTexture((two ? v.keys!.walkNone : v.keys!.walkOne)[frame]);
        }
        if (v.gun.texture.key !== key) v.gun.setTexture(key);
        const [ox, oy] = heldOrigin(key);
        v.gun
          .setVisible(show)
          .setOrigin(ox, oy)
          .setPosition(s.x + (left ? -2 : 2) + Math.cos(angle) * thrust, s.y - GUN_HEIGHT - 2 + bob + Math.sin(angle) * thrust)
          .setRotation(angle)
          .setFlipY(left)
          .setDepth(depth + (sdy < 0 ? -0.5 : 0.5));
      }
      if (v.bag) {
        // La mochila a la espalda: abulta más cuanto más llena va.
        const b = p.bag;
        if (!b) v.bag.setVisible(false);
        else {
          const rows = bagRows(b).filter((r) => r !== b.quick);
          const cells = rows.reduce((n, r) => n + r.length, 0);
          const used = rows.reduce((n, r) => n + r.filter(Boolean).length, 0);
          const fill = Math.max(cells ? used / cells : 0, bagWeight(b) / bagMaxWeight(b));
          const key = bagKey(this, bagInfo(b.kind).type ?? 'fanny', bagSize(fill));
          if (v.bag.texture.key !== key) v.bag.setTexture(key);
          const fanny = b.kind === 'fanny';
          v.bag
            .setVisible(true)
            .setOrigin(left ? 0 : 1, 1)
            .setFlipX(left)
            .setPosition(s.x + (left ? 4 : -4), s.y - (fanny ? 10 : 13) + bob)
            .setDepth(depth - 0.2);
        }
      }
    }
  }

  /** Etiqueta con el nombre de un superviviente (verde, sobre la cabeza). */
  private folkTag(name: string): Phaser.GameObjects.Text {
    return this.add
      .text(0, 0, name, { fontFamily: '"Chakra Petch", sans-serif', fontStyle: 'bold', fontSize: '12px', color: '#8ff0b0', stroke: '#1a1c2c', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setResolution(2);
  }

  /** Supervivientes de la salida: encerrados, siguiéndote o muertos. */
  private syncEscorts(time: number): void {
    const seen = new Set<number>();
    for (const e of this.world.escorts) {
      seen.add(e.id);
      let v = this.escortViews.get(e.id);
      const def = SURVIVORS[e.survivor as SurvivorId];
      if (!v) {
        const keys = playerTextures(this, def.look);
        v = { actor: this.makeActor(keys.walk[0], false), keys, tag: this.folkTag(def.name) };
        this.escortViews.set(e.id, v);
      }
      const vis = this.shown(e.level) && !e.riding && e.state !== 'saved';
      v.actor.shadow.setVisible(vis);
      v.actor.body.setVisible(vis);
      v.tag.setVisible(vis && e.state !== 'dead');
      if (!vis) continue;
      const s = this.scr(e.x, e.y, e.level);
      const depth = this.dep(e.x, e.y, e.level);
      v.actor.shadow.setPosition(s.x, s.y).setDepth(depth - 1);
      if (e.state === 'down') v.tag.setText(`${def.name} · herido`).setPosition(s.x, s.y - 20).setDepth(FX_DEPTH + 2).setVisible(true);
      if (e.face) v.actor.body.setFlipX(e.face < 0);
      if (e.state === 'dead' || e.state === 'down') {
        v.actor.body.setTexture(v.keys.dead).setOrigin(0.5, 0.7).setPosition(s.x, s.y).setDepth(depth).clearTint();
        continue;
      }
      const frame = e.moving ? Math.floor(time * 8 + e.id) % 2 : 0;
      // Encerrado: hace señas (se balancea) para que lo veas.
      const wave = e.state === 'waiting' ? Math.sin(time * 6) * 1.5 : 0;
      const bob = e.moving ? Math.abs(Math.sin(time * 16)) * -1.5 : 0;
      v.actor.body.setTexture(v.keys.walk[frame]).setOrigin(0.5, 1).setPosition(s.x + wave, s.y + bob).setDepth(depth);
      if (e.hurtTimer > 0) v.actor.body.setTintFill(0xff6060);
      else v.actor.body.clearTint();
      const hp = e.hp < e.maxHp ? ` · ${Math.ceil((e.hp / e.maxHp) * 100)} %` : '';
      v.tag.setText(`${def.name}${e.state === 'waiting' ? ' · ¡ayuda!' : hp}`).setPosition(s.x, s.y - 44).setDepth(FX_DEPTH + 2);
    }
    for (const [id, v] of this.escortViews) {
      if (seen.has(id)) continue;
      v.actor.shadow.destroy();
      v.actor.body.destroy();
      v.tag.destroy();
      this.escortViews.delete(id);
    }
  }

  /** En la base, los supervivientes rescatados pasean por el camino. */
  private syncHomeFolk(time: number, dt: number): void {
    if (!this.world.map.home || this.world.assault) return;
    if (this.homeFolk.length === 0 && this.progress.survivors.length > 0) {
      this.progress.survivors.forEach((id, k) => {
        const keys = playerTextures(this, SURVIVORS[id].look);
        const x = 4 + ((k * 4.3) % 28);
        this.homeFolk.push({ id, x, y: 12.5, path: [], wait: Math.random() * 3, actor: this.makeActor(keys.walk[0], false), keys, tag: this.folkTag(`${SURVIVORS[id].name} · ${SURVIVORS[id].job.toLowerCase()}`) });
      });
    }
    const road = (x: number) => Math.abs(x - 17.9) < 0.6;
    for (const f of this.homeFolk) {
      let moving = false;
      if (f.wait > 0) f.wait -= dt;
      else if (f.path.length === 0) {
        // Otro sitio del camino: el de arriba (de lado a lado) o el que baja a la puerta, pasando por el cruce.
        const down = Math.random() < 0.35;
        const to = down ? { x: 17.9, y: 15 + Math.random() * 12 } : { x: 3 + Math.random() * 29, y: 11.6 + Math.random() * 1.8 };
        const onDown = road(f.x) && f.y > 13.6;
        if (down !== onDown || (!down && onDown)) f.path.push({ x: 17.9, y: 12.5 });
        f.path.push(to);
      } else {
        const t = f.path[0];
        const dx = t.x - f.x;
        const dy = t.y - f.y;
        const m = Math.hypot(dx, dy);
        const step = 1.3 * dt;
        if (m <= step) {
          f.x = t.x;
          f.y = t.y;
          f.path.shift();
          if (f.path.length === 0) f.wait = 2 + Math.random() * 5;
        } else {
          f.x += (dx / m) * step;
          f.y += (dy / m) * step;
          moving = true;
          const sdx = dx - dy;
          if (Math.abs(sdx) > 0.05) f.actor.body.setFlipX(sdx < 0);
        }
      }
      const s = this.scr(f.x, f.y, 0);
      const depth = this.dep(f.x, f.y, 0);
      const frame = moving ? Math.floor(time * 6) % 2 : 0;
      f.actor.shadow.setPosition(s.x, s.y).setDepth(depth - 1);
      f.actor.body.setTexture(f.keys.walk[frame]).setPosition(s.x, s.y).setDepth(depth);
      f.tag.setPosition(s.x, s.y - 44).setDepth(FX_DEPTH + 2);
    }
  }

  private syncZombies(time: number): void {
    const seen = new Set<number>();
    // En la base militar van de uniforme (y se les ve sin el tinte del chaleco).
    const mil = this.world.raid?.zone === 'militar';
    for (const z of this.world.zombies) {
      seen.add(z.id);
      let v = this.zombieViews.get(z.id);
      if (!v) {
        v = this.makeActor(zombieKey(z.kind, 0, mil), false);
        const scale = ZOMBIE_SCALE[z.kind];
        v.body.setScale(scale);
        v.shadow.setScale((z.r / 0.3) * Math.max(1, scale * 0.8));
        this.zombieViews.set(z.id, v);
      }
      const vis = this.shown(z.level);
      v.shadow.setVisible(vis);
      v.body.setVisible(vis);
      if (!vis) continue;
      const s = this.scr(z.x, z.y, z.level);
      const depth = this.dep(z.x, z.y, z.level);
      const moving = Math.hypot(z.vx, z.vy) > 0.05;
      const frame = moving ? Math.floor(time * 5 + z.id) % 2 : 0;
      const screaming = (z.scream ?? 0) > 0;
      // El chillón cogiendo aire: tiembla cada vez más (aviso para matarlo antes).
      const sway = z.attacking ? Math.sin(time * 18) * 2 : screaming ? Math.sin(time * 40) * (1 + 2 * (1 - z.scream! / 1.6)) : 0;
      v.shadow.setPosition(s.x, s.y).setDepth(depth - 1);
      v.body
        .setTexture(zombieKey(z.kind, frame, mil))
        .setPosition(s.x + sway, s.y)
        .setDepth(depth);
      const sdx = z.vx - z.vy;
      if (Math.abs(sdx) > 0.05) v.body.setFlipX(sdx < 0);
      if (z.hurtTimer > 0) v.body.setTintFill(0xffffff);
      else if (screaming && z.kind === 'doctor') v.body.setTint(Math.floor(time * 8) % 2 ? 0xffe08a : 0xffffff);
      else if (z.elite && z.kind !== 'doctor' && !(mil && z.kind === 'boss')) v.body.setTint(0xff8a8a);
      else if (z.armored && !mil) v.body.setTint(0x9fb4e8);
      else if (screaming) v.body.setTint(Math.floor(time * 8) % 2 ? 0xffe08a : 0xffffff);
      else v.body.clearTint();
      if (z.elite) {
        let tag = this.eliteTags.get(z.id);
        if (!tag) {
          tag = this.add
            .text(0, 0, z.elite, { fontFamily: '"Chakra Petch", sans-serif', fontStyle: 'bold', fontSize: '13px', color: '#ff9a9a', stroke: '#1a1c2c', strokeThickness: 4 })
            .setOrigin(0.5, 1);
          this.eliteTags.set(z.id, tag);
        }
        tag.setPosition(s.x, s.y - (z.r > 0.4 ? 74 : 60)).setDepth(FX_DEPTH + 3).setVisible(vis);
      }
    }
    for (const [id, tag] of this.eliteTags) {
      if (seen.has(id)) continue;
      tag.destroy();
      this.eliteTags.delete(id);
    }
    this.syncMissionMarks();
    for (const [id, v] of this.zombieViews) {
      if (seen.has(id)) continue;
      v.shadow.destroy();
      v.body.destroy();
      this.zombieViews.delete(id);
    }
  }

  /** «!» sobre el sitio de cada misión descubierta sin cumplir (y la caja del avión). */
  private syncMissionMarks(): void {
    const want = new Map<string, { x: number; y: number }>();
    for (const ms of this.world.missions) if (ms.found && !ms.done && ms.mark) want.set(ms.def.id, ms.mark);
    if (this.world.eventMark) want.set('_drop', this.world.eventMark);
    for (const [id, t] of this.missionMarks) {
      if (want.has(id)) continue;
      t.destroy();
      this.missionMarks.delete(id);
    }
    for (const [id, at] of want) {
      if (this.missionMarks.has(id)) continue;
      const s = this.scr(at.x, at.y, 0);
      const t = this.add
        .text(s.x, s.y - 90, '!', { fontFamily: '"Jersey 15", sans-serif', fontSize: '34px', color: id === '_drop' ? '#f0a060' : '#f0a8e0', stroke: '#1a1c2c', strokeThickness: 6 })
        .setOrigin(0.5, 1)
        .setDepth(FX_DEPTH + 3);
      this.tweens.add({ targets: t, y: s.y - 100, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.missionMarks.set(id, t);
    }
  }

  /** Coches y motos en marcha o aparcados tras usarlos, girados según el morro. */
  private syncVehicles(): void {
    const seen = new Set<number>();
    for (const v of this.world.vehicles) {
      seen.add(v.id);
      const alongX = Math.abs(Math.cos(v.angle)) >= Math.abs(Math.sin(v.angle));
      const look = propLook(v.kind, v.cx, v.cy, alongX)!;
      let img = this.vehicleViews.get(v.id);
      if (!img) {
        img = this.add.image(0, 0, look.key);
        this.vehicleViews.set(v.id, img);
      }
      if (img.texture.key !== look.key) img.setTexture(look.key);
      const s = this.scr(v.x, v.y, 0);
      img.setOrigin(look.ox, look.oy).setPosition(s.x, s.y).setDepth(this.dep(v.x, v.y, 0)).setVisible(this.shown(0));
      if (v.hurtTimer > 0) img.setTintFill(0xffffff);
      else img.clearTint();
    }
    for (const [id, img] of this.vehicleViews) {
      if (seen.has(id)) continue;
      img.destroy();
      this.vehicleViews.delete(id);
    }
  }

  /** Textura de un recogible: los objetos de las salidas usan la de su material o arma, o un fardo teñido. */
  private pickupKey(k: PickupState): string {
    if (k.kind === 'weapon') return `pk_weapon_${k.weapon}`;
    if (k.kind !== 'item') return `pk_${k.kind}`;
    const key = itemIconKey(k.item!);
    return this.textures.exists(key) ? key : 'pk_item';
  }

  private syncPickups(time: number): void {
    const seen = new Set<number>();
    for (const k of this.world.pickups) {
      seen.add(k.id);
      let img = this.pickupViews.get(k.id);
      if (!img) {
        img = this.add.image(0, 0, this.pickupKey(k)).setOrigin(0.5, 1);
        if (k.kind === 'item' && this.pickupKey(k) === 'pk_item') img.setTint(ITEM_COLOR[ITEMS[k.item!].kind]);
        this.pickupViews.set(k.id, img);
      }
      img.setVisible(this.shown(k.level));
      const s = this.scr(k.x, k.y, k.level);
      img.setPosition(s.x, s.y - 2 - Math.abs(Math.sin(time * 3 + k.id)) * 3).setDepth(this.dep(k.x, k.y, k.level));
      // Los planos se ven de lejos: más grandes y con un brillo que late.
      if (k.kind === 'blueprint') {
        const pulse = 0.5 + 0.5 * Math.sin(time * 6);
        img.setScale(1.4).setTint(Phaser.Display.Color.GetColor(200 + 55 * pulse, 220 + 35 * pulse, 255));
      }
    }
    for (const [id, img] of this.pickupViews) {
      if (seen.has(id)) continue;
      img.destroy();
      this.pickupViews.delete(id);
    }
  }

  private drawFx(dt: number): void {
    const g = this.fx;
    g.clear();
    this.tracers = this.tracers.filter((t) => (t.ttl -= dt) > 0);
    for (const t of this.tracers) {
      g.lineStyle(2, 0xfff1b0, 0.9);
      g.lineBetween(t.x0, t.y0, t.x1, t.y1);
      g.fillStyle(0xffd860, 1);
      g.fillCircle(t.x0, t.y0, t.flash ? 7 : 4);
      if (t.flash) {
        g.fillStyle(0xffffff, 1);
        g.fillCircle(t.x0, t.y0, 3);
      }
    }
    // Escupitajos: bola verde que vuela en parábola, con su sombra en el suelo.
    for (const sp of this.world.spits) {
      if (!this.shown(sp.level)) continue;
      const t = Math.min(1, sp.t / sp.dur);
      const x = sp.x0 + (sp.x1 - sp.x0) * t;
      const y = sp.y0 + (sp.y1 - sp.y0) * t;
      const s = this.scr(x, y, sp.level);
      const h = 20 + Math.sin(t * Math.PI) * 70;
      g.fillStyle(0x000000, 0.25);
      g.fillEllipse(s.x, s.y, 10, 5);
      const land = this.scr(sp.x1, sp.y1, sp.level);
      g.lineStyle(1, 0x9cff4a, 0.35 + 0.4 * t);
      g.strokeEllipse(land.x, land.y, 52, 26);
      g.fillStyle(OUTLINE_COLOR, 1);
      g.fillCircle(s.x, s.y - h, 5);
      g.fillStyle(0x9cff4a, 1);
      g.fillCircle(s.x, s.y - h, 4);
      g.fillStyle(0xd8ff8a, 1);
      g.fillCircle(s.x - 1, s.y - h - 1, 1.5);
    }
    // Granadas: vuelan en parábola y, en el suelo, parpadean hasta explotar.
    for (const gr of this.world.grenades) {
      if (!this.shown(gr.level)) continue;
      const t = Math.min(1, gr.t / gr.flight);
      const s = this.scr(gr.x0 + (gr.x1 - gr.x0) * t, gr.y0 + (gr.y1 - gr.y0) * t, gr.level);
      const h = 14 + Math.sin(t * Math.PI) * 60 - (t >= 1 ? 10 : 0);
      g.fillStyle(0x000000, 0.25);
      g.fillEllipse(s.x, s.y, 10, 5);
      if (t >= 1) {
        // Radio de la explosión, para apartarse a tiempo.
        const blink = Math.floor(gr.t * 8) % 2 === 0;
        g.lineStyle(2, 0xff5a3a, blink ? 0.8 : 0.35);
        g.strokeEllipse(s.x, s.y, CONSUMABLE.grenade.radius * TILE_W, CONSUMABLE.grenade.radius * TILE_H);
      }
      g.fillStyle(OUTLINE_COLOR, 1);
      g.fillCircle(s.x, s.y - h, 5);
      g.fillStyle(0x4a5a3a, 1);
      g.fillCircle(s.x, s.y - h, 4);
    }
    // Ondas: elipse isométrica que crece y se apaga.
    this.rings = this.rings.filter((r) => (r.ttl -= dt) > 0);
    for (const r of this.rings) {
      if (!this.shown(r.l)) continue;
      const k = 1 - r.ttl / r.max;
      const s = this.scr(r.x, r.y, r.l);
      const rad = r.r * k;
      g.lineStyle(3, r.color, 1 - k);
      g.strokeEllipse(s.x, s.y, rad * TILE_W * 1.4, rad * TILE_H * 1.4);
    }
    this.swings = this.swings.filter((s) => (s.ttl -= dt) > 0);
    for (const s of this.swings) {
      if (!this.shown(s.l)) continue;
      const pts: Phaser.Math.Vector2[] = [];
      const m = MELEE[s.weapon];
      const half = m.arc / 2;
      for (let i = 0; i <= 8; i++) {
        const a = s.angle - half + (i / 8) * m.arc;
        const p = this.scr(s.x + Math.cos(a) * (m.range - 0.15), s.y + Math.sin(a) * (m.range - 0.15), s.l);
        pts.push(new Phaser.Math.Vector2(p.x, p.y - 14));
      }
      const color = s.weapon === 'axe' || s.weapon === 'hammer' ? 0xffd8a0 : s.weapon === 'machete' || s.weapon === 'katana' ? 0xd8f0ff : s.weapon === 'crowbar' ? 0xffb0a0 : 0xffffff;
      g.lineStyle(s.weapon === 'axe' ? 6 : 4, color, Math.min(1, s.ttl * 8));
      g.strokePoints(pts, false);
    }
  }

  private drawBars(): void {
    const g = this.bars;
    g.clear();
    const bar = (x: number, y: number, w: number, f: number, color: number) => {
      g.fillStyle(0x1a1c2c, 1);
      g.fillRect(x - w / 2 - 1, y - 1, w + 2, 5);
      g.fillStyle(color, 1);
      g.fillRect(x - w / 2, y, Math.max(0, w * f), 3);
    };
    for (const z of this.world.zombies) {
      // El jefe lleva su barra en el marcador.
      if ((z.hp >= z.maxHp && !z.elite) || z.kind === 'boss' || !this.shown(z.level)) continue;
      const s = this.scr(z.x, z.y, z.level);
      const big = z.kind === 'brute';
      bar(s.x, s.y - (big ? 58 : 48), big ? 32 : 22, z.hp / z.maxHp, 0x8fc46a);
    }
    for (const [i, o] of this.world.objects) {
      if (o.hp >= o.maxHp) continue;
      const [cx, cy, l] = this.world.cellOf(i);
      if (!this.shown(l)) continue;
      const s = this.scr(cx + 0.5, cy + 0.5, l);
      bar(s.x, s.y - this.objectHeight(o.kind) - 22, 30, o.hp / o.maxHp, o.built ? 0x8fc46a : 0xb9b4a6);
    }
    // Munición de las torretas, siempre visible (amarilla; roja si está vacía).
    for (const [i, o] of this.world.objects) {
      if (o.kind !== 'turret') continue;
      const [cx, cy, l] = this.world.cellOf(i);
      if (!this.shown(l)) continue;
      const s = this.scr(cx + 0.5, cy + 0.5, l);
      const f = Math.min(1, (o.ammo ?? 0) / this.world.deviceMax(o));
      const y = s.y - DEFENSE_H.turret - 16;
      if (f > 0) bar(s.x, y, 30, f, 0xe6c84a);
      else bar(s.x, y, 30, 1, 0xd94c4c);
    }
    // Cargas de gasolina de las trampas de fuego.
    for (const [i, o] of this.world.objects) {
      if (o.kind !== 'fireTrap') continue;
      const [cx, cy, l] = this.world.cellOf(i);
      if (!this.shown(l)) continue;
      const s = this.scr(cx + 0.5, cy + 0.5, l);
      const f = Math.min(1, (o.ammo ?? 0) / this.world.deviceMax(o));
      if (f > 0) bar(s.x, s.y - 18, 24, f, 0xf06a5c);
      else bar(s.x, s.y - 18, 24, 1, 0x5a5f6b);
    }
    for (const v of this.world.vehicles) {
      if (v.hp >= v.maxHp) continue;
      const s = this.scr(v.x, v.y, 0);
      bar(s.x, s.y - 44, 32, v.hp / v.maxHp, 0xe6a04a);
    }
    this.drawSearch(bar);
  }

  /** Barra de progreso al rebuscar y aviso «E rebuscar» junto al objeto. */
  private drawSearch(bar: (x: number, y: number, w: number, f: number, color: number) => void): void {
    const p = this.world.players.get(this.localId);
    this.searchPrompt.setVisible(false);
    this.homeTarget = null;
    if (!p || !p.alive || !this.playing) return;
    // En la base: la parcela o la puerta más cerca.
    const home = this.fighting ? null : this.world.map.home;
    if (home) {
      let best: { d: number; t: HomeTarget; x: number; y: number; label: string } | null = null;
      const consider = (t: HomeTarget, x: number, y: number, label: string) => {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < 1.8 && (!best || d < best.d)) best = { d, t, x, y, label };
      };
      for (const pl of home.plots) {
        if (!pl.building) continue;
        // El almacén se abre para ordenarlo (y desde ahí, construirlo o ampliarlo).
        if (pl.building === 'storage') consider('stash', pl.front.x, pl.front.y, 'Almacén: ordenar');
        else consider(pl.building, pl.front.x, pl.front.y, pl.label);
      }
      if (levelIn(this.progress.base, 'workshop') > 0) consider('bench', BENCH_SPOT.x, BENCH_SPOT.y, 'mesa de trabajo: desmontar');
      consider('skills', SKILL_SPOT.x, SKILL_SPOT.y, 'entrenar: habilidades');
      consider('locker', LOCKER_SPOT.x, LOCKER_SPOT.y, 'taquilla: personaje y aspecto');
      consider('board', BOARD_SPOT.x, BOARD_SPOT.y, 'tablón: medallas');
      consider('gate', home.gate.x, home.gate.y, 'salir a saquear');
      if (this.progress.pile.length > 0) consider('pile', PILE_SPOT.x, PILE_SPOT.y, 'mirar la pila');
      if (best) {
        const b = best as { t: HomeTarget; x: number; y: number; label: string };
        this.homeTarget = b.t;
        const s = this.scr(b.x, b.y, 0);
        this.searchPrompt.setText(`E  ${b.label}`).setPosition(s.x, s.y - 40).setVisible(true);
      }
      return;
    }
    if (p.search) {
      const s = this.scr(p.x, p.y, p.level);
      bar(s.x, s.y - 52, 34, p.search.t / p.search.total, 0x8fbaff);
      return;
    }
    // Recargando: barra amarilla.
    if (p.reloading) {
      const s = this.scr(p.x, p.y, p.level);
      bar(s.x, s.y - 52, 28, 1 - p.reloading.t / p.reloading.total, 0xe6c84a);
    }
    // Comiendo, vendándote o desmontando algo: la barra en naranja.
    if (p.using && p.using.total > 0.2) {
      const s = this.scr(p.x, p.y, p.level);
      bar(s.x, s.y - 52, 34, p.using.t / p.using.total, 0xe6a04a);
    }
    if (p.vehicle !== null) return;
    const esc = this.world.raiding ? this.world.escortNear(p) : null;
    if (esc) {
      const s = this.scr(esc.x, esc.y, esc.level);
      this.searchPrompt.setText(`E  liberar a ${SURVIVORS[esc.survivor as SurvivorId].name}`).setPosition(s.x, s.y - 58).setVisible(true);
      return;
    }
    const target = this.world.searchTarget(p);
    // Una puerta más cerca que lo que haya para rebuscar.
    const dt = this.world.doorTarget(p);
    if (dt && (target === null || dt.d <= this.world.targetDist(p, target))) {
      const d = dt.door;
      const [cx, cy] = this.world.cellOf(dt.cell);
      const s = this.scr(cx + 0.5, cy + 0.5, 0);
      const near = d.keyNear ? ' (la llave anda cerca)' : '';
      const text = d.open
        ? 'E  cerrar la puerta'
        : !d.locked
          ? 'E  abrir la puerta'
          : this.world.hasDoorKey(p, d)
            ? 'E  abrir con la llave'
            : d.glass
              ? `Cerrada con llave${near}\ngolpéala: el cristal se rompe con mucho ruido`
              : `Cerrada con llave${near}\nmantén E  forzarla (hace ruido)`;
      this.searchPrompt.setText(text).setPosition(s.x, s.y - 58).setVisible(true);
      return;
    }
    const ride = this.world.options.canDrive ? this.world.vehicleTarget(p) : null;
    if (target === null && !ride) return;
    if (target !== null) {
      const o = this.world.objects.get(target)!;
      const [cx, cy, l] = this.world.cellOf(target);
      const s = this.scr(cx + 0.5, cy + 0.5, l);
      const loud = this.world.raiding && (LOOT[o.kind as LootKind].noise ?? 0) >= 6 && !o.searched;
      const label = `${LOOT[o.kind as LootKind].label}${loud ? ' (hace ruido)' : ''}`;
      const lock = LOCKS[o.kind as LootKind];
      const hasKey = !!lock?.key && !!p.bag && bagCount(p.bag, lock.key) > 0;
      // Ojo de chatarrero: qué materiales suelta al romperlo.
      const drops = p.mods.scrap > 0 ? [...new Set((LOOT[o.kind as LootKind].drops ?? []).map((d) => RESOURCE_LABEL[d.kind]))] : [];
      const scrap = drops.length > 0 ? `\nal romperlo: ${drops.join(', ')}` : '';
      this.searchPrompt
        .setText((lock ? (hasKey ? `mantén E  abrir ${label} con la llave` : `${label}: cerrada con llave`) : this.world.isTrunk(target) ? `mantén E  abrir el maletero de ${label}` : ride ? `E  subir · mantén E  rebuscar ${label}` : `E  rebuscar ${label}`) + scrap)
        .setPosition(s.x, s.y - this.objectHeight(o.kind) - 18)
        .setVisible(true);
      return;
    }
    const at = ride!.vehicle ? { x: ride!.vehicle.x, y: ride!.vehicle.y } : (() => {
      const [cx, cy] = this.world.cellOf(ride!.cell!);
      return { x: cx + 0.5, y: cy + 0.5 };
    })();
    const s = this.scr(at.x, at.y, 0);
    this.searchPrompt.setText('E  subir').setPosition(s.x, s.y - 40).setVisible(true);
  }

  private updateGhost(): void {
    const p = this.world.players.get(this.localId);
    if (!this.buildMode || !p || !p.alive || !this.playing) {
      this.ghost.setVisible(false);
      this.ghostPreview.setVisible(false);
      return;
    }
    const c = this.cursorCell();
    const check = this.world.checkAction(p, { cx: c.x, cy: c.y, kind: this.buildKind });
    const L = p.level;
    const top = toScreen(c.x, c.y);
    top.y -= L * FH;
    const color = check.ok ? (check.repair ? 0x6ab0ff : 0x7ee07e) : 0xe06060;
    this.ghost.setVisible(true).setPosition(top.x, top.y).setTint(color).setDepth(L * LV - 800);
    if (check.repair) {
      this.ghostPreview.setVisible(false);
      return;
    }
    const look = this.objectLook(this.buildKind, c.x, c.y, L);
    const s = this.scr(c.x + 0.5, c.y + 0.5, L);
    this.ghostPreview
      .setVisible(true)
      .setTexture(look.key)
      .setOrigin(look.ox, look.oy)
      .setPosition(s.x, s.y)
      .setDepth(this.dep(c.x + 0.5, c.y + 0.5, L) + 0.1)
      .setTint(check.ok ? 0xffffff : 0xff8080);
    // La zona de la base se resalta mientras se construye.
    this.zoneLayers.get(this.world.base?.id ?? '')?.setAlpha(0.6);
  }

  /**
   * Dentro del bloque, las plantas de encima de la tuya desaparecen (con un fundido);
   * desde fuera se ve el edificio entero con su azotea.
   */
  private updateLevels(dt: number): void {
    const me = this.world.players.get(this.localId);
    const cut = me ? this.roofs.insideTall(me.x, me.y) : false;
    // Detrás de un bloque alto (en un callejón): sus plantas de arriba casi transparentes.
    const behind = !cut && me ? this.roofs.behindTall(me.x, me.y, me.level) : false;
    const k = Math.min(1, dt * 10);
    for (let l = 0; l < this.world.map.levels; l++) {
      const target = l <= this.viewLevel ? 1 : cut ? 0 : behind ? 0.22 : 1;
      const a = this.levelAlpha[l] ?? 1;
      this.levelAlpha[l] = dt > 0 ? a + (target - a) * k : target;
      const show = this.levelAlpha[l] > 0.02;
      this.slabs[l]?.setAlpha(this.levelAlpha[l]).setVisible(show);
    }
    for (const st of this.stairGfx) st.g.setAlpha(this.levelAlpha[st.l]).setVisible(this.levelAlpha[st.l] > 0.02);
    for (const img of [...this.splats, ...this.depletedViews.values()]) img.setVisible(this.shown(img.getData('l') ?? 0));
  }

  /** Muros que tapan al jugador se vuelven semitransparentes. */
  private fadeOccluders(): void {
    const p = this.world.players.get(this.localId);
    if (!p) return;
    const s = this.scr(p.x, p.y, p.level);
    const depth = this.dep(p.x, p.y, p.level);
    const fade = (img: Phaser.GameObjects.Image, tall: boolean, l: number) => {
      const hides =
        tall &&
        img.depth > depth &&
        Math.abs(img.x - s.x) < 44 &&
        s.y < img.y + 8 &&
        s.y > img.y - img.displayHeight + 10;
      const a = (hides ? 0.4 : 1) * (this.levelAlpha[l] ?? 1);
      img.setAlpha(a).setVisible(a > 0.02);
    };
    // Los muros que te tapan se quedan en un murete (como cortados), sin transparencias que se solapen.
    for (const w of this.wallImages) {
      if (!w.low) {
        fade(w.img, true, w.l);
        continue;
      }
      const img = w.img;
      const hides = img.depth > depth && Math.abs(img.x - s.x) < 44 && s.y < img.y + 8 && s.y > img.y - w.h + 10;
      const key = hides ? w.low : w.key;
      if (img.texture.key !== key) img.setTexture(key);
      const a = this.levelAlpha[w.l] ?? 1;
      img.setAlpha(a).setVisible(a > 0.02);
    }
    for (const v of this.objectViews.values()) {
      fade(v.img, v.kind === 'metalWall' || v.kind === 'barricade' || v.kind === 'door', v.l);
      v.head?.setAlpha(v.img.alpha).setVisible(v.img.visible);
    }
    // Fuera de un asalto, la zona solo se ve al construir.
    if (!this.buildMode) this.zoneLayers.get(this.world.base?.id ?? '')?.setAlpha(this.world.assault ? 0.25 : 0);
  }
}

