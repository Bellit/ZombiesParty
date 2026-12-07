import { BUILDABLES, FINAL_WAVE, PREP_TIME } from '../sim/constants';
import type { BaseDef } from '../sim/map';
import type { BuildKind } from '../sim/types';
import type { World } from '../sim/world';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Interfaz en HTML por encima del lienzo: más nítida y accesible que dibujarla en Phaser. */
export class Hud {
  private last = new Map<string, string>();
  private bannerTimer = 0;
  private toastTimer = 0;
  private hurtTimer = 0;
  onBuildKind: (kind: BuildKind) => void = () => {};

  constructor() {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('.build-opt')) {
      btn.addEventListener('click', () => this.onBuildKind(btn.dataset.kind as BuildKind));
    }
  }

  showMenu(bases: BaseDef[], onFocus: (id: string) => void, onChoose: (id: string) => void): void {
    $('end').hidden = true;
    $('hud').hidden = true;
    $('menu').hidden = false;
    const list = $('base-list');
    list.replaceChildren();
    for (const b of bases) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'base-card';
      const h = document.createElement('h2');
      h.textContent = b.name;
      const ul = document.createElement('ul');
      for (const p of b.pros) ul.append(li(p, 'pro'));
      for (const c of b.cons) ul.append(li(c, 'con'));
      const go = document.createElement('span');
      go.className = 'go';
      go.textContent = 'Montar la base aquí ▸';
      card.append(h, ul, go);
      card.addEventListener('mouseenter', () => onFocus(b.id));
      card.addEventListener('focus', () => onFocus(b.id));
      card.addEventListener('click', () => {
        card.blur();
        onChoose(b.id);
      });
      list.append(card);
    }
  }

  startGame(): void {
    $('menu').hidden = true;
    $('hud').hidden = false;
  }

  showEnd(won: boolean, wave: number, kills: number, onRestart: () => void): void {
    $('end-title').textContent = won ? '¡Habéis sobrevivido!' : 'Te han devorado';
    $('end-text').textContent = won
      ? `Llegó el rescate tras ${FINAL_WAVE} oleadas. Zombies eliminados: ${kills}.`
      : `Aguantaste hasta la oleada ${wave}. Zombies eliminados: ${kills}.`;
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
    this.set('ammo', String(p.ammo));
    this.set('wood', String(p.inventory.wood));
    this.set('metal', String(p.inventory.metal));
    this.set('kills', `☠ ${world.kills}`);

    const label = $('phase-label');
    if (world.phase === 'prep') {
      const next = world.wave + 1;
      this.set('phase-label', `Oleada ${next} en ${Math.ceil(world.timer)} s`);
      this.style('timer-fill', 'transform', `scaleX(${world.timer / PREP_TIME})`);
      label.classList.remove('wave');
    } else if (world.phase === 'wave') {
      this.set('phase-label', `Oleada ${world.wave}/${FINAL_WAVE} · quedan ${world.waveRemaining}`);
      this.style('timer-fill', 'transform', 'scaleX(0)');
      label.classList.add('wave');
    }

    $('build-bar').hidden = !buildMode;
    $('help-hint').hidden = buildMode;
    for (const btn of document.querySelectorAll<HTMLButtonElement>('.build-opt')) {
      const kind = btn.dataset.kind as BuildKind;
      btn.setAttribute('aria-pressed', String(kind === buildKind));
      btn.disabled = p.inventory[BUILDABLES[kind].resource] < BUILDABLES[kind].cost;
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

function li(text: string, cls: string): HTMLLIElement {
  const el = document.createElement('li');
  el.className = cls;
  el.textContent = text;
  return el;
}
