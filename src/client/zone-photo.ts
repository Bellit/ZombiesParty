/**
 * «Foto aérea» de una zona para la polaroid del mapa de zonas: el mapa visto en
 * rombo, como el juego, con los tejados de los edificios, los árboles y los
 * coches. Se pinta una vez por zona y se guarda (la foto vieja la pone el CSS).
 */
import { WallStyle } from '../sim/map';
import { Tile } from '../sim/types';
import { type ZoneId, ZONES } from '../sim/zones';

const S = 4;
const GROUND: Record<number, string> = {
  [Tile.Grass]: '#4e8a3e',
  [Tile.Road]: '#3d404a',
  [Tile.Sidewalk]: '#8a877e',
  [Tile.Floor]: '#9c6b43',
  [Tile.Wall]: '#9c6b43',
  [Tile.Asphalt]: '#55585f',
  [Tile.Dirt]: '#9a7a52',
  [Tile.Field]: '#6e5034',
};
const ROOF: Record<number, string> = {
  [WallStyle.Brick]: '#a0523a',
  [WallStyle.Cream]: '#c8b48a',
  [WallStyle.Blue]: '#5a7aa0',
  [WallStyle.Police]: '#3a4a70',
  [WallStyle.Stone]: '#8a8a80',
  [WallStyle.Market]: '#b0703a',
  [WallStyle.Metal]: '#7a8088',
  [WallStyle.Shop]: '#9a5a4a',
  [WallStyle.Flats]: '#8a6a5a',
  [WallStyle.Ruin]: '#6a5a4a',
  [WallStyle.Hospital]: '#e0e0d8',
};
const VEHICLE: Record<string, string> = {
  car: '#c0443c',
  bus: '#e0b030',
  truck: '#d8d8d0',
  van: '#3a64b0',
  patrol: '#2a3a6a',
  ambulance: '#f0f0f0',
  wreck: '#6a5a4a',
};

const cache = new Map<ZoneId, string>();

export function zonePhoto(z: ZoneId): string | null {
  const build = ZONES[z].build;
  if (!build) return null;
  const hit = cache.get(z);
  if (hit) return hit;
  const map = build();
  const w = map.width;
  const h = map.height;
  const full = document.createElement('canvas');
  full.width = (w + h) * S;
  full.height = ((w + h) * S) / 2;
  const c = full.getContext('2d')!;
  const pos = (x: number, y: number) => ({ x: (x - y + h) * S, y: ((x + y) * S) / 2 });
  const tile = (x: number, y: number, color: string) => {
    const p = pos(x, y);
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(p.x, p.y);
    c.lineTo(p.x + S, p.y + S / 2);
    c.lineTo(p.x, p.y + S);
    c.lineTo(p.x - S, p.y + S / 2);
    c.closePath();
    c.fill();
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) tile(x, y, GROUND[map.tiles[y * w + x]] ?? '#2a2a2a');
  // Tejados (un poco más altos que el suelo, con su sombra).
  for (const b of map.buildings) {
    const lift = S * (1 + (b.floors ?? 1));
    for (let y = b.r.y0; y <= b.r.y1; y++) {
      for (let x = b.r.x0; x <= b.r.x1; x++) {
        const p = pos(x, y);
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(p.x - S, p.y + S / 2, S * 2, S / 2);
        c.fillStyle = ROOF[b.style] ?? '#8a7a6a';
        c.beginPath();
        c.moveTo(p.x, p.y - lift);
        c.lineTo(p.x + S, p.y + S / 2 - lift);
        c.lineTo(p.x, p.y + S - lift);
        c.lineTo(p.x - S, p.y + S / 2 - lift);
        c.closePath();
        c.fill();
      }
    }
  }
  for (const o of map.objects) {
    if (o.l !== 0) continue;
    const p = pos(o.x + 0.5, o.y + 0.5);
    if (o.kind === 'tree' || o.kind === 'bush') {
      c.fillStyle = o.kind === 'tree' ? '#2f5a28' : '#3f6a30';
      c.beginPath();
      c.arc(p.x, p.y - (o.kind === 'tree' ? S : 0), o.kind === 'tree' ? S * 1.3 : S * 0.8, 0, Math.PI * 2);
      c.fill();
    } else if (VEHICLE[o.kind]) {
      c.fillStyle = VEHICLE[o.kind];
      const big = o.kind === 'bus' || o.kind === 'truck';
      c.fillRect(p.x - S * (big ? 1.6 : 1), p.y - S * 0.6, S * (big ? 3.2 : 2), S * 1.1);
    }
  }
  // Recorte del centro, en 4:3.
  const out = document.createElement('canvas');
  out.width = 240;
  out.height = 180;
  const cw = full.width * 0.62;
  const ch = (cw * 3) / 4;
  out.getContext('2d')!.drawImage(full, (full.width - cw) / 2, (full.height - ch) / 2, cw, ch, 0, 0, out.width, out.height);
  const url = out.toDataURL('image/jpeg', 0.8);
  cache.set(z, url);
  return url;
}
