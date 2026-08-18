/* 創造的破壊 // audio.js — tiny procedural synth. Honors window.Casino.muted (site-wide mute). */
export class Audio {
  constructor() {
    this.ac = null;
    this.noiseBuf = null;
    this.master = null;
    this.humOsc = null;
    this.humGain = null;
  }
  get muted() { return !!(window.Casino && window.Casino.muted); }
  ensure() {
    if (this.ac) return true;
    try {
      this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ac.createGain(); this.master.gain.value = 0.55; this.master.connect(this.ac.destination);
      // 1s of white noise for explosions
      const n = this.ac.sampleRate;
      this.noiseBuf = this.ac.createBuffer(1, n, n);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  }
  resume() { if (this.ac && this.ac.state === "suspended") this.ac.resume(); }

  tone(freq, dur, vol, type, slideTo, when) {
    if (this.muted || !this.ensure()) return;
    const ac = this.ac, t = ac.currentTime + (when || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "square"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol, cutoff, q, when) {
    if (this.muted || !this.ensure()) return;
    const ac = this.ac, t = ac.currentTime + (when || 0);
    const s = ac.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(cutoff, t); f.frequency.exponentialRampToValueAtTime(80, t + dur); f.Q.value = q || 0.8;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  /* --- vocabulary --- */
  laser()      { this.tone(1400 + Math.random() * 300, 0.07, 0.05, "square", 500); }
  hitEnemy()   { this.tone(360, 0.05, 0.05, "sawtooth", 200); }
  explode(big) {
    this.noise(big ? 0.7 : 0.32, big ? 0.55 : 0.32, big ? 2600 : 1800, 1.2);
    this.tone(big ? 90 : 160, big ? 0.5 : 0.25, big ? 0.35 : 0.2, "triangle", 40);
    if (big) this.tone(60, 0.9, 0.3, "sine", 30);
  }
  playerHit()  { this.noise(0.45, 0.5, 900, 2); this.tone(120, 0.4, 0.3, "sawtooth", 50); this.tone(90, 0.5, 0.25, "square", 40, 0.05); }
  burst()      { this.noise(0.9, 0.5, 4000, 0.7); [220, 330, 440, 660, 880].forEach((f, i) => this.tone(f, 0.35, 0.16, "sawtooth", f * 1.5, i * 0.05)); }
  wave()       { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, 0.08, "square", 0, i * 0.08)); }
  mult()       { this.tone(880, 0.06, 0.06, "square", 1320); }
  start()      { [110, 220, 440, 880].forEach((f, i) => this.tone(f, 0.25, 0.14, "sawtooth", f * 1.02, i * 0.09)); this.noise(0.6, 0.2, 3000, 0.5, 0.3); }
  dead()       { this.noise(1.4, 0.6, 1400, 1.5); [400, 300, 200, 120].forEach((f, i) => this.tone(f, 0.5, 0.2, "sawtooth", f * 0.5, i * 0.18)); }
  pickup()     { this.tone(990, 0.08, 0.06, "square"); this.tone(1320, 0.12, 0.06, "square", 0, 0.06); }

  /** engine hum: continuous, pitched by speed multiplier */
  hum(on, speedMul) {
    if (!this.ensure()) return;
    if (on && !this.humOsc) {
      const ac = this.ac;
      this.humOsc = ac.createOscillator(); this.humOsc.type = "sawtooth"; this.humOsc.frequency.value = 55;
      const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 220; f.Q.value = 3;
      this.humGain = ac.createGain(); this.humGain.gain.value = 0;
      this.humOsc.connect(f).connect(this.humGain).connect(this.master);
      this.humOsc.start();
      this.humFilter = f;
    }
    if (this.humOsc) {
      const target = on && !this.muted ? 0.09 : 0;
      this.humGain.gain.setTargetAtTime(target, this.ac.currentTime, 0.2);
      this.humOsc.frequency.setTargetAtTime(48 + (speedMul || 1) * 14, this.ac.currentTime, 0.3);
      this.humFilter.frequency.setTargetAtTime(160 + (speedMul || 1) * 120, this.ac.currentTime, 0.3);
    }
  }
}
