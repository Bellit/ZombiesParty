import { type Difficulty, DEFAULT_OPTIONS, type GameOptions, GUNS, MELEE } from '../sim/constants';
import type { WeaponId } from '../sim/types';

/**
 * Progreso entre partidas, guardado en el navegador: récords, victorias y armas
 * encontradas. De ahí salen los logros, y cada logro abre algo en el menú.
 */
export interface Progress {
  /** Oleadas superadas como mucho en cada base (modo normal). */
  bestWave: Record<string, number>;
  /** Récord de oleadas en el modo infinito, por base. */
  bestEndless: Record<string, number>;
  /** Zombies eliminados en todas las partidas. */
  kills: number;
  /** Partidas ganadas en cada dificultad. */
  wins: Partial<Record<Difficulty, number>>;
  /** Armas encontradas alguna vez. */
  weapons: WeaponId[];
  /** Lo último elegido en el menú. */
  options: GameOptions;
  /** Última base elegida. */
  lastBase?: string;
}

const KEY = 'zombiesparty.progress.v1';

function empty(): Progress {
  return { bestWave: {}, bestEndless: {}, kills: 0, wins: {}, weapons: [], options: { ...DEFAULT_OPTIONS } };
}

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const p = { ...empty(), ...(JSON.parse(raw) as Partial<Progress>) };
    p.options = { ...DEFAULT_OPTIONS, ...p.options };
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
export type UnlockKind = 'base' | 'difficulty' | 'mode' | 'weapon';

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

const maxWave = (p: Progress) => Math.max(0, ...Object.values(p.bestWave), ...Object.values(p.bestEndless));
const wins = (p: Progress) => Object.values(p.wins).reduce((a, b) => a + (b ?? 0), 0);
const always = () => true;

export const UNLOCKS: Unlock[] = [
  { kind: 'base', target: 'gasolinera', label: 'Gasolinera', how: '', done: always },
  { kind: 'base', target: 'comisaria', label: 'Comisaría', how: 'Supera la oleada 5', done: (p) => maxWave(p) >= 5 },
  { kind: 'base', target: 'bloque', label: 'Bloque de pisos', how: 'Supera la oleada 10', done: (p) => maxWave(p) >= 10 },
  { kind: 'difficulty', target: 'easy', label: 'Fácil', how: '', done: always },
  { kind: 'difficulty', target: 'normal', label: 'Normal', how: '', done: always },
  { kind: 'difficulty', target: 'hard', label: 'Difícil', how: 'Gana una partida en normal', done: (p) => (p.wins.normal ?? 0) + (p.wins.hard ?? 0) > 0 },
  { kind: 'mode', target: 'normal', label: 'Normal', how: '', done: always },
  { kind: 'mode', target: 'endless', label: 'Infinito', how: 'Gana una partida', done: (p) => wins(p) > 0 },
  ...(['shotgun', 'rifle', 'axe', 'machete'] as WeaponId[]).map((w) => ({
    kind: 'weapon' as const,
    target: w,
    label: w in GUNS ? GUNS[w as keyof typeof GUNS].label : MELEE[w as keyof typeof MELEE].label,
    how: 'Encuéntrala en una partida',
    done: (p: Progress) => p.weapons.includes(w),
  })),
];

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
  return o;
}
