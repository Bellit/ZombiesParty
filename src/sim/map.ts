import type { HomeDef } from './home-map';
import { houseRows, mirrorPlan, planCells, planFurniture, PLANS } from './houses';
import { MapKit } from './map-kit';
import { Rng } from './rng';
import { Tile, type LootKind, type Vec } from './types';

/** Rectángulo de casillas, con los extremos incluidos. */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface BaseDef {
  id: string;
  name: string;
  pros: string[];
  cons: string[];
  /** Zona donde se puede construir. */
  zone: Rect;
  spawn: Vec;
}

/** Aspecto de las paredes de cada edificio (solo afecta al dibujo). */
export const WallStyle = {
  Brick: 1,
  Cream: 2,
  Blue: 3,
  Police: 4,
  Stone: 5,
  Market: 6,
  Metal: 7,
  Shop: 8,
  Flats: 9,
  /** Trozos de pared de las casas derrumbadas: bajos y rotos. */
  Ruin: 10,
  /** Hospital: blanco con una franja verde. */
  Hospital: 11,
  /** Cafetería de carretera: rojo con una franja blanca. */
  Diner: 12,
} as const;
export type WallStyleId = (typeof WallStyle)[keyof typeof WallStyle];

/** Plantas del mapa: la calle (0) y dos más para el bloque de pisos. */
/** Plantas como máximo: tres pisos y la azotea encima. */
export const LEVELS = 4;

/** Escalera: tres escalones en (x, y), (x, y-1), (x, y-2) de la planta l, subiendo hacia el norte. */
export interface StairDef {
  l: number;
  x: number;
  y: number;
}

export interface MapDef {
  width: number;
  height: number;
  levels: number;
  /** Casillas de todas las plantas seguidas: índice = l·ancho·alto + y·ancho + x. */
  tiles: Uint8Array;
  /** Estilo de la pared de cada casilla (0 si no es pared), con el mismo índice. */
  wallStyle: Uint8Array;
  stairs: StairDef[];
  /** Puertas de los edificios (huecos en la pared). */
  doors: Vec[];
  /** Edificios: rectángulo (paredes incluidas), estilo y puertas. Para los tejados. */
  /** Sitios con nombre (edificios) para las misiones. */
  places?: PlaceDef[];
  buildings: {
    r: Rect;
    style: WallStyleId;
    doors: Vec[];
    floors: number;
    /** false: paredes lisas, sin ventanas (edificios de la base a nivel 1). */
    windows?: boolean;
    /** Chimenea en el tejado. */
    chimney?: boolean;
    /** La última planta es una azotea al aire libre (suelo, pretil bajo y nada de tejado). */
    terrace?: boolean;
    /** Bajo tierra (el sótano): sin tejado. */
    underground?: boolean;
  }[];
  objects: { x: number; y: number; l: number; kind: LootKind }[];
  bases: BaseDef[];
  zombieSpawns: Vec[];
  wanderSpots: Vec[];
  /** Farolas en las aceras (solo decoran y dan luz de noche; no estorban). */
  lamps: Vec[];
  /** Para las salidas: entradas posibles, salidas en los bordes y dónde buscar el coche especial. */
  raid: {
    entries: { id: string; label: string; x: number; y: number }[];
    edges: { id: string; label: string; x: number; y: number }[];
    carNear: Vec;
  };
  /** Zonas a oscuras (sótanos): al entrar se ve como de noche, con la linterna. */
  dark?: (Rect & { floors?: number })[];
  /** Zombies encerrados (en las celdas): aparecen al empezar la salida y no salen. */
  caged?: Vec[];
  /** Vehículos colocados a mano con su orientación (u: a lo largo del eje x); los demás, según la calle. */
  vehicleAxes?: { x: number; y: number; u: boolean }[];
  /**
   * Escaleras que llevan a un sitio aparte (el sótano): al pisar a, apareces junto a b, y al revés.
   * Lo que hay más allá de surfaceWidth es ese sitio aparte (fuera del minimapa).
   */
  portals?: { a: Vec; b: Vec }[];
  surfaceWidth?: number;
  /** Filas de plazas de aparcamiento (rayas pintadas): cada columna es una plaza, con el coche a lo largo de y. */
  parking?: Rect[];
  /** Solo en el mapa de la base principal: parcelas, puerta y dónde apareces. */
  home?: HomeDef;
}

interface Building {
  r: Rect;
  doors: Vec[];
  style: WallStyleId;
  furniture: number;
  chests?: number;
  /** Valla de jardín alrededor (a 2 casillas), abierta por el lado de la puerta. */
  fence?: boolean;
  /** Plantas (1 si no se dice). */
  floors?: number;
  chimney?: boolean;
  /** Sitios donde rebuscar propios del edificio (en cada planta): armarios, estanterías... */
  extra?: [LootKind, number][];
  /** Sitio con nombre (para las misiones): varios edificios pueden compartirlo. */
  place?: PlaceId;
  /** Edificio con plano (houses.ts): una lista de filas por planta. */
  plan?: string[][];
  /** Valla alrededor de este rectángulo en vez del del edificio (casa con garaje). */
  fenceRect?: Rect;
  /** false: paredes lisas, sin ventanas. */
  windows?: boolean;
  /** La última planta del plano es una azotea. */
  terrace?: boolean;
  /** Bajo tierra: sin tejado. */
  underground?: boolean;
}

/** Edificio con plano: el rectángulo sale del tamaño del plano y las puertas, de las D. */
function planAt(x0: number, y0: number, floors: string[][], style: WallStyleId, chests = 0, place?: PlaceId): Building {
  const doors: Vec[] = [];
  floors[0].forEach((r, y) => [...r].forEach((ch, x) => ch === 'D' && doors.push({ x: x0 + x, y: y0 + y })));
  return {
    place,
    r: { x0, y0, x1: x0 + floors[0][0].length - 1, y1: y0 + floors[0].length - 1 },
    doors,
    style,
    furniture: 0,
    chests,
    floors: floors.length,
    plan: floors,
  };
}

/**
 * Casa con plano: el rectángulo sale del tamaño del plano y la puerta, de la D.
 * (x0, y0) es la esquina de arriba a la izquierda.
 */
function houseAt(x0: number, y0: number, model: string, flipY: boolean, mirror: boolean, style: WallStyleId, chests = 0): Building {
  return { ...planAt(x0, y0, [houseRows(model, flipY, mirror)], style, chests, 'casas'), fence: true };
}

/** Sitios con nombre del pueblo, para las misiones. */
export type PlaceId =
  | 'gasolinera' | 'cafeteria' | 'comisaria' | 'super' | 'iglesia' | 'pisos' | 'casaNE' | 'casas' | 'taller' | 'granero'
  // Granja
  | 'casona' | 'establo' | 'cobertizo' | 'gallinero' | 'invernadero' | 'capataz' | 'campos' | 'frutales'
  // Polígono
  | 'naveNorte' | 'naveEste' | 'naveSur' | 'oficinas' | 'camiones' | 'contenedores' | 'desguace'
  // Comisaría central
  | 'comisariaCentral' | 'calabozos' | 'armeria' | 'despachos' | 'patio' | 'garajePolicia' | 'tiendas' | 'bloques'
  // Hospital
  | 'hospitalCentral' | 'urgencias' | 'farmacia' | 'vestibulo' | 'habitaciones' | 'quirofanos' | 'sotano' | 'aparcamiento'
  // Centro comercial
  | 'centroComercial' | 'hiper' | 'patioComidas' | 'almacenCC' | 'electronica' | 'tiendasRopa' | 'cine' | 'deportes' | 'parkingCC' | 'muelle'
  // Base militar
  | 'cuarteles' | 'comandancia' | 'hangar' | 'arsenal' | 'bunker' | 'patioArmas';
export const PLACE_LABEL: Record<PlaceId, string> = {
  gasolinera: 'la gasolinera',
  cafeteria: 'la cafetería de la gasolinera',
  comisaria: 'la comisaría',
  super: 'el supermercado',
  iglesia: 'la iglesia',
  pisos: 'el bloque de pisos',
  casaNE: 'la casa azul del noreste',
  casas: 'las casas del suroeste',
  taller: 'el taller mecánico',
  granero: 'el granero',
  casona: 'la casona',
  establo: 'el establo',
  cobertizo: 'el cobertizo de herramientas',
  gallinero: 'el gallinero',
  invernadero: 'el invernadero',
  capataz: 'la casa del capataz',
  campos: 'los campos',
  frutales: 'los frutales',
  naveNorte: 'la nave del noroeste',
  naveEste: 'la nave del noreste',
  naveSur: 'el taller de camiones',
  oficinas: 'las oficinas',
  camiones: 'el aparcamiento de camiones',
  contenedores: 'los contenedores',
  desguace: 'el desguace',
  comisariaCentral: 'la comisaría central',
  calabozos: 'los calabozos',
  armeria: 'la armería',
  despachos: 'los despachos',
  patio: 'el patio de la comisaría',
  garajePolicia: 'el garaje de la policía',
  tiendas: 'las tiendas',
  bloques: 'los bloques de pisos',
  hospitalCentral: 'el hospital',
  urgencias: 'urgencias',
  farmacia: 'la farmacia del hospital',
  vestibulo: 'el vestíbulo del hospital',
  habitaciones: 'las habitaciones (primera planta)',
  quirofanos: 'los quirófanos (segunda planta)',
  sotano: 'el sótano',
  aparcamiento: 'el aparcamiento de ambulancias',
  centroComercial: 'el centro comercial',
  hiper: 'el hipermercado',
  patioComidas: 'el patio de comidas',
  almacenCC: 'el almacén del centro comercial',
  electronica: 'la tienda de electrónica',
  tiendasRopa: 'las tiendas de ropa',
  cine: 'el cine',
  deportes: 'la tienda de deportes',
  parkingCC: 'el aparcamiento',
  muelle: 'el muelle de carga',
  cuarteles: 'los cuarteles',
  comandancia: 'la comandancia',
  hangar: 'el hangar',
  arsenal: 'el arsenal',
  bunker: 'el búnker',
  patioArmas: 'el patio de armas',
};

export interface PlaceDef {
  id: PlaceId;
  r: Rect;
  floors: number;
  /** Sitio bajo tierra (aparte del pueblo): la marca de la misión va a la escalera que baja. */
  markAt?: Vec;
}

/**
 * Pueblo de 80x80 casillas. Una cruz de carreteras lo divide en cuatro barrios:
 * gasolinera y bosque al noroeste, supermercado e iglesia al noreste, casas al
 * suroeste y comisaría con el taller al sureste. Está escrito en código; más
 * adelante se diseñará en Tiled y se cargará desde un fichero.
 */
export function buildTownMap(): MapDef {
  const W = 80;
  const H = 80;
  const rng = new Rng(1337);
  // La calle es hierba; las plantas altas, vacío salvo donde hay edificio.
  // A la derecha del pueblo, aparte y rodeado de vacío, el sótano de la comisaría.
  // (Lejos, para que desde allí no se vea el borde del pueblo.)
  const MW = W + 50;
  const kit = new MapKit(MW, H, Tile.Grass, rng);
  for (let y = 0; y < H; y++) for (let x = W; x < MW; x++) kit.set(x, y, Tile.Void);
  const { tiles, wallStyle, objects, taken, blocked, stairs, doors, inside, at, get, set, fill, keepFree, place } = kit;

  // ---- Carreteras: cruz principal y calles de barrio.
  const roads: Rect[] = [
    { x0: 0, y0: 38, x1: W - 1, y1: 40 },
    { x0: 38, y0: 0, x1: 40, y1: H - 1 },
    { x0: 0, y0: 62, x1: 37, y1: 63 }, // calle de las casas
    { x0: 63, y0: 41, x1: 64, y1: H - 1 }, // calle del taller (al este de la comisaría)
    { x0: 41, y0: 20, x1: W - 1, y1: 21 }, // calle del súper
    { x0: 14, y0: 31, x1: 16, y1: 37 }, // entrada a la gasolinera
  ];
  for (const r of roads) fill(r, Tile.Road);
  kit.sidewalks();

  // ---- Explanadas de asfalto.
  fill({ x0: 8, y0: 24, x1: 23, y1: 30 }, Tile.Asphalt); // gasolinera
  fill({ x0: 47, y0: 14, x1: 63, y1: 19 }, Tile.Asphalt); // aparcamiento del súper
  fill({ x0: 42, y0: 42, x1: 61, y1: 47 }, Tile.Asphalt); // aparcamiento de la comisaría (de acera a acera)
  fill({ x0: 64, y0: 64, x1: 75, y1: 66 }, Tile.Asphalt); // patio del taller

  const buildings: Building[] = [
    // Tienda de la gasolinera (base A) y, al lado, la cafetería de carretera.
    planAt(10, 18, PLANS.gasolinera, WallStyle.Shop, 1, 'gasolinera'),
    planAt(18, 15, PLANS.cafeteria, WallStyle.Diner, 1, 'cafeteria'),
    // Comisaría (base B).
    // Comisaría de acera a acera, con su aparcamiento delante.
    planAt(42, 48, PLANS.comisaria, WallStyle.Police, 0, 'comisaria'),
    // Su sótano con los calabozos: aparte del pueblo, a oscuras; se baja por la escalera.
    { ...planAt(106, 34, PLANS.calabozo, WallStyle.Police, 0, 'calabozos'), windows: false, underground: true },
    planAt(48, 4, PLANS.super, WallStyle.Market, 0, 'super'),
    planAt(66, 25, PLANS.iglesia, WallStyle.Stone, 0, 'iglesia'),
    // Bloques de pisos (base C): el grande de tres plantas y, al este, dos más juntos.
    // Encima de cada bloque, una azotea a la que se sube por la escalera del último piso.
    { ...planAt(44, 25, PLANS.pisos, WallStyle.Flats, 1, 'pisos'), terrace: true },
    { ...planAt(57, 23, PLANS.bloqueB, WallStyle.Brick), terrace: true },
    { ...planAt(57, 29, PLANS.bloqueC, WallStyle.Cream), terrace: true },
    // Casa del barrio noreste: dos plantas y garaje (la valla rodea las dos cosas).
    // El garaje, a la derecha: delante de la casa en la vista, que su tejado no lo tape.
    { ...planAt(66, 3, mirrorPlan(PLANS.casa2), WallStyle.Blue, 1, 'casaNE'), chimney: true },
    { ...planAt(73, 3, mirrorPlan(PLANS.garaje), WallStyle.Blue), fence: true, fenceRect: { x0: 66, y0: 3, x1: 77, y1: 11 } },
    // Casas del suroeste, a los dos lados de su calle: cada una con su plano.
    houseAt(1, 51, 'a', false, false, WallStyle.Cream),
    houseAt(14, 51, 'b', false, true, WallStyle.Brick, 1),
    houseAt(27, 51, 'b', false, false, WallStyle.Blue),
    houseAt(1, 67, 'b', true, false, WallStyle.Blue),
    houseAt(14, 67, 'a', true, true, WallStyle.Cream, 1),
    houseAt(27, 67, 'c', true, true, WallStyle.Brick),
    planAt(66, 68, PLANS.taller, WallStyle.Metal, 0, 'taller'),
    // Granero junto al bosque.
    planAt(26, 6, PLANS.granero, WallStyle.Brick, 0, 'granero'),
  ];

  // Casas derrumbadas: suelo, trozos de pared y escombros por dentro.
  const ruins: Rect[] = [
    { x0: 4, y0: 43, x1: 9, y1: 47 },
    { x0: 28, y0: 22, x1: 33, y1: 27 },
    { x0: 68, y0: 14, x1: 74, y1: 18 },
  ];

  const planStairs: StairDef[] = [];
  const portalAt = (ch: string): Vec => {
    for (const b of buildings) if (b.plan) for (const c of planCells(b.plan, b.r.x0, b.r.y0)) if (c.ch === ch) return { x: c.x, y: c.y };
    throw new Error('sin escalera ' + ch);
  };
  const portals = [{ a: portalAt('b'), b: portalAt('s') }];
  for (const b of buildings) {
    if (!b.plan) kit.building({ ...b, doors: [] });
    // Edificio con plano: tabiques donde marca, suelo y escaleras.
    else for (const c of planCells(b.plan, b.r.x0, b.r.y0)) {
      if (c.ch === '#') kit.wall(c.x, c.y, b.style, c.l);
      else {
        set(c.x, c.y, Tile.Floor, c.l);
        if (inside(c.x, c.y)) wallStyle[at(c.x, c.y, c.l)] = 0;
      }
      if (c.ch === '^') planStairs.push({ l: c.l, x: c.x, y: c.y });
    }
    for (const d of b.doors) kit.door(d);
  }

  // Paredes de las casas derrumbadas: quedan trozos sueltos, con huecos para entrar.
  for (const r of ruins) {
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        const edge = x === r.x0 || x === r.x1 || y === r.y0 || y === r.y1;
        if (edge && rng.next() < 0.45) kit.wall(x, y, WallStyle.Ruin);
        else set(x, y, Tile.Floor);
      }
    }
  }

  // ---- Escaleras de los edificios con plano.
  for (const s of planStairs) kit.stair(s.l, s.x, s.y);

  const bases: BaseDef[] = [
    {
      id: 'gasolinera',
      name: 'Gasolinera',
      pros: ['Cerca de coches y del bosque (madera)', 'Mucho espacio para construir'],
      cons: ['Muy abierta: hay que levantar muchos muros', 'Pocos muros de serie'],
      zone: { x0: 6, y0: 15, x1: 26, y1: 34 },
      spawn: { x: 15.5, y: 27.5 },
    },
    {
      id: 'comisaria',
      name: 'Comisaría',
      pros: ['Muros de ladrillo de serie', 'Solo tres entradas que tapar'],
      cons: ['Poco espacio dentro del edificio', 'Lejos del bosque (madera)'],
      zone: { x0: 41, y0: 41, x1: 62, y1: 61 },
      spawn: { x: 51.5, y: 51.5 },
    },
    {
      id: 'bloque',
      name: 'Bloque de pisos',
      pros: ['Tres plantas: si cae una, te retiras a la de arriba', 'Escaleras estrechas, fáciles de tapar', 'Muchos muebles y cofres dentro'],
      cons: ['Junto al cruce: llegan zombies por todos lados', 'Tres entradas en la planta baja', 'Poco sitio fuera para construir'],
      zone: { x0: 42, y0: 23, x1: 58, y1: 36 },
      spawn: { x: 51.5, y: 31.5 },
    },
  ];
  for (const b of bases) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) keepFree(Math.floor(b.spawn.x) + dx, Math.floor(b.spawn.y) + dy);
  }

  // ---- Muebles de los edificios con plano (cada cosa en su sitio).
  for (const b of buildings) {
    if (!b.plan) continue;
    for (const o of planFurniture(planCells(b.plan, b.r.x0, b.r.y0), b.chests ?? 0)) {
      const i = at(o.x, o.y, o.l);
      if (taken.has(i)) continue;
      taken.add(i);
      objects.push(o);
    }
  }
  const onGrass = (x: number, y: number, kind: LootKind) => inside(x, y) && get(x, y) === Tile.Grass && place(x, y, kind);
  const inBase = (x: number, y: number) =>
    bases.some((b) => x >= b.zone.x0 - 1 && x <= b.zone.x1 + 1 && y >= b.zone.y0 - 1 && y <= b.zone.y1 + 1);

  // ---- Vallas de jardín: rodean la casa a 2 casillas, abiertas por el lado de la puerta.
  const fences = new Set<number>();
  for (const b of buildings) {
    if (!b.fence) continue;
    const fr = b.fenceRect ?? b.r;
    const f = { x0: fr.x0 - 2, y0: fr.y0 - 2, x1: fr.x1 + 2, y1: fr.y1 + 2 };
    const door = b.doors[0];
    const openN = door.y === b.r.y0;
    const openS = door.y === b.r.y1;
    for (let x = f.x0; x <= f.x1; x++) {
      if (!openN) onFence(x, f.y0, false);
      if (!openS) onFence(x, f.y1, false);
    }
    for (let y = f.y0; y <= f.y1; y++) {
      if (openN && y === f.y0) continue;
      if (openS && y === f.y1) continue;
      onFence(f.x0, y, true);
      onFence(f.x1, y, true);
    }
  }
  /**
   * Un tramo de valla. Si la casa de al lado ya tiene uno pegado y paralelo, se comparte
   * (dos vallas juntas se unían formando cuadraditos).
   */
  function onFence(x: number, y: number, vertical: boolean) {
    if (!inside(x, y)) return;
    const near = vertical ? [[x - 1, y], [x + 1, y]] : [[x, y - 1], [x, y + 1]];
    if (near.some(([nx, ny]) => fences.has(ny * W + nx))) return;
    const t = get(x, y);
    if ((t === Tile.Grass || t === Tile.Sidewalk) && place(x, y, 'fence')) fences.add(y * W + x);
  }

  // ---- Vehículos: aparcados en sus plazas, choques, un atasco y una barricada; pocos sueltos.
  const vehicleAxes: { x: number; y: number; u: boolean }[] = [];
  const vehicle = (x: number, y: number, kind: LootKind, u?: boolean): boolean => {
    if (!place(x, y, kind)) return false;
    if (u !== undefined) vehicleAxes.push({ x, y, u });
    return true;
  };
  // Plazas pintadas: súper (dejando libre el paso a la puerta), comisaría y las motos de la gasolinera.
  const parking: Rect[] = [
    { x0: 48, y0: 14, x1: 52, y1: 15 },
    { x0: 56, y0: 14, x1: 62, y1: 15 },
    { x0: 48, y0: 18, x1: 62, y1: 19 },
    { x0: 42, y0: 42, x1: 61, y1: 43 },
    { x0: 42, y0: 46, x1: 49, y1: 47 },
    { x0: 54, y0: 46, x1: 61, y1: 47 },
    { x0: 8, y0: 24, x1: 11, y1: 24 },
  ];
  for (const x of [49, 51, 57, 60, 62]) vehicle(x, 15, 'car', false);
  for (const x of [48, 50, 53, 54, 58, 61]) vehicle(x, 18, 'car', false);
  for (const x of [43, 46, 49, 53, 56, 60]) vehicle(x, 43, 'patrol', false);
  vehicle(44, 46, 'patrol', false);
  vehicle(47, 46, 'van', false);
  vehicle(55, 46, 'patrol', false);
  vehicle(59, 46, 'car', false);
  // Motos juntas: en su sitio de la gasolinera, en la acera del súper y delante de los pisos.
  for (const x of [8, 9, 10, 11]) vehicle(x, 24, 'moto', false);
  for (const x of [41, 42, 43, 45]) vehicle(x, 19, 'moto', false);
  for (const x of [51, 52, 53, 54]) vehicle(x, 37, 'moto', false);
  // Coches en la gasolinera y en el patio del taller.
  for (const [x, y] of [[20, 29], [22, 25], [65, 65], [67, 65], [73, 65]]) vehicle(x, y, 'car');
  // Choques: uno empotrado de lado en otro, a veces quemados, con chatarra alrededor.
  const crashes: [number, number, LootKind, boolean][] = [
    // Junto al cruce del oeste.
    [35, 39, 'car', true], [36, 38, 'car', false], [33, 40, 'burntCar', true],
    // En la carretera del norte.
    [39, 28, 'car', false], [38, 29, 'burntCar', true],
    // En la calle del súper.
    [68, 20, 'car', true], [69, 21, 'burntCar', false],
    // Calle de las casas y carretera del sur.
    [25, 62, 'burntCar', true], [39, 66, 'burntCar', false], [40, 67, 'car', true],
  ];
  for (const [x, y, kind, u] of crashes) vehicle(x, y, kind, u);
  for (const [x, y] of [[34, 38], [37, 40], [40, 30], [70, 21], [38, 67]]) place(x, y, 'scrap');
  // Atasco a la salida del este (dejando libre la entrada) y en la calle del taller.
  for (const x of [66, 67, 69, 70, 71, 73]) vehicle(x, 39, 'car', true);
  for (const x of [65, 68, 70, 72]) vehicle(x, 40, 'car', true);
  for (const y of [67, 68, 70, 71, 73, 74]) vehicle(63, y, 'car', false);
  for (const y of [69, 72, 76]) vehicle(64, y, 'car', false);
  // Barricada de la policía en la carretera del norte: dos coches cruzados y uno quemado (se pasa por la acera).
  vehicle(38, 9, 'patrol', true);
  vehicle(40, 9, 'car', true);
  vehicle(39, 10, 'burntCar', true);
  vehicle(61, 39, 'patrol', false);
  // Unos pocos sueltos por las carreteras (sin tapar los cruces).
  const roadCells: Vec[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (get(x, y) !== Tile.Road || inBase(x, y)) continue;
      const crossing = (x >= 36 && x <= 42 && y >= 36 && y <= 42) || (x >= 58 && x <= 63 && y >= 36 && y <= 42);
      if (!crossing) roadCells.push({ x, y });
    }
  }
  for (let n = 0, k = 0; n < 8 && k < 200; k++) {
    const c = rng.pick(roadCells);
    if (vehicle(c.x, c.y, 'car')) n++;
  }
  for (let n = 0, k = 0; n < 3 && k < 200; k++) {
    const c = rng.pick(roadCells);
    if (vehicle(c.x, c.y, 'moto')) n++;
  }
  // Cartel alto de la cafetería, junto a la explanada (se ve desde lejos).
  place(25, 25, 'dinerSign');
  // Delante del garaje de la casa del noreste: asfalto.
  fill({ x0: 74, y0: 12, x1: 76, y1: 13 }, Tile.Asphalt);
  // Autobuses: parada en la carretera principal y uno averiado al oeste.
  for (const [x, y] of [
    [44, 39], [47, 39], [24, 39], [39, 70],
  ]) {
    place(x, y, 'bus');
  }

  // Surtidores de la gasolinera (gasolina).
  for (const [x, y] of [
    [13, 26], [17, 26], [13, 28], [17, 28],
  ]) {
    place(x, y, 'pump');
  }

  // ---- Cajas, munición y chatarra repartidas.
  const openCell = (kinds: number[]) => {
    for (let tries = 0; tries < 200; tries++) {
      const x = rng.int(1, W - 2);
      const y = rng.int(1, H - 2);
      if (!kinds.includes(get(x, y)) || inBase(x, y)) continue;
      return { x, y };
    }
    return null;
  };
  const scatter = (kind: LootKind, count: number, kinds: number[]) => {
    for (let n = 0, guard = 0; n < count && guard < 500; guard++) {
      const c = openCell(kinds);
      if (c && place(c.x, c.y, kind)) n++;
    }
  };
  scatter('crate', 34, [Tile.Grass, Tile.Sidewalk]);
  scatter('ammoBox', 9, [Tile.Grass, Tile.Sidewalk]);
  scatter('scrap', 14, [Tile.Grass, Tile.Asphalt]);
  for (const [x, y] of [
    [12, 28],
  ]) {
    place(x, y, 'scrap');
  }

  // ---- Muebles y cofres dentro de los edificios (en cada planta).
  for (const b of buildings) {
    if (b.plan) continue;
    for (let l = 0; l < (b.floors ?? 1); l++) {
      const fillInside = (kind: LootKind, count: number) => {
        let placed = 0;
        let tries = 0;
        while (placed < count && tries++ < 80) {
          const x = rng.int(b.r.x0 + 1, b.r.x1 - 1);
          const y = rng.int(b.r.y0 + 1, b.r.y1 - 1);
          if (place(x, y, kind, l)) placed++;
        }
      };
      fillInside('chest', b.chests ?? 0);
      for (const [kind, n] of b.extra ?? []) fillInside(kind, n);
      fillInside('furniture', b.furniture);
    }
  }

  // ---- Árboles frutales en los jardines de las casas con valla.
  for (const b of buildings) {
    if (!b.fence) continue;
    let placed = 0;
    for (let tries = 0; tries < 60 && placed < 2; tries++) {
      const x = rng.int(b.r.x0 - 1, b.r.x1 + 1);
      const y = rng.int(b.r.y0 - 1, b.r.y1 + 1);
      if (x >= b.r.x0 && x <= b.r.x1 && y >= b.r.y0 && y <= b.r.y1) continue;
      if (onGrass(x, y, 'fruitTree')) placed++;
    }
  }
  // ---- Escombros en las casas derrumbadas (y algún mueble que quedó en pie).
  ruins.forEach((r, k) => {
    let placed = 0;
    for (let tries = 0; tries < 80 && placed < 5; tries++) {
      if (place(rng.int(r.x0 + 1, r.x1 - 1), rng.int(r.y0 + 1, r.y1 - 1), 'rubble')) placed++;
    }
    for (let tries = 0; tries < 30; tries++) {
      if (place(rng.int(r.x0 + 1, r.x1 - 1), rng.int(r.y0 + 1, r.y1 - 1), k === 1 ? 'wardrobe' : 'sofa')) break;
    }
  });

  // ---- Naturaleza: bosque al noroeste y al sureste, árboles sueltos y arbustos.
  const forest = (r: Rect, density: number) => {
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        if (rng.next() < density) onGrass(x, y, rng.next() < 0.8 ? 'tree' : 'bush');
      }
    }
  };
  forest({ x0: 1, y0: 1, x1: 22, y1: 12 }, 0.32);
  forest({ x0: 1, y0: 13, x1: 6, y1: 30 }, 0.25);
  forest({ x0: 66, y0: 44, x1: 78, y1: 60 }, 0.3);
  forest({ x0: 44, y0: 66, x1: 58, y1: 78 }, 0.22);
  scatter('tree', 30, [Tile.Grass]);
  scatter('bush', 30, [Tile.Grass]);

  // ---- Zombies: entran por los extremos de las carreteras y por las esquinas.
  const zombieSpawns: Vec[] = [
    { x: 0.5, y: 39.5 },
    { x: W - 0.5, y: 39.5 },
    { x: 39.5, y: 0.5 },
    { x: 39.5, y: H - 0.5 },
    { x: 0.5, y: 62.5 },
    { x: 63.5, y: H - 0.5 },
    { x: W - 0.5, y: 20.5 },
    { x: 1.5, y: 1.5 },
    { x: W - 1.5, y: 1.5 },
    { x: 1.5, y: H - 1.5 },
    { x: W - 1.5, y: H - 1.5 },
    { x: 30.5, y: 0.5 },
    { x: 0.5, y: 45.5 },
  ];

  const wanderSpots: Vec[] = [
    { x: 54.5, y: 23.5 },
    { x: 72.5, y: 36.5 },
    { x: 60.5, y: 33.5 },
    { x: 12.5, y: 45.5 },
    { x: 24.5, y: 60.5 },
    { x: 10.5, y: 65.5 },
    { x: 30.5, y: 76.5 },
    { x: 50.5, y: 72.5 },
    { x: 70.5, y: 62.5 },
    { x: 76.5, y: 12.5 },
    { x: 62.5, y: 2.5 },
    { x: 33.5, y: 14.5 },
    { x: 30.5, y: 30.5 },
    { x: 45.5, y: 2.5 },
    { x: 2.5, y: 77.5 },
    { x: 76.5, y: 77.5 },
  ];

  // ---- Farolas: cada 9 casillas en la acera, a un lado y a otro de cada calle.
  const lamps: Vec[] = [];
  for (const [n, r] of roads.entries()) {
    const horizontal = r.x1 - r.x0 > r.y1 - r.y0;
    const len = horizontal ? r.x1 - r.x0 : r.y1 - r.y0;
    for (let k = 3 + (n % 3) * 2, side = 0; k < len; k += 9, side ^= 1) {
      const x = horizontal ? r.x0 + k : side ? r.x1 + 1 : r.x0 - 1;
      const y = horizontal ? (side ? r.y1 + 1 : r.y0 - 1) : r.y0 + k;
      if (!inside(x, y) || get(x, y) !== Tile.Sidewalk) continue;
      const i = at(x, y);
      // Dentro de las bases no: ahí se construye.
      if (taken.has(i) || blocked.has(i) || inBase(x, y)) continue;
      taken.add(i);
      lamps.push({ x, y });
    }
  }

  return {
    width: MW,
    height: H,
    levels: LEVELS,
    tiles,
    wallStyle,
    stairs,
    doors,
    places: buildings.filter((b) => b.place).map((b) => ({ id: b.place!, r: b.r, floors: b.floors ?? 1, markAt: b.underground ? portals[0].a : undefined })),
    buildings: buildings.map((b) => ({ r: b.r, style: b.style, doors: b.doors, floors: b.floors ?? 1, chimney: b.chimney, windows: b.windows, terrace: b.terrace, underground: b.underground })),
    // El sótano de la comisaría, a oscuras.
    dark: buildings.filter((b) => b.underground).map((b) => b.r),
    portals,
    surfaceWidth: W,
    // Zombies encerrados en las celdas (las z de los planos).
    caged: buildings.flatMap((b) => (b.plan ? planCells(b.plan, b.r.x0, b.r.y0).filter((c) => c.ch === 'z').map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 })) : [])),
    objects,
    bases,
    zombieSpawns,
    wanderSpots,
    lamps,
    raid: {
      entries: [
        { id: 'oeste', label: 'Carretera del oeste', x: 2.5, y: 39.5 },
        { id: 'este', label: 'Carretera del este', x: W - 2.5, y: 39.5 },
        { id: 'norte', label: 'Carretera del norte', x: 39.5, y: 2.5 },
        { id: 'sur', label: 'Carretera del sur', x: 39.5, y: H - 2.5 },
      ],
      edges: [
        { id: 'oeste', label: 'Carretera del oeste', x: 1, y: 39.5 },
        { id: 'este', label: 'Carretera del este', x: W - 1, y: 39.5 },
        { id: 'norte', label: 'Carretera del norte', x: 39.5, y: 1 },
        { id: 'sur', label: 'Carretera del sur', x: 39.5, y: H - 1 },
        { id: 'casas', label: 'Calle de las casas', x: 1, y: 62.5 },
        { id: 'taller', label: 'Calle del taller', x: 63.5, y: H - 1 },
        { id: 'super', label: 'Calle del súper', x: W - 1, y: 20.5 },
      ],
      carNear: { x: 40, y: 40 },
    },
    vehicleAxes,
    parking,
  };
}
