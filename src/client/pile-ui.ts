/**
 * La pila de la puerta: lo que no cupo en el almacén al volver. Se guarda cuando
 * hay sitio o se tira; mientras quede algo no se puede salir a saquear. Para hacer
 * sitio se desmontan trastos (con taller) o se tiran casillas del almacén.
 */
import { levelIn } from '../sim/base';
import { type ItemId, type ItemStack, ITEMS, mergeStacks } from '../sim/items';
import { storageCap } from './base-ui';
import { itemText, slot } from './inventory';
import { dismantle, dismantleBonus, dismantleCell, gridMove, gridRemove, gridSplit, type Progress, saveProgress, stashAdd, stashRoom, stashUsed, syncGrid } from './progress';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** «Hacha 72 %» (lo que le queda antes de romperse), como en la mochila. */
const name = (s: ItemStack) => itemText(s);

function button(text: string, disabled: boolean, onClick: () => void, cls = 'opt'): HTMLButtonElement {
  const b = el('button', cls, text);
  b.type = 'button';
  b.disabled = disabled;
  b.addEventListener('click', () => {
    if (!b.disabled) onClick();
  });
  return b;
}

/** Guarda del montón i lo que quepa; devuelve cuántos. */
function store(p: Progress, i: number): number {
  const s = p.pile[i];
  const k = stashRoom(p.stash, s, storageCap(p));
  if (k <= 0) return 0;
  stashAdd(p.stash, { ...s, n: k });
  s.n -= k;
  if (s.n <= 0) p.pile.splice(i, 1);
  return k;
}

/** Qué se abre: la pila de la puerta, el almacén (para ordenarlo) o la mesa de trabajo del taller. */
export type StashMode = 'pile' | 'stash' | 'bench';

const TITLE: Record<StashMode, string> = { pile: 'Pila de la puerta', stash: 'Almacén', bench: 'Mesa de trabajo' };
const ABOUT: Record<StashMode, string> = {
  pile: 'Lo que no cupo en el almacén. No puedes volver a salir hasta guardarlo o tirarlo: haz sitio desmontando trastos o tirando cosas del almacén.',
  stash: 'Todo lo que tienes guardado, en casillas. Arrastra para ordenar, separa pilas y tira o desmonta solo una parte.',
  bench: 'Los trastos del almacén que se pueden desmontar, y lo que da cada uno.',
};
/** Orden de los grupos al ordenar el almacén. */
const KIND_ORDER = ['material', 'ammo', 'consumable', 'gun', 'melee', 'armor', 'bag', 'plan', 'junk', 'quest'];

/** Lo que da desmontar un trasto, en texto. */
function partsText(id: ItemId, bonus: number): string {
  const parts = { ...ITEMS[id].parts } as Record<string, number>;
  const first = Object.keys(parts)[0];
  if (first) parts[first] += bonus;
  return Object.entries(parts)
    .map(([r, n]) => `${ITEMS[r as ItemId].label.toLowerCase()} ×${n}`)
    .join(', ');
}

/** Selector de cantidad: −, número y +. */
function amount(max: number, start: number): { el: HTMLElement; value: number; onChange: (v: number) => void } {
  const box = el('span', 'amount');
  const ctl = { el: box as HTMLElement, value: Math.max(1, Math.min(max, start)), onChange: (_v: number) => {} };
  const input = el('input', 'amount-n');
  input.type = 'number';
  input.min = '1';
  input.max = String(max);
  input.value = String(ctl.value);
  input.setAttribute('aria-label', 'Cantidad');
  const set = (v: number) => {
    ctl.value = Math.max(1, Math.min(max, Math.round(v) || 1));
    input.value = String(ctl.value);
    ctl.onChange(ctl.value);
  };
  input.addEventListener('change', () => set(Number(input.value)));
  const minus = button('−', false, () => set(ctl.value - 1), 'opt amount-btn');
  const plus = button('+', false, () => set(ctl.value + 1), 'opt amount-btn');
  const all = button('Todo', false, () => set(max), 'opt amount-btn');
  box.append(minus, input, plus, all);
  return ctl;
}

export function showPile(progress: Progress, onBack: () => void, note = '', mode: StashMode = 'pile', onBuild?: () => void): void {
  const panel = $('pile-screen');
  panel.hidden = false;
  $('menu').hidden = true;
  $('pile-title').textContent = TITLE[mode];
  $('pile-about').textContent = ABOUT[mode];
  $('pile-stash-title').textContent = mode === 'bench' ? 'Para desmontar' : 'En el almacén';
  const build = $<HTMLButtonElement>('pile-build');
  build.hidden = !onBuild;
  build.onclick = () => {
    panel.hidden = true;
    onBuild?.();
  };
  let msg = note;
  /** Casilla elegida del almacén, cantidad para separar/tirar/desmontar y casilla que se arrastra. */
  let sel = -1;
  let qty = 1;
  let dragFrom = -1;

  const render = () => {
    const cap = storageCap(progress);
    $('pile-space').textContent = `Almacén: ${stashUsed(progress.stash)} / ${cap} casillas ocupadas.`;
    $('pile-sec').hidden = mode === 'bench' || (mode === 'stash' && progress.pile.length === 0);

    const list = $('pile-list');
    list.replaceChildren();
    progress.pile.forEach((s, i) => {
      const row = el('div', 'craft-row');
      row.append(el('span', 'craft-name', name(s)));
      const fits = stashRoom(progress.stash, s, cap);
      const btns = el('span', 'row-btns');
      btns.append(
        button(fits >= s.n ? 'Guardar' : fits > 0 ? `Guardar ${fits}` : 'No cabe', fits === 0, () => {
          const k = store(progress, i);
          msg = `Guardado: ${ITEMS[s.id].label.toLowerCase()} ×${k}.`;
          done();
        }),
        button('Tirar', false, () => {
          progress.pile.splice(i, 1);
          msg = `Tirado: ${name(s).toLowerCase()}.`;
          done();
        }),
      );
      row.append(btns);
      list.append(row);
    });
    if (progress.pile.length === 0) list.append(el('p', 'plot-about', 'La pila está vacía: ya puedes salir.'));
    $<HTMLButtonElement>('pile-all').disabled = !progress.pile.some((s) => stashRoom(progress.stash, s, cap) > 0);

    const box = $('pile-stash');
    box.replaceChildren();
    box.classList.toggle('wide', mode === 'bench');
    box.classList.toggle('stash-box', mode !== 'bench');
    const shop = levelIn(progress.base, 'workshop');
    const bonus = dismantleBonus(progress, shop);
    if (mode === 'bench') renderBench(box, shop, bonus);
    else renderGrid(box, cap, shop, bonus);
    $('pile-msg').textContent = msg;
  };
  /** Recoloca el almacén por tipos, con las pilas juntas y los huecos al final. */
  const sortGrid = (cap: number) => {
    const st = progress.stash;
    const cells: ItemStack[] = [];
    for (const [id, n] of Object.entries(st.items) as [ItemId, number][]) {
      for (let left = n; left > 0; left -= ITEMS[id].stack) cells.push({ id, n: Math.min(left, ITEMS[id].stack) });
    }
    for (const g of st.gear) cells.push({ ...g, n: 1 });
    cells.sort(
      (a, b) =>
        KIND_ORDER.indexOf(ITEMS[a.id].kind) - KIND_ORDER.indexOf(ITEMS[b.id].kind) ||
        ITEMS[a.id].label.localeCompare(ITEMS[b.id].label) ||
        b.n - a.n ||
        (b.dur ?? 0) - (a.dur ?? 0),
    );
    st.grid = cells;
    syncGrid(st, cap);
  };

  /** Mesa de trabajo: cada trasto con su cantidad a desmontar. */
  const renderBench = (box: HTMLElement, shop: number, bonus: number) => {
    const entries = (Object.entries(progress.stash.items) as [ItemId, number][])
      .filter(([id, n]) => n > 0 && ITEMS[id].parts)
      .sort(([a], [b]) => ITEMS[a].label.localeCompare(ITEMS[b].label));
    for (const [id, n] of entries) {
      const it = ITEMS[id];
      const row = el('div', 'craft-row');
      row.append(el('span', 'craft-name', `${it.label} ×${n} → ${partsText(id, bonus)} cada uno`));
      const btns = el('span', 'row-btns');
      const q = amount(n, 1);
      const go = button(`Desmontar ${q.value}`, shop === 0, () => {
        let k = 0;
        while (k < q.value && dismantle(progress.stash, id, bonus)) k++;
        msg = `Desmontado: ${it.label.toLowerCase()} ×${k}.`;
        done();
      });
      q.onChange = (v) => (go.textContent = `Desmontar ${v}`);
      btns.append(q.el, go);
      row.append(btns);
      box.append(row);
    }
    if (entries.length === 0) box.append(el('p', 'plot-about', 'No tienes trastos que desmontar.'));
  };

  /** El almacén en casillas: arrastrar para mover, juntar o cambiar; clic para elegir y separar, tirar o desmontar. */
  const renderGrid = (box: HTMLElement, cap: number, shop: number, bonus: number) => {
    const grid = syncGrid(progress.stash, cap);
    if (sel >= grid.length || !grid[sel]) sel = -1;
    const tools = el('div', 'row-btns stash-tools');
    tools.append(
      button('Ordenar por tipos', false, () => {
        sortGrid(cap);
        sel = -1;
        msg = 'Ordenado por tipos y con las pilas juntas.';
        done();
      }),
    );
    box.append(tools);
    const wrap = el('div', 'slot-grid stash-grid');
    grid.forEach((c, i) => {
      const b = slot(c);
      if (i >= cap) b.classList.add('over-cap');
      if (i === sel) b.classList.add('sel');
      b.addEventListener('click', () => {
        sel = sel === i || !c ? -1 : i;
        qty = c ? Math.max(1, Math.floor(c.n / 2)) : 1;
        render();
      });
      if (c) {
        b.draggable = true;
        b.addEventListener('dragstart', (ev) => {
          dragFrom = i;
          ev.dataTransfer?.setData('text/plain', String(i));
          b.classList.add('dragging');
        });
        b.addEventListener('dragend', () => b.classList.remove('dragging'));
      }
      b.addEventListener('dragover', (ev) => {
        if (dragFrom < 0) return;
        ev.preventDefault();
        b.classList.add('over');
      });
      b.addEventListener('dragleave', () => b.classList.remove('over'));
      b.addEventListener('drop', (ev) => {
        ev.preventDefault();
        const from = dragFrom;
        dragFrom = -1;
        if (from < 0 || from === i) return;
        gridMove(progress.stash, from, i, cap);
        if (sel === from) sel = i;
        msg = '';
        done();
      });
      wrap.append(b);
    });
    box.append(wrap);

    // Lo elegido: qué es y qué se puede hacer con una parte.
    const info = el('div', 'stash-info');
    const c = sel >= 0 ? grid[sel] : null;
    if (!c) {
      info.append(el('p', 'plot-about', 'Arrastra una casilla a otra para moverla, juntarla con la misma pila o cambiarlas. Haz clic en una para separarla, tirar una parte o desmontarla.'));
      box.append(info);
      return;
    }
    const it = ITEMS[c.id];
    info.append(el('p', 'bag-name', name(c)));
    const btns = el('div', 'row-btns');
    const q = amount(c.n, Math.min(qty, c.n));
    const hasRoom = grid.slice(0, cap).includes(null);
    const split = button(`Separar ${q.value}`, c.n < 2 || q.value >= c.n || !hasRoom, () => {
      gridSplit(progress.stash, sel, q.value, cap);
      msg = `Separado: ${it.label.toLowerCase()} ×${q.value} en otra casilla.`;
      done();
    });
    const drop = button(`Tirar ${q.value}`, false, () => {
      const got = gridRemove(progress.stash, sel, q.value, cap);
      msg = got ? `Tirado: ${it.label.toLowerCase()} ×${got.n}.` : '';
      done();
    });
    const parts = it.parts
      ? button(shop > 0 ? `Desmontar ${q.value}` : 'Desmontar (taller 1)', shop === 0, () => {
          const got = dismantleCell(progress.stash, sel, q.value, bonus, cap);
          msg = got
            ? `Desmontado: ${it.label.toLowerCase()} ×${q.value} → ${Object.entries(got).map(([r, n]) => `${ITEMS[r as ItemId].label.toLowerCase()} ×${n}`).join(', ')}.`
            : '';
          done();
        })
      : null;
    q.onChange = (v) => {
      qty = v;
      split.textContent = `Separar ${v}`;
      split.disabled = c.n < 2 || v >= c.n || !hasRoom;
      drop.textContent = `Tirar ${v}`;
      if (parts && shop > 0) parts.textContent = `Desmontar ${v}`;
    };
    if (c.n > 1) btns.append(q.el, split);
    btns.append(drop);
    if (parts) btns.append(parts);
    info.append(btns);
    box.append(info);
  };

  const done = () => {
    progress.pile = mergeStacks(progress.pile);
    saveProgress(progress);
    render();
  };

  $<HTMLButtonElement>('pile-all').onclick = () => {
    let k = 0;
    for (let i = progress.pile.length - 1; i >= 0; i--) k += store(progress, i);
    msg = k > 0 ? `Guardado lo que cabía (${k}).` : 'No cabe nada más.';
    done();
  };
  render();
  const back = $<HTMLButtonElement>('pile-back');
  back.onclick = () => {
    panel.hidden = true;
    onBack();
  };
  back.focus();
}
