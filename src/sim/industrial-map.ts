/**
 * El polígono industrial: tercera zona. Dos carreteras en cruz con explanadas de
 * asfalto; tres naves (estanterías altas, máquinas y bidones), las oficinas, un
 * aparcamiento de camiones y una zona de contenedores. Al suroeste, un desguace
 * vallado: un laberinto de coches aplastados apilados, con mucho metal.
 * Los bidones rojos explotan al romperlos (a tiros o a golpes).
 */
import { LEVELS, type MapDef, type PlaceDef, type PlaceId, type Rect, WallStyle, type WallStyleId } from './map';
import { furnish, type Interior } from './interiors';
import { Rng } from './rng';
import { type LootKind, Tile, type TileId, type Vec } from './types';

interface Hall {
  place: PlaceId;
  r: Rect;
  doors: Vec[];
  style: WallStyleId;
  inside: [LootKind, number][] | Interior;
  /** Filas de estanterías altas (cada tantas casillas, de norte a sur). */
  aisles?: number;
}

export function buildIndustrialMap(): MapDef {
  const W = 72;
  const H = 72;
  const N = W * H;
  const tiles = new Uint8Array(N * LEVELS).fill(Tile.Void);
  tiles.fill(Tile.Grass, 0, N);
  const wallStyle = new Uint8Array(N * LEVELS);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const at = (x: number, y: number) => y * W + x;
  const get = (x: number, y: number) => tiles[at(x, y)] as TileId;
  const set = (x: number, y: number, t: TileId) => {
    if (inside(x, y)) tiles[at(x, y)] = t;
  };
  const fill = (r: Rect, t: TileId) => {
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) set(x, y, t);
  };
  const rng = new Rng(7331);

  // ---- Explanadas, carreteras y aceras.
  const yards: Rect[] = [
    { x0: 2, y0: 2, x1: 31, y1: 31 },
    { x0: 40, y0: 2, x1: 69, y1: 32 },
    { x0: 40, y0: 40, x1: 69, y1: 69 },
  ];
  for (const y of yards) fill(y, Tile.Asphalt);
  const camiones: Rect = { x0: 4, y0: 22, x1: 28, y1: 30 };
  const contenedores: Rect = { x0: 56, y0: 20, x1: 68, y1: 31 };
  fill({ x0: 33, y0: 0, x1: 37, y1: H - 1 }, Tile.Road);
  fill({ x0: 0, y0: 33, x1: W - 1, y1: 37 }, Tile.Road);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (get(x, y) === Tile.Road) continue;
      const nearRoad = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inside(x + dx, y + dy) && get(x + dx, y + dy) === Tile.Road);
      if (nearRoad) set(x, y, Tile.Sidewalk);
    }
  }
  // Desguace: tierra.
  const desguace: Rect = { x0: 3, y0: 40, x1: 31, y1: 69 };
  fill(desguace, Tile.Dirt);

  const halls: Hall[] = [
    { place: 'naveNorte', r: { x0: 4, y0: 4, x1: 22, y1: 18 }, doors: [{ x: 12, y: 18 }, { x: 13, y: 18 }, { x: 14, y: 18 }, { x: 22, y: 10 }], style: WallStyle.Metal, inside: [['chest', 2], ['metalCrate', 2], ['machine', 1], ['barrel', 4]], aisles: 4 },
    { place: 'naveEste', r: { x0: 42, y0: 4, x1: 62, y1: 16 }, doors: [{ x: 50, y: 16 }, { x: 51, y: 16 }, { x: 52, y: 16 }], style: WallStyle.Metal, inside: [['machine', 3], ['metalCrate', 1], ['chest', 1], ['barrel', 4]], aisles: 4 },
    { place: 'oficinas', r: { x0: 42, y0: 20, x1: 52, y1: 29 }, doors: [{ x: 42, y: 25 }, { x: 47, y: 29 }], style: WallStyle.Police, inside: 'office' },
    { place: 'naveSur', r: { x0: 44, y0: 44, x1: 62, y1: 57 }, doors: [{ x: 51, y: 44 }, { x: 52, y: 44 }, { x: 53, y: 44 }], style: WallStyle.Brick, inside: [['machine', 3], ['metalCrate', 2], ['chest', 1], ['barrel', 5], ['scrap', 2]] },
  ];

  const blocked = new Set<number>();
  const keepFree = (x: number, y: number) => blocked.add(at(x, y));
  const doors: Vec[] = [];
  for (const b of halls) {
    for (let y = b.r.y0; y <= b.r.y1; y++) {
      for (let x = b.r.x0; x <= b.r.x1; x++) {
        const edge = x === b.r.x0 || x === b.r.x1 || y === b.r.y0 || y === b.r.y1;
        set(x, y, edge ? Tile.Wall : Tile.Floor);
        if (edge) wallStyle[at(x, y)] = b.style;
      }
    }
    for (const d of b.doors) {
      set(d.x, d.y, Tile.Floor);
      wallStyle[at(d.x, d.y)] = 0;
      doors.push(d);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) keepFree(d.x + dx, d.y + dy);
    }
  }
  // Entradas al mapa por las carreteras: libres.
  for (let k = 0; k < 4; k++) {
    for (let a = 32; a <= 38; a++) {
      keepFree(a, k);
      keepFree(a, H - 1 - k);
      keepFree(k, a);
      keepFree(W - 1 - k, a);
    }
  }

  const objects: MapDef['objects'] = [];
  const taken = new Set<number>();
  const place = (x: number, y: number, kind: LootKind): boolean => {
    if (!inside(x, y)) return false;
    const i = at(x, y);
    const t = get(x, y);
    if (taken.has(i) || blocked.has(i) || t === Tile.Wall || t === Tile.Void) return false;
    taken.add(i);
    objects.push({ x, y, l: 0, kind });
    return true;
  };

  // ---- Dentro de las naves: pasillos de estanterías altas y lo demás.
  for (const b of halls) {
    if (b.aisles) {
      for (let x = b.r.x0 + 2; x <= b.r.x1 - 2; x += b.aisles) {
        for (let y = b.r.y0 + 2; y <= b.r.y1 - 4; y++) place(x, y, 'shelf');
      }
    }
    if (typeof b.inside === 'string') {
      furnish({ W, tiles, wallStyle, objects, taken }, b.inside, b.r, b.doors, b.style, 2);
      continue;
    }
    for (const [kind, n] of b.inside) {
      for (let placed = 0, tries = 0; placed < n && tries < 120; tries++) {
        if (place(rng.int(b.r.x0 + 1, b.r.x1 - 1), rng.int(b.r.y0 + 1, b.r.y1 - 1), kind)) placed++;
      }
    }
  }

  // ---- Aparcamiento de camiones (autobuses como camiones), coches y bidones.
  for (let x = camiones.x0 + 1; x <= camiones.x1; x += 4) place(x, camiones.y0 + 2, 'truck');
  for (let x = camiones.x0 + 3; x <= camiones.x1; x += 5) place(x, camiones.y1 - 1, 'car');
  for (const [x, y] of [[30, 20], [26, 21], [5, 28], [28, 24]]) place(x, y, 'barrel');

  // ---- Contenedores: filas de cajas de metal con pasillos.
  for (let y = contenedores.y0 + 1; y <= contenedores.y1; y += 3) {
    for (let x = contenedores.x0 + 1; x <= contenedores.x1 - 1; x++) if (rng.next() < 0.75) place(x, y, 'metalCrate');
  }
  for (let k = 0; k < 4; k++) place(rng.int(contenedores.x0, contenedores.x1), rng.int(contenedores.y0, contenedores.y1), 'barrel');

  // ---- Desguace: valla alrededor (entrada al norte y al este) y un laberinto de coches apilados.
  const f = desguace;
  for (let x = f.x0; x <= f.x1; x++) {
    if (x < 15 || x > 19) place(x, f.y0, 'fence');
    place(x, f.y1, 'fence');
  }
  for (let y = f.y0 + 1; y < f.y1; y++) {
    place(f.x0, y, 'fence');
    if (y < 52 || y > 56) place(f.x1, y, 'fence');
  }
  // Laberinto en una rejilla de celdas de 1 casilla separadas por muros de coches.
  const mx0 = f.x0 + 2;
  const my0 = f.y0 + 3;
  const cw = 12;
  const ch = 12;
  const wallAt = new Set<string>();
  for (let y = 0; y <= ch * 2; y++) for (let x = 0; x <= cw * 2; x++) if (x % 2 === 0 || y % 2 === 0) wallAt.add(`${x},${y}`);
  const seen = new Set<string>(['0,0']);
  const stack: [number, number][] = [[0, 0]];
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => [cx + dx, cy + dy] as [number, number])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen.has(`${nx},${ny}`));
    if (next.length === 0) {
      stack.pop();
      continue;
    }
    const [nx, ny] = next[Math.floor(rng.next() * next.length)];
    wallAt.delete(`${cx + nx + 1},${cy + ny + 1}`);
    seen.add(`${nx},${ny}`);
    stack.push([nx, ny]);
  }
  // Huecos de más para que haya varios caminos, y entradas por el norte y el este.
  for (const k of [...wallAt]) {
    const [x, y] = k.split(',').map(Number);
    if (x > 0 && y > 0 && x < cw * 2 && y < ch * 2 && rng.next() < 0.12) wallAt.delete(k);
  }
  for (const k of ['11,0', '12,0', '13,0', `${cw * 2},11`, `${cw * 2},12`, `${cw * 2},13`]) wallAt.delete(k);
  // Solo uno de cada ocho montones se puede rebuscar; los demás son pared.
  for (const k of wallAt) {
    const [x, y] = k.split(',').map(Number);
    place(mx0 + x, my0 + y, rng.next() < 0.12 ? 'wreck' : 'carStack');
  }
  // Camiones viejos (la batería de la historia está en uno): dos en la explanada de la entrada.
  place(f.x0 + 4, f.y0 + 1, 'truck');
  place(f.x0 + 24, f.y0 + 1, 'truck');
  // En los callejones sin salida: chatarra, bidones y alguna caja.
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const gx = mx0 + x * 2 + 1;
      const gy = my0 + y * 2 + 1;
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => !wallAt.has(`${x * 2 + 1 + dx},${y * 2 + 1 + dy}`)).length;
      if (open === 1) place(gx, gy, rng.pick<LootKind>(['scrap', 'scrap', 'barrel', 'crate', 'car', 'truck']));
    }
  }
  // Una grúa (máquina) junto a la entrada.
  place(17, f.y0 + 1, 'machine');

  // ---- Bidones, cajas y chatarra sueltos por las explanadas.
  const scatter = (kind: LootKind, count: number) => {
    for (let n = 0, guard = 0; n < count && guard < 600; guard++) {
      const x = rng.int(2, W - 3);
      const y = rng.int(2, H - 3);
      if ((get(x, y) === Tile.Asphalt || get(x, y) === Tile.Grass) && place(x, y, kind)) n++;
    }
  };
  scatter('barrel', 10);
  scatter('crate', 14);
  scatter('scrap', 12);
  scatter('ammoBox', 5);
  scatter('car', 6);
  // Unos árboles en los bordes con hierba.
  for (let n = 0, guard = 0; n < 18 && guard < 600; guard++) {
    const x = rng.int(0, W - 1);
    const y = rng.int(0, H - 1);
    if (get(x, y) === Tile.Grass && place(x, y, rng.next() < 0.7 ? 'tree' : 'bush')) n++;
  }

  const places: PlaceDef[] = [
    ...halls.map((b) => ({ id: b.place, r: b.r, floors: 1 })),
    { id: 'camiones', r: camiones, floors: 1 },
    { id: 'contenedores', r: contenedores, floors: 1 },
    { id: 'desguace', r: desguace, floors: 1 },
  ];

  return {
    width: W,
    height: H,
    levels: LEVELS,
    tiles,
    wallStyle,
    stairs: [],
    doors,
    places,
    buildings: halls.map((b) => ({ r: b.r, style: b.style, doors: b.doors, floors: 1, chimney: b.place === 'naveSur' })),
    objects,
    bases: [],
    zombieSpawns: [
      { x: 35.5, y: 0.5 },
      { x: 35.5, y: H - 0.5 },
      { x: 0.5, y: 35.5 },
      { x: W - 0.5, y: 35.5 },
      { x: 1.5, y: 1.5 },
      { x: W - 1.5, y: 1.5 },
      { x: W - 1.5, y: H - 1.5 },
    ],
    wanderSpots: [
      { x: 16.5, y: 20.5 },
      { x: 30.5, y: 10.5 },
      { x: 55.5, y: 18.5 },
      { x: 62.5, y: 36.5 },
      { x: 50.5, y: 62.5 },
      { x: 66.5, y: 50.5 },
      { x: 17.5, y: 46.5 },
      { x: 20.5, y: 60.5 },
      { x: 10.5, y: 55.5 },
      { x: 45.5, y: 36.5 },
    ],
    lamps: [
      { x: 32, y: 10 },
      { x: 38, y: 24 },
      { x: 32, y: 46 },
      { x: 38, y: 60 },
      { x: 12, y: 32 },
      { x: 60, y: 38 },
    ],
    raid: {
      entries: [
        { id: 'norte', label: 'Carretera del norte', x: 35.5, y: 2.5 },
        { id: 'sur', label: 'Carretera del sur', x: 35.5, y: H - 2.5 },
        { id: 'oeste', label: 'Carretera del oeste', x: 2.5, y: 35.5 },
        { id: 'este', label: 'Carretera del este', x: W - 2.5, y: 35.5 },
      ],
      edges: [
        { id: 'norte', label: 'Carretera del norte', x: 35.5, y: 1 },
        { id: 'sur', label: 'Carretera del sur', x: 35.5, y: H - 1 },
        { id: 'oeste', label: 'Carretera del oeste', x: 1, y: 35.5 },
        { id: 'este', label: 'Carretera del este', x: W - 1, y: 35.5 },
      ],
      carNear: { x: 36, y: 36 },
    },
  };
}
