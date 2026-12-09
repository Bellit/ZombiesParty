import { ammoGun, VEHICLES } from '../sim/constants';
import { type Bus, sound } from './audio';
import { CHALLENGE_ORDER, CHALLENGES, RAID } from '../sim/constants';
import { AMMO, BUILD_ORDER, BUILDABLES, canAfford, costLabel, DIFFICULTY, type Difficulty, FINAL_WAVE, type GameOptions, GUNS, MELEE } from '../sim/constants';
import { type BaseDef, PLACE_LABEL } from '../sim/map';
import { bagCount } from '../sim/items';
import { RAID_EVENTS } from '../sim/missions';
import { storyLine, storyZone } from './zones-ui';
import { ZONES } from '../sim/zones';
import { type BuildKind, type MeleeItem, type PlayerState, type Supply, SUPPLY_ORDER, type WeaponId } from '../sim/types';
import { freeSkillPoints, levelOf, rank, SKILL_MAX, SKILL_ORDER, SKILLS } from '../sim/skills';
import { BUILDING_ORDER, BUILDINGS, levelIn } from '../sim/base';
import { showBase, storageCap } from './base-ui';
import {
  achievements,
  CHARACTER_ORDER,
  isUnlocked,
  lookFor,
  loadoutOf,
  type Haul,
  type Progress,
  saveProgress,
  stashUsed,
  type Stash,
  UNLOCK_KIND_LABEL,
  unlockOf,
  type UnlockKind,
  upgradePoints,
  validOptions,
} from './progress';
import {
  CHARACTERS,
  type CharacterId,
  FACE_LABEL,
  FACE_ORDER,
  HAIR_COLORS,
  HAT_LABEL,
  HAT_ORDER,
  KILLS_PER_POINT,
  type Look,
  PANTS_COLORS,
  SHIRT_COLORS,
  UPGRADE_MAX,
  UPGRADE_ORDER,
  UPGRADES,
} from '../sim/characters';

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const SHIRT_LABEL: Record<string, string> = {
  teal: 'Turquesa', red: 'Roja', blue: 'Azul', green: 'Verde', yellow: 'Amarilla', purple: 'Morada', white: 'Blanca', black: 'Negra',
  gold: 'Dorada', camo: 'Camuflaje', neon: 'Neón', patched: 'Remendada',
};
const PANTS_LABEL: Record<string, string> = { navy: 'Azul marino', jeans: 'Vaqueros', black: 'Negros', khaki: 'Caqui', brown: 'Marrones', grey: 'Grises' };
const HAIR_LABEL: Record<string, string> = { brown: 'Castaño', black: 'Negro', blond: 'Rubio', red: 'Pelirrojo', grey: 'Canoso', blue: 'Azul' };
import type { World } from '../sim/world';
import { ITEMS, type ItemId, type ItemStack } from '../sim/items';
import { BagUi, itemText } from './inventory';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** «▸ Escopeta (Q) · Hacha 64 % (F)»: arma de fuego y cuerpo a cuerpo, con su desgaste; ▸ marca la de la mano. */
function weaponLabel(p: PlayerState, held: MeleeItem): string {
  const gun = `${GUNS[p.gun].label}${p.guns.length > 1 ? ' (Q)' : ''}`;
  const m = MELEE[held.weapon];
  const wear = m.durability > 0 ? ` ${Math.ceil((held.dur / m.durability) * 100)} %` : '';
  const more = p.melees.length > 1 ? ' (F)' : '';
  const melee = p.hand === 'melee' || p.guns.length === 0;
  return `${melee ? '' : '▸ '}${gun} · ${melee ? '▸ ' : ''}${m.label}${wear}${more}`;
}

/** Ayuda de abajo: una etiqueta por acción («tecla + qué hace»); la última, opcional, como aviso. */
function hintChips(items: [string, string][], note = ''): string {
  const chip = ([key, text]: [string, string]) => `<span class="hint-chip${key ? '' : ' plain'}">${key ? `<kbd>${key}</kbd>` : ''}${text}</span>`;
  return items.map(chip).join('') + (note ? `<span class="hint-chip note">${note}</span>` : '');
}

/** Interfaz en HTML por encima del lienzo: más nítida y accesible que dibujarla en Phaser. */
export class Hud {
  private last = new Map<string, string>();
  /** La ayuda de abajo tal como viene en la página (la salida la cambia por otra). */
  private readonly helpHtml = $('help-hint').innerHTML;
  private bannerTimer = 0;
  /** Avisos en cola (pistas de misiones, eventos): se enseñan uno detrás de otro. */
  private notices: { big: string; small: string; secs: number }[] = [];
  private toastTimer = 0;
  private hurtTimer = 0;
  private wornWarned = false;
  onBuildKind: (kind: BuildKind) => void = () => {};
  /** Mochila de las salidas (barra rápida, mochila abierta y ventana de rebuscar). */
  readonly bag = new BagUi();
  /** Dibuja la figura de un aspecto en un lienzo (lo pone la escena, que tiene las texturas). */
  drawLook: (look: Look, canvas: HTMLCanvasElement, scale: number) => void = () => {};

  constructor() {
    audioControls($('audio-menu'), 'menu');
    audioControls($('audio-pause'), 'pause');
    // Un botón por cada defensa, en el orden de sus teclas.
    const opts = $('build-opts');
    for (const kind of BUILD_ORDER) {
      const def = BUILDABLES[kind];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'build-opt';
      btn.dataset.kind = kind;
      btn.title = def.hint;
      const key = document.createElement('kbd');
      key.textContent = def.key;
      const cost = document.createElement('small');
      cost.textContent = costLabel(def.cost);
      const name = document.createElement('span');
      name.append(key, ` ${def.label}`);
      btn.append(name, cost);
      btn.addEventListener('click', () => {
        this.onBuildKind(kind);
        btn.blur();
      });
      opts.append(btn);
    }
    // La misma lista de controles del menú principal, también en la pausa.
    const controls = document.querySelector('#menu .controls');
    if (controls) $('pause-hint').before(controls.cloneNode(true));
  }

  /**
   * Menú principal: dificultad, modo y arma extra arriba; las bases debajo (las cerradas
   * dicen cómo se abren); y los logros con los récords.
   */
  showMenu(
    bases: BaseDef[],
    progress: Progress,
    onFocus: (id: string) => void,
    onChoose: (id: string, options: GameOptions) => void,
    onRaid: (options: GameOptions) => void,
    onHome?: () => void,
  ): void {
    const again = () => this.showMenu(bases, progress, onFocus, onChoose, onRaid, onHome);
    const raid = progress.mode === 'raid';
    $('end').hidden = true;
    $('pause').hidden = true;
    $('hud').hidden = true;
    $('char').hidden = true;
    $('base-screen').hidden = true;
    $('pile-screen').hidden = true;
    $('zones-screen').hidden = true;
    $('menu').hidden = false;
    const opts = validOptions(progress);
    const save = () => {
      progress.options = { ...opts };
      saveProgress(progress);
    };
    const tagline = () => {
      const easy = opts.difficulty === 'easy' ? ' En fácil no se ganan logros ni puntos de mejora.' : '';
      if (raid) {
        $('menu-tagline').textContent = `Sal a saquear y vuelve con vida. Tienes ${RAID.duration / 60} minutos antes de que llegue la horda: llega a una salida a tiempo o perderás todo lo que lleves.${easy}`;
        return;
      }
      $('menu-tagline').textContent = `Elige dónde montar la base. Tendrás ${DIFFICULTY[opts.difficulty].prepTime} segundos entre oleadas para saquear el pueblo y fortificarte.${easy}`;
    };
    tagline();

    // Opciones: grupos de botones; lo cerrado sale con candado y dice cómo se abre.
    const box = $('menu-opts');
    box.replaceChildren();
    // Juego: salida (extracción) o asedio (las oleadas de siempre).
    const modeRow = document.createElement('div');
    modeRow.className = 'opt-group';
    modeRow.setAttribute('role', 'group');
    modeRow.setAttribute('aria-label', 'Juego');
    const mt = document.createElement('span');
    mt.className = 'opt-title';
    mt.textContent = 'Juego';
    modeRow.append(mt);
    for (const [value, label] of [
      ['raid', 'Salida'],
      ['siege', 'Asedio'],
    ] as const) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.textContent = label;
      b.setAttribute('aria-pressed', String(progress.mode === value));
      b.addEventListener('click', () => {
        if (progress.mode === value) return;
        progress.mode = value;
        saveProgress(progress);
        again();
        box.querySelector<HTMLButtonElement>(`[aria-label="Juego"] button:nth-of-type(${value === 'raid' ? 1 : 2})`)?.focus();
      });
      modeRow.append(b);
    }
    box.append(modeRow);
    const group = <T extends string>(
      title: string,
      kind: UnlockKind,
      items: { value: T; label: string }[],
      selected: () => T,
      pick: (v: T) => void,
    ) => {
      const row = document.createElement('div');
      row.className = 'opt-group';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', title);
      const name = document.createElement('span');
      name.className = 'opt-title';
      name.textContent = title;
      row.append(name);
      const btns: [HTMLButtonElement, T][] = [];
      const refresh = () => {
        for (const [b, v] of btns) b.setAttribute('aria-pressed', String(v === selected()));
      };
      for (const it of items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'opt';
        const open = it.value === 'none' || isUnlocked(progress, kind, it.value);
        b.textContent = open ? it.label : `🔒 ${it.label}`;
        if (!open) {
          b.disabled = true;
          b.title = unlockOf(kind, it.value)?.how ?? '';
          b.setAttribute('aria-label', `${it.label}: bloqueado. ${b.title}`);
        }
        b.addEventListener('click', () => {
          pick(it.value);
          refresh();
          save();
          tagline();
        });
        btns.push([b, it.value]);
        row.append(b);
      }
      refresh();
      box.append(row);
    };
    group<Difficulty>(
      'Dificultad',
      'difficulty',
      (['easy', 'normal', 'hard'] as Difficulty[]).map((d) => ({ value: d, label: DIFFICULTY[d].label })),
      () => opts.difficulty,
      (v) => (opts.difficulty = v),
    );
    if (!raid) group<'normal' | 'endless'>(
      'Modo',
      'mode',
      [
        { value: 'normal', label: `${FINAL_WAVE} oleadas` },
        { value: 'endless', label: 'Infinito' },
      ],
      () => (opts.endless ? 'endless' : 'normal'),
      (v) => (opts.endless = v === 'endless'),
    );
    // Personaje elegido, con su figura; «Cambiar» abre la pantalla de personaje.
    const charRow = document.createElement('div');
    charRow.className = 'opt-group char-row';
    const ct = document.createElement('span');
    ct.className = 'opt-title';
    ct.textContent = 'Personaje';
    const mini = document.createElement('canvas');
    mini.className = 'char-mini';
    mini.setAttribute('aria-hidden', 'true');
    const lo = loadoutOf(progress);
    this.drawLook(lo.look, mini, 1);
    const cinfo = document.createElement('span');
    cinfo.className = 'char-info';
    const pts = upgradePoints(progress).free;
    cinfo.textContent = `${CHARACTERS[lo.character].label} · ${CHARACTERS[lo.character].perk}${pts > 0 ? ` · ${pts} mejora${pts > 1 ? 's' : ''} por gastar` : ''}`;
    const change = document.createElement('button');
    change.type = 'button';
    change.className = 'opt';
    change.textContent = 'Cambiar ▸';
    change.addEventListener('click', () =>
      this.showCharacter(progress, again),
    );
    charRow.append(ct, mini, cinfo, change);
    box.append(charRow);

    const weapons: WeaponId[] = ['shotgun', 'rifle', 'axe', 'machete'];
    if (!raid) group<WeaponId | 'none'>(
      'Arma extra',
      'weapon',
      [{ value: 'none', label: 'Ninguna' }, ...weapons.map((w) => ({ value: w, label: unlockOf('weapon', w)!.label }))],
      () => opts.extraWeapon ?? 'none',
      (v) => (opts.extraWeapon = v === 'none' ? null : v),
    );

    // Desafíos: se encienden y apagan uno a uno (se pueden combinar).
    const chRow = document.createElement('div');
    chRow.className = 'opt-group';
    chRow.setAttribute('role', 'group');
    chRow.setAttribute('aria-label', 'Desafíos');
    const cht = document.createElement('span');
    cht.className = 'opt-title';
    cht.textContent = 'Desafíos';
    chRow.append(cht);
    for (const c of CHALLENGE_ORDER) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      const open = isUnlocked(progress, 'challenge', c);
      b.textContent = open ? CHALLENGES[c].label : `🔒 ${CHALLENGES[c].label}`;
      b.title = open ? CHALLENGES[c].desc : (unlockOf('challenge', c)?.how ?? '');
      b.setAttribute('aria-pressed', String(opts.challenges.includes(c)));
      if (!open) {
        b.disabled = true;
        b.setAttribute('aria-label', `${CHALLENGES[c].label}: bloqueado. ${b.title}`);
      }
      b.addEventListener('click', () => {
        opts.challenges = opts.challenges.includes(c) ? opts.challenges.filter((x) => x !== c) : [...opts.challenges, c];
        b.setAttribute('aria-pressed', String(opts.challenges.includes(c)));
        save();
      });
      chRow.append(b);
    }
    if (!raid) box.append(chRow);

    const list = $('base-list');
    list.replaceChildren();
    if (raid) {
      // Zonas (por ahora, el pueblo) y el almacén de la base.
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'base-card';
      const h = document.createElement('h2');
      h.textContent = 'Salir a saquear';
      const ul = document.createElement('ul');
      ul.append(
        li('Eliges la zona en el mapa: cada una con sus zombis, su botín y su historia', 'pro'),
        li('Dos salidas en los bordes; con garaje, tu vehículo espera en la entrada (dentro no se conduce)', 'pro'),
        li('El ruido atrae a los zombies; si te ven, te persiguen', 'con'),
        li('Si mueres, solo vuelve lo del bolsillo seguro', 'con'),
      );
      const rec = document.createElement('p');
      rec.className = 'record';
      rec.textContent = progress.raids.played
        ? `Salidas: ${progress.raids.played} · has vuelto de ${progress.raids.extracted}`
        : 'Todavía no has salido';
      const go = document.createElement('span');
      go.className = 'go';
      go.textContent = 'Salir a saquear ▸';
      // Historia principal: en qué paso vas.
      const story = document.createElement('p');
      story.className = 'record story';
      const sz = storyZone(progress);
      story.textContent = sz ? `${ZONES[sz].label}. ${storyLine(progress, sz)}` : 'Historia terminada por ahora: llegarán más zonas';
      card.append(h, ul, rec, story, go);
      card.addEventListener('click', () => {
        card.blur();
        save();
        onRaid({ ...opts });
      });
      const stash = document.createElement('div');
      stash.className = 'base-card stash-card';
      const sh = document.createElement('h2');
      sh.textContent = `Almacén · ${stashUsed(progress.stash)}/${storageCap(progress)} casillas`;
      stash.append(sh, stashList(progress.stash));
      // La base: edificios que se levantan con lo del almacén.
      const base = document.createElement('button');
      base.type = 'button';
      base.className = 'base-card';
      const bh = document.createElement('h2');
      bh.textContent = 'Base';
      const bul = document.createElement('ul');
      for (const id of BUILDING_ORDER) {
        const lv = levelIn(progress.base, id);
        bul.append(li(`${BUILDINGS[id].label}: ${lv > 0 ? `nivel ${lv}` : 'sin construir'}`, lv > 0 ? 'pro' : 'con'));
      }
      const bgo = document.createElement('span');
      bgo.className = 'go';
      bgo.textContent = 'Ir a la base ▸';
      base.append(bh, bul, bgo);
      base.addEventListener('click', () => {
        save();
        if (onHome) onHome();
        else showBase(progress, again);
      });
      list.append(card, base, stash, skillCard(progress));
    }
    for (const b of raid ? [] : bases) {
      const open = isUnlocked(progress, 'base', b.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'base-card';
      const h = document.createElement('h2');
      h.textContent = open ? b.name : `🔒 ${b.name}`;
      const ul = document.createElement('ul');
      for (const p of b.pros) ul.append(li(p, 'pro'));
      for (const c of b.cons) ul.append(li(c, 'con'));
      const best = progress.bestWave[b.id] ?? 0;
      const endless = progress.bestEndless[b.id] ?? 0;
      const challenge = progress.bestChallenge[b.id] ?? 0;
      const rec = document.createElement('p');
      rec.className = 'record';
      const parts = [best ? `oleada ${best}` : '', endless ? `infinito, oleada ${endless}` : '', challenge ? `con desafíos, oleada ${challenge}` : ''].filter(Boolean);
      rec.textContent = parts.length ? `Récord: ${parts.join(' · ')}` : 'Sin récord todavía';
      const go = document.createElement('span');
      go.className = 'go';
      go.textContent = open ? 'Montar la base aquí ▸' : (unlockOf('base', b.id)?.how ?? 'Bloqueada');
      card.append(h, ul, rec, go);
      card.addEventListener('mouseenter', () => onFocus(b.id));
      card.addEventListener('focus', () => onFocus(b.id));
      if (open) {
        card.addEventListener('click', () => {
          card.blur();
          progress.lastBase = b.id;
          save();
          onChoose(b.id, { ...opts });
        });
      } else {
        card.classList.add('locked');
        card.setAttribute('aria-disabled', 'true');
      }
      list.append(card);
    }

    // Logros y récords.
    const ach = $('ach-list');
    ach.replaceChildren();
    const done = achievements().filter((u) => u.done(progress)).length;
    $('ach-count').textContent = `${done}/${achievements().length}`;
    const ul = document.createElement('ul');
    for (const u of achievements()) {
      const ok = u.done(progress);
      const item = li(`${u.how} → ${UNLOCK_KIND_LABEL[u.kind].toLowerCase()}: ${u.label}`, ok ? 'ach done' : 'ach');
      ul.append(item);
    }
    const tot = document.createElement('p');
    const wins = Object.values(progress.wins).reduce((a, b) => a + (b ?? 0), 0);
    tot.textContent = `Zombies eliminados en total: ${progress.kills} · Partidas ganadas: ${wins}`;
    ach.append(ul, tot);
  }

  /** Pantalla de personaje: elegirlo, cambiar su aspecto y gastar los puntos de mejora. */
  showCharacter(progress: Progress, onClose: () => void): void {
    $('menu').hidden = true;
    $('char').hidden = false;
    let current: CharacterId = loadoutOf(progress).character;
    const save = () => saveProgress(progress);

    const render = () => {
      // Lista de personajes.
      const list = $('char-list');
      list.replaceChildren();
      for (const c of CHARACTER_ORDER) {
        const open = isUnlocked(progress, 'character', c);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'char-card';
        b.setAttribute('aria-pressed', String(c === current));
        const cv = document.createElement('canvas');
        cv.setAttribute('aria-hidden', 'true');
        this.drawLook(lookFor(progress, c), cv, 2);
        const name = document.createElement('span');
        name.textContent = open ? CHARACTERS[c].label : `🔒 ${CHARACTERS[c].label}`;
        b.append(cv, name);
        if (open) {
          b.addEventListener('click', () => {
            current = c;
            progress.character = c;
            save();
            render();
          });
        } else {
          b.disabled = true;
          b.title = unlockOf('character', c)?.how ?? '';
          const how = document.createElement('small');
          how.textContent = b.title;
          b.append(how);
        }
        list.append(b);
      }

      // Figura grande y ventaja.
      const look = lookFor(progress, current);
      this.drawLook(look, $<HTMLCanvasElement>('char-preview'), 4);
      $('char-name').textContent = CHARACTERS[current].label;
      $('char-perk').textContent = CHARACTERS[current].perk;

      // Aspecto: colores y piezas; lo cerrado lleva candado y dice cómo se abre.
      const lookBox = $('char-look');
      lookBox.replaceChildren();
      const setLook = (patch: Partial<Look>) => {
        progress.looks[current] = { ...look, ...patch };
        save();
        render();
      };
      const row = (title: string, items: { id: string; label: string; color?: number; lock?: string }[], selected: string, pick: (id: string) => void) => {
        const r = document.createElement('div');
        r.className = 'opt-group look-row';
        r.setAttribute('role', 'group');
        r.setAttribute('aria-label', title);
        const t = document.createElement('span');
        t.className = 'opt-title';
        t.textContent = title;
        r.append(t);
        for (const it of items) {
          const b = document.createElement('button');
          b.type = 'button';
          const open = !it.lock || isUnlocked(progress, 'look', it.lock);
          b.className = it.color !== undefined ? 'swatch' : 'opt';
          b.setAttribute('aria-pressed', String(it.id === selected));
          b.setAttribute('aria-label', open ? it.label : `${it.label}: bloqueado. ${unlockOf('look', it.lock!)?.how ?? ''}`);
          b.title = open ? it.label : `🔒 ${it.label}: ${unlockOf('look', it.lock!)?.how ?? ''}`;
          if (it.color !== undefined) b.style.background = hex(it.color);
          else b.textContent = open ? it.label : `🔒 ${it.label}`;
          if (!open) {
            b.disabled = true;
            if (it.color !== undefined) b.textContent = '🔒';
          }
          b.addEventListener('click', () => pick(it.id));
          r.append(b);
        }
        lookBox.append(r);
      };
      row(
        'Camiseta',
        Object.keys(SHIRT_COLORS).map((id) => ({ id, label: SHIRT_LABEL[id] ?? id, color: SHIRT_COLORS[id], lock: `shirt:${id}` })),
        look.shirt,
        (id) => setLook({ shirt: id }),
      );
      row(
        'Pantalón',
        Object.keys(PANTS_COLORS).map((id) => ({ id, label: PANTS_LABEL[id] ?? id, color: PANTS_COLORS[id] })),
        look.pants,
        (id) => setLook({ pants: id }),
      );
      row(
        'Pelo',
        Object.keys(HAIR_COLORS).map((id) => ({ id, label: HAIR_LABEL[id] ?? id, color: HAIR_COLORS[id] })),
        look.hair,
        (id) => setLook({ hair: id }),
      );
      row(
        'Gorro',
        HAT_ORDER.map((id) => ({ id, label: HAT_LABEL[id], lock: `hat:${id}` })),
        look.hat,
        (id) => setLook({ hat: id as Look['hat'] }),
      );
      row(
        'Cara',
        FACE_ORDER.map((id) => ({ id, label: FACE_LABEL[id], lock: `face:${id}` })),
        look.face,
        (id) => setLook({ face: id as Look['face'] }),
      );

      // Mejoras: un punto cada KILLS_PER_POINT bajas.
      const { free } = upgradePoints(progress);
      const toNext = KILLS_PER_POINT - (progress.kills % KILLS_PER_POINT);
      $('char-points').textContent = free > 0 ? `· ${free} punto${free > 1 ? 's' : ''} por gastar` : `· próximo punto en ${toNext} bajas`;
      const up = $('char-upgrades');
      up.replaceChildren();
      for (const u of UPGRADE_ORDER) {
        const r = document.createElement('div');
        r.className = 'upgrade-row';
        const t = document.createElement('span');
        t.className = 'opt-title';
        t.textContent = `${UPGRADES[u].label} (${UPGRADES[u].step})`;
        const pips = document.createElement('span');
        pips.className = 'pips';
        pips.setAttribute('aria-label', `Nivel ${progress.upgrades[u]} de ${UPGRADE_MAX}`);
        for (let i = 0; i < UPGRADE_MAX; i++) {
          const pip = document.createElement('span');
          pip.className = i < progress.upgrades[u] ? 'pip on' : 'pip';
          pips.append(pip);
        }
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'opt';
        b.textContent = '+';
        b.setAttribute('aria-label', `Subir ${UPGRADES[u].label.toLowerCase()}`);
        b.disabled = free <= 0 || progress.upgrades[u] >= UPGRADE_MAX;
        b.addEventListener('click', () => {
          progress.upgrades[u]++;
          save();
          render();
        });
        r.append(t, pips, b);
        up.append(r);
      }
    };
    render();
    const done = $<HTMLButtonElement>('char-done');
    done.onclick = () => {
      $('char').hidden = true;
      onClose();
    };
    done.focus();
  }

  startGame(): void {
    $('menu').hidden = true;
    $('pause').hidden = true;
    $('end').hidden = true;
    $('hud').hidden = false;
    $('hud').classList.remove('home', 'assault');
    this.bag.hideAll();
    $('help-hint').innerHTML = this.helpHtml;
    this.last.delete('help-hint');
    this.last.delete('phase-label');
  }

  /** En la base principal: solo la vida y una ayuda de qué hacer. */
  startHome(assaultIn = 0): void {
    this.startGame();
    $('hud').classList.add('home');
    $('hud').classList.remove('assault');
    const next = assaultIn > 0 ? `Próximo asalto: dentro de ${assaultIn} ${assaultIn === 1 ? 'salida' : 'salidas'}` : '';
    $('help-hint').innerHTML = hintChips(
      [
        ['E', 'en una parcela: construir, aportar y fabricar'],
        ['E', 'en la puerta de abajo: salir a saquear'],
        ['Esc', 'menú'],
      ],
      next,
    );
    this.last.delete('help-hint');
  }

  /** Asalto a la base: se ven los materiales, el reloj y la barra de construir. */
  startAssault(): void {
    $('hud').classList.remove('home');
    $('hud').classList.add('assault');
    this.last.delete('help-hint');
  }

  /** Fin del asalto: lo robado, lo gastado y el premio. */
  showAssaultEnd(won: boolean, lines: string[], onBack: () => void): void {
    this.bag.hideAll();
    $('end-title').textContent = won ? '¡Base defendida!' : 'Han arrasado la base';
    $('end-text').textContent = won ? 'Has aguantado el asalto.' : 'Te han tumbado y han saqueado el almacén. Los edificios siguen en pie.';
    const ul = $('end-unlocks');
    ul.replaceChildren(...lines.map((u) => li(u, 'unlock')));
    ul.hidden = lines.length === 0;
    $('end').hidden = false;
    const btn = $<HTMLButtonElement>('restart');
    btn.textContent = 'Volver a la base';
    btn.onclick = () => {
      btn.textContent = 'Volver a jugar';
      onBack();
    };
    btn.focus();
  }

  /** Menú de pausa. Reiniciar y salir piden un segundo clic para no perder la partida sin querer. */
  showPause(actions: { resume: () => void; restart: () => void; menu: () => void }): void {
    $('pause').hidden = false;
    $('banner').classList.remove('show');
    $<HTMLButtonElement>('pause-resume').onclick = actions.resume;
    confirmButton($<HTMLButtonElement>('pause-restart'), 'Reiniciar partida', actions.restart);
    confirmButton($<HTMLButtonElement>('pause-menu'), 'Salir al menú', actions.menu);
    $('pause-resume').focus();
  }

  hidePause(): void {
    $('pause').hidden = true;
  }

  /** Fin de la partida: resultado, récord de la base y lo que se acaba de desbloquear. */
  showEnd(won: boolean, wave: number, kills: number, endless: boolean, record: number, newRecord: boolean, unlocked: string[], onRestart: () => void): void {
    $('end-title').textContent = won ? '¡Habéis sobrevivido!' : 'Te han devorado';
    const rec = newRecord ? ' ¡Nuevo récord!' : ` Récord: ${record}.`;
    $('end-text').textContent = won
      ? `Llegó el rescate tras ${FINAL_WAVE} oleadas. Zombies eliminados: ${kills}.`
      : `Aguantaste hasta la oleada ${wave}${endless ? ' (infinito)' : ''}. Zombies eliminados: ${kills}.${rec}`;
    const ul = $('end-unlocks');
    ul.replaceChildren(...unlocked.map((u) => li(`¡Desbloqueado! ${u}`, 'unlock')));
    ul.hidden = unlocked.length === 0;
    $('end').hidden = false;
    const btn = $<HTMLButtonElement>('restart');
    btn.onclick = () => onRestart();
    btn.focus();
  }

  /** Fin de una salida: si has vuelto, lo que traes; si no, lo que has perdido. */
  showRaidEnd(escaped: boolean, exit: string, kills: number, haul: Haul | null, notes: string[], onBack: () => void): void {
    this.bag.hideAll();
    $('end-title').textContent = escaped ? '¡Has vuelto!' : 'Te han devorado';
    const saved = haul && haul.items.length > 0;
    $('end-text').textContent = escaped
      ? `Saliste por: ${exit.toLowerCase()}. Zombies eliminados: ${kills}. Al almacén:`
      : `Has perdido lo que llevabas${saved ? ', salvo lo del bolsillo seguro' : ''}. Zombies eliminados: ${kills}.`;
    const ul = $('end-unlocks');
    const items: HTMLElement[] = [];
    if (haul && (escaped || saved)) {
      const list = stashList(haul);
      items.push(...[...list.children].map((c) => c as HTMLElement));
    }
    items.push(...notes.map((u) => li(u, 'unlock')));
    ul.replaceChildren(...items);
    ul.hidden = items.length === 0;
    $('end').hidden = false;
    const btn = $<HTMLButtonElement>('restart');
    btn.textContent = 'Volver a la base';
    btn.onclick = () => {
      btn.textContent = 'Volver a jugar';
      onBack();
    };
    btn.focus();
  }

  update(world: World, playerId: string, buildMode: boolean, buildKind: BuildKind, dt: number): void {
    const p = world.players.get(playerId);
    if (!p) return;
    this.set('hp-text', `${Math.ceil(p.hp)} / ${p.maxHp}`);
    this.style('hp-fill', 'transform', `scaleX(${p.hp / p.maxHp})`);
    // Munición del arma que llevas; el icono cambia con el tipo.
    // Cargador / lo que llevas en total (o «recargando»).
    this.set('ammo', p.reloading && !GUNS[p.gun].oneByOne ? 'recargando…' : `${world.loaded(p, p.gun)} / ${p.ammo[ammoGun(p.gun)]}`);
    const icon = AMMO[p.gun].pickup;
    if (this.last.get('ammo-ico') !== icon) {
      this.last.set('ammo-ico', icon);
      $('ammo-ico').className = `ico ${icon}`;
    }
    this.set('wood', String(p.inventory.wood));
    this.set('metal', String(p.inventory.metal));
    this.set('parts', String(p.inventory.parts));
    this.set('fuel', String(p.inventory.fuel));
    this.set('kills', `☠ ${world.kills}`);
    this.bag.update(world, p);
    const held = world.heldMelee(p);
    const car = p.vehicle !== null ? world.vehicles.find((v) => v.id === p.vehicle) : undefined;
    this.set('weapon', car ? `${VEHICLES[car.kind].label} ${Math.ceil((car.hp / car.maxHp) * 100)} % · E para bajar` : weaponLabel(p, held));
    // Aviso una vez cuando el arma de la mano está a punto de romperse.
    const m = MELEE[held.weapon];
    const worn = m.durability > 0 && held.dur <= m.durability * 0.2;
    if (worn && !this.wornWarned) this.toast(`${m.label}: a punto de romperse. Repárala en el banco de trabajo`);
    this.wornWarned = worn;

    // Barra del jefe mientras está vivo.
    const boss = world.zombies.find((z) => z.kind === 'boss' && z.hp > 0);
    $('boss').hidden = !boss;
    if (boss) this.style('boss-fill', 'transform', `scaleX(${boss.hp / boss.maxHp})`);

    const label = $('phase-label');
    const as = world.assault;
    if (as && (as.stage === 'prep' || as.stage === 'fight')) {
      if (as.stage === 'prep') {
        this.set('phase-label', `${as.wave === 0 ? 'Asalto' : `Oleada ${as.wave + 1}`} en ${Math.ceil(as.timer)} s`);
        this.style('timer-fill', 'transform', `scaleX(${as.timer / as.span})`);
        label.classList.remove('wave');
      } else {
        const left = as.toSpawn + world.zombies.filter((z) => z.fromWave).length;
        this.set('phase-label', `Asalto · oleada ${as.wave}/${as.waves} · quedan ${left}${as.stolen > 0 ? ` · robos: ${as.stolen}` : ''}`);
        this.style('timer-fill', 'transform', 'scaleX(0)');
        label.classList.add('wave');
      }
    } else if (world.phase === 'home') {
      this.set('phase-label', 'Tu base');
    } else if (world.raid) {
      // Salida: reloj hasta la horda y, si estás en una salida, la cuenta para salir.
      const t = Math.max(0, Math.ceil(world.timer));
      const clock = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
      if (p.extract > 0) {
        this.set('phase-label', `Saliendo… ${Math.ceil(RAID.extractTime - p.extract)}`);
        this.style('timer-fill', 'transform', `scaleX(${p.extract / RAID.extractTime})`);
        label.classList.remove('wave');
      } else if (world.phase === 'horde') {
        this.set('phase-label', '¡La horda! Corre a una salida');
        this.style('timer-fill', 'transform', 'scaleX(0)');
        label.classList.add('wave');
      } else {
        this.set('phase-label', `Horda en ${clock}`);
        this.style('timer-fill', 'transform', `scaleX(${world.timer / world.raid.duration})`);
        label.classList.toggle('wave', world.timer <= RAID.duskAt);
      }
      const near = world.exitInfo(p);
      const hint = near ? `Salida más cerca: ${near.exit.label.toLowerCase()}, a ${Math.round(near.d)} m${near.exit.fuel ? ` (necesita ${near.exit.fuel} de gasolina)` : ''} · en verde en el minimapa` : '';
      this.setHtml('help-hint', hint ? hintChips([['', hint]]) : '');
    } else if (world.phase === 'prep') {
      const next = world.wave + 1;
      this.set('phase-label', `Oleada ${next} en ${Math.ceil(world.timer)} s`);
      this.style('timer-fill', 'transform', `scaleX(${world.timer / world.prepTime})`);
      label.classList.remove('wave');
    } else if (world.phase === 'wave') {
      this.set('phase-label', `Oleada ${world.wave}${world.options.endless ? '' : '/' + FINAL_WAVE} · quedan ${world.waveRemaining}`);
      this.style('timer-fill', 'transform', 'scaleX(0)');
      label.classList.add('wave');
    }

    $('build-bar').hidden = !buildMode;
    $('help-hint').hidden = buildMode;
    for (const btn of document.querySelectorAll<HTMLButtonElement>('.build-opt')) {
      const kind = btn.dataset.kind as BuildKind;
      btn.setAttribute('aria-pressed', String(kind === buildKind));
      // Se puede elegir aunque falte material (para ver dónde iría); solo se atenúa.
      const cost = world.costFor(p, kind);
      const affordable = canAfford(p.inventory, cost);
      const locked = !world.unlocked.has(kind);
      btn.classList.toggle('short', !affordable && !locked);
      const label = locked ? 'sin plano' : costLabel(cost);
      const small = btn.querySelector('small')!;
      if (small.textContent !== label) small.textContent = label;
      if (btn.classList.contains('locked') !== locked) {
        btn.classList.toggle('locked', locked);
        btn.title = locked ? 'Rompe objetos del mapa para encontrar su plano' : BUILDABLES[kind].hint;
      }
    }

    this.tick('banner', 'bannerTimer', dt);
    if (this.bannerTimer <= 0 && this.notices.length > 0) {
      const n = this.notices.shift()!;
      this.banner(n.big, n.small);
      this.bannerTimer = n.secs;
    }
    this.missionList(world, p);
    this.tick('toast', 'toastTimer', dt);
    this.tick('hurt', 'hurtTimer', dt);
  }

  /** Aviso largo en cola (no pisa al que se está enseñando). */
  notice(big: string, small: string, secs = 5): void {
    this.notices.push({ big, small, secs });
  }

  /** Lista de misiones de la salida, bajo la vida. */
  private missionList(world: World, p: PlayerState): void {
    const box = $('missions');
    if (!world.raid || world.missions.length === 0) {
      if (!box.hidden) box.hidden = true;
      this.last.delete('missions');
      return;
    }
    const rows: { cls: string; text: string }[] = [];
    let hidden = 0;
    for (const ms of world.missions) {
      if (!ms.found) {
        hidden++;
        continue;
      }
      const d = ms.def;
      let status = '';
      if (ms.done) status = 'cumplida';
      else if (d.kind === 'fetch') status = p.bag && d.item && bagCount(p.bag, d.item) > 0 ? 'llévalo a una salida' : `en ${PLACE_LABEL[d.place!]}`;
      else if (d.kind === 'reach') status = `ve ${PLACE_LABEL[d.place!].startsWith('el ') ? `al ${PLACE_LABEL[d.place!].slice(3)}` : `a ${PLACE_LABEL[d.place!]}`}${d.level === 1 ? ' (primera planta)' : d.level === 2 ? ' (segunda planta)' : ''}`;
      else if (d.kind === 'hunt') status = `${d.guardName} · ${PLACE_LABEL[d.place!]}`;
      else if (d.kind === 'rescue') {
        const e = world.escorts.find((x) => x.survivor === d.survivor);
        status = !e ? `en ${PLACE_LABEL[d.place!]}` : e.state === 'dead' ? 'ha muerto' : e.state === 'following' ? `te sigue (${Math.ceil(e.hp)} de vida): llévalo a una salida` : `en ${PLACE_LABEL[d.place!]}: pulsa E a su lado`;
      }
      else status = `${ms.count} / ${d.n}`;
      rows.push({ cls: ms.done ? 'done' : ms.story ? 'story' : '', text: `${ms.done ? '✓' : ms.story ? '★' : '!'} ${d.title} — ${status}` });
    }
    if (hidden > 0) rows.push({ cls: 'hidden', text: `? ${hidden} ${hidden === 1 ? 'misión' : 'misiones'} sin descubrir: busca pistas al rebuscar` });
    if (world.raidEvent) rows.push({ cls: 'event', text: `⚠ ${RAID_EVENTS[world.raidEvent].text}` });
    const sig = rows.map((r) => r.cls + r.text).join('|');
    if (this.last.get('missions') === sig) return;
    this.last.set('missions', sig);
    box.hidden = false;
    box.replaceChildren(
      ...rows.map((r) => {
        const li = document.createElement('li');
        if (r.cls) li.className = r.cls;
        li.textContent = r.text;
        return li;
      }),
    );
  }

  banner(big: string, small: string, wave = false): void {
    const el = $('banner');
    el.replaceChildren();
    const b = document.createElement('div');
    b.className = wave ? 'big wave' : 'big';
    b.textContent = big;
    const s = document.createElement('div');
    s.className = 'small';
    s.textContent = small;
    el.append(b, s);
    el.classList.add('show');
    this.bannerTimer = 2.6;
  }

  toast(text: string): void {
    const el = $('toast');
    el.textContent = text;
    el.classList.add('show');
    this.toastTimer = 1.6;
  }

  hurt(): void {
    $('hurt').classList.add('show');
    this.hurtTimer = 0.12;
  }

  private tick(id: string, key: 'bannerTimer' | 'toastTimer' | 'hurtTimer', dt: number): void {
    if (this[key] <= 0) return;
    this[key] -= dt;
    if (this[key] <= 0) $(id).classList.remove('show');
  }

/** Ayuda del asalto: construir y lo que queda del almacén para curarte (teclas 1–4). */
  assaultHint(p: PlayerState | undefined): void {
    const names: Record<Supply, string> = { bandage: 'venda', food: 'comida', fruit: 'fruta', adrenaline: 'adrenalina' };
    const chips: [string, string][] = [['B', 'construir defensas']];
    SUPPLY_ORDER.forEach((s, i) => {
      const n = p?.supplies?.[s] ?? 0;
      if (n > 0) chips.push([String(i + 1), `${names[s]} ×${n}`]);
    });
    if ((p?.grenades ?? 0) > 0) chips.push(['Clic der.', `granada ×${p!.grenades}`]);
    this.setHtml('help-hint', hintChips(chips, 'Los que roban van a la puerta del almacén'));
  }

  private setHtml(id: string, html: string): void {
    if (this.last.get(id) === html) return;
    this.last.set(id, html);
    $(id).innerHTML = html;
  }

  private set(id: string, text: string): void {
    if (this.last.get(id) === text) return;
    this.last.set(id, text);
    $(id).textContent = text;
  }

  private style(id: string, prop: 'transform', value: string): void {
    const k = `${id}.${prop}`;
    if (this.last.get(k) === value) return;
    this.last.set(k, value);
    $(id).style[prop] = value;
  }
}

/** Botón que pide confirmación: el primer clic cambia el texto y el segundo ejecuta la acción. */
/** Lista de lo que hay en el almacén (o de lo traído de una salida). */
/** Tarjeta del menú: nivel, experiencia y habilidades (se compran con los puntos de nivel). */
function skillCard(progress: Progress): HTMLElement {
  const box = document.createElement('div');
  box.className = 'base-card stash-card skill-card';
  const render = () => {
    const lv = levelOf(progress.xp);
    const free = freeSkillPoints(progress.xp, progress.skills);
    const h = document.createElement('h2');
    h.textContent = `Habilidades · nivel ${lv.level}`;
    const bar = document.createElement('div');
    bar.className = 'xp-bar';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Experiencia hasta el siguiente nivel');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(lv.need));
    bar.setAttribute('aria-valuenow', String(lv.into));
    const fill = document.createElement('span');
    fill.style.transform = `scaleX(${lv.into / lv.need})`;
    bar.append(fill);
    const info = document.createElement('p');
    info.className = 'record';
    info.textContent = `${lv.into} / ${lv.need} de experiencia · ${free > 0 ? `${free} punto${free > 1 ? 's' : ''} por gastar` : 'se gana en las salidas y solo cuenta si vuelves'}`;
    const rows = document.createElement('div');
    for (const s of SKILL_ORDER) {
      const r = rank(progress.skills, s);
      const row = document.createElement('div');
      row.className = 'skill-row';
      const t = document.createElement('span');
      t.className = 'skill-name';
      t.textContent = SKILLS[s].label;
      const pips = document.createElement('span');
      pips.className = 'pips';
      pips.setAttribute('aria-label', `Nivel ${r} de ${SKILL_MAX}`);
      for (let i = 0; i < SKILL_MAX; i++) {
        const pip = document.createElement('span');
        pip.className = i < r ? 'pip on' : 'pip';
        pips.append(pip);
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.textContent = '+';
      b.setAttribute('aria-label', `Subir ${SKILLS[s].label.toLowerCase()}`);
      b.disabled = free <= 0 || r >= SKILL_MAX;
      b.addEventListener('click', () => {
        progress.skills[s] = r + 1;
        saveProgress(progress);
        render();
      });
      const d = document.createElement('small');
      d.className = 'skill-desc';
      d.textContent = r >= SKILL_MAX ? `${SKILLS[s].ranks[SKILL_MAX - 1]} (al máximo)` : `${r > 0 ? 'Siguiente: ' : ''}${SKILLS[s].ranks[r]}`;
      row.append(t, pips, b, d);
      rows.append(row);
    }
    const spent = SKILL_ORDER.reduce((a, s) => a + rank(progress.skills, s), 0);
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'opt skill-reset';
    reset.textContent = 'Repartir de nuevo';
    reset.disabled = spent === 0;
    reset.title = 'Recupera todos los puntos gastados, gratis';
    reset.addEventListener('click', () => {
      progress.skills = {};
      saveProgress(progress);
      render();
    });
    box.replaceChildren(h, bar, info, rows, reset);
  };
  render();
  return box;
}

function stashList(s: Stash | Haul): HTMLElement {
  const lines: string[] = [];
  const stacks: ItemStack[] = 'gear' in s ? [...(Object.entries(s.items) as [ItemId, number][]).map(([id, n]) => ({ id, n })), ...s.gear] : s.items;
  for (const it of stacks) if (it.n > 0) lines.push(itemText(it));
  for (const b of s.blueprints) lines.push(`Plano: ${BUILDABLES[b].label.toLowerCase()}`);
  if ('plans' in s) for (const p of s.plans) lines.push(`${ITEMS[p].label} (aprendido)`);
  const ul = document.createElement('ul');
  if (lines.length === 0) ul.append(li('Vacío', 'none'));
  for (const t of lines) ul.append(li(t, 'item'));
  return ul;
}

/** Barras de volumen (efectos, música y ambiente) y el botón de silencio; se guardan solos. */
function audioControls(box: HTMLElement, idPrefix: string): void {
  const rows: [Bus, string][] = [
    ['sfx', 'Efectos'],
    ['music', 'Música'],
    ['ambient', 'Ambiente'],
  ];
  const inputs = new Map<Bus, HTMLInputElement>();
  for (const [bus, label] of rows) {
    const row = document.createElement('div');
    row.className = 'audio-row';
    const id = `${idPrefix}-vol-${bus}`;
    const lab = document.createElement('label');
    lab.htmlFor = id;
    lab.textContent = label;
    const input = document.createElement('input');
    input.type = 'range';
    input.id = id;
    input.min = '0';
    input.max = '100';
    input.step = '5';
    input.addEventListener('input', () => sound.setVolume(bus, Number(input.value) / 100));
    // Que las flechas muevan la barra sin mover al personaje ni pausar.
    input.addEventListener('keydown', (ev) => {
      if (/^(Arrow|Page|Home|End)/.test(ev.key)) ev.stopPropagation();
    });
    inputs.set(bus, input);
    row.append(lab, input);
    box.append(row);
  }
  const mute = document.createElement('button');
  mute.type = 'button';
  mute.className = 'opt';
  mute.addEventListener('click', () => sound.toggleMute());
  box.append(mute);
  const sync = () => {
    for (const [bus, input] of inputs) input.value = String(Math.round(sound.settings[bus] * 100));
    mute.setAttribute('aria-pressed', String(sound.settings.muted));
    mute.textContent = sound.settings.muted ? 'Sonido quitado (M)' : 'Quitar sonido (M)';
  };
  sound.onChange(sync);
  sync();
}

function confirmButton(btn: HTMLButtonElement, label: string, action: () => void): void {
  btn.textContent = label;
  btn.classList.remove('confirm');
  btn.onclick = () => {
    if (btn.classList.contains('confirm')) {
      action();
      return;
    }
    btn.classList.add('confirm');
    btn.textContent = '¿Seguro? Se pierde la partida';
  };
}

function li(text: string, cls: string): HTMLLIElement {
  const el = document.createElement('li');
  el.className = cls;
  el.textContent = text;
  return el;
}
