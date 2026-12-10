import type { Interior } from './interiors';
import { LEVELS, type MapDef, type PlaceId, type Rect, type StairDef, type WallStyleId } from './map';
import type { Rng } from './rng';
import { type LootKind, Tile, type TileId, type Vec } from './types';

/** Edificio sencillo: rectángulo de muro con sus puertas, en una o varias plantas. */
export interface KitBuilding {
  r: Rect;
  doors: Vec[];
  style: WallStyleId;
  floors?: number;
}

/**
 * Herramientas comunes para construir los mapas en código: casillas por plantas, estilo de los
 * muros, casillas que deben quedar libres (puertas, escaleras), objetos y escaleras. Los métodos
 * son funciones flecha para poder sacarlos con `const { set, place } = kit`.
 */
export class MapKit {
  readonly N: number;
  readonly tiles: Uint8Array;
  readonly wallStyle: Uint8Array;
  /** Casillas donde no se pone nada al repartir objetos. */
  readonly blocked = new Set<number>();
  readonly objects: MapDef['objects'] = [];
  readonly taken = new Set<number>();
  readonly stairs: StairDef[] = [];
  readonly doors: Vec[] = [];

  constructor(
    readonly W: number,
    readonly H: number,
    ground: TileId,
    readonly rng: Rng,
    readonly levels = LEVELS,
  ) {
    this.N = W * H;
    // La calle es `ground`; las plantas altas, vacío salvo donde haya edificio.
    this.tiles = new Uint8Array(this.N * levels).fill(Tile.Void);
    this.tiles.fill(ground, 0, this.N);
    this.wallStyle = new Uint8Array(this.N * levels);
  }

  inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < this.W && y < this.H;
  at = (x: number, y: number, l = 0): number => l * this.N + y * this.W + x;
  get = (x: number, y: number, l = 0): TileId => this.tiles[this.at(x, y, l)] as TileId;
  set = (x: number, y: number, t: TileId, l = 0): void => {
    if (this.inside(x, y)) this.tiles[this.at(x, y, l)] = t;
  };
  fill = (r: Rect, t: TileId, l = 0): void => {
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) this.set(x, y, t, l);
  };
  keepFree = (x: number, y: number, l = 0): void => {
    if (this.inside(x, y)) this.blocked.add(this.at(x, y, l));
  };
  /** Muro con estilo (para tabiques y paredes sueltas). */
  wall = (x: number, y: number, style: WallStyleId, l = 0): void => {
    if (!this.inside(x, y)) return;
    this.set(x, y, Tile.Wall, l);
    this.wallStyle[this.at(x, y, l)] = style;
  };

  /** Pone un objeto si la casilla se pisa y está libre. */
  place = (x: number, y: number, kind: LootKind, l = 0): boolean => {
    if (!this.inside(x, y)) return false;
    const i = this.at(x, y, l);
    const t = this.get(x, y, l);
    const free = t !== Tile.Wall && t !== Tile.Void && t !== Tile.Stairs && t !== Tile.StairUp && t !== Tile.StairDown;
    if (this.taken.has(i) || this.blocked.has(i) || !free) return false;
    this.taken.add(i);
    this.objects.push({ x, y, l, kind });
    return true;
  };

  /** n objetos al azar dentro de un rectángulo (sin tocar su borde). */
  scatterIn = (r: Rect, kind: LootKind, n: number, l = 0, tries = 150): void => {
    for (let placed = 0, k = 0; placed < n && k < tries; k++) {
      if (this.place(this.rng.int(r.x0 + 1, r.x1 - 1), this.rng.int(r.y0 + 1, r.y1 - 1), kind, l)) placed++;
    }
  };

  /** Acera junto a la carretera: sobre la hierba o, con onlyGrass = false, sobre lo que haya. */
  sidewalks = (onlyGrass = true): void => {
    for (let y = 0; y < this.H; y++) {
      for (let x = 0; x < this.W; x++) {
        const t = this.get(x, y);
        if (t === Tile.Road || (onlyGrass && t !== Tile.Grass)) continue;
        const nearRoad = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.inside(x + dx, y + dy) && this.get(x + dx, y + dy) === Tile.Road);
        if (nearRoad) this.set(x, y, Tile.Sidewalk);
      }
    }
  };

  /**
   * Levanta un edificio: en cada planta, suelo dentro y muro alrededor; las puertas, en la calle,
   * con su entorno libre (clear: casillas a cada lado en x y en y).
   */
  building = (b: KitBuilding, clear = { x: 1, y: 2 }): void => {
    for (let l = 0; l < (b.floors ?? 1); l++) {
      for (let y = b.r.y0; y <= b.r.y1; y++) {
        for (let x = b.r.x0; x <= b.r.x1; x++) {
          const edge = x === b.r.x0 || x === b.r.x1 || y === b.r.y0 || y === b.r.y1;
          if (edge) this.wall(x, y, b.style, l);
          else this.set(x, y, Tile.Floor, l);
        }
      }
    }
    for (const d of b.doors) this.door(d, clear);
  };

  /** Hueco de puerta en un muro de la calle, con su entorno libre. */
  door = (d: Vec, clear = { x: 1, y: 2 }): void => {
    this.set(d.x, d.y, Tile.Floor);
    if (this.inside(d.x, d.y)) this.wallStyle[this.at(d.x, d.y)] = 0;
    this.doors.push(d);
    for (let dy = -clear.y; dy <= clear.y; dy++) for (let dx = -clear.x; dx <= clear.x; dx++) this.keepFree(d.x + dx, d.y + dy);
  };

  /** Escalera: tres escalones subiendo al norte desde (x, y) en la planta l, y su rellano arriba. */
  stair = (l: number, x: number, y: number): void => {
    for (let k = 0; k < 3; k++) this.set(x, y - k, Tile.Stairs, l);
    this.set(x, y - 3, Tile.StairUp, l);
    this.set(x, y - 3, Tile.Floor, l + 1);
    this.set(x, y - 2, Tile.StairDown, l + 1);
    this.set(x, y - 1, Tile.Void, l + 1);
    this.set(x, y, Tile.Void, l + 1);
    this.stairs.push({ l, x, y });
    for (let k = -1; k <= 4; k++) {
      for (let j = -1; j <= 1; j++) {
        this.keepFree(x + j, y - 3 + k, l);
        this.keepFree(x + j, y - 3 + k, l + 1);
      }
    }
    this.keepFree(x, y + 1, l);
    this.keepFree(x, y - 4, l + 1);
  };

  /** Tabique de (x0, y0) a (x1, y1) en la planta l, con huecos de paso (y su entorno libre). */
  innerWall = (l: number, x0: number, y0: number, x1: number, y1: number, gaps: Vec[], style: WallStyleId): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) if (!gaps.some((g) => g.x === x && g.y === y)) this.wall(x, y, style, l);
    }
    for (const g of gaps) for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) this.keepFree(g.x + j, g.y + k, l);
  };
}

/** Un edificio de las zonas de ciudad: su rectángulo, sus puertas y lo que hay dentro. */
export interface CityBlock {
  place: PlaceId;
  r: Rect;
  doors: Vec[];
  style: WallStyleId;
  inside: [LootKind, number][] | Interior;
  floors?: number;
  windows?: boolean;
}

/**
 * Las tres zonas de ciudad (comisaría, hospital y centro comercial) comparten el trazado:
 * dos calles de norte a sur y dos de oeste a este, con las entradas en las mismas esquinas.
 */
export function cityStreets(kit: MapKit): void {
  const { W, H } = kit;
  for (const a of [8, 60]) {
    kit.fill({ x0: a, y0: 0, x1: a + 3, y1: H - 1 }, Tile.Road);
    kit.fill({ x0: 0, y0: a, x1: W - 1, y1: a + 3 }, Tile.Road);
  }
  // Entradas al mapa por las calles: libres.
  for (let k = 0; k < 4; k++) {
    for (let a = 7; a <= 12; a++) {
      kit.keepFree(a, H - 1 - k);
      kit.keepFree(k, a);
    }
    for (let a = 59; a <= 64; a++) {
      kit.keepFree(a, k);
      kit.keepFree(W - 1 - k, a);
    }
  }
}

/** Lo que las zonas de ciudad tienen igual: por dónde llegan los zombies, las farolas y las entradas y salidas. */
export function cityEdges(W: number, H: number): Pick<MapDef, 'zombieSpawns' | 'lamps' | 'raid'> {
  const streets = (inset: number) => [
    { id: 'norte', label: 'Calle del norte', x: 61.5, y: inset },
    { id: 'sur', label: 'Calle del sur', x: 9.5, y: H - inset },
    { id: 'oeste', label: 'Calle del oeste', x: inset, y: 9.5 },
    { id: 'este', label: 'Calle del este', x: W - inset, y: 61.5 },
  ];
  return {
    zombieSpawns: [
      ...streets(0.5).map(({ x, y }) => ({ x, y })),
      { x: 9.5, y: 0.5 },
      { x: 61.5, y: H - 0.5 },
      { x: 0.5, y: 61.5 },
      { x: W - 0.5, y: 9.5 },
    ],
    lamps: [12, 59].flatMap((a) => [{ x: a, y: 20 }, { x: a, y: 44 }]).concat([12, 59].flatMap((a) => [{ x: 24, y: a }, { x: 48, y: a }])),
    raid: { entries: streets(2.5), edges: streets(1), carNear: { x: 36, y: 62 } },
  };
}
