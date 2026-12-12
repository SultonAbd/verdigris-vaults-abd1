// Synthesised sound for Verdigris Vaults — no audio files, everything is WebAudio.
// A soft clockwork tick under the run, chimes for gears, a fanfare for the Dawn Gate.

export class VaultAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientTimer = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, { type = 'sine', gain = 0.18, delay = 0, slide = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noise(dur, { gain = 0.12, delay = 0, freq = 900 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  step() { this.noise(0.05, { gain: 0.05, freq: 500 + Math.random() * 300 }); }
  bump() { this.tone(120, 0.09, { type: 'triangle', gain: 0.1, slide: -40 }); }
  gear() { [880, 1174.7, 1568].forEach((f, i) => this.tone(f, 0.35, { gain: 0.16, delay: i * 0.07 })); }
  pickup() { this.tone(659.3, 0.18, { gain: 0.14 }); this.tone(987.8, 0.22, { gain: 0.12, delay: 0.06 }); }
  flare() { this.noise(0.5, { gain: 0.16, freq: 2400 }); this.tone(1568, 0.5, { gain: 0.08, slide: 600 }); }
  dash() { this.noise(0.18, { gain: 0.1, freq: 1400 }); }
  caught() {
    this.tone(220, 0.35, { type: 'sawtooth', gain: 0.14, slide: -120 });
    this.noise(0.25, { gain: 0.14, freq: 300 });
  }
  gateOpen() { [523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(f, 0.6, { gain: 0.16, delay: i * 0.11 })); }
  vaultClear() {
    [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) =>
      this.tone(f, 0.7, { type: 'triangle', gain: 0.18, delay: i * 0.12 }));
  }
  win() {
    [523.3, 659.3, 784, 1046.5, 784, 1046.5, 1318.5, 1568].forEach((f, i) =>
      this.tone(f, 0.8, { type: 'triangle', gain: 0.18, delay: i * 0.16 }));
  }
  lose() { [392, 349.2, 311.1, 261.6].forEach((f, i) => this.tone(f, 0.55, { gain: 0.14, delay: i * 0.18 })); }

  // A slow, quiet clockwork-and-pad bed while a run is live.
  ambient(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = 2.4;
    const roots = [130.8, 146.8, 164.8, 196];
    const root = roots[Math.floor(Math.random() * roots.length)];
    this.tone(root, 2.2, { type: 'triangle', gain: 0.045 });
    this.tone(root * 1.5, 2.2, { type: 'sine', gain: 0.03, delay: 0.1 });
    this.noise(0.03, { gain: 0.02, freq: 3200, delay: 1.2 });
  }
}
