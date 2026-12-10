/**
 * Sonido del juego, todo sintetizado al momento con Web Audio (sin ficheros):
 * efectos con posición (bajan con la distancia, suenan del lado donde pasan y,
 * si vienen de otra planta, apagados), avisos, ambiente y música chiptune.
 *
 * El navegador no deja sonar nada hasta que el jugador toca una tecla o hace clic:
 * el contexto se crea en ese primer gesto.
 */

export type Bus = 'sfx' | 'music' | 'ambient';
export type MusicMode = 'off' | 'menu' | 'calm' | 'tense' | 'action' | 'boss';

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
  /** Salida del tema que suena; al cambiar de tema, la vieja se apaga poco a poco. */
  private songOut: GainNode | null = null;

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
    // Eco suave para la música: le da aire a la melodía y profundidad a la noche.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.36;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2200;
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    this.musicGain.connect(delay);
    delay.connect(damp).connect(fb).connect(delay);
    damp.connect(wet).connect(this.buses.music);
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
    // Viento: ruido marrón (solo graves, sin siseo) con rachas que suben y bajan despacio.
    const len = ctx.sampleRate * 4;
    const brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    // Que el bucle empalme sin chasquido.
    for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000;
    const src = ctx.createBufferSource();
    src.buffer = brown;
    src.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 320;
    this.windFilter.Q.value = 0.5;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain).connect(this.windFilter.frequency);
    const gust = ctx.createGain();
    gust.gain.value = 0.7;
    const gustLfo = ctx.createOscillator();
    gustLfo.frequency.value = 0.045;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = 0.3;
    gustLfo.connect(gustDepth).connect(gust.gain);
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    src.connect(this.windFilter).connect(gust).connect(this.wind).connect(this.buses.ambient);
    src.start();
    lfo.start();
    gustLfo.start();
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
    this.wind.gain.setTargetAtTime(active ? (night ? 0.18 : 0.3) : 0, t, 1.2);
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
      if ((this.step % 16 === 0 && this.nextMode !== this.mode) || !this.songOut) {
        if (this.nextMode === 'off') {
          this.mode = 'off';
          return;
        }
        this.mode = this.nextMode;
        this.step = 0;
        // Fundido: el tema viejo se apaga mientras entra el nuevo.
        const old = this.songOut;
        if (old) {
          old.gain.setTargetAtTime(0, this.nextStepTime, 0.8);
          window.setTimeout(() => old.disconnect(), 20000);
        }
        this.songOut = ctx.createGain();
        this.songOut.connect(this.musicGain);
      }
      const song = SONGS[this.mode as Exclude<MusicMode, 'off'>];
      const stepDur = 60 / song.bpm / 4;
      song.play(this, this.nextStepTime, this.step, stepDur, this.songOut);
      this.step = (this.step + 1) % (16 * song.bars);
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
  revolver: (a, t, o) => {
    a.noise(o, t, 0.16, 0.85, 'bandpass', 1800, 500, 0.7);
    a.tone(o, 'sine', 140, 45, t, 0.14, 0.5);
    a.noise(o, t + 0.2, 0.03, 0.12, 'bandpass', 2600, 2600, 4); // tambor
    return 0.25;
  },
  smg: (a, t, o) => {
    a.noise(o, t, 0.05, 0.4, 'bandpass', 2800, 1400, 0.9);
    a.tone(o, 'square', 260, 90, t, 0.04, 0.16);
    return 0.06;
  },
  crossbow: (a, t, o) => {
    a.tone(o, 'triangle', 180, 90, t, 0.08, 0.25);
    a.noise(o, t, 0.12, 0.18, 'highpass', 3000, 5000, 1);
    return 0.15;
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
  screamIn: (a, t, o) => {
    a.noise(o, t, 1.2, 0.35, 'bandpass', 400, 1400, 2);
    a.tone(o, 'sine', 90, 140, t, 1.2, 0.25);
    return 1.25;
  },
  scream: (a, t, o) => {
    a.tone(o, 'sawtooth', 520, 1100, t, 0.35, 0.5);
    a.tone(o, 'sawtooth', 1100, 700, t + 0.35, 1.1, 0.45);
    a.tone(o, 'square', 780, 1500, t, 0.6, 0.2);
    a.noise(o, t, 1.5, 0.5, 'bandpass', 2600, 1500, 1.2);
    return 1.5;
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
  /** Cristal reventado: un estallido brillante y trozos que tintinean al caer. */
  glassBreak: (a, t, o) => {
    a.noise(o, t, 0.5, 0.75, 'highpass', 5200, 1800, 0.7);
    a.noise(o, t, 0.12, 0.5, 'bandpass', 1400, 600, 0.9);
    for (let i = 0; i < 9; i++) a.tone(o, 'sine', r(2600, 5200), r(2400, 4800), t + 0.05 + i * r(0.03, 0.07), 0.06, 0.08);
    return 0.8;
  },
  /** Puerta que se abre: un chirrido corto. */
  doorOpen: (a, t, o) => {
    a.tone(o, 'sawtooth', r(380, 460), r(600, 720), t, 0.22, 0.05, 0.03);
    KNOCK(a, t + 0.2, o, r(160, 200), 0.15);
    return 0.3;
  },
  /** Puerta que se cierra: golpe sordo. */
  doorClose: (a, t, o) => {
    KNOCK(a, t, o, r(110, 150), 0.4);
    a.noise(o, t, 0.08, 0.25, 'lowpass', 500, 200, 0.8);
    return 0.2;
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
  /** Sacar el cargador (clic metálico seco). */
  reload: (a, t, o) => {
    a.noise(o, t, 0.04, 0.4, 'bandpass', 2600, 1800, 3);
    a.tone(o, 'square', 900, 500, t, 0.03, 0.12);
    return 0.06;
  },
  /** Meter el cargador y montar el arma. */
  reloadDone: (a, t, o) => {
    a.noise(o, t, 0.05, 0.45, 'bandpass', 1800, 1200, 3);
    a.tone(o, 'square', 600, 300, t, 0.04, 0.15);
    a.noise(o, t + 0.09, 0.05, 0.5, 'bandpass', 3200, 2400, 3);
    return 0.16;
  },
  /** Chincheta clavándose en el corcho. */
  pin: (a, t, o) => {
    a.noise(o, t, 0.05, 0.5, 'bandpass', 1400, 900, 2);
    a.tone(o, 'sine', 420, 180, t, 0.06, 0.3);
    return 0.08;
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
  /** Compases que dura el tema antes de repetirse. */
  bars: number;
  play: (a: AudioEngine, t: number, step: number, dur: number, out: Out) => void;
}

/** Nota con envolvente suave (ataque y caída), filtro opcional y deslizamiento de tono. */
function voice(
  a: AudioEngine,
  out: Out,
  type: OscillatorType,
  f: number,
  t: number,
  dur: number,
  gain: number,
  attack = 0.01,
  filter = 0,
  bendTo = 0,
): void {
  const ctx = a.ctx!;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (bendTo > 0) o.frequency.linearRampToValueAtTime(bendTo, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.setTargetAtTime(0, t + attack, Math.max(0.02, (dur - attack) / 4));
  let n: AudioNode = o;
  if (filter > 0) {
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = filter;
    o.connect(fl);
    n = fl;
  }
  n.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** Campana: un seno con un parcial inarmónico que se apaga antes. */
function bell(a: AudioEngine, out: Out, n: number, t: number, dur: number, gain: number): void {
  voice(a, out, 'sine', midi(n), t, dur, gain, 0.004);
  voice(a, out, 'sine', midi(n) * 2.76, t, dur * 0.4, gain * 0.35, 0.004);
}

// ---- De día: tranquilo y con melodía (do mayor).

/** Acordes: raíz (MIDI) e intervalos. */
const DAY_CHORDS: [number, number[]][] = [
  [48, [0, 4, 7]], // do
  [45, [0, 3, 7]], // la menor
  [41, [0, 4, 7]], // fa
  [43, [0, 4, 7]], // sol
  [48, [0, 4, 7]], // do
  [40, [0, 3, 7]], // mi menor
  [41, [0, 4, 7]], // fa
  [43, [0, 4, 7]], // sol
];
/** Melodía: por compás, [paso, nota, duración en semicorcheas]. */
const DAY_MELODY: [number, number, number][][] = [
  [[0, 76, 4], [4, 74, 2], [6, 72, 2], [8, 74, 4], [12, 76, 4]],
  [[0, 76, 2], [2, 79, 2], [4, 81, 4], [8, 79, 4], [12, 76, 4]],
  [[0, 77, 4], [4, 76, 2], [6, 74, 2], [8, 72, 4], [12, 69, 4]],
  [[0, 71, 4], [4, 72, 2], [6, 74, 2], [8, 67, 8]],
  [[0, 76, 4], [4, 79, 2], [6, 84, 2], [8, 83, 4], [12, 79, 4]],
  [[0, 79, 4], [4, 76, 2], [6, 79, 2], [8, 83, 4], [12, 81, 4]],
  [[0, 81, 4], [4, 79, 2], [6, 77, 2], [8, 76, 4], [12, 74, 4]],
  [[0, 74, 4], [4, 76, 2], [6, 74, 2], [8, 72, 8]],
];

function playDay(a: AudioEngine, t: number, step: number, dur: number, out: Out, menu: boolean): void {
  const bar = Math.floor(step / 16) % 16;
  const s = step % 16;
  const c = DAY_CHORDS[bar % 8];
  const barLen = dur * 16;
  // Colchón: el acorde sostenido con dos senos un poco desafinados.
  if (s === 0) {
    for (const iv of c[1]) {
      const f = midi(c[0] + 12 + iv);
      voice(a, out, 'sine', f, t, barLen * 1.1, 0.03, barLen * 0.3);
      voice(a, out, 'sine', f * 1.004, t, barLen * 1.1, 0.025, barLen * 0.3);
    }
  }
  // Bajo: raíz y quinta.
  if (s === 0) voice(a, out, 'triangle', midi(c[0] - 12), t, dur * 8, 0.16, 0.02);
  if (s === 8) voice(a, out, 'triangle', midi(c[0] - 5), t, dur * 7, 0.12, 0.02);
  // Arpegio de caja de música, suave.
  if (s % 2 === 0 && !(menu && s % 4 !== 0)) {
    const order = [0, 1, 2, 1, 0, 2, 1, 2];
    const iv = c[1][order[s / 2]];
    bell(a, out, c[0] + 24 + iv, t, dur * 6, 0.018);
  }
  // Melodía: la primera vuelta, con una flauta; la segunda, una octava abajo y más suave.
  const second = bar >= 8;
  for (const [st, n, len] of DAY_MELODY[bar % 8]) {
    if (st !== s) continue;
    const note = second ? n - 12 : n;
    const g = menu ? 0.045 : second ? 0.05 : 0.07;
    voice(a, out, 'triangle', midi(note), t, dur * len * 1.1, g, 0.04);
    voice(a, out, 'sine', midi(note + 12), t, dur * len * 0.9, g * 0.25, 0.06);
  }
}

// ---- De noche: miedo y tensión (la, con la cuarta aumentada y la segunda menor).

/** Notas altas y raras para las campanas sueltas. */
const EERIE = [81, 82, 87, 88, 84, 93, 94];

function playNight(a: AudioEngine, t: number, step: number, dur: number, out: Out, boss: boolean): void {
  const bar = Math.floor(step / 16) % 8;
  const s = step % 16;
  const barLen = dur * 16;
  // Dron grave que pasa de la quinta (la–mi) al tritono (si bemol–mi): inquieta.
  if (s === 0 && bar % 4 === 0) {
    const root = bar < 4 ? 33 : 34;
    voice(a, out, 'sawtooth', midi(root), t, barLen * 4.2, boss ? 0.09 : 0.07, barLen * 0.8, 260);
    voice(a, out, 'sawtooth', midi(root) * 1.006, t, barLen * 4.2, 0.05, barLen * 0.8, 200);
    voice(a, out, 'sine', midi(40), t, barLen * 4.2, 0.06, barLen);
  }
  // Latido: «pum-pum», dos por compás (cuatro con el jefe).
  if (s === 0 || s === 8 || (boss && (s === 4 || s === 12))) {
    voice(a, out, 'sine', 58, t, 0.22, boss ? 0.5 : 0.38, 0.005, 0, 34);
    voice(a, out, 'sine', 52, t + dur * 1.6, 0.2, boss ? 0.38 : 0.26, 0.005, 0, 32);
  }
  // Ostinato de dos notas pegadas (la–si bemol) que acecha; con el jefe, más seguido.
  const every = boss ? 2 : 4;
  if (s % every === 2 % every) {
    const n = (s / every) % 2 < 1 ? 45 : 46;
    voice(a, out, 'triangle', midi(n), t, dur * (boss ? 1.6 : 2.5), boss ? 0.14 : 0.1, 0.01, 700);
  }
  // Campanas sueltas, agudas y desafinadas, al azar.
  if (s % 4 === 0 && Math.random() < (boss ? 0.2 : 0.3)) {
    const n = EERIE[Math.floor(Math.random() * EERIE.length)];
    bell(a, out, n, t, 3.5, 0.03);
  }
  // Cuerdas que suben medio tono y se cortan: al final de cada media vuelta.
  if (s === 0 && (bar === 3 || bar === 7)) {
    voice(a, out, 'sawtooth', midi(69), t, barLen, 0.025, barLen * 0.85, 1800, midi(70));
    voice(a, out, 'sawtooth', midi(75), t, barLen, 0.018, barLen * 0.85, 1800, midi(76));
  }
  // Tic-tac muy bajo, como un reloj.
  if (s % 4 === 0) a.noise(out, t, 0.02, s % 8 === 0 ? 0.035 : 0.025, 'bandpass', s % 8 === 0 ? 3200 : 2600, s % 8 === 0 ? 3200 : 2600, 6);
  // Con el jefe, golpes de tambor grave en cada compás.
  if (boss && (s === 0 || s === 6 || s === 10)) {
    voice(a, out, 'sine', 90, t, 0.5, 0.6, 0.004, 0, 30);
    a.noise(out, t, 0.3, 0.25, 'lowpass', 600, 80, 0.8);
  }
}

// ---- Oleada: cañera pero de tensión (la menor frigio, 132 ppm).

const kick = (a: AudioEngine, t: number, o: Out, g: number) => voice(a, o, 'sine', 140, t, 0.2, g, 0.003, 0, 38);
const snare = (a: AudioEngine, t: number, o: Out, g: number) => {
  a.noise(o, t, 0.14, g, 'bandpass', 2400, 1300, 0.8);
  voice(a, o, 'triangle', 200, t, 0.08, g * 0.5, 0.002, 0, 150);
};
const hat = (a: AudioEngine, t: number, o: Out, g: number) => a.noise(o, t, 0.03, g, 'highpass', 7500);

/** Raíz del bajo en cada compás: la, la, si bemol, la, fa, sol, mi, mi. */
const ACTION_ROOTS = [33, 33, 34, 33, 29, 31, 28, 28];
/** Bajo galopante: qué semicorcheas suenan. */
const GALLOP = [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0];

function playAction(a: AudioEngine, t: number, step: number, dur: number, out: Out, boss: boolean): void {
  const bar = Math.floor(step / 16) % 8;
  const s = step % 16;
  const root = ACTION_ROOTS[bar];
  // Bajo que galopa, con la octava en los acentos.
  if (GALLOP[s]) {
    const n = root + 12 + (s % 4 === 0 ? 0 : s === 14 ? 1 : 0);
    voice(a, out, 'sawtooth', midi(n), t, dur * 0.9, 0.13, 0.004, 520);
    voice(a, out, 'square', midi(n - 12), t, dur * 0.9, 0.06, 0.004, 300);
  }
  // Batería: bombo sincopado, caja en el 2 y el 4, charles seguido.
  if (s === 0 || s === 8 || s === 10 || (boss && (s === 3 || s === 14))) kick(a, t, out, boss ? 0.75 : 0.62);
  if (s === 4 || s === 12) snare(a, t, out, 0.28);
  if (bar === 7 && s >= 12) snare(a, t, out, 0.14 + (s - 12) * 0.05); // redoble antes de repetir
  hat(a, t, out, s % 2 ? 0.04 : 0.025);
  // Cuerdas cortas a contratiempo: acorde menor con la segunda menor colgando.
  if (s % 4 === 2) {
    for (const iv of [12, 15, 19]) voice(a, out, 'sawtooth', midi(root + 24 + iv), t, dur * 0.8, 0.022, 0.004, 2400);
  }
  // Segunda mitad: trémolo agudo de medio tono (mi–fa) que no deja respirar.
  if (bar >= 4 && s % 2 === 0) {
    const n = s % 4 === 0 ? 76 : 77;
    voice(a, out, 'square', midi(n), t, dur * 1.2, 0.03, 0.004, 3000);
  }
  // Primera mitad: una llamada de metal grave cada dos compases.
  if (bar < 4 && bar % 2 === 0 && s === 0) {
    voice(a, out, 'sawtooth', midi(root + 24), t, dur * 6, 0.06, 0.02, 900, midi(root + 23));
    voice(a, out, 'sawtooth', midi(root + 31), t, dur * 6, 0.04, 0.02, 900, midi(root + 30));
  }
  // Subida de ruido al final de la vuelta.
  if (bar === 7 && s === 0) a.noise(out, t, dur * 16, 0.12, 'bandpass', 300, 5000, 2, dur * 15);
  // Con el jefe, tambores graves y un dron que no para.
  if (boss && (s === 0 || s === 6 || s === 12)) {
    voice(a, out, 'sine', 80, t, 0.6, 0.6, 0.004, 0, 28);
    a.noise(out, t, 0.35, 0.2, 'lowpass', 500, 80, 0.8);
  }
  if (boss && s === 0 && bar % 2 === 0) voice(a, out, 'sawtooth', midi(root), t, dur * 32, 0.06, 0.5, 200);
}

const SONGS: Record<Exclude<MusicMode, 'off'>, Song> = {
  menu: { bpm: 70, bars: 16, play: (a, t, s, d, o) => playDay(a, t, s, d, o, true) },
  calm: { bpm: 76, bars: 16, play: (a, t, s, d, o) => playDay(a, t, s, d, o, false) },
  tense: { bpm: 60, bars: 8, play: (a, t, s, d, o) => playNight(a, t, s, d, o, false) },
  action: { bpm: 132, bars: 8, play: (a, t, s, d, o) => playAction(a, t, s, d, o, false) },
  boss: { bpm: 140, bars: 8, play: (a, t, s, d, o) => playAction(a, t, s, d, o, true) },
};

export const sound = new AudioEngine();
// Para depurar el sonido desde la consola en desarrollo.
if (import.meta.env.DEV) (window as unknown as { __sound: AudioEngine }).__sound = sound;
