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
} as const;
export type WallStyleId = (typeof WallStyle)[keyof typeof WallStyle];

export interface MapDef {
  width: number;
  height: number;
  tiles: Uint8Array;
  /** Estilo de la pared de cada casilla (0 si no es pared). */
  wallStyle: Uint8Array;
  /** Puertas de los edificios (huecos en la pared). */
  doors: Vec[];
  /** Edificios: rectángulo (paredes incluidas), estilo y puertas. Para los tejados. */
  buildings: { r: Rect; style: WallStyleId; doors: Vec[] }[];
  objects: { x: number; y: number; kind: LootKind }[];
  bases: BaseDef[];
  zombieSpawns: Vec[];
  wanderSpots: Vec[];
  /** Farolas en las aceras (solo decoran y dan luz de noche; no estorban). */
  lamps: Vec[];
}

interface Building {
  r: Rect;
  doors: Vec[];
  style: WallStyleId;
  furniture: number;
  chests?: number;
  /** Valla de jardín alrededor (a 2 casillas), abierta por el lado de la puerta. */
  fence?: boolean;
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
  const tiles = new Uint8Array(W * H).fill(Tile.Grass);
  const wallStyle = new Uint8Array(W * H);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const get = (x: number, y: number) => tiles[y * W + x] as TileId;
  const set = (x: number, y: number, t: TileId) => {
    if (inside(x, y)) tiles[y * W + x] = t;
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
    { r: { x0: 10, y0: 18, x1: 16, y1: 23 }, doors: [{ x: 12, y: 23 }, { x: 13, y: 23 }], style: WallStyle.Shop, furniture: 3, chests: 1 },
    // Comisaría (base B).
    {
      r: { x0: 51, y0: 49, x1: 61, y1: 57 },
      doors: [
        { x: 55, y: 49 },
        { x: 56, y: 49 },
        { x: 51, y: 53 },
      ],
      style: WallStyle.Police,
      furniture: 4,
      chests: 1,
    },
    // Supermercado.
    { r: { x0: 48, y0: 4, x1: 60, y1: 12 }, doors: [{ x: 53, y: 12 }, { x: 54, y: 12 }, { x: 55, y: 12 }], style: WallStyle.Market, furniture: 9, chests: 1 },
    // Iglesia.
    { r: { x0: 66, y0: 25, x1: 74, y1: 33 }, doors: [{ x: 70, y: 25 }], style: WallStyle.Stone, furniture: 6, chests: 1 },
    // Casas del barrio noreste.
    { r: { x0: 46, y0: 26, x1: 51, y1: 31 }, doors: [{ x: 48, y: 26 }], style: WallStyle.Cream, furniture: 3, fence: true },
    { r: { x0: 66, y0: 6, x1: 71, y1: 11 }, doors: [{ x: 68, y: 11 }], style: WallStyle.Blue, furniture: 3, chests: 1, fence: true },
    // Casas del suroeste, a los dos lados de su calle.
    { r: { x0: 4, y0: 52, x1: 9, y1: 57 }, doors: [{ x: 6, y: 57 }], style: WallStyle.Cream, furniture: 3, fence: true },
    { r: { x0: 15, y0: 52, x1: 20, y1: 57 }, doors: [{ x: 17, y: 57 }], style: WallStyle.Brick, furniture: 3, chests: 1, fence: true },
    { r: { x0: 26, y0: 52, x1: 32, y1: 57 }, doors: [{ x: 29, y: 57 }], style: WallStyle.Blue, furniture: 4, fence: true },
    { r: { x0: 4, y0: 68, x1: 9, y1: 73 }, doors: [{ x: 6, y: 68 }], style: WallStyle.Blue, furniture: 3, fence: true },
    { r: { x0: 15, y0: 68, x1: 21, y1: 73 }, doors: [{ x: 18, y: 68 }], style: WallStyle.Cream, furniture: 4, chests: 1, fence: true },
    { r: { x0: 27, y0: 68, x1: 32, y1: 73 }, doors: [{ x: 29, y: 68 }], style: WallStyle.Brick, furniture: 3, fence: true },
    // Taller mecánico.
    { r: { x0: 66, y0: 68, x1: 75, y1: 75 }, doors: [{ x: 69, y: 68 }, { x: 70, y: 68 }, { x: 71, y: 68 }], style: WallStyle.Metal, furniture: 0, chests: 1 },
    // Granero junto al bosque.
    { r: { x0: 26, y0: 6, x1: 32, y1: 11 }, doors: [{ x: 29, y: 11 }], style: WallStyle.Brick, furniture: 2, chests: 1 },
  ];

  const blocked = new Set<number>(); // casillas que deben quedar libres (puertas y su entorno)
  const keepFree = (x: number, y: number) => blocked.add(y * W + x);
  const doors: Vec[] = [];
  for (const b of buildings) {
    fill(b.r, Tile.Floor);
    const wall = (x: number, y: number) => {
      set(x, y, Tile.Wall);
      if (inside(x, y)) wallStyle[y * W + x] = b.style;
    };
    for (let x = b.r.x0; x <= b.r.x1; x++) {
      wall(x, b.r.y0);
      wall(x, b.r.y1);
    }
    for (let y = b.r.y0; y <= b.r.y1; y++) {
      wall(b.r.x0, y);
      wall(b.r.x1, y);
    }
    for (const d of b.doors) {
      set(d.x, d.y, Tile.Floor);
      wallStyle[d.y * W + d.x] = 0;
      doors.push(d);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) keepFree(d.x + dx, d.y + dy);
    }
  }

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
  ];
  for (const b of bases) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) keepFree(Math.floor(b.spawn.x) + dx, Math.floor(b.spawn.y) + dy);
  }

  const objects: MapDef['objects'] = [];
  const taken = new Set<number>();
  const place = (x: number, y: number, kind: LootKind): boolean => {
    if (!inside(x, y)) return false;
    const i = y * W + x;
    if (taken.has(i) || blocked.has(i) || get(x, y) === Tile.Wall) return false;
    taken.add(i);
    objects.push({ x, y, kind });
    return true;
  };
  const onGrass = (x: number, y: number, kind: LootKind) => inside(x, y) && get(x, y) === Tile.Grass && place(x, y, kind);
  const inBase = (x: number, y: number) =>
    bases.some((b) => x >= b.zone.x0 - 1 && x <= b.zone.x1 + 1 && y >= b.zone.y0 - 1 && y <= b.zone.y1 + 1);

  // ---- Vallas de jardín: rodean la casa a 2 casillas, abiertas por el lado de la puerta.
  for (const b of buildings) {
    if (!b.fence) continue;
    const f = { x0: b.r.x0 - 2, y0: b.r.y0 - 2, x1: b.r.x1 + 2, y1: b.r.y1 + 2 };
    const door = b.doors[0];
    const openN = door.y === b.r.y0;
    const openS = door.y === b.r.y1;
    for (let x = f.x0; x <= f.x1; x++) {
      if (!openN) onFence(x, f.y0);
      if (!openS) onFence(x, f.y1);
    }
    for (let y = f.y0; y <= f.y1; y++) {
      if (openN && y === f.y0) continue;
      if (openS && y === f.y1) continue;
      onFence(f.x0, y);
      onFence(f.x1, y);
    }
  }
  function onFence(x: number, y: number) {
    if (!inside(x, y)) return;
    const t = get(x, y);
    if (t === Tile.Grass || t === Tile.Sidewalk) place(x, y, 'fence');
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

  // ---- Muebles y cofres dentro de los edificios.
  for (const b of buildings) {
    const fillInside = (kind: LootKind, count: number) => {
      let placed = 0;
      let tries = 0;
      while (placed < count && tries++ < 80) {
        const x = rng.int(b.r.x0 + 1, b.r.x1 - 1);
        const y = rng.int(b.r.y0 + 1, b.r.y1 - 1);
        if (place(x, y, kind)) placed++;
      }
    };
    fillInside('chest', b.chests ?? 0);
    fillInside('furniture', b.furniture);
  }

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
    { x: 44.5, y: 34.5 },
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
      const i = y * W + x;
      // Dentro de las bases no: ahí se construye.
      if (taken.has(i) || blocked.has(i) || inBase(x, y)) continue;
      taken.add(i);
      lamps.push({ x, y });
    }
  }

  return {
    width: W,
    height: H,
    tiles,
    wallStyle,
    doors,
    buildings: buildings.map((b) => ({ r: b.r, style: b.style, doors: b.doors })),
    objects,
    bases,
    zombieSpawns,
    wanderSpots,
    lamps,
  };
}
