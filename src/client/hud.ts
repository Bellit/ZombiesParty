import { AMMO, BUILD_ORDER, BUILDABLES, canAfford, costLabel, DIFFICULTY, type Difficulty, FINAL_WAVE, type GameOptions, GUNS, MELEE } from '../sim/constants';
import type { BaseDef } from '../sim/map';
import type { BuildKind, MeleeItem, PlayerState, WeaponId } from '../sim/types';
import { achievements, isUnlocked, type Progress, saveProgress, unlockOf, type UnlockKind, validOptions } from './progress';
import type { World } from '../sim/world';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** «Escopeta (Q) · Hacha 64 % (F)»: arma de fuego y cuerpo a cuerpo de la mano, con su desgaste. */
function weaponLabel(p: PlayerState, held: MeleeItem): string {
  const gun = `${GUNS[p.gun].label}${p.guns.length > 1 ? ' (Q)' : ''}`;
  const m = MELEE[held.weapon];
  const wear = m.durability > 0 ? ` ${Math.ceil((held.dur / m.durability) * 100)} %` : '';
  const more = p.melees.length > 1 ? ' (F)' : '';
  return `${gun} · ${m.label}${wear}${more}`;
}

/** Interfaz en HTML por encima del lienzo: más nítida y accesible que dibujarla en Phaser. */
export class Hud {
  private last = new Map<string, string>();
  private bannerTimer = 0;
  private toastTimer = 0;
  private hurtTimer = 0;
  private wornWarned = false;
  onBuildKind: (kind: BuildKind) => void = () => {};

  constructor() {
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
  ): void {
    $('end').hidden = true;
    $('pause').hidden = true;
    $('hud').hidden = true;
    $('menu').hidden = false;
    const opts = validOptions(progress);
    const save = () => {
      progress.options = { ...opts };
      saveProgress(progress);
    };
    const tagline = () => {
      $('menu-tagline').textContent = `Elige dónde montar la base. Tendrás ${DIFFICULTY[opts.difficulty].prepTime} segundos entre oleadas para saquear el pueblo y fortificarte.`;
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
    group<'normal' | 'endless'>(
      'Modo',
      'mode',
      [
        { value: 'normal', label: `${FINAL_WAVE} oleadas` },
        { value: 'endless', label: 'Infinito' },
      ],
      () => (opts.endless ? 'endless' : 'normal'),
      (v) => (opts.endless = v === 'endless'),
    );
    const weapons: WeaponId[] = ['shotgun', 'rifle', 'axe', 'machete'];
    group<WeaponId | 'none'>(
      'Arma extra',
      'weapon',
      [{ value: 'none', label: 'Ninguna' }, ...weapons.map((w) => ({ value: w, label: unlockOf('weapon', w)!.label }))],
      () => opts.extraWeapon ?? 'none',
      (v) => (opts.extraWeapon = v === 'none' ? null : v),
    );

    const list = $('base-list');
    list.replaceChildren();
    for (const b of bases) {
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
      const rec = document.createElement('p');
      rec.className = 'record';
      const parts = [best ? `oleada ${best}` : '', endless ? `infinito, oleada ${endless}` : ''].filter(Boolean);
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
      const kind = { base: 'base', difficulty: 'dificultad', mode: 'modo', weapon: 'arma extra' }[u.kind];
      const item = li(`${u.how} → ${kind}: ${u.label}`, ok ? 'ach done' : 'ach');
      ul.append(item);
    }
    const tot = document.createElement('p');
    const wins = Object.values(progress.wins).reduce((a, b) => a + (b ?? 0), 0);
    tot.textContent = `Zombies eliminados en total: ${progress.kills} · Partidas ganadas: ${wins}`;
    ach.append(ul, tot);
  }

  startGame(): void {
    $('menu').hidden = true;
    $('pause').hidden = true;
    $('hud').hidden = false;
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

  update(world: World, playerId: string, buildMode: boolean, buildKind: BuildKind, dt: number): void {
    const p = world.players.get(playerId);
    if (!p) return;
    this.set('hp-text', `${Math.ceil(p.hp)} / ${p.maxHp}`);
    this.style('hp-fill', 'transform', `scaleX(${p.hp / p.maxHp})`);
    // Munición del arma que llevas; el icono cambia con el tipo.
    this.set('ammo', String(p.ammo[p.gun]));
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
    const held = world.heldMelee(p);
    this.set('weapon', weaponLabel(p, held));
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
    if (world.phase === 'prep') {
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
      const affordable = canAfford(p.inventory, BUILDABLES[kind].cost);
      const locked = !world.unlocked.has(kind);
      btn.classList.toggle('short', !affordable && !locked);
      if (btn.classList.contains('locked') !== locked) {
        btn.classList.toggle('locked', locked);
        btn.querySelector('small')!.textContent = locked ? 'sin plano' : costLabel(BUILDABLES[kind].cost);
        btn.title = locked ? 'Rompe objetos del mapa para encontrar su plano' : BUILDABLES[kind].hint;
      }
    }

    this.tick('banner', 'bannerTimer', dt);
    this.tick('toast', 'toastTimer', dt);
    this.tick('hurt', 'hurtTimer', dt);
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
