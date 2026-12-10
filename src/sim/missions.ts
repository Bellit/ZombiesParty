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
 * - rescue: llegar hasta un superviviente encerrado, que te siga (E) y sacarlo por una salida.
 *
 * El premio (experiencia al momento y objetos al volver) solo cuenta si vuelves con vida.
 */
import type { ItemStack, QuestId } from './items';
import type { PlaceId } from './map';
import type { SurvivorId } from './survivors';
import type { LootKind, ZombieKind } from './types';

export type MissionKind = 'fetch' | 'reach' | 'hunt' | 'kills' | 'searches' | 'rescue';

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
  /** fetch: solo dentro de estas cosas (si no, en cualquiera que se rebusque del sitio). */
  in?: LootKind[];
  /** fetch: el objeto no está escondido, lo lleva uno de los zombies encerrados (con este nombre). */
  carrier?: string;
  /** Un zombi duro ronda la zona con algo que hace falta (la llave de las celdas). */
  keyHolder?: { kind: ZombieKind; name: string; item: QuestId };
  /** rescue: a quién hay que sacar de la zona. */
  survivor?: SurvivorId;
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
    id: 'robber', title: 'El atracador', kind: 'fetch', place: 'calabozos', item: 'q_robbernote', carrier: 'El atracador',
    keyHolder: { kind: 'walker', name: 'El sheriff', item: 'q_jailkey' },
    clue: 'Un cartel de «Se busca»: «Atracó el banco y escondió el botín antes de que lo cogieran. Está en los calabozos de la comisaría; la llave la lleva el sheriff».',
    reward: {
      xp: 70,
      items: [{ id: 'metal', n: 25 }, { id: 'wood', n: 25 }, { id: 'parts', n: 8 }, { id: 'ammo', n: 60 }, { id: 'shells', n: 12 }, { id: 'armoryKey', n: 1 }],
    },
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

/** Misiones de la granja. */
export const FARM_MISSIONS: MissionDef[] = [
  {
    id: 'vaccine', title: 'La vacuna del veterinario', kind: 'fetch', place: 'establo', item: 'q_vaccine',
    clue: 'Una receta del veterinario: «Dejé las vacunas en el establo. Que no se estropeen».',
    reward: { xp: 35, items: [{ id: 'chemicals', n: 8 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'logbook', title: 'El cuaderno del capataz', kind: 'fetch', place: 'capataz', item: 'q_logbook',
    clue: 'Una nota clavada en un poste: «Lo apunto todo en el cuaderno. Está en mi casa». El capataz.',
    reward: { xp: 30, items: [{ id: 'wood', n: 30 }, { id: 'cloth', n: 8 }] },
  },
  {
    id: 'tractor', title: 'La llave del tractor', kind: 'fetch', place: 'cobertizo', item: 'q_tractorkey',
    clue: 'Un llavero vacío con una chapa: «Tractor. La llave, colgada en el cobertizo».',
    reward: { xp: 35, items: [{ id: 'fuel', n: 8 }, { id: 'parts', n: 6 }] },
  },
  {
    id: 'honey', title: 'Miel para los niños', kind: 'fetch', place: 'casona', item: 'q_honey',
    clue: 'Un dibujo de abejas: «La abuela guardaba miel en la despensa de la casona».',
    reward: { xp: 25, items: [{ id: 'food', n: 4 }, { id: 'fruit', n: 3 }] },
  },
  {
    id: 'toy', title: 'El peluche', kind: 'fetch', place: 'gallinero', item: 'q_toy',
    clue: 'Un mensaje infantil: «Se me cayó el osito en el gallinero. No puedo dormir sin él».',
    reward: { xp: 25, items: [{ id: 'cloth', n: 12 }] },
  },
  {
    id: 'recipe', title: 'El recetario de la abuela', kind: 'fetch', place: 'casona', item: 'q_recipe',
    clue: 'Una página manchada de aceite: «…y el resto de recetas, en el libro de la casona».',
    reward: { xp: 25, items: [{ id: 'food', n: 3 }, { id: 'chemicals', n: 3 }] },
  },
  {
    id: 'eggs', title: 'Huevos frescos', kind: 'fetch', place: 'gallinero', item: 'q_eggs',
    clue: 'Una lista de la compra: «Huevos: en el gallinero aún ponen. Coger antes que se pudran».',
    reward: { xp: 20, items: [{ id: 'food', n: 3 }] },
  },
  {
    id: 'greenhouse', title: 'El invernadero', kind: 'reach', place: 'invernadero',
    clue: 'Un plano de la finca con un círculo: «Invernadero: comprobar si sigue en pie».',
    reward: { xp: 20, items: [{ id: 'fruit', n: 4 }, { id: 'chemicals', n: 3 }] },
  },
  {
    id: 'stable', title: 'Revisar el establo', kind: 'reach', place: 'establo',
    clue: 'Un walkie suelta ruido: «…los caballos… el establo… que alguien mire…».',
    reward: { xp: 20, items: [{ id: 'wood', n: 20 }] },
  },
  {
    id: 'foreman', title: 'La casa del capataz', kind: 'reach', place: 'capataz',
    clue: 'Una foto del capataz con su perro. Detrás: «Si no vuelvo, mirad en mi casa».',
    reward: { xp: 20, items: [{ id: 'shells', n: 8 }] },
  },
  {
    id: 'farmer', title: 'El granjero furioso', kind: 'hunt', place: 'establo', guard: 'brute', guardName: 'El granjero furioso',
    clue: 'Una horca clavada en la puerta y una nota: «No entréis al establo. Ya no es él».',
    reward: { xp: 60, items: [{ id: 'metal', n: 20 }, { id: 'grenade', n: 1 }] },
  },
  {
    id: 'milkmaid', title: 'La lechera', kind: 'hunt', place: 'casona', guard: 'spitter', guardName: 'La lechera',
    clue: 'Una botella de leche agria con una etiqueta: «Sigue en la casona. Escupe».',
    reward: { xp: 45, items: [{ id: 'chemicals', n: 8 }, { id: 'food', n: 2 }] },
  },
  {
    id: 'scarecrow', title: 'El espantapájaros', kind: 'hunt', place: 'campos', guard: 'runner', guardName: 'El espantapájaros',
    clue: 'Un sombrero de paja roto: «El espantapájaros se mueve. Corre por los campos».',
    reward: { xp: 35, items: [{ id: 'cloth', n: 10 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'foremanZ', title: 'El capataz', kind: 'hunt', place: 'capataz', guard: 'brute', guardName: 'El capataz',
    clue: 'El collar de un perro: «Mi amo no salió de casa. Ya no me reconoce».',
    reward: { xp: 60, items: [{ id: 'shells', n: 12 }, { id: 'tools', n: 1 }] },
  },
  {
    id: 'farmRunners', title: 'Los jornaleros', kind: 'kills', target: 'runner', n: 6,
    clue: 'Una lista de jornaleros: «Los temporeros corren mucho. Si caen unos cuantos, se puede trabajar».',
    reward: { xp: 40, items: [{ id: 'shells', n: 8 }] },
  },
  {
    id: 'farmClean', title: 'Limpiar la finca', kind: 'kills', target: 'any', n: 18,
    clue: 'Un cartel: «SE VENDE FINCA». Debajo, a mano: «primero hay que limpiarla».',
    reward: { xp: 45, items: [{ id: 'ammo', n: 40 }] },
  },
  {
    id: 'harvest', title: 'La cosecha', kind: 'searches', target: 'fruitTree', n: 4,
    clue: 'Un calendario de cosecha: «Ya toca recoger los frutales».',
    reward: { xp: 30, items: [{ id: 'fruit', n: 6 }] },
  },
  {
    id: 'sheds', title: 'Herramientas', kind: 'searches', target: 'machine', n: 2,
    clue: 'Un manual de una cosechadora: «Las máquinas guardan piezas que sirven».',
    reward: { xp: 30, items: [{ id: 'parts', n: 8 }, { id: 'metal', n: 10 }] },
  },
  {
    id: 'chests', title: 'Los ahorros', kind: 'searches', target: 'chest', n: 3,
    clue: 'Una nota escondida: «Los ahorros de la familia, repartidos en los baúles».',
    reward: { xp: 30, items: [{ id: 'rifleAmmo', n: 8 }, { id: 'food', n: 2 }] },
  },
  {
    id: 'coats', title: 'Ropa de abrigo', kind: 'searches', target: 'wardrobe', n: 3,
    clue: 'Una nota: «Llega el frío. Hay que vaciar los armarios de la finca antes del invierno».',
    reward: { xp: 25, items: [{ id: 'cloth', n: 10 }, { id: 'food', n: 2 }] },
  },
];

/** Historia de la granja: el último paso abre el polígono. */
export const FARM_STORY: MissionDef[] = [
  {
    id: 'fstory1', title: 'Historia: la casona', kind: 'reach', place: 'casona',
    clue: 'El mapa marcaba la casona de la granja. Ve a ver si queda alguien.',
    after: 'La casona está vacía, pero en el establo hay un walkie encendido.',
    reward: { xp: 60, items: [{ id: 'food', n: 3 }] },
  },
  {
    id: 'fstory2', title: 'Historia: el walkie del establo', kind: 'fetch', place: 'establo', item: 'q_walkie',
    clue: 'Trae el walkie del establo a la base para escuchar quién habla.',
    after: 'Una voz por el walkie: «Estamos en el polígono. Sin semillas no aguantaremos el invierno».',
    reward: { xp: 80, items: [{ id: 'parts', n: 8 }, { id: 'cloth', n: 10 }] },
  },
  {
    id: 'fstory3', title: 'Historia: las semillas', kind: 'fetch', place: 'invernadero', item: 'q_seeds', guard: 'spitter', guardName: 'La jardinera',
    clue: 'Las semillas están en el invernadero. Algo se mueve entre las plantas.',
    after: 'Con las semillas, ya sabes dónde buscarlos: el polígono industrial.',
    reward: { xp: 120, items: [{ id: 'grenade', n: 2 }, { id: 'fruit', n: 6 }] },
  },
];

/** Eventos al azar (uno de cada tres salidas, como mucho uno). */
export type RaidEventId = 'elite' | 'pack' | 'airdrop';
export const RAID_EVENT_CHANCE = 1 / 3;
export const RAID_EVENTS: Record<RaidEventId, { text: string }> = {
  elite: { text: 'Se oyen pasos enormes: un bruto acorazado ronda por aquí.' },
  pack: { text: 'Una manada de corredores viene hacia aquí. Llegará en un par de minutos.' },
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

/** Misiones del polígono. */
export const INDUSTRIAL_MISSIONS: MissionDef[] = [
  {
    id: 'forklift', title: 'La llave de la carretilla', kind: 'fetch', place: 'naveNorte', item: 'q_forkliftkey',
    clue: 'Un parte de turno: «Dejé la llave de la carretilla en la nave del noroeste, en una estantería».',
    reward: { xp: 35, items: [{ id: 'metal', n: 20 }, { id: 'parts', n: 4 }] },
  },
  {
    id: 'invoice', title: 'Los albaranes', kind: 'fetch', place: 'oficinas', item: 'q_invoice',
    clue: 'Un correo impreso: «Los albaranes del último envío están en las oficinas. Ahí pone adónde fue todo».',
    reward: { xp: 30, items: [{ id: 'parts', n: 6 }, { id: 'ammo', n: 30 }] },
  },
  {
    id: 'manifest', title: 'El manifiesto de carga', kind: 'fetch', place: 'naveEste', item: 'q_manifest',
    clue: 'Un sello de aduanas: «Manifiesto del camión 14, en la nave del noreste».',
    reward: { xp: 35, items: [{ id: 'chemicals', n: 8 }, { id: 'metal', n: 15 }] },
  },
  {
    id: 'toolbox', title: 'La caja de herramientas', kind: 'fetch', place: 'naveSur', item: 'q_toolbox',
    clue: 'Un mono con un nombre bordado: «Mis herramientas, en el taller de camiones. Que no se pierdan».',
    reward: { xp: 40, items: [{ id: 'tools', n: 1 }, { id: 'parts', n: 8 }] },
  },
  {
    id: 'wallet', title: 'La cartera del camionero', kind: 'fetch', place: 'camiones', item: 'q_wallet',
    clue: 'Una foto de una niña con una nota: «Papá se dejó la cartera en el camión».',
    reward: { xp: 30, items: [{ id: 'fuel', n: 8 }, { id: 'food', n: 2 }] },
  },
  {
    id: 'thermos', title: 'El termo del vigilante', kind: 'fetch', place: 'contenedores', item: 'q_thermos',
    clue: 'Un libro de rondas: «Última ronda por los contenedores. Me dejé el termo».',
    reward: { xp: 25, items: [{ id: 'shells', n: 10 }] },
  },
  {
    id: 'yard', title: 'El desguace', kind: 'reach', place: 'desguace',
    clue: 'Un cartel caído: «DESGUACE — se compra chatarra». Alguien ha escrito: «dentro hay de todo».',
    reward: { xp: 25, items: [{ id: 'metal', n: 20 }] },
  },
  {
    id: 'containers', title: 'Revisar los contenedores', kind: 'reach', place: 'contenedores',
    clue: 'Un precinto roto: «Contenedor abierto. Revisar los demás».',
    reward: { xp: 20, items: [{ id: 'ammo', n: 30 }] },
  },
  {
    id: 'northHall', title: 'La nave del noroeste', kind: 'reach', place: 'naveNorte',
    clue: 'Un plano de evacuación con una cruz en la nave del noroeste: «Punto de reunión».',
    reward: { xp: 20, items: [{ id: 'parts', n: 5 }] },
  },
  {
    id: 'eastHall', title: 'La nave del noreste', kind: 'reach', place: 'naveEste',
    clue: 'Una radio de la empresa: «…quedan provisiones en la nave del noreste…».',
    reward: { xp: 20, items: [{ id: 'food', n: 3 }] },
  },
  {
    id: 'welder', title: 'El soldador', kind: 'hunt', place: 'naveSur', guard: 'brute', guardName: 'El soldador',
    clue: 'Una careta de soldar fundida: «Sigue en el taller. Ya no se quita la careta».',
    reward: { xp: 60, items: [{ id: 'metal', n: 25 }, { id: 'grenade', n: 1 }] },
  },
  {
    id: 'trucker', title: 'El camionero', kind: 'hunt', place: 'camiones', guard: 'brute', guardName: 'El camionero',
    clue: 'Un tacógrafo arrancado: «No salió de la cabina. Ahora ronda por los camiones».',
    reward: { xp: 60, items: [{ id: 'fuel', n: 10 }, { id: 'rifleAmmo', n: 8 }] },
  },
  {
    id: 'scrapman', title: 'El chatarrero', kind: 'hunt', place: 'desguace', guard: 'runner', guardName: 'El chatarrero',
    clue: 'Una tarjeta de visita: «Compro todo». Detrás: «Corre entre los coches. No lo persigas a ciegas».',
    reward: { xp: 40, items: [{ id: 'parts', n: 8 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'receptionist', title: 'La recepcionista', kind: 'hunt', place: 'oficinas', guard: 'spitter', guardName: 'La recepcionista',
    clue: 'Una placa de «Recepción» quemada por ácido: «Sigue en su puesto».',
    reward: { xp: 45, items: [{ id: 'chemicals', n: 10 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'boom', title: 'Detonadores', kind: 'kills', target: 'exploder', n: 3,
    clue: 'Una señal de peligro: «Los hinchados revientan. Mejor de lejos».',
    reward: { xp: 45, items: [{ id: 'grenade', n: 2 }] },
  },
  {
    id: 'shift', title: 'Fin del turno', kind: 'kills', target: 'any', n: 20,
    clue: 'Una ficha de fichar: «Turno de noche: 20 personas. Ninguna ha salido».',
    reward: { xp: 45, items: [{ id: 'ammo', n: 45 }] },
  },
  {
    id: 'wrecks', title: 'Piezas de desguace', kind: 'searches', target: 'wreck', n: 4,
    clue: 'Una lista de piezas: «Alternadores, baterías… todo está en los coches apilados».',
    reward: { xp: 35, items: [{ id: 'parts', n: 8 }, { id: 'battery', n: 1 }] },
  },
  {
    id: 'machines', title: 'Las máquinas', kind: 'searches', target: 'machine', n: 3,
    clue: 'Un manual de mantenimiento: «Revisar todas las máquinas de las naves».',
    reward: { xp: 35, items: [{ id: 'parts', n: 10 }] },
  },
  {
    id: 'stock', title: 'Inventario', kind: 'searches', target: 'shelf', n: 5,
    clue: 'Una hoja de inventario a medias: «Faltan por contar las estanterías de las naves».',
    reward: { xp: 30, items: [{ id: 'cloth', n: 10 }, { id: 'chemicals', n: 5 }] },
  },
  {
    id: 'lockers', title: 'Las cajas fuertes', kind: 'searches', target: 'metalCrate', n: 2,
    clue: 'Unas llaves con una etiqueta: «Cajas de seguridad. Naves y contenedores».',
    reward: { xp: 40, items: [{ id: 'shells', n: 10 }, { id: 'rifleAmmo', n: 8 }] },
  },
];

/** Historia del polígono: el último paso abre la comisaría central. */
export const INDUSTRIAL_STORY: MissionDef[] = [
  {
    id: 'istory1', title: 'Historia: las oficinas', kind: 'reach', place: 'oficinas',
    clue: 'La voz del walkie dijo que estaban en el polígono. Busca alguna pista en las oficinas.',
    after: 'En una pizarra: «Nos llevamos la radio grande al taller de camiones. Falta una batería».',
    reward: { xp: 70, items: [{ id: 'parts', n: 6 }] },
  },
  {
    id: 'istory2', title: 'Historia: la batería del desguace', kind: 'fetch', place: 'desguace', item: 'q_truckbattery', in: ['truck'],
    clue: 'Hace falta una batería de camión para la radio. Rebusca en los camiones viejos del desguace.',
    after: 'Con la batería, la radio del taller habla: «La comisaría central tiene armas, pero está cerrada con un código».',
    reward: { xp: 90, items: [{ id: 'metal', n: 30 }, { id: 'fuel', n: 6 }] },
  },
  {
    id: 'istory3', title: 'Historia: los códigos', kind: 'fetch', place: 'naveSur', item: 'q_codes', guard: 'brute', guardName: 'El encargado',
    clue: 'El encargado tenía los códigos de acceso. Lo último que se sabe es que se encerró en el taller de camiones.',
    after: 'Con los códigos se abre la armería de la comisaría central.',
    reward: { xp: 140, items: [{ id: 'grenade', n: 2 }, { id: 'rifleAmmo', n: 16 }] },
  },
];

/** Misiones de la comisaría central. */
export const POLICE_MISSIONS: MissionDef[] = [
  {
    id: 'badge', title: 'La placa del agente', kind: 'fetch', place: 'despachos', level: 1, item: 'q_badge',
    clue: 'Una foto de graduación: «Mi placa sigue en mi mesa, arriba, en los despachos. Que alguien la recupere».',
    reward: { xp: 35, items: [{ id: 'ammo', n: 30 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'evidence', title: 'La bolsa de pruebas', kind: 'fetch', place: 'calabozos', item: 'q_evidence',
    clue: 'Un atestado a medias: «La bolsa de pruebas del caso se quedó en los calabozos, con el detenido».',
    reward: { xp: 35, items: [{ id: 'chemicals', n: 8 }, { id: 'shells', n: 8 }] },
  },
  {
    id: 'cellkeys', title: 'Las llaves de las celdas', kind: 'fetch', place: 'calabozos', item: 'q_cellkeys',
    clue: 'Un llavero vacío colgado en la recepción. Debajo: «Las llaves, en los calabozos. NO abrir la tres».',
    reward: { xp: 30, items: [{ id: 'metal', n: 15 }, { id: 'ammo', n: 20 }] },
  },
  {
    id: 'cctv', title: 'Las grabaciones', kind: 'fetch', place: 'despachos', level: 1, item: 'q_cctv',
    clue: 'Un monitor roto: «Las cámaras lo grabaron todo. La cinta está arriba, en un despacho».',
    reward: { xp: 35, items: [{ id: 'parts', n: 8 }, { id: 'battery', n: 1 }] },
  },
  {
    id: 'ledger', title: 'El libro de cuentas', kind: 'fetch', place: 'tiendas', item: 'q_ledger',
    clue: 'Una factura arrugada: «Si quieres saber quién se llevó la comida, mira mi libro de cuentas en la tienda».',
    reward: { xp: 25, items: [{ id: 'food', n: 3 }, { id: 'cloth', n: 10 }] },
  },
  {
    id: 'pills', title: 'Las pastillas de la vecina', kind: 'fetch', place: 'bloques', item: 'q_pills',
    clue: 'Una nota en un buzón: «Doña Carmen no puede bajar. Sus pastillas están en su piso».',
    reward: { xp: 25, items: [{ id: 'bandage', n: 3 }, { id: 'chemicals', n: 5 }] },
  },
  {
    id: 'patrolradio', title: 'La emisora del patrulla', kind: 'fetch', place: 'patio', item: 'q_patrolradio',
    clue: 'Un parte de radio: «Unidad 7 sin respuesta. La emisora sigue en el coche, en el patio».',
    reward: { xp: 35, items: [{ id: 'parts', n: 6 }, { id: 'rifleAmmo', n: 8 }] },
  },
  {
    id: 'armory', title: 'La armería', kind: 'reach', place: 'armeria',
    clue: 'Un cartel de «SOLO PERSONAL AUTORIZADO» con una flecha: «Armería».',
    reward: { xp: 25, items: [{ id: 'ammo', n: 30 }] },
  },
  {
    id: 'yardcheck', title: 'El patio', kind: 'reach', place: 'patio',
    clue: 'Un mapa de la comisaría: «Punto de evacuación: el patio. Los furgones esperan allí».',
    reward: { xp: 20, items: [{ id: 'fuel', n: 6 }] },
  },
  {
    id: 'garage', title: 'El garaje', kind: 'reach', place: 'garajePolicia',
    clue: 'Una orden de trabajo: «Revisar el furgón 3 en el garaje. Faltan piezas».',
    reward: { xp: 20, items: [{ id: 'parts', n: 6 }] },
  },
  {
    id: 'upstairs', title: 'Los despachos', kind: 'reach', place: 'despachos', level: 1,
    clue: 'Un aviso en la escalera: «Planta 1: despachos. Prohibido el paso a detenidos».',
    reward: { xp: 20, items: [{ id: 'cloth', n: 8 }] },
  },
  {
    id: 'sergeant', title: 'El sargento', kind: 'hunt', place: 'patio', guard: 'brute', guardName: 'El sargento',
    clue: 'Un galón arrancado: «El sargento no dejó salir a nadie del patio. Sigue haciendo la ronda».',
    reward: { xp: 60, items: [{ id: 'rifleAmmo', n: 12 }, { id: 'helmet', n: 1 }] },
  },
  {
    id: 'prisoner', title: 'El preso de la tres', kind: 'hunt', place: 'calabozos', guard: 'runner', guardName: 'El preso',
    clue: 'Unas esposas rotas: «El de la celda tres se escapó. Era rápido antes, ahora lo es más».',
    reward: { xp: 40, items: [{ id: 'adrenaline', n: 1 }, { id: 'ammo', n: 20 }] },
  },
  {
    id: 'cashier', title: 'La cajera', kind: 'hunt', place: 'tiendas', guard: 'spitter', guardName: 'La cajera',
    clue: 'Un tique con manchas de ácido: «Sigue detrás del mostrador. No te acerques».',
    reward: { xp: 45, items: [{ id: 'chemicals', n: 10 }, { id: 'food', n: 2 }] },
  },
  {
    id: 'doorman', title: 'El portero', kind: 'hunt', place: 'bloques', guard: 'brute', guardName: 'El portero',
    clue: 'Un cartel en un portal: «Portero 24 h». Alguien ha añadido: «Todavía».',
    reward: { xp: 60, items: [{ id: 'shells', n: 12 }, { id: 'metal', n: 15 }] },
  },
  {
    id: 'riot', title: 'Antidisturbios', kind: 'kills', target: 'brute', n: 3,
    clue: 'Un escudo abollado: «La unidad de antidisturbios llevaba chaleco. Hace falta mucho plomo».',
    reward: { xp: 55, items: [{ id: 'vest', n: 1 }] },
  },
  {
    id: 'precinct', title: 'Limpiar la zona', kind: 'kills', target: 'any', n: 25,
    clue: 'Un megáfono: «Despejen la calle. Repito: despejen la calle».',
    reward: { xp: 50, items: [{ id: 'ammo', n: 45 }] },
  },
  {
    id: 'patrols', title: 'Los coches patrulla', kind: 'searches', target: 'patrol', n: 3,
    clue: 'Una lista de vehículos: «Unidades 1 a 9, todas en la calle o en el patio. Revisar».',
    reward: { xp: 35, items: [{ id: 'ammo', n: 30 }, { id: 'fuel', n: 4 }] },
  },
  {
    id: 'vans', title: 'Los furgones', kind: 'searches', target: 'van', n: 2,
    clue: 'Un parte de material: «Chalecos y cascos de repuesto en los furgones».',
    reward: { xp: 35, items: [{ id: 'helmet', n: 1 }, { id: 'shells', n: 8 }] },
  },
  {
    id: 'armorycrates', title: 'Las cajas de la armería', kind: 'searches', target: 'metalCrate', n: 3,
    clue: 'Una llave con una etiqueta: «Cajas de seguridad de la armería y del garaje».',
    reward: { xp: 40, items: [{ id: 'rifleAmmo', n: 12 }, { id: 'grenade', n: 1 }] },
  },
];

/** Historia de la comisaría central: el último paso abre el hospital. */
export const POLICE_STORY: MissionDef[] = [
  {
    id: 'pstory1', title: 'Historia: la armería', kind: 'reach', place: 'armeria',
    clue: 'Con los códigos del polígono, la armería de la comisaría central se abre. Llega hasta ella.',
    after: 'La armería está medio vacía. Una nota: «Nos llevamos lo grande. Todo está apuntado en el registro de salidas, arriba».',
    reward: { xp: 90, items: [{ id: 'ammo', n: 40 }, { id: 'shells', n: 10 }] },
  },
  {
    id: 'pstory2', title: 'Historia: el registro de salidas', kind: 'fetch', place: 'despachos', level: 1, item: 'q_dispatch',
    clue: 'El registro de salidas tiene que estar en los despachos de la primera planta.',
    after: 'El registro dice que la gente y las armas se fueron al hospital. Último apunte: «El comisario se queda en los calabozos. No abrir».',
    reward: { xp: 110, items: [{ id: 'rifleAmmo', n: 16 }, { id: 'bandage', n: 3 }] },
  },
  {
    id: 'pstory3', title: 'Historia: el comisario', kind: 'hunt', place: 'calabozos', guard: 'brute', guardName: 'El comisario',
    clue: 'El comisario se encerró en los calabozos. Si alguien sabe qué pasa en el hospital, es él.',
    after: 'En el bolsillo del comisario, un pase del hospital: «Quirófanos — acceso restringido».',
    reward: { xp: 160, items: [{ id: 'vest', n: 1 }, { id: 'grenade', n: 2 }] },
  },
];

/** Misiones del hospital (se activan 5 al azar en cada salida). */
export const HOSPITAL_MISSIONS: MissionDef[] = [
  {
    id: 'antibiotics', title: 'Los antibióticos', kind: 'fetch', place: 'farmacia', item: 'q_antibiotics',
    clue: 'Una receta sin recoger: «Amoxicilina, caja grande. En la farmacia del hospital, detrás del mostrador».',
    reward: { xp: 35, items: [{ id: 'bandage', n: 4 }, { id: 'chemicals', n: 8 }] },
  },
  {
    id: 'defib', title: 'El desfibrilador', kind: 'fetch', place: 'urgencias', item: 'q_defib',
    clue: 'Un cartel con un rayo: «Desfibrilador portátil: urgencias». Con las piezas se puede hacer algo útil.',
    reward: { xp: 35, items: [{ id: 'parts', n: 10 }, { id: 'battery', n: 1 }] },
  },
  {
    id: 'chart', title: 'El historial', kind: 'fetch', place: 'habitaciones', level: 1, item: 'q_chart',
    clue: 'Una pulsera de paciente: «Habitación de la primera planta. Ver historial». ¿Qué tenía?',
    reward: { xp: 30, items: [{ id: 'cloth', n: 12 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'teddy', title: 'El osito', kind: 'fetch', place: 'habitaciones', level: 1, item: 'q_teddy',
    clue: 'Un dibujo infantil pegado a una puerta: «Para Pablo, que se pone bueno. Tu osito te espera en la cama».',
    reward: { xp: 25, items: [{ id: 'food', n: 3 }, { id: 'fruit', n: 3 }] },
  },
  {
    id: 'notes', title: 'Las notas del cirujano', kind: 'fetch', place: 'quirofanos', level: 2, item: 'q_notes',
    clue: 'Una hoja manchada: «Sigo apuntándolo todo. Las notas están en los quirófanos. Que alguien las lea».',
    reward: { xp: 40, items: [{ id: 'chemicals', n: 10 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'ambradio', title: 'La emisora de la ambulancia', kind: 'fetch', place: 'aparcamiento', item: 'q_ambradio',
    clue: 'Un parte cortado: «Ambulancia 4 a central… repito…». La emisora sigue en el aparcamiento.',
    reward: { xp: 30, items: [{ id: 'parts', n: 8 }, { id: 'fuel', n: 4 }] },
  },
  {
    id: 'bloodbags', title: 'Las bolsas de sangre', kind: 'fetch', place: 'sotano', item: 'q_bloodbags',
    clue: 'Una etiqueta de nevera: «Banco de sangre — sótano». Lleva linterna: allí abajo no hay luz.',
    reward: { xp: 40, items: [{ id: 'bandage', n: 5 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'keycard', title: 'La tarjeta de acceso', kind: 'fetch', place: 'vestibulo', item: 'q_keycard',
    clue: 'Un lector de tarjetas en rojo: «Acceso restringido». Alguien de recepción tendría una.',
    reward: { xp: 25, items: [{ id: 'parts', n: 6 }, { id: 'ammo', n: 25 }] },
  },
  {
    id: 'pharmacyreach', title: 'La farmacia', kind: 'reach', place: 'farmacia',
    clue: 'Una flecha verde con una cruz: «Farmacia».',
    reward: { xp: 20, items: [{ id: 'bandage', n: 3 }] },
  },
  {
    id: 'basement', title: 'El sótano', kind: 'reach', place: 'sotano',
    clue: 'Un plano de evacuación: «Sótano: depósito y generador. Acceso por la rampa de las ambulancias».',
    reward: { xp: 25, items: [{ id: 'fuel', n: 6 }] },
  },
  {
    id: 'wards', title: 'Las habitaciones', kind: 'reach', place: 'habitaciones', level: 1,
    clue: 'Un aviso en el ascensor: «Primera planta: hospitalización. Horario de visitas suspendido».',
    reward: { xp: 20, items: [{ id: 'cloth', n: 8 }] },
  },
  {
    id: 'theatres', title: 'Los quirófanos', kind: 'reach', place: 'quirofanos', level: 2,
    clue: 'Un cartel junto a la escalera: «Segunda planta: bloque quirúrgico. Solo personal».',
    reward: { xp: 30, items: [{ id: 'chemicals', n: 6 }] },
  },
  {
    id: 'headnurse', title: 'La enfermera jefa', kind: 'hunt', place: 'habitaciones', level: 1, guard: 'runner', guardName: 'La enfermera jefa',
    clue: 'Un cuadrante de turnos: «Enfermera jefa: planta 1, todos los turnos». Alguien ha escrito encima: «Sigue haciendo la ronda. Corriendo».',
    reward: { xp: 45, items: [{ id: 'adrenaline', n: 1 }, { id: 'bandage', n: 3 }] },
  },
  {
    id: 'orderly', title: 'El celador', kind: 'hunt', place: 'sotano', guard: 'brute', guardName: 'El celador',
    clue: 'Una bata enorme colgada: «El celador bajó al depósito y no ha vuelto a subir».',
    reward: { xp: 60, items: [{ id: 'metal', n: 15 }, { id: 'helmet', n: 1 }] },
  },
  {
    id: 'patientzero', title: 'El paciente cero', kind: 'hunt', place: 'urgencias', guard: 'spitter', guardName: 'El paciente cero',
    clue: 'Un informe de urgencias: «Paciente con fiebre y vómito ácido. Aislado en un box». Sigue allí.',
    reward: { xp: 50, items: [{ id: 'chemicals', n: 12 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'driver', title: 'El conductor', kind: 'hunt', place: 'aparcamiento', guard: 'brute', guardName: 'El conductor',
    clue: 'Una gorra de técnico de ambulancias: «Nunca dejaba a nadie tocar su ambulancia». Sigue vigilándola.',
    reward: { xp: 55, items: [{ id: 'fuel', n: 8 }, { id: 'vest', n: 1 }] },
  },
  {
    id: 'spitters', title: 'Aislamiento', kind: 'kills', target: 'spitter', n: 4,
    clue: 'Una cinta amarilla: «Pacientes contagiosos. No acercarse: escupen».',
    reward: { xp: 50, items: [{ id: 'chemicals', n: 10 }, { id: 'shells', n: 10 }] },
  },
  {
    id: 'clearward', title: 'Limpiar el hospital', kind: 'kills', target: 'any', n: 30,
    clue: 'Un megáfono en recepción: «Evacuación completa del edificio. Repito: evacuación completa».',
    reward: { xp: 55, items: [{ id: 'ammo', n: 40 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'cabinets', title: 'Las vitrinas', kind: 'searches', target: 'medCabinet', n: 4,
    clue: 'Un inventario de farmacia: «Quedan medicinas en las vitrinas de cada planta».',
    reward: { xp: 40, items: [{ id: 'adrenaline', n: 1 }, { id: 'chemicals', n: 6 }] },
  },
  {
    id: 'ambulances', title: 'Las ambulancias', kind: 'searches', target: 'ambulance', n: 2,
    clue: 'Una hoja de material: «Cada ambulancia lleva botiquín completo y bidón de reserva».',
    reward: { xp: 35, items: [{ id: 'bandage', n: 4 }, { id: 'fuel', n: 4 }] },
  },
];

/** Historia del hospital: al terminarla aparece la primera superviviente. */
export const HOSPITAL_STORY: MissionDef[] = [
  {
    id: 'hstory1', title: 'Historia: urgencias', kind: 'reach', place: 'urgencias',
    clue: 'Con el pase del comisario puedes entrar al hospital. Empieza por urgencias.',
    after: 'En el mostrador de urgencias, un parte: «Corte de luz. El generador del sótano no arranca y sin él no se abren los quirófanos. La llave la tiene el de mantenimiento».',
    reward: { xp: 120, items: [{ id: 'bandage', n: 4 }, { id: 'chemicals', n: 8 }] },
  },
  {
    id: 'hstory2', title: 'Historia: el generador', kind: 'fetch', place: 'sotano', item: 'q_genkey',
    clue: 'La llave del generador tiene que estar en el sótano. Allí no hay luz: lleva la linterna por delante.',
    after: 'Con la llave arrancas el generador: las luces parpadean y se abren las puertas de arriba. Desde los quirófanos llega un grito largo, como una llamada.',
    reward: { xp: 140, items: [{ id: 'parts', n: 12 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'hstory3', title: 'Historia: el doctor', kind: 'hunt', place: 'quirofanos', level: 2, guard: 'doctor', guardName: 'El doctor',
    clue: 'En los quirófanos de la segunda planta está el doctor. Cuando grita, todo el hospital viene corriendo: no te quedes quieto.',
    after: 'Tras el doctor, encerrada en el almacén de quirófano, hay una superviviente: la doctora Lucía Ferrer. «Hay más gente escondida por la ciudad. Si me haces sitio en tu base, te ayudo a encontrarlos». (Rescatar supervivientes llegará en la siguiente fase.)',
    reward: { xp: 220, items: [{ id: 'adrenaline', n: 2 }, { id: 'vest', n: 1 }, { id: 'rifleAmmo', n: 20 }] },
  },
];

/** Misiones del centro comercial. */
export const MALL_MISSIONS: MissionDef[] = [
  {
    id: 'babyfood', title: 'Los potitos', kind: 'fetch', place: 'hiper', item: 'q_babyfood',
    clue: 'Una lista de la compra arrugada: «Potitos de fruta, los del pasillo del fondo. Lo que sea, que la niña no come».',
    reward: { xp: 30, items: [{ id: 'food', n: 4 }, { id: 'fruit', n: 4 }] },
  },
  {
    id: 'walkman', title: 'El walkman', kind: 'fetch', place: 'electronica', item: 'q_walkman',
    clue: 'Un tique de reparación: «Walkman con cinta dentro. Recoger en electrónica». Nadie lo recogió.',
    reward: { xp: 25, items: [{ id: 'parts', n: 8 }, { id: 'battery', n: 1 }] },
  },
  {
    id: 'ticket', title: 'La última sesión', kind: 'fetch', place: 'cine', level: 1, item: 'q_ticket',
    clue: 'Un cartel caído: «Sesión de las diez: completa». La taquilla está arriba, en el cine. No hay luz.',
    reward: { xp: 35, items: [{ id: 'cloth', n: 10 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'dress', title: 'El vestido', kind: 'fetch', place: 'tiendasRopa', level: 1, item: 'q_dress',
    clue: 'Una nota de una novia: «Me casaba el sábado. El vestido sigue en la tienda de arriba. Tráemelo, aunque sea para verlo».',
    reward: { xp: 30, items: [{ id: 'cloth', n: 15 }, { id: 'sport2', n: 1 }] },
  },
  {
    id: 'console', title: 'La videoconsola', kind: 'fetch', place: 'electronica', item: 'q_console',
    clue: 'Un dibujo de un niño: «Para mi cumpleaños, la consola del escaparate». Las piezas sirven para algo.',
    reward: { xp: 30, items: [{ id: 'parts', n: 12 }] },
  },
  {
    id: 'tent', title: 'La tienda de campaña', kind: 'fetch', place: 'deportes', level: 1, item: 'q_tent',
    clue: 'Un folleto de acampada: «Tiendas de campaña, planta primera, deportes». Para los que duermen en la base.',
    reward: { xp: 35, items: [{ id: 'cloth', n: 12 }, { id: 'hiker2', n: 1 }] },
  },
  {
    id: 'payroll', title: 'La recaudación', kind: 'fetch', place: 'almacenCC', item: 'q_payroll', guard: 'brute', guardName: 'El encargado',
    clue: 'Una hoja de caja: «Recaudación del día, en el almacén». El encargado no la soltaba ni muerto. Literalmente.',
    reward: { xp: 45, items: [{ id: 'metal', n: 15 }, { id: 'ammo', n: 30 }] },
  },
  {
    id: 'foodcourt', title: 'El patio de comidas', kind: 'reach', place: 'patioComidas',
    clue: 'Un plano del centro comercial: «Usted está aquí». Una flecha señala el patio de comidas.',
    reward: { xp: 20, items: [{ id: 'food', n: 3 }] },
  },
  {
    id: 'cinemareach', title: 'El cine', kind: 'reach', place: 'cine', level: 1,
    clue: 'Unas palomitas pisadas suben por la escalera: «Cines, primera planta».',
    reward: { xp: 25, items: [{ id: 'chemicals', n: 4 }] },
  },
  {
    id: 'dock', title: 'El muelle de carga', kind: 'reach', place: 'muelle',
    clue: 'Un albarán: «Descarga en el muelle trasero. Camiones sin vaciar».',
    reward: { xp: 20, items: [{ id: 'fuel', n: 5 }] },
  },
  {
    id: 'mallcop', title: 'El de seguridad', kind: 'hunt', place: 'patioComidas', guard: 'runner', guardName: 'El de seguridad',
    clue: 'Una porra tirada junto a una mesa: «Seguridad: ronda cada hora». Sigue haciendo la ronda, más rápido que nunca.',
    reward: { xp: 45, items: [{ id: 'helmet', n: 1 }, { id: 'ammo', n: 20 }] },
  },
  {
    id: 'butcher', title: 'El carnicero', kind: 'hunt', place: 'hiper', guard: 'brute', guardName: 'El carnicero',
    clue: 'Un delantal manchado en la puerta del híper: «Carnicería: hoy, oferta». No te acerques al mostrador.',
    reward: { xp: 55, items: [{ id: 'food', n: 6 }, { id: 'vest', n: 1 }] },
  },
  {
    id: 'shoppers', title: 'Rebajas', kind: 'kills', target: 'any', n: 35,
    clue: 'Un cartel enorme: «¡Rebajas! Todo al 70 %». Vinieron todos. Siguen aquí.',
    reward: { xp: 55, items: [{ id: 'ammo', n: 40 }, { id: 'shells', n: 8 }] },
  },
  {
    id: 'mallrunners', title: 'Los que corren', kind: 'kills', target: 'runner', n: 6,
    clue: 'Marcas de zapatillas por todo el suelo: alguien corre por las galerías. Muchos alguien.',
    reward: { xp: 45, items: [{ id: 'adrenaline', n: 1 }, { id: 'bandage', n: 3 }] },
  },
  {
    id: 'shelves', title: 'Las estanterías', kind: 'searches', target: 'shelf', n: 8,
    clue: 'Un inventario del híper: «Reposición pendiente en todos los pasillos». Algo quedará.',
    reward: { xp: 40, items: [{ id: 'food', n: 4 }, { id: 'fruit', n: 3 }] },
  },
  {
    id: 'parkedcars', title: 'El aparcamiento', kind: 'searches', target: 'car', n: 4,
    clue: 'Un tique de aparcamiento: «Planta única. Máximo 24 horas». Los coches llevan semanas.',
    reward: { xp: 35, items: [{ id: 'fuel', n: 6 }, { id: 'parts', n: 4 }] },
  },
];

/** Historia del centro comercial: al terminarla se abre la base militar. */
export const MALL_STORY: MissionDef[] = [
  {
    id: 'mstory1', title: 'Historia: el patio de comidas', kind: 'reach', place: 'patioComidas',
    clue: 'Lucía oyó en la radio que había gente refugiada en el centro comercial. Empieza por el patio de comidas.',
    after: 'En el patio de comidas, mesas puestas como barricada y una pintada: «Nos encerramos arriba. La llave maestra está en el almacén. NO ENTRÉIS AL CINE».',
    reward: { xp: 150, items: [{ id: 'food', n: 4 }, { id: 'cloth', n: 10 }] },
  },
  {
    id: 'mstory2', title: 'Historia: la llave maestra', kind: 'fetch', place: 'almacenCC', item: 'q_masterkey',
    clue: 'La llave maestra está en el almacén, detrás del muelle. No hay luz: lleva la linterna por delante.',
    after: 'Con la llave abres la sala de seguridad. Las cámaras siguen grabando: en el cine de arriba se mueve algo enorme con uniforme de vigilante, y en la mesa hay una radio sintonizada con la base militar.',
    reward: { xp: 170, items: [{ id: 'parts', n: 10 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'mstory3', title: 'Historia: el vigilante', kind: 'hunt', place: 'cine', level: 1, guard: 'brute', guardName: 'El vigilante',
    clue: 'El vigilante está en el cine, arriba y a oscuras. Es grande y aguanta mucho: lleva munición de sobra.',
    after: 'Tras el vigilante, en la cabina de proyección, una radio militar crepita: «…aquí base Sierra… evacuación por helicóptero… quien oiga esto, el coronel tiene los códigos…». La base militar está al norte.',
    reward: { xp: 260, items: [{ id: 'rifleAmmo', n: 20 }, { id: 'vest', n: 1 }, { id: 'plan_smg', n: 1 }] },
  },
];

/** Misiones de la base militar. */
export const MILITARY_MISSIONS: MissionDef[] = [
  {
    id: 'dogtags', title: 'Las chapas', kind: 'fetch', place: 'cuarteles', item: 'q_dogtags',
    clue: 'Una carta sin enviar: «Mamá, si no vuelvo, mis chapas están en mi taquilla, en los cuarteles».',
    reward: { xp: 35, items: [{ id: 'ammo', n: 30 }, { id: 'bandage', n: 2 }] },
  },
  {
    id: 'orders', title: 'Las órdenes selladas', kind: 'fetch', place: 'comandancia', level: 1, item: 'q_orders',
    clue: 'Un sobre roto: «Órdenes para el coronel. Solo en mano». El resto sigue en los despachos de arriba.',
    reward: { xp: 45, items: [{ id: 'rifleAmmo', n: 15 }, { id: 'parts', n: 6 }] },
  },
  {
    id: 'codebook', title: 'El libro de claves', kind: 'fetch', place: 'comandancia', item: 'q_codebook',
    clue: 'Un post-it en una radio: «Claves de hoy, en el libro, sala de radio».',
    reward: { xp: 40, items: [{ id: 'parts', n: 12 }, { id: 'battery', n: 1 }] },
  },
  {
    id: 'medkit', title: 'El botiquín militar', kind: 'fetch', place: 'hangar', item: 'q_medkit',
    clue: 'Una cruz roja pintada en un camión del hangar: «Material sanitario».',
    reward: { xp: 40, items: [{ id: 'bandage', n: 5 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'flare', title: 'La pistola de bengalas', kind: 'fetch', place: 'arsenal', item: 'q_flare', guard: 'brute', guardName: 'El cabo furriel',
    clue: 'Un vale de material: «Pistola de bengalas, arsenal». El cabo furriel no da nada sin firma.',
    reward: { xp: 50, items: [{ id: 'grenade', n: 3 }, { id: 'shells', n: 12 }] },
  },
  {
    id: 'logmil', title: 'El diario de guardia', kind: 'fetch', place: 'cuarteles', item: 'q_logmil',
    clue: 'Una hoja arrancada: «Día 12. Han cerrado las puertas. Día 13. Nadie contesta en el búnker…». El diario sigue en los cuarteles.',
    reward: { xp: 35, items: [{ id: 'food', n: 4 }, { id: 'cloth', n: 8 }] },
  },
  {
    id: 'evacmap', title: 'El mapa de evacuación', kind: 'fetch', place: 'patioArmas', item: 'q_map2',
    clue: 'Un tablón caído en el patio de armas: «Puntos de evacuación: ver mapa». El mapa no está en el tablón.',
    reward: { xp: 35, items: [{ id: 'fuel', n: 8 }] },
  },
  {
    id: 'hangarreach', title: 'El hangar', kind: 'reach', place: 'hangar',
    clue: 'Unas huellas de neumático llevan al suroeste: «Hangar 1. Vehículos».',
    reward: { xp: 20, items: [{ id: 'fuel', n: 5 }] },
  },
  {
    id: 'armoryreach', title: 'El arsenal', kind: 'reach', place: 'arsenal',
    clue: 'Una señal amarilla: «Arsenal. Prohibido el paso sin autorización».',
    reward: { xp: 25, items: [{ id: 'ammo', n: 25 }] },
  },
  {
    id: 'sergeant', title: 'El sargento', kind: 'hunt', place: 'patioArmas', guard: 'brute', guardName: 'El sargento',
    clue: 'Un silbato en el suelo del patio de armas. Alguien sigue pasando revista. A gritos.',
    reward: { xp: 60, items: [{ id: 'helmet', n: 1 }, { id: 'rifleAmmo', n: 15 }] },
  },
  {
    id: 'sentry', title: 'El centinela', kind: 'hunt', place: 'cuarteles', guard: 'runner', guardName: 'El centinela',
    clue: 'Un parte de guardia: «Centinela de los cuarteles: no relevado». Sigue corriendo de garita en garita.',
    reward: { xp: 50, items: [{ id: 'tactical2', n: 1 }, { id: 'ammo', n: 30 }] },
  },
  {
    id: 'mechanic', title: 'El mecánico', kind: 'hunt', place: 'hangar', guard: 'exploder', guardName: 'El mecánico',
    clue: 'Un mono de trabajo con olor a gasolina: «El mecánico del hangar se quedó encerrado con los bidones».',
    reward: { xp: 50, items: [{ id: 'fuel', n: 10 }, { id: 'parts', n: 6 }] },
  },
  {
    id: 'soldiers', title: 'La compañía', kind: 'kills', target: 'any', n: 40,
    clue: 'Una lista de efectivos: «Compañía al completo: 120 hombres». Ya no son hombres.',
    reward: { xp: 60, items: [{ id: 'rifleAmmo', n: 20 }, { id: 'grenade', n: 2 }] },
  },
  {
    id: 'heavies', title: 'Los pesados', kind: 'kills', target: 'brute', n: 4,
    clue: 'Un chaleco antibalas reventado. Hay soldados enormes con el chaleco puesto: apunta bien.',
    reward: { xp: 55, items: [{ id: 'vest', n: 1 }, { id: 'shells', n: 10 }] },
  },
  {
    id: 'ammoboxes', title: 'Las cajas de munición', kind: 'searches', target: 'ammoBox', n: 4,
    clue: 'Una lista de pedido: «Munición para la evacuación, en cajas». Nunca llegó a salir.',
    reward: { xp: 45, items: [{ id: 'ammo', n: 40 }, { id: 'bolts', n: 6 }] },
  },
  {
    id: 'cratesmil', title: 'Las cajas metálicas', kind: 'searches', target: 'metalCrate', n: 4,
    clue: 'Un candado roto y unas letras: «Material sensible».',
    reward: { xp: 45, items: [{ id: 'grenade', n: 2 }, { id: 'plan_katana', n: 1 }] },
  },
];

/** Historia de la base militar: la última. */
export const MILITARY_STORY: MissionDef[] = [
  {
    id: 'xstory1', title: 'Historia: la comandancia', kind: 'reach', place: 'comandancia',
    clue: 'La radio del centro comercial hablaba del coronel y de un helicóptero. Empieza por la comandancia.',
    after: 'En la sala de radio, un parte: «El coronel se ha encerrado en el búnker con los códigos de evacuación. La llave del búnker está en el arsenal. Hay que sacarlo de ahí».',
    reward: { xp: 200, items: [{ id: 'ammo', n: 40 }, { id: 'parts', n: 10 }] },
  },
  {
    id: 'xstory2', title: 'Historia: la llave del búnker', kind: 'fetch', place: 'arsenal', item: 'q_bunkerkey',
    clue: 'La llave del búnker está en el arsenal. No tiene ventanas: lleva la linterna.',
    after: 'Con la llave abres el búnker. Desde dentro llegan golpes, lentos y pesados, contra la puerta de la sala de mando.',
    reward: { xp: 220, items: [{ id: 'grenade', n: 3 }, { id: 'adrenaline', n: 1 }] },
  },
  {
    id: 'xstory3', title: 'Historia: el coronel', kind: 'hunt', place: 'bunker', guard: 'boss', guardName: 'El coronel',
    clue: 'El coronel está en el búnker, en la sala de mando. Es el más grande que has visto: cuando pisa fuerte, apártate.',
    after: 'Tras el coronel, en la sala de mando: los códigos de evacuación y una radio que aún funciona. Al otro lado responde una voz: «Os oímos. No sois los únicos. Aguantad». La historia de la comarca termina aquí, pero no estáis solos.',
    reward: { xp: 400, items: [{ id: 'rifleAmmo', n: 30 }, { id: 'military3', n: 1 }, { id: 'gun_smg', n: 1 }] },
  },
];
