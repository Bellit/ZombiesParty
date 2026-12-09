/**
 * Mapa de zonas: sale al pulsar E en la puerta de la base (o «Salir a saquear» en
 * el menú). Un mapa de papel dibujado a mano, clavado en un corcho: cada zona es
 * una chincheta; las cerradas, tapadas con un papel y un sello; las terminadas,
 * tachadas con una X; al lado, rayitas con tus salidas. Un hilo rojo une las zonas
 * de la historia. Al lado, la ficha de la zona elegida, a máquina. Las zonas que
 * se abren desde la última vez se clavan con animación.
 */
import { ZONE_ORDER, type ZoneId, ZONES } from '../sim/zones';
import { sound } from './audio';
import { zonePhoto } from './zone-photo';
import { SURVIVOR_ORDER, SURVIVORS } from '../sim/survivors';
import { type Progress, saveProgress } from './progress';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export const zoneOpen = (p: Progress, z: ZoneId) => z === 'pueblo' || p.zones.includes(z);

/** «Historia, paso 2 de 3: la radio de la policía» de una zona. */
export function storyLine(p: Progress, z: ZoneId): string {
  const story = ZONES[z].story;
  const done = p.story[z] ?? 0;
  if (story.length === 0) return '';
  const step = story[done];
  return step ? `Historia, paso ${done + 1} de ${story.length}: ${step.title.replace('Historia: ', '')}` : 'Historia de esta zona terminada';
}

/** Zona donde sigue la historia (la primera abierta sin terminar). */
export function storyZone(p: Progress): ZoneId | null {
  return ZONE_ORDER.find((z) => zoneOpen(p, z) && ZONES[z].build && (p.story[z] ?? 0) < ZONES[z].story.length) ?? null;
}

/** Tu base en el mapa (en %). */
const HOME = { x: 10, y: 82 };
const INK = '#5a4630';
const PENCIL = '#6b6458';

const isOpen = (p: Progress, z: ZoneId) => zoneOpen(p, z) && !!ZONES[z].build;
const storyDone = (p: Progress, z: ZoneId) => ZONES[z].story.length > 0 && (p.story[z] ?? 0) >= ZONES[z].story.length;
const P = (v: { x: number; y: number }) => [v.x * 1.6, v.y * 0.9] as const;

/** Rayitas de lápiz de cinco en cinco (como al contar días). */
function tally(n: number): string {
  let out = '';
  const shown = Math.min(n, 20);
  for (let i = 0; i < shown; i++) {
    const group = Math.floor(i / 5);
    const k = i % 5;
    const gx = group * 5.2;
    if (k < 4) out += `<path d="M ${gx + k * 1.1} 0 l 0.2 3.6"/>`;
    else out += `<path d="M ${gx - 0.6} 2.8 L ${gx + 4} 0.6"/>`;
  }
  if (n > 20) out += `<text x="${4 * 5.2 + 0.5}" y="3.2" font-size="3" fill="${PENCIL}" stroke="none">+</text>`;
  return out;
}

/** El dibujo del mapa (viewBox 160 × 90, como el papel). */
function drawMap(progress: Progress, fresh: ZoneId[]): string {
  const hub = P(ZONES.pueblo.pos);
  let out = '<svg class="zone-draw" viewBox="0 0 160 90" aria-hidden="true">';
  out += `<defs>
    <pattern id="hatch" width="1.6" height="1.6" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M 0 0 L 0 1.6" stroke="${PENCIL}" stroke-width="0.35" opacity="0.7"/></pattern>
    <filter id="rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="1" seed="3"/><feDisplacementMap in="SourceGraphic" scale="0.7"/></filter>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.25  0 0 0 0 0.12  0 0 0 0.55 -0.12"/></filter>
    <filter id="patchShadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0.6" dy="0.9" stdDeviation="0.6" flood-opacity="0.45"/></filter>
  </defs>`;
  // Grano del papel.
  out += '<rect width="160" height="90" filter="url(#grain)" opacity="0.5"/>';
  // Cuadrícula de coordenadas (A–H, 1–5).
  out += '<g stroke="#8a7a5a" stroke-width="0.15" opacity="0.55">';
  for (let i = 1; i < 8; i++) out += `<path d="M ${i * 20} 3 L ${i * 20} 90"/>`;
  for (let i = 1; i < 5; i++) out += `<path d="M 3 ${i * 18} L 160 ${i * 18}"/>`;
  out += '</g><g font-size="2.6" fill="#7a6a4a" font-family="Georgia, serif" text-anchor="middle">';
  for (let i = 0; i < 8; i++) out += `<text x="${i * 20 + 10}" y="2.7">${'ABCDEFGH'[i]}</text>`;
  for (let i = 0; i < 5; i++) out += `<text x="1.6" y="${i * 18 + 10}">${i + 1}</text>`;
  out += '</g>';
  // Montes: curvas de nivel a lápiz.
  out += `<g fill="none" stroke="${PENCIL}" stroke-width="0.3" opacity="0.8">`;
  for (const [mx, my] of [[100, 76], [8, 56], [122, 30]]) {
    for (let r = 0; r < 3; r++) out += `<ellipse cx="${mx}" cy="${my}" rx="${7 - r * 2.2}" ry="${3.6 - r * 1.1}"/>`;
  }
  out += '</g>';
  // Río (dos trazos, como coloreado y repasado) y lago.
  const river = 'M -2 50 C 22 44 34 58 58 50 S 96 36 112 48 S 140 66 162 58';
  out += `<path d="${river}" fill="none" stroke="#9cc0dc" stroke-width="3.4" stroke-linecap="round" opacity="0.8"/>`;
  out += `<path d="${river}" fill="none" stroke="#5f8aae" stroke-width="0.35" filter="url(#rough)"/>`;
  out += '<ellipse cx="146" cy="44" rx="9" ry="4.5" fill="#a9c8e0" stroke="#5f8aae" stroke-width="0.35" filter="url(#rough)"/>';
  // Bosques: manchas sombreadas a lápiz con arbolitos.
  const woods = [[8, 13], [36, 9], [62, 12], [92, 57], [120, 9], [150, 84], [24, 50], [70, 85], [143, 30]];
  for (const [wx, wy] of woods) {
    out += `<ellipse cx="${wx}" cy="${wy}" rx="6.5" ry="3.6" fill="url(#hatch)" stroke="${PENCIL}" stroke-width="0.3" filter="url(#rough)"/>`;
    for (const [dx, dy] of [[-3.5, -0.5], [0, -1.6], [3.2, 0.2], [-0.8, 1.4]]) {
      out += `<path d="M ${wx + dx} ${wy + dy + 1.2} l 0 -1 M ${wx + dx - 1} ${wy + dy + 0.2} l 1 -1.8 l 1 1.8 z" fill="#a8b884" stroke="#4f6a35" stroke-width="0.3"/>`;
    }
  }
  // Carreteras desde el pueblo.
  for (const v of [HOME, ...ZONE_ORDER.filter((z) => z !== 'pueblo').map((z) => ZONES[z].pos)]) {
    const [x, y] = P(v);
    const cx = (hub[0] + x) / 2 + (y - hub[1]) * 0.18;
    const cy = (hub[1] + y) / 2 - (x - hub[0]) * 0.18;
    const d = `M ${hub[0]} ${hub[1]} Q ${cx} ${cy} ${x} ${y}`;
    out += `<path d="${d}" fill="none" stroke="#b8a582" stroke-width="2.2" stroke-linecap="round" opacity="0.9"/>`;
    out += `<path d="${d}" fill="none" stroke="${PENCIL}" stroke-width="0.25" stroke-dasharray="1.5 1.5"/>`;
  }
  // Mancha de café.
  out += '<g opacity="0.55"><circle cx="122" cy="13" r="7.5" fill="rgba(150,95,40,0.12)" stroke="rgba(120,70,25,0.45)" stroke-width="0.9" filter="url(#rough)"/><path d="M 115 16 a 7.5 7.5 0 0 0 7 4.5" fill="none" stroke="rgba(120,70,25,0.35)" stroke-width="1.5"/><circle cx="131.5" cy="20" r="0.8" fill="rgba(120,70,25,0.4)"/></g>';
  // Boceto de cada zona y de tu base.
  out += `<g fill="none" stroke="${INK}" stroke-width="0.5" filter="url(#rough)">`;
  for (const z of ZONE_ORDER) {
    const [x, y] = P(ZONES[z].pos);
    out += `<g transform="translate(${x} ${y})">${SKETCH[z]}</g>`;
  }
  {
    const [x, y] = P(HOME);
    out += `<g transform="translate(${x} ${y})"><rect x="-7" y="-6" width="14" height="10" stroke-dasharray="1 0.6"/><rect x="-3" y="-3" width="6" height="4" fill="#d9c9a3"/></g>`;
  }
  out += '</g>';
  // Rayitas con las salidas hechas a cada zona.
  out += `<g fill="none" stroke="${PENCIL}" stroke-width="0.35" stroke-linecap="round">`;
  for (const z of ZONE_ORDER) {
    const n = progress.zoneRuns[z] ?? 0;
    if (n === 0 || !isOpen(progress, z)) continue;
    const [x, y] = P(ZONES[z].pos);
    out += `<g transform="translate(${x + 14.5} ${y - 11})">${tally(n)}</g>`;
  }
  out += '</g>';
  // Terminadas: una X a rotulador negro.
  for (const z of ZONE_ORDER) {
    if (!storyDone(progress, z)) continue;
    const [x, y] = P(ZONES[z].pos);
    out += `<g class="zone-x" transform="translate(${x} ${y - 3}) rotate(-6)"><path d="M -9 -7 L 9 6 M 8 -7.5 L -8 6.5" stroke="#1e1a16" stroke-width="1.5" stroke-linecap="round" opacity="0.62" filter="url(#rough)"/></g>`;
  }
  // Cerradas: un papel encima, con cinta y el sello rojo.
  ZONE_ORDER.forEach((z, i) => {
    if (isOpen(progress, z)) return;
    const [x, y] = P(ZONES[z].pos);
    const tilt = i % 2 ? 4 : -5;
    out += `<g transform="translate(${x} ${y - 5}) rotate(${tilt})">
      <rect x="-18" y="-12" width="36" height="23" fill="#e6d7b2" filter="url(#patchShadow)"/>
      <rect x="-18" y="-12" width="36" height="23" filter="url(#grain)" opacity="0.4"/>
      <rect x="-19" y="-14" width="9" height="3.4" fill="rgba(240,226,170,0.75)" transform="rotate(-30 -15 -12)"/>
      <rect x="10" y="6.5" width="9" height="3.4" fill="rgba(240,226,170,0.75)" transform="rotate(-30 15 8)"/>
      <g transform="translate(0 -4.5) rotate(-10)" opacity="0.85" filter="url(#rough)"><rect x="-15" y="-7.5" width="30" height="11" fill="none" stroke="#b02a22" stroke-width="0.8"/>
      <text x="0" y="-2.6" font-size="3.6" text-anchor="middle" fill="#b02a22" font-family="'Courier New', monospace" font-weight="bold">ZONA</text>
      <text x="0" y="1.8" font-size="3.6" text-anchor="middle" fill="#b02a22" font-family="'Courier New', monospace" font-weight="bold">RESTRINGIDA</text></g>
    </g>`;
  });
  // El hilo rojo de la historia, de chincheta en chincheta (gris donde aún no has llegado).
  const pts = [HOME, ...ZONE_ORDER.map((z) => ZONES[z].pos)].map(P);
  let delay = 0;
  for (let i = 1; i < pts.length; i++) {
    const z = ZONE_ORDER[i - 1];
    const open = isOpen(progress, z);
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const sag = Math.hypot(x1 - x0, y1 - y0) * 0.08;
    const isNew = open && fresh.includes(z);
    const style = isNew ? ` style="animation-delay:${(delay++ * 0.7 + 0.3).toFixed(2)}s"` : '';
    out += `<path d="M ${x0} ${y0} Q ${(x0 + x1) / 2} ${(y0 + y1) / 2 + sag} ${x1} ${y1}" pathLength="1" fill="none" class="thread${open ? ' open' : ''}${isNew ? ' fresh' : ''}"${style}/>`;
  }
  // Rosa de los vientos y título.
  out += `<g transform="translate(150 76)" stroke="${INK}" stroke-width="0.5"><path d="M 0 -7 L 1.6 0 L 0 7 L -1.6 0 Z" fill="#c9b58e"/><path d="M -7 0 L 0 1.6 L 7 0 L 0 -1.6 Z" fill="none"/><text x="0" y="-8.5" font-size="3.4" text-anchor="middle" fill="${INK}" stroke="none">N</text></g>`;
  out += `<text x="44" y="87" font-size="3.6" text-anchor="middle" fill="${INK}" font-family="Georgia, serif" letter-spacing="0.6">COMARCA · ZONA DE CUARENTENA</text>`;
  return out + '</svg>';
}

/** Dibujo a lápiz de cada zona (centrado en su chincheta). */
const SKETCH: Record<ZoneId, string> = {
  pueblo: '<rect x="-10" y="-8" width="5" height="4"/><path d="M -10.5 -8 L -7.5 -10.5 L -4.5 -8"/><rect x="5" y="-9" width="5" height="4"/><path d="M 4.5 -9 L 7.5 -11.5 L 10.5 -9"/><rect x="-9" y="4" width="6" height="4"/><rect x="5" y="4" width="5" height="4"/><path d="M -3 -12 L -3 -6 M -4.5 -10.5 L -1.5 -10.5"/>',
  granja: '<rect x="-11" y="-9" width="8" height="6"/><path d="M -11.5 -9 L -7 -12.5 L -2.5 -9"/><path d="M 3 -10 L 12 -10 M 3 -8 L 12 -8 M 3 -6 L 12 -6 M 3 -4 L 12 -4" stroke="#8a7a40"/><path d="M -10 5 L -2 5 M -10 7 L -2 7 M -10 9 L -2 9" stroke="#8a7a40"/>',
  poligono: '<rect x="-12" y="-10" width="10" height="6"/><path d="M -12 -10 L -7 -12 L -2 -10"/><rect x="3" y="-10" width="9" height="7"/><rect x="-11" y="4" width="7" height="4"/><rect x="4" y="5" width="3" height="3"/><rect x="8" y="5" width="3" height="3"/>',
  comisaria: '<rect x="-11" y="-10" width="9" height="7"/><path d="M -6.5 -8.5 L -6 -7 L -4.5 -7 L -5.7 -6 L -5.2 -4.5 L -6.5 -5.4 L -7.8 -4.5 L -7.3 -6 L -8.5 -7 L -7 -7 Z" fill="#5a4630"/><rect x="4" y="-9" width="6" height="5"/><rect x="-10" y="5" width="20" height="4" stroke-dasharray="1 0.8"/>',
  hospital: '<rect x="-12" y="-11" width="11" height="8"/><path d="M -6.5 -9.5 L -6.5 -4.5 M -9 -7 L -4 -7" stroke="#b03030" stroke-width="1.1"/><rect x="3" y="-9" width="8" height="5"/><rect x="-10" y="4" width="18" height="5" stroke-dasharray="1 0.8"/>',
  centro: '<rect x="-13" y="-12" width="15" height="9"/><path d="M -13 -7.5 L 2 -7.5"/><path d="M 5 -11 L 13 -11 L 13 -3 L 5 -3 Z M 7 -11 L 7 -3 M 9 -11 L 9 -3 M 11 -11 L 11 -3" stroke-width="0.35"/><path d="M -12 5 L 10 5 M -12 8 L 10 8 M -9 4 L -9 9 M -5 4 L -5 9 M -1 4 L -1 9 M 3 4 L 3 9 M 7 4 L 7 9" stroke-width="0.35"/>',
  militar: '<rect x="-14" y="-12" width="28" height="22" stroke-dasharray="1.2 0.8"/><rect x="-11" y="-9" width="4" height="7"/><rect x="-5" y="-9" width="4" height="7"/><path d="M 3 -9 L 11 -9 L 11 -3 L 3 -3 Z M 3 -9 Q 7 -12 11 -9"/><circle cx="-6" cy="5" r="3"/><path d="M -7.5 5 L -4.5 5 M -6 3.5 L -6 6.5"/><path d="M 6 2 L 6.9 4.2 L 9.2 4.2 L 7.3 5.6 L 8 7.8 L 6 6.5 L 4 7.8 L 4.7 5.6 L 2.8 4.2 L 5.1 4.2 Z" fill="#5a4630"/>',
};

/** Titular del recorte de periódico: según hasta dónde ha llegado la historia. */
const HEADLINES: [ZoneId | null, string, string][] = [
  [null, 'Cuarentena total en la comarca', 'Las autoridades piden no salir de casa'],
  ['pueblo', 'El ejército corta las carreteras', 'Nadie entra ni sale de la comarca'],
  ['granja', 'Se pierde el contacto con las granjas', 'Los últimos camiones no llegaron al pueblo'],
  ['poligono', 'Saqueos en el polígono industrial', 'Las naves, vacías; los camiones, sin conductor'],
  ['comisaria', 'La policía abandona la comisaría', '«Que cada uno se proteja como pueda»'],
  ['hospital', 'El hospital, desbordado', 'Urgencias cierra sus puertas'],
  ['centro', 'Última emisión desde la base Sierra', 'Prometen helicópteros para la evacuación'],
  ['militar', '«No estáis solos»', 'Alguien responde al otro lado de la radio'],
];

/** Lo de debajo del mapa: la polaroid de la zona, los pósits, el recorte y los rescatados. */
function renderExtras(progress: Progress, story: ZoneId | null): HTMLElement[] {
  // Pósits: el paso de la historia y cuándo llega el próximo asalto.
  const notes = el('div', 'zone-postits');
  const step = story ? ZONES[story].story[progress.story[story] ?? 0] : null;
  const yellow = el('div', 'postit');
  yellow.append(el('strong', undefined, story ? ZONES[story].label : 'Historia'), el('span', undefined, step ? step.title.replace('Historia: ', '') : '¡Terminada!'));
  notes.append(yellow);
  if (progress.base.barracks !== undefined || progress.assault.done > 0 || progress.raids.played > 0) {
    const pink = el('div', 'postit pink');
    const left = progress.assault.left;
    pink.append(el('strong', undefined, 'Asalto a la base'), el('span', undefined, left <= 1 ? '¡En la próxima salida!' : `En ${left} salidas`));
    notes.append(pink);
  }
  // Recorte de periódico.
  const reached = [...HEADLINES].reverse().find(([z]) => z === null || storyDone(progress, z))!;
  const paper = el('div', 'zone-news');
  paper.append(el('span', 'news-name', 'El Diario de la Comarca'), el('strong', undefined, reached[1]), el('span', 'news-sub', reached[2]), el('span', 'news-cols'));
  // Lista de rescatados, en una hoja de libreta.
  const list = el('div', 'zone-folk');
  const saved = SURVIVOR_ORDER.filter((s) => progress.survivors.includes(s));
  list.append(el('strong', undefined, `Rescatados ${saved.length}/${SURVIVOR_ORDER.length}`));
  const ul = el('ul');
  for (const s of saved) ul.append(el('li', undefined, `✓ ${SURVIVORS[s].name}`));
  for (let i = saved.length; i < Math.min(SURVIVOR_ORDER.length, saved.length + 2); i++) ul.append(el('li', 'missing', '… ¿?'));
  list.append(ul);
  return [notes, paper, list];
}

export function showZones(progress: Progress, onPick: (z: ZoneId) => void, onBack: () => void): void {
  const panel = $('zones-screen');
  panel.hidden = false;
  $('menu').hidden = true;
  let selected: ZoneId = storyZone(progress) ?? 'pueblo';
  const story = storyZone(progress);
  // Zonas abiertas que aún no se habían visto en el mapa: se clavan con animación.
  const fresh = ZONE_ORDER.filter((z) => isOpen(progress, z) && !progress.mapSeen.includes(z));
  const motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const map = $('zone-map');
  map.replaceChildren();
  const paper = el('div', 'zone-paper');
  paper.insertAdjacentHTML('afterbegin', drawMap(progress, motion ? fresh : []));
  map.append(paper);
  const home = el('span', 'zone-home');
  home.append(el('span', 'zone-pin'), el('span', 'zone-name', 'Tu base'));
  home.style.left = `${HOME.x}%`;
  home.style.top = `${HOME.y}%`;
  paper.append(home);

  const nodes = new Map<ZoneId, HTMLButtonElement>();
  ZONE_ORDER.forEach((z) => {
    const def = ZONES[z];
    const open = isOpen(progress, z);
    const b = el('button', `zone-node${open ? ' open' : ''}${story === z ? ' story' : ''}${storyDone(progress, z) ? ' done' : ''}`);
    b.type = 'button';
    b.style.left = `${def.pos.x}%`;
    b.style.top = `${def.pos.y}%`;
    b.append(el('span', 'zone-pin'), el('span', 'zone-name', `${open ? (story === z ? '★ ' : '') : '🔒 '}${def.label}`));
    b.setAttribute('aria-label', `${def.label}${open ? (story === z ? ', sigue la historia' : storyDone(progress, z) ? ', historia terminada' : ', abierta') : ', cerrada'}`);
    b.addEventListener('click', () => select(z));
    paper.append(b);
    nodes.set(z, b);
  });
  // Las nuevas: la chincheta cae y se clava (con su «toc») cuando el hilo llega a ella.
  if (motion && fresh.length > 0) {
    fresh.forEach((z, k) => {
      const b = nodes.get(z)!;
      const t = k * 0.7 + 0.3 + 0.55;
      b.classList.add('fresh');
      b.style.animationDelay = `${t}s`;
      window.setTimeout(() => sound.play('pin', undefined, 0.8), t * 1000 + 250);
    });
  }
  if (fresh.length > 0) {
    progress.mapSeen = [...new Set([...progress.mapSeen, ...fresh])];
    saveProgress(progress);
  }

  // Debajo del mapa: la polaroid de la zona elegida y lo demás.
  const extras = $('zone-extras');
  const polaroid = el('figure', 'polaroid');
  const photo = el('div', 'polaroid-photo');
  const caption = el('figcaption');
  polaroid.append(photo, caption);
  extras.replaceChildren(polaroid, ...renderExtras(progress, story));
  const showPhoto = (z: ZoneId) => {
    const open = isOpen(progress, z);
    const url = open ? zonePhoto(z) : null;
    photo.style.backgroundImage = url ? `url(${url})` : '';
    photo.classList.toggle('unknown', !url);
    photo.textContent = url ? '' : '?';
    photo.setAttribute('role', 'img');
    photo.setAttribute('aria-label', url ? `Foto aérea: ${ZONES[z].label}` : 'Sin foto: zona cerrada');
    caption.textContent = open ? ZONES[z].label : '¿?';
  };

  const select = (z: ZoneId) => {
    selected = z;
    showPhoto(z);
    for (const [id, b] of nodes) {
      b.classList.toggle('sel', id === z);
      b.setAttribute('aria-pressed', String(id === z));
    }
    // Un poco de zoom hacia la zona elegida.
    const pos = ZONES[z].pos;
    paper.style.transformOrigin = `${pos.x}% ${pos.y}%`;
    paper.classList.add('zoomed');
    renderInfo();
  };

  const renderInfo = () => {
    const def = ZONES[selected];
    const open = zoneOpen(progress, selected);
    const box = $('zone-info');
    box.replaceChildren();
    box.append(el('h2', undefined, def.label));
    const skulls = el('p', 'zone-threat');
    skulls.append(el('span', undefined, 'Peligro '), el('span', 'skulls', '☠'.repeat(def.threat)), el('span', 'skulls off', '☠'.repeat(5 - def.threat)));
    skulls.setAttribute('aria-label', `Peligro ${def.threat} de 5`);
    box.append(skulls, el('p', 'zone-about', def.about));
    const dl = el('dl', 'zone-facts');
    const fact = (k: string, v: string) => dl.append(el('dt', undefined, k), el('dd', undefined, v));
    fact('Tiempo', `${def.duration / 60} min hasta la horda`);
    fact('Botín', def.loot);
    fact('Zombis', def.danger);
    const runs = progress.zoneRuns[selected] ?? 0;
    if (open && def.build) fact('Salidas', runs === 0 ? 'ninguna todavía' : String(runs));
    box.append(dl);
    const line = storyLine(progress, selected);
    if (open && line) box.append(el('p', `zone-note${storyDone(progress, selected) ? ' done' : ''}`, line));
    const i = ZONE_ORDER.indexOf(selected);
    const why = !def.build
      ? 'Próximamente.'
      : !open
        ? `Se abre al terminar la historia de ${ZONES[ZONE_ORDER[i - 1]].label.toLowerCase()}.`
        : '';
    if (why) box.append(el('p', 'zone-stamp', 'Cerrada'), el('p', 'zone-why', why));
    const go = $<HTMLButtonElement>('zone-go');
    go.disabled = !open || !def.build;
    const to = def.label.toLowerCase();
    go.textContent = go.disabled ? 'Cerrada' : `Salir ${to.startsWith('el ') ? `al ${to.slice(3)}` : `a ${to}`}`;
  };

  $<HTMLButtonElement>('zone-go').onclick = () => {
    panel.hidden = true;
    onPick(selected);
  };
  const back = $<HTMLButtonElement>('zones-back');
  back.onclick = () => {
    panel.hidden = true;
    onBack();
  };
  select(selected);
  $<HTMLButtonElement>('zone-go').focus();
}
