import Phaser from 'phaser';

/** Utilidades de dibujo compartidas por los gráficos provisionales. */

export type G = Phaser.GameObjects.Graphics;

export const OUTLINE = 0x1a1c2c;

export function shade(color: number, f: number): number {
  const r = Math.min(255, Math.round(((color >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((color >> 8) & 255) * f));
  const b = Math.min(255, Math.round((color & 255) * f));
  return (r << 16) | (g << 8) | b;
}

export function px(g: G, x: number, y: number, w: number, h: number, color: number, alpha = 1): void {
  g.fillStyle(color, alpha);
  g.fillRect(x, y, w, h);
}

/** Dibuja con Graphics y lo guarda como textura con esa clave. */
export function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

/**
 * Doble resolución: los personajes, zombis, armas en la mano y mochilas se dibujan al doble
 * de píxeles y se muestran a la mitad de tamaño (setScale(1 / HI)), así caben más detalles
 * en pantallas grandes sin cambiar lo que ocupan en el mundo.
 */
export const HI = 2;

/** Texturas a doble resolución (para elegir su filtro según el zoom). */
const HI_KEYS = new Set<string>();

/**
 * Dibuja una textura a doble resolución. Con legacy, el dibujo usa las coordenadas de
 * siempre (se amplía ×2; los detalles finos van en medios píxeles: dot). Sin legacy, el
 * dibujo ya viene en coordenadas dobles. w y h son el tamaño de siempre.
 */
export function makeHi(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (g: G) => void,
  legacy = true,
  finish = true,
  post?: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): void {
  const g = scene.add.graphics();
  if (legacy) g.setScale(HI);
  draw(g);
  g.generateTexture(key, w * HI, h * HI);
  g.destroy();
  const tex = scene.textures.get(key) as Phaser.Textures.CanvasTexture;
  if (post && tex.getContext) post(tex.getContext(), w * HI, h * HI);
  if (finish && tex.getContext) {
    refine(tex.getContext(), w * HI, h * HI);
    tex.refresh();
  }
  markHi(scene, key);
}

/** Un píxel fino (medio píxel de los de siempre) para los detalles. */
export function dot(g: G, x: number, y: number, color: number, w = 0.5, h = 0.5): void {
  px(g, x, y, w, h, color);
}

export function markHi(scene: Phaser.Scene, key: string): void {
  HI_KEYS.add(key);
  applyFilter(scene, key);
}

let hiZoom = 2;

function applyFilter(scene: Phaser.Scene, key: string): void {
  // A escala entera (zoom 2 o 4) se ven nítidas; si no, suavizadas para que no se coman píxeles.
  const eff = hiZoom / HI;
  const crisp = Math.abs(eff - Math.round(eff)) < 0.01 && eff >= 1;
  scene.textures.get(key).setFilter(crisp ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR);
}

/** Al cambiar el zoom de la cámara. */
export function hiFilter(scene: Phaser.Scene, zoom: number): void {
  hiZoom = zoom;
  for (const k of HI_KEYS) if (scene.textures.exists(k)) applyFilter(scene, k);
}

/**
 * Acabado a doble resolución: esquinas del contorno redondeadas, un filo de luz arriba y a la
 * izquierda de cada zona de color, sombra abajo y a la derecha, y un grano muy suave de tela.
 */
export function refine(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const src = new Uint8ClampedArray(d);
  const OR = (OUTLINE >> 16) & 255;
  const OG = (OUTLINE >> 8) & 255;
  const OB = OUTLINE & 255;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : (y * w + x) * 4);
  const empty = (x: number, y: number) => {
    const i = at(x, y);
    return i < 0 || src[i + 3] < 8;
  };
  const out = (x: number, y: number) => {
    const i = at(x, y);
    return i >= 0 && src[i + 3] >= 8 && src[i] === OR && src[i + 1] === OG && src[i + 2] === OB;
  };
  const edge = (x: number, y: number) => empty(x, y) || out(x, y);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] < 8) continue;
      if (out(x, y)) {
        // Esquina exterior: fuera el píxel de la punta.
        const corner =
          (empty(x - 1, y) && empty(x, y - 1) && empty(x - 1, y - 1)) ||
          (empty(x + 1, y) && empty(x, y - 1) && empty(x + 1, y - 1)) ||
          (empty(x - 1, y) && empty(x, y + 1) && empty(x - 1, y + 1)) ||
          (empty(x + 1, y) && empty(x, y + 1) && empty(x + 1, y + 1));
        if (corner) d[i + 3] = 0;
        continue;
      }
      let f = 1;
      if (edge(x, y - 1)) f *= 1.14;
      else if (edge(x - 1, y)) f *= 1.06;
      if (edge(x, y + 1)) f *= 0.84;
      else if (edge(x + 1, y)) f *= 0.93;
      // Grano: un patrón fijo (no cambia entre fotogramas), apenas visible.
      const n = ((x * 73856093) ^ (y * 19349663)) >>> 0;
      f *= 1 + ((n % 5) - 2) * 0.012;
      d[i] = Math.min(255, src[i] * f);
      d[i + 1] = Math.min(255, src[i + 1] * f);
      d[i + 2] = Math.min(255, src[i + 2] * f);
    }
  }
  ctx.putImageData(img, 0, 0);
}

/**
 * Las imágenes con una textura a doble resolución se muestran a la mitad, sin tener que
 * acordarse en cada sitio: al poner la textura se ajusta la escala, y setScale cuenta desde
 * el tamaño de siempre (setScale(1) = tamaño normal).
 */
export function installHiScale(): void {
  type Hi = Phaser.GameObjects.Image & { _hk?: number };
  for (const Cls of [Phaser.GameObjects.Image, Phaser.GameObjects.Sprite]) {
    const proto = Cls.prototype as unknown as {
      setFrame: (this: Hi, ...a: unknown[]) => Hi;
      setScale: (this: Hi, x?: number, y?: number) => Hi;
    };
    const setFrame = proto.setFrame;
    proto.setFrame = function (this: Hi, ...a: unknown[]) {
      const r = setFrame.apply(this, a);
      const k = this.texture && HI_KEYS.has(this.texture.key) ? 1 / HI : 1;
      const old = this._hk ?? 1;
      if (k !== old) {
        this._hk = k;
        this.scaleX = (this.scaleX / old) * k;
        this.scaleY = (this.scaleY / old) * k;
      }
      return r;
    };
    const setScale = proto.setScale;
    proto.setScale = function (this: Hi, x = 1, y = x) {
      const k = this._hk ?? 1;
      return setScale.call(this, x * k, y * k);
    };
  }
}

export function isHi(key: string): boolean {
  return HI_KEYS.has(key);
}
