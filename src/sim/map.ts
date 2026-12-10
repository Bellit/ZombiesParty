import type { HomeDef } from './home-map';
import { HOUSE_FURNITURE, houseRows } from './houses';
import { Rng } from './rng';
import { Tile, type LootKind, type TileId, type Vec } from './types';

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
} as const;
export type WallStyleId = (typeof WallStyle)[keyof typeof WallStyle];

/** Plantas del mapa: la calle (0) y dos más para el bloque de pisos. */
export const LEVELS = 3;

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
  /** Sitios donde rebuscar propios del edificio (en cada planta): armarios, estanterías... */
  extra?: [LootKind, number][];
  /** Sitio con nombre (para las misiones): varios edificios pueden compartirlo. */
  place?: PlaceId;
  /** Casa con habitaciones: plano (houses.ts), puerta arriba (flipY) y al revés (mirror). */
  house?: { model: string; flipY?: boolean; mirror?: boolean };
}

/**
 * Casa con plano: el rectángulo sale del tamaño del plano y la puerta, de la D.
 * (x0, y0) es la esquina de arriba a la izquierda.
 */
function houseAt(x0: number, y0: number, model: string, flipY: boolean, mirror: boolean, style: WallStyleId, chests = 0): Building {
  const rows = houseRows(model, flipY, mirror);
  const doors: Vec[] = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => ch === 'D' && doors.push({ x: x0 + x, y: y0 + y })));
  return {
    place: 'casas',
    r: { x0, y0, x1: x0 + rows[0].length - 1, y1: y0 + rows.length - 1 },
    doors,
    style,
    furniture: 0,
    chests,
    fence: true,
    house: { model, flipY, mirror },
  };
}

/** Sitios con nombre del pueblo, para las misiones. */
export type PlaceId =
  | 'gasolinera' | 'comisaria' | 'super' | 'iglesia' | 'pisos' | 'casaNE' | 'casas' | 'taller' | 'granero'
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
}

/** Lo que hay en una casa: un armario, un sofá y una tele. */
const HOME: [LootKind, number][] = [
  ['wardrobe', 1],
  ['sofa', 1],
  ['tv', 1],
];

/**
 * Pueblo de 80x80 casillas. Una cruz de carreteras lo divide en cuatro barrios:
 * gasolinera y bosque al noroeste, supermercado e iglesia al noreste, casas al
 * suroeste y comisaría con el taller al sureste. Está escrito en código; más
 * adelante se diseñará en Tiled y se cargará desde un fichero.
 */
export function buildTownMap(): MapDef {
  const W = 80;
  const H = 80;
  const N = W * H;
  // La calle es hierba; las plantas altas, vacío salvo donde hay edificio.
  const tiles = new Uint8Array(N * LEVELS).fill(Tile.Void);
  tiles.fill(Tile.Grass, 0, N);
  const wallStyle = new Uint8Array(N * LEVELS);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const at = (x: number, y: number, l = 0) => l * N + y * W + x;
  const get = (x: number, y: number, l = 0) => tiles[at(x, y, l)] as TileId;
  const set = (x: number, y: number, t: TileId, l = 0) => {
    if (inside(x, y)) tiles[at(x, y, l)] = t;
  };
  const fill = (r: Rect, t: TileId) => {
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) set(x, y, t);
  };
  const rng = new Rng(1337);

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
  // Aceras junto a la carretera.
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (get(x, y) !== Tile.Grass) continue;
      const nearRoad = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => inside(x + dx, y + dy) && get(x + dx, y + dy) === Tile.Road);
      if (nearRoad) set(x, y, Tile.Sidewalk);
    }
  }

  // ---- Explanadas de asfalto.
  fill({ x0: 8, y0: 24, x1: 23, y1: 30 }, Tile.Asphalt); // gasolinera
  fill({ x0: 47, y0: 14, x1: 63, y1: 19 }, Tile.Asphalt); // aparcamiento del súper
  fill({ x0: 64, y0: 64, x1: 75, y1: 66 }, Tile.Asphalt); // patio del taller

  const buildings: Building[] = [
    // Tienda de la gasolinera (base A).
    { place: 'gasolinera', r: { x0: 10, y0: 18, x1: 16, y1: 23 }, doors: [{ x: 12, y: 23 }, { x: 13, y: 23 }], style: WallStyle.Shop, furniture: 0, chests: 1, extra: [['shelf', 2], ['machine', 1]] },
    // Comisaría (base B).
    {
      place: 'comisaria',
      r: { x0: 51, y0: 49, x1: 61, y1: 57 },
      doors: [
        { x: 55, y: 49 },
        { x: 56, y: 49 },
        { x: 51, y: 53 },
      ],
      style: WallStyle.Police,
      furniture: 3,
      chests: 1,
      extra: [['metalCrate', 2]],
    },
    // Supermercado.
    { place: 'super', r: { x0: 48, y0: 4, x1: 60, y1: 12 }, doors: [{ x: 53, y: 12 }, { x: 54, y: 12 }, { x: 55, y: 12 }], style: WallStyle.Market, furniture: 2, chests: 1, extra: [['shelf', 6], ['machine', 2]] },
    // Iglesia.
    { place: 'iglesia', r: { x0: 66, y0: 25, x1: 74, y1: 33 }, doors: [{ x: 70, y: 25 }], style: WallStyle.Stone, furniture: 6, chests: 1 },
    // Bloque de pisos (base C): tres plantas junto al cruce principal.
    {
      place: 'pisos',
      r: { x0: 44, y0: 25, x1: 55, y1: 34 },
      doors: [{ x: 49, y: 34 }, { x: 50, y: 34 }, { x: 44, y: 31 }],
      style: WallStyle.Flats,
      furniture: 2,
      extra: HOME,
      chests: 1,
      floors: 3,
    },
    // Casa del barrio noreste (pequeña).
    { ...houseAt(66, 5, 'c', false, false, WallStyle.Blue, 1), place: 'casaNE' },
    // Casas del suroeste, a los dos lados de su calle: cada una con su plano.
    houseAt(1, 51, 'a', false, false, WallStyle.Cream),
    houseAt(14, 51, 'b', false, true, WallStyle.Brick, 1),
    houseAt(27, 51, 'b', false, false, WallStyle.Blue),
    houseAt(1, 67, 'b', true, false, WallStyle.Blue),
    houseAt(14, 67, 'a', true, true, WallStyle.Cream, 1),
    houseAt(27, 67, 'c', true, true, WallStyle.Brick),
    // Taller mecánico.
    { place: 'taller', r: { x0: 66, y0: 68, x1: 75, y1: 75 }, doors: [{ x: 69, y: 68 }, { x: 70, y: 68 }, { x: 71, y: 68 }], style: WallStyle.Metal, furniture: 0, chests: 1, extra: [['metalCrate', 3], ['machine', 2]] },
    // Granero junto al bosque.
    { place: 'granero', r: { x0: 26, y0: 6, x1: 32, y1: 11 }, doors: [{ x: 29, y: 11 }], style: WallStyle.Brick, furniture: 2, chests: 1, extra: [['metalCrate', 1], ['shelf', 1]] },
  ];

  // Casas derrumbadas: suelo, trozos de pared y escombros por dentro.
  const ruins: Rect[] = [
    { x0: 4, y0: 43, x1: 9, y1: 47 },
    { x0: 28, y0: 22, x1: 33, y1: 27 },
    { x0: 68, y0: 14, x1: 74, y1: 18 },
  ];

  const blocked = new Set<number>(); // casillas que deben quedar libres (puertas, escaleras y su entorno)
  const keepFree = (x: number, y: number, l = 0) => blocked.add(at(x, y, l));
  const doors: Vec[] = [];
  for (const b of buildings) {
    if (b.house) {
      // Casa con plano: tabiques donde marca y la puerta de la calle.
      houseRows(b.house.model, !!b.house.flipY, !!b.house.mirror).forEach((r, y) =>
        [...r].forEach((ch, x) => {
          const wall = ch === '#';
          set(b.r.x0 + x, b.r.y0 + y, wall ? Tile.Wall : Tile.Floor);
          if (wall && inside(b.r.x0 + x, b.r.y0 + y)) wallStyle[at(b.r.x0 + x, b.r.y0 + y)] = b.style;
        }),
      );
    }
    // Cada planta: suelo dentro y pared alrededor (las puertas, solo en la calle).
    for (let l = 0; l < (b.house ? 0 : (b.floors ?? 1)); l++) {
      for (let y = b.r.y0; y <= b.r.y1; y++) {
        for (let x = b.r.x0; x <= b.r.x1; x++) {
          const edge = x === b.r.x0 || x === b.r.x1 || y === b.r.y0 || y === b.r.y1;
          set(x, y, edge ? Tile.Wall : Tile.Floor, l);
          if (edge && inside(x, y)) wallStyle[at(x, y, l)] = b.style;
        }
      }
    }
    for (const d of b.doors) {
      set(d.x, d.y, Tile.Floor);
      wallStyle[at(d.x, d.y)] = 0;
      doors.push(d);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) keepFree(d.x + dx, d.y + dy);
    }
  }

  // Paredes de las casas derrumbadas: quedan trozos sueltos, con huecos para entrar.
  for (const r of ruins) {
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) {
        const edge = x === r.x0 || x === r.x1 || y === r.y0 || y === r.y1;
        const wall = edge && rng.next() < 0.45;
        set(x, y, wall ? Tile.Wall : Tile.Floor);
        if (wall) wallStyle[at(x, y)] = WallStyle.Ruin;
      }
    }
  }

  // ---- Interior del bloque de pisos: escaleras y tabiques.
  const stairs: StairDef[] = [];
  /** Tres escalones subiendo hacia el norte desde (x, y) en la planta l. */
  const stair = (l: number, x: number, y: number) => {
    for (let k = 0; k < 3; k++) set(x, y - k, Tile.Stairs, l);
    set(x, y - 3, Tile.StairUp, l);
    // Arriba: rellano, primer escalón (para bajar) y el hueco de la escalera.
    set(x, y - 3, Tile.Floor, l + 1);
    set(x, y - 2, Tile.StairDown, l + 1);
    set(x, y - 1, Tile.Void, l + 1);
    set(x, y, Tile.Void, l + 1);
    stairs.push({ l, x, y });
    for (let k = -1; k <= 4; k++) {
      keepFree(x, y - 3 + k, l);
      keepFree(x, y - 3 + k, l + 1);
    }
    keepFree(x, y + 1, l);
  };
  const innerWall = (l: number, x0: number, y0: number, x1: number, y1: number, gaps: Vec[]) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (gaps.some((g) => g.x === x && g.y === y)) continue;
        set(x, y, Tile.Wall, l);
        wallStyle[at(x, y, l)] = WallStyle.Flats;
      }
    }
    for (const g of gaps) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) keepFree(g.x + j, g.y + k, l);
  };
  // Planta baja: portal abierto. Escalera al oeste, junto a la puerta lateral.
  stair(0, 46, 31);
  // Primera planta: dos pisos separados por un tabique con dos pasos; la escalera al ático, al este.
  innerWall(1, 50, 26, 50, 33, [{ x: 50, y: 27 }, { x: 50, y: 32 }]);
  stair(1, 53, 32);
  // Ático: un dormitorio al suroeste.
  innerWall(2, 45, 30, 49, 30, [{ x: 47, y: 30 }]);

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
      zone: { x0: 45, y0: 44, x1: 62, y1: 61 },
      spawn: { x: 56.5, y: 53.5 },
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

  const objects: MapDef['objects'] = [];
  const taken = new Set<number>();
  const place = (x: number, y: number, kind: LootKind, l = 0): boolean => {
    if (!inside(x, y)) return false;
    const i = at(x, y, l);
    const t = get(x, y, l);
    const free = t !== Tile.Wall && t !== Tile.Void && t !== Tile.Stairs && t !== Tile.StairUp && t !== Tile.StairDown;
    if (taken.has(i) || blocked.has(i) || !free) return false;
    taken.add(i);
    objects.push({ x, y, l, kind });
    return true;
  };
  const onGrass = (x: number, y: number, kind: LootKind) => inside(x, y) && get(x, y) === Tile.Grass && place(x, y, kind);
  const inBase = (x: number, y: number) =>
    bases.some((b) => x >= b.zone.x0 - 1 && x <= b.zone.x1 + 1 && y >= b.zone.y0 - 1 && y <= b.zone.y1 + 1);

  // ---- Vallas de jardín: rodean la casa a 2 casillas, abiertas por el lado de la puerta.
  const fences = new Set<number>();
  for (const b of buildings) {
    if (!b.fence) continue;
    const f = { x0: b.r.x0 - 2, y0: b.r.y0 - 2, x1: b.r.x1 + 2, y1: b.r.y1 + 2 };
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

  // ---- Vehículos.
  // Coches abandonados en las carreteras (sin tapar los cruces).
  const roadCells: Vec[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (get(x, y) !== Tile.Road || inBase(x, y)) continue;
      const crossing = (x >= 36 && x <= 42 && y >= 36 && y <= 42) || (x >= 58 && x <= 63 && y >= 36 && y <= 42);
      if (!crossing) roadCells.push({ x, y });
    }
  }
  for (let n = 0; n < 26; ) {
    const c = rng.pick(roadCells);
    if (place(c.x, c.y, 'car')) n++;
  }
  // Coches en los aparcamientos y en la gasolinera.
  for (const [x, y] of [
    [49, 15], [52, 15], [55, 17], [58, 15], [61, 17], [50, 18],
    [9, 25], [20, 29], [22, 25],
    [65, 65], [67, 65], [73, 65], [67, 71], [70, 73], [72, 70],
  ]) {
    place(x, y, 'car');
  }
  // Autobuses: parada en la carretera principal y uno averiado al oeste.
  for (const [x, y] of [
    [44, 39], [47, 39], [24, 39], [39, 70],
  ]) {
    place(x, y, 'bus');
  }
  for (let n = 0; n < 12; ) {
    const c = rng.pick(roadCells);
    if (place(c.x, c.y, 'moto')) n++;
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
    [67, 74], [73, 72], [66, 70], [12, 28],
  ]) {
    place(x, y, 'scrap');
  }

  // ---- Muebles de las casas con plano (cada cosa en su sitio; en la C, un cofre si la casa lo lleva).
  for (const b of buildings) {
    if (!b.house) continue;
    let chests = b.chests ?? 0;
    houseRows(b.house.model, !!b.house.flipY, !!b.house.mirror).forEach((r, y) =>
      [...r].forEach((ch, x) => {
        let kind = HOUSE_FURNITURE[ch];
        if (!kind) return;
        if (ch === 'C' && chests > 0) {
          kind = 'chest';
          chests--;
        }
        const i = at(b.r.x0 + x, b.r.y0 + y);
        if (taken.has(i)) return;
        taken.add(i);
        objects.push({ x: b.r.x0 + x, y: b.r.y0 + y, l: 0, kind });
      }),
    );
  }

  // ---- Muebles y cofres dentro de los edificios (en cada planta).
  for (const b of buildings) {
    if (b.house) continue;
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
    width: W,
    height: H,
    levels: LEVELS,
    tiles,
    wallStyle,
    stairs,
    doors,
    places: buildings.filter((b) => b.place).map((b) => ({ id: b.place!, r: b.r, floors: b.floors ?? 1 })),
    buildings: buildings.map((b) => ({ r: b.r, style: b.style, doors: b.doors, floors: b.floors ?? 1 })),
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
  };
}
