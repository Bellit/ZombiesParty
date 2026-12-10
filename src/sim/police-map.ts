/**
 * La comisaría central: cuarta zona. En el centro, una manzana con la comisaría
 * (dos plantas): abajo los calabozos (oeste), el vestíbulo con la recepción y las
 * taquillas, y la armería (este); arriba, los despachos. Detrás, un patio vallado
 * con coches patrulla, furgones y el garaje. Alrededor, calles de ciudad con
 * tiendas y bloques de pisos. Aquí los brutos llevan chaleco.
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
}

const SHOP: Interior = 'shop';
const FLATS: Interior = 'flat';

export function buildPoliceMap(): MapDef {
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
  const rng = new Rng(4412);

  // ---- Calles: dos de norte a sur y dos de oeste a este, rodeando la manzana central.
  for (const a of [8, 60]) {
    fill({ x0: a, y0: 0, x1: a + 3, y1: H - 1 }, Tile.Road);
    fill({ x0: 0, y0: a, x1: W - 1, y1: a + 3 }, Tile.Road);
  }
  // Céspedes a los lados de la comisaría y el patio de asfalto.
  const patio: Rect = { x0: 15, y0: 35, x1: 56, y1: 56 };
  fill({ x0: 13, y0: 13, x1: 17, y1: 32 }, Tile.Grass);
  fill({ x0: 54, y0: 13, x1: 58, y1: 32 }, Tile.Grass);
  fill(patio, Tile.Asphalt);

  const station: Rect = { x0: 20, y0: 16, x1: 51, y1: 31 };
  const calabozos: Rect = { x0: 20, y0: 16, x1: 30, y1: 31 };
  const armeria: Rect = { x0: 42, y0: 16, x1: 51, y1: 31 };
  const garaje: Rect = { x0: 44, y0: 38, x1: 54, y1: 46 };

  const blocks: Block[] = [
    { place: 'comisariaCentral', r: station, doors: [{ x: 35, y: 16 }, { x: 36, y: 16 }, { x: 35, y: 31 }, { x: 36, y: 31 }], style: WallStyle.Police, inside: [], floors: 2 },
    { place: 'garajePolicia', r: garaje, doors: [{ x: 48, y: 46 }, { x: 49, y: 46 }, { x: 50, y: 46 }], style: WallStyle.Metal, inside: 'store' },
    // Norte.
    { place: 'tiendas', r: { x0: 0, y0: 0, x1: 6, y1: 6 }, doors: [{ x: 3, y: 6 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'tiendas', r: { x0: 13, y0: 1, x1: 20, y1: 6 }, doors: [{ x: 16, y: 6 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'tiendas', r: { x0: 23, y0: 1, x1: 30, y1: 6 }, doors: [{ x: 26, y: 6 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 34, y0: 0, x1: 45, y1: 6 }, doors: [{ x: 39, y: 6 }, { x: 40, y: 6 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 48, y0: 1, x1: 56, y1: 6 }, doors: [{ x: 52, y: 6 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 65, y0: 0, x1: 71, y1: 6 }, doors: [{ x: 67, y: 6 }], style: WallStyle.Flats, inside: FLATS },
    // Sur.
    { place: 'bloques', r: { x0: 0, y0: 65, x1: 6, y1: 71 }, doors: [{ x: 3, y: 65 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'bloques', r: { x0: 13, y0: 65, x1: 24, y1: 71 }, doors: [{ x: 18, y: 65 }, { x: 19, y: 65 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 28, y0: 65, x1: 35, y1: 70 }, doors: [{ x: 31, y: 65 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 39, y0: 65, x1: 50, y1: 71 }, doors: [{ x: 44, y: 65 }, { x: 45, y: 65 }], style: WallStyle.Brick, inside: FLATS },
    { place: 'tiendas', r: { x0: 65, y0: 65, x1: 71, y1: 71 }, doors: [{ x: 68, y: 65 }], style: WallStyle.Market, inside: SHOP },
    // Oeste.
    { place: 'tiendas', r: { x0: 1, y0: 14, x1: 6, y1: 22 }, doors: [{ x: 6, y: 18 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 0, y0: 26, x1: 6, y1: 36 }, doors: [{ x: 6, y: 30 }, { x: 6, y: 31 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 1, y0: 40, x1: 6, y1: 47 }, doors: [{ x: 6, y: 43 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 0, y0: 50, x1: 6, y1: 58 }, doors: [{ x: 6, y: 54 }], style: WallStyle.Brick, inside: FLATS },
    // Este.
    { place: 'bloques', r: { x0: 65, y0: 14, x1: 71, y1: 24 }, doors: [{ x: 65, y: 18 }, { x: 65, y: 19 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 65, y0: 28, x1: 70, y1: 35 }, doors: [{ x: 65, y: 31 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'tiendas', r: { x0: 65, y0: 39, x1: 70, y1: 46 }, doors: [{ x: 65, y: 42 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 65, y0: 50, x1: 71, y1: 57 }, doors: [{ x: 65, y: 53 }], style: WallStyle.Brick, inside: FLATS },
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
      for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) keepFree(d.x + dx, d.y + dy);
    }
  }

  // ---- Interior de la comisaría.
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
      keepFree(x, y - 3 + k, l);
      keepFree(x, y - 3 + k, l + 1);
      keepFree(x + 1, y - 3 + k, l);
    }
    keepFree(x, y + 1, l);
    keepFree(x, y - 4, l + 1);
  };
  const innerWall = (l: number, x0: number, y0: number, x1: number, y1: number, gaps: Vec[]) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (gaps.some((g) => g.x === x && g.y === y)) continue;
        set(x, y, Tile.Wall, l);
        wallStyle[at(x, y, l)] = WallStyle.Police;
      }
    }
    for (const g of gaps) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) keepFree(g.x + j, g.y + k, l);
  };
  // Planta baja: calabozos al oeste (tres celdas al norte), armería al este, vestíbulo en medio.
  innerWall(0, 30, 17, 30, 30, [{ x: 30, y: 26 }, { x: 30, y: 27 }]);
  innerWall(0, 21, 21, 29, 21, [{ x: 22, y: 21 }, { x: 25, y: 21 }, { x: 28, y: 21 }]);
  innerWall(0, 24, 17, 24, 20, []);
  innerWall(0, 27, 17, 27, 20, []);
  innerWall(0, 42, 17, 42, 30, [{ x: 42, y: 27 }]);
  innerWall(0, 43, 23, 50, 23, [{ x: 46, y: 23 }]);
  stair(0, 32, 30);
  // Primera planta: despachos a los dos lados de un pasillo.
  innerWall(1, 30, 17, 30, 30, [{ x: 30, y: 21 }, { x: 30, y: 28 }]);
  innerWall(1, 42, 17, 42, 30, [{ x: 42, y: 21 }, { x: 42, y: 28 }]);
  innerWall(1, 31, 23, 41, 23, [{ x: 35, y: 23 }, { x: 36, y: 23 }]);
  innerWall(1, 21, 24, 29, 24, [{ x: 25, y: 24 }]);
  innerWall(1, 43, 24, 50, 24, [{ x: 46, y: 24 }]);
  innerWall(1, 36, 17, 36, 22, [{ x: 36, y: 20 }]);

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

  // ---- Comisaría, planta baja.
  // Celdas: un camastro (mueble) y algo escondido en cada una.
  for (const [x0, x1] of [[21, 23], [25, 26], [28, 29]]) {
    place(x0, 17, 'furniture');
    place(x1, 19, 'chest');
  }
  scatterIn({ x0: 20, y0: 21, x1: 30, y1: 31 }, 'wardrobe', 2);
  scatterIn({ x0: 20, y0: 21, x1: 30, y1: 31 }, 'furniture', 2);
  // Vestíbulo: mostrador de recepción, bancos y taquillas.
  for (let x = 33; x <= 38; x++) if (x !== 35 && x !== 36) place(x, 20, 'furniture');
  for (const y of [18, 19, 22, 24]) place(31, y, 'wardrobe');
  for (const y of [18, 22, 24]) place(41, y, 'wardrobe');
  place(39, 27, 'sofa');
  place(40, 29, 'tv');
  // Armería: cajas de metal y munición al norte; vestuario al sur.
  for (let x = 43; x <= 50; x += 2) place(x, 17, 'metalCrate');
  for (let x = 44; x <= 50; x += 3) place(x, 20, 'ammoBox');
  place(50, 19, 'shelf');
  place(43, 21, 'shelf');
  scatterIn({ x0: 42, y0: 23, x1: 51, y1: 31 }, 'wardrobe', 3);
  scatterIn({ x0: 42, y0: 23, x1: 51, y1: 31 }, 'chest', 1);
  // ---- Comisaría, primera planta: despachos.
  for (const r of [
    { x0: 20, y0: 16, x1: 30, y1: 24 },
    { x0: 20, y0: 24, x1: 30, y1: 31 },
    { x0: 42, y0: 16, x1: 51, y1: 24 },
    { x0: 42, y0: 24, x1: 51, y1: 31 },
    { x0: 30, y0: 16, x1: 36, y1: 23 },
    { x0: 36, y0: 16, x1: 42, y1: 23 },
  ]) {
    scatterIn(r, 'furniture', 2, 1);
    scatterIn(r, rng.pick<LootKind>(['shelf', 'chest', 'wardrobe']), 1, 1);
  }
  place(39, 27, 'sofa', 1);
  place(40, 29, 'tv', 1);

  // ---- Garaje, tiendas y pisos.
  // Tiendas y pisos: amueblados con su plano; lo demás, repartido.
  for (const b of blocks) {
    if (typeof b.inside === 'string') furnish({ W, tiles, wallStyle, objects, taken }, b.inside, b.r, b.doors, b.style);
    else for (const [kind, n] of b.inside) scatterIn(b.r, kind, n);
  }

  // ---- Patio: valla con la verja al sur y un paso a la puerta trasera; coches patrulla y furgones.
  for (let x = patio.x0; x <= patio.x1; x++) {
    if (x < 33 || x > 38) place(x, patio.y0, 'fence');
    if (x < 34 || x > 37) place(x, patio.y1, 'fence');
  }
  for (let y = patio.y0 + 1; y < patio.y1; y++) {
    place(patio.x0, y, 'fence');
    place(patio.x1, y, 'fence');
  }
  for (let x = 18; x <= 40; x += 3) place(x, 51, 'patrol');
  for (let x = 18; x <= 30; x += 4) place(x, 40, 'van');
  for (const [x, y] of [[40, 40], [52, 52], [19, 46]]) place(x, y, 'patrol');
  place(46, 52, 'van');
  // Unas barricadas de la policía (cajas) y munición tirada.
  for (const [x, y] of [[30, 45], [31, 45], [32, 45], [40, 47], [41, 47]]) place(x, y, 'crate');
  scatterIn(patio, 'ammoBox', 2);

  // ---- Calles: coches, autobuses, un camión y motos.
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
  for (const [x, y] of [[30, 9], [46, 62], [9, 40]]) place(x, y, 'bus');
  place(61, 30, 'truck');
  for (const [x, y] of [[24, 10], [10, 24], [62, 46], [44, 61]]) place(x, y, 'patrol');
  for (let n = 0, g = 0; n < 8 && g < 400; g++) {
    const c = rng.pick(roadCells);
    if (place(c.x, c.y, 'moto')) n++;
  }
  // Árboles en los céspedes, cajas y chatarra por las aceras.
  for (let n = 0, g = 0; n < 12 && g < 400; g++) {
    const x = rng.int(13, 58);
    const y = rng.int(13, 32);
    if (get(x, y) === Tile.Grass && place(x, y, rng.next() < 0.6 ? 'tree' : 'bush')) n++;
  }
  for (const [kind, count] of [['crate', 16], ['scrap', 10], ['ammoBox', 4]] as [LootKind, number][]) {
    for (let n = 0, g = 0; n < count && g < 600; g++) {
      const x = rng.int(1, W - 2);
      const y = rng.int(1, H - 2);
      if (get(x, y) === Tile.Sidewalk && place(x, y, kind)) n++;
    }
  }

  const places: PlaceDef[] = [
    ...blocks.map((b) => ({ id: b.place, r: b.r, floors: b.floors ?? 1 })),
    { id: 'calabozos', r: calabozos, floors: 1 },
    { id: 'armeria', r: armeria, floors: 1 },
    { id: 'despachos', r: station, floors: 2 },
    { id: 'patio', r: patio, floors: 1 },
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
    buildings: blocks.map((b) => ({ r: b.r, style: b.style, doors: b.doors, floors: b.floors ?? 1, chimney: b.place === 'bloques' && b.r.x1 - b.r.x0 > 8 })),
    objects,
    bases: [],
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
      { x: 35.5, y: 13.5 },
      { x: 25.5, y: 45.5 },
      { x: 45.5, y: 50.5 },
      { x: 35.5, y: 24.5 },
      { x: 10.5, y: 30.5 },
      { x: 62.5, y: 30.5 },
      { x: 30.5, y: 62.5 },
      { x: 30.5, y: 9.5 },
      { x: 50.5, y: 9.5 },
      { x: 62.5, y: 50.5 },
    ],
    lamps: [
      { x: 12, y: 20 },
      { x: 12, y: 44 },
      { x: 59, y: 20 },
      { x: 59, y: 44 },
      { x: 24, y: 12 },
      { x: 48, y: 12 },
      { x: 24, y: 59 },
      { x: 48, y: 59 },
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
