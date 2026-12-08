import type { ZoneId } from '../sim/zones';
import type { BaseLevels, BasePaid } from '../sim/base';
import type { Skills } from '../sim/skills';
import { AMMO, CHALLENGE_ORDER, CHALLENGES, type ChallengeId, type Difficulty, DEFAULT_OPTIONS, type GameOptions, GUNS, MELEE } from '../sim/constants';
import { ITEMS, type ItemId, type ItemStack, gunItem, meleeItem, type PlanId } from '../sim/items';
import type { BuildKind, GunId, MeleeId, Resource, WeaponId } from '../sim/types';
import {
  CHARACTER_ORDER,
  CHARACTERS,
  type CharacterId,
  DEFAULT_LOADOUT,
  KILLS_PER_POINT,
  type Loadout,
  type Look,
  UPGRADE_MAX,
  UPGRADE_ORDER,
} from '../sim/characters';

/**
 * Progreso entre partidas, guardado en el navegador: récords, victorias y armas
 * encontradas. De ahí salen los logros, y cada logro abre algo en el menú.
 */
export interface Progress {
  /** Oleadas superadas como mucho en cada base (modo normal). */
  bestWave: Record<string, number>;
  /** Récord de oleadas en el modo infinito, por base. */
  bestEndless: Record<string, number>;
  /** Oleadas superadas como mucho en normal o difícil (las de fácil no cuentan para los logros). */
  rankedWave: number;
  rankedEndless: number;
  /** Zombies eliminados en normal o difícil (para los logros y los puntos de mejora). */
  kills: number;
  /** Partidas ganadas en cada dificultad. */
  wins: Partial<Record<Difficulty, number>>;
  /** Armas encontradas alguna vez. */
  weapons: WeaponId[];
  /** Defensas construidas en total. */
  built: number;
  /** Zombies que han matado tus torretas y trampas. */
  deviceKills: number;
  /** Personaje elegido y niveles de las mejoras. */
  character: CharacterId;
  upgrades: Loadout['upgrades'];
  /** Aspecto elegido para cada personaje. */
  looks: Partial<Record<CharacterId, Look>>;
  /** Récords con algún desafío activo, por base (van aparte). */
  bestChallenge: Record<string, number>;
  /** Oleada más alta superada con cada desafío activo (en normal o difícil). */
  challengeWaves: Partial<Record<ChallengeId, number>>;
  /** Ganada una partida con los cuatro desafíos a la vez. */
  allChallengesWon: boolean;
  /** Almacén de la base: lo traído de las salidas. */
  stash: Stash;
  /** Salidas hechas y de cuántas has vuelto. */
  raids: { played: number; extracted: number };
  /** Experiencia total de las salidas y habilidades compradas con ella. */
  xp: number;
  skills: Skills;
  /** Nivel de cada edificio de la base. */
  base: BaseLevels;
  /** Lo aportado para el siguiente nivel de cada edificio. */
  basePaid: BasePaid;
  /** Encargos que tardan una salida: están listos al volver de la siguiente. */
  orders: ItemStack[];
  /** Lo que no cupo en el almacén: espera junto a la puerta y no deja salir hasta recogerlo o tirarlo. */
  pile: ItemStack[];
  /** Pasos de la historia principal cumplidos en cada zona (3 = terminada). */
  story: Partial<Record<ZoneId, number>>;
  /** Zonas abiertas además del pueblo. */
  zones: ZoneId[];
  /** Modo elegido en el menú: salida (extracción) o asedio (oleadas). */
  mode: 'raid' | 'siege';
  /** Lo último elegido en el menú. */
  options: GameOptions;
  /** Última base elegida. */
  lastBase?: string;
}

/**
 * Lo que hay guardado en la base: objetos contados (los que no se gastan) y, aparte,
 * los que llevan desgaste (armas cuerpo a cuerpo y ropa), uno a uno.
 */
export interface Stash {
  items: Partial<Record<ItemId, number>>;
  gear: ItemStack[];
  blueprints: BuildKind[];
  /** Planos de armas aprendidos (se fabrican en la armería). */
  plans: PlanId[];
}

export function emptyStash(): Stash {
  return { items: {}, gear: [], blueprints: [], plans: [] };
}

/** Casillas que ocupa lo guardado: cada pila llena o empezada, y cada objeto con desgaste. */
export function stashUsed(s: Stash): number {
  let n = s.gear.length;
  for (const [id, k] of Object.entries(s.items) as [ItemId, number][]) n += Math.ceil(k / ITEMS[id].stack);
  return n;
}

/** Cuántos de ese objeto caben aún en un almacén de cap casillas. */
export function stashRoom(s: Stash, it: ItemStack, cap: number): number {
  if (ITEMS[it.id].kind === 'plan') return it.n;
  const free = cap - stashUsed(s);
  if (it.dur !== undefined) return Math.max(0, Math.min(it.n, free));
  const have = s.items[it.id] ?? 0;
  const st = ITEMS[it.id].stack;
  const loose = have % st ? st - (have % st) : 0;
  return Math.max(0, Math.min(it.n, loose + Math.max(0, free) * st));
}

/** Lo traído de una salida, para sumarlo al almacén y enseñarlo al volver. */
export interface Haul {
  items: ItemStack[];
  blueprints: BuildKind[];
}

export function stashAdd(s: Stash, it: ItemStack): void {
  if (it.n <= 0) return;
  if (it.dur !== undefined) {
    for (let k = 0; k < it.n; k++) s.gear.push({ id: it.id, n: 1, dur: it.dur });
    return;
  }
  s.items[it.id] = (s.items[it.id] ?? 0) + it.n;
}

/** Saca del almacén n de un objeto contado; devuelve cuántos sacó. */
export function stashTake(s: Stash, id: ItemId, n: number): number {
  const k = Math.min(n, s.items[id] ?? 0);
  if (k <= 0) return 0;
  s.items[id] = (s.items[id] ?? 0) - k;
  if (!s.items[id]) delete s.items[id];
  return k;
}

/**
 * Suma lo traído al almacén hasta llenarlo (cap casillas). Los planos de armas se
 * aprenden. Devuelve lo que no ha cabido (va a la pila de la puerta).
 */
export function addHaul(s: Stash, h: Haul, cap = Infinity): ItemStack[] {
  const lost: ItemStack[] = [];
  for (const it of h.items) {
    if (ITEMS[it.id].kind === 'plan') {
      if (!s.plans.includes(it.id as PlanId)) s.plans.push(it.id as PlanId);
      continue;
    }
    const k = stashRoom(s, it, cap);
    stashAdd(s, { ...it, n: k });
    if (k < it.n) lost.push({ ...it, n: it.n - k });
  }
  for (const b of h.blueprints) if (!s.blueprints.includes(b)) s.blueprints.push(b);
  return lost;
}

/** Desmonta un trasto del almacén: lo quita y suma sus materiales. Devuelve lo obtenido. */
export function dismantle(s: Stash, id: ItemId, bonus = 0): Partial<Record<Resource, number>> | null {
  const base = ITEMS[id].parts;
  if (!base || stashTake(s, id, 1) === 0) return null;
  // Taller de nivel 2: un material más (del primero de la lista).
  const parts = { ...base };
  const first = Object.keys(parts)[0] as Resource;
  parts[first] = (parts[first] ?? 0) + bonus;
  for (const [r, n] of Object.entries(parts) as [Resource, number][]) s.items[r] = (s.items[r] ?? 0) + n;
  return parts;
}

/** Almacén de un guardado antiguo (recursos, munición y armas sueltas) pasado a objetos. */
function migrateStash(old: Record<string, unknown> | undefined): Stash {
  const s = emptyStash();
  if (!old) return s;
  if ('items' in old) {
    const o = old as unknown as Partial<Stash>;
    const items = { ...o.items } as Record<string, number>;
    // Mochilas de antes de los cinco tipos.
    for (const [from, to] of [['school', 'sport1'], ['hiking', 'hiker2']]) {
      if (items[from]) items[to] = (items[to] ?? 0) + items[from];
      delete items[from];
    }
    return { items: items as Stash['items'], gear: [...(o.gear ?? [])], blueprints: [...(o.blueprints ?? [])], plans: [...(o.plans ?? [])] };
  }
  const res = (old.res ?? {}) as Partial<Record<Resource, number>>;
  for (const [r, n] of Object.entries(res) as [Resource, number][]) stashAdd(s, { id: r, n });
  const ammo = (old.ammo ?? {}) as Partial<Record<GunId, number>>;
  for (const [g, n] of Object.entries(ammo) as [GunId, number][]) stashAdd(s, { id: AMMO[g].pickup, n });
  for (const [g, n] of Object.entries((old.guns ?? {}) as Partial<Record<GunId, number>>) as [GunId, number][]) stashAdd(s, { id: gunItem(g), n });
  for (const [m, n] of Object.entries((old.melees ?? {}) as Partial<Record<MeleeId, number>>) as [MeleeId, number][]) {
    stashAdd(s, { id: meleeItem(m), n, dur: MELEE[m].durability || undefined });
  }
  s.blueprints = [...((old.blueprints ?? []) as BuildKind[])];
  return s;
}

const KEY = 'zombiesparty.progress.v1';

function empty(): Progress {
  return {
    bestWave: {},
    bestEndless: {},
    rankedWave: 0,
    rankedEndless: 0,
    bestChallenge: {},
    challengeWaves: {},
    allChallengesWon: false,
    kills: 0,
    wins: {},
    weapons: [],
    built: 0,
    deviceKills: 0,
    character: 'survivor',
    upgrades: { ...DEFAULT_LOADOUT.upgrades },
    looks: {},
    stash: emptyStash(),
    raids: { played: 0, extracted: 0 },
    xp: 0,
    skills: {},
    base: {},
    basePaid: {},
    orders: [],
    pile: [],
    story: {},
    zones: [],
    mode: 'raid',
    options: { ...DEFAULT_OPTIONS },
  };
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const saved = JSON.parse(raw) as Partial<Progress>;
    const p = { ...empty(), ...saved };
    // Guardados de antes de que fácil dejara de contar: sus récords valen.
    if (saved.rankedWave === undefined) {
      p.rankedWave = Math.max(0, ...Object.values(p.bestWave), ...Object.values(p.bestEndless));
      p.rankedEndless = Math.max(0, ...Object.values(p.bestEndless));
    }
    p.options = { ...DEFAULT_OPTIONS, ...p.options };
    p.upgrades = { ...DEFAULT_LOADOUT.upgrades, ...p.upgrades };
    // Antes, la historia era solo la del pueblo.
    if (typeof (saved.story as unknown) === 'number') p.story = { pueblo: saved.story as unknown as number };
    p.stash = migrateStash(saved.stash as unknown as Record<string, unknown> | undefined);
    return p;
  } catch {
    return empty();
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Sin almacenamiento (modo privado estricto): se juega igual, sin guardar.
  }
}

/** Qué abre un logro: una base, una dificultad, un modo o un arma extra. */
export type UnlockKind = 'base' | 'difficulty' | 'mode' | 'weapon' | 'character' | 'look' | 'feature' | 'challenge';

export interface Unlock {
  kind: UnlockKind;
  /** Id de la base, dificultad, modo ('endless') o arma. */
  target: string;
  /** Nombre de lo que se abre. */
  label: string;
  /** Cómo se consigue (vacío si viene abierto). */
  how: string;
  done: (p: Progress) => boolean;
}

const maxWave = (p: Progress) => p.rankedWave;
/** Victorias que cuentan para los logros: en normal o difícil. */
const wins = (p: Progress) => (p.wins.normal ?? 0) + (p.wins.hard ?? 0);
const always = () => true;
const maxEndless = (p: Progress) => p.rankedEndless;

/** ¿Cuenta esta partida para logros y puntos? En fácil no. */
export function counts(difficulty: Difficulty): boolean {
  return difficulty !== 'easy';
}

export const UNLOCKS: Unlock[] = [
  { kind: 'base', target: 'gasolinera', label: 'Gasolinera', how: '', done: always },
  { kind: 'base', target: 'comisaria', label: 'Comisaría', how: 'Supera la oleada 5', done: (p) => maxWave(p) >= 5 },
  { kind: 'base', target: 'bloque', label: 'Bloque de pisos', how: 'Supera la oleada 10', done: (p) => maxWave(p) >= 10 },
  { kind: 'difficulty', target: 'easy', label: 'Fácil', how: '', done: always },
  { kind: 'difficulty', target: 'normal', label: 'Normal', how: '', done: always },
  { kind: 'difficulty', target: 'hard', label: 'Difícil', how: 'Gana una partida en normal', done: (p) => (p.wins.normal ?? 0) + (p.wins.hard ?? 0) > 0 },
  { kind: 'mode', target: 'normal', label: 'Normal', how: '', done: always },
  { kind: 'mode', target: 'endless', label: 'Infinito', how: 'Gana una partida en normal o difícil', done: (p) => wins(p) > 0 },
  ...(['shotgun', 'rifle', 'axe', 'machete'] as WeaponId[]).map((w) => ({
    kind: 'weapon' as const,
    target: w,
    label: w in GUNS ? GUNS[w as keyof typeof GUNS].label : MELEE[w as keyof typeof MELEE].label,
    how: 'Encuéntrala en una partida',
    done: (p: Progress) => p.weapons.includes(w),
  })),
  { kind: 'character', target: 'survivor', label: CHARACTERS.survivor.label, how: '', done: always },
  { kind: 'character', target: 'police', label: CHARACTERS.police.label, how: 'Elimina 500 zombies en total', done: (p) => p.kills >= 500 },
  { kind: 'character', target: 'carpenter', label: CHARACTERS.carpenter.label, how: 'Construye 100 defensas', done: (p) => p.built >= 100 },
  { kind: 'character', target: 'mechanic', label: CHARACTERS.mechanic.label, how: 'Tus torretas y trampas eliminan 300 zombies', done: (p) => p.deviceKills >= 300 },
  { kind: 'character', target: 'athlete', label: CHARACTERS.athlete.label, how: 'Supera la oleada 15', done: (p) => maxWave(p) >= 15 },
  { kind: 'character', target: 'medic', label: CHARACTERS.medic.label, how: 'Gana una partida en normal o difícil', done: (p) => wins(p) > 0 },
  { kind: 'look', target: 'shirt:gold', label: 'Camiseta dorada', how: 'Gana en difícil', done: (p) => (p.wins.hard ?? 0) > 0 },
  { kind: 'look', target: 'shirt:camo', label: 'Camiseta de camuflaje', how: 'Supera la oleada 30 en el modo infinito', done: (p) => maxEndless(p) >= 30 },
  { kind: 'look', target: 'shirt:neon', label: 'Camiseta neón', how: 'Elimina 1000 zombies en total', done: (p) => p.kills >= 1000 },
  { kind: 'look', target: 'hat:helmet', label: 'Casco militar', how: 'Tus torretas y trampas eliminan 100 zombies', done: (p) => p.deviceKills >= 100 },
  { kind: 'look', target: 'hat:crown', label: 'Corona', how: 'Elimina 2500 zombies en total', done: (p) => p.kills >= 2500 },
  { kind: 'look', target: 'face:sunglasses', label: 'Gafas de sol', how: 'Supera la oleada 15', done: (p) => maxWave(p) >= 15 },
  { kind: 'feature', target: 'drive', label: 'Conducir coches y motos', how: 'Supera la oleada 8', done: (p) => maxWave(p) >= 8 },
  ...CHALLENGE_ORDER.map((c) => ({
    kind: 'challenge' as const,
    target: c,
    label: CHALLENGES[c].label,
    how: 'Gana una partida en normal o difícil',
    done: (p: Progress) => wins(p) > 0,
  })),
  { kind: 'look', target: 'hat:viking', label: 'Casco vikingo', how: 'Supera la oleada 10 con «Solo cuerpo a cuerpo»', done: (p) => (p.challengeWaves.melee ?? 0) >= 10 },
  { kind: 'look', target: 'face:eyepatch', label: 'Parche', how: 'Supera la oleada 10 con «Sin torretas ni trampas»', done: (p) => (p.challengeWaves.noDevices ?? 0) >= 10 },
  { kind: 'look', target: 'hat:miner', label: 'Casco de minero', how: 'Supera la oleada 10 con «Noche permanente»', done: (p) => (p.challengeWaves.night ?? 0) >= 10 },
  { kind: 'look', target: 'shirt:patched', label: 'Camiseta remendada', how: 'Supera la oleada 10 con «Recursos escasos»', done: (p) => (p.challengeWaves.scarce ?? 0) >= 10 },
  { kind: 'look', target: 'hat:skull', label: 'Corona de calavera', how: 'Gana con los cuatro desafíos a la vez', done: (p) => p.allChallengesWon },
];

/** Nombre del tipo de cosa que abre un logro. */
export const UNLOCK_KIND_LABEL: Record<UnlockKind, string> = {
  base: 'Base',
  difficulty: 'Dificultad',
  mode: 'Modo',
  weapon: 'Arma extra',
  character: 'Personaje',
  look: 'Aspecto',
  feature: 'Novedad',
  challenge: 'Desafío',
};

/** Puntos de mejora ganados (por bajas) y los que quedan por gastar. */
export function upgradePoints(p: Progress): { earned: number; free: number } {
  const earned = Math.floor(p.kills / KILLS_PER_POINT);
  const spent = UPGRADE_ORDER.reduce((a, u) => a + p.upgrades[u], 0);
  return { earned, free: Math.max(0, earned - spent) };
}

/** Aspecto guardado de un personaje (o el suyo de serie), sin piezas que ya no estén abiertas. */
export function lookFor(p: Progress, c: CharacterId): Look {
  const l = { ...CHARACTERS[c].look, ...p.looks[c] };
  if (!isUnlocked(p, 'look', `shirt:${l.shirt}`)) l.shirt = CHARACTERS[c].look.shirt;
  if (!isUnlocked(p, 'look', `hat:${l.hat}`)) l.hat = CHARACTERS[c].look.hat;
  if (!isUnlocked(p, 'look', `face:${l.face}`)) l.face = CHARACTERS[c].look.face;
  return l;
}

/** Lo que se lleva a la partida. */
export function loadoutOf(p: Progress): Loadout {
  const character = isUnlocked(p, 'character', p.character) ? p.character : 'survivor';
  const upgrades = { ...p.upgrades };
  for (const u of UPGRADE_ORDER) upgrades[u] = Math.max(0, Math.min(UPGRADE_MAX, upgrades[u]));
  return { character, upgrades, look: lookFor(p, character), skills: { ...p.skills } };
}

export { CHARACTER_ORDER };

export function isUnlocked(p: Progress, kind: UnlockKind, target: string): boolean {
  const u = UNLOCKS.find((x) => x.kind === kind && x.target === target);
  return !u || u.done(p);
}

export function unlockOf(kind: UnlockKind, target: string): Unlock | undefined {
  return UNLOCKS.find((x) => x.kind === kind && x.target === target);
}

/** Lo que está abierto ahora (para saber qué se abre al acabar una partida). */
export function unlockedKeys(p: Progress): Set<string> {
  return new Set(UNLOCKS.filter((u) => u.done(p)).map((u) => `${u.kind}:${u.target}`));
}

/** Logros que se ganan (los que no vienen abiertos), con lo que abren. */
export function achievements(): Unlock[] {
  return UNLOCKS.filter((u) => u.how !== '');
}

/** Opciones guardadas, corregidas si algo ya no está abierto. */
export function validOptions(p: Progress): GameOptions {
  const o = { ...p.options };
  if (!isUnlocked(p, 'difficulty', o.difficulty)) o.difficulty = 'normal';
  if (o.endless && !isUnlocked(p, 'mode', 'endless')) o.endless = false;
  if (o.extraWeapon && !isUnlocked(p, 'weapon', o.extraWeapon)) o.extraWeapon = null;
  o.challenges = (o.challenges ?? []).filter((c) => isUnlocked(p, 'challenge', c));
  o.canDrive = isUnlocked(p, 'feature', 'drive');
  return o;
}
