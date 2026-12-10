/**
 * El hospital: quinta zona. En el centro, el hospital (tres plantas): abajo
 * urgencias (oeste), el vestíbulo con la recepción y la farmacia (este); en la
 * primera, habitaciones a los dos lados de un pasillo; en la segunda, los
 * quirófanos, donde está el jefe. Detrás, el aparcamiento de ambulancias y el
 * sótano (depósito y generador), sin ventanas y a oscuras: se entra por la rampa
 * o por la puerta que da al hospital. Alrededor, calles con tiendas y pisos.
 */
import { LEVELS, type MapDef, type PlaceDef, type Rect, WallStyle, type WallStyleId } from './map';
import { type CityBlock as Block, cityEdges, cityStreets, MapKit } from './map-kit';
import { furnish, type Interior } from './interiors';
import { Rng } from './rng';
import { type LootKind, Tile, type Vec } from './types';

const SHOP: Interior = 'shop';
const FLATS: Interior = 'flat';
const FLATS_SMALL: Interior = 'flat';
const PHARMACY: Interior = 'pharmacy';

export function buildHospitalMap(): MapDef {
  const W = 72;
  const H = 72;
  const rng = new Rng(5521);
  const kit = new MapKit(W, H, Tile.Sidewalk, rng);
  const { tiles, wallStyle, objects, taken, stairs, doors, get, fill, place, scatterIn, stair } = kit;

  // ---- Calles alrededor de la manzana del hospital.
  cityStreets(kit);
  // Jardines delante y a los lados; detrás, el aparcamiento de ambulancias.
  fill({ x0: 12, y0: 12, x1: 59, y1: 13 }, Tile.Grass);
  fill({ x0: 12, y0: 14, x1: 14, y1: 34 }, Tile.Grass);
  fill({ x0: 57, y0: 14, x1: 59, y1: 34 }, Tile.Grass);
  const parking: Rect = { x0: 13, y0: 36, x1: 58, y1: 57 };
  fill(parking, Tile.Asphalt);

  const hospital: Rect = { x0: 16, y0: 14, x1: 55, y1: 33 };
  const urgencias: Rect = { x0: 16, y0: 14, x1: 28, y1: 33 };
  const farmacia: Rect = { x0: 44, y0: 14, x1: 55, y1: 33 };
  const vestibulo: Rect = { x0: 28, y0: 14, x1: 44, y1: 33 };
  const sotano: Rect = { x0: 29, y0: 38, x1: 45, y1: 50 };

  const blocks: Block[] = [
    {
      place: 'hospitalCentral',
      r: hospital,
      // Entrada principal al norte, puerta trasera al sur, la de urgencias al oeste y la de la farmacia al este.
      doors: [{ x: 35, y: 14 }, { x: 36, y: 14 }, { x: 36, y: 33 }, { x: 37, y: 33 }, { x: 16, y: 24 }, { x: 16, y: 25 }, { x: 55, y: 27 }],
      style: WallStyle.Hospital,
      inside: [],
      floors: 3,
    },
    // El sótano: sin ventanas; la rampa al sur y una puerta al norte, frente a la trasera del hospital.
    { place: 'sotano', r: sotano, doors: [{ x: 37, y: 38 }, { x: 36, y: 50 }, { x: 37, y: 50 }], style: WallStyle.Metal, inside: [], windows: false },
    // Norte.
    { place: 'tiendas', r: { x0: 0, y0: 0, x1: 6, y1: 6 }, doors: [{ x: 3, y: 6 }], style: WallStyle.Shop, inside: PHARMACY },
    { place: 'tiendas', r: { x0: 13, y0: 1, x1: 20, y1: 6 }, doors: [{ x: 16, y: 6 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 24, y0: 0, x1: 33, y1: 6 }, doors: [{ x: 28, y: 6 }, { x: 29, y: 6 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 37, y0: 1, x1: 44, y1: 6 }, doors: [{ x: 40, y: 6 }], style: WallStyle.Shop, inside: PHARMACY },
    { place: 'bloques', r: { x0: 47, y0: 0, x1: 56, y1: 6 }, doors: [{ x: 51, y: 6 }, { x: 52, y: 6 }], style: WallStyle.Brick, inside: FLATS },
    { place: 'tiendas', r: { x0: 65, y0: 0, x1: 71, y1: 6 }, doors: [{ x: 67, y: 6 }], style: WallStyle.Market, inside: SHOP },
    // Sur.
    { place: 'bloques', r: { x0: 0, y0: 65, x1: 6, y1: 71 }, doors: [{ x: 3, y: 65 }], style: WallStyle.Flats, inside: FLATS_SMALL },
    { place: 'tiendas', r: { x0: 14, y0: 65, x1: 21, y1: 70 }, doors: [{ x: 17, y: 65 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 25, y0: 65, x1: 36, y1: 71 }, doors: [{ x: 30, y: 65 }, { x: 31, y: 65 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 40, y0: 65, x1: 47, y1: 70 }, doors: [{ x: 43, y: 65 }], style: WallStyle.Shop, inside: PHARMACY },
    { place: 'bloques', r: { x0: 50, y0: 65, x1: 57, y1: 71 }, doors: [{ x: 53, y: 65 }], style: WallStyle.Brick, inside: FLATS_SMALL },
    { place: 'bloques', r: { x0: 65, y0: 65, x1: 71, y1: 71 }, doors: [{ x: 68, y: 65 }], style: WallStyle.Flats, inside: FLATS_SMALL },
    // Oeste.
    { place: 'bloques', r: { x0: 0, y0: 14, x1: 6, y1: 24 }, doors: [{ x: 6, y: 18 }, { x: 6, y: 19 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 1, y0: 28, x1: 6, y1: 35 }, doors: [{ x: 6, y: 31 }], style: WallStyle.Market, inside: SHOP },
    { place: 'bloques', r: { x0: 0, y0: 40, x1: 6, y1: 48 }, doors: [{ x: 6, y: 44 }], style: WallStyle.Brick, inside: FLATS },
    { place: 'tiendas', r: { x0: 1, y0: 51, x1: 6, y1: 58 }, doors: [{ x: 6, y: 54 }], style: WallStyle.Shop, inside: PHARMACY },
    // Este.
    { place: 'tiendas', r: { x0: 65, y0: 14, x1: 70, y1: 21 }, doors: [{ x: 65, y: 17 }], style: WallStyle.Shop, inside: SHOP },
    { place: 'bloques', r: { x0: 65, y0: 25, x1: 71, y1: 35 }, doors: [{ x: 65, y: 29 }, { x: 65, y: 30 }], style: WallStyle.Flats, inside: FLATS },
    { place: 'tiendas', r: { x0: 65, y0: 39, x1: 70, y1: 46 }, doors: [{ x: 65, y: 42 }], style: WallStyle.Market, inside: PHARMACY },
    { place: 'bloques', r: { x0: 65, y0: 50, x1: 71, y1: 57 }, doors: [{ x: 65, y: 53 }], style: WallStyle.Brick, inside: FLATS },
  ];

  for (const b of blocks) kit.building(b, { x: 2, y: 2 });

  // ---- Interior del hospital.
  const innerWall = (l: number, x0: number, y0: number, x1: number, y1: number, gaps: Vec[], style: WallStyleId = WallStyle.Hospital) =>
    kit.innerWall(l, x0, y0, x1, y1, gaps, style);

  // Planta baja: urgencias al oeste (boxes al norte), vestíbulo en medio, farmacia al este.
  innerWall(0, 28, 15, 28, 32, [{ x: 28, y: 22 }, { x: 28, y: 23 }, { x: 28, y: 29 }]);
  innerWall(0, 17, 20, 27, 20, [{ x: 20, y: 20 }, { x: 25, y: 20 }]);
  innerWall(0, 22, 15, 22, 19, []);
  innerWall(0, 44, 15, 44, 32, [{ x: 44, y: 19 }, { x: 44, y: 20 }, { x: 44, y: 28 }]);
  innerWall(0, 45, 24, 54, 24, [{ x: 49, y: 24 }]);
  stair(0, 31, 32);
  // Primera planta: habitaciones al norte y al sur de un pasillo.
  innerWall(1, 17, 21, 54, 21, [{ x: 19, y: 21 }, { x: 24, y: 21 }, { x: 29, y: 21 }, { x: 34, y: 21 }, { x: 39, y: 21 }, { x: 44, y: 21 }, { x: 49, y: 21 }, { x: 53, y: 21 }]);
  for (const x of [22, 27, 32, 37, 42, 47, 51]) innerWall(1, x, 15, x, 20, []);
  innerWall(1, 17, 26, 54, 26, [{ x: 19, y: 26 }, { x: 24, y: 26 }, { x: 31, y: 26 }, { x: 41, y: 26 }, { x: 48, y: 26 }, { x: 53, y: 26 }]);
  for (const x of [22, 27, 36, 46, 51]) innerWall(1, x, 27, x, 32, []);
  stair(1, 41, 32);
  // Segunda planta: dos quirófanos al oeste, el pasillo en medio, otro quirófano y el almacén al este.
  innerWall(2, 29, 15, 29, 32, [{ x: 29, y: 18 }, { x: 29, y: 28 }]);
  innerWall(2, 17, 23, 28, 23, []);
  innerWall(2, 46, 15, 46, 32, [{ x: 46, y: 18 }, { x: 46, y: 28 }]);
  innerWall(2, 47, 23, 54, 23, []);
  // Sótano: el depósito al oeste, el cuarto del generador al este.
  innerWall(0, 37, 39, 37, 49, [{ x: 37, y: 44 }, { x: 37, y: 45 }]);



  // ---- Planta baja.
  // Urgencias: boxes con camilla al norte; abajo, camillas en fila, vitrinas y taquillas.
  for (const x of [18, 24]) {
    place(x, 16, 'hospitalBed');
    place(x + 2, 18, 'medCabinet');
  }
  for (let y = 22; y <= 31; y += 3) place(18, y, 'hospitalBed');
  for (let y = 22; y <= 31; y += 4) place(26, y, 'hospitalBed');
  place(22, 31, 'medCabinet');
  place(22, 29, 'wardrobe');
  // Vestíbulo: mostrador, bancos, máquinas de café y la tele de la sala de espera.
  for (let x = 32; x <= 40; x++) if (x !== 35 && x !== 36) place(x, 19, 'furniture');
  for (const x of [30, 33, 39, 42]) place(x, 23, 'sofa');
  place(42, 16, 'machine');
  place(30, 16, 'machine');
  place(40, 26, 'tv');
  // Farmacia: estanterías al norte y vitrinas al sur.
  for (const y of [16, 18, 20]) for (const x of [47, 51]) place(x, y, 'shelf');
  for (const x of [46, 48, 50, 52, 54]) place(x, 30, 'medCabinet');
  place(53, 26, 'chest');

  // ---- Primera planta: una o dos camas por habitación, con su mueble.
  const roomsN: Rect[] = [];
  const xsN = [16, 22, 27, 32, 37, 42, 47, 51, 55];
  for (let i = 0; i + 1 < xsN.length; i++) roomsN.push({ x0: xsN[i], y0: 14, x1: xsN[i + 1], y1: 21 });
  const roomsS: Rect[] = [];
  const xsS = [16, 22, 27, 36, 46, 51, 55];
  for (let i = 0; i + 1 < xsS.length; i++) roomsS.push({ x0: xsS[i], y0: 26, x1: xsS[i + 1], y1: 33 });
  for (const r of [...roomsN, ...roomsS]) {
    scatterIn(r, 'hospitalBed', r.x1 - r.x0 > 5 ? 2 : 1, 1);
    scatterIn(r, rng.pick<LootKind>(['furniture', 'wardrobe', 'tv', 'medCabinet']), 1, 1);
  }
  // En el pasillo, carros y sillas.
  for (const x of [21, 33, 46]) place(x, 23, 'furniture', 1);

  // ---- Segunda planta: quirófanos.
  for (const r of [
    { x0: 16, y0: 14, x1: 29, y1: 23 },
    { x0: 16, y0: 23, x1: 29, y1: 33 },
    { x0: 46, y0: 14, x1: 55, y1: 23 },
  ]) {
    const cx = Math.floor((r.x0 + r.x1) / 2);
    const cy = Math.floor((r.y0 + r.y1) / 2);
    place(cx, cy, 'hospitalBed', 2);
    place(cx + 2, cy - 2, 'machine', 2);
    scatterIn(r, 'medCabinet', 2, 2);
  }
  // El almacén de quirófano (sureste): estanterías y vitrinas llenas.
  for (const x of [48, 50, 52, 54]) place(x, 25, 'shelf', 2);
  for (const x of [48, 51, 54]) place(x, 31, 'medCabinet', 2);
  place(53, 28, 'chest', 2);
  // Pasillo de quirófanos: camillas abandonadas.
  for (const [x, y] of [[33, 17], [38, 21], [34, 27]]) place(x, y, 'hospitalBed', 2);

  // ---- Sótano: el depósito (camillas) y el cuarto del generador (máquinas, cajas, bidones).
  for (let y = 40; y <= 48; y += 2) for (const x of [31, 34]) place(x, y, 'hospitalBed');
  place(41, 40, 'machine');
  place(43, 40, 'machine');
  for (const [x, y] of [[39, 47], [43, 47], [41, 43]]) place(x, y, 'metalCrate');
  for (const [x, y] of [[44, 43], [44, 45]]) place(x, y, 'barrel');
  place(39, 40, 'shelf');
  place(40, 48, 'chest');

  // ---- Tiendas y pisos de alrededor.
  // Tiendas y pisos: amueblados con su plano; lo demás, repartido.
  for (const b of blocks) {
    if (typeof b.inside === 'string') furnish({ W, tiles, wallStyle, objects, taken }, b.inside, b.r, b.doors, b.style);
    else for (const [kind, n] of b.inside) scatterIn(b.r, kind, n);
  }

  // ---- Aparcamiento: valla con dos verjas, ambulancias en fila, coches y cajas.
  for (let x = parking.x0; x <= parking.x1; x++) {
    if (x < 34 || x > 40) place(x, parking.y1, 'fence');
  }
  for (let y = parking.y0; y < parking.y1; y++) {
    if (y < 44 || y > 48) place(parking.x0, y, 'fence');
    place(parking.x1, y, 'fence');
  }
  for (let x = 16; x <= 26; x += 3) place(x, 41, 'ambulance');
  for (const [x, y] of [[49, 41], [53, 41], [19, 52], [50, 53]]) place(x, y, 'ambulance');
  for (const [x, y] of [[48, 48], [52, 48], [24, 47], [55, 52]]) place(x, y, 'car');
  for (const [x, y] of [[27, 54], [28, 54], [46, 55], [47, 55], [21, 46]]) place(x, y, 'crate');
  scatterIn({ x0: 13, y0: 36, x1: 28, y1: 57 }, 'medCabinet', 1);

  // ---- Calles: coches, autobuses, ambulancias y motos.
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
  for (const [x, y] of [[24, 9], [46, 62], [9, 46]]) place(x, y, 'bus');
  for (const [x, y] of [[36, 10], [10, 28], [62, 40]]) place(x, y, 'ambulance');
  for (let n = 0, g = 0; n < 7 && g < 400; g++) {
    const c = rng.pick(roadCells);
    if (place(c.x, c.y, 'moto')) n++;
  }
  // Árboles en los jardines, cajas y chatarra por las aceras.
  for (let n = 0, g = 0; n < 12 && g < 400; g++) {
    const x = rng.int(12, 59);
    const y = rng.int(12, 34);
    if (get(x, y) === Tile.Grass && place(x, y, rng.next() < 0.6 ? 'tree' : 'bush')) n++;
  }
  for (const [kind, count] of [['crate', 14], ['scrap', 8]] as [LootKind, number][]) {
    for (let n = 0, g = 0; n < count && g < 600; g++) {
      const x = rng.int(1, W - 2);
      const y = rng.int(1, H - 2);
      if (get(x, y) === Tile.Sidewalk && place(x, y, kind)) n++;
    }
  }

  const places: PlaceDef[] = [
    ...blocks.map((b) => ({ id: b.place, r: b.r, floors: b.floors ?? 1 })),
    { id: 'urgencias', r: urgencias, floors: 1 },
    { id: 'farmacia', r: farmacia, floors: 1 },
    { id: 'vestibulo', r: vestibulo, floors: 1 },
    { id: 'habitaciones', r: hospital, floors: 2 },
    { id: 'quirofanos', r: hospital, floors: 3 },
    { id: 'aparcamiento', r: parking, floors: 1 },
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
    dark: [sotano],
    wanderSpots: [
      { x: 35.5, y: 12.5 },
      { x: 22.5, y: 26.5 },
      { x: 36.5, y: 24.5 },
      { x: 49.5, y: 28.5 },
      { x: 25.5, y: 45.5 },
      { x: 50.5, y: 45.5 },
      { x: 37.5, y: 53.5 },
      { x: 10.5, y: 35.5 },
      { x: 62.5, y: 30.5 },
      { x: 30.5, y: 62.5 },
    ],
    ...cityEdges(W, H),
  };
}
