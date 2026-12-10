import type { LootKind } from './types';

/**
 * Edificios por dentro, dibujados como texto: un plano por planta (la de la calle, primero).
 *   #  muro        D  puerta de la calle      .  suelo libre      ^  escalón de abajo de una
 *                                                                    escalera (sube 3 al norte)
 *   B  cama        R  armario                 N  librería
 *   K  encimera    S  cocina (fogones)        F  nevera            M  mesa de comedor
 *   T  váter       U  bañera                  W  lavabo
 *   A  sofá        V  tele                    P  planta            C  cofre (si lleva; si no, planta)
 *   O  cofre       H  estantería              X  máquina           Q  caja metálica
 *   E  escritorio  Z  caja registradora       Y  mesa con bancos (cafetería)
 *   J  banco de iglesia                       L  altar             G  coche (garaje, taller)
 *   u  mueble cualquiera                      I  vitrina de medicinas
 *   =  reja de celda (cerrada)  !  puerta de la armería (con llave)  g  armero  z  zombi encerrado
 *   b  escalera que baja al sótano  s  escalera que sube del sótano (se pasa de una a otra)
 * Los huecos de una casilla en un tabique son las puertas de dentro. En la escalera, el plano
 * de arriba tiene suelo donde llega (la casilla de encima del último escalón), y el hueco se
 * abre solo.
 */
export const HOUSE_MODELS: Record<string, string[]> = {
  // Dormitorio y baño arriba; cocina y salón abajo, juntos.
  a: [
    '#########',
    '#R.B#U.T#',
    '#N..#..W#',
    '#..C#...#',
    '##.###.##',
    '#K.....V#',
    '#S.F.AMP#',
    '####D####',
  ],
  // Cocina y salón a la izquierda; dormitorio y baño (con su puerta) a la derecha.
  b: [
    '#########',
    '#KSF#R.B#',
    '#.......#',
    '#.M.#.N.#',
    '#V..#####',
    '#A......#',
    '#C..#TUW#',
    '##D######',
  ],
  // Casa pequeña: dormitorio con aseo al fondo y cocina con salón delante.
  c: [
    '########',
    '#B.R#TW#',
    '#N.....#',
    '#...####',
    '#KS...A#',
    '#M..F.V#',
    '###D####',
  ],
};

/** Edificios de varias plantas o de un sitio concreto: un plano por planta. */
export const PLANS: Record<string, string[][]> = {
  // Casa de dos plantas: cocina y salón abajo (con la puerta al garaje a la izquierda),
  // dormitorios y baño arriba.
  casa2: [
    [
      '########',
      '#KSF.M.#',
      '#......#',
      '#......#',
      '#V.A...#',
      '.......#',
      '#P....^#',
      '#C.....#',
      '###D####',
    ],
    [
      '########',
      '#B.R#TU#',
      '#N..#.W#',
      '#......#',
      '#......#',
      '####.#.#',
      '#B...#.#',
      '#R....A#',
      '########',
    ],
  ],
  // Garaje de la casa: el coche, herramientas y la puerta a la casa (a la derecha).
  garaje: [
    [
      '#####',
      '#Q.H#',
      '#...#',
      '#...#',
      '#.G.#',
      '#....',
      '#...#',
      '#X..#',
      '#DDD#',
    ],
  ],
  // Tienda de la gasolinera: estanterías, la caja y una máquina.
  gasolinera: [
    [
      '#######',
      '#HH.XO#',
      '#.....#',
      '#H.H..#',
      '#Z.K..#',
      '##DD###',
    ],
  ],
  // Cafetería de carretera: cocina y aseo al fondo, barra y mesas con bancos delante.
  cafeteria: [
    [
      '#########',
      '#SKFK#WT#',
      '#....#..#',
      '#.####.##',
      '#.KKZ...#',
      '#.......#',
      '#Y.Y.Y.P#',
      '#.......#',
      '####D####',
    ],
  ],
  // Comisaría del pueblo: recepción a la entrada, despacho y armería al fondo.
  // Comisaría del pueblo, de acera a acera: recepción, despachos, armería (con llave), sala de
  // descanso, aseos, interrogatorios y la escalera que baja al sótano (b).
  comisaria: [
    [
      '#########DD#########',
      '#E.E.#P.......#g..Q#',
      '#H...#..ZKK...#g..O#',
      '#E.E..........#....#',
      '#H...#........#u..H#',
      '##.###P......P###!##',
      'D..................D',
      '###.####.###.####.##',
      '#E..M.#A.V#T.W#....#',
      '#.....#...#...#....#',
      '#H....#...#...#..b.#',
      '#....O#KSF#T.W#....#',
      '####################',
    ],
  ],
  // Sótano de la comisaría, aparte del pueblo y a oscuras: se llega por la escalera (s sube).
  // Sala de guardia, cuarto de pruebas y cuatro celdas con rejas; tres cerradas con zombies.
  calabozo: [
    [
      '####################',
      '#....#E..H#O.Q..QQ.#',
      '#.s..#....#........#',
      '#....#E...#H......H#',
      '##.####.####.#######',
      '#..................#',
      '#===#=.=#===#===#..#',
      '#z..#...#.z.#..z#..#',
      '#.BT#BT.#T.B#B.T#HQ#',
      '####################',
    ],
  ],
  // Supermercado: neveras al fondo, pasillos de estanterías y las cajas.
  super: [
    [
      '#############',
      '#FFFF.....QO#',
      '#...........#',
      '#.HHHH.HHHH.#',
      '#...........#',
      '#.HHHH.HHHH.#',
      '#...........#',
      '#ZK.......XX#',
      '#####DDD#####',
    ],
  ],
  // Iglesia: bancos a los dos lados del pasillo y el altar al fondo.
  iglesia: [
    [
      '####D####',
      '#P.....P#',
      '#JJ...JJ#',
      '#.......#',
      '#JJ...JJ#',
      '#.......#',
      '#JJ...JJ#',
      '#H..L..O#',
      '#########',
    ],
  ],
  // Taller mecánico: un coche a medio arreglar, máquinas y cajas.
  taller: [
    [
      '###DDD####',
      '#........#',
      '#..G.....#',
      '#.....X..#',
      '#........#',
      '#.....X..#',
      '#QH.O.H.Q#',
      '##########',
    ],
  ],
  // Granero: cajas, estanterías y aperos.
  granero: [
    [
      '#######',
      '#QQ.HH#',
      '#.....#',
      '#X...O#',
      '#u...u#',
      '###D###',
    ],
  ],
  // Bloque de pisos grande (tres plantas): portal con trastero y tiendecita; dos pisos en la
  // primera; ático con un dormitorio.
  pisos: [
    [
      '############',
      '#Q.Q.#H.H.K#',
      '#....#.....#',
      '#....#.....#',
      '#....#.Z...#',
      '#....###.###',
      'D.^........#',
      '#..........#',
      '#u.P....P.u#',
      '#####DD#####',
    ],
    [
      '############',
      '#.BR..#B.RN#',
      '#..........#',
      '#.....#V...#',
      '#..AV.#....#',
      '#.....#....#',
      '#.....#....#',
      '#..KSF...^A#',
      '#T.WMM#S..F#',
      '############',
    ],
    [
      '############',
      '#N.....B.R.#',
      '#..........#',
      '#.A.V......#',
      '#..........#',
      '###.##.....#',
      '#B..R#.....#',
      '#....#.^...#',
      '#O.N.#..C..#',
      '############',
    ],
    // Azotea: aparatos del aire, cajas y algún tiesto.
    [
      '############',
      '#X.X.......#',
      '#..........#',
      '#..........#',
      '#..........#',
      '#..........#',
      '#.....Q....#',
      '#P.........#',
      '#Q..O.....P#',
      '############',
    ],
  ],
  // Bloque estrecho de dos plantas: tienda en el portal y un piso arriba.
  bloqueB: [
    [
      '###D####',
      '#......#',
      '#H.....#',
      '#H.....#',
      '#.....^#',
      '#ZK....#',
      '########',
    ],
    [
      '########',
      '#.BRW..#',
      '#.N.V..#',
      '#...A..#',
      '#^.....#',
      '#..KSFT#',
      '########',
    ],
    [
      '########',
      '#.....X#',
      '#......#',
      '#......#',
      '#....Q.#',
      '#....PO#',
      '########',
    ],
  ],
  // Bloque alto de tres plantas: portal y dos pisos, uno encima de otro.
  bloqueC: [
    [
      '########',
      '#......#',
      '#H.....#',
      '#u.....#',
      '#P....^#',
      '#......#',
      '###D####',
    ],
    [
      '########',
      '#......#',
      '#..BR..#',
      '#..N...#',
      '#^.....#',
      '#..KSFT#',
      '########',
    ],
    [
      '########',
      '#......#',
      '#..R.B.#',
      '#.V..A.#',
      '#.....^#',
      '#PKSF..#',
      '########',
    ],
    [
      '########',
      '#X.....#',
      '#......#',
      '#......#',
      '#Q.....#',
      '#P..O..#',
      '########',
    ],
  ],
};

export const HOUSE_FURNITURE: Record<string, LootKind> = {
  B: 'bed',
  R: 'wardrobe',
  N: 'bookshelf',
  K: 'counter',
  S: 'stove',
  F: 'fridge',
  M: 'diningTable',
  T: 'toilet',
  U: 'bathtub',
  W: 'washbasin',
  A: 'sofa',
  V: 'tv',
  P: 'plant',
  C: 'plant',
  O: 'chest',
  H: 'shelf',
  X: 'machine',
  Q: 'metalCrate',
  E: 'desk',
  '=': 'cellBars',
  '!': 'armoryDoor',
  g: 'gunRack',
  Z: 'register',
  Y: 'booth',
  J: 'pew',
  L: 'altar',
  G: 'car',
  u: 'furniture',
  I: 'medCabinet',
};

/**
 * Plano de una casa ya colocado: flipY pone la puerta arriba (casas al sur de su calle) y
 * mirror le da la vuelta de izquierda a derecha.
 */
export function houseRows(model: string, flipY: boolean, mirror: boolean): string[] {
  let rows = [...HOUSE_MODELS[model]];
  if (flipY) rows = rows.reverse();
  if (mirror) rows = rows.map((r) => [...r].reverse().join(''));
  return rows;
}

/** Plano dado la vuelta de izquierda a derecha (las escaleras siguen subiendo al norte). */
export function mirrorPlan(floors: string[][]): string[][] {
  return floors.map((rows) => rows.map((r) => [...r].reverse().join('')));
}

/** Casilla de un plano ya colocado. */
export interface PlanCell {
  x: number;
  y: number;
  l: number;
  ch: string;
}

/** Todas las casillas de un plano puesto en (x0, y0) (los espacios no son del edificio). */
export function planCells(floors: string[][], x0: number, y0: number): PlanCell[] {
  const out: PlanCell[] = [];
  floors.forEach((rows, l) => rows.forEach((r, y) => [...r].forEach((ch, x) => ch !== ' ' && out.push({ x: x0 + x, y: y0 + y, l, ch }))));
  return out;
}

/** Muebles de un plano: la C es cofre mientras queden (chests), si no, planta. */
export function planFurniture(cells: PlanCell[], chests: number): { x: number; y: number; l: number; kind: LootKind }[] {
  const out: { x: number; y: number; l: number; kind: LootKind }[] = [];
  for (const c of cells) {
    let kind = HOUSE_FURNITURE[c.ch];
    if (!kind) continue;
    if (c.ch === 'C' && chests > 0) {
      kind = 'chest';
      chests--;
    }
    out.push({ x: c.x, y: c.y, l: c.l, kind });
  }
  return out;
}
