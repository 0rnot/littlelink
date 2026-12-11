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
    if (!isFinite(freq) || !isFinite(dur) || !isFinite(vol) || (slideTo && !isFinite(slideTo))) return;   // a bad number must never throw out of the game loop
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
    if (![dur, vol, f0, f1].every(isFinite)) return;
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

  /* --- v5: combo-pitched chimes, praise fanfares, overdrive, music (2026-12-10) --- */
  /** the n-th step up a major pentatonic from C6; wraps every 3 octaves so long combos keep climbing */
  scaleHz(n) { const P = [0, 2, 4, 7, 9]; const i = n % 15; return 1046.5 * Math.pow(2, (P[i % 5] + 12 * Math.floor(i / 5)) / 12) / 2; }
  /** a bright pitched ping on every break; climbs with the combo — the core "dopamine" sound */
  chime(combo, od) {
    const f = this.scaleHz(Math.max(0, combo - 1));
    this.tone(f, 0.22, 0.07, "triangle", 0, 0, true);
    this.tone(f * 2, 0.12, 0.035, "sine", 0, 0.012, true);
    if (od) this.tone(f * 1.5, 0.18, 0.04, "square", 0, 0.03, true);
  }
  praise(level) {
    const roots = [523.3, 587.3, 659.3, 784, 880, 1046.5];
    const r = roots[Math.max(0, Math.min(roots.length - 1, Math.floor(level || 0)))];
    [1, 1.26, 1.5, 2, 2.52].forEach((m, i) => this.tone(r * m, 0.45, 0.075, i % 2 ? "square" : "triangle", 0, i * 0.055, true));
    this.noise(0.6, 0.22, "highpass", 5000, 9000, 0.6, 0.05, true);
    this.tone(r / 4, 0.5, 0.2, "sawtooth", r / 8, 0, false);
  }
  /** backrooms: the fluorescent buzz (mains hum + a thin rattle) */
  hum(on) {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    if (on && !this.humNode) {
      const g = this.ac.createGain(); g.gain.value = 0; g.connect(this.master);
      const o1 = this.ac.createOscillator(); o1.type = "sawtooth"; o1.frequency.value = 60;
      const o2 = this.ac.createOscillator(); o2.type = "sine"; o2.frequency.value = 120;
      const lp = this.ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420;
      o1.connect(lp); lp.connect(g); o2.connect(g); o1.start(); o2.start();
      this.humNode = { g, o1, o2 };
      g.gain.setTargetAtTime(this.muted ? 0 : 0.05, t, 1.2);
    } else if (!on && this.humNode) {
      const H = this.humNode; this.humNode = null;
      H.g.gain.setTargetAtTime(0, t, 0.5); setTimeout(() => { try { H.o1.stop(); H.o2.stop(); } catch (e) {} }, 2500);
    }
  }
  /** CRITICAL: glassy bell that climbs with the chain + a sub thump + sparkle */
  crit(chain) {
    const f = 880 * Math.pow(2, Math.min(12, chain - 1) / 12);
    this.tone(f, 0.5, 0.09, "sine", 0, 0, true); this.tone(f * 1.5, 0.4, 0.06, "triangle", 0, 0.03, true); this.tone(f * 2.01, 0.6, 0.04, "sine", 0, 0.06, true);
    this.tone(70, 0.35, 0.4, "sine", 34, 0, false);
    this.noise(0.4, 0.2, "highpass", 6000, 11000, 0.7, 0.02, true);
  }
  /** MISS: dull thunk and a falling blip */
  miss() { this.tone(180, 0.12, 0.08, "square", 90, 0, false); this.tone(420, 0.16, 0.04, "triangle", 210, 0.05, false); }
  /** zone ahead: two rising beeps, plus a breath of wind noise for wind zones */
  warn(wind) {
    [740, 988].forEach((f, i) => this.tone(f, 0.13, 0.05, "square", 0, i * 0.14, true));
    if (wind) this.noise(1.4, 0.16, "bandpass", 500, 1400, 0.8, 0.1, true);
  }
  comboLost(n) { if (n < 5) return; [880, 660, 440].forEach((f, i) => this.tone(f, 0.16, 0.06, "square", f * 0.8, i * 0.07, true)); }
  odStart() {
    this.noise(0.9, 0.45, "bandpass", 300, 7000, 1.2, 0, true);
    [261.6, 329.6, 392, 523.3, 659.3, 784, 1046.5].forEach((f, i) => this.tone(f, 0.5, 0.07, "sawtooth", f * 1.01, 0.25 + i * 0.04, true));
    this.tone(55, 0.9, 0.35, "sine", 110, 0, false);
  }
  odEnd() { this.noise(0.6, 0.25, "lowpass", 4000, 200, 1, 0, true); this.tone(880, 0.5, 0.06, "sawtooth", 220, 0, true); }
  boom() { this.noise(0.8, 0.8, "lowpass", 2600, 60, 1.2, 0, true); this.tone(60, 0.6, 0.45, "sine", 28); this.tone(2400, 0.3, 0.06, "square", 600, 0.02, true); }
  jackpot() {
    [1318, 1568, 2093, 2637, 3136].forEach((f, i) => this.tone(f, 0.3, 0.06, "sine", 0, i * 0.045, true));
    for (let i = 0; i < 10; i++) this.tone(2600 + Math.random() * 2400, 0.08, 0.035, "square", 0, 0.2 + i * 0.035, true);
  }

  /** beat layer on top of the pad. level: 0 = kick on 1&3, 1 = four-on-floor + hats, 2 = + bass, 3 = overdrive (+ 16th arp, open hats).
      Lookahead scheduler (setInterval + AudioContext clock) so the groove holds when frames hitch. */
  musicOn(bpm) {
    if (!this.ensure() || this.seq) return;
    this.bpm = bpm || this.bpm || 124; this.level = this.level || 0; this.step16 = 0; this.nextT = this.ac.currentTime + 0.08;
    this.musicBus = this.ac.createGain(); this.musicBus.gain.value = this.muted ? 0 : 0.55; this.musicBus.connect(this.master);
    this.seq = setInterval(() => this.schedule(), 25);
  }
  musicOff() {
    if (!this.seq) return;
    clearInterval(this.seq); this.seq = 0;
    const bus = this.musicBus; if (bus) { bus.gain.setTargetAtTime(0, this.ac.currentTime, 0.15); setTimeout(() => { try { bus.disconnect(); } catch (e) {} }, 800); }
    this.musicBus = null;
  }
  musicMute() { if (this.musicBus) this.musicBus.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ac.currentTime, 0.1); }
  setMusic(level, chord) { this.level = level; if (chord) this.chord = chord; }
  schedule() {
    const ac = this.ac; if (!ac || !this.musicBus) return;
    const spb = 60 / this.bpm / 4;   // seconds per 16th
    while (this.nextT < ac.currentTime + 0.12) { this.hitStep(this.step16 % 16, this.nextT); this.nextT += spb; this.step16++; }
  }
  /** per-theme groove. Each style keeps the same 4 intensity levels (0 calm → 3 overdrive). */
  setStyle(theme) {
    const BPM = { cyber: 124, aero: 116, dream: 84, pool: 100, vapor: 82, back: 70 };
    this.style = theme in BPM ? theme : "cyber"; this.bpm = BPM[this.style];
  }
  hitStep(s, t) {
    if (this.muted) return;
    const L = this.level, ac = this.ac, bus = this.musicBus, ch = this.chord || [110, 130.8, 164.8, 196];
    const bar = Math.floor(this.step16 / 16), st = this.style || "cyber";
    const env = (node, vol, dur, wet) => { const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); node.connect(g); g.connect(bus); if (wet) g.connect(this.wet); return g; };
    const osc = (type, f, vol, dur, wet, f2) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur); env(o, vol, dur, wet); o.start(t); o.stop(t + dur + 0.02); return o; };
    const lp = (type, f, vol, dur, cut0, cut1, wet) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; const fl = ac.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.setValueAtTime(cut0, t); fl.frequency.exponentialRampToValueAtTime(cut1, t + dur); o.connect(fl); env(fl, vol, dur, wet); o.start(t); o.stop(t + dur + 0.02); };
    const nz = (type, f, vol, dur, wet, q) => { const n = ac.createBufferSource(); n.buffer = this.noiseBuf; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; if (q) fl.Q.value = q; n.connect(fl); env(fl, vol, dur, wet); n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.02); };
    const kick = (vol, f0, f1, dur) => osc("sine", f0 || 150, vol, dur || 0.22, false, f1 || 42);
    const note = (k, oct) => ch[((k % ch.length) + ch.length) % ch.length] * (oct || 1);
    switch (st) {
      case "aero": {   // bright Y2K pop: marimba arps, claps, bouncing bass
        if (s % 4 === 0 && (L >= 1 || s % 8 === 0)) kick(L >= 1 ? 0.42 : 0.28, 130, 50, 0.18);
        if (L >= 1 && (s === 4 || s === 12)) { nz("bandpass", 1600, 0.16, 0.09, true, 0.8); nz("highpass", 3000, 0.08, 0.05); }
        if (L >= 1 && s % 2 === 1) nz("highpass", 9000, 0.04, 0.03);
        if (L >= 2 && s % 4 === 2) osc("triangle", note(bar % 2 ? 2 : 0, 0.5), 0.16, 0.16);
        { const ARP = [0, 2, 1, 3, 2, 1, 3, 2]; if (s % 2 === 0) { const f = note(ARP[(s >> 1) % 8] + (bar % 4 === 3 ? 1 : 0), 4); osc("sine", f, 0.07, 0.22, true); osc("sine", f * 4, 0.012, 0.06); } }
        if (L >= 3) osc("square", note(s, 8), 0.025, 0.06);
        break;
      }
      case "dream": {   // music box lullaby, slow and wet; a soft heartbeat underneath
        const MEL = [0, -1, 2, -1, 1, -1, 3, -1, 2, -1, 0, -1, 1, -1, -1, -1];
        const m = MEL[(s + (bar % 2) * 4) % 16];
        if (m >= 0 && (s % 2 === 0)) { const f = note(m + (bar % 4 === 2 ? 1 : 0), 4); osc("sine", f, 0.075, 0.9, true); osc("triangle", f * 2.01, 0.02, 0.35, true); }
        if (s === 0 || (L >= 1 && s === 6)) kick(0.22, 90, 40, 0.3);
        if (L >= 1 && s === 8) nz("lowpass", 800, 0.05, 0.4, true);
        if (L >= 2 && s % 4 === 2) osc("sine", note(s >> 2, 8), 0.025, 0.5, true);
        if (L >= 3 && s % 2 === 1) osc("triangle", note(s, 6), 0.02, 0.2, true);
        if (s === 0 && bar % 4 === 3) { const n = ac.createBufferSource(); n.buffer = this.noiseBuf; const fl = ac.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.setValueAtTime(400, t); fl.frequency.exponentialRampToValueAtTime(5000, t + 1.6); const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 1.65); n.connect(fl).connect(g); g.connect(bus); n.start(t); n.stop(t + 1.7); }
        break;
      }
      case "pool": {   // wet drips over a sub pulse, shaker when it gets going
        if (s === 0 || s === 8) osc("sine", note(0, 0.5), L >= 1 ? 0.2 : 0.14, 0.5);
        if (L >= 1 && (s === 3 || s === 11)) osc("sine", note(2, 0.5), 0.1, 0.25);
        if ((s * 7 + bar * 3) % 5 === 0) { const f = note((s * 3 + bar) % 4, 4) * (Math.random() < 0.3 ? 2 : 1); osc("sine", f * 1.5, 0.06, 0.18, true, f); }
        if (L >= 1 && s % 2 === 1) nz("bandpass", 7000, 0.03, 0.05, false, 2);
        if (L >= 2 && s % 4 === 0) kick(0.3, 110, 45, 0.2);
        if (L >= 3 && s % 2 === 0) osc("triangle", note(s >> 1, 4), 0.03, 0.12, true);
        break;
      }
      case "vapor": {   // slowed electric piano chords, big lazy snare
        if (s === 0 || s === 10) kick(L >= 1 ? 0.45 : 0.32, 120, 40, 0.3);
        if (s === 4 || s === 12) { nz("bandpass", 1800, L >= 1 ? 0.2 : 0.12, 0.35, true, 0.6); osc("triangle", 190, 0.06, 0.1); }
        if (s === 0 || s === 8) { const sh = bar % 2 ? 1 : 0; for (let k = 0; k < 4; k++) { lp("sawtooth", note(k + sh, 2) * (1 + (k - 1.5) * 0.003), 0.035, 1.1, 1800, 300, true); } }
        if (L >= 1 && s % 4 === 2) osc("sine", note(s % 8 === 2 ? 0 : 1, 0.5), 0.16, 0.3);
        if (L >= 1 && s % 2 === 1) nz("highpass", 8000, 0.025, 0.05);
        if (L >= 2 && (s === 6 || s === 14)) osc("sine", note(3, 4), 0.05, 0.5, true);
        if (L >= 3 && s % 2 === 0) osc("square", note(s >> 1, 4), 0.022, 0.1, true);
        break;
      }
      case "back": {   // no music, just the room. Higher levels: something thumping in the next room
        if (s === 0 && bar % 2 === 0) osc("sine", 52, 0.16, 0.9);
        if ((s + bar * 5) % 23 === 0) osc("sine", note(bar % 4, 4) * 1.06, 0.02, 1.2, true);
        if (Math.random() < 0.03) nz("highpass", 6000, 0.03, 0.02);
        if (L >= 1 && s % 4 === 0) lp("sine", 70, 0.22, 0.2, 400, 120);
        if (L >= 2 && s % 4 === 2) nz("lowpass", 600, 0.05, 0.06);
        if (L >= 2 && s % 2 === 0) lp("sawtooth", note(0, s % 8 === 6 ? 0.75 : 0.5), 0.05, 0.12, 300, 120);
        if (L >= 3 && s % 2 === 1) lp("square", note(s, 2), 0.02, 0.08, 700, 300);
        break;
      }
      default: {   // cyber: the original four-on-floor
        const k = L >= 1 ? s % 4 === 0 : (s === 0 || s === 8);
        if (k) kick(L >= 1 ? 0.5 : 0.32);
        if (L >= 1 && s % 4 === 2) nz("highpass", L >= 3 ? 6000 : 8000, L >= 3 ? 0.16 : 0.09, L >= 3 ? 0.14 : 0.04);
        if (L >= 2 && s % 2 === 0) lp("sawtooth", ch[0] / 2 * (s % 8 === 6 ? 1.5 : 1), 0.12, 0.13, 900, 180);
        if (L >= 3) osc("square", ch[s % ch.length] * (s % 8 < 4 ? 4 : 8), 0.035, 0.09);
        else if (L >= 2 && s % 4 === 3) osc("triangle", ch[(s >> 2) % ch.length] * 4, 0.04, 0.12);
        else if (L === 0 && s % 4 === 2) osc("triangle", ch[(s >> 2) % ch.length] * 2, 0.025, 0.3, true);
      }
    }
  }

  /* gacha: capsule tick, rarity reveal, SSR fanfare */
  gachaTick(i) { this.tone(1400 + i * 120, 0.05, 0.05, "square", 900); this.noise(0.05, 0.08, "highpass", 5000, 3000, 1); }
  gachaRise() { this.noise(0.9, 0.12, "bandpass", 300, 6000, 2, 0, true); this.tone(220, 0.9, 0.05, "sawtooth", 880, 0, true); }
  /** v9 summon show: the crystal charging, each RARITY UP step, the burst */
  gachaCharge() { this.tone(110, 1.1, 0.06, "sawtooth", 440, 0, true); this.tone(165, 1.1, 0.04, "square", 660, 0.05, true); this.noise(1.0, 0.1, "bandpass", 400, 4000, 3, 0, true); }
  gachaUp(r) {
    const f = [523.3, 659.3, 784, 1046.5, 1318.5][r] || 784;
    [1, 1.25, 1.5, 2].forEach((k, i) => this.tone(f * k, 0.22, 0.07, "square", 0, i * 0.045, true));
    this.noise(0.25, 0.12, "highpass", 3000, 9000, 1, 0, true); this.tone(80 + r * 20, 0.3, 0.25, "sine", 40);
  }
  gachaBurst(r) {
    this.noise(0.9, 0.5, "lowpass", 8000, 300, 1, 0, true); this.tone(48, 0.9, 0.45, "sine", 24);
    this.tone(1046.5 * (r >= 3 ? 2 : 1), 0.6, 0.06, "triangle", 0, 0.05, true);
  }
  gachaReveal(r) {
    const base = [523.3, 659.3, 784, 1046.5];
    if (r === 0) { this.tone(660, 0.15, 0.06, "triangle"); return; }
    if (r === 1) { [0, 1, 2].forEach(i => this.tone(base[i] * 1.5, 0.25, 0.07, "sine", 0, i * 0.06, true)); return; }
    if (r === 2) { [0, 1, 2, 3].forEach(i => this.tone(base[i] * 2, 0.4, 0.08, "triangle", 0, i * 0.07, true)); this.tone(2093, 0.8, 0.05, "sine", 0, 0.3, true); return; }
    // SSR: rising arpeggio + chord + boom
    [0, 1, 2, 3, 2, 3].forEach((k, i) => this.tone(base[k] * (i > 3 ? 4 : 2), 0.3, 0.09, "square", 0, i * 0.07, true));
    [1046.5, 1318.5, 1568, 2093].forEach(f => this.tone(f, 1.6, 0.06, "triangle", 0, 0.45, true));
    this.tone(55, 0.8, 0.4, "sine", 30, 0.42); this.noise(1.2, 0.3, "lowpass", 5000, 200, 1, 0.42, true);
  }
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
  humMute() { if (this.humNode) this.humNode.g.gain.setTargetAtTime(this.muted ? 0 : 0.05, this.ac.currentTime, 0.2); }
  padMute() { if (this.pad) this.pad.g.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ac.currentTime, 0.3); }
}
