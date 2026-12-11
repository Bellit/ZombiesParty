/**
 * Experiencia y habilidades de las salidas. La experiencia se gana en cada
 * salida (bajas, rebuscar, desmontar y salir con vida) y cada nivel da un
 * punto para subir una habilidad. Las habilidades solo cuentan en las salidas.
 */
import type { ZombieKind } from './types';

/** Ramas del árbol: combate, físico y técnica. */
export type BranchId = 'combat' | 'body' | 'tech';
export const BRANCH_ORDER: BranchId[] = ['combat', 'body', 'tech'];
export const BRANCHES: Record<BranchId, { label: string; icon: string; color: string; desc: string }> = {
  combat: { label: 'Combate', icon: '⚔️', color: '#e0634a', desc: 'Armas de fuego y cuerpo a cuerpo' },
  body: { label: 'Físico', icon: '💪', color: '#5fbf6a', desc: 'Vida, piernas, fuerza y aguante' },
  tech: { label: 'Técnica', icon: '🔧', color: '#4fa3e0', desc: 'Rebuscar, sigilo, cerraduras y chatarra' },
};

export type SkillId =
  | 'aim' | 'strike' | 'reload' | 'shove' | 'care'
  | 'tough' | 'legs' | 'mule' | 'strength' | 'hide' | 'medic'
  | 'hands' | 'quiet' | 'locksmith' | 'tinker' | 'scrap';
export const SKILL_MAX = 3;
/** Puntos gastados en los escalones de abajo de la rama para abrir cada escalón (1, 2, 3). */
export const TIER_NEED = [0, 0, 3, 6];

export interface SkillDef {
  label: string;
  branch: BranchId;
  tier: 1 | 2 | 3;
  icon: string;
  ranks: [string, string, string];
}

export const SKILLS: Record<SkillId, SkillDef> = {
  // Combate
  aim: { label: 'Puntería', branch: 'combat', tier: 1, icon: '🎯', ranks: ['Armas de fuego: 15 % menos de dispersión y 10 % más de daño', '30 % menos de dispersión y 20 % más de daño', '45 % menos de dispersión y 30 % más de daño'] },
  strike: { label: 'Golpe firme', branch: 'combat', tier: 1, icon: '🏏', ranks: ['Cuerpo a cuerpo: 15 % más de daño', '30 % más de daño', '45 % más de daño'] },
  reload: { label: 'Recarga rápida', branch: 'combat', tier: 2, icon: '🔄', ranks: ['Recargas un 15 % más rápido', 'Recargas un 30 % más rápido', 'Recargas un 45 % más rápido'] },
  shove: {
    label: 'Empujón',
    branch: 'combat',
    tier: 2,
    icon: '✋',
    ranks: ['El empujón (espacio con el arma de fuego) aparta a los zombis más lejos', 'Los apartas el doble de lejos y se quedan algo aturdidos', 'Los mandas lejísimos y se quedan aturdidos más rato'],
  },
  care: { label: 'Cuidado de armas', branch: 'combat', tier: 3, icon: '🛠️', ranks: ['Las armas cuerpo a cuerpo se gastan un 25 % menos', 'Se gastan un 45 % menos', 'Se gastan un 65 % menos'] },
  // Físico
  tough: { label: 'Aguante', branch: 'body', tier: 1, icon: '❤️', ranks: ['+10 de vida en las salidas', '+20 de vida en las salidas', '+30 de vida en las salidas'] },
  legs: { label: 'Piernas', branch: 'body', tier: 1, icon: '👟', ranks: ['Corres un 5 % más', 'Corres un 10 % más', 'Corres un 15 % más'] },
  mule: { label: 'Mula de carga', branch: 'body', tier: 2, icon: '🎒', ranks: ['La mochila aguanta un 15 % más de peso', 'La mochila aguanta un 30 % más de peso', 'La mochila aguanta un 45 % más de peso'] },
  strength: { label: 'Fuerza', branch: 'body', tier: 2, icon: '🪓', ranks: ['Rompes muebles, cajas y puertas un 30 % antes', 'Un 60 % antes', 'Un 90 % antes'] },
  hide: { label: 'Piel dura', branch: 'body', tier: 3, icon: '🛡️', ranks: ['Los mordiscos y golpes te hacen un 10 % menos', 'Un 20 % menos', 'Un 30 % menos'] },
  medic: {
    label: 'Primeros auxilios',
    branch: 'body',
    tier: 3,
    icon: '🩹',
    ranks: ['Comida y vendas curan un 20 % más y te vendas antes', 'Comida y vendas curan un 40 % más y te vendas antes', 'Comida y vendas curan un 60 % más y te vendas antes'],
  },
  // Técnica
  hands: { label: 'Manos rápidas', branch: 'tech', tier: 1, icon: '🖐️', ranks: ['Rebuscas un 15 % más rápido', 'Rebuscas un 30 % más rápido', 'Rebuscas un 45 % más rápido'] },
  quiet: {
    label: 'Sigilo',
    branch: 'tech',
    tier: 1,
    icon: '🤫',
    ranks: ['Rebuscar y romper cosas se oye un 25 % menos', 'Rebuscar y romper cosas se oye un 45 % menos', 'Rebuscar y romper cosas se oye un 60 % menos'],
  },
  locksmith: { label: 'Cerrajero', branch: 'tech', tier: 2, icon: '🔓', ranks: ['Fuerzas puertas y cajas de metal un 20 % antes y con un 25 % menos de ruido', 'Un 40 % antes y con un 45 % menos de ruido', 'Un 60 % antes y con un 65 % menos de ruido'] },
  tinker: {
    label: 'Manitas',
    branch: 'tech',
    tier: 2,
    icon: '🔩',
    ranks: [
      'Desmontas trastos en la salida (doble clic en la mochila): sacas la mitad, 4 s y mucho ruido',
      'Desmontas en la salida: sacas tres cuartos, 3 s y algo de ruido',
      'Desmontas en la salida: sacas todo, 2,5 s y casi sin ruido',
    ],
  },
  scrap: {
    label: 'Ojo de chatarrero',
    branch: 'tech',
    tier: 3,
    icon: '🧲',
    ranks: ['Al acercarte a un mueble o trasto ves qué materiales suelta al romperlo', 'Además, al desmontar sacas 1 material más', 'Al desmontar sacas 2 materiales más'],
  },
};
export const SKILL_ORDER = Object.keys(SKILLS) as SkillId[];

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

/** Puntos gastados en una rama, en los escalones por debajo de tier. */
export function pointsBelow(skills: Skills, branch: BranchId, tier: number): number {
  return SKILL_ORDER.filter((s) => SKILLS[s].branch === branch && SKILLS[s].tier < tier).reduce((a, s) => a + rank(skills, s), 0);
}

export function pointsIn(skills: Skills, branch: BranchId): number {
  return SKILL_ORDER.filter((s) => SKILLS[s].branch === branch).reduce((a, s) => a + rank(skills, s), 0);
}

/** ¿Está abierto el escalón de esta habilidad? */
export function tierOpen(skills: Skills, s: SkillId): boolean {
  const d = SKILLS[s];
  return pointsBelow(skills, d.branch, d.tier) >= TIER_NEED[d.tier];
}

/** ¿Se puede subir ahora? (Escalón abierto, sin llegar al máximo y con un punto libre.) */
export function canRaise(xp: number, skills: Skills, s: SkillId): boolean {
  return freeSkillPoints(xp, skills) > 0 && rank(skills, s) < SKILL_MAX && tierOpen(skills, s);
}

/** Habilidades de un guardado que no cumplen los escalones (o ya no existen): se devuelven los puntos. */
export function validSkills(skills: Skills): boolean {
  for (const [s, r] of Object.entries(skills) as [string, number][]) {
    if (!r) continue;
    if (!(s in SKILLS) || !tierOpen(skills, s as SkillId)) return false;
  }
  return true;
}

/** Multiplicadores de cada habilidad nueva por nivel (0–3). */
export const SKILL_FX = {
  aimSpread: [1, 0.85, 0.7, 0.55],
  aimDamage: [1, 1.1, 1.2, 1.3],
  strike: [1, 1.15, 1.3, 1.45],
  reload: [1, 0.85, 0.7, 0.55],
  care: [0, 0.25, 0.45, 0.65],
  legs: [1, 1.05, 1.1, 1.15],
  strength: [1, 1.3, 1.6, 1.9],
  hide: [1, 0.9, 0.8, 0.7],
  lockTime: [1, 0.8, 0.6, 0.4],
  lockNoise: [1, 0.75, 0.55, 0.35],
  scrapBonus: [0, 0, 1, 2],
};

/** Lo que queda del ruido con Sigilo. */
export const QUIET = [1, 0.75, 0.55, 0.4];
/** Lo que sacas al desmontar en la salida y el ruido que hace (casillas, cada segundo). */
export const TINKER = [
  { share: 0, noise: 0, time: 0 },
  { share: 0.5, noise: 6, time: 4 },
  { share: 0.75, noise: 4, time: 3 },
  { share: 1, noise: 2, time: 2.5 },
];
