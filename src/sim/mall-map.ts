/**
 * El centro comercial: sexta zona. Un edificio enorme de dos plantas en medio de
 * la manzana. Abajo: el hipermercado (oeste), la galería con el patio de comidas
 * y tiendas pequeñas (centro), el almacén sin ventanas y a oscuras (noreste) y la
 * tienda de electrónica (sureste). Arriba: tiendas de ropa (oeste), la galería, el
 * cine a oscuras (noreste, encima del almacén) y la tienda de deportes (sureste),
 * donde está el vigilante. Delante, el aparcamiento; detrás, el muelle de carga.
 * Alrededor, calles con tiendas y pisos.
 */
import { LEVELS, type MapDef, type PlaceDef, type PlaceId, type Rect, type StairDef, WallStyle, type WallStyleId } from './map';
import { furnish, type Interior } from './interiors';
import { Rng } from './rng';
import { type LootKind, Tile, type TileId, type Vec } from './types';

interface Block {
  place: PlaceId;
  r: Rect;
  doors: Vec[];
  style: WallStyleId;
  inside: [LootKind, number][] | Interior;
  floors?: number;
  windows?: boolean;
}

const SHOP: Interior = 'shop';
const FLATS: Interior = 'flat';
const FLATS_SMALL: Interior = 'flat';

export function buildMallMap(): MapDef {
  const W = 72;
  const H = 72;
  const N = W * H;
  const tiles = new Uint8Array(N * LEVELS).fill(Tile.Void);
  tiles.fill(Tile.Sidewalk, 0, N);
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
  const rng = new Rng(777);

  // ---- Calles alrededor de la manzana.
  for (const a of [8, 60]) {
    fill({ x0: a, y0: 0, x1: a + 3, y1: H - 1 }, Tile.Road);
    fill({ x0: 0, y0: a, x1: W - 1, y1: a + 3 }, Tile.Road);
  }
  // Detrás (norte), el muelle de carga; delante (sur), el aparcamiento; a los lados, jardineras.
  const dock: Rect = { x0: 12, y0: 12, x1: 59, y1: 16 };
  fill(dock, Tile.Asphalt);
  const parking: Rect = { x0: 12, y0: 43, x1: 59, y1: 59 };
  fill(parking, Tile.Asphalt);
  fill({ x0: 12, y0: 17, x1: 13, y1: 42 }, Tile.Grass);
  fill({ x0: 58, y0: 17, x1: 59, y1: 42 }, Tile.Grass);

  const mall: Rect = { x0: 14, y0: 18, x1: 57, y1: 41 };
  const hiper: Rect = { x0: 14, y0: 18, x1: 28, y1: 41 };
  const gallery: Rect = { x0: 28, y0: 18, x1: 44, y1: 41 };
  const store: Rect = { x0: 44, y0: 18, x1: 57, y1: 29 };
  const east: Rect = { x0: 44, y0: 29, x1: 57, y1: 41 };

  const blocks: Block[] = [
    {
      place: 'centroComercial',
      r: mall,
      // Entrada principal al sur (dos puertas), la del híper al oeste, la de la galería al norte,
      // la del almacén al muelle y la de electrónica al este.
      doors: [{ x: 35, y: 41 }, { x: 36, y: 41 }, { x: 37, y: 41 }, { x: 14, y: 30 }, { x: 14, y: 31 }, { x: 36, y: 18 }, { x: 50, y: 18 }, { x: 51, y: 18 }, { x: 57, y: 36 }],
      style: WallStyle.Cream,
      inside: [],
      floors: 2,
    },
    // Norte.
    { place: 'tiendas', r: { x0: 0, y0: 0, x1: 6, y1: 6 }, doors: [{ x: 3, y: 6 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 13, y0: 0, x1: 22, y1: 6 }, doors: [{ x: 17, y: 6 }, { x: 18, y: 6 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 26, y0: 1, x1: 33, y1: 6 }, doors: [{ x: 29, y: 6 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 37, y0: 0, x1: 46, y1: 6 }, doors: [{ x: 41, y: 6 }, { x: 42, y: 6 }], style: WallStyle.Brick, inside: FLATS },
    { place: 'tiendas', r: { x0: 50, y0: 1, x1: 56, y1: 6 }, doors: [{ x: 53, y: 6 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 65, y0: 0, x1: 71, y1: 6 }, doors: [{ x: 67, y: 6 }], style: WallStyle.Flats, inside: FLATS_SMALL },
    // Sur.
    { place: 'tiendas', r: { x0: 0, y0: 65, x1: 6, y1: 71 }, doors: [{ x: 3, y: 65 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 14, y0: 65, x1: 23, y1: 71 }, doors: [{ x: 18, y: 65 }, { x: 19, y: 65 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 27, y0: 65, x1: 34, y1: 70 }, doors: [{ x: 30, y: 65 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 38, y0: 65, x1: 47, y1: 71 }, doors: [{ x: 42, y: 65 }, { x: 43, y: 65 }], style: WallStyle.Brick, inside: FLATS },
    { place: 'tiendas', r: { x0: 51, y0: 65, x1: 57, y1: 70 }, doors: [{ x: 54, y: 65 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 65, y0: 65, x1: 71, y1: 71 }, doors: [{ x: 68, y: 65 }], style: WallStyle.Flats, inside: FLATS_SMALL },
    // Oeste.
    { place: 'bloques', r: { x0: 0, y0: 14, x1: 6, y1: 24 }, doors: [{ x: 6, y: 18 }, { x: 6, y: 19 }], style: WallStyle.Brick, inside: FLATS },
    { place: 'tiendas', r: { x0: 1, y0: 28, x1: 6, y1: 35 }, doors: [{ x: 6, y: 31 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 0, y0: 40, x1: 6, y1: 48 }, doors: [{ x: 6, y: 44 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 1, y0: 51, x1: 6, y1: 58 }, doors: [{ x: 6, y: 54 }], style: WallStyle.Market, inside: SHOP },
    // Este.
    { place: 'tiendas', r: { x0: 65, y0: 14, x1: 70, y1: 21 }, doors: [{ x: 65, y: 17 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 65, y0: 25, x1: 71, y1: 35 }, doors: [{ x: 65, y: 29 }, { x: 65, y: 30 }], style: WallStyle.Brick, inside: FLATS },
    { place: 'tiendas', r: { x0: 65, y0: 39, x1: 70, y1: 46 }, doors: [{ x: 65, y: 42 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 65, y0: 50, x1: 71, y1: 57 }, doors: [{ x: 65, y: 53 }], style: WallStyle.Flats, inside: FLATS },
  ];

  const blocked = new Set<number>();
  const keepFree = (x: number, y: number, l = 0) => {
    if (inside(x, y)) blocked.add(at(x, y, l));
  };
  const doors: Vec[] = [];
  for (const b of blocks) {
    for (let l = 0; l < (b.floors ?? 1); l++) {
      for (let y = b.r.y0; y <= b.r.y1; y++) {
        for (let x = b.r.x0; x <= b.r.x1; x++) {
          const edge = x === b.r.x0 || x === b.r.x1 || y === b.r.y0 || y === b.r.y1;
          set(x, y, edge ? Tile.Wall : Tile.Floor, l);
          if (edge) wallStyle[at(x, y, l)] = b.style;
        }
      }
    }
    for (const d of b.doors) {
      set(d.x, d.y, Tile.Floor);
      wallStyle[at(d.x, d.y)] = 0;
      doors.push(d);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) keepFree(d.x + dx, d.y + dy);
    }
  }

  // ---- Interior.
  const stairs: StairDef[] = [];
  const stair = (l: number, x: number, y: number) => {
    for (let k = 0; k < 3; k++) set(x, y - k, Tile.Stairs, l);
    set(x, y - 3, Tile.StairUp, l);
    set(x, y - 3, Tile.Floor, l + 1);
    set(x, y - 2, Tile.StairDown, l + 1);
    set(x, y - 1, Tile.Void, l + 1);
    set(x, y, Tile.Void, l + 1);
    stairs.push({ l, x, y });
    for (let k = -1; k <= 4; k++) {
      for (let j = -1; j <= 1; j++) {
        keepFree(x + j, y - 3 + k, l);
        keepFree(x + j, y - 3 + k, l + 1);
      }
    }
    keepFree(x, y + 1, l);
    keepFree(x, y - 4, l + 1);
  };
  const innerWall = (l: number, x0: number, y0: number, x1: number, y1: number, gaps: Vec[], style: WallStyleId = WallStyle.Cream) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (gaps.some((g) => g.x === x && g.y === y)) continue;
        set(x, y, Tile.Wall, l);
        wallStyle[at(x, y, l)] = style;
      }
    }
    for (const g of gaps) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) keepFree(g.x + j, g.y + k, l);
  };

  // Planta baja: el híper (oeste) abierto a la galería; las tiendas pequeñas al norte de la galería;
  // el almacén (noreste) y electrónica (sureste).
  innerWall(0, 28, 19, 28, 40, [{ x: 28, y: 27 }, { x: 28, y: 28 }, { x: 28, y: 34 }, { x: 28, y: 35 }]);
  innerWall(0, 29, 23, 43, 23, [{ x: 31, y: 23 }, { x: 36, y: 23 }, { x: 41, y: 23 }], WallStyle.Shop);
  for (const x of [33, 39]) innerWall(0, x, 19, x, 22, [], WallStyle.Shop);
  innerWall(0, 44, 19, 44, 40, [{ x: 44, y: 25 }, { x: 44, y: 34 }, { x: 44, y: 35 }]);
  innerWall(0, 45, 29, 56, 29, [], WallStyle.Metal);
  stair(0, 30, 40);
  stair(0, 42, 40);
  // Primera planta: ropa al oeste, la galería, el cine (noreste, sin ventanas) y deportes (sureste).
  innerWall(1, 28, 19, 28, 40, [{ x: 28, y: 24 }, { x: 28, y: 25 }, { x: 28, y: 32 }]);
  innerWall(1, 15, 29, 27, 29, [{ x: 21, y: 29 }]);
  innerWall(1, 44, 19, 44, 40, [{ x: 44, y: 22 }, { x: 44, y: 34 }, { x: 44, y: 35 }]);
  innerWall(1, 45, 29, 56, 29, []);

  // Entradas al mapa por las calles: libres.
  for (let k = 0; k < 4; k++) {
    for (let a = 7; a <= 12; a++) {
      keepFree(a, H - 1 - k);
      keepFree(k, a);
    }
    for (let a = 59; a <= 64; a++) {
      keepFree(a, k);
      keepFree(W - 1 - k, a);
    }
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
  const scatterIn = (r: Rect, kind: LootKind, n: number, l = 0) => {
    for (let placed = 0, tries = 0; placed < n && tries < 150; tries++) {
      if (place(rng.int(r.x0 + 1, r.x1 - 1), rng.int(r.y0 + 1, r.y1 - 1), kind, l)) placed++;
    }
  };

  // ---- Planta baja.
  // Híper: pasillos de estanterías (de norte a sur), cajas registradoras al este y neveras.
  for (const x of [16, 19, 22]) for (let y = 20; y <= 38; y++) if (y !== 26 && y !== 32) place(x, y, 'shelf');
  for (const y of [21, 25, 37]) place(26, y, 'furniture');
  for (const y of [29, 33]) place(25, y, 'machine');
  place(15, 40, 'chest');
  // Galería: el patio de comidas (mesas y sofás), máquinas y las tiendas pequeñas del norte.
  for (const [x, y] of [[31, 27], [34, 27], [38, 27], [41, 27], [31, 31], [34, 31], [38, 31], [41, 31]]) place(x, y, 'furniture');
  for (const [x, y] of [[33, 35], [39, 35]]) place(x, y, 'sofa');
  for (const [x, y] of [[30, 24], [43, 24], [36, 37]]) place(x, y, 'machine');
  place(36, 29, 'tree');
  for (const r of [
    { x0: 28, y0: 18, x1: 33, y1: 23 },
    { x0: 33, y0: 18, x1: 39, y1: 23 },
    { x0: 39, y0: 18, x1: 44, y1: 23 },
  ]) {
    scatterIn(r, 'shelf', 1);
    scatterIn(r, rng.pick<LootKind>(['chest', 'wardrobe', 'furniture']), 1);
  }
  // Almacén (a oscuras): palés, cajas, estanterías y bidones.
  for (const x of [46, 49, 52, 55]) for (const y of [21, 24]) place(x, y, rng.next() < 0.5 ? 'crate' : 'shelf');
  for (const [x, y] of [[47, 27], [53, 27]]) place(x, y, 'metalCrate');
  place(56, 27, 'barrel');
  place(45, 27, 'chest');
  // Electrónica: teles, máquinas y estanterías.
  for (const x of [47, 50, 53]) place(x, 32, 'tv');
  for (const x of [47, 50, 53]) place(x, 38, 'shelf');
  place(55, 34, 'machine');
  place(46, 35, 'chest');

  // ---- Primera planta.
  // Ropa (oeste): percheros (armarios) y probadores.
  for (const x of [16, 19, 22, 25]) for (const y of [21, 25]) place(x, y, 'wardrobe', 1);
  for (const x of [17, 21, 25]) place(x, 34, 'wardrobe', 1);
  for (const x of [17, 23]) place(x, 38, 'furniture', 1);
  place(26, 31, 'chest', 1);
  // Galería de arriba: bancos y máquinas.
  for (const [x, y] of [[32, 24], [40, 24], [36, 31]]) place(x, y, 'sofa', 1);
  for (const [x, y] of [[31, 20], [41, 20]]) place(x, y, 'machine', 1);
  // Cine (a oscuras): filas de butacas y la cabina.
  for (const y of [21, 23, 25]) for (let x = 46; x <= 55; x += 3) place(x, y, 'sofa', 1);
  place(55, 27, 'machine', 1);
  place(46, 27, 'chest', 1);
  // Deportes: estanterías, armarios y cofres (mochilas, cascos…).
  for (const x of [47, 51, 55]) place(x, 32, 'shelf', 1);
  for (const x of [47, 51]) place(x, 37, 'wardrobe', 1);
  for (const [x, y] of [[55, 37], [53, 39]]) place(x, y, 'chest', 1);

  // ---- Tiendas y pisos de alrededor.
  // Tiendas y pisos: amueblados con su plano; lo demás, repartido.
  for (const b of blocks) {
    if (typeof b.inside === 'string') furnish({ W, tiles, wallStyle, objects, taken }, b.inside, b.r, b.doors, b.style);
    else for (const [kind, n] of b.inside) scatterIn(b.r, kind, n);
  }

  // ---- Muelle: camiones aparcados, palés y contenedores.
  for (const x of [18, 26, 44, 56]) place(x, 14, 'truck');
  for (const [x, y] of [[22, 13], [23, 13], [31, 15], [40, 13], [41, 13], [53, 15]]) place(x, y, 'crate');
  place(34, 13, 'scrap');
  place(48, 13, 'barrel');
  // ---- Aparcamiento: filas de coches, carritos (chatarra) y una furgoneta.
  for (const y of [46, 50, 54, 58]) {
    for (let x = 14; x <= 57; x += 3) {
      if (x >= 33 && x <= 39) continue; // el pasillo central queda libre
      if (rng.next() < 0.45) place(x, y, 'car');
    }
  }
  for (let n = 0, g = 0; n < 8 && g < 200; g++) {
    const x = rng.int(parking.x0, parking.x1);
    const y = rng.int(parking.y0, parking.y1);
    if (place(x, y, rng.next() < 0.7 ? 'scrap' : 'crate')) n++;
  }
  place(36, 52, 'van');
  for (const x of [12, 59]) for (let y = 20; y <= 40; y += 5) place(x, y, 'tree');

  // ---- Calles: coches, autobuses y motos.
  const roadCells: Vec[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (get(x, y) !== Tile.Road) continue;
      const crossing = [8, 60].some((a) => x >= a - 1 && x <= a + 4) && [8, 60].some((a) => y >= a - 1 && y <= a + 4);
      if (!crossing) roadCells.push({ x, y });
    }
  }
  for (let n = 0, g = 0; n < 22 && g < 400; g++) {
    const c = rng.pick(roadCells);
    if (place(c.x, c.y, 'car')) n++;
  }
  for (const [x, y] of [[24, 9], [46, 62], [9, 46], [62, 26]]) place(x, y, 'bus');
  for (let n = 0, g = 0; n < 6 && g < 400; g++) {
    const c = rng.pick(roadCells);
    if (place(c.x, c.y, 'moto')) n++;
  }
  for (const [kind, count] of [['crate', 12], ['scrap', 8]] as [LootKind, number][]) {
    for (let n = 0, g = 0; n < count && g < 600; g++) {
      const x = rng.int(1, W - 2);
      const y = rng.int(1, H - 2);
      if (get(x, y) === Tile.Sidewalk && place(x, y, kind)) n++;
    }
  }

  const places: PlaceDef[] = [
    ...blocks.map((b) => ({ id: b.place, r: b.r, floors: b.floors ?? 1 })),
    { id: 'hiper', r: hiper, floors: 1 },
    { id: 'patioComidas', r: gallery, floors: 1 },
    { id: 'almacenCC', r: store, floors: 1 },
    { id: 'electronica', r: east, floors: 1 },
    { id: 'tiendasRopa', r: hiper, floors: 2 },
    { id: 'cine', r: store, floors: 2 },
    { id: 'deportes', r: east, floors: 2 },
    { id: 'parkingCC', r: parking, floors: 1 },
    { id: 'muelle', r: dock, floors: 1 },
  ];

  return {
    width: W,
    height: H,
    levels: LEVELS,
    tiles,
    wallStyle,
    stairs,
    doors,
    places,
    buildings: blocks.map((b) => ({
      r: b.r,
      style: b.style,
      doors: b.doors,
      floors: b.floors ?? 1,
      ...(b.windows === false ? { windows: false } : {}),
      chimney: b.place === 'bloques' && b.r.x1 - b.r.x0 > 8,
    })),
    objects,
    bases: [],
    // El almacén y el cine (encima) no tienen luz.
    dark: [{ x0: 45, y0: 19, x1: 56, y1: 28, floors: 2 }],
    zombieSpawns: [
      { x: 61.5, y: 0.5 },
      { x: 9.5, y: H - 0.5 },
      { x: 0.5, y: 9.5 },
      { x: W - 0.5, y: 61.5 },
      { x: 9.5, y: 0.5 },
      { x: 61.5, y: H - 0.5 },
      { x: 0.5, y: 61.5 },
      { x: W - 0.5, y: 9.5 },
    ],
    wanderSpots: [
      { x: 21.5, y: 29.5 },
      { x: 36.5, y: 33.5 },
      { x: 36.5, y: 20.5 },
      { x: 50.5, y: 25.5 },
      { x: 50.5, y: 35.5 },
      { x: 25.5, y: 50.5 },
      { x: 48.5, y: 52.5 },
      { x: 36.5, y: 14.5 },
      { x: 10.5, y: 35.5 },
      { x: 62.5, y: 30.5 },
    ],
    lamps: [
      { x: 12, y: 44 },
      { x: 24, y: 48 },
      { x: 36, y: 48 },
      { x: 48, y: 48 },
      { x: 59, y: 44 },
      { x: 24, y: 12 },
      { x: 48, y: 12 },
      { x: 36, y: 59 },
    ],
    raid: {
      entries: [
        { id: 'norte', label: 'Calle del norte', x: 61.5, y: 2.5 },
        { id: 'sur', label: 'Calle del sur', x: 9.5, y: H - 2.5 },
        { id: 'oeste', label: 'Calle del oeste', x: 2.5, y: 9.5 },
        { id: 'este', label: 'Calle del este', x: W - 2.5, y: 61.5 },
      ],
      edges: [
        { id: 'norte', label: 'Calle del norte', x: 61.5, y: 1 },
        { id: 'sur', label: 'Calle del sur', x: 9.5, y: H - 1 },
        { id: 'oeste', label: 'Calle del oeste', x: 1, y: 9.5 },
        { id: 'este', label: 'Calle del este', x: W - 1, y: 61.5 },
      ],
      carNear: { x: 36, y: 62 },
    },
  };
}
