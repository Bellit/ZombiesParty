import { Tile } from '../sim/types';
import type { World } from '../sim/world';

/**
 * Minimapa en la esquina: el pueblo en rombo (igual que la vista isométrica),
 * la zona de la base, tú y los zombies de la oleada. Cada casilla ocupa 2x1 px.
 */
export class Minimap {
  private readonly bg: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private timer = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly world: World,
  ) {
    // Solo el pueblo: lo que queda aparte (el sótano) no sale.
    const W = this.surfaceW + world.height;
    const H = (this.surfaceW + world.height) / 2;
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d')!;
    this.bg = document.createElement('canvas');
    this.bg.width = W;
    this.bg.height = H;
    this.drawBackground();
  }

  private get surfaceW(): number {
    return this.world.map.surfaceWidth ?? this.world.width;
  }

  /** En el sótano (aparte), en el minimapa sales en la escalera que baja a él. */
  private onSurface(x: number, y: number): { x: number; y: number } {
    if (x < this.surfaceW) return { x, y };
    const pt = this.world.map.portals?.[0];
    return pt ? { x: pt.a.x + 0.5, y: pt.a.y + 0.5 } : { x, y };
  }

  private pos(x0: number, y0: number): { x: number; y: number } {
    const { x, y } = this.onSurface(x0, y0);
    return { x: x - y + this.world.height, y: (x + y) / 2 };
  }

  private drawBackground(): void {
    const c = this.bg.getContext('2d')!;
    const w = this.world;
    const colors: Record<number, string> = {
      [Tile.Grass]: '#4e8a3e',
      [Tile.Road]: '#3d404a',
      [Tile.Sidewalk]: '#8a877e',
      [Tile.Floor]: '#9c6b43',
      [Tile.Wall]: '#e8dcc0',
      [Tile.Asphalt]: '#55585f',
      [Tile.Stairs]: '#9c6b43',
      [Tile.StairUp]: '#9c6b43',
      [Tile.Dirt]: '#9a7a52',
      [Tile.Field]: '#6e5034',
    };
    for (let y = 0; y < w.height; y++) {
      for (let x = 0; x < this.surfaceW; x++) {
        c.fillStyle = colors[w.tileAt(x, y, 0)] ?? '#000';
        const p = this.pos(x, y);
        c.fillRect(Math.floor(p.x), Math.floor(p.y), 2, 1);
      }
    }
    // Árboles como puntos oscuros para reconocer los bosques.
    c.fillStyle = '#2f5a28';
    for (const [i, o] of w.objects) {
      if (o.kind !== 'tree') continue;
      const [ox, oy] = w.cellOf(i);
      const p = this.pos(ox, oy);
      c.fillRect(Math.floor(p.x), Math.floor(p.y), 2, 1);
    }
  }

  update(playerId: string, dt: number): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.15;
    const c = this.ctx;
    const w = this.world;
    c.drawImage(this.bg, 0, 0);
    // Zona de la base.
    const z = w.base?.zone;
    if (z) {
      const a = this.pos(z.x0, z.y0);
      const b = this.pos(z.x1 + 1, z.y0);
      const d = this.pos(z.x1 + 1, z.y1 + 1);
      const e = this.pos(z.x0, z.y1 + 1);
      c.strokeStyle = '#e6c84a';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.lineTo(d.x, d.y);
      c.lineTo(e.x, e.y);
      c.closePath();
      c.stroke();
    }
    // Salidas en verde.
    for (const e of w.raid?.exits ?? []) {
      const p = this.pos(e.x, e.y);
      c.fillStyle = '#1a1c2c';
      c.fillRect(Math.floor(p.x) - 3, Math.floor(p.y) - 3, 7, 7);
      c.fillStyle = e.fuel > 0 ? '#b8f05a' : '#4ad07a';
      c.fillRect(Math.floor(p.x) - 2, Math.floor(p.y) - 2, 5, 5);
    }
    // Misiones descubiertas (rosa) y la caja del avión (naranja).
    const marks: { x: number; y: number; c: string }[] = [];
    for (const ms of w.missions) if (ms.found && !ms.done && ms.mark) marks.push({ ...ms.mark, c: ms.story ? '#f0d040' : '#f0a8e0' });
    if (w.eventMark) marks.push({ ...w.eventMark, c: '#f0a060' });
    for (const mk of marks) {
      const p = this.pos(mk.x, mk.y);
      c.fillStyle = '#1a1c2c';
      c.fillRect(Math.floor(p.x) - 3, Math.floor(p.y) - 3, 7, 7);
      c.fillStyle = mk.c;
      c.fillRect(Math.floor(p.x) - 2, Math.floor(p.y) - 2, 5, 5);
    }
    // En una salida solo ves los zombies cercanos (o los de la horda).
    const meNow = w.players.get(playerId);
    c.fillStyle = '#e05050';
    for (const zb of w.zombies) {
      if (w.raid && meNow && w.phase !== 'horde' && Math.hypot(zb.x - meNow.x, zb.y - meNow.y) > 14) continue;
      if (zb.x >= this.surfaceW) continue;
      const p = this.pos(zb.x, zb.y);
      c.fillRect(Math.floor(p.x) - 1, Math.floor(p.y), 2, 2);
    }
    const me = w.players.get(playerId);
    if (me) {
      const p = this.pos(me.x, me.y);
      c.fillStyle = '#1a1c2c';
      c.fillRect(Math.floor(p.x) - 2, Math.floor(p.y) - 2, 5, 5);
      c.fillStyle = '#7fe0ff';
      c.fillRect(Math.floor(p.x) - 1, Math.floor(p.y) - 1, 3, 3);
    }
  }
}
