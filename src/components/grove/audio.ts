/** Synthesised spell sounds: noise and oscillators only, no audio files. */

export class GroveSfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private crackle: GainNode | null = null;
  muted = false;

  /** browsers only allow sound after a click or key press, so call this from one */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    try {
      const AC =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(ctx.destination);
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noise = buf;

      // a looping fire crackle whose volume follows how much of the tree is burning
      const src = ctx.createBufferSource();
      const cbuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const cd = cbuf.getChannelData(0);
      for (let i = 0; i < cd.length; i++) {
        const pop = Math.random() < 0.0009 ? 1 : 0;
        cd[i] = (Math.random() * 2 - 1) * 0.12 + pop * (Math.random() * 2 - 1) * 2.2;
      }
      src.buffer = cbuf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "highpass";
      bp.frequency.value = 900;
      this.crackle = ctx.createGain();
      this.crackle.gain.value = 0;
      src.connect(bp).connect(this.crackle).connect(this.master);
      src.start();
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.55, this.ctx.currentTime, 0.05);
  }

  /** 0..1, how loud the fire is */
  setFire(level: number) {
    if (this.crackle && this.ctx) this.crackle.gain.setTargetAtTime(Math.min(1, level) * 0.5, this.ctx.currentTime, 0.2);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, to?: number, delay = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.03, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private hiss(
    dur: number,
    vol: number,
    filter: BiquadFilterType,
    f0: number,
    f1: number,
    delay = 0,
    attack = 0.02,
    q = 0.8,
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.master) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.7 + Math.random() * 0.6;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0, Math.random());
    src.stop(t0 + dur + 0.05);
  }

  cast(hex: number) {
    // a short rising chime tinted by the spell's hue
    const base = 420 + ((hex >> 8) & 0xff);
    this.tone(base, 0.18, "triangle", 0.12, base * 1.5);
    this.tone(base * 1.5, 0.22, "sine", 0.07, base * 2, 0.05);
  }

  whoosh() {
    this.hiss(0.45, 0.35, "bandpass", 500, 2400, 0, 0.05, 1.2);
  }

  boom(size = 1) {
    this.hiss(0.6 + size * 0.9, 0.5 + size * 0.35, "lowpass", 1800, 60, 0, 0.005);
    this.tone(110, 0.5 + size * 0.6, "sine", 0.55 * Math.min(1.4, size), 32);
  }

  crunch() {
    this.hiss(0.25, 0.25, "bandpass", 1400, 400, 0, 0.005, 2);
  }

  thunder() {
    this.hiss(0.12, 0.6, "highpass", 4000, 2000, 0, 0.002);
    this.hiss(2.4, 0.7, "lowpass", 900, 50, 0.12, 0.05);
    this.tone(70, 1.6, "sine", 0.35, 30, 0.12);
  }

  frost() {
    [1320, 1760, 2093, 2637].forEach((f, i) => this.tone(f, 0.5, "sine", 0.08, f * 1.01, i * 0.05));
    this.hiss(0.5, 0.18, "highpass", 6000, 3000, 0, 0.01);
  }

  gust() {
    this.hiss(1.6, 0.45, "bandpass", 300, 1400, 0, 0.35, 0.6);
    this.hiss(1.3, 0.2, "bandpass", 900, 300, 0.25, 0.3, 1.5);
  }

  voidOpen() {
    this.tone(220, 2.4, "sawtooth", 0.08, 40);
    this.tone(55, 2.4, "sine", 0.4, 30);
    this.hiss(2.2, 0.2, "lowpass", 300, 2000, 0, 1.2);
  }

  voidPop() {
    this.tone(60, 0.25, "sine", 0.5, 400);
    this.hiss(0.4, 0.4, "highpass", 1200, 6000, 0, 0.004);
  }

  regrow() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.6, "triangle", 0.09, undefined, i * 0.09));
  }

  timber() {
    // a creak, then the crash is handled by boom() when it lands
    this.tone(90, 1.1, "sawtooth", 0.06, 55);
    this.tone(140, 0.9, "square", 0.025, 70, 0.1);
  }

  splash() {
    this.hiss(0.9, 0.45, "bandpass", 1800, 500, 0, 0.02, 0.7);
    this.hiss(0.5, 0.25, "highpass", 3000, 1500, 0.05, 0.01);
  }

  rumble(dur: number) {
    this.hiss(dur, 0.6, "lowpass", 160, 70, 0, 0.25, 1);
    this.tone(42, dur, "sine", 0.35, 36);
  }

  shatter() {
    [2400, 3100, 1900].forEach((f, i) => this.tone(f, 0.25, "triangle", 0.06, f * 0.7, i * 0.03));
    this.hiss(0.35, 0.3, "highpass", 5000, 2500, 0, 0.003);
  }

  destroy() {
    void this.ctx?.close();
    this.ctx = null;
  }
}
