/* SHATTER RUN // audio.js — the tune, the room it plays in, and everything that breaks.
   A tune is a handful of loops (songs.js, bank.js) that share one clock. A change of mood swaps or filters them on the beat, so the
   same record goes from "down the corridor" to "in your face" and back. Every other sound is a recording of a real thing.
   Panes that break play the chord of the moment, on the beat, climbing for as long as you keep going. */
import { BANK, LOOPS } from "./bank.js?v=58";
import { SONGS } from "./songs.js?v=58";

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a), AHEAD = 0.14;
const url = (b) => new URL("../../assets/game/snd/" + b + ".mp3?v=58", import.meta.url).href;

/* attack, release, 1 = as long as it is written (blown, bowed) / 0 = rings until it is over (struck, plucked) */
const ENV = { mal: [0.001, 0, 0], piano: [0.001, 0.2, 1], stb: [0.004, 0.35, 1], led: [0.02, 0.3, 1] };

/** "a n1.4 | 900 | .62 | 1.1" → loops, low-pass, loudness, echo; and the notes of every half bar */
function read(S) {
  if (S.M) return; S.M = {}; for (const m in S.at) { const [l, lp, v, w] = S.at[m].split("|"); S.M[m] = { lp: +lp, v: +v, w: +w, L: l.trim().split(/\s+/).map(q => { const x = /^([a-z])(?:@(\d+))?([\d.]*)$/.exec(q); return { k: x[1], from: x[2] ? +x[2] : 0, jump: !!x[2], g: x[3] ? +x[3] : 1 }; }) }; }
  S.C = {}; const D = LOOPS[S.id]; for (const k in D) if (D[k][4]) S.C[k] = D[k][4].split(" ").map(h => [...h].map(c => parseInt(c, 16)));
  S.A = {}; for (const m in S.arp || {}) if (m !== "v") S.A[m] = S.arp[m].split(" ").map(Number);
}

/** an empty room: the first walls, then a tail whose top end dies first */
function room(ac, [sec, hz]) {
  const r = ac.sampleRate, n = (sec * r) | 0, b = ac.createBuffer(2, n, r), hi = 1 - Math.exp(-6.283 * hz / r), lo = 1 - Math.exp(-6.283 * hz * 0.22 / r), dl = Math.exp(-5.6 / n), dh = Math.exp(-10 / n), up = 0.01 * r;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let a = 0, q = 0, el = 1.5, eh = 1; for (let i = 0; i < n; i++) { a += (Math.random() * 2 - 1 - a) * hi; q += (a - q) * lo; d[i] = (q * el + (a - q) * eh) * (i < up ? i / up : 1); el *= dl; eh *= dh; } for (let k = 0; k < 6; k++) d[((0.007 + 0.045 * Math.random()) * r) | 0] += (k & 1 ? -0.8 : 0.8) * (1 - k * 0.12) * hi; }
  return b;
}

class Band {
  constructor(A, wi, t, o) {
    const ac = A.ac, S = this.S = SONGS[wi]; read(S); this.A = A; this.wi = wi; this.D = LOOPS[S.id]; this.key = o.key || 0; this.r = 2 ** (this.key / 12); this.wet = 0.62 / Math.sqrt(S.room[0]); this.sub = S.swing ? 6 : 8; this.div = S.swing ? 3 : 4; this.on = {}; this.live = []; this.st = {}; this.over = false; this.lately = {}; this.k = 1; this.m = "rest"; this.plan = { t, m: o.mood || "calm" }; this.lead(S.M.calm.L[0].k, t);
    const G = this.G = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, F = (type, f, to) => { const q = ac.createBiquadFilter(); q.type = type; q.frequency.value = f; q.Q.value = 0.5; q.connect(to); return q; };
    /* dry and echo go through the same filters: a door, a cheap radio */
    this.rev = ac.createConvolver(); if (!S.ir || S.ir.sampleRate !== ac.sampleRate) S.ir = room(ac, S.room); this.rev.buffer = S.ir; this.rev.connect(this.ro = G(1, A.master)); this.bus = [A.master, this.rev].map((to) => { const dk = G(1, to), v = G(0, dk), eq = F("peaking", 1700, v), hp = F("highpass", 20, eq), lp = F("lowpass", S.M.calm.lp, hp); return { i: lp, lp, hp, eq, v, dk }; });
  }
  /** this loop tells the time from t on: how long a beat is, how far off pitch, which chords */
  lead(k, t, at) { const L = this.D[k], bt = L[1] / L[2] / 4 / this.r; this.main = k; this.bt = bt; this.u = bt / this.sub; this.ru = Math.max(1, Math.round(0.1 / this.u)) * this.u; this.cents = L[3] || 0; this.t0 = t - (at || 0) * bt * 4; this.n = 0; }
  /** the loops of a mood begin, stay or leave at t */
  enter(P) {
    const t = P.t, M = this.S.M[P.m], ac = this.A.ac, was = this.m, first = M.L[0], stay = !P.jump && !first.jump && was !== "rest" && this.main === first.k && this.on[first.k]; this.m = P.m; this.plan = null; const gone = this.on; this.on = {};
    if (!stay) this.lead(first.k, t, first.from); const bar = this.bt * 4, pos = (t - this.t0) / bar;
    for (const q of M.L) {
      let o = gone[q.k]; const n = q.k === "n", same = o && (n || (stay && !q.jump)); if (same) { delete gone[q.k]; this.on[q.k] = o; o.g.gain.setTargetAtTime(q.g, t, n ? 0.4 : 0.06); continue; }
      const [s, len, bars] = this.D[q.k], B = this.A.buf[this.S.id], src = ac.createBufferSource(), g = ac.createGain(), p = (n ? 0 : (stay || !q.jump ? pos : q.from) % bars) / bars * len, at = Math.max(t, ac.currentTime); src.buffer = B.b; src.loop = true; src.loopStart = B.o + s; src.loopEnd = B.o + s + len; src.playbackRate.value = this.r;
      g.gain.setValueAtTime(0, at); if (P.jump) g.gain.linearRampToValueAtTime(q.g, at + 0.006); else g.gain.setTargetAtTime(q.g, at, n ? 0.5 : was === "rest" ? 0.25 : 0.12); src.connect(g); for (const b of this.bus) g.connect(b.i); src.start(at, B.o + s + (p + (at - t) * this.r) % len); this.on[q.k] = { src, g };
    }
    for (const k in gone) this.off(gone[k], t, P.jump && P.m !== "hush" ? 0.012 : 0.22); this.dress(t, P.jump ? (P.m === "hush" ? 0.12 : 0.012) : P.m === "walk" ? 0.5 : 0.25);
  }
  off(o, t, tc) { o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, tc); o.src.stop(t + tc * 8); }
  /** the notes sounding at t */
  chord(t) { const C = this.S.C[this.main] || Object.values(this.S.C)[0], L = this.D[this.main]; return C[Math.floor(Math.max(0, (t - this.t0) / this.bt / 4) % L[2] / L[2] * C.length + 1e-6) % C.length]; }
  /** those notes over the keyboard from lo to hi */
  ladder(t, lo, hi) { const C = this.chord(t), L = []; for (let m = Math.ceil(lo); m <= hi; m++) if (C.includes(m % 12)) L.push(m); return L; }
  tone(t, lp, hp, v, wet, tc) { this.bus.forEach((b, i) => { for (const [p, x] of [[b.lp.frequency, lp], [b.hp.frequency, hp], [b.v.gain, v * (i ? wet * this.wet : 1)]]) { p.cancelScheduledValues(t); p.setTargetAtTime(x, t, tc); } }); }
  /** the sound of the mood it is in. When everything is flying the tune leaves the middle to the glass. A streak opens it up */
  dress(t, tc) {
    const m = this.m, M = this.S.M[m] || this.S.M.calm, room = m === "free" ? -4 : m === "land" ? -2.5 : 0, k = this.k * (this.lv || 1); for (const b of this.bus) b.eq.gain.setTargetAtTime(room, t, 0.08); this.A.fx.gain.setTargetAtTime(m === "free" ? 0.95 : m === "land" ? 0.62 : 0.4, t, 0.05);
    if (this.shut) this.tone(t, 520, 60, 0.5, 0.9, tc); else if (this.low) this.tone(t, 620, 30, 0.34, 1, tc); else this.tone(t, m === "walk" ? Math.min(18000, M.lp * (1 + 0.45 * Math.min(4, this.A.heat))) : M.lp, m === "shop" ? 330 : 20, M.v * k, M.w, tc);
  }
  /** a STRIKE throws the window open for a bar or so */
  open(t) { if (this.shut || this.low || this.m !== "walk") return; const M = this.S.M.walk; for (const b of this.bus) { const p = b.lp.frequency; p.cancelScheduledValues(t); p.setTargetAtTime(17000, t, 0.03); p.setTargetAtTime(Math.min(18000, M.lp * (1 + 0.45 * Math.min(4, this.A.heat))), t + this.bt * 5, 0.7); b.v.gain.setTargetAtTime(M.v * this.k * (b === this.bus[0] ? 1.3 : M.w * this.wet), t, 0.03); b.v.gain.setTargetAtTime(M.v * this.k * (b === this.bus[0] ? 1 : M.w * this.wet), t + this.bt * 5, 0.7); } }
  mood(m, now) {
    if (this.over) return; if (m === (this.plan ? this.plan.m : this.m)) return;
    if (m === "after") { this.rest(now); this.plan = { t: now + 2.1, m }; return; }
    const jump = m === "free" || m === "land" || m === "hush"; if (this.plan && this.m === "rest" && !jump) { this.plan.m = m; return; } const q = jump ? this.bt : this.bt * 2; this.plan = { t: this.t0 + Math.ceil((now + 0.02 - this.t0) / q) * q, m, jump };
  }
  /** everybody stops, the room goes on ringing */
  rest(t) { for (const k in this.on) this.off(this.on[k], t, 0.09); this.on = {}; this.m = "rest"; }
  /** write everything that happens before `until` */
  pump(until) {
    if (this.over) return; const P = this.plan; if (P && P.t < until) this.enter(P); const A = this.S.A[this.m]; if (!A) return; const sd = this.bt / this.div;
    for (let t; (t = this.t0 + this.n * sd) < until; this.n++) if (t > until - 0.5) { const i = this.n % A.length, L = this.ladder(t, 62, 91); this.note(this.chan("arp"), "mal", L[Math.min(L.length - 1, A[i])], t + rnd(0, 0.004), sd, this.S.arp.v * (i % 4 ? 0.8 : 1.1), 0, (i & 1 ? 0.5 : -0.5)); }
  }
  /** where the licks and the glass come in: past the filters. The live part goes through them */
  chan(i) { let c = this.st[i]; if (!c) { const arp = i === "arp"; c = this.st[i] = this.G(i === "mal" ? 0.5 : 0.42); if (arp) for (const b of this.bus) c.connect(b.i); else { let e = c; if (this.S.soft) { e = this.A.ac.createBiquadFilter(); e.type = "lowpass"; e.frequency.value = this.S.soft; c.connect(e); } e.connect(this.A.master); e.connect(this.G(0.42, this.rev)); } } return c; }
  /** one note: the nearest recording, moved to pitch */
  note(to, i, m, t, d, v, slide, pan) {
    const A = this.A, ac = A.ac, W = A.where(i, this.S.id); if (!W || m == null) return; m += this.key; let s = W.L[0]; for (const q of W.L) if (Math.abs(q[2] - m) < Math.abs(s[2] - m)) s = q; const seen = this.lately[i]; if (seen && seen[0] === s && t - seen[1] < 0.3) { const o = W.L.filter(q => q !== s && Math.abs(q[2] - m) < 5.2).sort((a, b) => Math.abs(a[2] - m) - Math.abs(b[2] - m))[0]; if (o) s = o; } this.lately[i] = [s, t];
    const r = 2 ** ((m - s[2] + this.cents / 100 + rnd(-0.03, 0.03)) / 12), [a, rel, held] = ENV[i], lat = s[3] || 0, skip = Math.max(0, lat - 0.11), at = Math.max(t - Math.min(lat, 0.11) * 0.85, ac.currentTime), full = (s[1] - skip) / r, len = held ? Math.min(d + rel, full) : full, src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = W.B.b; src.playbackRate.value = r; if (slide) { src.playbackRate.setValueAtTime(r * 0.945, at); src.playbackRate.exponentialRampToValueAtTime(r, at + 0.09); } g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + a); if (held && d < full) g.gain.setTargetAtTime(0, at + Math.max(a, d), rel / 4); src.connect(g); if (pan) { const q = ac.createStereoPanner(); q.pan.value = pan; g.connect(q); q.connect(to); } else g.connect(to); src.start(at, W.B.o + s[0] + skip, len * r + 0.02); this.keep(src, at + len, r);
  }
  keep(src, end, r) { const L = this.live; L.push([src, end, r]); if (L.length > 90) { const t = this.A.now(); this.live = L.filter(q => q[1] > t); } }
  /** next free place on a fine grid that fits the tune */
  slot(t) { const u = this.u; return this.t0 + Math.ceil((t - this.t0) / u - 1e-6) * u; }
  /** the next shot of rapid fire: a rhythm, not a buzz */
  shot(t) { const u = this.u, F = this.S.fire; let k = Math.ceil((t - this.t0) / u - 1e-6); for (let i = 0; i < F.length && F[((k % F.length) + F.length) % F.length] !== "x"; i++) k++; return this.t0 + k * u; }
  /** STRIKE: a phrase in this world's own voice, on the beat, on whatever chord is going by */
  lick(now, n, part) {
    const u = this.ru, t0 = this.slot(now + 0.1), up = Math.min(3, n - 1); if (!part) this.open(t0);
    for (const [i, p, at, last, sp] of part || this.S.lick) { const W = this.A.where(i, this.S.id); if (!W) continue; const lo = Math.max(i === "mal" ? 60 : 55, W.L[0][2] - 3), hi = Math.max(...W.L.map(q => q[2])) + 6, K = p.split(" "); K.forEach((w, k) => { if (w === ".") return; const t = t0 + (at + k * sp) * u, L = this.ladder(t, lo, hi), end = k === K.length - 1; for (const x of w.replace("/", "").split("+")) this.note(this.chan(i), i, L[Math.min(L.length - 1, +x + up)], t + rnd(0, 0.005), (end ? last : sp * 1.4) * u, end ? 1.15 : 0.95, w.includes("/")); }); }
    const A = this.A, d = t0 - now; if (n > 1) A.hit("crash", { r: 1, g: 0.22, t: d + 5 * u, w: 0.3, to: A.master }); if (n > 2) for (let k = 0; k < 4; k++) A.hit("clap", { g: 0.4, t: d + (5 + k * 1.5) * u, w: 0.3, to: A.master });
  }
  duck(t, to, hold, back) { for (const b of this.bus) { const g = b.dk.gain; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.012); g.setTargetAtTime(1, t + hold, back / 3); } }
  /** the record stops */
  halt(t) { if (this.over) return; this.over = true; for (const [s, r] of [...this.live.filter(q => q[1] > t).map(q => [q[0], q[2]]), ...Object.values(this.on).map(o => [o.src, this.r])]) { const p = s.playbackRate; p.cancelScheduledValues(t); p.setValueAtTime(r, t); p.exponentialRampToValueAtTime(r * 0.05, t + 1.15); } this.bus.forEach(b => { b.v.gain.cancelScheduledValues(t); b.v.gain.setTargetAtTime(0, t + 0.5, 0.25); }); this.gone(t + 5); }
  bye(t, sec) { if (this.over) return; this.over = true; this.bus.forEach(b => { b.v.gain.cancelScheduledValues(t); b.v.gain.setTargetAtTime(0, t, sec / 3.5); }); this.gone(t + sec + 4); }
  /** let go of the nodes once nobody can hear them */
  gone(t) { if (this.A.clock == null) setTimeout(() => { for (const [s] of this.live) try { s.stop(); } catch (e) {} for (const k in this.on) try { this.on[k].src.stop(); } catch (e) {} this.live.length = 0; this.on = {}; this.ro.disconnect(); for (const b of this.bus) b.dk.disconnect(); }, Math.max(0, t - this.A.now()) * 1000); }
}

export class Audio {
  constructor() { this.ac = null; this.buf = {}; this.band = null; this.want = null; this.md = "calm"; this.on = false; this.clock = null; this.gate = {}; this.rr = {}; this.nv = 0; this.rk = 0; this.rt = 0; this.rs = 0; this.ck = 0; this.ct = 0; this.big = null; this.lap = 0; this.heat = 0; }
  get muted() { return !!(window.Casino && window.Casino.muted); }
  now() { return this.clock != null ? this.clock : this.ac.currentTime; }
  /* ---- recordings ---- */
  load(b) {
    const o = this.buf[b]; if (o) return o.b ? Promise.resolve(o) : o;
    return this.buf[b] = fetch(url(b)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a => new OfflineAudioContext(1, 1, 44100).decodeAudioData(a)).then(a => { const d = a.getChannelData(0); let i = 0; while (i < 20000 && Math.abs(d[i]) < 0.3) i++; return this.buf[b] = { b: a, o: i / a.sampleRate }; }).catch(() => { delete this.buf[b]; return null; });
  }
  where(i, id) { const b = BANK[id][i] ? id : "hits", B = this.buf[b]; return BANK[b][i] && B && B.b ? { B, L: BANK[b][i] } : null; }
  /** the next world's tune, and forget the ones behind us */
  ahead(wi) { const keep = new Set(["sfx", "hits", SONGS[wi].id, SONGS[(wi + 1) % 7].id]); for (const b in this.buf) if (!keep.has(b) && this.buf[b].b) delete this.buf[b]; for (const b of keep) this.load(b); const S = SONGS[(wi + 1) % 7]; if (!S.ir) S.ir = room(this.ac, S.room); read(S); }
  /* ---- on, off ---- */
  wake() { this.on = true; for (const b of ["sfx", "hits", SONGS[0].id]) this.load(b); if (this.ac) { this.ac.resume(); this.run(); } }
  stop() { this.on = false; clearInterval(this.tm); this.tm = 0; if (this.ac) this.ac.suspend(); }
  run() { if (!this.tm && this.clock == null) this.tm = setInterval(() => this.beat(), 25); }
  beat() { if (this.band && this.ac.state === "running") this.band.pump(this.ac.currentTime + AHEAD); }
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
    const wi = this.want, S = SONGS[wi], go = () => { if (this.want !== wi || !this.ac || (this.band && !this.band.over && this.band.wi === wi)) return; const t = this.now(); if (this.band) this.band.bye(t, shut ? 0.5 : 1.1); this.set(new Band(this, wi, t + (shut ? 0.45 : 0.1), { mood: this.md, key: Math.min(4, this.lap) }), shut); clearTimeout(this.pre); if (this.clock == null) this.pre = setTimeout(() => this.ahead(wi), 2500); };
    if (this.buf[S.id] && this.buf[S.id].b) go(); else this.load(S.id).then(b => b && go());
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
  onBeat() { const B = this.band; if (!B || !this.ac) return false; const q = (this.now() - (this.ac.outputLatency || 0) - B.t0) / B.bt, d = Math.abs(q - Math.round(q)) * B.bt; return d < 0.1; }
  /** seconds to the next shot of rapid fire: it plays a rhythm that fits the tune */
  slot(min) { const B = this.band; if (!B || !this.ac || B.over || this.ac.state !== "running") return 0; const t = this.now(); return B.shot(t + min) - t; }

  /* ---- things that make a noise ---- */
  may(id, gap) { const t = this.now(); if (this.gate[id] > t) return false; this.gate[id] = t + gap; return true; }
  pan(x, cx) { return clamp((x - (cx || 0)) / 7, -0.75, 0.75); }
  /** play a recording. o: i which, g loud, r speed, r2 speed at the end, p pan, w echo, t later, d length, hp, lp, to */
  hit(n, o) {
    const ac = this.ac; if (!ac || this.muted || (ac.state !== "running" && this.clock == null)) return; const b = BANK.sfx[n] ? "sfx" : "hits", L = BANK[b][n], B = this.buf[b]; if (!B || !B.b || this.nv > 46) return;
    const s = L[o.i != null ? o.i % L.length : (this.rr[n] = ((this.rr[n] || 0) + 1 + (L.length > 3 ? Math.random() * 2 | 0 : 0)) % L.length)], r = (o.r || 1) * rnd(0.97, 1.03), t = this.now() + (o.t || 0), len = Math.min(o.d || 9, s[1] / r), src = ac.createBufferSource(), g = ac.createGain(); src.buffer = B.b; src.playbackRate.setValueAtTime(r, t); if (o.r2) src.playbackRate.linearRampToValueAtTime(o.r2, t + len);
    g.gain.setValueAtTime(o.a ? 0 : o.g, t); if (o.a) g.gain.linearRampToValueAtTime(o.g, t + o.a); if (o.d) g.gain.setTargetAtTime(0, t + len * 0.7, len * 0.09); let e = src; for (const k of ["hp", "lp"]) if (o[k]) { const f = ac.createBiquadFilter(); f.type = k === "hp" ? "highpass" : "lowpass"; f.frequency.value = o[k]; e.connect(f); e = f; } e.connect(g);
    if (o.p) { const q = ac.createStereoPanner(); q.pan.value = o.p; g.connect(q); q.connect(o.to || this.fx); } else g.connect(o.to || this.fx); if (o.w !== 0) { const q = ac.createGain(); q.gain.value = (o.w || 0.16) * (o.to === this.hot ? 1 : 0.5); g.connect(q); q.connect(this.send); } src.start(t, B.o + s[0], len * r); this.nv++; src.onended = () => { this.nv--; };
  }
  /** every pane is a note: up the chord for as long as you keep going, always on the grid */
  ring(v) {
    const B = this.band; if (!B || B.over || this.muted) return; const t = this.now(); if (t - this.rt > 1.3) this.rk = 0; this.rt = t; const s = Math.max(B.slot(t + 0.012), this.rs + B.ru * 0.99); if (s - t > 0.62) return; this.rs = s; const W = this.where("mal", B.S.id); if (!W) return; const L = B.ladder(s, 62, W.L[W.L.length - 1][2] + 8), k = this.rk++, top = L.length - 1; B.note(B.chan("mal"), "mal", L[k <= top ? k : top - [0, 2, 1, 3][k % 4]], s, B.ru * 2.5, v);
  }
  /** a run of n notes in the world's voice */
  run2(from, n, v, late, step) { const B = this.band; if (!B || this.muted) return; const W = this.where("mal", B.S.id); if (!W) return; const t = this.now() + (late || 0), L = B.ladder(t, 60, W.L[W.L.length - 1][2] + 8); for (let k = 0; k < n; k++) B.note(B.chan("mal"), "mal", L[clamp(from + k, 0, L.length - 1)], t + k * (step || 0.07), k === n - 1 ? 0.7 : 0.16, v * (k === n - 1 ? 1.15 : 0.9)); }
  glass(b, pw, cx) {
    if (!this.ac) return; const p = this.pan(b.x, cx), k = Math.log(b.kg + 1), r = clamp(1.55 - 0.2 * k, 0.6, 1.6), g = clamp(0.2 + 0.085 * k, 0.24, 0.62), q = this.may("gl", 0.028);
    if (q) switch (b.snd) {
      case 1: this.hit("mt", { r: clamp(1.7 - 0.2 * k, 0.8, 1.7), g: g * 0.6, p }); this.hit("gh", { r: 1.2, g: g * 0.5, p }); break;
      case 2: this.hit("gh", { r: 1.55, g: g * 0.9, p }); this.hit("gl", { r: 1.5, g: g * 0.55, p, to: this.gls }); break;
      case 3: this.hit("oce", { r: 1.25, g: 0.7, p, w: 0.3 }); this.hit("gl", { r: 0.7, g: 0.6, p, to: this.gls }); this.hit("bd", { r: 1.3, g: 0.5, d: 0.5 }); break;
      case 4: this.hit("ratF", { r: 2.7, g: 0.2, d: 0.1, hp: 2600, p }); this.hit("gl", { r: 1.35, g: g * 0.8, p, to: this.gls }); break;
      case 5: this.hit("wd", { r: 1.1, g: g * 0.7, p }); if (this.band && !this.band.over) for (let i = 0; i < 2; i++) this.band.note(this.band.chan("piano"), "piano", 40 + (Math.random() * 40 | 0), this.now() + i * 0.02, 0.8, 0.8); break;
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
  /** a piece of the place itself. st: what it is made of; kg 0: only dented */
  wreck(st, kg, x, cx, far) {
    const F = WRECK[st]; if (!this.ac || !F || !this.may("w" + st + (kg ? 1 : 0), kg ? 0.05 : 0.04)) return; const k = Math.log(kg + 1), q = clamp(1.15 - (far || 0) / 160, 0.3, 1); F.call(this, this.pan(x, cx), clamp(0.2 + 0.075 * k, 0.24, 0.78) * q, clamp(1.45 - 0.13 * k, 0.55, 1.45), kg > 0, k);
  }
  /** something tall arrives at the floor */
  thud(st, kg, x, cx, far) {
    if (!this.ac || !this.may("thd", 0.07)) return; const p = this.pan(x, cx), k = Math.log(kg + 1), v = clamp(0.1 + 0.09 * k, 0.15, 0.85) * clamp(1.15 - (far || 0) / 160, 0.3, 1), r = clamp(1.5 - 0.13 * k, 0.55, 1.4); this.hit("bd", { r, g: v * 0.8, d: 1.2, p }); if (st === "metal" || st === "lamp" || st === "car" || st === "cabinet") { this.hit("mt", { r: r * 0.75, g: v * 0.7, p }); this.hit("anv", { r: r * 0.8, g: v * 0.12, p }); } else if (st === "leaf" || st === "wood") { this.hit("shr", { r: 0.7, g: v * 0.5, p }); this.hit("wd", { r: r * 0.7, g: v * 0.6, p }); } else this.hit("rk", { r, g: v * 0.7, p });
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

/* A sound that fails is a sound you do not hear, and nothing more: it is written down once, and the game goes on */
const said = new Set(); for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(Audio.prototype))) if (k !== "constructor" && typeof d.value === "function") Audio.prototype[k] = function (...a) { try { return d.value.apply(this, a); } catch (e) { const m = k + ": " + e.message; if (!said.has(m)) { said.add(m); console.error("sound", m, e); } } };

/** p pan, v how loud, r how big (low = big), b broken (or only dented), k log kg */
const WRECK = {
  glass(p, v, r, b) { if (!b) { this.hit("gh", { r: 1.1, g: v, p }); return; } this.hit("gl", { r: r * 0.95, g: v * 1.05, p, to: this.gls }); this.hit("tomm", { r: r * 1.3, g: v * 0.5, d: 0.2, p }); for (let i = 0; i < 3; i++) this.hit(i ? "gf" : "gl", { r: rnd(1, 1.5), g: v * (0.45 - i * 0.1), p, t: 0.12 + i * 0.16 + rnd(0, 0.05), to: this.gls }); },
  crystal(p, v, r, b) { this.hit("gh", { r: 1.7, g: v, p }); if (!b) return; this.hit("tree", { r: 1.3, g: v * 0.6, p, w: 0.4 }); for (let i = 0; i < 5; i++) this.hit(i & 1 ? "gf" : "gl", { r: rnd(1.2, 1.7), g: v * 0.5, p, t: i * 0.09 + rnd(0, 0.04), to: this.gls }); },
  lamp(p, v, r, b) { this.hit("gh", { r: 1.5, g: v, p }); if (!b) return; this.hit("gl", { r: 1.45, g: v * 0.8, p, to: this.gls }); this.hit("mt", { r: 1.2, g: v * 0.4, p }); this.hit("ratF", { r: 2.6, g: v * 0.3, d: 0.09, hp: 2600, p, t: 0.03 }); },
  gum(p, v, r, b) { this.hit("gl", { r: 1.2, g: v, p, to: this.gls }); if (!b) return; for (let i = 0; i < 9; i++) this.hit(i % 3 ? "clv" : "wbk", { r: rnd(0.9, 1.7), g: v * (0.42 - i * 0.03), p: clamp(p + rnd(-0.3, 0.3), -0.9, 0.9), t: 0.06 + i * 0.055 + rnd(0, 0.03), w: 0.08 }); this.hit("hbell", { r: 1.4, g: v * 0.5, p, t: 0.05 }); },
  metal(p, v, r, b) { this.hit("mt", { r: r * (b ? 0.9 : 1.3), g: v * (b ? 1 : 0.6), p }); if (b) { this.hit("anv", { r: r * 0.9, g: v * 0.16, p }); this.hit("mt", { r: r * 1.3, g: v * 0.45, p, t: 0.13 }); this.hit("mt", { r: r * 1.5, g: v * 0.25, p, t: 0.27 }); } },
  tile(p, v, r, b) { this.hit("gh", { r: 0.75, g: v * 0.9, p }); this.hit("caj", { r: 1.2, g: v * 0.6, p }); if (b) { this.hit("rk", { r: r * 1.15, g: v * 0.7, p }); for (let i = 0; i < 4; i++) this.hit("clv", { r: rnd(1.2, 2), g: v * 0.2, p, t: 0.12 + i * 0.07 + rnd(0, 0.04), w: 0.06 }); } },
  stone(p, v, r, b) { this.hit("caj", { r: 0.8, g: v * 0.8, p }); if (b) { this.hit("rk", { r, g: v, p }); this.hit("bd", { r: 1.3, g: v * 0.5, d: 0.5, p }); } else this.hit("clv", { r: 0.7, g: v * 0.5, p }); },
  pot(p, v, r, b) { this.hit("gh", { r: 0.85, g: v, p }); if (b) { this.hit("rk", { r: 1.5, g: v * 0.7, d: 0.4, p }); this.hit("shr", { r: 0.8, g: v * 0.5, p, t: 0.05 }); } },
  wood(p, v, r, b) { this.hit("wd", { r: r * (b ? 0.95 : 1.4), g: v, p }); if (b) { this.hit("log", { r: r * 1.1, g: v * 0.6, p }); this.hit("sclap", { r: 0.8, g: v * 0.6, p, t: 0.02 }); this.hit("wd", { r: r * 1.35, g: v * 0.4, p, t: 0.14 }); } },
  plastic(p, v, r, b) { this.hit("caj", { r: 1.6, g: v * 0.9, p }); if (b) { this.hit("sclap", { r: 0.7, g: v * 0.5, p }); this.hit("log", { r: 1.5, g: v * 0.4, p, t: 0.09 }); } },
  leaf(p, v, r, b) { this.hit("shs", { r: 0.75, g: v * 0.8, p }); if (b) { this.hit("shr", { r: 0.85, g: v * 0.6, p, t: 0.03 }); this.hit("wd", { r: 0.8, g: v * 0.7, p }); this.hit("shs", { r: 0.6, g: v * 0.4, p, t: 0.2 }); } },
  turf(p, v) { this.hit("tomm", { r: 0.8, g: v * 0.8, p }); this.hit("shs", { r: 0.6, g: v * 0.5, p }); },
  carpet(p, v) { this.hit("tomm", { r: 0.7, g: v * 0.7, d: 0.2, p }); },
  tower(p, v, r, b, k) { this.hit("gl", { r: 0.7, g: v * 0.8, p, to: this.gls }); this.hit("rk", { r: 0.6, g: v, p, w: 0.35 }); this.hit("bd", { r: 0.7, g: v * 0.9, p, w: 0.35 }); if (b) for (let i = 0; i < 6; i++) this.hit(i & 1 ? "rk" : "gf", { r: rnd(0.55, 1), g: v * (0.6 - i * 0.06), p, t: 0.2 + i * 0.2 + rnd(0, 0.08), w: 0.35 }); },
  pop(p, v) { for (let i = 0; i < 3; i++) this.hit("sclap", { r: 1.35 + i * 0.2, g: 0.42 - i * 0.05, p, t: i * 0.06, w: 0.1 }); },
  puff(p, v) { this.hit("shs", { r: 0.55, g: v * 0.9, p, w: 0.3 }); this.hit("cym", { r: 1.4, g: 0.05, d: 0.5, p, w: 0.4 }); },
  duck(p, v, r, b) { this.hit("rub", { i: 0, r: 2.6, r2: 3.4, g: v * 0.9, d: 0.13, p }); if (b) { this.hit("rub", { i: 1, r: 3, r2: 1.9, g: v * 0.8, d: 0.22, p, t: 0.15 }); this.hit("caj", { r: 1.7, g: v * 0.6, p }); } },
  car(p, v, r, b) { this.hit("mt", { r: 0.7, g: v, p }); if (b) { this.hit("gl", { r: 1, g: v * 0.9, p, to: this.gls }); this.hit("bd", { r: 1, g: v * 0.7, d: 0.7, p }); this.hit("mt", { r: 0.9, g: v * 0.6, p, t: 0.16 }); this.hit("mt", { r: 1.4, g: v * 0.4, p, t: 0.34 }); for (let i = 0; i < 6; i++) this.hit("hbell", { r: i & 1 ? 0.62 : 0.78, g: 0.07, d: 0.18, p, t: 0.5 + i * 0.17, w: 0.3 }); } },
  plaster(p, v, r, b) { this.hit("caj", { r: 0.7, g: v * 0.9, p }); if (b) { this.hit("rk", { r: r * 0.95, g: v * 0.85, p, lp: 3400 }); this.hit("shr", { r: 0.6, g: v * 0.45, p, t: 0.12 }); this.hit("bd", { r: 1.2, g: v * 0.45, d: 0.5, p }); } },
  panel(p, v, r, b) { this.hit("caj", { r: 1, g: v * 0.7, p }); if (b) { this.hit("shs", { r: 0.7, g: v * 0.5, p, t: 0.02 }); this.hit("caj", { r: 0.75, g: v * 0.7, p, t: 0.62 }); } },
  cabinet(p, v, r, b) { this.hit("mt", { r: 0.62, g: v, p, lp: 3000 }); this.hit("caj", { r: 0.6, g: v * 0.7, p }); if (b) { this.hit("rat", { r: 0.8, g: v * 0.4, d: 0.25, p, t: 0.08 }); this.hit("mt", { r: 0.75, g: v * 0.6, p, t: 0.2, lp: 3600 }); } },
  cloth(p, v, r, b) { this.hit("slap", { r: 0.8, g: v * 0.5, p }); if (b) { this.hit("ratF", { r: 1.5, g: v * 0.3, d: 0.3, p, lp: 5000 }); this.hit("shs", { r: 0.45, g: v * 0.9, p, t: 0.05, w: 0.25 }); this.hit("shr", { r: 0.5, g: v * 0.6, p, t: 0.35, w: 0.25 }); this.hit("bd", { r: 1.2, g: v * 0.3, d: 0.5, p, t: 0.75 }); } }
};
const SFX = {
  /* the hand */
  roll(o) { for (let i = 0; i < Math.min(8, o.n || 1); i++) this.hit("clv", { r: 1.45 - i * 0.05, g: 0.09 + i * 0.006, t: 0.05 + i * 0.052, w: 0.08 }); },
  lift(o) { this.hit("clv", { r: 0.95 + o.n * 0.16, g: 0.2, w: 0.08 }); this.run2(1 + o.n * 2, 1, 0.55); if (o.n > 1) this.hit("shs", { r: 0.9 + o.n * 0.2, g: 0.1 * o.n }); },
  throw(o, p) { const w = o.id === "bowling" || o.id === "wrecking" || o.id === "globe"; if (this.may("th", 0.05)) { this.hit("clv", { r: w ? 0.5 : 0.72, g: 0.16 + o.n * 0.04, w: 0.05 }); this.hit("oce", { r: w ? 1.7 : 2.6, g: 0.3 + o.n * 0.1, a: 0.05, d: w ? 0.34 : 0.2, lp: w ? 900 : 1900, p: p * 0.4, w: 0.05 }); } if (w && this.may("tw", 0.1)) this.hit("tomm", { r: 0.75, g: 0.34 }); if (o.n > 1) this.hit("bd", { r: 1.55, g: 0.2 * o.n, d: 0.3 }); if (o.n > 2) this.hit("slap", { r: 0.8, g: 0.34 }); },
  /* the handful is enough for that leg now */
  ready() { if (this.may("rd", 0.12)) this.hit("fing", { r: 1.9, g: 0.13, d: 0.35, w: 0.25 }); },
  catch() { this.hit("sclap", { r: 1.2, g: 0.24 }); },
  crack(o, p) { if (this.may("cr", 0.045)) { this.hit("clv", { r: rnd(0.58, 0.68), g: 0.3, p, w: 0.08 }); this.hit("gh", { r: rnd(0.95, 1.25), g: 0.34, p }); this.hit("tomm", { r: 1.9, g: 0.14, d: 0.12, p, w: 0 }); } },
  /* glass complaining before it gives */
  creak(o) { const v = clamp(0.35 + (o.kg || 0) / 900, 0.4, 0.9), B = this.band; [0, 0.24, 0.43, 0.56, 0.66, 0.74, 0.8, 0.85, 0.89, 0.92].forEach((t, i) => { const q = i / 9; this.hit("gh", { r: rnd(1, 1.7) - q * 0.25, g: v * (0.18 + 0.4 * q), t, p: rnd(-0.5, 0.5), w: 0.25 }); if (i % 3 === 1) this.hit("gl", { r: rnd(1.4, 1.9), g: v * (0.1 + 0.16 * q), t: t + 0.01, d: 0.14, p: rnd(-0.5, 0.5), to: this.gls }); }); this.hit("wd", { r: 0.5, g: v * 0.4, t: 0.04 }); this.hit("wd", { r: 0.42, g: v * 0.55, t: 0.6 }); if (B && !B.over && B.m !== "shop") B.tone(this.now(), 520, 20, (B.S.M[B.m] || B.S.M.calm).v * 0.6, 1, 0.16); clearTimeout(this.op); if (this.clock == null) this.op = setTimeout(() => { if (B && !B.over) B.dress(this.now(), 0.1); }, 1500); },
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
  pop1(o, p) { if (this.may("p1", 0.05)) this.hit("sclap", { r: 1.9, g: 0.12, p, w: 0.2 }); },
  plip(o, p) { if (this.may("pl", 0.06)) { this.hit("oce", { r: 1.9, g: 0.4, d: 0.5, p }); this.hit("log", { r: 1.7, g: 0.12, p }); } },
  clack(o) { if (this.may("ck", 0.04)) this.hit("clv", { r: rnd(1.4, 1.6), g: 0.045 + 0.01 * Math.min(4, o.n || 1), w: 0.05 }); },
  swell(o) { this.hit("swell", { r: clamp(2.5 / (o.d || 2.5), 0.75, 1.6), g: 0.5, w: 0.3, to: this.hot }); },
  /* money */
  coin(o, p) { const t = this.now(); this.ck = t - this.ct < 1.5 ? this.ck + 1 : 0; this.ct = t; const S = [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, this.ck)]; if (this.may("co", 0.035)) { this.hit("tri", { r: 1.02 * 2 ** (S / 12), g: 0.24, d: 0.6, p, w: 0.25 }); this.hit("trm", { r: 1.6, g: 0.18, p }); } },
  token() { this.hit("ago", { i: 0, r: 1.3, g: 0.3 }); this.hit("ago", { i: 0, r: 1.73, g: 0.34, t: 0.09 }); this.hit("fing", { r: 1.3, g: 0.2, t: 0.18, w: 0.4 }); },
  /* the frame is over */
  strike(o) { const B = this.band; this.heat = o.n || 1; this.hit("pins", { i: 0, r: 1, g: 0.5, to: this.hot }); if (B && !B.over) B.lick(this.now(), o.n || 1); },
  spare() { const B = this.band; this.hit("pins", { i: 1, r: 1.1, g: 0.4 }); if (B && !B.over) B.lick(this.now(), 1, [["mal", "2 3 4", 0, 1, 1], ["stb", "2+3", 2, 4, 1]]); },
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
