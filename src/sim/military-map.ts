/**
 * La base militar: séptima y última zona. Un recinto vallado en medio del bosque,
 * cruzado por dos avenidas que acaban en cuatro puertas. Al noroeste, los
 * cuarteles (literas y taquillas); al noreste, la comandancia (dos plantas, con el
 * despacho del coronel arriba) y el patio de armas; al suroeste, el hangar con
 * camiones; al sureste, el arsenal y el búnker, sin ventanas y a oscuras, donde
 * espera el coronel.
 */
import { LEVELS, type MapDef, type PlaceDef, type PlaceId, type Rect, type StairDef, WallStyle, type WallStyleId } from './map';
import { Rng } from './rng';
import { type LootKind, Tile, type TileId, type Vec } from './types';

interface Block {
  place: PlaceId;
  r: Rect;
  doors: Vec[];
  style: WallStyleId;
  floors?: number;
  windows?: boolean;
}

export function buildMilitaryMap(): MapDef {
  const W = 72;
  const H = 72;
  const N = W * H;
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
  const rng = new Rng(7741);

  // ---- El recinto (hormigón) dentro de la valla, y las dos avenidas que lo cruzan.
  const yard: Rect = { x0: 11, y0: 11, x1: 60, y1: 60 };
  fill(yard, Tile.Sidewalk);
  fill({ x0: 34, y0: 0, x1: 37, y1: H - 1 }, Tile.Road);
  fill({ x0: 0, y0: 34, x1: W - 1, y1: 37 }, Tile.Road);
  // Césped entre los edificios.
  fill({ x0: 12, y0: 32, x1: 32, y1: 32 }, Tile.Grass);
  fill({ x0: 39, y0: 49, x1: 42, y1: 59 }, Tile.Grass);
  const parade: Rect = { x0: 39, y0: 28, x1: 59, y1: 32 };
  fill(parade, Tile.Asphalt);

  const barracks: Rect = { x0: 13, y0: 13, x1: 31, y1: 31 };
  const hq: Rect = { x0: 40, y0: 13, x1: 58, y1: 26 };
  const hangar: Rect = { x0: 13, y0: 40, x1: 31, y1: 57 };
  const armory: Rect = { x0: 40, y0: 40, x1: 51, y1: 47 };
  const bunker: Rect = { x0: 44, y0: 50, x1: 58, y1: 58 };

  const blocks: Block[] = [
    { place: 'cuarteles', r: { x0: 13, y0: 13, x1: 31, y1: 20 }, doors: [{ x: 22, y: 20 }, { x: 31, y: 17 }], style: WallStyle.Brick },
    { place: 'cuarteles', r: { x0: 13, y0: 24, x1: 31, y1: 31 }, doors: [{ x: 22, y: 24 }, { x: 31, y: 28 }], style: WallStyle.Brick },
    { place: 'comandancia', r: hq, doors: [{ x: 40, y: 19 }, { x: 40, y: 20 }, { x: 49, y: 26 }, { x: 50, y: 26 }], style: WallStyle.Stone, floors: 2 },
    // El hangar: portón al este (a la avenida) y una puerta al norte.
    { place: 'hangar', r: hangar, doors: [{ x: 31, y: 46 }, { x: 31, y: 47 }, { x: 31, y: 48 }, { x: 31, y: 49 }, { x: 22, y: 40 }], style: WallStyle.Metal },
    { place: 'arsenal', r: armory, doors: [{ x: 45, y: 40 }, { x: 46, y: 40 }], style: WallStyle.Metal, windows: false },
    { place: 'bunker', r: bunker, doors: [{ x: 44, y: 54 }, { x: 51, y: 50 }], style: WallStyle.Stone, windows: false },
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
  const innerWall = (l: number, x0: number, y0: number, x1: number, y1: number, gaps: Vec[], style: WallStyleId = WallStyle.Stone) => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (gaps.some((g) => g.x === x && g.y === y)) continue;
        set(x, y, Tile.Wall, l);
        wallStyle[at(x, y, l)] = style;
      }
    }
    for (const g of gaps) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) keepFree(g.x + j, g.y + k, l);
  };

  // Comandancia: abajo, la sala de radio (oeste) y las oficinas (este); arriba, los despachos
  // (norte) y el despacho del coronel (sureste).
  innerWall(0, 49, 14, 49, 25, [{ x: 49, y: 18 }, { x: 49, y: 22 }]);
  stair(0, 43, 25);
  innerWall(1, 41, 19, 57, 19, [{ x: 45, y: 19 }, { x: 52, y: 19 }]);
  innerWall(1, 50, 20, 50, 25, [{ x: 50, y: 22 }]);
  // Búnker: la sala de mando al este, tras una pared con una sola puerta.
  innerWall(0, 52, 51, 52, 57, [{ x: 52, y: 54 }]);

  // Entradas al mapa por las avenidas: libres.
  for (let k = 0; k < 4; k++) {
    for (let a = 33; a <= 38; a++) {
      keepFree(a, k);
      keepFree(a, H - 1 - k);
      keepFree(k, a);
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

  // ---- La valla, con una puerta en cada avenida.
  for (let a = 10; a <= 61; a++) {
    if (a >= 34 && a <= 37) continue;
    for (const [x, y] of [[a, 10], [a, 61], [10, a], [61, a]]) place(x, y, 'fence');
  }

  // ---- Cuarteles: literas en fila, taquillas y un cofre.
  for (const y0 of [13, 24]) {
    for (let x = 15; x <= 29; x += 3) {
      place(x, y0 + 2, 'furniture');
      place(x, y0 + 5, x % 2 ? 'wardrobe' : 'furniture');
    }
    place(29, y0 + 3, 'chest');
    // Taquillas cerradas y la caja de munición de cada compañía.
    place(14, y0 + 3, 'metalCrate');
    place(26, y0 + 3, 'ammoBox');
  }
  // ---- Comandancia.
  for (const [x, y] of [[42, 15], [45, 15], [47, 22]]) place(x, y, 'machine'); // radios
  place(46, 17, 'furniture');
  for (const [x, y] of [[52, 16], [55, 16], [52, 21], [55, 21]]) place(x, y, 'furniture');
  place(57, 24, 'chest');
  place(44, 22, 'metalCrate');
  place(51, 24, 'tv');
  for (const [x, y] of [[43, 16], [48, 16], [54, 15]]) place(x, y, 'furniture', 1);
  place(56, 17, 'chest', 1);
  place(42, 17, 'wardrobe', 1);
  // Despacho del coronel: la mesa, la caja fuerte y la tele.
  place(54, 23, 'furniture', 1);
  place(57, 24, 'metalCrate', 1);
  place(52, 21, 'tv', 1);
  place(46, 23, 'chest', 1);
  // ---- Patio de armas: cajas y bidones.
  for (const [x, y] of [[41, 29], [42, 29], [57, 31], [58, 31]]) place(x, y, 'crate');
  for (const [x, y] of [[48, 30], [52, 30]]) place(x, y, 'barrel');
  // Un camión y un furgón aparcados, y la caja del material de revista.
  place(44, 30, 'truck');
  place(55, 30, 'van');
  place(59, 29, 'metalCrate');
  // ---- Hangar: camiones, furgones, chatarra, bidones y cajas metálicas.
  for (const [x, y] of [[17, 43], [17, 49], [17, 54]]) place(x, y, 'truck');
  for (const [x, y] of [[24, 44], [24, 52]]) place(x, y, 'van');
  place(28, 55, 'wreck');
  for (const [x, y] of [[29, 42], [29, 43], [14, 56]]) place(x, y, 'barrel');
  for (const [x, y] of [[21, 56], [25, 56], [14, 41], [28, 51]]) place(x, y, 'metalCrate');
  for (const [x, y] of [[20, 41], [26, 41], [14, 50]]) place(x, y, 'ammoBox');
  place(29, 56, 'chest');
  scatterIn(hangar, 'scrap', 3);
  scatterIn(hangar, 'crate', 2);
  // ---- Arsenal: cajas de munición en fila y cajas metálicas.
  for (const x of [42, 44, 46, 48, 50]) place(x, 43, 'ammoBox');
  for (const x of [42, 45, 48]) place(x, 46, 'metalCrate');
  for (const x of [41, 43, 47, 49]) place(x, 45, 'ammoBox');
  place(50, 46, 'chest');
  place(50, 41, 'ammoBox');
  // ---- Búnker (a oscuras): pasillo con cajas; al este, la sala de mando.
  for (const [x, y] of [[46, 51], [48, 51], [46, 57], [49, 57]]) place(x, y, 'metalCrate');
  place(50, 54, 'barrel');
  for (const [x, y] of [[54, 51], [57, 51]]) place(x, y, 'machine');
  place(55, 54, 'furniture');
  place(57, 57, 'chest');
  place(54, 57, 'ammoBox');

  // ---- Avenidas: camiones, furgones y chatarra; algún coche de los que huían.
  const roadCells: Vec[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (get(x, y) !== Tile.Road) continue;
      const crossing = x >= 33 && x <= 38 && y >= 33 && y <= 38;
      if (!crossing) roadCells.push({ x, y });
    }
  }
  for (const [kind, count] of [['truck', 4], ['van', 3], ['wreck', 4], ['car', 5]] as [LootKind, number][]) {
    for (let n = 0, g = 0; n < count && g < 400; g++) {
      const c = rng.pick(roadCells);
      if (place(c.x, c.y, kind)) n++;
    }
  }
  // Por el recinto: cajas, sacos (cajas) y chatarra.
  for (const [kind, count] of [['crate', 10], ['scrap', 6], ['barrel', 4]] as [LootKind, number][]) {
    for (let n = 0, g = 0; n < count && g < 600; g++) {
      const x = rng.int(yard.x0, yard.x1);
      const y = rng.int(yard.y0, yard.y1);
      if (get(x, y) === Tile.Sidewalk && place(x, y, kind)) n++;
    }
  }
  // ---- El bosque de fuera de la valla.
  for (let n = 0, g = 0; n < 110 && g < 3000; g++) {
    const x = rng.int(0, W - 1);
    const y = rng.int(0, H - 1);
    if (x >= 10 && x <= 61 && y >= 10 && y <= 61) continue;
    if (get(x, y) === Tile.Grass && place(x, y, rng.next() < 0.7 ? 'tree' : 'bush')) n++;
  }

  const places: PlaceDef[] = [
    { id: 'cuarteles', r: barracks, floors: 1 },
    { id: 'comandancia', r: hq, floors: 2 },
    { id: 'hangar', r: hangar, floors: 1 },
    { id: 'arsenal', r: armory, floors: 1 },
    { id: 'bunker', r: bunker, floors: 1 },
    { id: 'patioArmas', r: parade, floors: 1 },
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
      chimney: false,
    })),
    objects,
    bases: [],
    dark: [bunker, armory],
    zombieSpawns: [
      { x: 35.5, y: 0.5 },
      { x: 36.5, y: H - 0.5 },
      { x: 0.5, y: 35.5 },
      { x: W - 0.5, y: 36.5 },
      { x: 36.5, y: 0.5 },
      { x: 35.5, y: H - 0.5 },
      { x: 0.5, y: 36.5 },
      { x: W - 0.5, y: 35.5 },
    ],
    wanderSpots: [
      { x: 22.5, y: 22.5 },
      { x: 33.5, y: 22.5 },
      { x: 45.5, y: 18.5 },
      { x: 49.5, y: 30.5 },
      { x: 22.5, y: 47.5 },
      { x: 33.5, y: 47.5 },
      { x: 45.5, y: 38.5 },
      { x: 42.5, y: 55.5 },
      { x: 20.5, y: 36.5 },
      { x: 52.5, y: 36.5 },
    ],
    lamps: [
      { x: 12, y: 12 },
      { x: 59, y: 12 },
      { x: 12, y: 59 },
      { x: 59, y: 59 },
      { x: 33, y: 12 },
      { x: 38, y: 59 },
      { x: 12, y: 38 },
      { x: 59, y: 33 },
    ],
    raid: {
      entries: [
        { id: 'norte', label: 'Puerta norte', x: 35.5, y: 2.5 },
        { id: 'sur', label: 'Puerta sur', x: 36.5, y: H - 2.5 },
        { id: 'oeste', label: 'Puerta oeste', x: 2.5, y: 35.5 },
        { id: 'este', label: 'Puerta este', x: W - 2.5, y: 36.5 },
      ],
      edges: [
        { id: 'norte', label: 'Puerta norte', x: 35.5, y: 1 },
        { id: 'sur', label: 'Puerta sur', x: 36.5, y: H - 1 },
        { id: 'oeste', label: 'Puerta oeste', x: 1, y: 35.5 },
        { id: 'este', label: 'Puerta este', x: W - 1, y: 36.5 },
      ],
      carNear: { x: 36, y: 64 },
    },
  };
}
