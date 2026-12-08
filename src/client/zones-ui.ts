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

export function showZones(progress: Progress, onPick: (z: ZoneId) => void, onBack: () => void): void {
  const panel = $('zones-screen');
  panel.hidden = false;
  $('menu').hidden = true;
  let selected: ZoneId = storyZone(progress) ?? 'pueblo';

  const map = $('zone-map');
  const render = () => {
    map.replaceChildren();
    // Camino de la historia, de zona en zona.
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('zone-path');
    const base = { x: 18, y: 72 };
    const pts = [base, ...ZONE_ORDER.map((z) => ZONES[z].pos)];
    for (let i = 1; i < pts.length; i++) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(pts[i - 1].x));
      line.setAttribute('y1', String(pts[i - 1].y));
      line.setAttribute('x2', String(pts[i].x));
      line.setAttribute('y2', String(pts[i].y));
      const z = i === 1 ? 'pueblo' : ZONE_ORDER[i - 1];
      line.setAttribute('class', zoneOpen(progress, z) ? 'open' : '');
      svg.append(line);
    }
    map.append(svg);
    const home = el('span', 'zone-home', 'Tu base');
    home.style.left = `${base.x}%`;
    home.style.top = `${base.y}%`;
    map.append(home);

    for (const z of ZONE_ORDER) {
      const def = ZONES[z];
      const open = zoneOpen(progress, z);
      const b = el('button', `zone-node${open ? ' open' : ''}${!def.build ? ' soon' : ''}${z === selected ? ' sel' : ''}`);
      b.type = 'button';
      b.style.left = `${def.pos.x}%`;
      b.style.top = `${def.pos.y}%`;
      b.append(el('span', 'zone-dot', open ? (storyZone(progress) === z ? '★' : '●') : '🔒'), el('span', 'zone-name', def.label));
      b.setAttribute('aria-pressed', String(z === selected));
      b.addEventListener('click', () => {
        selected = z;
        render();
      });
      map.append(b);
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
