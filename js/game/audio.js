/* 創造的破壊 // audio.js — procedural glass, throws, chimes and a slow ambient pad that follows the stage.
   Honors window.Casino.muted (site-wide mute). */
export class Audio {
  constructor() { this.ac = null; this.noiseBuf = null; this.master = null; this.pad = null; }
  get muted() { return !!(window.Casino && window.Casino.muted); }
  ensure() {
    if (this.ac) return true;
    try {
      this.ac = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ac.createGain(); this.master.gain.value = 0.6; this.master.connect(this.ac.destination);
      const n = this.ac.sampleRate;
      this.noiseBuf = this.ac.createBuffer(1, n, n);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      // gentle reverb-ish send: feedback delay
      this.wet = this.ac.createGain(); this.wet.gain.value = 0.28;
      const dl = this.ac.createDelay(1.0); dl.delayTime.value = 0.23;
      const fb = this.ac.createGain(); fb.gain.value = 0.42;
      const lp = this.ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400;
      this.wet.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.master);
      return true;
    } catch (e) { return false; }
  }
  resume() { if (this.ac && this.ac.state === "suspended") this.ac.resume(); }
  out(node, send) { node.connect(this.master); if (send) node.connect(this.wet); }

  tone(freq, dur, vol, type, slideTo, when, send) {
    if (this.muted || !this.ensure()) return;
    const ac = this.ac, t = ac.currentTime + (when || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); this.out(g, send);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol, type, f0, f1, q, when, send) {
    if (this.muted || !this.ensure()) return;
    const ac = this.ac, t = ac.currentTime + (when || 0);
    const s = ac.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = type || "bandpass"; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur); f.Q.value = q || 1;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g); this.out(g, send);
    s.start(t); s.stop(t + dur + 0.02);
  }

  /* --- vocabulary --- */
  throw()   { this.noise(0.14, 0.18, "bandpass", 900, 2600, 0.8); this.tone(180, 0.09, 0.05, "triangle", 90); }
  /** glass break; size 0..1 scales the body */
  glass(size) {
    const s = Math.min(1, Math.max(0, size));
    this.noise(0.28 + s * 0.35, 0.5 + s * 0.3, "highpass", 3200, 900, 0.7, 0, true);
    this.noise(0.12, 0.35, "bandpass", 5200, 3000, 2, 0, true);
    // shard tinkles: a spray of short high sines
    const n = 5 + Math.round(s * 7);
    for (let i = 0; i < n; i++) this.tone(2400 + Math.random() * 3600, 0.05 + Math.random() * 0.12, 0.05, "sine", 0, Math.random() * 0.25 + i * 0.01, true);
    this.tone(120 + s * 60, 0.18 + s * 0.2, 0.18 + s * 0.15, "triangle", 50, 0, true);
  }
  crystal(streak) {
    const base = 880 * Math.pow(2, Math.min(12, streak || 0) / 12);
    [1, 1.5, 2].forEach((m, i) => this.tone(base * m, 0.35 - i * 0.06, 0.09, "sine", 0, i * 0.03, true));
    this.noise(0.08, 0.15, "highpass", 6000, 4000, 1, 0, true);
  }
  crack()   { this.noise(0.1, 0.35, "highpass", 4000, 2500, 1.2, 0, true); this.tone(1900, 0.09, 0.07, "square", 900, 0, true); this.tone(240, 0.12, 0.12, "triangle", 120); }
  clang()   { this.tone(620 + Math.random() * 120, 0.16, 0.12, "square", 300, 0, true); this.tone(1240, 0.08, 0.06, "sine", 900, 0, true); this.noise(0.08, 0.2, "bandpass", 2600, 1500, 3, 0, true); }
  cube()    { this.tone(520, 0.14, 0.08, "triangle", 260, 0, true); this.noise(0.16, 0.3, "highpass", 2600, 1200, 0.8, 0, true); }
  bounce(v) { const k = Math.min(1, v / 12); this.tone(2200 - k * 600, 0.05 + k * 0.05, 0.03 + k * 0.05, "sine", 900, 0, true); }
  hit()     { this.noise(0.55, 0.7, "lowpass", 1800, 200, 1.5, 0, true); this.tone(70, 0.5, 0.35, "sawtooth", 35); this.tone(1800, 0.3, 0.12, "square", 300, 0.02, true); }
  dead()    { this.noise(1.6, 0.7, "lowpass", 1400, 90, 1.5, 0, true); [330, 247, 185, 110].forEach((f, i) => this.tone(f, 0.7, 0.16, "triangle", f * 0.7, i * 0.22, true)); }
  stage()   { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.5, 0.07, "sine", 0, i * 0.09, true)); this.noise(0.9, 0.18, "highpass", 4000, 8000, 0.5, 0, true); }
  multi(n)  { [660, 880, 1320].slice(0, n).forEach((f, i) => this.tone(f, 0.25, 0.08, "square", 0, i * 0.08, true)); }
  start()   { [110, 165, 220, 330].forEach((f, i) => this.tone(f, 0.6, 0.12, "triangle", f * 1.01, i * 0.12, true)); }
  ballAdd() { this.tone(1320, 0.12, 0.05, "sine", 0, 0, true); this.tone(1760, 0.16, 0.05, "sine", 0, 0.05, true); }

  /** ambient pad: 4 detuned voices on the stage chord, slow filter LFO */
  padOn(chord) {
    if (!this.ensure()) return;
    const ac = this.ac;
    if (!this.pad) {
      const g = ac.createGain(); g.gain.value = 0;
      const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 500; f.Q.value = 1.2;
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.07;
      const lg = ac.createGain(); lg.gain.value = 220; lfo.connect(lg).connect(f.frequency); lfo.start();
      f.connect(g); g.connect(this.master); g.connect(this.wet);
      const voices = [];
      for (let i = 0; i < 4; i++) {
        const o = ac.createOscillator(); o.type = i % 2 ? "sawtooth" : "triangle";
        const vg = ac.createGain(); vg.gain.value = i % 2 ? 0.05 : 0.09;
        o.detune.value = (i - 1.5) * 6;
        o.connect(vg).connect(f); o.start();
        voices.push(o);
      }
      this.pad = { g, f, voices, lfo };
    }
    this.padChord(chord);
    this.pad.g.gain.setTargetAtTime(this.muted ? 0 : 0.5, ac.currentTime, 1.2);
  }
  padChord(chord) {
    if (!this.pad || !chord) return;
    const t = this.ac.currentTime;
    this.pad.voices.forEach((o, i) => o.frequency.setTargetAtTime(chord[i % chord.length], t, 1.5));
  }
  padOff() { if (this.pad) this.pad.g.gain.setTargetAtTime(0, this.ac.currentTime, 0.8); }
  padMute() { if (this.pad) this.pad.g.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ac.currentTime, 0.3); }
}
