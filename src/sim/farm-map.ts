/**
 * La granja: segunda zona. Una finca grande con caminos de tierra, campos arados,
 * frutales y bosque alrededor. En el centro, el patio con la casona, el establo y el
 * cobertizo; más lejos, el gallinero, el invernadero y la casa del capataz. Una
 * carretera asfaltada cruza por el norte; por ella se entra y se sale.
 */
import { LEVELS, type MapDef, type PlaceDef, type PlaceId, type Rect, WallStyle, type WallStyleId } from './map';
import { Rng } from './rng';
import { type LootKind, Tile, type TileId, type Vec } from './types';

interface FarmBuilding {
  place: PlaceId;
  r: Rect;
  doors: Vec[];
  style: WallStyleId;
  /** Lo que hay dentro: tipo y cuántos. */
  inside: [LootKind, number][];
  chimney?: boolean;
}

export function buildFarmMap(): MapDef {
  const W = 64;
  const H = 64;
  const N = W * H;
  const tiles = new Uint8Array(N * LEVELS).fill(Tile.Void);
  tiles.fill(Tile.Grass, 0, N);
  const wallStyle = new Uint8Array(N * LEVELS);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const at = (x: number, y: number, l = 0) => l * N + y * W + x;
  const get = (x: number, y: number) => tiles[at(x, y)] as TileId;
  const set = (x: number, y: number, t: TileId) => {
    if (inside(x, y)) tiles[at(x, y)] = t;
  };
  const fill = (r: Rect, t: TileId) => {
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) set(x, y, t);
  };
  const rng = new Rng(4242);

  // ---- Carretera al norte, caminos de tierra y el patio.
  fill({ x0: 0, y0: 3, x1: W - 1, y1: 5 }, Tile.Road);
  fill({ x0: 30, y0: 6, x1: 32, y1: H - 1 }, Tile.Dirt); // camino central hasta el sur
  fill({ x0: 0, y0: 34, x1: W - 1, y1: 35 }, Tile.Dirt); // camino de este a oeste
  fill({ x0: 20, y0: 18, x1: 46, y1: 32 }, Tile.Dirt); // patio
  fill({ x0: 12, y0: 36, x1: 13, y1: 44 }, Tile.Dirt); // al invernadero
  fill({ x0: 50, y0: 36, x1: 51, y1: 46 }, Tile.Dirt); // a la casa del capataz

  // ---- Campos arados.
  const fields: Rect[] = [
    { x0: 2, y0: 9, x1: 17, y1: 28 },
    { x0: 49, y0: 9, x1: 61, y1: 28 },
    { x0: 34, y0: 39, x1: 46, y1: 60 },
    { x0: 16, y0: 50, x1: 28, y1: 61 },
  ];
  for (const f of fields) fill(f, Tile.Field);

  const buildings: FarmBuilding[] = [
    // Casona: la casa grande de la familia, con chimenea.
    { place: 'casona', r: { x0: 22, y0: 9, x1: 29, y1: 16 }, doors: [{ x: 25, y: 16 }, { x: 26, y: 16 }], style: WallStyle.Cream, inside: [['wardrobe', 2], ['sofa', 1], ['tv', 1], ['chest', 1], ['shelf', 1], ['furniture', 2]], chimney: true },
    // Establo: el edificio grande, de ladrillo.
    { place: 'establo', r: { x0: 34, y0: 8, x1: 45, y1: 16 }, doors: [{ x: 39, y: 16 }, { x: 40, y: 16 }], style: WallStyle.Brick, inside: [['chest', 2], ['furniture', 3], ['metalCrate', 1], ['machine', 1]] },
    // Cobertizo de herramientas.
    { place: 'cobertizo', r: { x0: 21, y0: 24, x1: 26, y1: 30 }, doors: [{ x: 26, y: 27 }], style: WallStyle.Metal, inside: [['machine', 2], ['metalCrate', 1], ['shelf', 1]] },
    // Gallinero, pequeño y azul.
    { place: 'gallinero', r: { x0: 4, y0: 38, x1: 9, y1: 42 }, doors: [{ x: 9, y: 40 }], style: WallStyle.Blue, inside: [['chest', 2], ['shelf', 1], ['furniture', 1]] },
    // Invernadero: paredes blancas de mercado.
    { place: 'invernadero', r: { x0: 8, y0: 45, x1: 15, y1: 49 }, doors: [{ x: 12, y: 45 }, { x: 13, y: 45 }], style: WallStyle.Market, inside: [['shelf', 4], ['chest', 1]] },
    // Casa del capataz.
    { place: 'capataz', r: { x0: 48, y0: 47, x1: 54, y1: 52 }, doors: [{ x: 51, y: 47 }], style: WallStyle.Brick, inside: [['wardrobe', 1], ['sofa', 1], ['tv', 1], ['chest', 1]], chimney: true },
  ];

  const blocked = new Set<number>();
  const keepFree = (x: number, y: number) => blocked.add(at(x, y));
  const doors: Vec[] = [];
  for (const b of buildings) {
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
  // Delante de cada puerta, tierra hasta el camino.
  for (const d of doors) {
    for (let k = 1; k <= 2; k++) {
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const x = d.x + dx * k;
        const y = d.y + dy * k;
        if (inside(x, y) && (get(x, y) === Tile.Grass || get(x, y) === Tile.Field)) set(x, y, Tile.Dirt);
      }
    }
  }
  // Entradas desde la carretera: libres.
  for (let x = 0; x < W; x++) for (let y = 2; y <= 6; y++) if (x < 3 || x > W - 4 || (x >= 29 && x <= 33)) keepFree(x, y);
  for (let y = H - 4; y < H; y++) for (let x = 29; x <= 33; x++) keepFree(x, y);
  for (let y = 33; y <= 36; y++) for (const x of [0, 1, 2, W - 3, W - 2, W - 1]) keepFree(x, y);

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

  // ---- Lo de dentro de cada edificio.
  for (const b of buildings) {
    for (const [kind, n] of b.inside) {
      for (let placed = 0, tries = 0; placed < n && tries < 80; tries++) {
        if (place(rng.int(b.r.x0 + 1, b.r.x1 - 1), rng.int(b.r.y0 + 1, b.r.y1 - 1), kind)) placed++;
      }
    }
  }

  // ---- Vallas alrededor de los campos, con una abertura en el lado del camino.
  for (const f of fields) {
    const o = { x0: f.x0 - 1, y0: f.y0 - 1, x1: f.x1 + 1, y1: f.y1 + 1 };
    const gapX = Math.floor((o.x0 + o.x1) / 2);
    const gapY = Math.floor((o.y0 + o.y1) / 2);
    for (let x = o.x0; x <= o.x1; x++) {
      for (const y of [o.y0, o.y1]) if (Math.abs(x - gapX) > 1 && inside(x, y) && get(x, y) === Tile.Grass) place(x, y, 'fence');
    }
    for (let y = o.y0; y <= o.y1; y++) {
      for (const x of [o.x0, o.x1]) if (Math.abs(y - gapY) > 1 && inside(x, y) && get(x, y) === Tile.Grass) place(x, y, 'fence');
    }
    // Hileras de cultivo (arbustos) y algún saco de pienso.
    for (let y = f.y0 + 1; y < f.y1; y += 3) {
      for (let x = f.x0 + 1; x < f.x1; x++) if (rng.next() < 0.35) place(x, y, 'bush');
    }
    for (let k = 0; k < 2; k++) place(rng.int(f.x0, f.x1), rng.int(f.y0, f.y1), 'crate');
  }

  // ---- Frutales al este del patio.
  const orchard: Rect = { x0: 54, y0: 37, x1: 62, y1: 44 };
  for (let y = orchard.y0; y <= orchard.y1; y += 2) {
    for (let x = orchard.x0; x <= orchard.x1; x += 2) place(x, y, 'fruitTree');
  }

  // ---- Vehículos: furgonetas en el patio, coches en la carretera y un tractor (máquina).
  for (const [x, y] of [[34, 22], [37, 22], [43, 27], [10, 4], [47, 4], [57, 5]]) place(x, y, 'car');
  place(36, 30, 'machine');
  place(27, 33, 'pump');
  for (const [x, y] of [[20, 4], [52, 3]]) place(x, y, 'moto');

  // ---- Cajas, chatarra y munición sueltas por el patio y los caminos.
  const scatter = (kind: LootKind, count: number, kinds: number[]) => {
    for (let n = 0, guard = 0; n < count && guard < 600; guard++) {
      const x = rng.int(1, W - 2);
      const y = rng.int(1, H - 2);
      if (kinds.includes(get(x, y)) && place(x, y, kind)) n++;
    }
  };
  scatter('crate', 22, [Tile.Grass, Tile.Dirt]);
  scatter('scrap', 8, [Tile.Grass, Tile.Dirt]);
  scatter('ammoBox', 5, [Tile.Grass, Tile.Dirt]);

  // ---- Bosque en los bordes y árboles sueltos.
  const forest = (r: Rect, density: number) => {
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) if (rng.next() < density && get(x, y) === Tile.Grass) place(x, y, rng.next() < 0.8 ? 'tree' : 'bush');
    }
  };
  forest({ x0: 0, y0: 0, x1: W - 1, y1: 1 }, 0.5);
  forest({ x0: 0, y0: 54, x1: 14, y1: H - 1 }, 0.35);
  forest({ x0: 50, y0: 54, x1: W - 1, y1: H - 1 }, 0.35);
  forest({ x0: 0, y0: 30, x1: 2, y1: 52 }, 0.3);
  forest({ x0: W - 3, y0: 8, x1: W - 1, y1: 52 }, 0.3);
  scatter('tree', 20, [Tile.Grass]);
  scatter('bush', 20, [Tile.Grass]);

  const places: PlaceDef[] = [
    ...buildings.map((b) => ({ id: b.place, r: b.r, floors: 1 })),
    ...fields.map((r) => ({ id: 'campos' as PlaceId, r, floors: 1 })),
    { id: 'frutales', r: orchard, floors: 1 },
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
    buildings: buildings.map((b) => ({ r: b.r, style: b.style, doors: b.doors, floors: 1, chimney: b.chimney })),
    objects,
    bases: [],
    zombieSpawns: [
      { x: 0.5, y: 4.5 },
      { x: W - 0.5, y: 4.5 },
      { x: 31.5, y: H - 0.5 },
      { x: 0.5, y: 34.5 },
      { x: W - 0.5, y: 34.5 },
      { x: 1.5, y: H - 1.5 },
      { x: W - 1.5, y: H - 1.5 },
    ],
    wanderSpots: [
      { x: 31.5, y: 25.5 },
      { x: 10.5, y: 18.5 },
      { x: 55.5, y: 18.5 },
      { x: 40.5, y: 50.5 },
      { x: 22.5, y: 55.5 },
      { x: 58.5, y: 40.5 },
      { x: 8.5, y: 35.5 },
      { x: 44.5, y: 34.5 },
      { x: 31.5, y: 44.5 },
      { x: 18.5, y: 34.5 },
    ],
    lamps: [
      { x: 28, y: 18 },
      { x: 33, y: 18 },
      { x: 33, y: 32 },
      { x: 19, y: 32 },
    ],
    raid: {
      entries: [
        { id: 'oeste', label: 'Carretera del oeste', x: 2.5, y: 4.5 },
        { id: 'este', label: 'Carretera del este', x: W - 2.5, y: 4.5 },
        { id: 'sur', label: 'Camino del sur', x: 31.5, y: H - 2.5 },
      ],
      edges: [
        { id: 'oeste', label: 'Carretera del oeste', x: 1, y: 4.5 },
        { id: 'este', label: 'Carretera del este', x: W - 1, y: 4.5 },
        { id: 'sur', label: 'Camino del sur', x: 31.5, y: H - 1 },
        { id: 'senda-oeste', label: 'Senda del oeste', x: 1, y: 34.5 },
        { id: 'senda-este', label: 'Senda del este', x: W - 1, y: 34.5 },
      ],
      carNear: { x: 36, y: 24 },
    },
  };
}
