import { HOUSE_FURNITURE } from './houses';
import type { Rect } from './map';
import { Tile, type LootKind, type Vec } from './types';

/**
 * Interiores hechos a medida para los edificios de las zonas que se repiten (tiendas, pisos,
 * oficinas, almacenes...): se dibujan como un plano de texto (las letras de houses.ts) con la
 * puerta abajo y luego se giran hacia donde esté la puerta de verdad.
 */
export type Interior = 'shop' | 'pharmacy' | 'flat' | 'office' | 'store';

type Grid = string[][];

/** Plano con la puerta abajo: w columnas y h filas (muros incluidos); door, columnas de la puerta. */
function blank(w: number, h: number, door: number[]): Grid {
  const g: Grid = [];
  for (let y = 0; y < h; y++) {
    g.push([]);
    for (let x = 0; x < w; x++) g[y].push(x === 0 || y === 0 || x === w - 1 || y === h - 1 ? '#' : '.');
  }
  for (const x of door) g[h - 1][x] = 'D';
  return g;
}

/** Pone una letra si la casilla está libre y no es la entrada (delante de una puerta). */
function put(g: Grid, door: number[], x: number, y: number, ch: string): boolean {
  const h = g.length;
  if (y <= 0 || y >= h - 1 || x <= 0 || x >= g[0].length - 1 || g[y][x] !== '.') return false;
  if (y === h - 2 && door.includes(x)) return false;
  g[y][x] = ch;
  return true;
}

/** Tienda (o farmacia): estanterías contra el fondo, pasillos y la caja junto a la entrada. */
function shop(w: number, h: number, door: number[], back: string): Grid {
  const g = blank(w, h, door);
  const aisle = new Set(door);
  for (let x = 1; x < w - 1; x++) if (!aisle.has(x)) put(g, door, x, 1, x === w - 2 ? 'O' : back);
  // Filas de estanterías con un pasillo delante y detrás; los lados y la puerta, libres.
  for (let y = 3; y <= h - 4; y += 2) for (let x = 2; x < w - 2; x++) if (!aisle.has(x)) put(g, door, x, y, 'H');
  put(g, door, 1, h - 2, 'Z') || put(g, door, w - 2, h - 2, 'Z');
  return g;
}

/** Piso: dormitorio al fondo (con baño si cabe), cocina y salón delante. */
function flat(w: number, h: number, door: number[]): Grid {
  const g = blank(w, h, door);
  const D = h - 2;
  if (D < 5) {
    // Estudio: todo en una pieza, contra el fondo; delante, libre.
    ['B', 'R', '.', 'K', 'S', 'F'].forEach((ch, k) => ch !== '.' && put(g, door, 1 + k, 1, ch));
    put(g, door, w - 2, h - 2, 'V');
    put(g, door, 1, h - 2, 'O');
    return g;
  }
  const gap = door[0];
  const p = 1 + Math.floor(D / 2);
  for (let x = 1; x < w - 1; x++) if (x !== gap) g[p][x] = '#';
  // El paso del tabique, libre por los dos lados (',' se vuelve suelo al final).
  g[p - 1][gap] = ',';
  g[p + 1][gap] = ',';
  // Fondo: dormitorio y, si sobra sitio a la derecha, un baño con su puerta.
  const bath = w - 2 >= 9 && gap < w - 6;
  if (bath) {
    const wx = w - 5;
    for (let y = 1; y < p; y++) g[y][wx] = y === p - 1 ? ',' : '#';
    put(g, door, w - 4, 1, 'T');
    put(g, door, w - 3, 1, 'U');
    put(g, door, w - 2, 1, 'W');
  }
  put(g, door, 1, 1, 'B');
  put(g, door, 3, 1, 'R');
  put(g, door, bath ? w - 6 : w - 2, 1, 'N');
  put(g, door, 1, p - 1, 'O');
  // Delante, contra el tabique: cocina y tele (saltando el paso); el resto, libre para llegar.
  let x = 1;
  for (const ch of ['K', 'S', 'F', 'V']) {
    while (x < w - 1 && g[p + 1][x] !== '.') x++;
    put(g, door, x++, p + 1, ch);
  }
  // Si el salón es hondo, un sofá en la esquina de delante (que no tape nada).
  if (h - 2 > p + 2) put(g, door, w - 2, h - 2, 'A');
  for (const r of g) for (let k = 0; k < r.length; k++) if (r[k] === ',') r[k] = '.';
  return g;
}

/** Oficina: despacho al fondo y mesas con pantallas delante. */
function office(w: number, h: number, door: number[]): Grid {
  const g = blank(w, h, door);
  const gap = door[0];
  const p = Math.max(3, Math.floor((h - 1) / 3));
  for (let x = 1; x < w - 1; x++) if (x !== gap) g[p][x] = '#';
  put(g, door, 2, 1, 'E');
  put(g, door, w - 2, 1, 'N');
  put(g, door, 1, 1, 'O');
  put(g, door, w - 3, 1, 'P');
  for (let y = p + 2; y <= h - 3; y += 2) for (let x = 2; x < w - 2; x += 2) if (x !== gap) put(g, door, x, y, 'E');
  put(g, door, 1, p + 1, 'H');
  put(g, door, w - 2, p + 1, 'X');
  put(g, door, w - 2, h - 2, 'P');
  return g;
}

/** Almacén, cobertizo o establo: cajas, estanterías y máquinas contra las paredes. */
function store(w: number, h: number, door: number[]): Grid {
  const g = blank(w, h, door);
  const row = ['Q', 'H', 'O', 'X', 'Q', 'H', 'Q', 'X'];
  let k = 0;
  for (let x = 1; x < w - 1; x++) if (!door.includes(x)) put(g, door, x, 1, row[k++ % row.length]);
  // Por los lados, cada dos casillas (para poder llegar a todo).
  for (let y = 3; y <= h - 3; y += 2) {
    put(g, door, 1, y, y % 4 === 1 ? 'H' : 'Q');
    put(g, door, w - 2, y, y % 4 === 1 ? 'Q' : 'u');
  }
  return g;
}

const MAKE: Record<Interior, (w: number, h: number, door: number[]) => Grid> = {
  shop: (w, h, d) => shop(w, h, d, 'H'),
  pharmacy: (w, h, d) => shop(w, h, d, 'I'),
  flat,
  office,
  store,
};

/** Lo que hace falta del mapa para amueblar un edificio. */
export interface FurnishTarget {
  W: number;
  tiles: Uint8Array;
  wallStyle: Uint8Array;
  objects: { x: number; y: number; l: number; kind: LootKind }[];
  taken: Set<number>;
}

/**
 * Amuebla la planta de la calle de un edificio ya levantado (muro alrededor y puertas): levanta
 * los tabiques y pone cada mueble en su sitio. El plano se hace con la puerta de doors[0] abajo.
 */
export function furnish(t: FurnishTarget, kind: Interior, r: Rect, doors: Vec[], style: number, chests = 1): void {
  const w = r.x1 - r.x0 + 1;
  const h = r.y1 - r.y0 + 1;
  const d = doors[0];
  const side = d.y === r.y1 ? 'S' : d.y === r.y0 ? 'N' : d.x === r.x0 ? 'W' : 'E';
  const vertical = side === 'S' || side === 'N';
  const cw = vertical ? w : h;
  const ch = vertical ? h : w;
  // De la casilla del plano (con la puerta abajo) a la del mapa.
  const real = (cx: number, cy: number): Vec =>
    side === 'S' ? { x: r.x0 + cx, y: r.y0 + cy }
    : side === 'N' ? { x: r.x0 + cx, y: r.y1 - cy }
    : side === 'W' ? { x: r.x1 - cy, y: r.y0 + cx }
    : { x: r.x0 + cy, y: r.y0 + cx };
  const toCanon = (v: Vec) => (vertical ? v.x - r.x0 : v.y - r.y0);
  const sameSide = doors.filter((v) => (vertical ? v.y === d.y : v.x === d.x));
  const g = MAKE[kind](cw, ch, sameSide.map(toCanon));
  // Las otras puertas: su casilla de dentro, libre (y sin tabique).
  const inner = new Set<string>();
  for (const v of doors) {
    const ix = v.x === r.x0 ? v.x + 1 : v.x === r.x1 ? v.x - 1 : v.x;
    const iy = v.y === r.y0 ? v.y + 1 : v.y === r.y1 ? v.y - 1 : v.y;
    inner.add(`${ix},${iy}`);
  }
  for (let cy = 1; cy < ch - 1; cy++) {
    for (let cx = 1; cx < cw - 1; cx++) {
      const { x, y } = real(cx, cy);
      const i = y * t.W + x;
      let c = g[cy][cx];
      if (inner.has(`${x},${y}`)) c = '.';
      if (c === '#') {
        if (t.taken.has(i)) continue;
        t.tiles[i] = Tile.Wall;
        t.wallStyle[i] = style;
        continue;
      }
      let kind = HOUSE_FURNITURE[c];
      if (!kind || t.taken.has(i)) continue;
      if (kind === 'chest' && chests-- <= 0) kind = 'plant';
      t.taken.add(i);
      t.objects.push({ x, y, l: 0, kind });
    }
  }
}
