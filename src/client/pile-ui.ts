/**
 * La pila de la puerta: lo que no cupo en el almacén al volver. Se guarda cuando
 * hay sitio o se tira; mientras quede algo no se puede salir a saquear. Para hacer
 * sitio se desmontan trastos (con taller) o se tiran casillas del almacén.
 */
import { levelIn } from '../sim/base';
import { type ItemId, type ItemStack, ITEMS, mergeStacks } from '../sim/items';
import { storageCap } from './base-ui';
import { itemText } from './inventory';
import { dismantle, type Progress, saveProgress, stashAdd, stashRoom, stashTake, stashUsed } from './progress';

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
  stash: 'Todo lo que tienes guardado, por tipos. Tira lo que no quieras o desmonta trastos (con el taller) para hacer sitio.',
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

    // El almacén, ordenado por tipos.
    const box = $('pile-stash');
    box.replaceChildren();
    box.classList.toggle('wide', mode === 'bench');
    const shop = levelIn(progress.base, 'workshop');
    const bonus = shop >= 2 ? 1 : 0;
    const entries = (Object.entries(progress.stash.items) as [ItemId, number][])
      .filter(([id, n]) => n > 0 && (mode !== 'bench' || ITEMS[id].parts))
      .sort(([a], [b]) => KIND_ORDER.indexOf(ITEMS[a].kind) - KIND_ORDER.indexOf(ITEMS[b].kind) || ITEMS[a].label.localeCompare(ITEMS[b].label));
    for (const [id, n] of entries) {
      const it = ITEMS[id];
      const row = el('div', 'craft-row');
      const slots = Math.ceil(n / it.stack);
      const label = mode === 'bench' ? `${it.label} ×${n} → ${partsText(id, bonus)} cada uno` : `${it.label} ×${n} · ${slots} ${slots === 1 ? 'casilla' : 'casillas'}`;
      row.append(el('span', 'craft-name', label));
      const btns = el('span', 'row-btns');
      if (it.parts) {
        btns.append(
          button(shop > 0 ? 'Desmontar' : 'Taller 1', shop === 0, () => {
            const got = dismantle(progress.stash, id, bonus);
            msg = got ? `Desmontado: ${it.label.toLowerCase()} (${partsText(id, bonus)}).` : '';
            done();
          }),
        );
        if (mode === 'bench' && n > 1) {
          btns.append(
            button(`Desmontar los ${n}`, shop === 0, () => {
              let k = 0;
              while (dismantle(progress.stash, id, bonus)) k++;
              msg = `Desmontados: ${it.label.toLowerCase()} ×${k}.`;
              done();
            }),
          );
        }
      }
      if (mode !== 'bench') {
        // Una casilla: la pila empezada o, si no la hay, una llena.
        const loose = n % it.stack || it.stack;
        btns.append(
          button(it.stack > 1 ? `Tirar ${Math.min(n, loose)}` : 'Tirar', false, () => {
            stashTake(progress.stash, id, loose);
            msg = `Tirado: ${it.label.toLowerCase()} ×${Math.min(n, loose)}.`;
            done();
          }),
        );
      }
      row.append(btns);
      box.append(row);
    }
    if (mode !== 'bench') {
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
    }
    if (box.childElementCount === 0) box.append(el('p', 'plot-about', mode === 'bench' ? 'No tienes trastos que desmontar.' : 'El almacén está vacío.'));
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
