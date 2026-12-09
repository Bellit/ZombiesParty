/**
 * Supervivientes: gente encerrada por las zonas. Tras la historia del hospital se
 * pueden rescatar: una pista lleva hasta él, con E te sigue y, si llega contigo
 * a una salida, se queda en la base. Cada uno tiene un oficio con una ayuda fija
 * (casi siempre, algo que trae cada vez que vuelves de una salida). Viven en los
 * barracones: cuantos más niveles, más camas.
 */
import type { Look } from './characters';
import type { ItemStack } from './items';
import type { PlaceId } from './map';
import type { MissionDef } from './missions';
import type { ZoneId } from './zones';

export type SurvivorId = 'lucia' | 'tomas' | 'pablo' | 'carmen' | 'ramon' | 'ruiz' | 'andres' | 'nuria' | 'sara' | 'ivan';

export interface SurvivorDef {
  name: string;
  job: string;
  /** Lo que hace por ti (texto para el jugador). */
  perk: string;
  /** Lo que trae cada vez que vuelves de una salida. */
  gives: ItemStack[];
  /** Repara las armas cuerpo a cuerpo del almacén (fracción de su desgaste máximo) al volver. */
  repairs?: number;
  /** Casillas de más en el almacén de la base. */
  storage?: number;
  /** En los asaltos: cuánto más aguanta y cuánto más fuerte dispara (×). */
  guard?: { hp: number; damage: number };
  look: Look;
  /** Dónde está encerrado (null: llega por la historia). */
  zone: ZoneId | null;
  place?: PlaceId;
  level?: number;
  clue: string;
}

export const SURVIVORS: Record<SurvivorId, SurvivorDef> = {
  lucia: {
    name: 'Lucía Ferrer',
    job: 'Médica',
    perk: 'Cada vez que vuelves, 3 vendas',
    gives: [{ id: 'bandage', n: 3 }],
    look: { shirt: 'white', pants: 'grey', hair: 'black', hat: 'none', face: 'glasses' },
    zone: null,
    clue: '',
  },
  tomas: {
    name: 'Tomás',
    job: 'Carpintero',
    perk: 'Cada vez que vuelves, 15 de madera',
    gives: [{ id: 'wood', n: 15 }],
    look: { shirt: 'patched', pants: 'brown', hair: 'grey', hat: 'cap', face: 'none' },
    zone: 'pueblo',
    place: 'iglesia',
    clue: 'Unos golpes en la puerta de la iglesia y una voz: «¡Sigo aquí! ¡Me atranqué dentro!».',
  },
  pablo: {
    name: 'Pablo',
    job: 'Explorador',
    perk: 'Cada vez que vuelves, 2 de gasolina y 6 de tela',
    gives: [{ id: 'fuel', n: 2 }, { id: 'cloth', n: 6 }],
    look: { shirt: 'red', pants: 'jeans', hair: 'blond', hat: 'beanie', face: 'none' },
    zone: 'pueblo',
    place: 'pisos',
    clue: 'Una sábana colgada en un balcón del bloque de pisos: «HAY ALGUIEN VIVO».',
  },
  carmen: {
    name: 'Carmen',
    job: 'Cocinera',
    perk: 'Cada vez que vuelves, 2 latas de comida y 2 frutas',
    gives: [{ id: 'food', n: 2 }, { id: 'fruit', n: 2 }],
    look: { shirt: 'yellow', pants: 'navy', hair: 'red', hat: 'none', face: 'none' },
    zone: 'granja',
    place: 'casona',
    clue: 'Humo de una chimenea en la casona. Alguien está cocinando.',
  },
  ramon: {
    name: 'Ramón',
    job: 'Mecánico',
    perk: 'Cada vez que vuelves, 4 de electrónica y 6 de metal',
    gives: [{ id: 'parts', n: 4 }, { id: 'metal', n: 6 }],
    look: { shirt: 'blue', pants: 'black', hair: 'brown', hat: 'hardhat', face: 'none' },
    zone: 'poligono',
    place: 'naveSur',
    clue: 'Un walkie encendido: «Estoy encerrado en el taller de camiones. Se me acaba el agua».',
  },
  ruiz: {
    name: 'Agente Ruiz',
    job: 'Policía',
    perk: 'Cada vez que vuelves, 30 balas',
    gives: [{ id: 'ammo', n: 30 }],
    look: { shirt: 'blue', pants: 'navy', hair: 'black', hat: 'police', face: 'none' },
    zone: 'comisaria',
    place: 'calabozos',
    clue: 'Una placa tirada en el suelo: «Agente Ruiz. Me he encerrado en una celda. Venid a por mí».',
  },
  andres: {
    name: 'Andrés',
    job: 'Armero',
    perk: 'Cada vez que vuelves, repara un 25 % las armas cuerpo a cuerpo del almacén',
    gives: [],
    repairs: 0.25,
    look: { shirt: 'black', pants: 'khaki', hair: 'grey', hat: 'none', face: 'bandana' },
    zone: 'comisaria',
    place: 'garajePolicia',
    clue: 'Golpes de martillo en el garaje de la policía. Alguien sigue trabajando ahí dentro.',
  },
  nuria: {
    name: 'Nuria',
    job: 'Química',
    perk: 'Cada vez que vuelves, 6 de químicos',
    gives: [{ id: 'chemicals', n: 6 }],
    look: { shirt: 'green', pants: 'grey', hair: 'brown', hat: 'none', face: 'mask' },
    zone: 'hospital',
    place: 'farmacia',
    clue: 'Una nota en la puerta de la farmacia: «Estoy dentro. No abráis si estáis mordidos».',
  },
  sara: {
    name: 'Sara',
    job: 'Dependienta',
    perk: 'Ordena el almacén: 10 casillas más',
    gives: [],
    storage: 10,
    look: { shirt: 'purple', pants: 'black', hair: 'blond', hat: 'none', face: 'none' },
    zone: 'centro',
    place: 'deportes',
    level: 1,
    clue: 'Un cartel pegado por dentro del escaparate de deportes, arriba: «ESTOY AQUÍ. TENGO MOCHILAS. SACADME».',
  },
  ivan: {
    name: 'Soldado Iván',
    job: 'Soldado',
    perk: 'En los asaltos aguanta el doble y dispara el doble de fuerte; cada vez que vuelves, 15 balas',
    gives: [{ id: 'ammo', n: 15 }],
    guard: { hp: 2, damage: 2 },
    look: { shirt: 'camo', pants: 'khaki', hair: 'black', hat: 'helmet', face: 'none' },
    zone: 'militar',
    place: 'cuarteles',
    clue: 'Unos golpes rítmicos en una taquilla de los cuarteles. Morse: «S-O-S. Soldado atrapado».',
  },
};

export const SURVIVOR_ORDER = Object.keys(SURVIVORS) as SurvivorId[];

/** Camas en los barracones según su nivel (0 = sin construir: tiendas de campaña). */
export const BARRACKS_BEDS = [2, 4, 7, 10];

/** Misión de rescate de un superviviente (se activa al encontrar su pista). */
export function rescueMission(id: SurvivorId): MissionDef {
  const s = SURVIVORS[id];
  return {
    id: `rescue_${id}`,
    title: `Rescate: ${s.name}`,
    clue: `${s.clue} Llega hasta allí, pulsa E junto a él para que te siga y llévalo a una salida.`,
    kind: 'rescue',
    place: s.place,
    level: s.level,
    survivor: id,
    reward: { xp: 80, items: [] },
    after: `${s.name} (${s.job.toLowerCase()}) se queda en tu base. ${s.perk}.`,
  };
}
