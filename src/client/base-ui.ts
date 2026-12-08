/**
 * Pantalla de la base principal: cada edificio en su parcela, con su nivel, lo
 * que da y lo que cuesta subirlo (se paga con lo del almacén).
 */
import { BUILDING_MAX, BUILDING_ORDER, BUILDINGS, BUILDINGS_LATER, type BuildingId, levelIn, RECIPES } from '../sim/base';
import { MELEE } from '../sim/constants';
import { fullDur, ITEMS } from '../sim/items';
import type { MeleeId, Resource } from '../sim/types';
import { type Progress, saveProgress, stashAdd } from './progress';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const have = (p: Progress, r: Resource) => p.stash.items[r] ?? 0;

function canPay(p: Progress, cost: Partial<Record<Resource, number>>): boolean {
  return (Object.entries(cost) as [Resource, number][]).every(([r, n]) => have(p, r) >= n);
}

function pay(p: Progress, cost: Partial<Record<Resource, number>>): void {
  for (const [r, n] of Object.entries(cost) as [Resource, number][]) {
    p.stash.items[r] = have(p, r) - n;
    if (!p.stash.items[r]) delete p.stash.items[r];
  }
}

/** Armas cuerpo a cuerpo del almacén que no están al 100 %. */
function worn(p: Progress) {
  return p.stash.gear.filter((g) => g.id.startsWith('melee_') && g.dur !== undefined && g.dur < MELEE[g.id.slice(6) as MeleeId].durability);
}

export function showBase(progress: Progress, onBack: () => void): void {
  const panel = $('base-screen');
  panel.hidden = false;
  $('menu').hidden = true;
  let msg = '';

  const render = () => {
    const list = $('base-plots');
    list.replaceChildren();
    for (const id of BUILDING_ORDER) list.append(card(id));
    for (const l of BUILDINGS_LATER) {
      const c = el('div', 'plot later');
      c.append(el('h2', undefined, l.label), el('p', 'plot-about', `Próximamente: ${l.when}`));
      list.append(c);
    }
    renderCraft();
    $('base-msg').textContent = msg;
  };

  /** Recetas del taller: las que pide más nivel salen apagadas con lo que falta. */
  const renderCraft = () => {
    const box = $('base-craft');
    box.replaceChildren();
    const shop = levelIn(progress.base, 'workshop');
    if (shop < 1) {
      box.append(el('p', 'plot-about', 'Construye el taller para fabricar vendas, munición, granadas y ropa.'));
      return;
    }
    for (const r of RECIPES) {
      const row = el('div', 'craft-row');
      const name = `${ITEMS[r.makes.id].label}${r.makes.n > 1 ? ` ×${r.makes.n}` : ''}`;
      row.append(el('span', 'craft-name', name));
      const cost = el('span', 'plot-cost');
      for (const [res, n] of Object.entries(r.cost) as [Resource, number][]) {
        cost.append(el('span', have(progress, res) >= n ? 'cost ok' : 'cost short', `${n} ${ITEMS[res].label.toLowerCase()} (${have(progress, res)})`));
      }
      row.append(cost);
      const btn = el('button', 'opt', shop >= r.workshop ? 'Fabricar' : `Taller ${r.workshop}`);
      btn.type = 'button';
      btn.disabled = shop < r.workshop || !canPay(progress, r.cost);
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        pay(progress, r.cost);
        stashAdd(progress.stash, { id: r.makes.id, n: r.makes.n, dur: fullDur(r.makes.id, (m) => MELEE[m].durability) });
        saveProgress(progress);
        msg = `Fabricado: ${name.toLowerCase()}.`;
        render();
      });
      row.append(btn);
      box.append(row);
    }
  };

  const card = (id: BuildingId): HTMLElement => {
    const b = BUILDINGS[id];
    const lv = levelIn(progress.base, id);
    const c = el('div', lv > 0 ? 'plot built' : 'plot');
    const head = el('div', 'plot-head');
    head.append(el('h2', undefined, b.label));
    const pips = el('span', 'pips');
    pips.setAttribute('aria-label', `Nivel ${lv} de ${BUILDING_MAX}`);
    for (let i = 0; i < BUILDING_MAX; i++) pips.append(el('span', i < lv ? 'pip on' : 'pip'));
    head.append(pips);
    c.append(head, el('p', 'plot-about', b.about));
    const now = el('ul', 'plot-now');
    for (let i = 0; i < lv; i++) now.append(el('li', 'pro', b.levels[i].text));
    if (lv > 0) c.append(now);
    if (lv < BUILDING_MAX) {
      const next = b.levels[lv];
      c.append(el('p', 'plot-next', `${lv === 0 ? 'Construir' : `Nivel ${lv + 1}`}: ${next.text.toLowerCase()}`));
      const cost = el('p', 'plot-cost');
      for (const [r, n] of Object.entries(next.cost) as [Resource, number][]) {
        const ok = have(progress, r) >= n;
        cost.append(el('span', ok ? 'cost ok' : 'cost short', `${n} ${ITEMS[r].label.toLowerCase()} (${have(progress, r)})`));
      }
      c.append(cost);
      const btn = el('button', 'btn small', lv === 0 ? 'Construir' : 'Mejorar');
      btn.type = 'button';
      btn.disabled = !canPay(progress, next.cost);
      btn.addEventListener('click', () => {
        if (!canPay(progress, next.cost)) return;
        pay(progress, next.cost);
        progress.base[id] = lv + 1;
        saveProgress(progress);
        msg = lv === 0 ? `${b.label} construido.` : `${b.label}: nivel ${lv + 1}.`;
        render();
      });
      c.append(btn);
    } else {
      c.append(el('p', 'plot-next', 'Al máximo'));
    }
    // Taller de nivel 3: reparar armas cuerpo a cuerpo del almacén.
    if (id === 'workshop' && lv >= 3) {
      const list = worn(progress);
      const fix = el('button', 'btn small secondary', `Reparar armas (${list.length})`);
      fix.type = 'button';
      fix.disabled = list.length === 0;
      fix.addEventListener('click', () => {
        for (const g of worn(progress)) g.dur = MELEE[g.id.slice(6) as MeleeId].durability;
        saveProgress(progress);
        msg = 'Armas reparadas.';
        render();
      });
      c.append(fix);
    }
    return c;
  };

  render();
  const back = $<HTMLButtonElement>('base-back');
  back.onclick = () => {
    panel.hidden = true;
    onBack();
  };
  back.focus();
}
