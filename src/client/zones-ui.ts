/**
 * Mapa de zonas: sale al pulsar E en la puerta de la base (o «Salir a saquear» en
 * el menú). Las zonas, unidas por el camino de la historia; las cerradas dicen
 * cómo se abren y las que aún no están hechas, «próximamente». Al elegir una se
 * ve su peligro, su botín, su duración y el paso de la historia.
 */
import { ZONE_ORDER, type ZoneId, ZONES } from '../sim/zones';
import type { Progress } from './progress';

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

/** El dibujo del mapa (viewBox 160 × 90, como el corcho): río, bosques, carreteras y un boceto de cada zona; las cerradas, en sombra. */
function drawMap(progress: Progress): string {
  const P = (v: { x: number; y: number }) => [v.x * 1.6, v.y * 0.9] as const;
  const hub = P(ZONES.pueblo.pos);
  const ink = '#5a4630';
  let out = '<svg class="zone-draw" viewBox="0 0 160 90" aria-hidden="true">';
  out += '<defs><radialGradient id="fog"><stop offset="0" stop-color="#1a140c" stop-opacity="0.72"/><stop offset="0.65" stop-color="#1a140c" stop-opacity="0.5"/><stop offset="1" stop-color="#1a140c" stop-opacity="0"/></radialGradient></defs>';
  // Río y lago.
  out += '<path d="M -2 50 C 22 44 34 58 58 50 S 96 36 112 48 S 140 66 162 58" fill="none" stroke="#7fa7c9" stroke-width="2.6" stroke-linecap="round"/>';
  out += '<ellipse cx="146" cy="44" rx="9" ry="4.5" fill="#9cc0dc" stroke="#7fa7c9" stroke-width="0.6"/>';
  // Bosques: grupos de árboles.
  const woods = [[8, 12], [36, 8], [62, 12], [92, 56], [120, 8], [150, 86], [24, 50], [70, 86], [140, 30]];
  for (const [wx, wy] of woods) {
    for (let k = 0; k < 6; k++) {
      const tx = wx + ((k * 37) % 11) - 5;
      const ty = wy + ((k * 23) % 7) - 3;
      out += `<circle cx="${tx}" cy="${ty}" r="1.7" fill="#8aa364" stroke="#5f7a40" stroke-width="0.35"/>`;
    }
  }
  // Carreteras: desde el pueblo a cada sitio.
  for (const v of [HOME, ...ZONE_ORDER.filter((z) => z !== 'pueblo').map((z) => ZONES[z].pos)]) {
    const [x, y] = P(v);
    const cx = (hub[0] + x) / 2 + (y - hub[1]) * 0.18;
    const cy = (hub[1] + y) / 2 - (x - hub[0]) * 0.18;
    out += `<path d="M ${hub[0]} ${hub[1]} Q ${cx} ${cy} ${x} ${y}" fill="none" stroke="#b8a582" stroke-width="2.2" stroke-linecap="round"/>`;
    out += `<path d="M ${hub[0]} ${hub[1]} Q ${cx} ${cy} ${x} ${y}" fill="none" stroke="#efe5cc" stroke-width="0.4" stroke-dasharray="1.5 1.5"/>`;
  }
  // Boceto de cada zona alrededor de su chincheta.
  for (const z of ZONE_ORDER) {
    const [x, y] = P(ZONES[z].pos);
    out += `<g transform="translate(${x} ${y})" fill="none" stroke="${ink}" stroke-width="0.5">${SKETCH[z]}</g>`;
  }
  {
    const [x, y] = P(HOME);
    out += `<g transform="translate(${x} ${y})" fill="none" stroke="${ink}" stroke-width="0.5"><rect x="-7" y="-6" width="14" height="10" stroke-dasharray="1 0.6"/><rect x="-3" y="-3" width="6" height="4" fill="#d9c9a3"/></g>`;
  }
  // Las zonas cerradas, en sombra.
  for (const z of ZONE_ORDER) {
    if (zoneOpen(progress, z) && ZONES[z].build) continue;
    const [x, y] = P(ZONES[z].pos);
    out += `<circle cx="${x}" cy="${y}" r="17" fill="url(#fog)"/>`;
  }
  // El hilo rojo de la historia, de chincheta en chincheta (gris donde aún no has llegado).
  const pts = [HOME, ...ZONE_ORDER.map((z) => ZONES[z].pos)].map(P);
  for (let i = 1; i < pts.length; i++) {
    const z = ZONE_ORDER[i - 1];
    const open = zoneOpen(progress, z) && !!ZONES[z].build;
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const sag = Math.hypot(x1 - x0, y1 - y0) * 0.08;
    out += `<path d="M ${x0} ${y0} Q ${(x0 + x1) / 2} ${(y0 + y1) / 2 + sag} ${x1} ${y1}" fill="none" class="${open ? 'thread open' : 'thread'}"/>`;
  }
  // Rosa de los vientos.
  out += `<g transform="translate(150 76)" stroke="${ink}" stroke-width="0.5"><path d="M 0 -7 L 1.6 0 L 0 7 L -1.6 0 Z" fill="#c9b58e"/><path d="M -7 0 L 0 1.6 L 7 0 L 0 -1.6 Z" fill="none"/><text x="0" y="-8.5" font-size="3.4" text-anchor="middle" fill="${ink}" stroke="none">N</text></g>`;
  out += `<text x="40" y="87" font-size="3.6" text-anchor="middle" fill="${ink}" font-family="Georgia, serif" letter-spacing="0.6">COMARCA · ZONA DE CUARENTENA</text>`;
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

export function showZones(progress: Progress, onPick: (z: ZoneId) => void, onBack: () => void): void {
  const panel = $('zones-screen');
  panel.hidden = false;
  $('menu').hidden = true;
  let selected: ZoneId = storyZone(progress) ?? 'pueblo';

  const map = $('zone-map');
  const render = () => {
    map.replaceChildren();
    // El mapa de papel, clavado en el corcho con cuatro chinchetas.
    const paper = el('div', 'zone-paper');
    for (const c of ['tl', 'tr', 'bl', 'br']) paper.append(el('span', `zone-tack ${c}`));
    paper.insertAdjacentHTML('afterbegin', drawMap(progress));
    map.append(paper);
    const home = el('span', 'zone-home');
    home.append(el('span', 'zone-pin'), el('span', 'zone-name', 'Tu base'));
    home.style.left = `${HOME.x}%`;
    home.style.top = `${HOME.y}%`;
    paper.append(home);

    const story = storyZone(progress);
    for (const z of ZONE_ORDER) {
      const def = ZONES[z];
      const open = zoneOpen(progress, z) && !!def.build;
      const b = el('button', `zone-node${open ? ' open' : ''}${!def.build ? ' soon' : ''}${story === z ? ' story' : ''}${z === selected ? ' sel' : ''}`);
      b.type = 'button';
      b.style.left = `${def.pos.x}%`;
      b.style.top = `${def.pos.y}%`;
      b.append(el('span', 'zone-pin'), el('span', 'zone-name', `${open ? (story === z ? '★ ' : '') : '🔒 '}${def.label}`));
      b.setAttribute('aria-pressed', String(z === selected));
      b.setAttribute('aria-label', `${def.label}${open ? (story === z ? ', sigue la historia' : ', abierta') : ', cerrada'}`);
      b.addEventListener('click', () => {
        selected = z;
        render();
        map.querySelector<HTMLButtonElement>('.zone-node.sel')?.focus();
      });
      paper.append(b);
    }
    renderInfo();
  };

  const renderInfo = () => {
    const def = ZONES[selected];
    const open = zoneOpen(progress, selected);
    const box = $('zone-info');
    box.replaceChildren();
    box.append(el('h2', undefined, def.label), el('p', 'plot-about', def.about));
    const ul = el('ul', 'plot-now');
    ul.append(
      el('li', 'pro', `${def.duration / 60} minutos hasta la horda`),
      el('li', 'pro', `Botín: ${def.loot}`),
      el('li', 'con', `Peligro: ${def.danger}`),
    );
    box.append(ul);
    const line = storyLine(progress, selected);
    if (open && line) box.append(el('p', 'record story', line));
    const i = ZONE_ORDER.indexOf(selected);
    const why = !def.build
      ? 'Próximamente: llegará en otra parte de esta fase.'
      : !open
        ? `Se abre al terminar la historia de ${ZONES[ZONE_ORDER[i - 1]].label.toLowerCase()}.`
        : '';
    if (why) box.append(el('p', 'plot-next', why));
    const go = $<HTMLButtonElement>('zone-go');
    go.disabled = !open || !def.build;
    go.textContent = go.disabled ? 'Cerrada' : `Salir a ${def.label.toLowerCase()}`;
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
  render();
  $<HTMLButtonElement>('zone-go').focus();
}
