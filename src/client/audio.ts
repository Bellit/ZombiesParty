/**
 * Sonido del juego, todo sintetizado al momento con Web Audio (sin ficheros):
 * efectos con posición (bajan con la distancia, suenan del lado donde pasan y,
 * si vienen de otra planta, apagados), avisos, ambiente y música chiptune.
 *
 * El navegador no deja sonar nada hasta que el jugador toca una tecla o hace clic:
 * el contexto se crea en ese primer gesto.
 */

export type Bus = 'sfx' | 'music' | 'ambient';
export type MusicMode = 'off' | 'menu' | 'calm' | 'tense' | 'boss';

export interface AudioSettings {
  sfx: number;
  music: number;
  ambient: number;
  muted: boolean;
}

export interface At {
  x: number;
  y: number;
  l: number;
}

type Out = AudioNode;
type Recipe = (a: AudioEngine, t: number, out: Out) => number;

const KEY = 'zombiesparty.audio.v1';
const DEFAULTS: AudioSettings = { sfx: 0.8, music: 0.5, ambient: 0.6, muted: false };
/** Casillas a partir de las que un sonido empieza a bajar, y hasta donde se oye. */
const NEAR = 3;
const FAR = 26;
const MAX_VOICES = 40;

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function loadSettings(): AudioSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<AudioSettings>) };
  } catch {
    /* sin almacenamiento: valores por defecto */
  }
  return { ...DEFAULTS };
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  readonly settings = loadSettings();
  private master!: GainNode;
  private buses = {} as Record<Bus, GainNode>;
  private noiseBuf!: AudioBuffer;
  private listener: At | null = null;
  private lastPlay = new Map<string, number>();
  private voices: number[] = [];
  private listeners = new Set<() => void>();

  // Música
  private mode: MusicMode = 'off';
  private nextMode: MusicMode = 'off';
  private step = 0;
  private nextStepTime = 0;
  private musicGain!: GainNode;

  // Ambiente
  private wind!: GainNode;
  private windFilter!: BiquadFilterNode;
  private drone!: GainNode;
  private groanIn = 2;
  private cricketIn = 1;
  private night = false;
  private ambientOn = false;

  // Motor del vehículo
  private engine: { osc: OscillatorNode; sub: OscillatorNode; gain: GainNode; filter: BiquadFilterNode } | null = null;

  // Latidos, rebuscar
  private beatIn = 0;
  private rustleIn = 0;

  constructor() {
    const start = () => {
      this.ensure();
      if (this.ctx?.state === 'suspended') void this.ctx.resume();
    };
    window.addEventListener('pointerdown', start, { capture: true });
    window.addEventListener('keydown', start, { capture: true });
  }

  /** Crea el contexto en el primer gesto del jugador. */
  private ensure(): void {
    if (this.ctx) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    this.master = ctx.createGain();
    this.master.connect(comp).connect(ctx.destination);
    for (const b of ['sfx', 'music', 'ambient'] as Bus[]) {
      const g = ctx.createGain();
      g.connect(this.master);
      this.buses[b] = g;
    }
    this.applyVolumes();

    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0;
    this.musicGain.connect(this.buses.music);
    this.buildAmbient();
    window.setInterval(() => this.schedule(), 25);
    if (this.nextMode !== 'off') this.setMusic(this.nextMode);
  }

  // ------------------------------------------------------------ volumen

  onChange(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setVolume(bus: Bus, v: number): void {
    this.settings[bus] = clamp(v, 0, 1);
    this.save();
  }

  toggleMute(): boolean {
    this.settings.muted = !this.settings.muted;
    this.save();
    return this.settings.muted;
  }

  private save(): void {
    this.applyVolumes();
    try {
      localStorage.setItem(KEY, JSON.stringify(this.settings));
    } catch {
      /* sin almacenamiento */
    }
    for (const fn of this.listeners) fn();
  }

  private applyVolumes(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : 0.9, t, 0.03);
    // Curva cuadrática: la barra a la mitad suena a la mitad para el oído.
    for (const b of ['sfx', 'music', 'ambient'] as Bus[]) this.buses[b].gain.setTargetAtTime(this.settings[b] ** 2, t, 0.03);
  }

  // ------------------------------------------------------------ piezas

  /** Oscilador con barrido de tono y envolvente. */
  tone(out: Out, type: OscillatorType, f0: number, f1: number, t: number, dur: number, gain: number, attack = 0.004): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 > 0 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  /** Ruido filtrado con barrido del filtro y envolvente. */
  noise(out: Out, t: number, dur: number, gain: number, type: BiquadFilterType, f0: number, f1 = f0, q = 1, attack = 0.003): void {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 1.5);
    s.stop(t + dur + 0.02);
  }

  /** Salida de un sonido: volumen por distancia, lado y filtro si es de otra planta. */
  private output(bus: Bus, at: At | undefined, vol: number): Out | null {
    const ctx = this.ctx!;
    let gain = vol;
    let pan = 0;
    let muffled = false;
    if (at && this.listener) {
      const dx = at.x - this.listener.x;
      const dy = at.y - this.listener.y;
      const d = Math.hypot(dx, dy);
      if (d > FAR) return null;
      const k = d <= NEAR ? 1 : 1 - (d - NEAR) / (FAR - NEAR);
      gain *= k * k;
      // En la vista isométrica, la x de la pantalla va con (x − y).
      pan = clamp((dx - dy) / 14, -0.85, 0.85);
      if (at.l !== this.listener.l) {
        muffled = true;
        gain *= 0.55;
      }
    }
    if (gain < 0.01) return null;
    const g = ctx.createGain();
    g.gain.value = gain;
    let node: AudioNode = g;
    if (pan !== 0) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node = node.connect(p);
    }
    if (muffled) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 650;
      node = node.connect(f);
    }
    node.connect(this.buses[bus]);
    return g;
  }

  // ------------------------------------------------------------ efectos

  setListener(at: At | null): void {
    this.listener = at;
  }

  /**
   * Suena un efecto. `at` en casillas del mundo (sin él, suena centrado, a todo volumen).
   * `gap` evita que el mismo efecto se amontone (segundos mínimos entre dos).
   */
  play(name: SfxName, at?: At, vol = 1, bus: Bus = 'sfx'): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.settings.muted) return;
    const now = ctx.currentTime;
    const gap = GAPS[name] ?? 0;
    if (gap > 0 && now - (this.lastPlay.get(name) ?? -9) < gap) return;
    this.voices = this.voices.filter((e) => e > now);
    if (this.voices.length >= MAX_VOICES) return;
    const out = this.output(bus, at, vol);
    if (!out) return;
    this.lastPlay.set(name, now);
    const dur = SFX[name](this, now + 0.005, out);
    this.voices.push(now + dur);
    // Se desconecta al acabar para que no se acumulen nodos.
    window.setTimeout(() => out.disconnect(), (dur + 0.3) * 1000);
  }

  // ------------------------------------------------------------ ambiente

  private buildAmbient(): void {
    const ctx = this.ctx!;
    // Viento: ruido en bucle con un filtro que se mueve despacio.
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 420;
    this.windFilter.Q.value = 0.7;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 220;
    lfo.connect(lfoGain).connect(this.windFilter.frequency);
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    src.connect(this.windFilter).connect(this.wind).connect(this.buses.ambient);
    src.start();
    lfo.start();
    // Zumbido grave de noche: dos senos casi iguales que laten.
    this.drone = ctx.createGain();
    this.drone.gain.value = 0;
    for (const f of [55, 55.6, 82.4]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(this.drone);
      o.start();
    }
    const trem = ctx.createOscillator();
    trem.frequency.value = 0.21;
    const tg = ctx.createGain();
    tg.gain.value = 0.025;
    trem.connect(tg).connect(this.drone.gain);
    trem.start();
    this.drone.connect(this.buses.ambient);
  }

  /** De día, viento; de noche, viento flojo, un zumbido grave y grillos. */
  setAmbient(active: boolean, night: boolean): void {
    this.ambientOn = active;
    this.night = night;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.wind.gain.setTargetAtTime(active ? (night ? 0.12 : 0.22) : 0.08, t, 1.2);
    this.drone.gain.setTargetAtTime(active && night ? 0.05 : 0, t, 1.5);
  }

  /**
   * Cada fotograma durante la partida: gemidos de los zombies cercanos, grillos,
   * latidos con poca vida y el ruido de rebuscar.
   */
  tick(
    dt: number,
    zombies: readonly { kind: string; x: number; y: number; level: number; hp: number }[],
    me: { hpFrac: number; alive: boolean; searching: boolean } | null,
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Gemidos: más seguidos cuantos más zombies hay cerca.
    this.groanIn -= dt;
    if (this.groanIn <= 0 && this.listener) {
      const near = zombies.filter(
        (z) => z.hp > 0 && Math.abs(z.x - this.listener!.x) < 18 && Math.abs(z.y - this.listener!.y) < 18,
      );
      if (near.length > 0) {
        const z = near[Math.floor(Math.random() * near.length)];
        const name: SfxName = z.kind === 'brute' || z.kind === 'boss' ? 'groanBig' : z.kind === 'runner' ? 'groanFast' : 'groan';
        this.play(name, { x: z.x, y: z.y, l: z.level }, 0.8, 'ambient');
      }
      this.groanIn = near.length === 0 ? 1.5 : 0.35 + (2.6 / Math.sqrt(near.length)) * (0.6 + Math.random() * 0.8);
    }
    if (this.ambientOn && this.night) {
      this.cricketIn -= dt;
      if (this.cricketIn <= 0) {
        this.cricketIn = 0.4 + Math.random() * 1.6;
        if (zombies.length < 6) this.play('cricket', undefined, 0.5, 'ambient');
      }
    }
    if (me?.alive && me.hpFrac < 0.3) {
      this.beatIn -= dt;
      if (this.beatIn <= 0) {
        this.beatIn = 0.55 + me.hpFrac * 1.5;
        this.play('heartbeat');
      }
    } else this.beatIn = 0;
    if (me?.searching) {
      this.rustleIn -= dt;
      if (this.rustleIn <= 0) {
        this.rustleIn = 0.16 + Math.random() * 0.12;
        this.play('rustle', undefined, 0.7);
      }
    }
  }

  /** Motor del vehículo propio: el tono sube con la velocidad. `kind` null lo apaga. */
  setEngine(kind: 'car' | 'moto' | null, speed: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    if (!kind) {
      if (this.engine) {
        const e = this.engine;
        e.gain.gain.setTargetAtTime(0, t, 0.08);
        e.osc.stop(t + 0.5);
        e.sub.stop(t + 0.5);
        this.engine = null;
      }
      return;
    }
    if (!this.engine) {
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      sub.type = 'square';
      filter.type = 'lowpass';
      filter.Q.value = 3;
      gain.gain.value = 0;
      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain).connect(this.buses.sfx);
      osc.start();
      sub.start();
      this.engine = { osc, sub, gain, filter };
    }
    const s = Math.abs(speed);
    const base = kind === 'moto' ? 62 : 38;
    const f = base + s * (kind === 'moto' ? 11 : 7);
    this.engine.osc.frequency.setTargetAtTime(f, t, 0.08);
    this.engine.sub.frequency.setTargetAtTime(f / 2, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(300 + s * 90, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(this.settings.muted ? 0 : 0.11 + s * 0.012, t, 0.1);
  }

  // ------------------------------------------------------------ música

  /** Cambia el tema; el cambio entra al empezar el siguiente compás. */
  setMusic(mode: MusicMode): void {
    this.nextMode = mode;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (mode === 'off') {
      this.musicGain.gain.setTargetAtTime(0, t, 0.4);
      return;
    }
    if (this.mode === 'off') {
      this.mode = mode;
      this.step = 0;
      this.nextStepTime = t + 0.1;
    }
    this.musicGain.gain.setTargetAtTime(1.8, t, 0.5);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.mode === 'off') {
      if (this.nextMode !== 'off') this.setMusic(this.nextMode);
      return;
    }
    // Si se ha quedado atrás (pestaña oculta), vuelve a empezar desde ahora.
    if (this.nextStepTime < ctx.currentTime - 0.2) this.nextStepTime = ctx.currentTime + 0.05;
    while (this.nextStepTime < ctx.currentTime + 0.15) {
      if (this.step % 16 === 0 && this.nextMode !== this.mode) {
        if (this.nextMode === 'off') {
          this.mode = 'off';
          return;
        }
        this.mode = this.nextMode;
      }
      const song = SONGS[this.mode as Exclude<MusicMode, 'off'>];
      const stepDur = 60 / song.bpm / 4;
      song.play(this, this.nextStepTime, this.step, stepDur, this.musicGain);
      this.step = (this.step + 1) % (16 * 8);
      this.nextStepTime += stepDur;
    }
  }
}

// ------------------------------------------------------------------ efectos

const KNOCK = (a: AudioEngine, t: number, out: Out, f: number, g = 0.5) => {
  a.tone(out, 'triangle', f, f * 0.6, t, 0.09, g);
  a.noise(out, t, 0.05, g * 0.6, 'bandpass', f * 4, f * 3, 2);
};
const CLANG = (a: AudioEngine, t: number, out: Out, f: number, g = 0.25) => {
  a.tone(out, 'square', f, f * 0.98, t, 0.22, g * 0.5);
  a.tone(out, 'triangle', f * 1.47, f * 1.45, t, 0.3, g * 0.6);
  a.noise(out, t, 0.04, g, 'highpass', 3000);
};
const GROAN = (a: AudioEngine, t: number, out: Out, f: number, dur: number, g: number) => {
  const ctx = a.ctx!;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  const vib = ctx.createOscillator();
  vib.frequency.value = 5 + Math.random() * 4;
  const vg = ctx.createGain();
  vg.gain.value = f * 0.06;
  vib.connect(vg).connect(o.frequency);
  o.frequency.setValueAtTime(f, t);
  o.frequency.linearRampToValueAtTime(f * (0.7 + Math.random() * 0.2), t + dur);
  const flt = ctx.createBiquadFilter();
  flt.type = 'bandpass';
  flt.frequency.setValueAtTime(f * 4, t);
  flt.frequency.linearRampToValueAtTime(f * 2.4, t + dur);
  flt.Q.value = 3;
  const gg = ctx.createGain();
  gg.gain.setValueAtTime(0.0001, t);
  gg.gain.exponentialRampToValueAtTime(g, t + dur * 0.25);
  gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(flt).connect(gg).connect(out);
  o.start(t);
  vib.start(t);
  o.stop(t + dur + 0.05);
  vib.stop(t + dur + 0.05);
};
const ARP = (a: AudioEngine, t: number, out: Out, notes: number[], step: number, type: OscillatorType, g: number) => {
  notes.forEach((n, i) => a.tone(out, type, midi(n), midi(n), t + i * step, step * 1.8, g));
  return notes.length * step + step * 2;
};
const r = (a: number, b: number) => a + Math.random() * (b - a);

const SFX = {
  pistol: (a, t, o) => {
    a.noise(o, t, 0.09, 0.55, 'bandpass', 2400, 900, 0.8);
    a.tone(o, 'square', 220, 60, t, 0.07, 0.25);
    return 0.1;
  },
  shotgun: (a, t, o) => {
    a.noise(o, t, 0.32, 0.9, 'lowpass', 4000, 300, 0.7);
    a.tone(o, 'sine', 120, 40, t, 0.2, 0.6);
    a.noise(o, t + 0.24, 0.06, 0.15, 'bandpass', 1500, 1500, 3); // recarga
    a.noise(o, t + 0.31, 0.05, 0.15, 'bandpass', 1100, 1100, 3);
    return 0.38;
  },
  rifle: (a, t, o) => {
    a.noise(o, t, 0.05, 0.8, 'highpass', 2500, 1200, 0.7);
    a.noise(o, t, 0.4, 0.3, 'lowpass', 1400, 200, 0.7);
    a.tone(o, 'sine', 160, 45, t, 0.16, 0.55);
    return 0.42;
  },
  turret: (a, t, o) => {
    a.noise(o, t, 0.06, 0.4, 'bandpass', 3200, 1500, 1);
    a.tone(o, 'square', 420, 120, t, 0.05, 0.14);
    return 0.07;
  },
  swing: (a, t, o) => {
    a.noise(o, t, 0.14, 0.3, 'bandpass', r(500, 700), r(1800, 2400), 1.5, 0.04);
    a.noise(o, t, 0.1, 0.25, 'lowpass', 900, 400, 1, 0.03);
    return 0.15;
  },
  zombieHit: (a, t, o) => {
    a.noise(o, t, 0.1, 0.45, 'lowpass', 900, 250, 1);
    a.tone(o, 'sine', r(130, 160), 60, t, 0.09, 0.35);
    return 0.11;
  },
  zombieDie: (a, t, o) => {
    GROAN(a, t, o, r(95, 125), 0.5, 0.7);
    a.noise(o, t + 0.05, 0.25, 0.3, 'lowpass', 600, 120, 1);
    return 0.55;
  },
  zombieDieBig: (a, t, o) => {
    GROAN(a, t, o, r(52, 62), 1.1, 1);
    a.tone(o, 'sine', 70, 30, t + 0.3, 0.5, 0.7);
    a.noise(o, t + 0.3, 0.45, 0.5, 'lowpass', 500, 80, 0.8);
    return 1.15;
  },
  groan: (a, t, o) => {
    GROAN(a, t, o, r(85, 120), r(0.6, 1.1), 0.45);
    return 1.1;
  },
  groanFast: (a, t, o) => {
    GROAN(a, t, o, r(140, 190), r(0.25, 0.45), 0.4);
    return 0.45;
  },
  groanBig: (a, t, o) => {
    GROAN(a, t, o, r(48, 60), r(1.1, 1.6), 1);
    return 1.6;
  },
  explosion: (a, t, o) => {
    a.noise(o, t, 1.1, 1, 'lowpass', 3000, 60, 0.6, 0.005);
    a.tone(o, 'sine', 90, 28, t, 0.8, 0.9);
    a.noise(o, t + 0.05, 0.5, 0.25, 'bandpass', 1200, 300, 1);
    return 1.15;
  },
  acid: (a, t, o) => {
    for (let i = 0; i < 5; i++) a.tone(o, 'sine', r(300, 700), r(800, 1200), t + i * 0.05, 0.06, 0.12);
    a.noise(o, t, 0.25, 0.25, 'lowpass', 1600, 400, 2);
    return 0.35;
  },
  spit: (a, t, o) => {
    a.noise(o, t, 0.12, 0.3, 'bandpass', 600, 2200, 3);
    return 0.13;
  },
  stomp: (a, t, o) => {
    a.tone(o, 'sine', 70, 25, t, 0.7, 1);
    a.noise(o, t, 0.6, 0.7, 'lowpass', 400, 60, 0.8);
    return 0.75;
  },
  wood: (a, t, o) => {
    KNOCK(a, t, o, r(180, 240), 0.45);
    return 0.12;
  },
  metal: (a, t, o) => {
    CLANG(a, t, o, r(420, 560));
    return 0.3;
  },
  woodBreak: (a, t, o) => {
    a.noise(o, t, 0.35, 0.6, 'bandpass', 900, 300, 0.8);
    for (let i = 0; i < 3; i++) KNOCK(a, t + i * 0.06 + r(0, 0.03), o, r(150, 260), 0.35);
    return 0.4;
  },
  metalBreak: (a, t, o) => {
    a.noise(o, t, 0.4, 0.5, 'highpass', 2500, 800, 0.8);
    for (let i = 0; i < 3; i++) CLANG(a, t + i * 0.07, o, r(300, 700), 0.2);
    return 0.5;
  },
  pickup: (a, t, o) => ARP(a, t, o, [84, 91], 0.045, 'square', 0.09),
  pickupAmmo: (a, t, o) => {
    a.noise(o, t, 0.04, 0.25, 'bandpass', 3500, 3500, 4);
    a.noise(o, t + 0.06, 0.04, 0.25, 'bandpass', 3000, 3000, 4);
    return 0.12;
  },
  searched: (a, t, o) => ARP(a, t, o, [72, 76, 79], 0.05, 'square', 0.08),
  rustle: (a, t, o) => {
    a.noise(o, t, r(0.06, 0.1), 0.18, 'bandpass', r(1400, 3200), r(900, 2000), 1.5);
    return 0.1;
  },
  found: (a, t, o) => ARP(a, t, o, [72, 76, 79, 84, 88], 0.07, 'square', 0.18),
  weaponBroken: (a, t, o) => {
    a.noise(o, t, 0.18, 0.5, 'bandpass', 2000, 500, 1);
    a.tone(o, 'square', 400, 90, t, 0.3, 0.12);
    return 0.32;
  },
  hurt: (a, t, o) => {
    a.tone(o, 'sine', 110, 50, t, 0.15, 0.6);
    a.tone(o, 'square', 240, 150, t, 0.12, 0.08);
    return 0.16;
  },
  heartbeat: (a, t, o) => {
    a.tone(o, 'sine', 62, 40, t, 0.12, 0.7);
    a.tone(o, 'sine', 55, 36, t + 0.18, 0.14, 0.5);
    return 0.35;
  },
  build: (a, t, o) => {
    for (let i = 0; i < 3; i++) KNOCK(a, t + i * 0.11, o, 260 + i * 15, 0.4);
    return 0.4;
  },
  repair: (a, t, o) => {
    KNOCK(a, t, o, 300, 0.35);
    KNOCK(a, t + 0.1, o, 330, 0.35);
    return 0.25;
  },
  demolish: (a, t, o) => {
    a.noise(o, t, 0.4, 0.5, 'lowpass', 1500, 200, 0.8);
    KNOCK(a, t, o, 150, 0.4);
    return 0.42;
  },
  fail: (a, t, o) => {
    a.tone(o, 'square', 150, 140, t, 0.08, 0.08);
    a.tone(o, 'square', 120, 110, t + 0.1, 0.1, 0.08);
    return 0.22;
  },
  carStart: (a, t, o) => {
    a.tone(o, 'sawtooth', 30, 90, t, 0.45, 0.2, 0.05);
    a.noise(o, t, 0.4, 0.2, 'lowpass', 300, 900, 1);
    return 0.5;
  },
  carDoor: (a, t, o) => {
    a.tone(o, 'square', 140, 90, t, 0.06, 0.15);
    a.noise(o, t, 0.06, 0.3, 'lowpass', 1200, 400, 1);
    return 0.08;
  },
  carHit: (a, t, o) => {
    CLANG(a, t, o, r(200, 300), 0.3);
    a.noise(o, t, 0.15, 0.45, 'lowpass', 1200, 300, 1);
    return 0.3;
  },
  waveStart: (a, t, o) => {
    // Sirena de dos tonos, tres veces, con un golpe de tambor.
    for (let i = 0; i < 3; i++) {
      a.tone(o, 'square', midi(76), midi(76), t + i * 0.4, 0.19, 0.12, 0.01);
      a.tone(o, 'square', midi(72), midi(72), t + i * 0.4 + 0.2, 0.19, 0.12, 0.01);
    }
    a.tone(o, 'sine', 120, 40, t, 0.4, 0.8);
    a.noise(o, t, 0.3, 0.4, 'lowpass', 2000, 200, 0.8);
    return 1.25;
  },
  waveClear: (a, t, o) => ARP(a, t, o, [69, 72, 76, 81], 0.09, 'triangle', 0.25),
  tick: (a, t, o) => {
    a.tone(o, 'square', 880, 880, t, 0.06, 0.08);
    return 0.08;
  },
  tickLast: (a, t, o) => {
    a.tone(o, 'square', 1320, 1320, t, 0.2, 0.1);
    return 0.22;
  },
  boss: (a, t, o) => {
    a.tone(o, 'sawtooth', 55, 52, t, 1.6, 0.25, 0.3);
    a.tone(o, 'sawtooth', 82.4, 78, t, 1.6, 0.18, 0.3);
    a.tone(o, 'sine', 45, 30, t + 0.2, 1.2, 0.7);
    a.noise(o, t, 1.4, 0.2, 'lowpass', 300, 80, 1, 0.3);
    return 1.7;
  },
  win: (a, t, o) => {
    ARP(a, t, o, [72, 76, 79, 84], 0.12, 'square', 0.12);
    ARP(a, t + 0.5, o, [77, 81, 84, 89], 0.12, 'square', 0.12);
    a.tone(o, 'triangle', midi(60), midi(60), t + 1, 1, 0.3);
    a.tone(o, 'square', midi(84), midi(84), t + 1, 1, 0.08);
    return 2.1;
  },
  lose: (a, t, o) => {
    ARP(a, t, o, [69, 68, 67, 66], 0.22, 'triangle', 0.25);
    a.tone(o, 'sawtooth', midi(45), midi(33), t + 0.9, 1.4, 0.15, 0.05);
    return 2.4;
  },
  unlock: (a, t, o) => ARP(a, t, o, [79, 83, 86, 91, 95], 0.06, 'square', 0.1),
  cricket: (a, t, o) => {
    const f = r(4200, 4800);
    for (let i = 0; i < 3; i++) a.tone(o, 'sine', f, f, t + i * 0.045, 0.025, 0.02);
    return 0.15;
  },
} satisfies Record<string, Recipe>;

export type SfxName = keyof typeof SFX;

/** Separación mínima (s) entre dos sonidos iguales, para que no se amontonen. */
const GAPS: Partial<Record<SfxName, number>> = {
  zombieHit: 0.045,
  turret: 0.06,
  wood: 0.05,
  metal: 0.06,
  woodBreak: 0.05,
  metalBreak: 0.06,
  zombieDie: 0.06,
  pickup: 0.05,
  pickupAmmo: 0.05,
  fail: 0.3,
  carHit: 0.12,
  acid: 0.1,
  spit: 0.1,
  hurt: 0.12,
  explosion: 0.05,
};

// ------------------------------------------------------------------ música

interface Song {
  bpm: number;
  play: (a: AudioEngine, t: number, step: number, dur: number, out: Out) => void;
}

/** Acordes de cada compás: nota raíz (MIDI) e intervalos. */
const CALM_CHORDS: [number, number[]][] = [
  [45, [0, 3, 7]], // la menor
  [41, [0, 4, 7]], // fa
  [48, [0, 4, 7]], // do
  [43, [0, 4, 7]], // sol
  [45, [0, 3, 7]],
  [41, [0, 4, 7]],
  [38, [0, 3, 7]], // re menor
  [40, [0, 4, 7]], // mi
];
const TENSE_CHORDS: [number, number[]][] = [
  [45, [0, 3, 7]],
  [45, [0, 3, 7]],
  [41, [0, 4, 7]],
  [40, [0, 4, 7]],
  [45, [0, 3, 7]],
  [48, [0, 4, 7]],
  [46, [0, 4, 7]], // si bemol
  [40, [0, 4, 7]],
];
const CALM_ARP = [0, 1, 2, 3, 2, 1, 2, 0];
const LEAD = [0, -1, 2, 1, -1, 3, 2, -1, 0, -1, 1, 2, -1, 1, 0, -1];

const kick = (a: AudioEngine, t: number, o: Out, g = 0.6) => a.tone(o, 'sine', 150, 40, t, 0.16, g);
const snare = (a: AudioEngine, t: number, o: Out, g = 0.25) => {
  a.noise(o, t, 0.12, g, 'bandpass', 2200, 1400, 0.8);
  a.tone(o, 'triangle', 220, 160, t, 0.07, g * 0.6);
};
const hat = (a: AudioEngine, t: number, o: Out, g = 0.06) => a.noise(o, t, 0.03, g, 'highpass', 7000);

function chordNote(c: [number, number[]], i: number, octave: number): number {
  const n = c[1].length;
  return c[0] + octave * 12 + c[1][((i % n) + n) % n] + Math.floor(i / n) * 12;
}

const SONGS: Record<Exclude<MusicMode, 'off'>, Song> = {
  menu: {
    bpm: 72,
    play(a, t, step, dur, o) {
      const bar = Math.floor(step / 16) % 8;
      const s = step % 16;
      const c = CALM_CHORDS[bar];
      if (s === 0) a.tone(o, 'triangle', midi(c[0]), midi(c[0]), t, dur * 15, 0.22, 0.05);
      if (s % 4 === 0) a.tone(o, 'square', midi(chordNote(c, CALM_ARP[(s / 4 + bar) % 8], 2)), 0, t, dur * 3.5, 0.035, 0.02);
    },
  },
  calm: {
    bpm: 84,
    play(a, t, step, dur, o) {
      const bar = Math.floor(step / 16) % 8;
      const s = step % 16;
      const c = CALM_CHORDS[bar];
      if (s === 0 || s === 8) a.tone(o, 'triangle', midi(c[0]), midi(c[0]), t, dur * 7, 0.25, 0.02);
      if (s % 2 === 0) a.tone(o, 'square', midi(chordNote(c, CALM_ARP[(s / 2) % 8], 2)), 0, t, dur * 1.6, 0.04);
      if (s === 4 || s === 12) hat(a, t, o, 0.03);
      // Una melodía suave cada dos compases.
      if (bar % 2 === 1 && s % 4 === 0) {
        const d = LEAD[(s / 4 + bar * 3) % 16];
        if (d >= 0) a.tone(o, 'triangle', midi(chordNote(c, d, 3)), 0, t, dur * 3.5, 0.06, 0.02);
      }
    },
  },
  tense: {
    bpm: 138,
    play(a, t, step, dur, o) {
      const bar = Math.floor(step / 16) % 8;
      const s = step % 16;
      const c = TENSE_CHORDS[bar];
      if (s % 2 === 0) {
        const n = c[0] + (s % 4 === 2 ? 12 : 0);
        a.tone(o, 'sawtooth', midi(n), midi(n), t, dur * 1.7, 0.11);
      }
      if (s % 4 === 0) kick(a, t, o, 0.55);
      if (s === 4 || s === 12) snare(a, t, o);
      if (s % 2 === 1) hat(a, t, o);
      a.tone(o, 'square', midi(chordNote(c, [0, 1, 2, 1][s % 4] + (s >= 8 ? 1 : 0), 2)), 0, t, dur * 0.9, 0.028);
      if (bar >= 4 && s % 4 === 0) {
        const d = LEAD[(s / 4 + bar * 5) % 16];
        if (d >= 0) a.tone(o, 'square', midi(chordNote(c, d, 3)), 0, t, dur * 3.6, 0.045, 0.01);
      }
    },
  },
  boss: {
    bpm: 150,
    play(a, t, step, dur, o) {
      const bar = Math.floor(step / 16) % 8;
      const s = step % 16;
      const c = TENSE_CHORDS[bar % 2 === 0 ? 0 : 7];
      const n = c[0] - 12 + (s % 8 === 6 ? 1 : 0);
      if (s % 2 === 0) a.tone(o, 'sawtooth', midi(n), midi(n), t, dur * 1.8, 0.14);
      if (s % 4 === 0 || s === 14) kick(a, t, o, 0.65);
      if (s === 4 || s === 12) snare(a, t, o, 0.3);
      hat(a, t, o, s % 2 ? 0.05 : 0.03);
      if (s === 0) a.tone(o, 'sawtooth', midi(c[0] + 12), midi(c[0] + 12), t, dur * 14, 0.05, 0.1);
      if (s % 2 === 0) a.tone(o, 'square', midi(chordNote(c, [0, 2, 1, 3, 2, 1, 0, 2][s / 2], 2)), 0, t, dur * 0.9, 0.03);
    },
  },
};

export const sound = new AudioEngine();
// Para depurar el sonido desde la consola en desarrollo.
if (import.meta.env.DEV) (window as unknown as { __sound: AudioEngine }).__sound = sound;
