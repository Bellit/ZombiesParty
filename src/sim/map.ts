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

export interface MapDef {
  width: number;
  height: number;
  tiles: Uint8Array;
  objects: { x: number; y: number; kind: LootKind }[];
  bases: BaseDef[];
  zombieSpawns: Vec[];
  wanderSpots: Vec[];
}

interface Building {
  r: Rect;
  doors: Vec[];
  furniture: number;
}

/**
 * Pueblo pequeño (48x48). El mapa está escrito en código de momento;
 * más adelante se diseñará en Tiled y se cargará desde un fichero.
 */
export function buildTownMap(): MapDef {
  const W = 48;
  const H = 48;
  const tiles = new Uint8Array(W * H).fill(Tile.Grass);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const get = (x: number, y: number) => tiles[y * W + x] as TileId;
  const set = (x: number, y: number, t: TileId) => {
    if (inside(x, y)) tiles[y * W + x] = t;
  };
  const fill = (r: Rect, t: TileId) => {
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) set(x, y, t);
  };

  // Carreteras principales en cruz y calles secundarias.
  fill({ x0: 0, y0: 22, x1: W - 1, y1: 24 }, Tile.Road);
  fill({ x0: 22, y0: 0, x1: 24, y1: H - 1 }, Tile.Road);
  fill({ x0: 11, y0: 18, x1: 13, y1: 21 }, Tile.Road); // hacia la gasolinera
  fill({ x0: 34, y0: 25, x1: 35, y1: 29 }, Tile.Road); // hacia la comisaría
  fill({ x0: 25, y0: 17, x1: 33, y1: 18 }, Tile.Road); // aparcamiento del súper

  // Aceras a ambos lados de las carreteras principales.
  for (let i = 0; i < W; i++) {
    for (const [x, y] of [
      [i, 21],
      [i, 25],
      [21, i],
      [25, i],
    ]) {
      if (get(x, y) === Tile.Grass) set(x, y, Tile.Sidewalk);
    }
  }

  // Explanada de la gasolinera.
  fill({ x0: 6, y0: 12, x1: 18, y1: 17 }, Tile.Asphalt);

  const buildings: Building[] = [
    // Tienda de la gasolinera (base A).
    { r: { x0: 8, y0: 8, x1: 13, y1: 11 }, doors: [{ x: 10, y: 11 }, { x: 11, y: 11 }], furniture: 2 },
    // Comisaría (base B).
    {
      r: { x0: 30, y0: 30, x1: 39, y1: 37 },
      doors: [
        { x: 34, y: 30 },
        { x: 35, y: 30 },
        { x: 30, y: 34 },
      ],
      furniture: 3,
    },
    // Supermercado.
    { r: { x0: 28, y0: 9, x1: 36, y1: 15 }, doors: [{ x: 31, y: 15 }, { x: 32, y: 15 }], furniture: 6 },
    // Casas.
    { r: { x0: 4, y0: 28, x1: 9, y1: 32 }, doors: [{ x: 6, y: 28 }], furniture: 3 },
    { r: { x0: 12, y0: 32, x1: 16, y1: 36 }, doors: [{ x: 14, y: 32 }], furniture: 3 },
    { r: { x0: 39, y0: 3, x1: 44, y1: 7 }, doors: [{ x: 41, y: 7 }], furniture: 3 },
    { r: { x0: 4, y0: 39, x1: 10, y1: 44 }, doors: [{ x: 7, y: 39 }], furniture: 4 },
    // Iglesia.
    { r: { x0: 39, y0: 13, x1: 45, y1: 19 }, doors: [{ x: 39, y: 16 }], furniture: 5 },
    // Taller mecánico.
    { r: { x0: 14, y0: 40, x1: 19, y1: 45 }, doors: [{ x: 16, y: 40 }, { x: 17, y: 40 }], furniture: 0 },
  ];

  const blocked = new Set<number>(); // casillas que deben quedar libres (puertas y su entorno)
  for (const b of buildings) {
    fill(b.r, Tile.Floor);
    for (let x = b.r.x0; x <= b.r.x1; x++) {
      set(x, b.r.y0, Tile.Wall);
      set(x, b.r.y1, Tile.Wall);
    }
    for (let y = b.r.y0; y <= b.r.y1; y++) {
      set(b.r.x0, y, Tile.Wall);
      set(b.r.x1, y, Tile.Wall);
    }
    for (const d of b.doors) {
      set(d.x, d.y, Tile.Floor);
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        blocked.add((d.y + dy) * W + d.x + dx);
      }
    }
  }

  const bases: BaseDef[] = [
    {
      id: 'gasolinera',
      name: 'Gasolinera',
      pros: ['Cerca de coches y chatarra (metal)', 'Mucho espacio para construir'],
      cons: ['Muy abierta: hay que levantar muchos muros', 'Pocos muros de serie'],
      zone: { x0: 4, y0: 5, x1: 20, y1: 20 },
      spawn: { x: 12.5, y: 15.5 },
    },
    {
      id: 'comisaria',
      name: 'Comisaría',
      pros: ['Muros de ladrillo de serie', 'Solo tres entradas que tapar'],
      cons: ['Poco espacio dentro del edificio', 'Lejos de la madera'],
      zone: { x0: 26, y0: 26, x1: 43, y1: 41 },
      spawn: { x: 34.5, y: 34.5 },
    },
  ];
  for (const b of bases) blocked.add(Math.floor(b.spawn.y) * W + Math.floor(b.spawn.x));

  const objects: MapDef['objects'] = [];
  const taken = new Set<number>();
  const place = (x: number, y: number, kind: LootKind) => {
    if (!inside(x, y)) return;
    const i = y * W + x;
    if (taken.has(i) || blocked.has(i) || get(x, y) === Tile.Wall) return;
    taken.add(i);
    objects.push({ x, y, kind });
  };

  // Coches abandonados en las carreteras.
  for (const [x, y] of [
    [4, 23],
    [15, 22],
    [29, 24],
    [41, 23],
    [23, 4],
    [24, 13],
    [22, 34],
    [23, 43],
    [27, 17],
    [31, 18],
    [8, 16],
    [16, 13],
  ]) {
    place(x, y, 'car');
  }
  // Coches y chatarra dentro del taller.
  place(16, 43, 'car');
  place(17, 42, 'car');
  place(15, 44, 'scrap');
  place(18, 44, 'scrap');
  place(18, 41, 'scrap');

  // Cajas repartidas por el pueblo.
  for (const [x, y] of [
    [15, 9],
    [16, 10],
    [27, 19],
    [37, 11],
    [3, 34],
    [11, 30],
    [44, 10],
    [38, 20],
    [19, 36],
    [10, 46],
    [27, 40],
    [44, 28],
    [45, 44],
    [3, 15],
    [19, 3],
    [33, 3],
    [2, 2],
    [46, 46],
    [28, 45],
    [41, 38],
  ]) {
    place(x, y, 'crate');
  }
  // Cajas de munición (en cada pausa aparecen más por el pueblo).
  for (const [x, y] of [
    [36, 20],
    [3, 26],
    [19, 28],
    [44, 21],
    [20, 30],
  ]) {
    place(x, y, 'ammoBox');
  }
  // Chatarra suelta.
  for (const [x, y] of [
    [17, 16],
    [27, 31],
    [43, 35],
    [8, 20],
    [36, 44],
    [5, 5],
  ]) {
    place(x, y, 'scrap');
  }

  // Muebles en el interior de los edificios (posiciones fijas por semilla).
  const rng = new Rng(1337);
  for (const b of buildings) {
    let placed = 0;
    let tries = 0;
    while (placed < b.furniture && tries++ < 60) {
      const x = rng.int(b.r.x0 + 1, b.r.x1 - 1);
      const y = rng.int(b.r.y0 + 1, b.r.y1 - 1);
      const before = objects.length;
      place(x, y, 'furniture');
      if (objects.length > before) placed++;
    }
  }

  const zombieSpawns: Vec[] = [
    { x: 0.5, y: 23.5 },
    { x: W - 0.5, y: 23.5 },
    { x: 23.5, y: 0.5 },
    { x: 23.5, y: H - 0.5 },
    { x: 1.5, y: 1.5 },
    { x: W - 1.5, y: 1.5 },
    { x: 1.5, y: H - 1.5 },
    { x: W - 1.5, y: H - 1.5 },
  ];

  const wanderSpots: Vec[] = [
    { x: 32.5, y: 20.5 },
    { x: 44.5, y: 25.5 },
    { x: 9.5, y: 26.5 },
    { x: 20.5, y: 38.5 },
    { x: 37.5, y: 7.5 },
    { x: 6.5, y: 46.5 },
    { x: 27.5, y: 44.5 },
    { x: 18.5, y: 4.5 },
    { x: 42.5, y: 41.5 },
    { x: 2.5, y: 37.5 },
  ];

  return { width: W, height: H, tiles, objects, bases, zombieSpawns, wanderSpots };
}
