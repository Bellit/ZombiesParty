import type { LootKind } from './types';

/**
 * Casas por dentro, dibujadas como texto (la puerta de la calle, abajo):
 *   #  muro        D  puerta de la calle      .  suelo libre
 *   B  cama        R  armario                 N  librería
 *   K  encimera    S  cocina (fogones)        F  nevera       M  mesa de comedor
 *   T  váter       U  bañera                  W  lavabo
 *   A  sofá        V  tele                    P  planta       C  cofre (si la casa lleva; si no, planta)
 * Los huecos de una casilla en un tabique son las puertas de dentro.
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
