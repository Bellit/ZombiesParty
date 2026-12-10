import Phaser from 'phaser';
import { OUTLINE, px, shade, type G } from './pixel';

export interface Colors {
  top: number;
  left: number;
  right: number;
}

/** Colores de un prisma a partir de uno base: arriba claro, sur medio, este oscuro. */
export function tones(base: number): Colors {
  return { top: shade(base, 1.12), left: base, right: shade(base, 0.8) };
}

/**
 * Dibuja volúmenes isométricos dentro de una textura. (u, v) son coordenadas de
 * casilla (0..1 es la casilla, se puede salir un poco) y z la altura en píxeles.
 * (ox, oy) es dónde cae la esquina norte (u = v = 0, z = 0) menos H en y.
 * Se ven las caras de arriba, sur (+v, a la izquierda) y este (+u, a la derecha).
 */
export class IsoPainter {
  constructor(
    readonly g: G,
    readonly H: number,
    readonly ox = 32,
    readonly oy = 0,
  ) {}

  p(u: number, v: number, z: number): Phaser.Math.Vector2 {
    return new Phaser.Math.Vector2(this.ox + (u - v) * 32, this.oy + this.H + (u + v) * 16 - z);
  }

  poly(points: [number, number, number][], color: number, alpha = 1): void {
    this.g.fillStyle(color, alpha);
    this.g.fillPoints(
      points.map(([u, v, z]) => this.p(u, v, z)),
      true,
    );
  }

  line(a: [number, number, number], b: [number, number, number], color: number, width = 1): void {
    const pa = this.p(...a);
    const pb = this.p(...b);
    this.g.lineStyle(width, color, 1);
    this.g.lineBetween(pa.x, pa.y, pb.x, pb.y);
  }

  prism(u0: number, v0: number, u1: number, v1: number, h: number, c: Colors, z0 = 0, edges = true): void {
    const zt = z0 + h;
    this.poly([[u1, v0, z0], [u1, v1, z0], [u1, v1, zt], [u1, v0, zt]], c.right);
    this.poly([[u0, v1, z0], [u1, v1, z0], [u1, v1, zt], [u0, v1, zt]], c.left);
    this.poly([[u0, v0, zt], [u1, v0, zt], [u1, v1, zt], [u0, v1, zt]], c.top);
    if (!edges) return;
    // Filos de luz finos (medio píxel: a doble resolución se ven).
    this.line([u0, v1, zt], [u1, v1, zt], shade(c.top, 1.22), 0.5);
    this.line([u1, v0, zt], [u1, v1, zt], shade(c.top, 1.22), 0.5);
    this.line([u0, v1, z0], [u1, v1, z0], OUTLINE);
    this.line([u1, v0, z0], [u1, v1, z0], OUTLINE);
    this.line([u0, v1, z0], [u0, v1, zt], shade(c.left, 0.8), 0.5);
    this.line([u1, v1, z0], [u1, v1, zt], shade(c.left, 1.12), 0.5);
  }

  /** Rectángulo sobre la cara sur (plano v) de un prisma: u0..u1, z0..z1. */
  south(v: number, u0: number, u1: number, z0: number, z1: number, color: number): void {
    this.poly([[u0, v, z0], [u1, v, z0], [u1, v, z1], [u0, v, z1]], color);
  }

  /** Rectángulo sobre la cara este (plano u) de un prisma: v0..v1, z0..z1. */
  east(u: number, v0: number, v1: number, z0: number, z1: number, color: number): void {
    this.poly([[u, v0, z0], [u, v1, z0], [u, v1, z1], [u, v0, z1]], color);
  }

  /** Línea horizontal sobre las caras sur y este de un prisma, a la altura z. */
  stripe(u0: number, v0: number, u1: number, v1: number, z: number, left: number, right: number): void {
    this.line([u0, v1, z], [u1, v1, z], left);
    this.line([u1, v0, z], [u1, v1, z], right);
  }

  dot(u: number, v: number, z: number, color: number, size = 2): void {
    const q = this.p(u, v, z);
    px(this.g, Math.round(q.x), Math.round(q.y), size, size, color);
  }

  /** Sombra suave en el suelo bajo un rectángulo. */
  shadow(u0: number, v0: number, u1: number, v1: number, alpha = 0.22): void {
    this.poly([[u0, v0, 0], [u1, v0, 0], [u1, v1, 0], [u0, v1, 0]], 0x000000, alpha);
  }
}

/**
 * Lienzo amplio para objetos que pueden salirse un poco de su casilla (un
 * autobús): 96 px de ancho y H + 80 de alto, con la casilla centrada.
 */
export const PROP_W = 96;
export function propPainter(g: G, H: number): IsoPainter {
  return new IsoPainter(g, H, PROP_W / 2, 24);
}
export function propSize(H: number): { w: number; h: number } {
  return { w: PROP_W, h: H + 24 + 72 };
}
/** Origen para que el centro de la casilla quede en la posición del objeto. */
export function propOrigin(H: number): { x: number; y: number } {
  return { x: 0.5, y: (24 + H + 16) / propSize(H).h };
}
