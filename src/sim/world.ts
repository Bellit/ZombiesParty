import {
  AMMO_PICKUP,
  BUILDABLES,
  FINAL_WAVE,
  LOOT,
  LOOT_RESPAWN,
  PLAYER,
  PREP_TIME,
  REPAIR_FRACTION,
  RESOURCE_LABEL,
  WAVES,
  ZOMBIE,
} from './constants';
import { FlowField } from './flowfield';
import type { BaseDef, MapDef } from './map';
import { Rng } from './rng';
import {
  Tile,
  type ActionCheck,
  type BuildAction,
  type BuildKind,
  type CellObject,
  type GameEvent,
  type LootKind,
  type Phase,
  type PickupKind,
  type PickupState,
  type PlayerInput,
  type PlayerState,
  type ZombieState,
} from './types';

interface Circle {
  x: number;
  y: number;
}

/**
 * Estado completo de una partida y sus reglas. Avanza con step(dt, entradas).
 * No sabe nada de cómo se dibuja: el cliente lee el estado y los eventos.
 */
export class World {
  readonly width: number;
  readonly height: number;
  readonly tiles: Uint8Array;
  readonly players = new Map<string, PlayerState>();
  zombies: ZombieState[] = [];
  pickups: PickupState[] = [];
  /** Objetos por índice de casilla (y * width + x). */
  readonly objects = new Map<number, CellObject>();
  /** Eventos producidos desde la última vez que el cliente los leyó. */
  readonly events: GameEvent[] = [];

  base: BaseDef | null = null;
  phase: Phase = 'menu';
  wave = 0;
  /** Segundos que quedan de pausa. */
  timer = 0;
  kills = 0;
  time = 0;

  private toSpawn = 0;
  private spawnTimer = 0;
  private nextId = 1;
  private flowTimer = 0;
  private readonly rng: Rng;
  private readonly flow: FlowField;

  constructor(
    readonly map: MapDef,
    seed: number,
  ) {
    this.width = map.width;
    this.height = map.height;
    this.tiles = map.tiles.slice();
    this.rng = new Rng(seed);
    this.flow = new FlowField(this.width, this.height);
    for (const o of map.objects) this.placeLoot(o.x, o.y, o.kind);
  }

  // ---------------------------------------------------------------- partida

  start(baseId: string): void {
    const base = this.map.bases.find((b) => b.id === baseId);
    if (!base) throw new Error(`Base desconocida: ${baseId}`);
    this.base = base;
    this.startPrep();
  }

  addPlayer(id: string): PlayerState {
    const s = this.base?.spawn ?? { x: this.width / 2, y: this.height / 2 };
    const p: PlayerState = {
      id,
      x: s.x + this.rng.range(-0.3, 0.3),
      y: s.y + this.rng.range(-0.3, 0.3),
      hp: PLAYER.hp,
      maxHp: PLAYER.hp,
      aimX: s.x + 1,
      aimY: s.y,
      ammo: PLAYER.startAmmo,
      inventory: { wood: 4, metal: 0 },
      fireCd: 0,
      meleeCd: 0,
      alive: true,
      moving: false,
      hurtTimer: 0,
    };
    this.players.set(id, p);
    return p;
  }

  /** Zombies que faltan para acabar la oleada (vivos + por aparecer). */
  get waveRemaining(): number {
    return this.toSpawn + this.zombies.filter((z) => z.fromWave).length;
  }

  step(dt: number, inputs: ReadonlyMap<string, PlayerInput>): void {
    if (this.phase !== 'prep' && this.phase !== 'wave') return;
    this.time += dt;

    for (const p of this.players.values()) {
      const input = inputs.get(p.id);
      if (input) this.updatePlayer(p, input, dt);
    }

    this.flowTimer -= dt;
    if (this.flowTimer <= 0) {
      this.flowTimer = 0.25;
      this.recomputeFlow();
    }

    this.updateZombies(dt);
    this.separate();
    this.zombies = this.zombies.filter((z) => z.hp > 0);
    this.updatePickups(dt);
    this.updatePhase(dt);
  }

  private startPrep(): void {
    this.phase = 'prep';
    this.timer = PREP_TIME;
    for (const p of this.players.values()) {
      if (p.alive) p.hp = Math.min(p.maxHp, p.hp + PLAYER.healOnPrep);
    }
    const wanderers = this.zombies.filter((z) => !z.fromWave).length;
    const wanted = Math.min(WAVES.maxWanderers, WAVES.wanderersBase + Math.floor(this.wave / 2));
    const spots = this.map.wanderSpots.filter((s) => {
      const b = this.base!.spawn;
      return Math.hypot(s.x - b.x, s.y - b.y) > 12;
    });
    for (let i = wanderers; i < wanted && spots.length > 0; i++) {
      // Cada errante en un sitio distinto.
      const s = spots.splice(Math.floor(this.rng.next() * spots.length), 1)[0];
      this.spawnZombie(s.x + this.rng.range(-0.4, 0.4), s.y + this.rng.range(-0.4, 0.4), false);
    }
    if (this.wave > 0) this.respawnLoot();
    this.events.push({ type: 'prepStarted', wave: this.wave });
  }

  /** Repone parte del botín del pueblo, lejos de la base, para que siempre haya algo que saquear. */
  private respawnLoot(): void {
    const base = this.base!.spawn;
    const farFromBase = (x: number, y: number) =>
      Math.hypot(x + 0.5 - base.x, y + 0.5 - base.y) >= LOOT_RESPAWN.minDistFromBase;

    const free = this.map.objects.filter(
      (o) => !this.objects.has(this.idx(o.x, o.y)) && farFromBase(o.x, o.y) && !this.occupied(o.x, o.y),
    );
    const count = Math.min(LOOT_RESPAWN.max, LOOT_RESPAWN.base + LOOT_RESPAWN.perWave * this.wave);
    for (let n = 0; n < count && free.length > 0; n++) {
      const o = free.splice(Math.floor(this.rng.next() * free.length), 1)[0];
      this.placeLoot(o.x, o.y, o.kind);
    }

    // Cajas de munición en sitios nuevos, en campo abierto para no tapar puertas.
    let boxes = 0;
    for (let tries = 0; tries < 200 && boxes < LOOT_RESPAWN.ammoBoxes; tries++) {
      const x = this.rng.int(1, this.width - 2);
      const y = this.rng.int(1, this.height - 2);
      if (!farFromBase(x, y) || this.objects.has(this.idx(x, y)) || this.occupied(x, y)) continue;
      const t = this.tileAt(x, y);
      if (t !== Tile.Grass && t !== Tile.Sidewalk) continue;
      let open = true;
      for (let dy = -1; dy <= 1 && open; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (this.tileAt(x + dx, y + dy) === Tile.Wall) open = false;
        }
      }
      if (!open) continue;
      this.placeLoot(x, y, 'ammoBox');
      boxes++;
    }
    this.flowTimer = 0;
  }

  private placeLoot(x: number, y: number, kind: LootKind): void {
    const hp = LOOT[kind].hp;
    this.objects.set(this.idx(x, y), { kind, hp, maxHp: hp, built: false });
  }

  /** Hay algún jugador o zombie (o un objeto recogible) en esa casilla. */
  private occupied(cx: number, cy: number): boolean {
    const hit = (e: Circle, r: number) => e.x + r > cx && e.x - r < cx + 1 && e.y + r > cy && e.y - r < cy + 1;
    for (const p of this.players.values()) if (p.alive && hit(p, PLAYER.radius)) return true;
    for (const z of this.zombies) if (hit(z, ZOMBIE.radius)) return true;
    for (const k of this.pickups) if (hit(k, 0.2)) return true;
    return false;
  }

  private startWave(): void {
    this.wave++;
    this.phase = 'wave';
    this.timer = 0;
    this.toSpawn = WAVES.baseCount + WAVES.countPerWave * this.wave;
    this.spawnTimer = 0;
    for (const z of this.zombies) z.aggro = true;
    this.events.push({ type: 'waveStarted', wave: this.wave });
  }

  private updatePhase(dt: number): void {
    const anyAlive = [...this.players.values()].some((p) => p.alive);
    if (this.players.size > 0 && !anyAlive) {
      this.phase = 'lost';
      this.events.push({ type: 'gameOver', won: false });
      return;
    }

    if (this.phase === 'prep') {
      this.timer -= dt;
      if (this.timer <= 0) this.startWave();
      return;
    }

    if (this.toSpawn > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTimer = Math.max(WAVES.minSpawnInterval, WAVES.spawnInterval - this.wave * 0.04);
        const s = this.rng.pick(this.map.zombieSpawns);
        this.spawnZombie(s.x + this.rng.range(-0.3, 0.3), s.y + this.rng.range(-0.3, 0.3), true);
        this.toSpawn--;
      }
    } else if (!this.zombies.some((z) => z.fromWave)) {
      if (this.wave >= FINAL_WAVE) {
        this.phase = 'won';
        this.events.push({ type: 'gameOver', won: true });
      } else {
        this.startPrep();
      }
    }
  }

  // --------------------------------------------------------------- jugador

  private updatePlayer(p: PlayerState, input: PlayerInput, dt: number): void {
    if (!p.alive) return;
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.meleeCd = Math.max(0, p.meleeCd - dt);
    p.hurtTimer = Math.max(0, p.hurtTimer - dt);

    let mx = input.moveX;
    let my = input.moveY;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    p.moving = len > 0.01;
    p.x += mx * PLAYER.speed * dt;
    p.y += my * PLAYER.speed * dt;
    this.resolveCollision(p, PLAYER.radius);

    p.aimX = input.aimX;
    p.aimY = input.aimY;

    if (input.action) {
      this.applyAction(p, input.action);
    } else if (input.shoot && p.fireCd === 0) {
      if (p.ammo > 0) {
        this.shoot(p);
      } else {
        p.fireCd = 0.6;
        this.events.push({ type: 'actionFailed', playerId: p.id, reason: 'Sin munición: usa el cuerpo a cuerpo (espacio)' });
      }
    }
    if (input.melee && p.meleeCd === 0) this.melee(p);
  }

  private aimDir(p: PlayerState): { dx: number; dy: number } {
    const dx = p.aimX - p.x;
    const dy = p.aimY - p.y;
    const d = Math.hypot(dx, dy);
    return d < 1e-4 ? { dx: 1, dy: 0 } : { dx: dx / d, dy: dy / d };
  }

  private shoot(p: PlayerState): void {
    p.fireCd = PLAYER.fireCooldown;
    p.ammo--;
    const base = this.aimDir(p);
    const a = Math.atan2(base.dy, base.dx) + this.rng.range(-PLAYER.bulletSpread, PLAYER.bulletSpread);
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const ox = p.x + dx * 0.35;
    const oy = p.y + dy * 0.35;

    // Hasta dónde llega: muros de edificios y objetos saqueables la paran;
    // las defensas propias son bajas y las balas pasan por encima.
    let tStop = PLAYER.range;
    let objCell = -1;
    for (let t = 0; t < PLAYER.range; t += 0.05) {
      const cx = Math.floor(ox + dx * t);
      const cy = Math.floor(oy + dy * t);
      if (!this.inBounds(cx, cy) || this.tileAt(cx, cy) === Tile.Wall) {
        tStop = t;
        break;
      }
      const o = this.objects.get(this.idx(cx, cy));
      if (o && !o.built) {
        tStop = t;
        objCell = this.idx(cx, cy);
        break;
      }
    }

    let hitZombie: ZombieState | null = null;
    let hitT = tStop;
    const r2 = ZOMBIE.radius * ZOMBIE.radius;
    for (const z of this.zombies) {
      const zx = z.x - ox;
      const zy = z.y - oy;
      const t = zx * dx + zy * dy;
      if (t < 0 || t > hitT + ZOMBIE.radius) continue;
      const perp2 = zx * zx + zy * zy - t * t;
      if (perp2 > r2) continue;
      const tHit = t - Math.sqrt(r2 - perp2);
      if (tHit < hitT) {
        hitT = Math.max(0, tHit);
        hitZombie = z;
      }
    }

    if (hitZombie) {
      this.damageZombie(hitZombie, PLAYER.bulletDamage, dx * 0.12, dy * 0.12);
    } else if (objCell >= 0) {
      this.damageObject(objCell, PLAYER.bulletDamage * 0.5);
    }
    this.events.push({
      type: 'shot',
      playerId: p.id,
      x0: ox,
      y0: oy,
      x1: ox + dx * hitT,
      y1: oy + dy * hitT,
      hit: hitZombie !== null || objCell >= 0,
    });
  }

  private melee(p: PlayerState): void {
    p.meleeCd = PLAYER.meleeCooldown;
    const { dx, dy } = this.aimDir(p);
    this.events.push({ type: 'melee', playerId: p.id, x: p.x, y: p.y, angle: Math.atan2(dy, dx) });
    const minDot = Math.cos(PLAYER.meleeArc / 2);
    for (const z of this.zombies) {
      const zx = z.x - p.x;
      const zy = z.y - p.y;
      const d = Math.hypot(zx, zy);
      if (d > PLAYER.meleeRange + ZOMBIE.radius) continue;
      if (d > 0.2 && (zx * dx + zy * dy) / d < minDot) continue;
      this.damageZombie(z, PLAYER.meleeDamage, dx * PLAYER.meleeKnockback, dy * PLAYER.meleeKnockback);
    }
    // Golpear lo que haya justo delante (cajas, coches, muebles...).
    for (const reach of [0.55, 0.95]) {
      const cx = Math.floor(p.x + dx * reach);
      const cy = Math.floor(p.y + dy * reach);
      if (!this.inBounds(cx, cy)) break;
      const i = this.idx(cx, cy);
      const o = this.objects.get(i);
      if (o && !o.built) {
        this.damageObject(i, PLAYER.meleeDamage);
        break;
      }
      if (this.tileAt(cx, cy) === Tile.Wall) break;
    }
  }

  /** Comprueba si el jugador puede construir o reparar en esa casilla. */
  checkAction(p: PlayerState, a: BuildAction): ActionCheck {
    if (!this.base) return { ok: false, repair: false, reason: 'Sin base' };
    if (!this.inBounds(a.cx, a.cy)) return { ok: false, repair: false, reason: 'Fuera del mapa' };
    const dist = Math.hypot(a.cx + 0.5 - p.x, a.cy + 0.5 - p.y);
    const existing = this.objects.get(this.idx(a.cx, a.cy));

    if (existing?.built) {
      const def = BUILDABLES[existing.kind as keyof typeof BUILDABLES];
      if (existing.hp >= existing.maxHp) return { ok: false, repair: true, reason: 'No necesita reparación' };
      if (dist > PLAYER.buildRange) return { ok: false, repair: true, reason: 'Demasiado lejos' };
      if (p.inventory[def.resource] < 1) return { ok: false, repair: true, reason: `Falta ${RESOURCE_LABEL[def.resource]}` };
      return { ok: true, repair: true };
    }

    const def = BUILDABLES[a.kind];
    const z = this.base.zone;
    if (a.cx < z.x0 || a.cx > z.x1 || a.cy < z.y0 || a.cy > z.y1) {
      return { ok: false, repair: false, reason: 'Solo se construye dentro de la base' };
    }
    if (existing) return { ok: false, repair: false, reason: 'Casilla ocupada' };
    if (this.tileAt(a.cx, a.cy) === Tile.Wall) return { ok: false, repair: false, reason: 'Casilla ocupada' };
    if (dist > PLAYER.buildRange) return { ok: false, repair: false, reason: 'Demasiado lejos' };
    const overlaps = (e: Circle, r: number) =>
      e.x + r > a.cx && e.x - r < a.cx + 1 && e.y + r > a.cy && e.y - r < a.cy + 1;
    for (const pl of this.players.values()) {
      if (pl.alive && overlaps(pl, PLAYER.radius)) return { ok: false, repair: false, reason: 'Hay alguien en medio' };
    }
    for (const zb of this.zombies) {
      if (overlaps(zb, ZOMBIE.radius)) return { ok: false, repair: false, reason: 'Hay un zombie en medio' };
    }
    if (p.inventory[def.resource] < def.cost) {
      return { ok: false, repair: false, reason: `Faltan ${def.cost - p.inventory[def.resource]} de ${RESOURCE_LABEL[def.resource]}` };
    }
    return { ok: true, repair: false };
  }

  private applyAction(p: PlayerState, a: BuildAction): void {
    const check = this.checkAction(p, a);
    if (!check.ok) {
      this.events.push({ type: 'actionFailed', playerId: p.id, reason: check.reason ?? 'No se puede' });
      return;
    }
    const i = this.idx(a.cx, a.cy);
    if (check.repair) {
      const o = this.objects.get(i)!;
      const def = BUILDABLES[o.kind as keyof typeof BUILDABLES];
      p.inventory[def.resource] -= 1;
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * REPAIR_FRACTION);
      this.events.push({ type: 'repaired', cx: a.cx, cy: a.cy });
    } else {
      const def = BUILDABLES[a.kind];
      p.inventory[def.resource] -= def.cost;
      this.objects.set(i, { kind: a.kind, hp: def.hp, maxHp: def.hp, built: true });
      this.flowTimer = 0; // los zombies recalculan su camino
      this.events.push({ type: 'built', cx: a.cx, cy: a.cy, kind: a.kind });
    }
  }

  // --------------------------------------------------------------- zombies

  private spawnZombie(x: number, y: number, fromWave: boolean): void {
    const w = Math.max(1, this.wave);
    const hp = Math.round(ZOMBIE.hp * (1 + ZOMBIE.hpPerWave * (w - 1)));
    this.zombies.push({
      id: this.nextId++,
      x,
      y,
      vx: 0,
      vy: 0,
      hp,
      maxHp: hp,
      speed:
        ZOMBIE.speed + Math.min(ZOMBIE.maxExtraSpeed, w * ZOMBIE.speedPerWave) + this.rng.range(0, 0.25),
      attackCd: 0,
      fromWave,
      aggro: fromWave,
      hurtTimer: 0,
      attacking: false,
    });
  }

  private recomputeFlow(): void {
    const targets: number[] = [];
    for (const p of this.players.values()) {
      if (p.alive) targets.push(this.idx(Math.floor(p.x), Math.floor(p.y)));
    }
    if (targets.length === 0) return;
    this.flow.compute(targets, (i) => {
      if (this.tiles[i] === Tile.Wall) return Infinity;
      const o = this.objects.get(i);
      if (!o) return 1;
      return o.built ? 8 : Infinity;
    });
  }

  private nearestPlayer(x: number, y: number): { p: PlayerState | null; d: number } {
    let best: PlayerState | null = null;
    let bestD = Infinity;
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return { p: best, d: bestD };
  }

  private updateZombies(dt: number): void {
    const dist = this.flow.dist;
    for (const z of this.zombies) {
      z.attackCd = Math.max(0, z.attackCd - dt);
      z.hurtTimer = Math.max(0, z.hurtTimer - dt);
      z.attacking = false;
      const { p, d } = this.nearestPlayer(z.x, z.y);

      if (!z.aggro && p && d < ZOMBIE.aggroRadius) z.aggro = true;
      if (!z.aggro || !p) {
        // Errante: deambula despacio.
        if (this.rng.next() < dt * 0.5) {
          const a = this.rng.range(0, Math.PI * 2);
          const s = this.rng.next() < 0.4 ? 0 : 0.35;
          z.vx = Math.cos(a) * s;
          z.vy = Math.sin(a) * s;
        }
        z.x += z.vx * dt;
        z.y += z.vy * dt;
        this.resolveCollision(z, ZOMBIE.radius);
        continue;
      }

      if (d <= ZOMBIE.attackRange + PLAYER.radius) {
        z.vx = 0;
        z.vy = 0;
        z.attacking = true;
        if (z.attackCd === 0) {
          z.attackCd = ZOMBIE.attackCooldown;
          this.hurtPlayer(p, ZOMBIE.damage);
        }
        continue;
      }

      let tx = p.x;
      let ty = p.y;
      let wallCell = -1;
      if (!(d < 4 && this.lineOfSight(z.x, z.y, p.x, p.y))) {
        const cx = Math.floor(z.x);
        const cy = Math.floor(z.y);
        const here = dist[this.idx(cx, cy)];
        let best = here;
        let bx = -1;
        let by = -1;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = cx + dx;
            const ny = cy + dy;
            if (!this.inBounds(nx, ny)) continue;
            if (dx !== 0 && dy !== 0 && (this.isSolid(nx, cy) || this.isSolid(cx, ny))) continue;
            const nd = dist[this.idx(nx, ny)];
            if (nd < best) {
              best = nd;
              bx = nx;
              by = ny;
            }
          }
        }
        if (bx >= 0) {
          tx = bx + 0.5;
          ty = by + 0.5;
          const o = this.objects.get(this.idx(bx, by));
          if (o?.built) wallCell = this.idx(bx, by);
        }
      }

      if (wallCell >= 0) {
        const wx = wallCell % this.width;
        const wy = (wallCell - wx) / this.width;
        const near =
          Math.abs(z.x - (wx + 0.5)) < 0.5 + ZOMBIE.radius + 0.12 &&
          Math.abs(z.y - (wy + 0.5)) < 0.5 + ZOMBIE.radius + 0.12;
        if (near) {
          z.vx = 0;
          z.vy = 0;
          z.attacking = true;
          if (z.attackCd === 0) {
            z.attackCd = ZOMBIE.attackCooldown;
            this.damageObject(wallCell, ZOMBIE.wallDamage);
          }
          continue;
        }
      }

      const mx = tx - z.x;
      const my = ty - z.y;
      const m = Math.hypot(mx, my) || 1;
      z.vx = (mx / m) * z.speed;
      z.vy = (my / m) * z.speed;
      z.x += z.vx * dt;
      z.y += z.vy * dt;
      this.resolveCollision(z, ZOMBIE.radius);
    }
  }

  private hurtPlayer(p: PlayerState, dmg: number): void {
    if (!p.alive) return;
    p.hp -= dmg;
    p.hurtTimer = 0.25;
    this.events.push({ type: 'playerHurt', playerId: p.id });
    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      p.moving = false;
      this.events.push({ type: 'playerDied', playerId: p.id });
    }
  }

  private damageZombie(z: ZombieState, dmg: number, kx: number, ky: number): void {
    if (z.hp <= 0) return;
    z.hp -= dmg;
    z.hurtTimer = 0.12;
    z.aggro = true;
    z.x += kx;
    z.y += ky;
    this.resolveCollision(z, ZOMBIE.radius);
    this.events.push({ type: 'zombieHit', x: z.x, y: z.y });
    if (z.hp <= 0) {
      this.kills++;
      this.events.push({ type: 'zombieDied', x: z.x, y: z.y });
      if (this.rng.next() < ZOMBIE.ammoDropChance) this.dropPickup('ammo', ZOMBIE.ammoDropAmount, z.x, z.y);
    }
  }

  private separate(): void {
    const zs = this.zombies;
    const minD = ZOMBIE.radius * 2;
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i];
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (minD - d) / 2;
        const nx = d2 > 0 ? dx / d : 1;
        const ny = d2 > 0 ? dy / d : 0;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
      // Los zombies no atraviesan a los jugadores.
      for (const p of this.players.values()) {
        if (!p.alive) continue;
        const dx = a.x - p.x;
        const dy = a.y - p.y;
        const min = ZOMBIE.radius + PLAYER.radius;
        const d = Math.hypot(dx, dy);
        if (d < min && d > 0) {
          a.x = p.x + (dx / d) * min;
          a.y = p.y + (dy / d) * min;
        }
      }
      this.resolveCollision(a, ZOMBIE.radius);
    }
  }

  // ------------------------------------------------------ objetos y botín

  private damageObject(i: number, dmg: number): void {
    const o = this.objects.get(i);
    if (!o) return;
    const cx = i % this.width;
    const cy = (i - cx) / this.width;
    o.hp -= dmg;
    this.events.push({ type: 'objectHit', cx, cy, kind: o.kind });
    if (o.hp > 0) return;
    this.objects.delete(i);
    this.flowTimer = 0;
    this.events.push({ type: 'objectBroken', cx, cy, kind: o.kind });
    if (o.built) return;
    for (const drop of LOOT[o.kind as LootKind].drops) {
      if (this.rng.next() > drop.chance) continue;
      const n = this.rng.int(drop.min, drop.max);
      for (let k = 0; k < n; k++) {
        const amount = drop.kind === 'ammo' ? AMMO_PICKUP : 1;
        this.dropPickup(drop.kind, amount, cx + 0.5, cy + 0.5);
      }
    }
  }

  private dropPickup(kind: PickupKind, amount: number, x: number, y: number): void {
    const p = {
      id: this.nextId++,
      kind,
      amount,
      x: x + this.rng.range(-0.45, 0.45),
      y: y + this.rng.range(-0.45, 0.45),
    };
    // Que no quede dentro de un muro.
    this.resolveCollision(p, 0.15);
    this.pickups.push(p);
  }

  private updatePickups(dt: number): void {
    this.pickups = this.pickups.filter((k) => {
      const { p, d } = this.nearestPlayer(k.x, k.y);
      if (!p) return true;
      if (d < PLAYER.pickupRadius) {
        if (k.kind === 'ammo') p.ammo = Math.min(PLAYER.maxAmmo, p.ammo + k.amount);
        else p.inventory[k.kind] += k.amount;
        this.events.push({ type: 'pickup', playerId: p.id, kind: k.kind, amount: k.amount, x: k.x, y: k.y });
        return false;
      }
      if (d < PLAYER.magnetRadius) {
        const s = (7 * dt) / d;
        k.x += (p.x - k.x) * s;
        k.y += (p.y - k.y) * s;
      }
      return true;
    });
  }

  // ------------------------------------------------------------- utilidades

  idx(cx: number, cy: number): number {
    return cy * this.width + cx;
  }

  inBounds(cx: number, cy: number): boolean {
    return cx >= 0 && cy >= 0 && cx < this.width && cy < this.height;
  }

  tileAt(cx: number, cy: number): number {
    return this.tiles[this.idx(cx, cy)];
  }

  isSolid(cx: number, cy: number): boolean {
    if (!this.inBounds(cx, cy)) return true;
    const i = this.idx(cx, cy);
    return this.tiles[i] === Tile.Wall || this.objects.has(i);
  }

  /** Margen libre a cada lado de lo que ocupa la casilla (0 = casilla entera). */
  insetAt(cx: number, cy: number): number {
    const o = this.objects.get(this.idx(cx, cy));
    return o?.built ? BUILDABLES[o.kind as BuildKind].inset : 0;
  }

  private lineOfSight(x0: number, y0: number, x1: number, y1: number): boolean {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.ceil(d / 0.25);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (this.isSolid(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t))) return false;
    }
    return true;
  }

  /** Saca un círculo de las casillas sólidas y lo mantiene dentro del mapa. */
  private resolveCollision(e: Circle, r: number): void {
    for (let iter = 0; iter < 2; iter++) {
      const x0 = Math.floor(e.x - r);
      const x1 = Math.floor(e.x + r);
      const y0 = Math.floor(e.y - r);
      const y1 = Math.floor(e.y + r);
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (!this.isSolid(cx, cy)) continue;
          // Las defensas no llenan la casilla entera: son más estrechas.
          const ins = this.inBounds(cx, cy) ? this.insetAt(cx, cy) : 0;
          const bx0 = cx + ins;
          const bx1 = cx + 1 - ins;
          const by0 = cy + ins;
          const by1 = cy + 1 - ins;
          const px = Math.max(bx0, Math.min(e.x, bx1));
          const py = Math.max(by0, Math.min(e.y, by1));
          const dx = e.x - px;
          const dy = e.y - py;
          const d2 = dx * dx + dy * dy;
          if (d2 >= r * r) continue;
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            e.x += (dx / d) * (r - d);
            e.y += (dy / d) * (r - d);
          } else {
            // El centro está dentro del bloque: salir por el lado más cercano.
            const left = e.x - bx0;
            const right = bx1 - e.x;
            const top = e.y - by0;
            const bottom = by1 - e.y;
            const m = Math.min(left, right, top, bottom);
            if (m === left) e.x = bx0 - r;
            else if (m === right) e.x = bx1 + r;
            else if (m === top) e.y = by0 - r;
            else e.y = by1 + r;
          }
        }
      }
    }
    e.x = Math.max(r, Math.min(this.width - r, e.x));
    e.y = Math.max(r, Math.min(this.height - r, e.y));
  }
}
