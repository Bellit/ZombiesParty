/**
 * Mochila en pantalla: barra de uso rápido, la mochila abierta (Tab), la ventana de
 * rebuscar y la pantalla de equipo antes de salir. Todo en HTML, como el resto del HUD.
 */
import { bagMaxWeight, CONSUMABLE } from '../sim/items';
import { levelIn } from '../sim/base';
import { MELEE } from '../sim/constants';
import {
  ARMOR,
  BAGS,
  ITEMS,
  ITEM_COLOR,
  type ArmorId,
  type BagId,
  type BagRow,
  type ItemId,
  type ItemStack,
  bagAdd,
  bagFill,
  bagRoom,
  bagWeight,
  weightSpeed,
  WEIGHT,
  type Bag,
  fullDur,
  newBag,
} from '../sim/items';
import type { GunId, InvOp, MeleeId, PlayerState, Resource } from '../sim/types';
import type { RaidKit, World } from '../sim/world';
import { dismantle, type Progress, saveProgress, type Stash, stashAdd, stashTake } from './progress';

const ICON: Record<ItemId, string> = {
  wood: '🪵', metal: '🔩', parts: '🔌', fuel: '⛽', cloth: '🧵', chemicals: '🧪',
  ammo: '•', shells: '▮', rifleAmmo: '❙',
  food: '🥫', fruit: '🍎', bandage: '🩹', adrenaline: '💉', grenade: '💣',
  toaster: '🍞', radio: '📻', sheets: '🛏', pipe: '🔧', battery: '🔋', cleaner: '🧴', oldClothes: '👕', tools: '🧰',
  fanny: '👝',
  sport1: '🎒', sport2: '🎒', sport3: '🎒', tactical1: '🎒', tactical2: '🎒', tactical3: '🎒',
  hiker1: '🏔', hiker2: '🏔', hiker3: '🏔', military1: '🧳', military2: '🧳', military3: '🧳',
  plan_machete: '📜', plan_axe: '📜', plan_shotgun: '📜', plan_rifle: '📜',
  q_insulin: '💊', q_photo: '🖼', q_keys: '🔑', q_diary: '📓', q_tape: '📼', q_ring: '💍', q_cashbox: '💰', q_radio: '📻', q_map: '🗺', q_letter: '✉',
  q_walkie: '📻', q_seeds: '🌱', q_vaccine: '💉', q_logbook: '📒', q_tractorkey: '🔑', q_honey: '🍯', q_toy: '🧸', q_recipe: '📖', q_eggs: '🥚',
  q_truckbattery: '🔋', q_codes: '🔢', q_forkliftkey: '🔑', q_invoice: '🧾', q_manifest: '📋', q_toolbox: '🧰', q_wallet: '👛', q_thermos: '☕',
  q_badge: '⭐', q_evidence: '🛍️', q_cellkeys: '🗝️', q_cctv: '📼', q_ledger: '📒', q_pills: '💊', q_patrolradio: '📻', q_dispatch: '📁',
  jacket: '🧥', helmet: '⛑', vest: '🦺',
  gun_pistol: '🔫', gun_shotgun: '🔫', gun_rifle: '🔫',
  melee_bat: '🏏', melee_axe: '🪓', melee_machete: '🔪',
};

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** Iconos en pixel art como imágenes (los pone la escena al crear las texturas). */
export const ICON_URL = new Map<ItemId, string>();
const meleeDur = (m: MeleeId) => MELEE[m].durability;

/** «12,5 / 20 kg» (y «lento» si el peso ya te frena). */
export function weightText(bag: Bag): string {
  const w = bagWeight(bag);
  const fmt = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
  return `${fmt(w)} / ${fmt(bagMaxWeight(bag))} kg${weightSpeed(bag) < 1 ? ' · lento' : ''}`;
}

/** «Hacha 64 %», «Balas ×45». */
export function itemText(s: ItemStack): string {
  const def = ITEMS[s.id];
  const full = fullDur(s.id, meleeDur);
  const wear = full && s.dur !== undefined ? ` ${Math.ceil((s.dur / full) * 100)} %` : '';
  return `${def.label}${s.n > 1 ? ` ×${s.n}` : ''}${wear}`;
}

/** Qué hace un objeto y cuánto pesa, para la ayuda de la casilla elegida. */
function itemHint(id: ItemId): string {
  const w = WEIGHT[id];
  return `${itemUse(id)} Pesa ${w < 0.1 ? `${Math.round(w * 1000)} g` : `${w.toLocaleString('es-ES')} kg`}${ITEMS[id].stack > 1 ? ' cada uno' : ''}.`;
}

function itemUse(id: ItemId): string {
  const def = ITEMS[id];
  switch (def.kind) {
    case 'consumable':
      if (id === 'grenade') return `Se lanza hacia el cursor (hasta ${CONSUMABLE.grenade.range} m). Hace ruido.`;
      if (id === 'adrenaline') return `Corres más durante ${CONSUMABLE.adrenaline.time} s.`;
      return `Cura ${CONSUMABLE[id as 'food' | 'fruit' | 'bandage'].heal} de vida${id === 'bandage' ? ' (un golpe corta el vendaje)' : ' poco a poco'}.`;
    case 'armor': {
      const a = ARMOR[id as ArmorId];
      return `${a.slot === 'head' ? 'Cabeza' : 'Cuerpo'}: quita un ${Math.round(a.reduce * 100)} % del daño y se gasta con los golpes.`;
    }
    case 'bag':
    {
      const b = BAGS[id as BagId];
      return `${b.slots} casillas, ${b.quick} de uso rápido, ${b.pocket} de bolsillo seguro${b.belt ? ` y ${b.belt} de munición` : ''}; aguanta ${b.maxWeight} kg.`;
    }
    case 'plan':
      return 'Plano de un arma: al volver, se aprende y se fabrica en la armería.';
    case 'junk': {
      const parts = Object.entries(def.parts ?? {}).map(([r, n]) => `${n} ${ITEMS[r as Resource].label.toLowerCase()}`);
      return `Se desmonta en la base: ${parts.join(', ')}.`;
    }
    case 'gun':
      return 'Arma de fuego: úsala para cambiarla por la de la mano.';
    case 'melee':
      return 'Cuerpo a cuerpo: úsala para cambiarla por la de la mano.';
    case 'ammo':
      return 'Munición: la usa el arma de la mano directamente de la mochila.';
    default:
      return 'Material para construir y fabricar en la base.';
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Una casilla: icono, número y barra de desgaste. */
function slot(s: ItemStack | null, key?: string): HTMLButtonElement {
  const b = el('button', 'slot');
  b.type = 'button';
  if (key) b.append(el('kbd', 'slot-key', key));
  if (!s) {
    b.classList.add('empty');
    b.setAttribute('aria-label', 'Casilla vacía');
    return b;
  }
  const def = ITEMS[s.id];
  b.style.setProperty('--tint', hex(ITEM_COLOR[def.kind]));
  const url = ICON_URL.get(s.id);
  if (url) {
    const img = el('img', 'slot-img');
    img.src = url;
    img.alt = '';
    b.append(img);
  } else b.append(el('span', 'slot-ico', ICON[s.id]));
  if (s.n > 1) b.append(el('span', 'slot-n', String(s.n)));
  const full = fullDur(s.id, meleeDur);
  if (full && s.dur !== undefined) {
    const bar = el('span', 'slot-dur');
    bar.style.transform = `scaleX(${Math.max(0, s.dur / full)})`;
    b.append(bar);
  }
  b.title = itemText(s);
  b.setAttribute('aria-label', itemText(s));
  return b;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Mochila durante una salida: barra rápida, mochila abierta y ventana de rebuscar. */
export class BagUi {
  /** Lo que el jugador quiere hacer (la escena lo manda en la siguiente entrada). */
  onOp: (op: InvOp) => void = () => {};
  open = false;
  lootCell: number | null = null;
  private sel: { row: BagRow; i: number } | null = null;
  private sig = '';
  private lootSig = '';
  private quickSig = '';

  constructor() {
    $('bag-close').addEventListener('click', () => this.toggle(false));
    $('loot-close').addEventListener('click', () => this.closeLoot());
    $('loot-all').addEventListener('click', () => this.takeAll());
  }

  /** ¿Hay alguna ventana abierta? (entonces el clic no dispara). */
  get busy(): boolean {
    return this.open || this.lootCell !== null;
  }

  toggle(on = !this.open): void {
    this.open = on;
    this.sel = null;
    this.sig = '';
    $('bag-panel').hidden = !on;
  }

  openLoot(cell: number): void {
    this.lootCell = cell;
    this.lootSig = '';
    $('loot-panel').hidden = false;
  }

  closeLoot(): void {
    this.lootCell = null;
    $('loot-panel').hidden = true;
  }

  takeAll(): void {
    if (this.lootCell !== null) this.onOp({ op: 'take', cell: this.lootCell, k: -1 });
  }

  hideAll(): void {
    this.toggle(false);
    this.closeLoot();
    $('quickbar').hidden = true;
  }

  update(world: World, p: PlayerState): void {
    const bag = p.bag;
    $('quickbar').hidden = !bag || !p.alive;
    if (!bag) return;
    this.renderQuick(p);
    if (this.open) this.renderBag(p);
    if (this.lootCell !== null) this.renderLoot(world, p);
  }

  private renderQuick(p: PlayerState): void {
    const bag = p.bag!;
    const fill = bagFill(bag);
    const using = p.using ? `${p.using.row}:${p.using.i}:${Math.floor((p.using.t / p.using.total) * 10)}` : '';
    const sig = JSON.stringify([bag.quick, fill, using, p.armor, Math.ceil(p.boostT), Math.round(bagWeight(bag) * 10)]);
    if (sig === this.quickSig) return;
    this.quickSig = sig;
    const box = $('quickbar');
    box.replaceChildren();
    bag.quick.forEach((s, i) => {
      const b = slot(s, String(i + 1));
      if (p.using && p.using.row === 'quick' && p.using.i === i) {
        b.classList.add('using');
        b.style.setProperty('--prog', String(p.using.t / p.using.total));
      }
      b.addEventListener('click', () => this.onOp({ op: 'use', row: 'quick', i }));
      box.append(b);
    });
    const info = el('span', 'quick-info', `Mochila ${fill.used}/${fill.total} · ${weightText(bag)} · Tab`);
    info.classList.toggle('heavy', weightSpeed(bag) < 1);
    box.append(info);
    for (const slotName of ['head', 'body'] as const) {
      const a = p.armor[slotName];
      if (!a) continue;
      const pct = Math.ceil(((a.dur ?? 0) / ARMOR[a.id as ArmorId].dur) * 100);
      box.append(el('span', 'quick-armor', `${ITEMS[a.id].label} ${pct} %`));
    }
    if (p.boostT > 0) box.append(el('span', 'quick-armor', `Adrenalina ${Math.ceil(p.boostT)} s`));
  }

  private renderBag(p: PlayerState): void {
    const bag = p.bag!;
    const sig = JSON.stringify([bag, p.guns, p.melees, p.armor, this.sel]);
    if (sig === this.sig) return;
    this.sig = sig;
    const body = $('bag-body');
    body.replaceChildren();

    // En la mano y puesto.
    const hands = el('div', 'bag-hands');
    const held: [string, ItemStack | null][] = [
      ['Arma', p.guns[0] ? { id: `gun_${p.guns[0]}` as ItemId, n: 1 } : null],
      ['Cuerpo a cuerpo', ((m) => (m ? { id: `melee_${m.weapon}` as ItemId, n: 1, dur: m.dur } : null))(p.melees.find((m) => m.weapon !== 'bat'))],
      ['Cabeza', p.armor.head],
      ['Cuerpo', p.armor.body],
      ['Mochila', { id: bag.kind, n: 1 }],
    ];
    for (const [label, s] of held) {
      const cell = el('div', 'bag-held');
      const b = slot(s);
      b.disabled = true;
      cell.append(b, el('small', '', label));
      hands.append(cell);
    }
    body.append(hands);

    const rowBox = (row: BagRow, title: string, keys: boolean) => {
      body.append(el('h3', '', title));
      const grid = el('div', 'slot-grid');
      bag[row].forEach((s, i) => {
        const b = slot(s, keys ? String(i + 1) : undefined);
        if (this.sel && this.sel.row === row && this.sel.i === i) b.classList.add('sel');
        b.addEventListener('click', () => this.clickSlot(row, i, s));
        b.addEventListener('dblclick', () => s && this.onOp({ op: 'use', row, i }));
        b.addEventListener('contextmenu', (ev) => {
          ev.preventDefault();
          if (s) this.onOp({ op: 'drop', row, i });
          this.sel = null;
        });
        grid.append(b);
      });
      body.append(grid);
    };
    rowBox('quick', 'Uso rápido (teclas 1–5)', true);
    const fill = bagFill(bag);
    rowBox('slots', `Mochila (${fill.used}/${fill.total} · ${weightText(bag)})`, false);
    if (bag.belt.length > 0) rowBox('belt', 'Cartuchera (solo munición)', false);
    rowBox('pocket', 'Bolsillo seguro (no se pierde al morir)', false);

    // Lo elegido: qué es y qué se puede hacer.
    const info = $('bag-info');
    info.replaceChildren();
    const s = this.sel ? bag[this.sel.row][this.sel.i] : null;
    if (!s || !this.sel) {
      info.append(el('p', 'bag-tip', 'Elige una casilla. Doble clic: usar · Clic derecho: soltar · Elige otra casilla para moverlo.'));
      return;
    }
    const { row, i } = this.sel;
    info.append(el('p', 'bag-name', itemText(s)), el('p', 'bag-tip', itemHint(s.id)));
    const kind = ITEMS[s.id].kind;
    const actions = el('div', 'bag-actions');
    if (kind === 'consumable' || kind === 'armor' || kind === 'gun' || kind === 'melee' || kind === 'bag') {
      const use = el('button', 'opt', kind === 'consumable' ? 'Usar' : kind === 'bag' ? 'Cambiar de mochila' : 'Ponérselo');
      use.type = 'button';
      use.addEventListener('click', () => {
        this.onOp({ op: 'use', row, i });
        this.sel = null;
      });
      actions.append(use);
    }
    const drop = el('button', 'opt', 'Soltar');
    drop.type = 'button';
    drop.addEventListener('click', () => {
      this.onOp({ op: 'drop', row, i });
      this.sel = null;
    });
    actions.append(drop);
    info.append(actions);
  }

  private clickSlot(row: BagRow, i: number, s: ItemStack | null): void {
    if (this.sel && (this.sel.row !== row || this.sel.i !== i)) {
      this.onOp({ op: 'move', row: this.sel.row, i: this.sel.i, to: row, j: i });
      this.sel = null;
    } else if (this.sel) {
      this.sel = null;
    } else if (s) {
      this.sel = { row, i };
    }
    this.sig = '';
  }

  private renderLoot(world: World, p: PlayerState): void {
    const cell = this.lootCell!;
    const o = world.objects.get(cell);
    const [cx, cy, l] = world.cellOf(cell);
    // Se cierra al alejarte, cambiar de planta o si el objeto ya no está.
    if (!o || l !== p.level || Math.hypot(cx + 0.5 - p.x, cy + 0.5 - p.y) > 2.4 || !p.alive) {
      this.closeLoot();
      return;
    }
    const contents = o.contents ?? [];
    const sig = JSON.stringify([contents, bagFill(p.bag!), p.bag]);
    if (sig === this.lootSig) return;
    this.lootSig = sig;
    const list = $('loot-list');
    list.replaceChildren();
    if (contents.length === 0) list.append(el('p', 'bag-tip', 'No queda nada.'));
    contents.forEach((s, k) => {
      const row = el('button', 'loot-row');
      row.type = 'button';
      const room = bagRoom(p.bag!, s);
      const ico = slot(s);
      ico.tabIndex = -1;
      ico.disabled = true;
      row.append(ico, el('span', 'loot-name', itemText(s)), el('span', 'loot-hint', itemHint(s.id)));
      if (room === 0 && !['gun', 'melee', 'armor'].includes(ITEMS[s.id].kind)) row.classList.add('full');
      row.addEventListener('click', () => this.onOp({ op: 'take', cell, k }));
      list.append(row);
    });
    const fill = bagFill(p.bag!);
    $('loot-fill').textContent = `Mochila: ${fill.used}/${fill.total} casillas · ${weightText(p.bag!)}`;
  }
}

// --------------------------------------------------------------- equipo

/** Entrada del almacén para la pantalla de equipo: un objeto contado o uno con desgaste. */
interface Entry {
  s: ItemStack;
  gear: number; // índice en stash.gear, o -1
}

function stashEntries(st: Stash): Entry[] {
  const out: Entry[] = [];
  for (const [id, n] of Object.entries(st.items) as [ItemId, number][]) if (n > 0) out.push({ s: { id, n }, gear: -1 });
  st.gear.forEach((s, gear) => out.push({ s, gear }));
  const order = ['gun', 'melee', 'armor', 'bag', 'consumable', 'ammo', 'material', 'junk'];
  return out.sort((a, b) => order.indexOf(ITEMS[a.s.id].kind) - order.indexOf(ITEMS[b.s.id].kind) || ITEMS[a.s.id].label.localeCompare(ITEMS[b.s.id].label));
}

/**
 * Pantalla de equipo antes de salir: a la izquierda el almacén; a la derecha la mochila,
 * las armas y la ropa. Lo que te llevas sale del almacén (y si mueres, se pierde).
 */
export function showLoadout(progress: Progress, onGo: (kit: RaidKit) => void, onBack: () => void, place = 'al pueblo'): void {
  const st = progress.stash;
  (document.getElementById('loadout-go') as HTMLButtonElement).textContent = `Salir ${place} ▸`;
  // Lo elegido aún no sale del almacén: se aparta aquí y se quita al salir.
  const kit: RaidKit = { bag: 'fanny', items: [], gun: null, melee: null, head: null, body: null };
  const panel = $('loadout');
  panel.hidden = false;
  $('menu').hidden = true;
  let msg = '';

  /** Lo apartado de un objeto contado (para no llevarte más de lo que hay). */
  const reserved = (id: ItemId): number => {
    let n = kit.items.filter((s) => s.id === id && s.dur === undefined).reduce((a, s) => a + s.n, 0);
    if (kit.bag === id) n++;
    if (kit.gun && `gun_${kit.gun}` === id) n++;
    return n;
  };
  const gearUsed = new Set<number>();
  const kitBag = () => {
    const b = newBag(kit.bag);
    for (const s of kit.items) bagAdd(b, { ...s });
    return b;
  };
  /** ¿Cabe todo lo apartado en esa mochila? */
  const fits = (kind: BagId) => {
    const b = newBag(kind);
    return kit.items.every((s) => bagAdd(b, { ...s }) === 0);
  };

  const render = () => {
    const left = $('loadout-stash');
    left.replaceChildren();
    const entries = stashEntries(st);
    if (entries.length === 0) left.append(el('p', 'bag-tip', 'El almacén está vacío: lo que traigas de las salidas aparece aquí.'));
    if (levelIn(progress.base, 'workshop') < 1 && entries.some((e) => ITEMS[e.s.id].parts)) {
      left.append(el('p', 'bag-tip', 'Para desmontar trastos, construye el taller en la base (menú de salidas, tarjeta «Base»).'));
    }
    for (const e of entries) {
      const free = e.gear >= 0 ? (gearUsed.has(e.gear) ? 0 : 1) : e.s.n - reserved(e.s.id);
      if (free <= 0) continue;
      const shown: ItemStack = { ...e.s, n: free };
      const row = el('div', 'loot-row stash-row');
      const ico = slot(shown);
      ico.disabled = true;
      ico.tabIndex = -1;
      const take = el('button', 'opt', 'Llevar');
      take.type = 'button';
      take.addEventListener('click', () => {
        msg = pack(e, free);
        render();
      });
      row.append(ico, el('span', 'loot-name', itemText(shown)), el('span', 'loot-hint', itemHint(e.s.id)), take);
      const workshop = levelIn(progress.base, 'workshop');
      if (ITEMS[e.s.id].parts && e.gear < 0) {
        const dis = el('button', 'opt', 'Desmontar');
        dis.type = 'button';
        if (workshop < 1) {
          dis.disabled = true;
          dis.title = 'Construye el taller en la base para desmontar';
        }
        dis.addEventListener('click', () => {
          const got = dismantle(st, e.s.id, workshop >= 2 ? 1 : 0);
          saveProgress(progress);
          msg = got ? `${ITEMS[e.s.id].label} desmontada: ${Object.entries(got).map(([r, n]) => `${n} ${ITEMS[r as Resource].label.toLowerCase()}`).join(', ')}` : '';
          render();
        });
        row.append(dis);
      }
      left.append(row);
    }

    const right = $('loadout-kit');
    right.replaceChildren();
    const handRow = el('div', 'bag-hands');
    const hand = (label: string, s: ItemStack | null, clear: () => void) => {
      const cell = el('div', 'bag-held');
      const b = slot(s);
      if (s) {
        b.title = `${itemText(s)} · clic para dejarlo`;
        b.addEventListener('click', () => {
          clear();
          render();
        });
      } else b.disabled = true;
      cell.append(b, el('small', '', label));
      handRow.append(cell);
    };
    hand('Arma', { id: `gun_${kit.gun ?? 'pistol'}` as ItemId, n: 1 }, () => (kit.gun = null));
    hand('Cuerpo a cuerpo', kit.melee ? { id: `melee_${kit.melee.weapon}` as ItemId, n: 1, dur: kit.melee.dur } : { id: 'melee_bat', n: 1 }, () => unGear('melee'));
    hand('Cabeza', kit.head, () => unGear('head'));
    hand('Cuerpo', kit.body, () => unGear('body'));
    hand('Mochila', { id: kit.bag, n: 1 }, () => {
      if (fits('fanny')) kit.bag = 'fanny';
      else msg = 'No cabe lo que llevas en la riñonera';
    });
    right.append(handRow);
    const bag = kitBag();
    const fill = bagFill(bag);
    for (const row of ['quick', 'slots', 'belt'] as const) {
      if (bag[row].length === 0) continue;
      right.append(
        el('h3', '', row === 'quick' ? 'Uso rápido' : row === 'belt' ? 'Cartuchera (solo munición)' : `Mochila: ${ITEMS[kit.bag].label} (${fill.used}/${fill.total} · ${weightText(bag)})`),
      );
      const grid = el('div', 'slot-grid');
      for (const s of bag[row]) {
        const b = slot(s);
        if (s) {
          b.title = `${itemText(s)} · clic para dejarlo`;
          b.addEventListener('click', () => {
            unpack(s);
            render();
          });
        } else b.disabled = true;
        grid.append(b);
      }
      right.append(grid);
    }
    right.append(el('p', 'bag-tip', `Gratis en cada salida: pistola, bate, riñonera y 30 balas. Lo que lleves sale del almacén; si mueres, solo se salva lo del bolsillo seguro (dentro de la salida, Tab).`));
    $('loadout-msg').textContent = msg;
  };

  const unGear = (slotName: 'melee' | 'head' | 'body') => {
    const it = kit[slotName];
    if (!it) return;
    const idx = (it as ItemStack & { gear?: number }).gear;
    if (idx !== undefined) gearUsed.delete(idx);
    kit[slotName] = null;
  };

  /** Llevarse algo: armas y ropa a la mano si está libre; lo demás, a la mochila. */
  const pack = (e: Entry, free: number): string => {
    const def = ITEMS[e.s.id];
    if (def.kind === 'gun') {
      kit.gun = e.s.id.slice(4) as GunId;
      return '';
    }
    if (def.kind === 'bag') {
      if (!fits(e.s.id as BagId)) return 'No cabe lo que llevas en esa mochila';
      kit.bag = e.s.id as BagId;
      return '';
    }
    if (def.kind === 'melee' && e.gear >= 0) {
      unGear('melee');
      kit.melee = Object.assign({ weapon: e.s.id.slice(6) as MeleeId, dur: e.s.dur ?? 0 }, { gear: e.gear });
      gearUsed.add(e.gear);
      return '';
    }
    if (def.kind === 'armor' && e.gear >= 0) {
      const slotName = ARMOR[e.s.id as ArmorId].slot;
      unGear(slotName);
      kit[slotName] = Object.assign({ ...e.s }, { gear: e.gear });
      gearUsed.add(e.gear);
      return '';
    }
    // A la mochila: una pila entera (lo que quepa).
    const want = Math.min(free, ITEMS[e.s.id].stack);
    const room = bagRoom(kitBag(), { id: e.s.id, n: want });
    if (room <= 0) return 'La mochila está llena';
    kit.items.push({ id: e.s.id, n: room });
    return '';
  };

  const unpack = (s: ItemStack) => {
    let left = s.n;
    for (let k = kit.items.length - 1; k >= 0 && left > 0; k--) {
      const it = kit.items[k];
      if (it.id !== s.id) continue;
      const t = Math.min(left, it.n);
      it.n -= t;
      left -= t;
      if (it.n <= 0) kit.items.splice(k, 1);
    }
  };

  $<HTMLButtonElement>('loadout-go').onclick = () => {
    // Lo que te llevas sale del almacén ahora.
    const gearOut = [...gearUsed].sort((a, b) => b - a);
    const final: RaidKit = {
      bag: kit.bag,
      items: kit.items.map((s) => ({ ...s })),
      gun: kit.gun,
      melee: kit.melee ? { weapon: kit.melee.weapon, dur: kit.melee.dur } : null,
      head: kit.head ? { id: kit.head.id, n: 1, dur: kit.head.dur } : null,
      body: kit.body ? { id: kit.body.id, n: 1, dur: kit.body.dur } : null,
    };
    for (const s of final.items) stashTake(st, s.id, s.n);
    if (final.bag !== 'fanny') stashTake(st, final.bag, 1);
    if (final.gun && final.gun !== 'pistol') stashTake(st, `gun_${final.gun}` as ItemId, 1);
    for (const g of gearOut) st.gear.splice(g, 1);
    saveProgress(progress);
    panel.hidden = true;
    onGo(final);
  };
  $<HTMLButtonElement>('loadout-back').onclick = () => {
    panel.hidden = true;
    onBack();
  };
  render();
  $<HTMLButtonElement>('loadout-go').focus();
}

/** Por si hace falta devolver algo al almacén desde fuera (lo usa la escena). */
export function returnToStash(st: Stash, items: ItemStack[]): void {
  for (const s of items) stashAdd(st, s);
}

export { ICON as ITEM_ICON, fullDur, meleeDur };
