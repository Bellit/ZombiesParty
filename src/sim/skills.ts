/**
 * Experiencia y habilidades de las salidas. La experiencia se gana en cada
 * salida (bajas, rebuscar, desmontar y salir con vida) y cada nivel da un
 * punto para subir una habilidad. Las habilidades solo cuentan en las salidas.
 */
import type { ZombieKind } from './types';

export type SkillId = 'hands' | 'quiet' | 'mule' | 'tough' | 'medic' | 'tinker' | 'shove';
export const SKILL_ORDER: SkillId[] = ['hands', 'quiet', 'mule', 'tough', 'medic', 'tinker', 'shove'];
export const SKILL_MAX = 3;

export const SKILLS: Record<SkillId, { label: string; ranks: [string, string, string] }> = {
  hands: { label: 'Manos rápidas', ranks: ['Rebuscas un 15 % más rápido', 'Rebuscas un 30 % más rápido', 'Rebuscas un 45 % más rápido'] },
  quiet: {
    label: 'Sigilo',
    ranks: ['Rebuscar y romper cosas se oye un 25 % menos', 'Rebuscar y romper cosas se oye un 45 % menos', 'Rebuscar y romper cosas se oye un 60 % menos'],
  },
  mule: { label: 'Mula de carga', ranks: ['La mochila aguanta un 15 % más de peso', 'La mochila aguanta un 30 % más de peso', 'La mochila aguanta un 45 % más de peso'] },
  tough: { label: 'Aguante', ranks: ['+10 de vida en las salidas', '+20 de vida en las salidas', '+30 de vida en las salidas'] },
  medic: {
    label: 'Primeros auxilios',
    ranks: ['Comida y vendas curan un 20 % más y te vendas antes', 'Comida y vendas curan un 40 % más y te vendas antes', 'Comida y vendas curan un 60 % más y te vendas antes'],
  },
  shove: {
    label: 'Empujón',
    ranks: [
      'El empujón (espacio con el arma de fuego) aparta a los zombis más lejos',
      'Los apartas el doble de lejos y se quedan algo aturdidos',
      'Los mandas lejísimos y se quedan aturdidos más rato',
    ],
  },
  tinker: {
    label: 'Manitas',
    ranks: [
      'Desmontas trastos en la salida (doble clic en la mochila): sacas la mitad, 4 s y mucho ruido',
      'Desmontas en la salida: sacas tres cuartos, 3 s y algo de ruido',
      'Desmontas en la salida: sacas todo, 2,5 s y casi sin ruido',
    ],
  },
};

export type Skills = Partial<Record<SkillId, number>>;

/** Experiencia que da cada cosa en una salida. */
export const XP = {
  kill: { walker: 4, runner: 5, exploder: 6, spitter: 7, brute: 20, boss: 80, screamer: 8 } as Record<ZombieKind, number>,
  /** Rebuscar algo por primera vez. */
  search: 2,
  /** Forzar una caja de metal. */
  metalCrate: 5,
  dismantle: 3,
  /** Llegar a una salida. */
  extract: 40,
};

/** Experiencia para pasar del nivel n al n+1 (empieza en el 1). */
export const xpToNext = (n: number): number => 100 + 50 * (n - 1);

/** Nivel con esa experiencia total, lo que llevas del siguiente y lo que hace falta. */
export function levelOf(xp: number): { level: number; into: number; need: number } {
  let level = 1;
  let left = Math.max(0, Math.floor(xp));
  while (left >= xpToNext(level)) {
    left -= xpToNext(level);
    level++;
  }
  return { level, into: left, need: xpToNext(level) };
}

/** Puntos sin gastar: uno por nivel subido. */
export function freeSkillPoints(xp: number, skills: Skills): number {
  const spent = SKILL_ORDER.reduce((a, s) => a + (skills[s] ?? 0), 0);
  return levelOf(xp).level - 1 - spent;
}

export const rank = (skills: Skills | undefined, s: SkillId): number => Math.max(0, Math.min(SKILL_MAX, skills?.[s] ?? 0));

/** Lo que queda del ruido con Sigilo. */
export const QUIET = [1, 0.75, 0.55, 0.4];
/** Lo que sacas al desmontar en la salida y el ruido que hace (casillas, cada segundo). */
export const TINKER = [
  { share: 0, noise: 0, time: 0 },
  { share: 0.5, noise: 6, time: 4 },
  { share: 0.75, noise: 4, time: 3 },
  { share: 1, noise: 2, time: 2.5 },
];
