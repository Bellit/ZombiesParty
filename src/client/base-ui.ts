/**
 * Pantalla de la base principal: cada edificio en su parcela, con su nivel, lo
 * que da y lo que cuesta subirlo. Los niveles cuestan mucho: vas aportando lo
 * que tengas cada vez que vuelves y el nivel sube al completarlo. Debajo, lo que
 * se fabrica en cada edificio y la mejora de mochilas.
 */
import {
  BUILDING_MAX,
  BUILDING_ORDER,
  BUILDINGS,
  BUILDINGS_LATER,
  type BuildingId,
  type Cost,
  type ItemCost,
  levelIn,
  RECIPES,
  remaining,
  STORAGE_SLOTS,
} from '../sim/base';
import { GUN_ORDER, GUN_UP, GUN_UP_MAX, GUN_UP_ORDER, gunStats, gunUpCost, gunUpLevel, GUNS, MELEE } from '../sim/constants';
import { BAG_IDS, type BagId, bagInfo, bagNext, fullDur, ITEMS } from '../sim/items';
import type { MeleeId, Resource } from '../sim/types';
import type { ItemId } from '../sim/items';
import { type Progress, saveProgress, stashAdd, stashRoom, stashTake, stashUsed } from './progress';
import { BARRACKS_BEDS, SURVIVORS } from '../sim/survivors';
import { OWN_VEHICLE_ORDER, OWN_VEHICLES, VEHICLE_REPAIR } from '../sim/garage';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const have = (p: Progress, r: ItemId) => p.stash.items[r] ?? 0;
const resName = (r: ItemId) => ITEMS[r].label.toLowerCase();

function canPay(p: Progress, cost: ItemCost): boolean {
  return (Object.entries(cost) as [ItemId, number][]).every(([r, n]) => have(p, r) >= n);
}

function pay(p: Progress, cost: ItemCost): void {
  for (const [r, n] of Object.entries(cost) as [ItemId, number][]) stashTake(p.stash, r, n);
}

/** Casillas del almacén con el nivel actual del edificio. */
/** Casillas del almacén: las de su nivel y las que suma Sara. */
export const storageCap = (p: Progress) => STORAGE_SLOTS[levelIn(p.base, 'storage')] + p.survivors.reduce((n, s) => n + (SURVIVORS[s].storage ?? 0), 0);

/** Coste de subir una mochila al siguiente nivel. */
export const BAG_UPGRADE: Record<2 | 3, { cost: Cost; workshop: number }> = {
  2: { cost: { cloth: 20, metal: 10 }, workshop: 1 },
  3: { cost: { cloth: 40, metal: 25, parts: 5 }, workshop: 2 },
};

/** Armas cuerpo a cuerpo del almacén que no están al 100 %. */
function worn(p: Progress) {
  return p.stash.gear.filter((g) => g.id.startsWith('melee_') && g.dur !== undefined && g.dur < MELEE[g.id.slice(6) as MeleeId].durability);
}

/** Barra pequeña con lo aportado de un material. */
function payBar(r: Resource, paid: number, need: number, has: number): HTMLElement {
  const row = el('div', 'pay-row');
  row.append(el('span', 'pay-name', `${ITEMS[r].label} ${paid}/${need}`));
  const bar = el('span', 'pay-bar');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', `${ITEMS[r].label} aportada`);
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', String(need));
  bar.setAttribute('aria-valuenow', String(paid));
  const fill = el('span');
  fill.style.transform = `scaleX(${Math.min(1, paid / need)})`;
  bar.append(fill);
  row.append(el('span', has > 0 && paid < need ? 'pay-have' : 'pay-have none', `tienes ${has}`), bar);
  return row;
}

export function showBase(progress: Progress, onBack: () => void, focus?: BuildingId): void {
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
    $('base-space').textContent = `Almacén: ${stashUsed(progress.stash)} / ${storageCap(progress)} casillas ocupadas. Lo que no quepa al volver espera en la pila de la puerta.`;
    renderCraft();
    renderBags();
    renderOrders();
    $('base-msg').textContent = msg;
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
      const paid = progress.basePaid[id] ?? {};
      c.append(el('p', 'plot-next', `${lv === 0 ? 'Para construirlo' : `Para el nivel ${lv + 1}`}: ${next.text.toLowerCase()}`));
      const bars = el('div', 'pay-list');
      for (const [r, n] of Object.entries(next.cost) as [Resource, number][]) bars.append(payBar(r, paid[r] ?? 0, n, have(progress, r)));
      c.append(bars);
      const left = remaining(next.cost, paid);
      const can = (Object.entries(left) as [Resource, number][]).some(([r]) => have(progress, r) > 0);
      const btn = el('button', 'btn small', 'Aportar lo que tengo');
      btn.type = 'button';
      btn.disabled = !can;
      btn.addEventListener('click', () => {
        const p = (progress.basePaid[id] ??= {});
        const given: string[] = [];
        for (const [r, n] of Object.entries(remaining(next.cost, p)) as [Resource, number][]) {
          const k = stashTake(progress.stash, r, n);
          if (k > 0) {
            p[r] = (p[r] ?? 0) + k;
            given.push(`${k} ${resName(r)}`);
          }
        }
        if (Object.keys(remaining(next.cost, p)).length === 0) {
          progress.base[id] = lv + 1;
          delete progress.basePaid[id];
          msg = lv === 0 ? `¡${b.label} construido!` : `¡${b.label}: nivel ${lv + 1}!`;
        } else {
          msg = `${b.label}: aportas ${given.join(', ')}.`;
        }
        saveProgress(progress);
        render();
      });
      c.append(btn);
    } else {
      c.append(el('p', 'plot-next', 'Al máximo'));
    }
    // Garaje: tus vehículos y reparar los destrozados.
    if (id === 'garage' && lv > 0 && progress.garage.wrecked.length > 0) {
      const ul = el('ul', 'plot-now');
      for (const v of OWN_VEHICLE_ORDER) {
        const d = OWN_VEHICLES[v];
        if (lv < d.level) continue;
        const wrecked = progress.garage.wrecked.includes(v);
        if (!wrecked) continue;
        const li = el('li', wrecked ? 'con' : 'pro', `${d.label}: destrozado`);
        if (wrecked) {
          const fix = el('button', 'opt', `Reparar (${Object.entries(VEHICLE_REPAIR).map(([r, n]) => `${n} ${resName(r as ItemId)}`).join(', ')})`);
          fix.type = 'button';
          fix.disabled = !canPay(progress, VEHICLE_REPAIR);
          fix.addEventListener('click', () => {
            if (fix.disabled) return;
            pay(progress, VEHICLE_REPAIR);
            progress.garage.wrecked = progress.garage.wrecked.filter((x) => x !== v);
            saveProgress(progress);
            msg = `${d.label} reparado.`;
            render();
          });
          li.append(' ', fix);
        }
        ul.append(li);
      }
      c.append(ul);
    }
    // Barracones: quién vive aquí y qué hace por ti.
    if (id === 'barracks') {
      const beds = BARRACKS_BEDS[lv];
      const folk = progress.survivors;
      c.append(el('p', 'plot-next', `Camas: ${folk.length} / ${beds}${folk.length >= beds ? ' (llenos: amplíalos para rescatar a más)' : ''}`));
      if (folk.length > 0) {
        const ul = el('ul', 'plot-now');
        for (const s of folk) ul.append(el('li', 'pro', `${SURVIVORS[s].name} (${SURVIVORS[s].job.toLowerCase()}): ${SURVIVORS[s].perk.toLowerCase()}`));
        c.append(ul);
      } else {
        c.append(el('p', 'plot-about', (progress.story.hospital ?? 0) >= 3 ? 'Busca supervivientes en las zonas: sus pistas salen al rebuscar.' : 'Los rescates empiezan al terminar la historia del hospital.'));
      }
    }
    // Armería: mejoras de las armas de fuego (cargador, recarga y daño; el nivel lo pone la armería).
    if (id === 'armory' && lv > 0) {
      const known = GUN_ORDER.filter((g) => g === 'pistol' || progress.weapons.includes(g) || (progress.stash.items[`gun_${g}` as ItemId] ?? 0) > 0);
      const box = el('div', 'gun-ups');
      box.append(el('h3', undefined, 'Mejoras de armas'));
      for (const g of known) {
        const row = el('div', 'gun-up-row');
        const st = gunStats(g, progress.gunUps);
        row.append(el('span', 'craft-name', `${GUNS[g].label} · cargador ${st.mag} · recarga ${st.reload.toFixed(1)} s · daño ${Math.round(st.damage)}`));
        const ups = el('div', 'gun-up-opts');
        for (const u of GUN_UP_ORDER) {
          const n = gunUpLevel(progress.gunUps, g, u);
          if (n >= GUN_UP_MAX) {
            ups.append(el('span', 'cost ok', `${GUN_UP[u].label} ${n}/${GUN_UP_MAX}: al máximo`));
            continue;
          }
          const cost = gunUpCost(u, n + 1);
          const btn = el('button', 'opt', `${GUN_UP[u].label} ${n}→${n + 1} (${Object.entries(cost).map(([r, k]) => `${k} ${resName(r as ItemId)}`).join(', ')})`);
          btn.type = 'button';
          btn.title = GUN_UP[u].text(n + 1);
          const short = lv < n + 1;
          if (short) btn.textContent = `${GUN_UP[u].label} ${n}→${n + 1}: armería ${n + 1}`;
          btn.disabled = short || !canPay(progress, cost);
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            pay(progress, cost);
            const gu = (progress.gunUps[g] ??= {});
            gu[u] = n + 1;
            saveProgress(progress);
            msg = `${GUNS[g].label}: ${GUN_UP[u].text(n + 1).toLowerCase()}.`;
            render();
          });
          ups.append(btn);
        }
        row.append(ups);
        box.append(row);
      }
      c.append(box);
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

  const costLine = (cost: ItemCost) => {
    const line = el('span', 'plot-cost');
    for (const [r, n] of Object.entries(cost) as [ItemId, number][]) {
      line.append(el('span', have(progress, r) >= n ? 'cost ok' : 'cost short', `${n} ${resName(r)} (${have(progress, r)})`));
    }
    return line;
  };

  /** Recetas de cada edificio; lo que pide más nivel o un plano sale apagado. */
  const renderCraft = () => {
    const box = $('base-craft');
    box.replaceChildren();
    for (const r of RECIPES) {
      const lv = levelIn(progress.base, r.at);
      const known = !r.plan || progress.stash.plans.includes(r.plan);
      if (lv === 0 && !known) continue;
      const row = el('div', 'craft-row');
      const name = `${ITEMS[r.makes.id].label}${r.makes.n > 1 ? ` ×${r.makes.n}` : ''}`;
      row.append(el('span', 'craft-name', `${name} · ${BUILDINGS[r.at].label.toLowerCase()}${r.slow ? ' · tarda una salida' : ''}`));
      row.append(costLine(r.cost));
      const why = !known ? 'Falta el plano' : lv < r.level ? `${BUILDINGS[r.at].label} ${r.level}` : null;
      const btn = el('button', 'opt', why ?? (r.slow ? 'Encargar' : 'Fabricar'));
      btn.type = 'button';
      const dur = fullDur(r.makes.id, (m) => MELEE[m].durability);
      const fits = r.slow || stashRoom(progress.stash, { id: r.makes.id, n: r.makes.n, dur }, storageCap(progress)) >= r.makes.n;
      btn.disabled = why !== null || !canPay(progress, r.cost) || !fits;
      if (!fits && why === null) btn.title = 'El almacén está lleno';
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        pay(progress, r.cost);
        if (r.slow) {
          progress.orders.push({ id: r.makes.id, n: r.makes.n, dur });
          msg = `Encargado: ${name.toLowerCase()}. Estará listo al volver de la próxima salida.`;
        } else {
          stashAdd(progress.stash, { id: r.makes.id, n: r.makes.n, dur });
          msg = `Fabricado: ${name.toLowerCase()}.`;
        }
        saveProgress(progress);
        render();
      });
      row.append(btn);
      box.append(row);
    }
    if (box.childElementCount === 0) box.append(el('p', 'plot-about', 'Construye la zona médica o la armería para fabricar.'));
  };

  /** Mejorar mochilas del almacén en el taller. */
  const renderBags = () => {
    const box = $('base-bags');
    box.replaceChildren();
    const shop = levelIn(progress.base, 'workshop');
    const bags = BAG_IDS.filter((b) => (progress.stash.items[b] ?? 0) > 0 && bagNext(b));
    if (bags.length === 0) {
      box.append(el('p', 'plot-about', 'No tienes mochilas que mejorar. Se encuentran en las salidas.'));
      return;
    }
    for (const b of bags) {
      const next = bagNext(b)!;
      const up = BAG_UPGRADE[bagInfo(next).level as 2 | 3];
      const row = el('div', 'craft-row');
      row.append(el('span', 'craft-name', `${ITEMS[b].label} → ${ITEMS[next].label}`), costLine(up.cost));
      const btn = el('button', 'opt', shop >= up.workshop ? 'Mejorar' : `Taller ${up.workshop}`);
      btn.type = 'button';
      btn.disabled = shop < up.workshop || !canPay(progress, up.cost);
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        pay(progress, up.cost);
        stashTake(progress.stash, b as BagId, 1);
        stashAdd(progress.stash, { id: next, n: 1 });
        saveProgress(progress);
        msg = `Mochila mejorada: ${ITEMS[next].label}.`;
        render();
      });
      row.append(btn);
      box.append(row);
    }
  };

  const renderOrders = () => {
    const box = $('base-orders');
    box.hidden = progress.orders.length === 0;
    box.textContent = progress.orders.length
      ? `Encargado (listo al volver de la próxima salida): ${progress.orders.map((o) => ITEMS[o.id].label.toLowerCase()).join(', ')}.`
      : '';
  };

  render();
  // Desde el mapa de la base: la parcela que tenías delante, a la vista y resaltada.
  if (focus) {
    const i = BUILDING_ORDER.indexOf(focus);
    const plot = $('base-plots').children[i] as HTMLElement | undefined;
    plot?.classList.add('focus');
    plot?.scrollIntoView({ block: 'center' });
  }
  const back = $<HTMLButtonElement>('base-back');
  back.onclick = () => {
    panel.hidden = true;
    onBack();
  };
  back.focus({ preventScroll: !!focus });
}
