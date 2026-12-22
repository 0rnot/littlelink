/* SHATTER RUN // audio.js — the band, the room they play in, and everything that breaks.
   Every sound is a recording of a real thing (bank.js), the scores are in songs.js. One world is one band: a change of mood
   is players joining or leaving on the beat, FREE FOR ALL and the last frame jump the tune to its loud part.
   In a score @ is the chord of the bar and %0+2 its first and third notes.
   Panes that break play the chord of the moment, on the beat, climbing for as long as you keep going. */
import { BANK } from "./bank.js?v=52";
import { SONGS } from "./songs.js?v=52";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a), AHEAD = 0.14;
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, midi = (s) => 12 * (+s.slice(-1) + 1) + PC[s[0]] + (s[1] === "#" ? 1 : 0);
const url = (b) => new URL("../../assets/game/snd/" + b + ".mp3?v=52", import.meta.url).href;

/* attack, release, 1 = as long as it is written (blown, bowed, damped) / 0 = rings until it is over (struck, plucked) */
const ENV = { bass: [0.002, 0.09, 1], piano: [0.001, 0.2, 1], tpt: [0.02, 0.24, 1], str: [0.12, 0.5, 1], mar: [0.001, 0, 0], fl: [0.03, 0.28, 1], harp: [0.001, 0, 0], glo: [0.001, 0, 0], kal: [0.001, 0, 0], oca: [0.03, 0.26, 1], trm: [0.07, 0.25, 1], vib: [0.002, 0.7, 1], wine: [0.35, 0.8, 1], sax: [0.014, 0.22, 1], ep: [0.002, 0.18, 1], ebs: [0.002, 0.07, 1], egt: [0.001, 0.1, 1], gtr: [0.001, 0.25, 1], brs: [0.002, 0, 0], tbn: [0.002, 0, 0], org: [0.02, 0.12, 1], piz: [0.001, 0, 0], xyl: [0.001, 0, 0], cla: [0.02, 0.2, 1], tim: [0.001, 0, 0], vln: [0.03, 0.28, 1], spi: [0.001, 0, 0], hmc: [0.03, 0.18, 1] };
/* a soloist leans back a little, the snare too */
const LAG = { tpt: 0.024, sax: 0.02, snare: 0.007, cla: 0.008, vln: 0.006 };
/* one breath, one bow: these join notes that touch. The rest of them are never quite on the grid either */
const JOIN = { tpt: 1, fl: 1, oca: 1, sax: 1, cla: 1, vln: 1, hmc: 1 }, LOOSE = { fl: 0.016, egt: 0.01, gtr: 0.011, brs: 0.01, tbn: 0.01, piano: 0.009, sax: 0.012, tpt: 0.014, vln: 0.012, cla: 0.012 };
/* how loud the whole band is */
const VOL = { calm: 0.52, walk: 0.5, free: 1.08, hush: 0.6, land: 1.05, after: 0.72, shop: 0.6, rest: 1 };
/* where in a bar a quiet change may fall */
const CUT = { 16: [0, 8], 12: [0], 14: [0, 8], 20: [0, 12] };

/* what each band plays for a STRIKE: [instrument, steps up the chord, starts at, last note lasts, speed]. / = slide up */
const LICK = [
  [["piano", "0 1 2 3 4", 0, 1, 1], ["tpt", "5/", 5, 9, 1], ["str", "1+2+4", 5, 11, 1], ["piano", "0+3+5", 5, 9, 1]],
  [["harp", "0 1 2 3 4 5 6 7 8", 0, 1, 0.5], ["fl", "4 5 7", 4, 9, 1], ["gtr", "2+3+4 2+3+4 3+4+5", 4, 4, 1]],
  [["glo", "0 2 1 3 2 4 6", 0, 6, 0.75], ["kal", "0 1 2 3", 0, 6, 1.5], ["oca", "4/", 6, 9, 1]],
  [["mar", "0 1 2 3 4 5 6 7", 0, 1, 0.75], ["vib", "2+4+6", 6, 12, 1], ["vib", "3 5 7", 7, 10, 1.5]],
  [["ep", "0 1 2 3", 0, 1, 1], ["brs", "2+3 . 3+4 . . 4+5", 0, 3, 1], ["sax", "5/", 5, 9, 1]],
  [["xyl", "0 1 2 3 4 5 6 7 8", 0, 2, 0.6], ["piz", "1+2 . . 2+3 . 3+4", 0, 2, 1], ["cla", "5", 5, 6, 1]],
  [["spi", "0 1 2 3 4 5 6", 0, 1, 0.5], ["vln", "5 6 7/", 3, 9, 1], ["piano", "0+2+3 . 1+3+4", 3, 9, 1]],
];

/** scores → events */
function read(S) {
  if (S.T) return; const ch = {}; for (const k in S.ch) ch[k] = S.ch[k].split(" ").map(midi); S.C = S.prog.map(k => ch[k]);
  S.T = S.tr.map(k => ({ i: k.i, at: k.at, from: k.from || 0, each: k.each || 1, f: k.f || 0, up: k.up || 0, bars: k.p.split("|").map(b => {
    const E = []; let s = 0, d = 1; for (const w of b.trim().split(/\s+/)) { const m = /^(@\w*|\.|[^:!?'~/<]+)(?::(\d+))?([!?'~/<]*)$/.exec(w), c = m[1][0]; if (m[2]) d = +m[2]; if (c !== ".") E.push({ s, d, n: m[1] === "@" ? 1 : c === "@" ? ch[m[1].slice(1)] : c === "%" ? m[1].slice(1).split("+").map(Number) : m[1].split("+").map(midi), c: m[1] === "@" ? 1 : c === "%" ? 2 : 0, v: m[3].includes("!") ? 1.3 : m[3].includes("?") ? 0.62 : 1, q: m[3].includes("'"), r: m[3].includes("~"), u: m[3].includes("/"), w: m[3].includes("<") }); s += d; } return E; }) }));
  S.D = S.dr.map(k => ({ at: k.at, L: Object.keys(k).filter(i => i !== "at").map(i => [i, k[i].split("|").map(b => b.trim())]) }));
}

/** an empty room: the first walls, then a tail whose top end dies first */
function room(ac, [sec, hz]) {
  const r = ac.sampleRate, n = (sec * r) | 0, b = ac.createBuffer(2, n, r), hi = 1 - Math.exp(-6.283 * hz / r), lo = 1 - Math.exp(-6.283 * hz * 0.22 / r), dl = Math.exp(-5.6 / n), dh = Math.exp(-10 / n), up = 0.01 * r;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let a = 0, q = 0, el = 1.5, eh = 1; for (let i = 0; i < n; i++) { a += (Math.random() * 2 - 1 - a) * hi; q += (a - q) * lo; d[i] = (q * el + (a - q) * eh) * (i < up ? i / up : 1); el *= dl; eh *= dh; } for (let k = 0; k < 6; k++) d[((0.007 + 0.045 * Math.random()) * r) | 0] += (k & 1 ? -0.8 : 0.8) * (1 - k * 0.12) * hi; }
  return b;
}

class Band {
  constructor(A, wi, t, o) {
    const ac = A.ac, S = this.S = SONGS[wi]; read(S); this.A = A; this.wi = wi; this.sd = 15 / S.bpm / (o.tempo || 1); this.key = o.key || 0; this.t0 = t; this.n = 0; this.b0 = 0; this.lo = 0; this.m = "rest"; this.plan = { t, m: o.mood || "calm", b: 0, lo: 0 }; this.live = []; this.ch = {}; this.st = {}; this.over = false; this.rr = {}; this.lately = {}; this.k = 1;
    this.u = [this.sd, this.sd / 2, this.sd * 2 / 3].sort((a, b) => Math.abs(a - 0.095) - Math.abs(b - 0.095))[0];
    const G = this.G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, F = (type, f, to) => { const q = ac.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = 0.5; q.connect(to); return q; };
    /* dry and echo go through the same filters: a door, a cheap radio */
    this.rev = ac.createConvolver(); if (!S.ir || S.ir.sampleRate !== ac.sampleRate) S.ir = room(ac, S.room); this.rev.buffer = S.ir; this.rev.connect(this.ro = G(1, A.master)); this.bus = [A.master, this.rev].map((to) => { const dk = G(1, to), v = G(0, dk), eq = F("peaking", 1700, v), hp = F("highpass", 20, eq), lp = F("lowpass", S.lp, hp); let i = lp; if (S.wow) { const d = ac.createDelay(0.05); d.delayTime.value = 0.012; d.connect(lp); i = d; } return { i, lp, hp, eq, v, dk }; });
    if (S.wow) for (const [f, a] of [[0.55, 0.0013], [5.3, 0.00007]]) { const l = ac.createOscillator(), g = G(a * S.wow); l.frequency.value = f; l.connect(g); for (const b of this.bus) g.connect(b.i.delayTime); l.start(t); this.live.push([l, 1e9, 0]); }
    this.T = S.T.map(k => ({ ...k, g: G(0, k.f ? F("lowpass", k.f, this.chan(k.i)) : this.chan(k.i)), v: 0 }));
  }
  /** an instrument's place on the stage. sting: past the filters, for the licks */
  chan(i, sting) { const Q = sting ? this.st : this.ch; let c = Q[i]; if (!c) { const [g, p, s] = this.S.mix[i] || [0.4, 0, 0.2], pn = this.A.ac.createStereoPanner(); c = Q[i] = this.G(g); pn.pan.value = p; c.connect(pn); pn.connect(sting ? this.A.master : this.bus[0].i); c.connect(this.G(s * (this.S.wet || 1), sting ? this.rev : this.bus[1].i)); } return c; }
  bar(i) { const L = this.S.C.length; return this.lo + (this.b0 - this.lo + i) % (L - this.lo); }
  chord(t) { return this.S.C[this.bar(Math.max(0, Math.floor((t - this.t0) / this.sd / this.S.steps + 1e-6)))]; }
  /** the chord of that moment, spread over the keyboard from lo to hi */
  ladder(t, lo, hi) { const C = this.chord(t), L = new Set(); for (let o = -36; o <= 48; o += 12) for (const m of C) if (m + o >= lo && m + o <= hi) L.add(m + o); return [...L].sort((a, b) => a - b); }
  tone(t, lp, hp, v, wet, tc) { this.bus.forEach((b, i) => { for (const [p, x] of [[b.lp.frequency, lp], [b.hp.frequency, hp], [b.v.gain, v * (i ? wet : 1)]]) { p.cancelScheduledValues(t); p.setTargetAtTime(x, t, tc); } }); }
  /** the sound of the mood it is in. When everything is flying the band leaves the middle to the glass */
  dress(t, tc) { const S = this.S, m = this.m, room = m === "free" ? -6 : m === "land" ? -3 : 0; for (const b of this.bus) b.eq.gain.setTargetAtTime(room, t, 0.08); this.A.fx.gain.setTargetAtTime(m === "free" ? 0.95 : m === "land" ? 0.62 : 0.4, t, 0.05); if (this.shut) this.tone(t, 520, 60, 0.5, 0.9, tc); else if (this.low) this.tone(t, 620, 30, 0.34, 1, tc); else if (m === "shop") this.tone(t, 3000, 380, VOL.shop * (S.lv || 1) * this.k, 0.22, tc); else this.tone(t, S.lp, 20, VOL[m] * (m === "walk" ? S.lv || 1 : m === "free" ? S.lf || 1 : 1) * this.k, 1, tc); }
  mood(m, now) {
    if (this.over) return; if (m === (this.plan ? this.plan.m : this.m)) return; const S = this.S, st = S.steps;
    if (m === "after") { this.rest(now, 2.1); this.plan = { t: now + 2.1, m, b: 0, lo: 0 }; return; }
    const jump = m === "free" || m === "land" || m === "hush"; if (this.plan && this.m === "rest") { this.plan.m = m; return; } let n = Math.max(this.n, Math.ceil((now - this.t0) / this.sd)); while (jump ? (n % st) % 4 : !CUT[st].includes(n % st)) n++;
    this.plan = { t: this.t0 + n * this.sd, m, b: m === "free" ? S.hook : jump ? 0 : null, lo: m === "free" ? S.hook : 0 };
  }
  /** everybody stops */
  rest(t, sec) { for (const k of this.T) { k.v = 0; k.g.gain.cancelScheduledValues(t); k.g.gain.setTargetAtTime(0, t, 0.03); } this.m = "rest"; }
  enter(P) {
    const t = P.t; this.m = P.m; this.plan = null; if (P.b != null) { this.t0 = t; this.n = 0; this.b0 = P.b; this.lo = P.lo; } else if (this.lo) { const st = this.S.steps, i = Math.floor(this.n / st); this.b0 = this.bar(i); this.t0 += i * st * this.sd; this.n -= i * st; this.lo = 0; }
    for (const k of this.T) { const v = k.at[P.m] || 0; if (v !== k.v) { k.v = v; k.g.gain.cancelScheduledValues(t); k.g.gain.setTargetAtTime(v, t, v ? 0.01 : P.m === "hush" ? 0.3 : 0.08); } } this.dress(t, P.m === "shop" ? 0.12 : P.m === "hush" ? 0.4 : 0.05);
  }
  /** write everything that happens before `until` */
  pump(until) {
    if (this.over) return; const S = this.S, st = S.steps;
    for (;;) {
      const t = this.t0 + this.n * this.sd; if (this.plan && t >= this.plan.t - 1e-4) { if (this.plan.t >= until) return; this.enter(this.plan); continue; } if (t >= until) return;
      if (this.m !== "rest") { const s = this.n % st, b = this.bar(Math.floor(this.n / st)); this.step(b, s, t + (s & 1 ? S.sw * this.sd : 0)); } this.n++;
    }
  }
  step(b, s, t) {
    const sd = this.sd, m = this.m, now = this.t0 + this.n * sd, beat = s & 1 ? 0.86 : s & 3 ? 0.95 : 1.04;
    for (const k of this.T) if (k.v) for (const e of k.bars[(Math.floor(b / k.each) + k.from) % k.bars.length]) if (e.s === s) {
      const C = this.S.C[b], N = e.c === 1 ? C : e.c ? e.n.map(q => C[q % C.length] + 12 * Math.floor(q / C.length)) : e.n, solo = JOIN[k.i] && N.length < 2, x0 = N[0], gap = Math.abs(x0 - (k.last || 0)), on = solo && Math.abs((k.end || 0) - now) < 0.01 && gap && gap < 10 && !e.u, h = LOOSE[k.i] || 0.005;
      const d = e.d * sd * (e.q ? 0.42 : solo ? 1.02 : 0.96), a = t + (LAG[k.i] || 0) + (on ? 0 : rnd(-h, h) * 0.7), v = e.v * rnd(0.9, 1.06) * (e.v === 1 ? beat : 1) * (N.length > 2 ? 0.8 : 1) * (solo ? clamp(1 + (x0 - (k.mid = (k.mid || x0) * 0.8 + x0 * 0.2)) * 0.018, 0.82, 1.2) : 1);
      N.forEach((x, j) => this.note(k.g, k.i, x + k.up, a + (e.r ? j * 0.02 : j * rnd(0, 0.006)), d, N.length > 2 ? v * (j === N.length - 1 ? 1.12 : j ? 0.84 : 1) : v, e.u, on ? 1 : 0, e.w ? 1 : solo ? 2 : 0)); k.end = e.q ? 0 : now + e.d * sd; k.last = x0;
    }
    for (const D of this.S.D) { const v = D.at[m]; if (v) for (const [i, B] of D.L) { const c = B[b % B.length][s]; if (c !== ".") this.drum(i, t + (LAG[i] || 0) + rnd(0, 0.004), v * (c === "X" ? 1.25 : c === "o" ? 0.5 : c === "," ? 0.24 : 1) * rnd(0.86, 1.08), c); } }
  }
  /** one note: the nearest recording, moved to pitch. join = no new breath. shape 1 = grows all the way, 2 = swells and lets go, as a player would */
  note(to, i, m, t, d, v, slide, join, shape) {
    const A = this.A, ac = A.ac, W = A.where(i, this.S.bank); if (!W) return; m += this.key; let s = W.L[0]; for (const q of W.L) if (Math.abs(q[2] - m) < Math.abs(s[2] - m)) s = q; const seen = this.lately[i]; if (seen && seen[0] === s && t - seen[1] < 0.4) { const o = W.L.filter(q => q !== s && Math.abs(q[2] - m) < 5.2).sort((a, b) => Math.abs(a[2] - m) - Math.abs(b[2] - m))[0]; if (o) s = o; } this.lately[i] = [s, t]; const r = 2 ** ((m - s[2] + (this.S.cents || 0) / 100 + rnd(-0.035, 0.035)) / 12), [a0, rel, held] = ENV[i], a = join ? 0.05 : a0, lat = s[3] || 0, skip = join ? lat + 0.09 : Math.max(0, lat - 0.11), at = Math.max(join ? t - 0.02 : t - Math.min(lat, 0.11) * 0.85, ac.currentTime), full = (s[1] - skip) / r, len = held ? Math.min(d + rel, full) : full, src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = W.B.b; src.playbackRate.value = r; if (slide) { src.playbackRate.setValueAtTime(r * 0.945, at); src.playbackRate.exponentialRampToValueAtTime(r, at + 0.09); } g.gain.setValueAtTime(0, at); if (shape === 1) { g.gain.linearRampToValueAtTime(v * 0.25, at + a); g.gain.linearRampToValueAtTime(v * 1.5, at + d); } else if (shape && d > 0.4) { g.gain.linearRampToValueAtTime(v * 0.9, at + a); g.gain.linearRampToValueAtTime(v * 1.08, at + d * 0.4); g.gain.linearRampToValueAtTime(v * 0.82, at + Math.max(d * 0.41, d)); } else g.gain.linearRampToValueAtTime(v, at + a); if (held && d < full) g.gain.setTargetAtTime(0, at + Math.max(a, d), rel / 4); src.connect(g); g.connect(to); src.start(at, W.B.o + s[0] + skip, len * r + 0.02); this.keep(src, at + len, r);
  }
  drum(i, t, v, c) { const A = this.A, ac = A.ac, W = A.where(i, this.S.bank); if (!W) return; const n = W.L.length, s = W.L[c >= "a" && c <= "d" ? c.charCodeAt(0) - 97 : (this.rr[i] = ((this.rr[i] || 0) + 1) % n)] || W.L[0], src = ac.createBufferSource(), g = ac.createGain(), at = Math.max(t, ac.currentTime); src.buffer = W.B.b; src.playbackRate.value = rnd(0.985, 1.015); g.gain.value = v; src.connect(g); g.connect(this.chan(i)); src.start(at, W.B.o + s[0], s[1]); this.keep(src, at + s[1], 1); }
  keep(src, end, r) { const L = this.live; L.push([src, end, r]); if (L.length > 90) { const t = this.A.now(); this.live = L.filter(q => q[1] > t); } }
  /** next free place on a fine grid that fits the tune (about a tenth of a second) */
  slot(t) { const u = this.u; return this.t0 + Math.ceil((t - this.t0) / u - 1e-6) * u; }
  /** STRIKE: a phrase in this band's own voice, on the beat, on whatever chord is going by */
  lick(now, n, part) {
    const u = this.u, t0 = this.slot(now + 0.1), up = Math.min(3, n - 1); for (const [i, p, at, last, sp] of part || LICK[this.wi]) { const W = this.A.where(i, this.S.bank); if (!W) continue; const lo = Math.max(i === "tpt" || i === "vln" || i === "sax" ? 60 : 55, W.L[0][2] - 3), hi = Math.max(...W.L.map(q => q[2])) + 9, K = p.split(" "); K.forEach((w, k) => { if (w === ".") return; const t = t0 + (at + k * sp) * u, L = this.ladder(t, lo, hi), end = k === K.length - 1; for (const x of w.replace("/", "").split("+")) this.note(this.chan(i, 1), i, L[Math.min(L.length - 1, +x + up)], t + rnd(0, 0.005), (end ? last : sp * 1.4) * u, end ? 1.15 : 0.95, w.includes("/")); }); }
    if (n > 1) this.sdrum("crash", t0 + 5 * u, 1); if (n > 2) for (let k = 0; k < 4; k++) this.sdrum("clap", t0 + (5 + k * 1.5) * u, 0.9);
  }
  sdrum(i, t, v) { const keep = this.ch[i]; this.ch[i] = this.chan(i, 1); this.drum(i, t, v, "x"); this.ch[i] = keep; if (!keep) delete this.ch[i]; }
  duck(t, to, hold, back) { for (const b of this.bus) { const g = b.dk.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.012); g.setTargetAtTime(1, t + hold, back / 3); } }
  /** the record stops */
  halt(t) { if (this.over) return; this.over = true; for (const [s, e, r] of this.live) if (e > t && r) { const p = s.playbackRate; p.cancelScheduledValues(t); p.setValueAtTime(r, t); p.exponentialRampToValueAtTime(r * 0.05, t + 1.15); } this.bus.forEach(b => { b.v.gain.cancelScheduledValues(t); b.v.gain.setTargetAtTime(0, t + 0.5, 0.25); }); this.gone(t + 5); }
  bye(t, sec) { if (this.over) return; this.over = true; this.bus.forEach(b => { b.v.gain.cancelScheduledValues(t); b.v.gain.setTargetAtTime(0, t, sec / 3.5); }); this.gone(t + sec + 4); }
  /** let go of the nodes once nobody can hear them */
  gone(t) { if (this.A.clock == null) setTimeout(() => { for (const [s] of this.live) try { s.stop(); } catch (e) {} this.live.length = 0; this.ro.disconnect(); for (const b of this.bus) b.dk.disconnect(); }, Math.max(0, t - this.A.now()) * 1000); }
}

export class Audio {
  constructor() { this.ac = null; this.buf = {}; this.band = null; this.want = null; this.md = "calm"; this.on = false; this.clock = null; this.gate = {}; this.rr = {}; this.nv = 0; this.rk = 0; this.rt = 0; this.rs = 0; this.ck = 0; this.ct = 0; this.big = null; this.lap = 0; }
  get muted() { return !!(window.Casino && window.Casino.muted); }
  now() { return this.clock != null ? this.clock : this.ac.currentTime; }
  /* ---- recordings ---- */
  load(b) {
    const o = this.buf[b]; if (o) return o.b ? Promise.resolve(o) : o;
    return this.buf[b] = fetch(url(b)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a => new OfflineAudioContext(1, 1, 44100).decodeAudioData(a)).then(a => { const d = a.getChannelData(0); let i = 0; while (i < 20000 && Math.abs(d[i]) < 0.3) i++; return this.buf[b] = { b: a, o: i / a.sampleRate }; }).catch(() => { delete this.buf[b]; return null; });
  }
  where(i, banks) { for (const b of banks) if (BANK[b][i]) { const B = this.buf[b]; return B && B.b ? { B, L: BANK[b][i] } : null; } return null; }
  /** the next world's instruments, and forget the ones behind us */
  ahead(wi) { const keep = new Set(["sfx", ...SONGS[wi].bank, ...SONGS[(wi + 1) % 7].bank]); for (const b in this.buf) if (!keep.has(b) && this.buf[b].b) delete this.buf[b]; for (const b of keep) this.load(b); const S = SONGS[(wi + 1) % 7]; if (!S.ir) S.ir = room(this.ac, S.room); read(S); }
  /* ---- on, off ---- */
  wake() { this.on = true; for (const b of ["sfx", ...SONGS[0].bank]) this.load(b); if (this.ac) { this.ac.resume(); this.run(); } }
  stop() { this.on = false; clearInterval(this.tm); this.tm = 0; if (this.ac) this.ac.suspend(); }
  run() { if (!this.tm && this.clock == null) this.tm = setInterval(() => { if (this.band && this.ac.state === "running") this.band.pump(this.ac.currentTime + AHEAD); }, 25); }
  resume() { if (!this.ac) { try { this.build(new (window.AudioContext || window.webkitAudioContext)()); } catch (e) { return; } } if (this.ac.state !== "running" && this.on) this.ac.resume(); this.run(); if (this.want != null && !this.band) this.start(); }
  build(ac) {
    this.ac = ac; const c = ac.createDynamicsCompressor(), l = ac.createDynamicsCompressor(), g = this.out = ac.createGain(); c.threshold.value = -7; c.knee.value = 6; c.ratio.value = 2.5; c.attack.value = 0.01; c.release.value = 0.18; l.threshold.value = -3; l.knee.value = 0; l.ratio.value = 20; l.attack.value = 0.001; l.release.value = 0.09; g.gain.value = this.muted ? 0 : 0.95; this.master = ac.createGain(); this.master.connect(c); c.connect(l); l.connect(g); g.connect(ac.destination);
    /* hot = the few big moments, fx = everything that happens all the time. The gap between them is the point.
       Breaking glass goes through a shelf: the very top is what tires the ear */
    this.hot = ac.createGain(); this.hot.connect(this.master); this.fx = ac.createGain(); this.fx.gain.value = 0.45; this.fx.connect(this.master); const s = this.gls = ac.createBiquadFilter(); s.type = "highshelf"; s.frequency.value = 5200; s.gain.value = -5; s.connect(this.fx); const q = this.glh = ac.createBiquadFilter(); q.type = "highshelf"; q.frequency.value = 5200; q.gain.value = -5; q.connect(this.hot); this.send = ac.createGain();
  }
  applyMute() { if (this.ac) this.out.gain.setTargetAtTime(this.muted ? 0 : 0.95, this.ac.currentTime, 0.04); }
  /* ---- the band ---- */
  play(wi, m, lap) {
    clearTimeout(this.back); this.md = m; this.want = wi; this.lap = lap || 0; if (!this.ac) return; const B = this.band;
    if (B && !B.over && B.wi === wi) { if (B.shut) { B.shut = false; B.dress(this.now(), 0.09); } B.mood(m, this.now()); return; } this.start();
  }
  start(shut) {
    const wi = this.want, S = SONGS[wi], go = () => { if (this.want !== wi || !this.ac || (this.band && !this.band.over && this.band.wi === wi)) return; const t = this.now(); if (this.band) this.band.bye(t, shut ? 0.5 : 1.1); this.set(new Band(this, wi, t + (shut ? 0.45 : 0.1), { mood: this.md, tempo: 1 + this.lap * 0.05, key: Math.min(4, this.lap) }), shut); clearTimeout(this.pre); if (this.clock == null) this.pre = setTimeout(() => this.ahead(wi), 2500); };
    if (S.bank.every(b => this.buf[b] && this.buf[b].b)) go(); else Promise.all(S.bank.map(b => this.load(b))).then(go);
  }
  set(B, shut) { this.band = B; B.shut = !!shut; try { this.send.disconnect(); } catch (e) {} this.send.connect(B.rev); }
  /** the next world's band, heard through the door */
  door(wi, lap) { this.want = wi; this.md = "calm"; this.lap = lap || 0; if (this.ac) this.start(true); }
  mood(m) {
    if (!this.ac) { this.md = m; return; } const B = this.band; clearTimeout(this.back); if (m === "dead") { if (B) B.halt(this.now()); this.back = setTimeout(() => { this.md = "after"; if (this.want != null) this.start(); }, 3200); return; }
    this.md = m; if (B && !B.over) B.mood(m, this.now());
  }
  pause(on) { const B = this.band; if (!this.ac || !B) return; B.low = on; B.dress(this.now(), 0.1); }
  duck(sec) { if (this.band && this.ac) this.band.duck(this.now(), 0, sec, 0.3); }
  /** is this moment on the beat? (METRONOME) */
  onBeat() { const B = this.band; if (!B || !this.ac) return false; const q = (this.now() - (this.ac.outputLatency || 0) - B.t0) / (B.sd * 4), d = Math.abs(q - Math.round(q)) * B.sd * 4; return d < 0.1; }
  /** seconds to the next place on the tune's fine grid: rapid fire keeps time */
  slot(min) { const B = this.band; if (!B || !this.ac || B.over || this.ac.state !== "running") return 0; const t = this.now(); return B.slot(t + min) - t; }

  /* ---- things that make a noise ---- */
  may(id, gap) { const t = this.now(); if (this.gate[id] > t) return false; this.gate[id] = t + gap; return true; }
  pan(x, cx) { return clamp((x - (cx || 0)) / 7, -0.75, 0.75); }
  /** play a recording. o: i which, g loud, r speed, r2 speed at the end, p pan, w echo, t later, d length, hp, lp, to */
  hit(n, o) {
    const ac = this.ac; if (!ac || this.muted || (ac.state !== "running" && this.clock == null)) return; const b = BANK.sfx[n] ? "sfx" : "base", L = BANK[b][n], B = this.buf[b]; if (!B || !B.b || this.nv > 46) return;
    const s = L[o.i != null ? o.i % L.length : (this.rr[n] = ((this.rr[n] || 0) + 1 + (L.length > 3 ? Math.random() * 2 | 0 : 0)) % L.length)], r = (o.r || 1) * rnd(0.97, 1.03), t = this.now() + (o.t || 0), len = Math.min(o.d || 9, s[1] / r), src = ac.createBufferSource(), g = ac.createGain(); src.buffer = B.b; src.playbackRate.setValueAtTime(r, t); if (o.r2) src.playbackRate.linearRampToValueAtTime(o.r2, t + len);
    g.gain.setValueAtTime(o.a ? 0 : o.g, t); if (o.a) g.gain.linearRampToValueAtTime(o.g, t + o.a); if (o.d) g.gain.setTargetAtTime(0, t + len * 0.7, len * 0.09); let e = src; for (const k of ["hp", "lp"]) if (o[k]) { const f = ac.createBiquadFilter(); f.type = k === "hp" ? "highpass" : "lowpass"; f.frequency.value = o[k]; e.connect(f); e = f; } e.connect(g);
    if (o.p) { const q = ac.createStereoPanner(); q.pan.value = o.p; g.connect(q); q.connect(o.to || this.fx); } else g.connect(o.to || this.fx); if (o.w !== 0) { const q = ac.createGain(); q.gain.value = (o.w || 0.16) * (o.to === this.hot ? 1 : 0.5); g.connect(q); q.connect(this.send); } src.start(t, B.o + s[0], len * r); this.nv++; src.onended = () => { this.nv--; };
  }
  /** every pane is a note: up the chord for as long as you keep going, always on the grid */
  ring(v) {
    const B = this.band; if (!B || B.over || this.muted) return; const t = this.now(); if (t - this.rt > 1.3) this.rk = 0; this.rt = t; const s = Math.max(B.slot(t + 0.012), this.rs + B.u * 0.99); if (s - t > 0.62) return; this.rs = s; const i = B.S.mallet, W = this.where(i, B.S.bank); if (!W) return; const L = B.ladder(s, 62, W.L[W.L.length - 1][2] + 8), k = this.rk++, top = L.length - 1; B.note(B.chan(i, 1), i, L[k <= top ? k : top - [0, 2, 1, 3][k % 4]], s, B.u * 2.5, v);
  }
  /** a run of n notes in the band's voice */
  run2(from, n, v, late, step) { const B = this.band; if (!B || this.muted) return; const i = B.S.mallet, W = this.where(i, B.S.bank); if (!W) return; const t = this.now() + (late || 0), L = B.ladder(t, 60, W.L[W.L.length - 1][2] + 8); for (let k = 0; k < n; k++) B.note(B.chan(i, 1), i, L[clamp(from + k, 0, L.length - 1)], t + k * (step || 0.07), k === n - 1 ? 0.7 : 0.16, v * (k === n - 1 ? 1.15 : 0.9)); }
  glass(b, pw, cx) {
    if (!this.ac) return; const p = this.pan(b.x, cx), k = Math.log(b.kg + 1), r = clamp(1.55 - 0.2 * k, 0.6, 1.6), g = clamp(0.2 + 0.085 * k, 0.24, 0.62), q = this.may("gl", 0.028);
    if (q) switch (b.snd) {
      case 1: this.hit("mt", { r: clamp(1.7 - 0.2 * k, 0.8, 1.7), g: g * 0.6, p }); this.hit("gh", { r: 1.2, g: g * 0.5, p }); break;
      case 2: this.hit("gh", { r: 1.55, g: g * 0.9, p }); this.hit("gl", { r: 1.5, g: g * 0.55, p, to: this.gls }); break;
      case 3: this.hit("oce", { r: 1.25, g: 0.7, p, w: 0.3 }); this.hit("gl", { r: 0.7, g: 0.6, p, to: this.gls }); this.hit("bd", { r: 1.3, g: 0.5, d: 0.5 }); break;
      case 4: this.hit("ratF", { r: 2.7, g: 0.2, d: 0.1, hp: 2600, p }); this.hit("gl", { r: 1.35, g: g * 0.8, p, to: this.gls }); break;
      case 5: this.hit("wd", { r: 1.1, g: g * 0.7, p }); if (this.band && !this.band.over) for (let i = 0; i < 2; i++) this.band.note(this.band.chan("piano", 1), "piano", 40 + (Math.random() * 40 | 0), this.now() + i * 0.02, 0.8, 0.8); break;
      case 6: this.hit("slap", { r: 1.7, g: 0.5, p }); this.hit("sclap", { r: 0.8, g: 0.3, p }); break;
      default: this.hit("gl", { r, g, p, to: this.gls }); this.hit("tomm", { r: clamp(2.1 - 0.22 * k, 0.9, 2), g: g * 0.55, d: 0.16, p, w: 0.05 }); if (k > 2.3 && this.may("tail", 0.2)) this.hit("gf", { r: r * 1.15, g: g * 0.3, p, t: rnd(0.24, 0.42), to: this.gls }); if (k > 3.2) this.hit("bd", { r: 1.5, g: 0.28, d: 0.3 });
    }
    if (this.band && this.band.m === "free" && this.may("dk", 0.07)) this.band.duck(this.now(), 0.5, 0.04, 0.2);
    this.ring(clamp(0.3 + k * 0.04 + pw * 0.05, 0.3, 0.6) * (this.band && this.band.m === "free" ? 1.35 : 1));
  }
  /** a falling pane meets the floor. The first one after a big collapse is the moment it all lands */
  floor(b, cx) {
    if (!this.ac) return; const p = this.pan(b.x, cx), k = Math.log(b.kg + 1), B = this.big;
    if (B && this.now() < B.t) { this.big = null; const v = clamp(B.v * 1.25, 0.35, 1.25), to = this.hot; this.hit("bd", { r: B.land ? 0.72 : 0.95, g: v, w: 0.35, to }); this.hit("rk", { r: B.land ? 0.62 : 0.85, g: v * 0.7, w: 0.3, to }); this.hit("gl", { i: 5, r: 0.75, g: v * 0.7, to }); const N = Math.min(18, 3 + (B.n / 5 | 0) + (B.land ? 6 : 0)); for (let i = 0; i < N; i++) { const q = i / N; this.hit(Math.random() < 0.7 ? "gf" : "gl", { r: rnd(0.6, 1.5) * (1 - q * 0.15), g: v * rnd(0.3, 0.6) * (1 - q * 0.8), t: 0.05 + (B.land ? 2.1 : 1.3) * q * q + rnd(0, 0.07), p: rnd(-0.8, 0.8), w: 0.35, to: this.glh }); } if (B.land) { this.hit("cym", { r: 0.8, g: 0.4, w: 0.4, to }); this.hit("gong", { r: 0.8, g: 0.6, w: 0.5, to }); this.hit("bd", { r: 0.55, g: 0.9, t: 0.09, to }); } }
    if (!this.may("fl", 0.03)) return; const m = b.snd === 1; this.hit(m ? "mt" : Math.random() < 0.6 ? "gf" : "gl", { r: clamp(1.5 - 0.2 * k, 0.55, 1.5) * (m ? 0.8 : 1), g: clamp(0.18 + 0.08 * k, 0.2, 0.55), p, w: 0.26, to: m ? this.fx : this.gls }); if (b.kg > 60 && this.may("fb", 0.12)) this.hit("bd", { r: 1.1, g: 0.4, d: 0.6 });
  }
  /** the feet give way */
  collapse(kg, n, land) {
    if (!this.ac) return; const v = clamp(0.18 + n / 55 + kg / 4500, 0.28, 1), B = this.band, to = this.hot; this.big = { n, land, v, t: this.now() + 1.6 }; this.hit("gl", { i: 2, r: 0.85, g: v, to: this.glh }); this.hit("gl", { r: 0.52, g: v, t: 0.03, lp: 3800, to }); this.hit("gl", { r: rnd(0.95, 1.2), g: v * 0.55, t: 0.1, p: rnd(-0.6, 0.6), to: this.glh }); this.hit("wd", { r: 0.6, g: v * 0.6, to }); this.hit("rk", { r: 0.95, g: v * 0.65, d: 0.7, to }); this.hit("bd", { r: 1.25, g: v * 0.6, d: 0.45, to });
    if (B && !B.over && !land) { B.dress(this.now() + 0.25, 0.1); B.duck(this.now(), 0.14, 0.5 + Math.min(0.5, n / 90), 0.55); }
  }
  sfx(n, o) {
    if (!this.ac) return; const F = SFX[n]; if (F) F.call(this, o || {}, this.pan((o && o.x) || 0, 0));
  }
}

const SFX = {
  /* the hand */
  roll(o) { for (let i = 0; i < Math.min(8, o.n || 1); i++) this.hit("clv", { r: 1.45 - i * 0.05, g: 0.09 + i * 0.006, t: 0.05 + i * 0.052, w: 0.08 }); },
  lift(o) { this.hit("clv", { r: 0.95 + o.n * 0.16, g: 0.2, w: 0.08 }); this.run2(1 + o.n * 2, 1, 0.55); if (o.n > 1) this.hit("shs", { r: 0.9 + o.n * 0.2, g: 0.1 * o.n }); },
  throw(o, p) { const w = o.id === "bowling" || o.id === "wrecking" || o.id === "globe"; if (this.may("th", 0.05)) { this.hit("clv", { r: w ? 0.5 : 0.72, g: 0.16 + o.n * 0.04, w: 0.05 }); this.hit("oce", { r: w ? 1.7 : 2.6, g: 0.3 + o.n * 0.1, a: 0.05, d: w ? 0.34 : 0.2, lp: w ? 900 : 1900, p: p * 0.4, w: 0.05 }); } if (w && this.may("tw", 0.1)) this.hit("tomm", { r: 0.75, g: 0.34 }); if (o.n > 1) this.hit("bd", { r: 1.55, g: 0.2 * o.n, d: 0.3 }); if (o.n > 2) this.hit("slap", { r: 0.8, g: 0.34 }); },
  catch() { this.hit("sclap", { r: 1.2, g: 0.24 }); },
  crack(o, p) { if (this.may("cr", 0.045)) { this.hit("clv", { r: rnd(0.58, 0.68), g: 0.3, p, w: 0.08 }); this.hit("gh", { r: rnd(0.95, 1.25), g: 0.34, p }); this.hit("tomm", { r: 1.9, g: 0.14, d: 0.12, p, w: 0 }); } },
  /* glass complaining before it gives */
  creak(o) { const v = clamp(0.35 + (o.kg || 0) / 900, 0.4, 0.9), B = this.band; [0, 0.24, 0.43, 0.56, 0.66, 0.74, 0.8, 0.85, 0.89, 0.92].forEach((t, i) => { const q = i / 9; this.hit("gh", { r: rnd(1, 1.7) - q * 0.25, g: v * (0.18 + 0.4 * q), t, p: rnd(-0.5, 0.5), w: 0.25 }); if (i % 3 === 1) this.hit("gl", { r: rnd(1.4, 1.9), g: v * (0.1 + 0.16 * q), t: t + 0.01, d: 0.14, p: rnd(-0.5, 0.5), to: this.gls }); }); this.hit("wd", { r: 0.5, g: v * 0.4, t: 0.04 }); this.hit("wd", { r: 0.42, g: v * 0.55, t: 0.6 }); if (B && !B.over && B.m !== "shop") B.tone(this.now(), 520, 20, VOL[B.m] * 0.6, 1, 0.16); clearTimeout(this.op); if (this.clock == null) this.op = setTimeout(() => { if (B && !B.over) B.dress(this.now(), 0.1); }, 1500); },
  boom(o, p) { const to = this.hot; this.hit("bd", { r: 0.8, g: 0.8, w: 0.3, to }); this.hit("rk", { r: 0.9, g: 0.6, p, to }); this.hit("cym", { r: 0.7, g: 0.2, d: 0.9, to }); },
  splash(o, p) { if (this.may("sp", 0.1)) this.hit("oce", { r: 1.5, g: 0.45, p, d: 0.8 }); },
  zap(o, p) { if (this.may("zp", 0.06)) { this.hit("ratF", { r: 2.4, g: 0.34, d: 0.2, hp: 1900, p }); this.hit("anv", { r: 2.4, g: 0.1, d: 0.2, p }); } },
  ray(o, p) { this.hit("fing", { r: 1.5, g: 0.26, p, w: 0.4 }); this.hit("gh", { r: 2.1, g: 0.2, p, w: 0.3 }); },
  pok(o, p) { this.hit("caj", { r: 2.1, g: 0.3, p }); },
  tap(o, p) { if (this.may("tp", 0.05)) this.hit("wbk", { r: 0.8, g: 0.24, p }); },
  boing(o, p) { if (this.may("bo", 0.05)) this.hit("flex", { r: 1.15 + 0.1 * (o.n || 0), g: 0.3, d: 0.32, p }); },
  steel(o, p) { if (this.may("st", 0.05)) this.hit("anv", { r: 2 - 0.08 * (o.n || 0), g: 0.16, d: 0.22, p }); },
  wood(o, p) { this.hit("wd", { r: 1.2, g: 0.34, p }); },
  floor(o, p) { if (this.may("fr", 0.06)) this.hit("log", { r: 1.3 - (o.r || 0.2), g: 0.13, p }); },
  puff(o, p) { this.hit("shs", { r: 0.8, g: 0.3, p }); },
  clack(o) { if (this.may("ck", 0.04)) this.hit("clv", { r: rnd(1.4, 1.6), g: 0.045 + 0.01 * Math.min(4, o.n || 1), w: 0.05 }); },
  swell(o) { this.hit("swell", { r: clamp(2.5 / (o.d || 2.5), 0.75, 1.6), g: 0.5, w: 0.3, to: this.hot }); },
  /* money */
  coin(o, p) { const t = this.now(); this.ck = t - this.ct < 1.5 ? this.ck + 1 : 0; this.ct = t; const S = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, this.ck)]; if (this.may("co", 0.035)) { this.hit("tri", { r: 1.02 * 2 ** (S / 12), g: 0.24, d: 0.6, p, w: 0.25 }); this.hit("trm", { r: 1.6, g: 0.18, p }); } },
  token() { this.hit("ago", { i: 0, r: 1.3, g: 0.3 }); this.hit("ago", { i: 0, r: 1.73, g: 0.34, t: 0.09 }); this.hit("fing", { r: 1.3, g: 0.2, t: 0.18, w: 0.4 }); },
  /* the frame is over */
  strike(o) { const B = this.band; this.hit("pins", { i: 0, r: 1, g: 0.5, to: this.hot }); if (B && !B.over) B.lick(this.now(), o.n || 1); },
  spare() { const B = this.band, i = B && B.S.mallet; this.hit("pins", { i: 1, r: 1.1, g: 0.4 }); if (B && !B.over) B.lick(this.now(), 1, [[i, "2 3", 0, 1, 1], [B.S.lead, "4", 2, 5, 1]]); },
  foul() { const to = this.hot; this.hit("whis", { g: 0.36, to }); for (let i = 0; i < 4; i++) this.hit("gl", { r: 0.9 - i * 0.08, g: 0.5, t: i * 0.05, to }); this.hit("bd", { r: 0.7, g: 0.9, to }); this.hit("tomm", { r: 0.6, g: 0.5, t: 0.05, to }); if (this.band && !this.band.over) this.band.duck(this.now(), 0.06, 0.7, 1.2); },
  hatch() { for (let i = 0; i < 3; i++) this.hit("wbk", { r: 1.5 + i * 0.2, g: 0.26, t: i * 0.09 }); this.hit("gh", { r: 1.9, g: 0.25, t: 0.3 }); this.run2(3, 4, 0.6, 0.34); },
  gate() { this.hit("tree", { r: 1.15, g: 0.24, w: 0.5 }); this.hit("bd", { r: 0.9, g: 0.4 }); this.run2(0, 9, 0.6, 0.02, 0.045); },
  /* the workbench */
  label() { if (this.may("lb", 0.05)) this.hit("gui", { r: 1.7, g: 0.13, w: 0.05 }); },
  lost() { if (this.may("ls", 0.05)) this.hit("log", { r: 0.75, g: 0.16 }); },
  deny() { this.hit("log", { r: 0.62, g: 0.36, w: 0.05 }); this.hit("log", { r: 0.56, g: 0.36, t: 0.1, w: 0.05 }); },
  tick() { this.hit("wbk", { r: 1.55, g: 0.15, w: 0.04 }); },
  pick() { this.hit("clv", { r: 1.1, g: 0.18, w: 0.06 }); },
  place() { this.hit("clv", { r: 0.8, g: 0.28, w: 0.08 }); this.hit("wbk", { r: 0.8, g: 0.2, w: 0.05 }); },
  stick() { this.hit("sclap", { r: 1.5, g: 0.3, w: 0.05 }); this.hit("shr", { r: 1.6, g: 0.12, d: 0.12 }); },
  buy() { this.hit("rat", { r: 1.35, g: 0.26, d: 0.18, w: 0.06 }); this.hit("hbell", { r: 1.25, g: 0.26, t: 0.13, w: 0.2 }); },
  sell() { this.hit("rat", { r: 1, g: 0.2, d: 0.14, w: 0.06 }); for (let i = 0; i < 3; i++) this.hit("trm", { r: 1.7 - i * 0.2, g: 0.2, t: 0.09 + i * 0.05 }); },
  reroll() { this.hit("shr", { r: 1.25, g: 0.34, w: 0.08 }); for (let i = 0; i < 4; i++) this.hit("clv", { r: 1.1 + i * 0.12, g: 0.14, t: 0.08 + i * 0.05, w: 0.05 }); },
  merge(o) { this.hit("tomm", { r: 1.3, g: 0.3 }); this.run2(0, 5 + (o.n || 1) * 2, 0.7, 0.04, 0.06); this.hit("fing", { r: 1.1, g: 0.3, t: 0.4, w: 0.45 }); if (o.n > 1) this.hit("cym", { r: 1.2, g: 0.22, t: 0.42 }); },
  /* the capsule machine: the radio goes quiet, then it is only you and the handle */
  insert() { const B = this.band; if (B && !B.over) { B.k = 0.12; B.dress(this.now(), 0.25); } this.hit("trm", { r: 0.9, g: 0.4, w: 0.05 }); this.hit("mt", { r: 1.6, g: 0.16, t: 0.13, w: 0.05 }); this.hit("log", { r: 1.4, g: 0.24, t: 0.22, w: 0.05 }); },
  ratchet(o) { this.hit("rat", { r: o.n ? 0.8 : 1.15, g: o.n ? 0.42 : 0.28, d: 0.07, w: 0.05 }); if (o.n) this.hit("wd", { r: 0.7, g: 0.14 }); },
  clunk() { this.hit("mt", { r: 0.6, g: 0.42 }); this.hit("tomm", { r: 0.85, g: 0.42 }); this.hit("wd", { r: 0.6, g: 0.34, t: 0.03 }); },
  tumble() { [0, 0.09, 0.16, 0.26, 0.33].forEach((t, i) => this.hit(i & 1 ? "log" : "caj", { r: 1.5 - i * 0.07, g: 0.24 - i * 0.02, t, w: 0.06 })); },
  knock(o) { this.hit("log", { r: 1.25 + 0.1 * (o.n || 1), g: 0.5 / (1 + (o.n || 1) * 0.6), w: 0.08 }); },
  rarity(o) { const n = o.n || 0; if (!n) { this.hit("fing", { r: 0.9, g: 0.16, w: 0.3 }); return; } this.run2(1, 2 + n * 2, 0.6, 0, 0.09); this.hit("fing", { r: 1, g: 0.3, w: 0.5 }); if (n > 1) { this.hit("swell", { r: 1.6, g: 0.4 }); this.hit("gong", { r: 1.3, g: 0.24, w: 0.4 }); } if (n > 2) this.hit("tree", { r: 0.9, g: 0.34, w: 0.6 }); },
  capsule() { this.hit("sclap", { r: 0.72, g: 0.45, w: 0.08 }); this.hit("wbk", { r: 0.6, g: 0.4, t: 0.05, w: 0.08 }); this.hit("caj", { r: 1.6, g: 0.2, t: 0.2 }); },
  pop(o) { const n = o.n || 0, B = this.band; this.hit("sclap", { r: 0.9, g: 0.4 }); this.hit("shr", { r: 1.1, g: 0.2, t: 0.03 }); if (B && !B.over) { B.k = 1; B.dress(this.now() + 1.2 + n * 0.5, 0.5); if (n < 2) this.run2(2, 3 + n * 2, 0.7, 0.03); else B.lick(this.now(), n); } if (n > 1) this.hit("cym", { r: 1, g: 0.3, w: 0.4, to: this.hot }); if (n > 2) { this.hit("gong", { r: 1, g: 0.5, w: 0.5, to: this.hot }); this.hit("bd", { r: 0.8, g: 0.6, to: this.hot }); this.hit("tree", { r: 1, g: 0.3, t: 0.2, w: 0.6, to: this.hot }); } },
};
