/* SHATTER RUN // audio.js — all sound is made here, nothing is loaded.
   MUSIC: one song per world (progression, bass line, drums, hook, timbres), four intensity layers that follow the combo,
   a boss variation, a key lift in FEVER, and a filter the field events play with. Songs change on the bar, after a fill.
   SOUND EFFECTS: the breaking chimes are tuned to the chord that is playing, so smashing things plays along.
   Honours window.Casino.muted (site-wide mute). */
const st2 = (n) => Math.pow(2, n / 12);
/* chords are semitones from the root; bass/hook steps are 16ths. In a hook a digit is a chord tone (0-7, 4+ = octave up), "-" rests. */
const SONGS = {
  cyber: { root: 55, ch: [[0, 7, 12, 15], [-4, 3, 8, 12], [3, 10, 15, 19], [-2, 5, 10, 14]], kick: "x---x---x---x---", snare: "----x-------x--x", hat: "--x---x---x---x-", hat2: "x-xxx-xxx-xxx-xx", bass: "-xxx-xxx-xxx-xxx",
    hook: ["7--5--4-7--5--6-", "6--4--5-6--4--2-"], lead: "saw", stab: "x--x--x---x--x--", swing: 0 },
  aero: { root: 65.4, ch: [[0, 7, 12, 16], [7, 14, 19, 23], [9, 12, 16, 21], [5, 12, 17, 21]], kick: "x---x---x---x---", snare: "----x-------x---", hat: "--x---x---x---x-", hat2: "x-x-x-xxx-x-x-xx", bass: "x--x--x---x-x-x-",
    hook: ["4-6-7-6-4--5----", "6-5-4-5-7--6-4--"], lead: "pluck", stab: "--x--x----x--x--", swing: 0.1 },
  dream: { root: 65.4, ch: [[0, 7, 11, 16], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], kick: "x-----x---x-----", snare: "----x-------x---", hat: "--x-----x-----x-", hat2: "x-x-xxx-x-x-xxx-", bass: "x-----x-x-----x-",
    hook: ["7---6-5---4---6-", "5---4-6-7-------"], lead: "bell", stab: "x-------x-------", swing: 0.18 },
  pool: { root: 58.3, ch: [[0, 7, 10, 15], [0, 8, 12, 15], [-4, 3, 7, 12], [-2, 5, 8, 14]], kick: "x---x---x---x---", snare: "----x-------x-x-", hat: "--x---x---x--x--", hat2: "xxx-xxx-xxx-xxxx", bass: "x--x---x-x--x---",
    hook: ["--5---7---6--4--", "--4---5--6----7-"], lead: "drop", stab: "---x--x----x--x-", swing: 0.22 },
  vapor: { root: 55, ch: [[0, 7, 12, 16], [-3, 4, 9, 14], [-7, 0, 5, 9], [-5, 2, 7, 11]], kick: "x-------x-x-----", snare: "----X-------X---", hat: "x-x-x-x-x-x-x-x-", hat2: "x-xxx-x-x-xxx-xx", bass: "x-x-x-x-x-x-x-x-",
    hook: ["4---5-6-7-----6-", "5---4-----2-4---"], lead: "sax", stab: "x-----------x---", swing: 0.06 },
  back: { root: 49, ch: [[0, 7, 12, 13], [0, 6, 12, 15], [1, 8, 13, 17], [-1, 6, 11, 12]], kick: "x--x--x---x--x--", snare: "--------X-------", hat: "x---x---x---x---", hat2: "x-x-x-x-x-x-xxxx", bass: "x-----x---x-----",
    hook: ["7-------6-------", "------5-----4---"], lead: "ghost", stab: "----------x-----", swing: 0 },
};

export class Audio {
  constructor() { this.ac = null; this.level = 0; this.song = SONGS.cyber; this.bpm = 126; this.key = 0; this.tm = {}; this.chordNow = SONGS.cyber.ch[0]; this.rootNow = 55; this.combo = 0; }
  get muted() { return !!(window.Casino && window.Casino.muted); }
  ensure() {
    if (this.ac) return true;
    try {
      const ac = this.ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
      this.master = ac.createGain(); this.master.gain.value = this.muted ? 0 : 0.7; this.master.connect(comp); comp.connect(ac.destination);
      const n = ac.sampleRate, d = (this.noiseBuf = ac.createBuffer(1, n, n)).getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      // a small hall: two feedback delays, darkened
      this.wet = ac.createGain(); this.wet.gain.value = 0.3;
      for (const [t, f] of [[0.19, 0.42], [0.287, 0.36]]) { const dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(); dl.delayTime.value = t; fb.gain.value = f; lp.type = "lowpass"; lp.frequency.value = 2600; this.wet.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.master); }
      // music: instruments → duck (chords dip on every kick) → tone filter → bus
      this.bus = ac.createGain(); this.bus.gain.value = 0; this.filt = ac.createBiquadFilter(); this.filt.type = "lowpass"; this.filt.frequency.value = 18000; this.filt.Q.value = 0.7;
      this.duck = ac.createGain(); this.duck.connect(this.filt); this.filt.connect(this.bus); this.bus.connect(this.master); this.mwet = ac.createGain(); this.mwet.gain.value = 0.5; this.filt.connect(this.mwet); this.mSend = ac.createGain(); this.mSend.gain.value = 1; this.mSend.connect(this.wet);
      return true;
    } catch (e) { return false; }
  }
  resume() { this.ensure(); if (this.ac && this.ac.state === "suspended") this.ac.resume(); }
  applyMute() { if (this.ac) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ac.currentTime, 0.05); }

  tone(f, dur, vol, type, to, when, send, dest) {
    if (this.muted || !this.ac || !isFinite(f + dur + vol)) return;
    const ac = this.ac, t = ac.currentTime + (when || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); if (send) g.connect(this.wet); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol, type, f0, f1, q, when, send) {
    if (this.muted || !this.ac) return;
    const ac = this.ac, t = ac.currentTime + (when || 0), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = this.noiseBuf; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur); f.Q.value = q || 1;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(f); f.connect(g); g.connect(this.master); if (send) g.connect(this.wet); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.02);
  }
  /** at most one of `id` every `gap` seconds: hundreds of things break per second, ears want a dozen */
  lim(id, gap) { if (!this.ac) return false; const t = this.ac.currentTime; if (this.tm[id] > t) return false; this.tm[id] = t + gap; return true; }
  /** n-th step up the chord that is playing now (climbs three octaves, then stays near the top) */
  note(n) { const c = this.chordNow, L = c.length, k = n < L * 3 ? n : L * 2 + n % L; return this.rootNow * st2(c[k % L] + 12 * Math.floor(k / L)) * 4; }

  /* ---- breaking ---- */
  smash(combo, size) {
    if (this.lim("chime", 0.045)) { const f = this.note(Math.floor(combo / 3) % 12); this.tone(f, 0.2, 0.055, "triangle", 0, 0, true); this.tone(f * 2, 0.1, 0.022, "sine", 0, 0.01, true); }
    if (this.lim("glass", 0.07)) { const s = size || 0.4; this.noise(0.16 + s * 0.22, 0.2 + s * 0.16, "highpass", 3600 + Math.random() * 1400, 1500, 0.7, 0, true); for (let i = 0; i < 3; i++) this.tone(2600 + Math.random() * 3800, 0.05 + Math.random() * 0.09, 0.026, "sine", 0, Math.random() * 0.14, true); this.tone(150 + Math.random() * 50, 0.1, 0.12, "triangle", 60); }
  }
  crack() { if (this.lim("crack", 0.06)) { this.noise(0.07, 0.16, "highpass", 4200, 2600, 1.2, 0, true); this.tone(420 + Math.random() * 120, 0.07, 0.07, "triangle", 200); } }
  clang() { if (this.lim("clang", 0.09)) { this.tone(700 + Math.random() * 160, 0.16, 0.06, "square", 340, 0, true); this.tone(1500, 0.08, 0.04, "sine", 1100, 0, true); } }
  throw() { if (this.lim("throw", 0.07)) { this.noise(0.08, 0.06, "bandpass", 1300, 3000, 0.9); this.tone(230, 0.05, 0.03, "triangle", 120); } }
  /** a structure comes down: a run up the chord as long as the collapse, a boom underneath */
  collapse(n) { const k = Math.min(14, 4 + (n >> 2)); for (let i = 0; i < k; i++) this.tone(this.note(i), 0.3, 0.05, i % 2 ? "square" : "triangle", 0, i * 0.032, true); this.noise(0.7, 0.4, "lowpass", 3200, 90, 1, 0, true); this.tone(82, 0.5, 0.4, "sine", 34); }
  boom(s) { if (this.lim("boom", 0.09)) { this.noise(0.45 + s * 0.3, 0.3 + s * 0.2, "lowpass", 2400, 70, 1.1, 0, true); this.tone(72, 0.4, 0.3, "sine", 30); } }
  zap() { if (this.lim("zap", 0.1)) { this.noise(0.12, 0.14, "bandpass", 5200, 1600, 3, 0, true); this.tone(1800, 0.1, 0.03, "sawtooth", 300, 0, true); } }
  xp(k) { if (this.lim("xp", 0.05)) this.tone(900 + k * 1500, 0.05, 0.022, "sine", 0, 0, true); }
  shot(id) { if (!this.lim("s" + id, 0.12)) return; if (id === "home") this.noise(0.35, 0.1, "bandpass", 700, 3200, 1.6, 0, true); else if (id === "wave") { this.noise(0.4, 0.13, "bandpass", 400, 1500, 1, 0, true); this.tone(140, 0.3, 0.1, "sine", 70); } else if (id === "laser") { this.tone(330, 0.7, 0.05, "sawtooth", 300, 0, true); this.tone(660, 0.7, 0.035, "square", 640, 0, true); this.noise(0.6, 0.07, "bandpass", 3000, 4200, 4); } else if (id === "flak") { this.noise(0.3, 0.16, "highpass", 2500, 6000, 1, 0, true); this.tone(this.note(5), 0.3, 0.05, "triangle", 0, 0, true); } }
  gold() { if (this.lim("gold", 0.07)) [0, 1].forEach(i => this.tone(this.note(7 + i * 2), 0.18, 0.05, "square", 0, i * 0.05, true)); }
  hit() { this.noise(0.5, 0.55, "lowpass", 2200, 180, 1.5, 0, true); this.tone(78, 0.45, 0.35, "sawtooth", 34); this.dip(500, 0.5); }
  guard() { this.tone(980, 0.35, 0.08, "sine", 1400, 0, true); this.noise(0.2, 0.15, "highpass", 5000, 8000, 1, 0, true); }
  heal() { [0, 2, 4].forEach((k, i) => this.tone(this.note(3 + k), 0.3, 0.06, "sine", 0, i * 0.06, true)); }
  orb() { if (this.lim("orb", 0.15)) { this.tone(300, 0.25, 0.06, "square", 130, 0, true); } }
  dead() { this.noise(1.5, 0.5, "lowpass", 1600, 80, 1.4, 0, true); [12, 8, 3, 0].forEach((s, i) => this.tone(220 * st2(s), 0.8, 0.12, "triangle", 200 * st2(s) * 0.7, i * 0.2, true)); }
  praise(lv) { const L = Math.min(5, lv || 0); for (let i = 0; i < 5; i++) this.tone(this.note(2 + i + (L >> 1)), 0.4, 0.055, i % 2 ? "square" : "triangle", 0, i * 0.05, true); this.noise(0.5, 0.14, "highpass", 5000, 9000, 0.6, 0.05, true); }
  feverOn() { this.noise(1, 0.4, "bandpass", 300, 8000, 1.2, 0, true); for (let i = 0; i < 10; i++) this.tone(this.note(i), 0.45, 0.055, "sawtooth", 0, 0.1 + i * 0.045, true); this.tone(55, 0.9, 0.35, "sine", 110); }
  feverEnd() { this.noise(1.2, 0.5, "lowpass", 9000, 80, 1, 0, true); this.tone(60, 1, 0.5, "sine", 26); }
  warn() { for (let i = 0; i < 4; i++) { this.tone(466, 0.2, 0.07, "square", 440, i * 0.4, true); this.tone(622, 0.2, 0.05, "sawtooth", 587, i * 0.4 + 0.2, true); } this.tone(41, 1.6, 0.35, "sawtooth", 36); }
  gate() { for (let i = 0; i < 7; i++) this.tone(this.note(i), 0.5, 0.05, "sine", 0, i * 0.06, true); this.noise(1.1, 0.16, "bandpass", 600, 7000, 0.8, 0, true); }
  tick() { this.tone(1500, 0.04, 0.035, "square", 1000); }
  /* ---- level-up and summon ---- */
  levelUp() { [0, 2, 3, 5].forEach((k, i) => this.tone(this.note(k + 2), 0.35, 0.065, "square", 0, i * 0.06, true)); this.noise(0.5, 0.12, "highpass", 3000, 9000, 0.8, 0, true); }
  card(r) { if (r < 1) { this.tone(660, 0.1, 0.045, "triangle", 0, 0, true); return; } const n = r === 1 ? 4 : r === 2 ? 8 : 12; for (let i = 0; i < n; i++) this.tone(this.note(i + r), 0.35, 0.05, r > 1 ? "square" : "triangle", 0, i * 0.045, true); if (r > 1) { this.tone(52, 0.8, 0.4, "sine", 28); this.noise(1, 0.26, "lowpass", 7000, 200, 1, 0, true); } }
  pick(r) { this.tone(this.note(4), 0.25, 0.08, "triangle", 0, 0, true); this.tone(this.note(6), 0.4, 0.07, "sine", 0, 0.07, true); if (r) this.card(r - 1); this.noise(0.25, 0.14, "highpass", 2500, 7000, 1); }
  charge(k) { this.tone(110 * (1 + k * 0.5), 0.9, 0.06, "sawtooth", 330 * (1 + k * 0.5), 0, true); this.noise(0.9, 0.1, "bandpass", 400, 5000, 3, 0, true); }
  gem(k, up) { this.noise(0.16, 0.3, "highpass", 3000, 1500, 1, 0, true); this.tone(200 + k * 60, 0.14, 0.2, "triangle", 80); this.tone(this.note(4 + k * 2), 0.4, 0.07, "sine", 0, 0.02, true); if (up) { for (let i = 0; i < 6; i++) this.tone(this.note(3 + k + i), 0.3, 0.06, "square", 0, i * 0.04, true); this.tone(70, 0.4, 0.3, "sine", 36); } }
  burst(r) { this.noise(1.4, 0.6, "lowpass", 9000, 120, 1, 0, true); this.tone(46, 1.2, 0.5, "sine", 22); for (let i = 0; i < 6 + r * 3; i++) this.tone(this.note(i), 0.9, 0.045, "triangle", 0, 0.04 + i * 0.03, true); }
  /** the drum roll before a big card */
  tease() { for (let i = 0; i < 12; i++) this.noise(0.05, 0.08 + i * 0.012, "bandpass", 1800, 1400, 1, i * 0.055); this.tone(130, 0.7, 0.07, "sawtooth", 520, 0, true); }

  /* ================= music ================= */
  play(theme, bpm) { if (!this.ensure()) return; this.set(theme, bpm, true); this.bus.gain.cancelScheduledValues(this.ac.currentTime); this.bus.gain.setTargetAtTime(0.62, this.ac.currentTime, 0.25); if (this.seq) return; this.step = 0; this.nextT = this.ac.currentTime + 0.08; this.seq = setInterval(() => this.sched(), 25); }
  stop() { if (!this.seq) return; this.bus.gain.setTargetAtTime(0, this.ac.currentTime, 0.3); clearInterval(this.seq); this.seq = 0; }
  /** next song: takes over on a bar line, after a one-bar fill (now = immediately) */
  set(theme, bpm, now) { const s = { song: SONGS[theme] || SONGS.cyber, bpm, theme }; if (now || !this.seq) { this.song = s.song; this.bpm = bpm; this.theme = theme; this.next = null; this.barN = 0; } else this.next = s; }
  /** where the music is: intensity 0–3, boss on/off */
  mood(level, boss) { this.level = level; this.boss = boss; }
  /** field events and menus colour the whole song: 18000 open … 250 = heard through a wall */
  tint(hz, time) { if (this.ac && this.filt && this.tintHz !== hz) { this.tintHz = hz; this.filt.frequency.cancelScheduledValues(this.ac.currentTime); this.filt.frequency.setTargetAtTime(hz, this.ac.currentTime, time || 0.35); } }
  dip(hz, sec) { if (!this.ac || !this.filt) return; const t = this.ac.currentTime, back = this.tintHz || 18000; this.filt.frequency.cancelScheduledValues(t); this.filt.frequency.setValueAtTime(Math.min(hz, back), t); this.filt.frequency.exponentialRampToValueAtTime(back, t + sec); }
  sched() {
    const ac = this.ac; if (!ac) return; if (this.nextT < ac.currentTime - 0.5) this.nextT = ac.currentTime + 0.05;   // came back from a background tab
    while (this.nextT < ac.currentTime + 0.13) {
      const s = this.step % 16; if (s === 0) { if (this.fill) { this.fill = false; if (this.next) { const N = this.next; this.song = N.song; this.bpm = N.bpm; this.theme = N.theme; this.next = null; this.barN = 0; this.crash = true; } } else if (this.next) this.fill = true; this.barN = (this.barN || 0) + (this.step ? 1 : 0); }
      const spb = 60 / (this.bpm * (this.boss ? 1.06 : 1)) / 4, sw = s % 2 ? this.song.swing * spb : 0;
      if (!this.muted) this.beat(s, this.nextT + sw, spb); if (s % 4 === 0) this.beatT = this.nextT;
      this.nextT += spb; this.step++;
    }
  }
  env(node, t, vol, dur, dest, wet, atk) { const g = this.ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (atk || 0.004)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); node.connect(g); g.connect(dest || this.filt); if (wet) g.connect(this.mSend); return g; }
  osc(type, f, t, dur, vol, o) {
    o = o || {}; const n = this.ac.createOscillator(); n.type = type; n.frequency.setValueAtTime(f * (o.from || 1), t); if (o.from) n.frequency.exponentialRampToValueAtTime(f, t + (o.glide || 0.03)); if (o.to) n.frequency.exponentialRampToValueAtTime(o.to, t + dur); if (o.det) n.detune.value = o.det;
    let out = n; if (o.cut) { const l = this.ac.createBiquadFilter(); l.type = "lowpass"; l.Q.value = o.q || 1; l.frequency.setValueAtTime(o.cut, t); l.frequency.exponentialRampToValueAtTime(o.cut2 || o.cut, t + dur); n.connect(l); out = l; }
    this.env(out, t, vol, dur, o.dest, o.wet, o.atk); n.start(t); n.stop(t + dur + 0.03);
  }
  nz(type, f, t, dur, vol, wet, q) { const n = this.ac.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; const l = this.ac.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q || 0.8; n.connect(l); this.env(l, t, vol, dur, null, wet); n.start(t, Math.random() * 0.9); n.stop(t + dur + 0.03); }
  lead(kind, f, t, v, len) {
    const D = this.duck;
    switch (kind) {
      case "pluck": this.osc("triangle", f, t, 0.28, v * 1.2, { wet: 1 }); this.osc("sine", f * 4, t, 0.06, v * 0.4); break;
      case "bell": this.osc("sine", f, t, 1.1, v * 1.2, { wet: 1 }); this.osc("sine", f * 2.76, t, 0.35, v * 0.3, { wet: 1 }); this.osc("triangle", f * 2, t, 0.5, v * 0.3); break;
      case "drop": this.osc("sine", f, t, 0.3, v * 1.4, { wet: 1, from: 1.6, glide: 0.05 }); this.osc("sine", f * 2, t, 0.1, v * 0.5, { wet: 1 }); break;
      case "sax": this.osc("sawtooth", f, t, 0.5, v * 0.8, { wet: 1, from: 0.94, glide: 0.07, cut: 1600, cut2: 700, q: 3, atk: 0.03 }); this.osc("sawtooth", f, t, 0.5, v * 0.6, { det: 11, cut: 1500, cut2: 600, atk: 0.03 }); break;
      case "ghost": this.osc("sine", f * 0.997, t, 1.6, v, { wet: 1, atk: 0.2, to: f * 0.96 }); this.osc("sine", f * 1.006, t, 1.4, v * 0.7, { wet: 1, atk: 0.25 }); break;
      default: for (const d of [-9, 0, 9]) this.osc("sawtooth", f, t, 0.24, v * 0.5, { det: d, cut: 3800, cut2: 900, wet: d === 0, dest: D });
    }
  }
  beat(s, t, spb) {
    const S = this.song, L = this.level, B = this.boss, bar = this.barN || 0, fever = L >= 3;
    const lift = fever ? 2 : 0, ch = B ? [[0, 7, 12, 15], [0, 7, 12, 15], [1, 8, 13, 17], [1, 8, 13, 16]][bar % 4] : S.ch[bar % S.ch.length], root = S.root * st2(lift);
    this.chordNow = ch; this.rootNow = root; const N = (k, o) => root * st2(ch[((k % 4) + 4) % 4] + 12 * Math.floor(k / 4)) * (o || 1);
    if (this.crash && s === 0) { this.crash = false; this.nz("highpass", 5000, t, 1.8, 0.2, 1); this.osc("sine", 40, t, 0.9, 0.5, { from: 3, glide: 0.1 }); }
    if (this.fill) {   // the bar before a new song: roll + riser
      if (s >= 8 || s % 4 === 0) this.nz("bandpass", 1500 + s * 90, t, 0.09, 0.1 + s * 0.012, 0, 0.9);
      if (s === 0) { const n = this.ac.createBufferSource(); n.buffer = this.noiseBuf; n.loop = true; const f = this.ac.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.5; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(8000, t + spb * 16); n.connect(f); this.env(f, t, 0.16, spb * 16, null, 1, spb * 14); n.start(t); n.stop(t + spb * 16.5); }
    }
    const dur = spb * 16, D = this.duck;
    // chords: a pad every bar, stabs once it moves
    if (s === 0) for (let k = 0; k < 4; k++) { const f = N(k, k < 1 ? 2 : 1) * 2; this.osc(S.lead === "bell" || S.lead === "ghost" ? "triangle" : "sawtooth", f, t, dur * 1.05, S.lead === "ghost" ? 0.035 : 0.028, { det: (k - 1.5) * 7, cut: 500 + L * 420, cut2: 380 + L * 200, atk: 0.12, dest: D, wet: k === 3 }); }
    if (L >= 1 && S.stab[s] === "x") for (let k = 1; k < 4; k++) this.osc(S.lead === "drop" ? "triangle" : "sawtooth", N(k, 4), t, 0.16, 0.026, { cut: 1500 + L * 700, cut2: 400, q: 2, dest: D, wet: 1 });
    // drums
    const kick = B ? "x--xx---x--xx-x-"[s] === "x" : L >= 1 ? S.kick[s] === "x" || (fever && s % 4 === 0) : s === 0 || s === 8;
    if (kick && !(this.fill && s >= 12)) { this.osc("sine", 46, t, 0.2, L >= 1 || B ? 0.62 : 0.4, { from: 3.6, glide: 0.045 }); this.nz("highpass", 3000, t, 0.012, 0.12); const g = D.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.35, t); g.linearRampToValueAtTime(1, t + spb * 3); }
    if ((L >= 1 || B) && /x/i.test(S.snare[s])) { const big = S.snare[s] === "X"; this.nz("bandpass", big ? 1500 : 2100, t, big ? 0.3 : 0.13, big ? 0.34 : 0.24, 1, 0.7); this.osc("triangle", 195, t, 0.09, 0.14, { to: 130 }); }
    if (S.hat[s] === "x") this.nz("highpass", L >= 2 ? 7500 : 9000, t, L >= 2 ? 0.1 : 0.04, L >= 1 ? 0.085 : 0.045);
    if (L >= 2 && S.hat2[s] === "x") this.nz("highpass", 10000, t, 0.03, s % 4 === 0 ? 0.055 : 0.038);
    // bass
    if (L >= 1 || B) { const p = B ? "x-xxx-xxx-xxx-xx" : S.bass; if (p[s] === "x") { const oct = s % 8 === 6 ? 2 : 1, f = root * st2(ch[0]) * oct; this.osc(S.lead === "drop" || S.lead === "bell" ? "triangle" : "sawtooth", f, t, spb * 1.6, S.lead === "bell" ? 0.26 : 0.17, { cut: 420 + L * 330, cut2: 130, q: 4 }); this.osc("sine", f, t, spb * 1.5, 0.2); } }
    // hook: hinted at when calm, sung when it is going well
    const h = S.hook[(bar >> 1) % S.hook.length][s]; if (h !== "-" && (L >= 1 ? true : bar % 4 < 2)) this.lead(S.lead, N(+h, 4), t, L >= 2 ? 0.085 : 0.055, spb * 2);
    if (fever) { this.osc("square", N([0, 2, 1, 3, 4, 3, 5, 6][s % 8], 8), t, 0.08, 0.026, { cut: 5000, dest: D, wet: s % 4 === 0 }); if (s === 0 && bar % 2 === 0) this.nz("highpass", 5500, t, 0.9, 0.1, 1); }
    if (B && s % 8 === 0) this.osc("sawtooth", root * 8 * st2(s ? 1 : 0), t, spb * 5, 0.035, { cut: 1800, cut2: 500, wet: 1, atk: 0.04 });
    if (this.theme === "back" && s === 0) { this.osc("sawtooth", 60, t, dur, 0.018, { cut: 380 }); if (Math.random() < 0.3) this.nz("bandpass", 3000, t + Math.random() * dur, 0.03, 0.06, 1, 6); }
  }
}
