// Sunny Mario Party 2.0 Web Audio SFX & Upbeat BGM Engine
class PartySFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmOn = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, dur = 0.12, type = 'triangle', vol = 0.14, delay = 0, slideTo = null) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  dice() {
    [420, 560, 740, 920].forEach((f, i) => this.tone(f, 0.05, 'square', 0.07, i * 0.045));
  }

  coin() {
    this.tone(988, 0.09, 'square', 0.08, 0);
    this.tone(1319, 0.22, 'square', 0.08, 0.08);
  }

  jump() {
    this.tone(340, 0.1, 'sine', 0.11, 0, 640);
  }

  stomp() {
    this.tone(480, 0.14, 'sawtooth', 0.16, 0, 110);
    this.tone(220, 0.18, 'triangle', 0.16, 0.08, 90);
  }

  treasure() {
    [523, 659, 784, 1047].forEach((n, i) => this.tone(n, 0.18, 'triangle', 0.15, i * 0.07));
  }

  bomb() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    this.tone(160, 0.35, 'sawtooth', 0.2, 0, 42);
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.28, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    src.connect(g);
    g.connect(ctx.destination);
    src.start();
  }

  freeze() {
    this.tone(1400, 0.08, 'sine', 0.1, 0, 900);
    this.tone(1800, 0.12, 'sine', 0.1, 0.06, 1200);
  }

  shield() {
    this.tone(600, 0.1, 'sine', 0.12, 0, 950);
    this.tone(950, 0.18, 'triangle', 0.12, 0.08);
  }

  swap() {
    this.tone(440, 0.12, 'triangle', 0.14, 0, 880);
    this.tone(880, 0.14, 'triangle', 0.14, 0.1, 520);
  }

  alert() {
    this.tone(587, 0.12, 'square', 0.11, 0);
    this.tone(880, 0.24, 'square', 0.12, 0.13);
  }

  tick(urgent = false) {
    this.tone(urgent ? 880 : 660, 0.07, 'sine', urgent ? 0.12 : 0.07);
  }

  victory() {
    const seq = [523, 659, 784, 1047, 784, 1047];
    const durs = [0.12, 0.12, 0.12, 0.24, 0.12, 0.42];
    let t = 0;
    seq.forEach((n, i) => {
      this.tone(n, durs[i], 'triangle', 0.16, t);
      this.tone(n * 0.5, durs[i], 'sine', 0.1, t);
      t += durs[i] + 0.02;
    });
  }

  toggleBgm(forceState = null) {
    this.bgmOn = forceState !== null ? forceState : !this.bgmOn;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmOn && !this.muted) {
      this.ensure();
      const melody = [
        523, 659, 784, 659, 880, 784, 659, 587,
        523, 587, 659, 784, 659, 0, 587, 0,
        523, 659, 784, 1047, 880, 784, 659, 587,
        659, 587, 523, 0, 784, 659, 523, 0
      ];
      const bass = [262, 0, 196, 0, 220, 0, 196, 0];
      this.bgmTimer = setInterval(() => {
        if (this.muted || !this.bgmOn) return;
        const n = melody[this.bgmStep % melody.length];
        const b = bass[this.bgmStep % bass.length];
        if (n) this.tone(n, 0.14, 'triangle', 0.045);
        if (b) this.tone(b, 0.16, 'sine', 0.04);
        this.bgmStep++;
      }, 210);
    }
    return this.bgmOn;
  }
}

window.partySFX = new PartySFX();
