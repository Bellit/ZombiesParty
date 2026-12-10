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
  if (orienting) {
    const P = new OrientPainter(g, H, PROP_W / 2, 24, orienting.o, orienting.wall);
    orienting.made.push(P);
    return P;
  }
  return new IsoPainter(g, H, PROP_W / 2, 24);
}

let orienting: { o: Orient; wall: boolean; made: OrientPainter[] } | null = null;

/** Dibuja un mueble girado (o) y, con wall, pegado al muro que tiene detrás. */
export function drawOriented(o: Orient, wall: boolean, draw: () => void): void {
  orienting = { o, wall, made: [] };
  try {
    draw();
    for (const P of orienting.made) P.flush();
  } finally {
    orienting = null;
  }
}
export function propSize(H: number): { w: number; h: number } {
  return { w: PROP_W, h: H + 24 + 72 };
}
/** Origen para que el centro de la casilla quede en la posición del objeto. */
export function propOrigin(H: number): { x: number; y: number } {
  return { x: 0.5, y: (24 + H + 16) / propSize(H).h };
}

/**
 * Orientación de un mueble pegado a un muro: dónde está el muro (detrás del mueble).
 * 0 norte (de frente: se ve la parte de delante), 1 oeste (se ve de lado, delante a la
 * derecha), 2 sur y 3 este (se ve la parte de atrás, el frente da a la pared del fondo).
 */
export type Orient = 0 | 1 | 2 | 3;

type Pt = [number, number, number];
interface Op {
  run: (P: IsoPainter) => void;
  /** Normal de la cara en la que va (sin girar); [0, 0] si va encima o no es de una cara. */
  n: [number, number];
}
interface Group {
  box: [number, number, number, number, number];
  ops: Op[];
}

/**
 * Pintor que gira el dibujo de un mueble. Los muebles se dibujan como si el muro estuviera al
 * norte (v pequeño) y el frente mirase al sur; este pintor guarda lo que se pide, lo gira, lo
 * acerca al muro y lo pinta de atrás adelante, saltándose los detalles de las caras que quedan
 * de espaldas.
 */
export class OrientPainter extends IsoPainter {
  private groups: Group[] = [];
  private shadows: [number, number, number, number, number][] = [];
  private cur: Group | null = null;

  constructor(
    g: G,
    H: number,
    ox: number,
    oy: number,
    readonly orient: Orient,
    readonly toWall: boolean,
  ) {
    super(g, H, ox, oy);
  }

  /** (u, v) del dibujo a (u, v) girado. */
  private tf(u: number, v: number, dv: number): [number, number] {
    v -= dv;
    switch (this.orient) {
      case 0:
        return [u, v];
      case 1:
        return [v, u];
      case 2:
        return [1 - u, 1 - v];
      default:
        return [1 - v, 1 - u];
    }
  }

  private tn(n: [number, number]): [number, number] {
    const [a, b] = n;
    switch (this.orient) {
      case 0:
        return [a, b];
      case 1:
        return [b, a];
      case 2:
        return [-a, -b];
      default:
        return [-b, -a];
    }
  }

  /** Cara de la caja del grupo en la que cae un punto (para saber si se verá). */
  private faceOf(pts: Pt[]): [number, number] {
    const b = this.cur?.box;
    if (!b) return [0, 0];
    const [u0, v0, u1, v1] = b;
    const e = 0.035;
    const all = (f: (p: Pt) => boolean) => pts.every(f);
    if (all((p) => Math.abs(p[1] - v1) < e)) return [0, 1];
    if (all((p) => Math.abs(p[0] - u1) < e)) return [1, 0];
    if (all((p) => Math.abs(p[1] - v0) < e)) return [0, -1];
    if (all((p) => Math.abs(p[0] - u0) < e)) return [-1, 0];
    return [0, 0];
  }

  private add(op: Op): void {
    if (!this.cur) {
      this.cur = { box: [0.5, 0.5, 0.5, 0.5, 0], ops: [] };
      this.groups.push(this.cur);
    }
    this.cur.ops.push(op);
  }

  override prism(u0: number, v0: number, u1: number, v1: number, h: number, c: Colors, z0 = 0, edges = true): void {
    this.cur = { box: [u0, v0, u1, v1, z0], ops: [] };
    this.groups.push(this.cur);
    this.cur.ops.push({ n: [0, 0], run: (P) => P.prism(u0, v0, u1, v1, h, c, z0, edges) });
  }

  override south(v: number, u0: number, u1: number, z0: number, z1: number, color: number): void {
    this.add({ n: [0, 1], run: (P) => P.poly([[u0, v, z0], [u1, v, z0], [u1, v, z1], [u0, v, z1]], color) });
  }

  override east(u: number, v0: number, v1: number, z0: number, z1: number, color: number): void {
    this.add({ n: [1, 0], run: (P) => P.poly([[u, v0, z0], [u, v1, z0], [u, v1, z1], [u, v0, z1]], color) });
  }

  override stripe(u0: number, v0: number, u1: number, v1: number, z: number, left: number, right: number): void {
    this.add({ n: [0, 1], run: (P) => P.line([u0, v1, z], [u1, v1, z], left) });
    this.add({ n: [1, 0], run: (P) => P.line([u1, v0, z], [u1, v1, z], right) });
  }

  override line(a: Pt, b: Pt, color: number, width = 1): void {
    this.add({ n: this.faceOf([a, b]), run: (P) => P.line(a, b, color, width) });
  }

  override dot(u: number, v: number, z: number, color: number, size = 2): void {
    this.add({ n: this.faceOf([[u, v, z]]), run: (P) => P.dot(u, v, z, color, size) });
  }

  override poly(points: Pt[], color: number, alpha = 1): void {
    // Los polígonos planos de encima (z igual en todos) siempre se ven; los de una cara, según la cara.
    const flat = points.every((p) => p[2] === points[0][2]);
    this.add({ n: flat ? [0, 0] : this.faceOf(points), run: (P) => P.poly(points, color, alpha) });
  }

  override shadow(u0: number, v0: number, u1: number, v1: number, alpha = 0.22): void {
    this.shadows.push([u0, v0, u1, v1, alpha]);
  }

  /** Pinta lo guardado, girado y (si toca) pegado al muro. */
  flush(): void {
    const base = new IsoPainter(this.g, this.H, this.ox, this.oy);
    // Pegado al muro: la parte de atrás del mueble, junto a la cara del tabique de la casilla de al lado.
    let back = Infinity;
    for (const gr of this.groups) back = Math.min(back, gr.box[1]);
    const dv = this.toWall && back < 1 ? back + 0.36 : 0;
    const self = this;
    const turned = new (class extends IsoPainter {
      override p(u: number, v: number, z: number) {
        const [a, b] = self.tf(u, v, dv);
        return base.p(a, b, z);
      }
    })(this.g, this.H, this.ox, this.oy);
    for (const [u0, v0, u1, v1, a] of this.shadows) {
      const [a0, b0] = this.tf(u0, v0, dv);
      const [a1, b1] = this.tf(u1, v1, dv);
      base.shadow(Math.min(a0, a1), Math.min(b0, b1), Math.max(a0, a1), Math.max(b0, b1), a);
    }
    // Orden de pintado: lo que está encima de otra caja va después; si no se pisan, lo de atrás antes.
    const boxes = this.groups.map((gr) => {
      const [u0, v0, u1, v1, z0] = gr.box;
      const [a0, b0] = this.tf(u0, v0, dv);
      const [a1, b1] = this.tf(u1, v1, dv);
      return { a0: Math.min(a0, a1), b0: Math.min(b0, b1), a1: Math.max(a0, a1), b1: Math.max(b0, b1), z0 };
    });
    const e = 0.001;
    const before = (i: number, j: number): boolean => {
      const p = boxes[i], q = boxes[j];
      const overlap = p.a0 < q.a1 - e && q.a0 < p.a1 - e && p.b0 < q.b1 - e && q.b0 < p.b1 - e;
      if (overlap) return p.z0 < q.z0 || (p.z0 === q.z0 && i < j);
      const behind = p.a1 <= q.a0 + e || p.b1 <= q.b0 + e;
      const ahead = q.a1 <= p.a0 + e || q.b1 <= p.b0 + e;
      if (behind !== ahead) return behind;
      return p.a0 + p.b0 + p.a1 + p.b1 < q.a0 + q.b0 + q.a1 + q.b1 || i < j;
    };
    const left = this.groups.map((_, i) => i);
    const order: Group[] = [];
    while (left.length) {
      // El primero que no tenga a ningún otro pendiente que deba ir antes (o el primero, si hay ciclo).
      const k = left.findIndex((i) => left.every((j) => j === i || !before(j, i)));
      const [i] = left.splice(k < 0 ? 0 : k, 1);
      order.push(this.groups[i]);
    }
    for (const gr of order) {
      for (const op of gr.ops) {
        const [a, b] = this.tn(op.n);
        // Detalles en caras que miran al norte o al oeste: no se ven.
        if (a < 0 || b < 0) continue;
        // Las cajas giradas se pintan con sus caras visibles de verdad.
        op.run(op.n[0] === 0 && op.n[1] === 0 && this.orient !== 0 ? new TurnedPrism(turned, this.tf.bind(this), dv) : turned);
      }
    }
  }
}

/**
 * Para pintar una caja girada: se gira su rectángulo y se pinta como caja normal (así sus caras
 * de delante y del lado son las que se ven, con sus colores de siempre).
 */
class TurnedPrism extends IsoPainter {
  constructor(
    private readonly t: IsoPainter,
    private readonly tf: (u: number, v: number, dv: number) => [number, number],
    private readonly dv: number,
  ) {
    super(t.g, t.H, t.ox, t.oy);
  }

  override p(u: number, v: number, z: number): Phaser.Math.Vector2 {
    return this.t.p(u, v, z);
  }

  override prism(u0: number, v0: number, u1: number, v1: number, h: number, c: Colors, z0 = 0, edges = true): void {
    const [a0, b0] = this.tf(u0, v0, this.dv);
    const [a1, b1] = this.tf(u1, v1, this.dv);
    // Coordenadas ya giradas: se pintan con un pintor sin giro (el del muro al norte).
    const plain = new IsoPainter(this.g, this.H, this.ox, this.oy);
    plain.prism(Math.min(a0, a1), Math.min(b0, b1), Math.max(a0, a1), Math.max(b0, b1), h, c, z0, edges);
  }
}
