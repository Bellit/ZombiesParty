/**
 * Mapa de la base principal: un recinto vallado con ocho parcelas a los lados de
 * un camino. Cada edificio construido se levanta en la suya (paredes y tejado);
 * las vacías son una losa de cemento. Se rehace al volver a la base, así que lo
 * construido aparece al momento.
 */
import type { BaseLevels, BuildingId } from './base';
import { LEVELS, type MapDef, type Rect, WallStyle, type WallStyleId } from './map';
import { type LootKind, Tile, type Vec } from './types';

export interface HomePlot {
  /** Edificio de la parcela (o null si es para más adelante). */
  building: BuildingId | null;
  label: string;
  r: Rect;
  /** Punto del camino delante de la parcela, donde se pulsa E. */
  front: Vec;
}

export interface HomeDef {
  spawn: Vec;
  plots: HomePlot[];
  /** Puerta del recinto: por aquí se sale a saquear. */
  gate: Vec;
}

/** Lo que se va amontonando fuera de cada edificio al subir de nivel (uno por nivel). */
const PROPS: Partial<Record<BuildingId, LootKind[]>> = {
  workshop: ['scrap', 'crate', 'machine'],
  storage: ['crate', 'crate', 'chest'],
  medbay: ['crate', 'chest', 'crate'],
  armory: ['ammoBox', 'crate', 'metalCrate'],
  barracks: ['crate', 'furniture', 'chest'],
  kitchen: ['crate', 'barrel', 'chest'],
  // En la puerta del garaje, los vehículos que tienes (uno por nivel).
  garage: ['ownCar', 'ownVan', 'ownTruck'],
};

const STYLE: Partial<Record<BuildingId, WallStyleId>> = {
  workshop: WallStyle.Metal,
  storage: WallStyle.Brick,
  medbay: WallStyle.Market,
  armory: WallStyle.Stone,
  barracks: WallStyle.Cream,
  kitchen: WallStyle.Shop,
  garage: WallStyle.Metal,
};

/** Dónde se amontona lo que no cabe en el almacén (junto a la puerta, por dentro). */
export const PILE_SPOT: Vec = { x: 15.5, y: 28.5 };

/**
 * El gimnasio, junto al camino de la puerta: dentro se entrena (habilidades, entre el saco y
 * las pesas), está la taquilla (personaje) y el tablón con las medallas de los logros.
 */
export const GYM: Rect = { x0: 21, y0: 22, x1: 33, y1: 29 };
export const GYM_DOOR: Vec = { x: 21, y: 26 };
export const SKILL_SPOT: Vec = { x: 24.5, y: 24.6 };
export const BOARD_SPOT: Vec = { x: 28.5, y: 24.6 };
export const LOCKER_SPOT: Vec = { x: 31.5, y: 24.6 };

/** Dentro del taller: donde se pulsa E para usar la mesa de trabajo. */
export const BENCH_SPOT: Vec = { x: 5.5, y: 6.4 };

/** Cajas amontonadas en la parcela del almacén mientras no está construido (de delante hacia atrás). */
const HEAP: [number, number, LootKind][] = [
  [13, 7, 'crate'], [12, 7, 'chest'], [14, 7, 'crate'], [13, 6, 'metalCrate'], [11, 7, 'crate'], [15, 7, 'scrap'],
  [12, 6, 'crate'], [14, 6, 'chest'], [13, 5, 'crate'], [11, 6, 'metalCrate'], [15, 6, 'crate'], [12, 5, 'crate'],
];

/**
 * fill: cuánto del almacén está ocupado (0–1). Sin el edificio del almacén, las
 * cosas se amontonan en cajas en su parcela, más cuanto más tienes.
 */
export function buildHomeMap(levels: BaseLevels, pile = false, fill = 0): MapDef {
  const W = 36;
  const H = 32;
  const N = W * H;
  const tiles = new Uint8Array(N * LEVELS).fill(Tile.Void);
  tiles.fill(Tile.Grass, 0, N);
  const wallStyle = new Uint8Array(N * LEVELS);
  const at = (x: number, y: number) => y * W + x;
  const set = (x: number, y: number, t: number) => (tiles[at(x, y)] = t);
  const objects: { x: number; y: number; l: number; kind: LootKind }[] = [];
  const doors: Vec[] = [];
  const buildings: MapDef['buildings'] = [];
  const lamps: Vec[] = [
    { x: 16, y: 10 },
    { x: 19, y: 14 },
    { x: 16, y: 24 },
    { x: 19, y: 29 },
  ];

  // Camino: una calle entre las dos filas de parcelas y otra hasta la puerta.
  for (let y = 11; y <= 13; y++) for (let x = 2; x <= 33; x++) set(x, y, Tile.Asphalt);
  for (let y = 13; y <= H - 1; y++) for (let x = 17; x <= 18; x++) set(x, y, Tile.Asphalt);

  // Valla alrededor, con la puerta abajo.
  for (let x = 0; x < W; x++) {
    objects.push({ x, y: 0, l: 0, kind: 'fence' });
    if (x !== 17 && x !== 18) objects.push({ x, y: H - 1, l: 0, kind: 'fence' });
  }
  for (let y = 1; y < H - 1; y++) {
    objects.push({ x: 0, y, l: 0, kind: 'fence' });
    objects.push({ x: W - 1, y, l: 0, kind: 'fence' });
  }

  const xs = [2, 10, 19, 27];
  const row1: (BuildingId | null)[] = ['workshop', 'storage', 'medbay', 'armory'];
  const row2: (BuildingId | null)[] = ['garden', 'barracks', 'kitchen', 'garage'];
  const later = ['Cocina y granja', 'Garaje'];
  const labels: Record<BuildingId, string> = { workshop: 'Taller', storage: 'Almacén', medbay: 'Zona médica', armory: 'Armería', garden: 'Huerto', barracks: 'Barracones', kitchen: 'Cocina y granja', garage: 'Garaje' };
  const plots: HomePlot[] = [];
  let laterK = 0;

  const plot = (b: BuildingId | null, x0: number, y0: number, north: boolean) => {
    const r: Rect = { x0, y0, x1: x0 + 6, y1: y0 + 6 };
    const mid = x0 + 3;
    plots.push({ building: b, label: b ? labels[b] : later[laterK++], r, front: { x: mid + 0.5, y: north ? r.y1 + 1.5 : r.y0 - 0.5 } });
    const lv = b ? (levels[b] ?? 0) : 0;
    // Losa de cemento de la parcela.
    for (let y = r.y0 + 1; y <= r.y1 - 1; y++) for (let x = r.x0 + 1; x <= r.x1 - 1; x++) set(x, y, Tile.Sidewalk);
    if (b === 'storage' && lv === 0) {
      const n = Math.max(2, Math.min(HEAP.length, Math.ceil(fill * HEAP.length)));
      for (const [x, y, kind] of HEAP.slice(0, n)) objects.push({ x, y, l: 0, kind });
    }
    // Barracones sin construir: dos tiendas de campaña.
    if (b === 'barracks' && lv === 0) {
      objects.push({ x: x0 + 2, y: y0 + 3, l: 0, kind: 'tent' });
      objects.push({ x: x0 + 4, y: y0 + 3, l: 0, kind: 'tent' });
    }
    if (!b || lv === 0) return;
    if (b === 'garden') {
      // Huerto: tierra con frutales (uno más por nivel) y arbustos.
      for (let y = r.y0 + 1; y <= r.y1 - 1; y++) for (let x = r.x0 + 1; x <= r.x1 - 1; x++) set(x, y, Tile.Grass);
      const trees: Vec[] = [{ x: x0 + 2, y: y0 + 2 }, { x: x0 + 4, y: y0 + 2 }, { x: x0 + 2, y: y0 + 4 }, { x: x0 + 4, y: y0 + 4 }];
      trees.slice(0, lv + 1).forEach((t) => objects.push({ x: t.x, y: t.y, l: 0, kind: 'fruitTree' }));
      objects.push({ x: x0 + 3, y: y0 + 3, l: 0, kind: 'bush' });
      return;
    }
    // Edificio: paredes, suelo y una puerta hacia el camino.
    const br: Rect = { x0: r.x0 + 1, y0: r.y0 + 1, x1: r.x1 - 1, y1: r.y1 - 1 };
    for (let y = br.y0; y <= br.y1; y++) {
      for (let x = br.x0; x <= br.x1; x++) {
        const edge = x === br.x0 || x === br.x1 || y === br.y0 || y === br.y1;
        set(x, y, edge ? Tile.Wall : Tile.Floor);
        if (edge) wallStyle[at(x, y)] = STYLE[b]!;
      }
    }
    const door = { x: mid, y: north ? br.y1 : br.y0 };
    set(door.x, door.y, Tile.Floor);
    wallStyle[at(door.x, door.y)] = 0;
    doors.push(door);
    // Cada nivel se nota: ventanas a partir del 2, chimenea y farol en el 3, y cosas fuera.
    buildings.push({ r: br, style: STYLE[b]!, doors: [door], floors: 1, windows: lv >= 2, chimney: lv >= 3 });
    const yOut = north ? r.y1 : r.y0;
    const spots: Vec[] = [{ x: r.x1 - 1, y: yOut }, { x: r.x1, y: yOut }, { x: r.x1, y: north ? yOut - 1 : yOut + 1 }];
    (PROPS[b] ?? []).slice(0, lv).forEach((kind, k) => objects.push({ x: spots[k].x, y: spots[k].y, l: 0, kind }));
    if (lv >= 3) lamps.push({ x: r.x0 + 1, y: yOut });
    // Dentro del taller, la mesa de trabajo al fondo; en el almacén, cajas y estanterías.
    if (b === 'workshop') objects.push({ x: Math.floor(BENCH_SPOT.x), y: br.y0 + 1, l: 0, kind: 'bench' });
    if (b === 'storage') {
      objects.push({ x: br.x0 + 1, y: br.y0 + 1, l: 0, kind: 'shelf' });
      objects.push({ x: br.x1 - 1, y: br.y0 + 1, l: 0, kind: 'chest' });
    }
  };
  // Fila de arriba: las puertas miran al sur (al camino); la de abajo, al norte.
  row1.forEach((b, k) => plot(b, xs[k], 3, true));
  row2.forEach((b, k) => plot(b, xs[k], 15, false));

  // La pila de lo que no cabía en el almacén.
  if (pile) {
    objects.push({ x: 14, y: 27, l: 0, kind: 'crate' });
    objects.push({ x: 15, y: 27, l: 0, kind: 'scrap' });
    objects.push({ x: 14, y: 28, l: 0, kind: 'crate' });
  }

  // El gimnasio: paredes de ladrillo con ventanas y la puerta hacia el camino.
  for (let y = GYM.y0; y <= GYM.y1; y++) {
    for (let x = GYM.x0; x <= GYM.x1; x++) {
      const edge = x === GYM.x0 || x === GYM.x1 || y === GYM.y0 || y === GYM.y1;
      set(x, y, edge ? Tile.Wall : Tile.Floor);
      if (edge) wallStyle[at(x, y)] = WallStyle.Brick;
    }
  }
  set(GYM_DOOR.x, GYM_DOOR.y, Tile.Floor);
  wallStyle[at(GYM_DOOR.x, GYM_DOOR.y)] = 0;
  doors.push(GYM_DOOR);
  buildings.push({ r: GYM, style: WallStyle.Brick, doors: [GYM_DOOR], floors: 1, windows: true });
  // Al fondo: saco y pesas (entrenar), el tablón y las taquillas; delante, más aparatos.
  const gym: [number, number, LootKind][] = [
    [23, 23, 'punchBag'],
    [25, 23, 'weightBench'],
    [28, 23, 'noticeBoard'],
    [31, 23, 'locker'],
    [32, 23, 'locker'],
    [26, 28, 'weightBench'],
    [29, 28, 'punchBag'],
  ];
  for (const [x, y, kind] of gym) objects.push({ x, y, l: 0, kind });

  const home: HomeDef = { spawn: { x: 18, y: 25.5 }, plots, gate: { x: 18, y: H - 1.5 } };
  return {
    width: W,
    height: H,
    levels: LEVELS,
    tiles,
    wallStyle,
    stairs: [],
    doors,
    buildings,
    objects,
    bases: [],
    zombieSpawns: [],
    wanderSpots: [],
    lamps,
    raid: { entries: [], edges: [], carNear: { x: 18, y: 18 } },
    home,
  };
}
