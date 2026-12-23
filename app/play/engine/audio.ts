// All sound in Lanternwick is synthesised with WebAudio, so there are no audio files to load.

export type Track = "night" | "cosy" | "wild" | "game" | "boss";
type Ambience = "water" | "rain" | "wind" | "fire" | null;

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "Bb4" -> frequency in Hz */
function hz(n: string) {
  const flat = n[1] === "b" ? -1 : n[1] === "#" ? 1 : 0;
  const octave = Number(n[n.length - 1]);
  return 440 * 2 ** ((NOTE[n[0]] + flat + (octave + 1) * 12 - 69) / 12);
}

// Each bar is six eighth-notes. "-" holds, "." rests.
const MELODY_A =
  "D5 - A4 F4 A4 D5 | E5 - C5 A4 - - | F5 - E5 D5 C5 A4 | Bb4 - - A4 - . | " +
  "G4 - Bb4 D5 - Bb4 | A4 - D5 F5 - D5 | E5 - F5 E5 D5 C#5 | D5 - - - . . | " +
  "A5 - F5 D5 F5 A5 | G5 - E5 C5 - - | F5 - D5 Bb4 D5 F5 | E5 - - C#5 - . | " +
  "D5 - F5 A5 - G5 | F5 - D5 Bb4 - G4 | A4 - E5 - C#5 - | D5 - - - - .";
const CHORDS =
  "D3 F3 A3|A2 C3 E3|F2 A2 C3|Bb2 D3 F3|G2 Bb2 D3|D3 F3 A3|A2 C#3 E3|D3 F3 A3|" +
  "D3 F3 A3|C3 E3 G3|Bb2 D3 F3|A2 C#3 E3|D3 F3 A3|Bb2 D3 G3|A2 C#3 E3|D3 F3 A3";
const MELODY_WILD =
  "D4 - . A4 - - | . . G4 F4 - - | C5 - - A4 - . | G4 - - - . . | " +
  "F4 - . Bb4 - - | . . A4 G4 - - | E4 - G4 A4 - - | D4 - - - . .";
const CHORDS_WILD = "D2 A2 F3|D2 A2 E3|F2 C3 A3|C2 G2 E3|Bb2 F3 D3|G2 D3 Bb3|A2 E3 C#4|D2 A2 D3";
const MELODY_GAME =
  "D5 . F5 . A5 . | G5 F5 E5 D5 . . | C5 . E5 . G5 . | F5 E5 D5 C5 . . | " +
  "Bb4 . D5 . F5 . | E5 D5 C5 Bb4 . . | A4 . C#5 . E5 . | D5 . A4 . D5 .";
const CHORDS_GAME = "D3 A3 F3|D3 A3 F3|C3 G3 E3|F2 C3 A3|Bb2 F3 D3|G2 D3 Bb3|A2 E3 C#3|D3 A3 F3";
const MELODY_BOSS =
  "D4 D5 C#5 D5 A4 F4 | D4 D5 C#5 D5 E5 F5 | Eb4 Eb5 D5 Eb5 Bb4 G4 | D4 C#5 E5 C#5 A4 - | " +
  "D5 F5 A5 F5 D5 A4 | Bb4 D5 F5 D5 Bb4 G4 | E4 G4 Bb4 C#5 E5 G5 | F5 E5 D5 C#5 D5 -";
const CHORDS_BOSS = "D2 A2 D3|D2 A2 F3|Eb2 Bb2 G3|A2 E3 C#3|D2 A2 F3|G2 D3 Bb3|E2 Bb2 G3|A2 E3 D3";

interface Song {
  step: number;
  melody: string[][];
  chords: string[][];
  lead: "bell" | "pluck" | "square";
  drums?: boolean;
  vol: number;
}

const song = (m: string, c: string, step: number, lead: Song["lead"], vol: number, drums = false): Song => ({
  step,
  lead,
  vol,
  drums,
  melody: m.split("|").map((b) => b.trim().split(/\s+/)),
  chords: c.split("|").map((b) => b.trim().split(/\s+/)),
});

const SONGS: Record<Track, Song> = {
  night: song(MELODY_A, CHORDS, 0.27, "bell", 0.5),
  cosy: song(MELODY_A, CHORDS, 0.23, "pluck", 0.45),
  wild: song(MELODY_WILD, CHORDS_WILD, 0.33, "bell", 0.5),
  game: song(MELODY_GAME, CHORDS_GAME, 0.155, "pluck", 0.42, true),
  boss: song(MELODY_BOSS, CHORDS_BOSS, 0.14, "square", 0.62, true),
};

export type Sfx =
  | "step" | "tap" | "open" | "close" | "blip" | "door" | "dust" | "ember" | "cast" | "hit"
  | "hurt" | "win" | "fail" | "hop" | "splash" | "meow" | "purr" | "roar" | "chomp" | "coin"
  | "clunk" | "wake" | "shuffle" | "page" | "owl" | "ghost" | "robot" | "goblin";

export class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private fx!: GainNode;
  private echo!: DelayNode;
  private noise!: AudioBuffer;
  private track: Track | null = null;
  private pos = 0;
  private next = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private amb: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private ambKind: Ambience = null;

  /** Must be called from a tap or key press: phones only allow audio after one. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state !== "running" && !document.hidden) void this.ctx.resume();
      return;
    }
    const Ctx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const c = new Ctx();
    this.ctx = c;
    this.master = c.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const squash = c.createDynamicsCompressor();
    this.master.connect(squash).connect(c.destination);
    this.music = c.createGain();
    this.music.gain.value = 1.05;
    this.fx = c.createGain();
    this.fx.gain.value = 1.7;
    this.echo = c.createDelay(1);
    this.echo.delayTime.value = 0.31;
    const feedback = c.createGain();
    feedback.gain.value = 0.34;
    const damp = c.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 2200;
    this.echo.connect(damp).connect(feedback).connect(this.echo);
    damp.connect(this.master);
    this.music.connect(this.master);
    this.music.connect(this.echo);
    this.fx.connect(this.master);

    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    void c.resume();
    this.timer = setInterval(() => this.schedule(), 60);
    const kind = this.ambKind;
    this.ambKind = null;
    this.ambience(kind);
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  /** Pause everything when the tab is hidden. */
  setHidden(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  play(track: Track) {
    if (this.track === track) return;
    this.track = track;
    this.pos = 0;
    this.next = 0;
  }

  dispose() {
    if (this.timer) clearInterval(this.timer);
    void this.ctx?.close();
    this.ctx = null;
  }

  private schedule() {
    const c = this.ctx;
    if (!c || !this.track || c.state !== "running") return;
    const s = SONGS[this.track];
    if (this.next < c.currentTime) this.next = c.currentTime + 0.08;
    while (this.next < c.currentTime + 0.25) {
      const bar = Math.floor(this.pos / 6) % s.melody.length;
      const i = this.pos % 6;
      const n = s.melody[bar][i];
      if (n !== "-" && n !== ".") {
        let len = 1;
        while (i + len < 6 && s.melody[bar][i + len] === "-") len++;
        this.lead(s.lead, hz(n), this.next, len * s.step, s.vol);
      }
      const ch = s.chords[bar];
      if (i === 0) {
        this.tone(hz(ch[0]) / 2, this.next, s.step * 5, "triangle", 0.3 * s.vol, this.music, 0.02);
        if (!s.drums) for (const x of ch) this.pad(hz(x) * 2, this.next, s.step * 6.4, 0.05 * s.vol);
      }
      if (i % 2 === 0 && i > 0) this.tone(hz(ch[i / 2]), this.next, s.step * 1.6, "triangle", 0.16 * s.vol, this.music);
      if (s.drums) {
        if (i === 0 || i === 3) this.thump(this.next, 0.35 * s.vol);
        if (i % 2 === 1) this.hiss(this.next, 0.03, 7000, 0.1 * s.vol, this.music);
      }
      this.pos++;
      this.next += s.step;
    }
  }

  private lead(kind: Song["lead"], f: number, t: number, len: number, v: number) {
    if (kind === "bell") {
      this.tone(f, t, len + 0.9, "sine", 0.3 * v, this.music);
      this.tone(f * 3, t, 0.35, "sine", 0.07 * v, this.music);
      this.tone(f * 5.4, t, 0.12, "sine", 0.04 * v, this.music);
    } else if (kind === "pluck") {
      this.tone(f, t, len + 0.25, "triangle", 0.34 * v, this.music);
      this.tone(f * 2, t, 0.14, "square", 0.04 * v, this.music);
    } else {
      this.tone(f, t, len + 0.05, "square", 0.12 * v, this.music);
    }
  }

  private tone(f: number, t: number, len: number, type: OscillatorType, v: number, out: AudioNode, attack = 0.005, slideTo?: number) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + len);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + attack + len + 0.05);
  }

  private pad(f: number, t: number, len: number, v: number) {
    const c = this.ctx!;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + len * 0.4);
    g.gain.linearRampToValueAtTime(0, t + len);
    g.connect(this.music);
    for (const detune of [-6, 7]) {
      const o = c.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(g);
      o.start(t);
      o.stop(t + len + 0.05);
    }
  }

  private thump(t: number, v: number) {
    this.tone(120, t, 0.13, "sine", v, this.music, 0.003, 45);
  }

  private hiss(t: number, len: number, freq: number, v: number, out: AudioNode, slideTo?: number, type: BiquadFilterType = "bandpass") {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + len);
    const g = c.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random());
    s.stop(t + len + 0.02);
  }

  ambience(kind: Ambience) {
    if (kind === this.ambKind) return;
    this.ambKind = kind;
    const c = this.ctx;
    if (!c) return;
    if (this.amb) {
      this.amb.gain.gain.setTargetAtTime(0, c.currentTime, 0.4);
      this.amb.src.stop(c.currentTime + 2);
      this.amb = null;
    }
    if (!kind) return;
    const [type, freq, vol, rate]: [BiquadFilterType, number, number, number] = {
      water: ["bandpass", 520, 0.13, 0.7],
      rain: ["highpass", 2600, 0.035, 1],
      wind: ["bandpass", 300, 0.12, 0.35],
      fire: ["lowpass", 260, 0.22, 0.6],
    }[kind] as [BiquadFilterType, number, number, number];
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.playbackRate.value = rate;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const gain = c.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(vol, c.currentTime, 0.8);
    src.connect(f).connect(gain).connect(this.master);
    src.start();
    this.amb = { src, gain };
  }

  /** One of the four potion notes. */
  note(i: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = hz(["D4", "F4", "A4", "D5"][i]);
    this.tone(f, t, 0.5, "triangle", 0.5, this.fx);
    this.tone(f * 3, t, 0.2, "sine", 0.1, this.fx);
  }

  sfx(name: Sfx) {
    const c = this.ctx;
    if (!c || this.muted) return;
    const t = c.currentTime;
    const o = this.fx;
    const r = 0.94 + Math.random() * 0.12;
    const run = (notes: string[], gap: number, len: number, type: OscillatorType, v: number) =>
      notes.forEach((n, i) => this.tone(hz(n), t + i * gap, len, type, v, o));
    switch (name) {
      case "step": return this.hiss(t, 0.045, 900 * r, 0.3, o);
      case "tap": return this.tone(520 * r, t, 0.05, "triangle", 0.2, o);
      case "open": return run(["A4", "D5"], 0.05, 0.12, "triangle", 0.25);
      case "close": return run(["D5", "A4"], 0.05, 0.1, "triangle", 0.2);
      case "blip": return this.tone(360 * (0.85 + Math.random() * 0.4), t, 0.035, "square", 0.07, o);
      case "door":
        this.tone(90, t, 0.25, "sawtooth", 0.12, o, 0.01, 60);
        return this.hiss(t, 0.3, 500, 0.18, o, 180);
      case "dust": return run(["D6", "F6", "A6", "D7"], 0.05, 0.22, "sine", 0.16);
      case "ember":
        this.hiss(t, 0.6, 400, 0.16, o, 3000);
        return run(["D4", "A4", "D5", "F5", "A5", "D6"], 0.09, 0.6, "triangle", 0.3);
      case "cast":
        this.tone(300 * r, t, 0.2, "sawtooth", 0.09, o, 0.005, 1300);
        return this.hiss(t, 0.18, 1600, 0.14, o, 5000);
      case "hit":
        this.tone(200 * r, t, 0.14, "square", 0.18, o, 0.002, 70);
        return this.hiss(t, 0.12, 2000, 0.24, o, 400);
      case "hurt": return this.tone(420, t, 0.28, "square", 0.17, o, 0.002, 110);
      case "win": return run(["D5", "F5", "A5", "D6", "A5", "D6"], 0.1, 0.3, "triangle", 0.33);
      case "fail": return run(["A4", "F4", "D4"], 0.15, 0.3, "triangle", 0.3);
      case "hop": return this.tone(280 * r, t, 0.13, "triangle", 0.3, o, 0.003, 640);
      case "splash":
        this.hiss(t, 0.4, 1400, 0.4, o, 300);
        return this.tone(340, t, 0.2, "sine", 0.2, o, 0.003, 110);
      case "meow":
        this.tone(620 * r, t, 0.14, "sawtooth", 0.14, o, 0.03, 960);
        return this.tone(960 * r, t + 0.15, 0.24, "sawtooth", 0.14, o, 0.02, 520);
      case "purr":
        for (let i = 0; i < 12; i++) this.tone(62, t + i * 0.05, 0.03, "triangle", 0.28, o);
        return;
      case "roar":
        this.tone(130, t, 0.9, "sawtooth", 0.24, o, 0.05, 45);
        return this.hiss(t, 0.9, 700, 0.35, o, 120);
      case "chomp":
        this.tone(160, t, 0.07, "square", 0.22, o, 0.002, 60);
        return this.hiss(t + 0.05, 0.05, 2500, 0.25, o);
      case "coin": return run(["B5", "E6"], 0.06, 0.18, "square", 0.14);
      case "clunk":
        this.tone(110, t, 0.18, "square", 0.22, o, 0.002, 50);
        return this.hiss(t, 0.15, 500, 0.35, o, 150);
      case "wake": return run(["D4", "Eb4"], 0.1, 0.3, "sawtooth", 0.13);
      case "shuffle": return this.hiss(t, 0.1, 700 * r, 0.24, o, 1400);
      case "page": return this.hiss(t, 0.16, 2400, 0.2, o, 5200);
      case "owl":
        this.tone(330, t, 0.16, "sine", 0.32, o, 0.03, 300);
        return this.tone(330, t + 0.24, 0.32, "sine", 0.32, o, 0.04, 270);
      case "ghost": return this.tone(480, t, 0.6, "sine", 0.17, o, 0.12, 760);
      case "robot": return run(["D6", "A5", "F6"], 0.07, 0.06, "square", 0.14);
      case "goblin":
        this.tone(260 * r, t, 0.08, "sawtooth", 0.12, o, 0.01, 380);
        return this.tone(300 * r, t + 0.1, 0.1, "sawtooth", 0.12, o, 0.01, 220);
    }
  }
}
