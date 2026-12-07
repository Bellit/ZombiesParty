/** Tamaño de una casilla en pantalla (rombo 2:1, el clásico del pixel art isométrico). */
export const TILE_W = 64;
export const TILE_H = 32;

/** Coordenadas del mundo (casillas) a píxeles de pantalla. (x, y) es la esquina superior del rombo. */
export function toScreen(x: number, y: number): { x: number; y: number } {
  return { x: (x - y) * (TILE_W / 2), y: (x + y) * (TILE_H / 2) };
}

export function toWorld(sx: number, sy: number): { x: number; y: number } {
  const a = sx / (TILE_W / 2);
  const b = sy / (TILE_H / 2);
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** Orden de dibujado: lo que está más al sur (x + y mayor) se pinta delante. */
export function depthOf(x: number, y: number): number {
  return (x + y) * 10;
}
