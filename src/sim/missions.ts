/**
 * Misiones de las salidas. Cada zona tiene una lista larga; al entrar se activan 5
 * al azar, ocultas: aparecen al encontrar su pista rebuscando (una nota, una radio,
 * un cadáver…). La historia principal va aparte: siempre está activa y avanza un
 * paso por salida; el último paso de una zona abre la siguiente.
 *
 * Tipos:
 * - fetch: un objeto escondido en un sitio; cuenta al volver con él.
 * - reach: llegar a un sitio (y a una planta).
 * - hunt: un zombi más duro de lo normal ronda un sitio; cuenta al matarlo.
 * - kills: matar N zombis (de un tipo o de cualquiera).
 * - searches: rebuscar N cosas de un tipo.
 *
 * El premio (experiencia al momento y objetos al volver) solo cuenta si vuelves con vida.
 */
import type { ItemStack, QuestId } from './items';
import type { PlaceId } from './map';
import type { LootKind, ZombieKind } from './types';

export type MissionKind = 'fetch' | 'reach' | 'hunt' | 'kills' | 'searches';

export interface MissionDef {
  id: string;
  title: string;
  /** Lo que dice la pista al encontrarla (o la historia al empezar la salida). */
  clue: string;
  kind: MissionKind;
  place?: PlaceId;
  /** reach: planta a la que hay que llegar. */
  level?: number;
  item?: QuestId;
  /** fetch: un zombi duro guarda el sitio. hunt: el zombi a cazar. */
  guard?: ZombieKind;
  /** Nombre del zombi duro (sale encima de él). */
  guardName?: string;
  /** kills: tipo de zombi ('any' = cualquiera). searches: qué rebuscar. */
  target?: ZombieKind | 'any' | LootKind;
  n?: number;
  reward: { xp: number; items: ItemStack[] };
  /** Historia: lo que se descubre al cumplirla. */
  after?: string;
}

/** Vida de los zombis duros de las misiones, respecto a uno normal de su tipo. */
export const ELITE_HP = 5;

/** Cuántas misiones se activan en cada salida. */
export const MISSIONS_PER_RAID = 5;

/** Misiones del pueblo (se activan 5 al azar en cada salida). */
export const TOWN_MISSIONS: MissionDef[] = [
  {
    id: 'insulin', title: 'Insulina para Marta', kind: 'fetch', place: 'super', item: 'q_insulin',
    clue: 'Una nota en una puerta: «Mi madre es diabética. Queda insulina en la nevera del súper. Por favor».',
    reward: { xp: 30, items: [{ id: 'bandage', n: 3 }, { id: 'chemicals', n: 4 }] },
  },
  {
    id: 'photo', title: 'La foto de la familia', kind: 'fetch', place: 'casas', item: 'q_photo',
    clue: 'Un diario a medias: «Nos fuimos sin la foto de los niños. Está en casa, en el suroeste».',
    reward: { xp: 25, items: [{ id: 'cloth', n: 12 }, { id: 'food', n: 2 }] },
  },
  {
    id: 'keys', title: 'Las llaves del taller', kind: 'fetch', place: 'taller', item: 'q_keys',
    clue: 'Un mono de mecánico con una etiqueta: «Las llaves de la caja de herramientas, en el taller».',
    reward: { xp: 30, items: [{ id: 'parts', n: 8 }, { id: 'metal', n: 15 }] },
  },
  {
    id: 'diary', title: 'El diario del cura', kind: 'fetch', place: 'iglesia', item: 'q_diary',
    clue: 'Una hoja arrancada: «Lo apunté todo en mi diario. Lo dejé en la iglesia». Firma: el padre Tomás.',
    reward: { xp: 25, items: [{ id: 'chemicals', n: 6 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'tape', title: 'La cinta de vídeo', kind: 'fetch', place: 'pisos', item: 'q_tape',
    clue: 'Un pósit en una tele: «Grabé lo que pasó el primer día. La cinta está en el bloque de pisos».',
    reward: { xp: 30, items: [{ id: 'parts', n: 6 }, { id: 'ammo', n: 30 }] },
  },
  {
    id: 'ring', title: 'El anillo de boda', kind: 'fetch', place: 'casaNE', item: 'q_ring',
    clue: 'Una carta de despedida: «Mi anillo se quedó en la casa azul del noreste. Llévatelo, a mí ya no me sirve».',
    reward: { xp: 20, items: [{ id: 'metal', n: 10 }, { id: 'fruit', n: 3 }] },
  },
  {
    id: 'cashbox', title: 'La caja de la gasolinera', kind: 'fetch', place: 'gasolinera', item: 'q_cashbox',
    clue: 'Un recibo con una nota: «La caja fuerte de la gasolinera tiene algo más que dinero».',
    reward: { xp: 30, items: [{ id: 'fuel', n: 8 }, { id: 'shells', n: 8 }] },
  },
  {
    id: 'letter', title: 'La carta del granero', kind: 'fetch', place: 'granero', item: 'q_letter',
    clue: 'Un sobre vacío: «La carta para mi hermano la dejé en el granero, junto al bosque».',
    reward: { xp: 25, items: [{ id: 'wood', n: 25 }, { id: 'cloth', n: 6 }] },
  },
  {
    id: 'bell', title: 'Mirar desde el campanario', kind: 'reach', place: 'iglesia',
    clue: 'Una nota del sacristán: «Desde la iglesia se ve todo el pueblo. Hay que vigilar».',
    reward: { xp: 20, items: [{ id: 'ammo', n: 25 }] },
  },
  {
    id: 'roof', title: 'Lo alto del bloque', kind: 'reach', place: 'pisos', level: 2,
    clue: 'Un walkie-talkie: «…desde el último piso del bloque se ve la carretera… cambio».',
    reward: { xp: 25, items: [{ id: 'rifleAmmo', n: 8 }, { id: 'parts', n: 3 }] },
  },
  {
    id: 'station', title: 'El coche patrulla', kind: 'reach', place: 'comisaria',
    clue: 'Una radio de policía chisporrotea: «…todas las unidades, volved a la comisaría…».',
    reward: { xp: 20, items: [{ id: 'ammo', n: 30 }] },
  },
  {
    id: 'butcher', title: 'El carnicero del súper', kind: 'hunt', place: 'super', guard: 'brute', guardName: 'El carnicero',
    clue: 'Una advertencia pintada: «NO ENTRÉIS EN EL SÚPER. EL CARNICERO SIGUE AHÍ».',
    reward: { xp: 60, items: [{ id: 'grenade', n: 1 }, { id: 'food', n: 4 }] },
  },
  {
    id: 'bride', title: 'La novia de la iglesia', kind: 'hunt', place: 'iglesia', guard: 'spitter', guardName: 'La novia',
    clue: 'Una invitación de boda manchada de ácido. Detrás: «Sigue en la iglesia. No te acerques».',
    reward: { xp: 45, items: [{ id: 'chemicals', n: 8 }, { id: 'cloth', n: 8 }] },
  },
  {
    id: 'mechanic', title: 'El mecánico', kind: 'hunt', place: 'taller', guard: 'brute', guardName: 'El mecánico',
    clue: 'Una factura del taller: «Paco no ha salido del taller desde que empezó. Algo le pasa».',
    reward: { xp: 60, items: [{ id: 'parts', n: 10 }, { id: 'tools', n: 1 }] },
  },
  {
    id: 'sprinter', title: 'El atleta', kind: 'hunt', place: 'gasolinera', guard: 'runner', guardName: 'El atleta',
    clue: 'Un dorsal de maratón: «Corre más que nadie. Lo vimos por la gasolinera».',
    reward: { xp: 35, items: [{ id: 'adrenaline', n: 1 }, { id: 'fuel', n: 4 }] },
  },
  {
    id: 'cleanup', title: 'Limpiar el barrio', kind: 'kills', target: 'any', n: 15,
    clue: 'Una lista de vecinos tachados: «Si limpiamos el barrio, podremos volver».',
    reward: { xp: 40, items: [{ id: 'ammo', n: 40 }] },
  },
  {
    id: 'runners', title: 'Corredores', kind: 'kills', target: 'runner', n: 4,
    clue: 'Un cronómetro roto: «Los rápidos son los peores. Si caen unos pocos, se puede andar tranquilo».',
    reward: { xp: 35, items: [{ id: 'shells', n: 8 }] },
  },
  {
    id: 'scrapper', title: 'Chatarrero', kind: 'searches', target: 'car', n: 3,
    clue: 'Un folleto de desguace: «Los coches del pueblo aún tienen piezas útiles».',
    reward: { xp: 30, items: [{ id: 'metal', n: 20 }, { id: 'fuel', n: 4 }] },
  },
  {
    id: 'pantry', title: 'La despensa', kind: 'searches', target: 'shelf', n: 3,
    clue: 'Una lista de la compra: «Queda algo en las estanterías. Hay que vaciarlas antes que otros».',
    reward: { xp: 30, items: [{ id: 'food', n: 4 }] },
  },
  {
    id: 'orchard', title: 'Fruta para todos', kind: 'searches', target: 'fruitTree', n: 3,
    clue: 'Un dibujo de un niño: árboles con manzanas y «tengo hambre».',
    reward: { xp: 25, items: [{ id: 'fruit', n: 4 }, { id: 'wood', n: 10 }] },
  },
];

/** Historia principal del pueblo: tres pasos, uno por salida. El último abre la granja. */
export const TOWN_STORY: MissionDef[] = [
  {
    id: 'story1', title: 'Historia: la señal', kind: 'reach', place: 'pisos', level: 2,
    clue: 'Desde la base se oye una radio que repite algo. Sube al último piso del bloque de pisos para ver de dónde sale la señal.',
    after: 'Desde arriba ves una antena en la comisaría: la señal sale de allí.',
    reward: { xp: 50, items: [{ id: 'ammo', n: 30 }] },
  },
  {
    id: 'story2', title: 'Historia: la radio de la policía', kind: 'fetch', place: 'comisaria', item: 'q_radio',
    clue: 'La señal sale de la comisaría. Busca la radio de la policía y tráela a la base.',
    after: 'La radio repite unas coordenadas y habla de un mapa en el granero.',
    reward: { xp: 70, items: [{ id: 'parts', n: 8 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'story3', title: 'Historia: el mapa del granero', kind: 'fetch', place: 'granero', item: 'q_map', guard: 'brute', guardName: 'El granjero',
    clue: 'El mapa está en el granero, junto al bosque. Algo enorme lo guarda.',
    after: 'El mapa marca una granja al norte con gente viva.',
    reward: { xp: 100, items: [{ id: 'grenade', n: 2 }, { id: 'metal', n: 30 }] },
  },
];

/** Zonas que abre cada historia al terminarla. */
export const STORY_UNLOCKS: Record<string, string> = { pueblo: 'granja' };

/** Eventos al azar (uno de cada tres salidas, como mucho uno). */
export type RaidEventId = 'elite' | 'pack' | 'airdrop';
export const RAID_EVENT_CHANCE = 1 / 3;
export const RAID_EVENTS: Record<RaidEventId, { text: string }> = {
  elite: { text: 'Se oyen pasos enormes: un bruto acorazado ronda el pueblo.' },
  pack: { text: 'Una manada de corredores viene hacia el pueblo. Llegará en un par de minutos.' },
  airdrop: { text: 'Un avión ha soltado una caja de suministros. Está marcada en el mapa.' },
};

/** Estado de una misión durante la salida. */
export interface MissionState {
  def: MissionDef;
  story: boolean;
  /** Pista encontrada (la de la historia, desde el principio). */
  found: boolean;
  done: boolean;
  /** Casilla con la pista (null en la historia). */
  clue: number | null;
  /** fetch: casilla del objeto escondido. */
  cell: number | null;
  /** Dónde marcarla en el mapa (centro del sitio o del objetivo). */
  mark: { x: number; y: number } | null;
  /** Zombi duro (hunt o guardián). */
  guardId: number | null;
  count: number;
}
