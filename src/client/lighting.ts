import Phaser from 'phaser';

/**
 * Oscuridad de la noche con un mapa de luz: una capa azul oscura que cubre lo que
 * ve la cámara y se multiplica sobre la escena; cada luz suma un degradado
 * blanco encima, así que donde hay luz se ve el color real. Es solo visual: la
 * simulación no sabe si es de día o de noche.
 */

export interface Light {
  /** Posición en píxeles del mundo (ya en isométrico). */
  x: number;
  y: number;
  /** Radio en píxeles del mundo. */
  r: number;
  /** 0–1: cuánto aclara. */
  power?: number;
  /** Si está, es un cono (linterna) que apunta en ese ángulo, en pantalla. */
  angle?: number;
}

/** Color de la noche cerrada (se multiplica sobre la escena). */
const NIGHT_COLOR = 0x070918;
const ROUND = 'light_round';
const CONE = 'light_cone';
const TEX = 256;

export class Lighting {
  private rt: Phaser.GameObjects.RenderTexture;
  /** Oscuridad actual (0 de día, ~0,85 en plena noche). */
  darkness = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly depth: number,
  ) {
    makeLightTextures(scene);
    this.rt = this.makeTexture(16, 16);
  }

  /** resize() deja mal colocado lo que se pinta después: se crea otra del tamaño nuevo. */
  private makeTexture(w: number, h: number): Phaser.GameObjects.RenderTexture {
    return this.scene.add
      .renderTexture(0, 0, w, h)
      .setOrigin(0, 0)
      .setDepth(this.depth)
      .setBlendMode(Phaser.BlendModes.MULTIPLY)
      .setVisible(false);
  }

  /** Va hacia la oscuridad objetivo poco a poco (anochecer y amanecer). */
  fade(target: number, dt: number): void {
    this.darkness += (target - this.darkness) * Math.min(1, dt * 0.8);
    if (Math.abs(target - this.darkness) < 0.002) this.darkness = target;
  }

  draw(lights: Light[]): void {
    const view = this.scene.cameras.main.worldView;
    if (this.darkness <= 0.01) {
      this.rt.setVisible(false);
      return;
    }
    const w = Math.ceil(view.width) + 4;
    const h = Math.ceil(view.height) + 4;
    if (this.rt.width !== w || this.rt.height !== h) {
      this.rt.destroy();
      this.rt = this.makeTexture(w, h);
    }
    const ox = Math.floor(view.x) - 2;
    const oy = Math.floor(view.y) - 2;
    this.rt.setPosition(ox, oy).setVisible(true);
    this.rt.clear();
    this.rt.fill(mix(0xffffff, NIGHT_COLOR, this.darkness), 1);
    for (const l of lights) {
      if (l.x + l.r < ox || l.x - l.r > ox + w || l.y + l.r < oy || l.y - l.r > oy + h) continue;
      const cone = l.angle !== undefined;
      this.rt.stamp(cone ? CONE : ROUND, undefined, l.x - ox, l.y - oy, {
        originX: cone ? 0 : 0.5,
        originY: 0.5,
        rotation: l.angle ?? 0,
        // Isométrico: las luces redondas se aplastan a la mitad en vertical.
        scaleX: (l.r * 2) / TEX,
        scaleY: cone ? (l.r * 2) / TEX : l.r / TEX,
        alpha: (l.power ?? 1) * this.darkness,
        blendMode: Phaser.BlendModes.ADD,
      });
    }
  }

  destroy(): void {
    this.rt.destroy();
  }
}

/** Mezcla de dos colores: t = 0 da a, t = 1 da b. */
function mix(a: number, b: number, t: number): number {
  const ch = (sh: number) => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Degradados blancos con transparencia: un círculo y un cono de linterna. */
function makeLightTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(ROUND)) {
    const c = scene.textures.createCanvas(ROUND, TEX, TEX)!;
    const ctx = c.getContext();
    const g = ctx.createRadialGradient(TEX / 2, TEX / 2, 0, TEX / 2, TEX / 2, TEX / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TEX, TEX);
    c.refresh();
  }
  if (!scene.textures.exists(CONE)) {
    // Cono que sale del borde izquierdo hacia la derecha, de unos 50°, con bordes difuminados.
    const c = scene.textures.createCanvas(CONE, TEX, TEX)!;
    const ctx = c.getContext();
    const half = (25 * Math.PI) / 180;
    ctx.filter = 'blur(10px)';
    const g = ctx.createRadialGradient(0, TEX / 2, 0, 0, TEX / 2, TEX);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(4, TEX / 2);
    ctx.lineTo(TEX, TEX / 2 - Math.tan(half) * TEX);
    ctx.lineTo(TEX, TEX / 2 + Math.tan(half) * TEX);
    ctx.closePath();
    ctx.fill();
    c.refresh();
  }
}
