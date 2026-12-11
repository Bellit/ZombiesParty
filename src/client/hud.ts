import { ammoGun, VEHICLES } from '../sim/constants';
import { type Bus, sound } from './audio';
import { RAID } from '../sim/constants';
import { AMMO, BUILD_ORDER, BUILDABLES, canAfford, costLabel, DIFFICULTY, type Difficulty, FINAL_WAVE, GUNS, MELEE } from '../sim/constants';
import { PLACE_LABEL } from '../sim/map';
import { bagCount } from '../sim/items';
import { RAID_EVENTS } from '../sim/missions';
import { type BuildKind, type MeleeItem, type PlayerState, type Supply, SUPPLY_ORDER } from '../sim/types';
import { BRANCH_ORDER, BRANCHES, canRaise, freeSkillPoints, levelOf, pointsBelow, pointsIn, rank, SKILL_MAX, SKILL_ORDER, SKILLS, TIER_NEED } from '../sim/skills';
import {
  achievements,
  CHARACTER_ORDER,
  isUnlocked,
  lookFor,
  loadoutOf,
  type Haul,
  type Progress,
  saveProgress,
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
    const controls = document.querySelector('#options .controls');
    if (controls) $('pause-hint').before(controls.cloneNode(true));
  }

  /** Menú principal: jugar (a la base), opciones y créditos. */
  showMenu(progress: Progress, onPlay: () => void): void {
    for (const id of ['end', 'pause', 'hud', 'char', 'base-screen', 'pile-screen', 'zones-screen', 'skills-screen', 'options', 'credits', 'ach-screen']) $(id).hidden = true;
    $('menu').hidden = false;
    $('menu-record').textContent = progress.raids.played
      ? `Salidas: ${progress.raids.played} · has vuelto de ${progress.raids.extracted}`
      : '';
    const back = (id: string) => () => {
      $(id).hidden = true;
      $('menu').hidden = false;
      $('menu-play').focus();
    };
    $('menu-play').onclick = () => onPlay();
    $('menu-options').onclick = () => {
      $('menu').hidden = true;
      this.showOptions(progress);
      $('options-back').onclick = back('options');
      $('options-back').focus({ preventScroll: true });
      $('options').querySelector('.menu-box')!.scrollTop = 0;
    };
    $('menu-credits').onclick = () => {
      $('menu').hidden = true;
      $('credits').hidden = false;
      $('credits-back').onclick = back('credits');
      $('credits-back').focus();
    };
    $('menu-play').focus();
  }

  /** Opciones: la dificultad (lo cerrado, con candado y cómo se abre), el sonido y los controles. */
  private showOptions(progress: Progress): void {
    $('options').hidden = false;
    const opts = validOptions(progress);
    const save = () => {
      progress.options = { ...opts };
      saveProgress(progress);
    };
    const tagline = () => {
      $('options-note').textContent = opts.difficulty === 'easy' ? 'En fácil no se ganan logros ni puntos de mejora.' : '';
    };
    tagline();
    // Opciones: grupos de botones; lo cerrado sale con candado y dice cómo se abre.
    const box = $('menu-opts');
    box.replaceChildren();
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
        ['B', 'construir defensas'],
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

  /** Menú de pausa. Salir pide un segundo clic para no perder la partida sin querer. */
  showPause(actions: { resume: () => void; menu: () => void }): void {
    $('pause').hidden = false;
    $('banner').classList.remove('show');
    $<HTMLButtonElement>('pause-resume').onclick = actions.resume;
    confirmButton($<HTMLButtonElement>('pause-menu'), 'Salir al menú', actions.menu);
    $('pause-resume').focus();
  }

  hidePause(): void {
    $('pause').hidden = true;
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
      this.set('phase-label', `Oleada ${world.wave}/${FINAL_WAVE} · quedan ${world.waveRemaining}`);
      this.style('timer-fill', 'transform', 'scaleX(0)');
      label.classList.add('wave');
    }

    $('build-bar').hidden = !buildMode;
    $('help-hint').hidden = buildMode;
    // En la base, al construir se ven los materiales del almacén.
    $('hud').classList.toggle('building', buildMode);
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
/** El tablón de la base: los logros, lo que abre cada uno y los totales. */
export function showAchievements(progress: Progress, onBack: () => void): void {
  const panel = $('ach-screen');
  panel.hidden = false;
  $('menu').hidden = true;
  const list = achievements();
  $('ach-count').textContent = `${list.filter((u) => u.done(progress)).length}/${list.length}`;
  // Un corcho con una medalla colgada por logro; los que faltan, un hueco con la chincheta y cómo se consiguen.
  const board = document.createElement('ul');
  board.className = 'cork';
  const metal: Record<string, string> = { character: 'gold', challenge: 'gold', difficulty: 'silver', mode: 'silver', base: 'silver', weapon: 'silver', look: 'bronze', feature: 'bronze' };
  const ribbons = ['#d94c4c', '#3a7ad9', '#4caf50', '#8a4ad9', '#e6c84a', '#e07a3a'];
  list.forEach((u, i) => {
    const done = u.done(progress);
    const item = document.createElement('li');
    item.className = `medal ${metal[u.kind] ?? 'bronze'}${done ? ' won' : ''}`;
    item.style.setProperty('--ribbon', ribbons[i % ribbons.length]);
    item.style.setProperty('--tilt', `${((i * 37) % 9) - 4}deg`);
    const pin = document.createElement('span');
    pin.className = 'medal-pin';
    const ribbon = document.createElement('span');
    ribbon.className = 'medal-ribbon';
    const disc = document.createElement('span');
    disc.className = 'medal-disc';
    disc.textContent = done ? '★' : '?';
    const name = document.createElement('strong');
    name.textContent = done ? `${UNLOCK_KIND_LABEL[u.kind]}: ${u.label}` : '???';
    const how = document.createElement('small');
    how.textContent = done ? u.how : `${u.how} → ${UNLOCK_KIND_LABEL[u.kind].toLowerCase()}`;
    for (const x of [pin, ribbon, disc]) x.setAttribute('aria-hidden', 'true');
    item.setAttribute('aria-label', done ? `Conseguida: ${u.how}. ${UNLOCK_KIND_LABEL[u.kind]}: ${u.label}` : `Pendiente: ${u.how}`);
    const note = document.createElement('span');
    note.className = 'medal-note';
    note.append(name, how);
    item.append(pin, ribbon, disc, note);
    board.append(item);
  });
  const tot = document.createElement('p');
  tot.className = 'cork-totals';
  tot.textContent = `Zombies eliminados en total: ${progress.kills} · Salidas de las que has vuelto: ${progress.raids.extracted} · Asaltos aguantados: ${progress.assault.done}`;
  $('ach-list').replaceChildren(board, tot);
  const back = $<HTMLButtonElement>('ach-back');
  back.onclick = () => {
    panel.hidden = true;
    onBack();
  };
  back.focus();
}

/** Entrenamiento en la base: la tarjeta de habilidades en su propia pantalla. */
export function showSkills(progress: Progress, onBack: () => void): void {
  const panel = $('skills-screen');
  panel.hidden = false;
  $('menu').hidden = true;
  $('skills-box').replaceChildren(skillCard(progress));
  const back = $<HTMLButtonElement>('skills-back');
  back.onclick = () => {
    panel.hidden = true;
    onBack();
  };
  back.focus();
}

/** Árbol de habilidades: nivel y experiencia arriba; tres ramas con tres escalones cada una. */
function skillCard(progress: Progress): HTMLElement {
  const box = document.createElement('div');
  box.className = 'skill-tree';
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };
  let focusId: string | null = null;
  const render = () => {
    const sk = progress.skills;
    const lv = levelOf(progress.xp);
    const free = freeSkillPoints(progress.xp, sk);
    // Cabecera: nivel, barra de experiencia y puntos libres.
    const head = el('div', 'tree-head');
    const lvl = el('div', 'tree-level');
    lvl.append(el('span', 'tree-level-n', String(lv.level)), el('small', '', 'nivel'));
    const xp = el('div', 'tree-xp');
    const bar = el('div', 'xp-bar');
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-label', 'Experiencia hasta el siguiente nivel');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', String(lv.need));
    bar.setAttribute('aria-valuenow', String(lv.into));
    const fill = el('span');
    fill.style.transform = `scaleX(${lv.into / lv.need})`;
    bar.append(fill);
    xp.append(el('small', '', `${lv.into} / ${lv.need} de experiencia · se gana en las salidas y cuenta si vuelves`), bar);
    const pts = el('div', free > 0 ? 'tree-points has' : 'tree-points');
    pts.append(el('span', 'tree-points-n', String(free)), el('small', '', free === 1 ? 'punto libre' : 'puntos libres'));
    head.append(lvl, xp, pts);

    const cols = el('div', 'tree-cols');
    for (const br of BRANCH_ORDER) {
      const def = BRANCHES[br];
      const col = el('section', 'branch');
      col.style.setProperty('--branch', def.color);
      col.setAttribute('aria-label', `Rama de ${def.label}`);
      const bh = el('header', 'branch-head');
      bh.append(el('span', 'branch-icon', def.icon), el('h3', '', def.label), el('small', '', `${def.desc} · ${pointsIn(sk, br)} punto${pointsIn(sk, br) === 1 ? '' : 's'}`));
      col.append(bh);
      for (const tier of [1, 2, 3] as const) {
        const open = pointsBelow(sk, br, tier) >= TIER_NEED[tier];
        const tierBox = el('div', open ? 'tier' : 'tier locked');
        const need = TIER_NEED[tier] - pointsBelow(sk, br, tier);
        tierBox.append(el('p', 'tier-label', open ? `Escalón ${tier}` : `🔒 Escalón ${tier} · faltan ${need} punto${need === 1 ? '' : 's'} en ${def.label.toLowerCase()}`));
        for (const id of SKILL_ORDER.filter((x) => SKILLS[x].branch === br && SKILLS[x].tier === tier)) {
          const d = SKILLS[id];
          const r = rank(sk, id);
          const tile = el('div', r > 0 ? 'skill-tile owned' : 'skill-tile');
          const icon = el('span', 'skill-icon', d.icon);
          icon.setAttribute('aria-hidden', 'true');
          const body = el('div', 'skill-body');
          const name = el('span', 'skill-name', d.label);
          const pips = el('span', 'pips');
          pips.setAttribute('aria-label', `Nivel ${r} de ${SKILL_MAX}`);
          for (let i = 0; i < SKILL_MAX; i++) pips.append(el('span', i < r ? 'pip on' : 'pip'));
          const desc = el('small', 'skill-desc', r >= SKILL_MAX ? `${d.ranks[SKILL_MAX - 1]} (al máximo)` : `${r > 0 ? 'Siguiente: ' : ''}${d.ranks[r]}`);
          body.append(name, pips, desc);
          const plus = el('button', 'skill-plus', '+');
          plus.type = 'button';
          plus.dataset.skill = id;
          plus.setAttribute('aria-label', `Subir ${d.label.toLowerCase()}`);
          plus.disabled = !canRaise(progress.xp, sk, id);
          plus.addEventListener('click', () => {
            if (!canRaise(progress.xp, progress.skills, id)) return;
            progress.skills[id] = r + 1;
            saveProgress(progress);
            focusId = id;
            render();
          });
          tile.append(icon, body, plus);
          tierBox.append(tile);
        }
        col.append(tierBox);
      }
      cols.append(col);
    }

    const spent = SKILL_ORDER.reduce((a, x) => a + rank(sk, x), 0);
    const reset = el('button', 'opt skill-reset', 'Repartir de nuevo');
    reset.type = 'button';
    reset.disabled = spent === 0;
    reset.title = 'Recupera todos los puntos gastados, gratis';
    reset.addEventListener('click', () => {
      progress.skills = {};
      saveProgress(progress);
      render();
    });
    box.replaceChildren(head, cols, reset);
    // Tras subir una, el foco se queda en su botón (o en la de al lado si ya no se puede).
    if (focusId) box.querySelector<HTMLButtonElement>(`[data-skill="${focusId}"]`)?.focus();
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
