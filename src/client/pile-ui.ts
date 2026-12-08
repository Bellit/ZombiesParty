/**
 * La pila de la puerta: lo que no cupo en el almacén al volver. Se guarda cuando
 * hay sitio o se tira; mientras quede algo no se puede salir a saquear. Para hacer
 * sitio se desmontan trastos (con taller) o se tiran casillas del almacén.
 */
import { levelIn } from '../sim/base';
import { type ItemId, type ItemStack, ITEMS, mergeStacks } from '../sim/items';
import { storageCap } from './base-ui';
import { dismantle, type Progress, saveProgress, stashAdd, stashRoom, stashTake, stashUsed } from './progress';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const name = (s: ItemStack) => `${ITEMS[s.id].label}${s.n > 1 ? ` ×${s.n}` : ''}${s.dur !== undefined ? ` (${Math.round(s.dur)})` : ''}`;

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

export function showPile(progress: Progress, onBack: () => void, note = ''): void {
  const panel = $('pile-screen');
  panel.hidden = false;
  $('menu').hidden = true;
  let msg = note;

  const render = () => {
    const cap = storageCap(progress);
    $('pile-space').textContent = `Almacén: ${stashUsed(progress.stash)} / ${cap} casillas ocupadas.`;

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

    // El almacén, para hacer sitio.
    const box = $('pile-stash');
    box.replaceChildren();
    const shop = levelIn(progress.base, 'workshop');
    for (const [id, n] of Object.entries(progress.stash.items) as [ItemId, number][]) {
      if (!n) continue;
      const it = ITEMS[id];
      const row = el('div', 'craft-row');
      row.append(el('span', 'craft-name', `${it.label} ×${n} · ${Math.ceil(n / it.stack)} ${Math.ceil(n / it.stack) === 1 ? 'casilla' : 'casillas'}`));
      const btns = el('span', 'row-btns');
      if (it.parts) {
        btns.append(
          button(shop > 0 ? 'Desmontar' : 'Taller 1', shop === 0, () => {
            const got = dismantle(progress.stash, id, shop >= 2 ? 1 : 0);
            msg = got ? `Desmontado: ${it.label.toLowerCase()}.` : '';
            done();
          }),
        );
      }
      // Una casilla: la pila empezada o, si no la hay, una llena.
      const loose = n % it.stack || it.stack;
      btns.append(
        button(it.stack > 1 ? `Tirar ${Math.min(n, loose)}` : 'Tirar', false, () => {
          stashTake(progress.stash, id, loose);
          msg = `Tirado: ${it.label.toLowerCase()} ×${Math.min(n, loose)}.`;
          done();
        }),
      );
      row.append(btns);
      box.append(row);
    }
    progress.stash.gear.forEach((g, i) => {
      const row = el('div', 'craft-row');
      row.append(el('span', 'craft-name', name(g)));
      const btns = el('span', 'row-btns');
      btns.append(
        button('Tirar', false, () => {
          progress.stash.gear.splice(i, 1);
          msg = `Tirado: ${ITEMS[g.id].label.toLowerCase()}.`;
          done();
        }),
      );
      row.append(btns);
      box.append(row);
    });
    $('pile-msg').textContent = msg;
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
