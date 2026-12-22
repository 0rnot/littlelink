/* SHATTER RUN // throws.js — a ball leaves the rack and does what that ball does. PWR is how much glass it can go through. */
import * as THREE from "three";
import { T } from "./blocks.js?v=58";
import { BALLS } from "./balls.js?v=58";
import { MULT, STICKER_COL } from "./rack.js?v=58";
const rnd = (a, b) => a + Math.random() * (b - a), _q = new THREE.Quaternion(), _a = new THREE.Vector3();

export class Throws {
  constructor(game) { this.g = game; this.L = []; this.jobs = []; this.lines = []; this.hit = []; this.tmp = []; this.aim = new THREE.Vector3(); }
  clear() { this.L.length = 0; this.jobs.length = 0; this.lines.length = 0; }
  /** ents: evaluated balls (rack.eval). They leave together as one throw */
  launch(ents, from, at, opt) {
    const o = opt || {}, has = (id) => ents.some(e => e.id === id), st = (s) => ents.some(e => e.st === s); let p = 0, v = 0, r = 0, g = 0, hops = 0;
    for (const e of ents) { const D = BALLS[e.id]; if (e.roll) { e.p = e.roll(); this.g.rolled(e.p); } p += e.p; v += D.v; r = Math.max(r, D.r); g = Math.max(g, D.g || 1); if (e.id === "bouncy" || e.id === "pinball") hops = Math.max(hops, D.n[e.lv]); }
    v /= ents.length; const d = Math.max(3, Math.hypot(at.x - from.x, at.y - from.y, at.z - from.z));
    if (has("golf") || this.g.rack.has("tape")) { const far = Math.floor(d / 10); for (const e of ents) if (e.id === "golf") p += far * BALLS.golf.n[e.lv]; if (this.g.rack.has("tape")) p += Math.min(4, Math.floor(d / 9)); }
    p = Math.ceil(p * MULT[Math.min(4, ents.length)] - 1e-6); if (p > 0) p += o.beat ? 2 : 0;
    const G = 8.5 * g, t = Math.min(1.25, d / v), h = o.thr || { ents, f: this.g.cur, n: 0, glass: this.g.inFree, set: false, back: !o.child && !this.g.inFree, fill: this.g.fillN }, q = { thr: h, thru: false, ents, p, base: p, r, G, hops, pin: has("pinball"), coins: 0, x: from.x, y: from.y, z: from.z, vx: (at.x - from.x) / t, vy: (at.y - from.y) / t + 0.5 * G * t, vz: (at.z - from.z) / t, t: 0, T: t, seen: new Set(), first: true, touched: false, rot: new THREE.Quaternion(), ax: new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), 0.3).normalize(), child: !!o.child, last: null, spent: 0, sc: o.sc || 1, nest: null, at: { x: at.x, y: at.y, z: at.z }, id: o.id || 0 };
    for (const e of ents) { if (e.id === "pingpong") q.coins += BALLS.pingpong.n[e.lv]; if (e.id === "matryoshka") q.nest = [Math.ceil(p * 0.6), Math.ceil(p * 0.3)]; if (e.id === "dandelion") q.seeds = e; if (e.id === "wrecking") q.area = BALLS.wrecking.rad[e.lv]; if (e.id === "cherry") q.bomb = BALLS.cherry.rad[e.lv]; }
    this.L.push(q); if (st("two") && !o.child) { const k = Object.assign({}, o, { child: true, thr: h }); this.launch(ents.map(e => Object.assign({}, e, { st: null })), { x: from.x + 0.25, y: from.y, z: from.z }, { x: at.x + (at.x > 0 ? -1.1 : 1.1), y: at.y, z: at.z }, k); } return q;
  }
  later(t, f) { this.jobs.push([t, f]); }
  /** how much of pwr is left after this pane. k: extra */
  bite(b, pwr, x) {
    if (b.stat || b.dead) return pwr; const w = b.wet > 0 ? (this.g.rack.has("duck") ? 3 : 2) : 1, eff = pwr * w; if (eff <= 0) return 0;
    if (eff >= b.hp - 1e-6) { const left = (eff - b.hp) / w; this.g.breakTile(b, b._ix || 0, b._iy || 0, Math.min(2.2, 0.8 + pwr * 0.08), x); return left; }
    b.hp -= eff; b.flash = 0.8; this.g.crackTile(b, eff); return 0;
  }
  near(x, y, z, R) { return this.g.blocks.near(x, y, z, R, []).filter(b => !b.dead); }
  /** the first thing it touches sets off everything it does */
  special(q, b) {
    const x = q.x, y = q.y, z = b.z, G = this.g; q.first = false;
    for (const e of q.ents) {
      const D = BALLS[e.id], l = e.lv;
      if (e.id === "water") this.wet(x, y, z, D.rad[l]); else if (e.id === "plasma") this.zap(x, y, z, D.n[l], D.p[l], b); else if (e.id === "disco") this.rays(x, y, z, D.n[l], D.p[l] + (l > 1 ? 1 : 0)); else if (e.id === "globe") G.slowFor(D.n[l]); else if (e.id === "magnet") G.pull(x, y, z, D.rad[l]);
      if (e.st === "paint") this.wet(x, y, z, 1.6); if (e.st === "volt") this.zap(x, y, z, 2, Math.max(1, Math.ceil(e.p / 3)), b); if (e.st === "up") for (const n of this.near(x, y + 1.6, z, 2.4)) if (n.y > y + 0.3 && Math.abs(n.x - x) < 0.7) this.later((n.y - y) * 0.03, () => this.bite(n, Math.max(1, Math.ceil(e.p / 2)), x));
      if (e.st === "fragile") { const L = this.near(x, y, z, 3.2).filter(n => n !== b).slice(0, 12); for (let i = 0; i < 3 && L.length; i++) { const n = L.splice(Math.random() * L.length | 0, 1)[0]; this.later(0.05 + i * 0.03, () => { if (!n.dead) this.bite(n, Math.max(1, Math.ceil(e.p / 3)), x); }); } }
    }
    if (q.bomb) { q.stuck = 0.5; q.hold = b; }
  }
  wet(x, y, z, R) { const L = this.near(x, y, z, R); for (const b of L) b.wet = 1; this.g.splash(x, y, z, R); }
  zap(x, y, z, n, p, from) {
    let L = this.near(x, y, z, 3.4).filter(b => b !== from); const wet = this.near(x, y, z, 6).filter(b => b.wet && b !== from); L = wet.length ? [...new Set([...wet, ...L.slice(0, n)])] : L.slice(0, n); let px = x, py = y, pz = z; this.g.audio.sfx("zap", { x });
    L.forEach((b, i) => { const ax = b.wet ? x : px, ay = b.wet ? y : py; this.later(0.03 + i * 0.022, () => { if (b.dead) return; this.lines.push({ k: 1, a: [ax, ay, pz], b: [b.x, b.y, b.z], t: 0.16, m: 0.16 }); this.bite(b, p, x); }); px = b.x; py = b.y; pz = b.z; });
  }
  rays(x, y, z, n, p) {
    const L = this.near(x, y, z, 4); for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + 0.26, cx = Math.cos(a), cy = Math.sin(a); this.lines.push({ k: 0, a: [x, y, z + 0.2], b: [x + cx * 3.8, y + cy * 3.8, z + 0.2], t: 0.22, m: 0.22, c: i % 3 }); for (const b of L) { const dx = b.x - x, dy = b.y - y, u = dx * cx + dy * cy, w = Math.abs(dx * cy - dy * cx); if (u > 0.2 && u < 3.8 && w < 0.4) this.later(u * 0.02, () => { if (!b.dead) this.bite(b, p, x); }); } } this.g.audio.sfx("ray", { x });
  }
  boom(q) { const L = this.near(q.x, q.y, q.z, q.bomb); if (L.some(b => !b.g.prop)) this.count(q); this.g.blast(q.x, q.y, q.z, q.bomb); this.g.quake(q.x, q.y, q.z, q.bomb + 1.6, 40, { max: 16, p: 6 }); for (const b of L) this.later(Math.sqrt(b._t) * 0.02, () => { if (!b.dead) this.bite(b, q.base, q.x); }); }
  /** now it was a throw: it has touched glass, or nothing at all */
  count(q) { const h = q.thr; if (h.glass) return; h.glass = true; this.g.counted(h.ents, h.f); }
  /** it touched something nobody has to break */
  idle(q) { const h = q.thr; if (h.set) return; h.set = true; h.at = { x: q.x, y: q.y, z: q.z }; if (h.back) this.later(q.bomb ? 0.85 : 0.3, () => this.give(h)); }
  /** it only ran into the place: the rack gets it back */
  give(h) { if (h.glass || !h.back) return; h.back = false; this.g.giveBack(h); }
  /** it runs into the place itself, not into the glass. true: that is as far as it gets */
  scene(q, s, x, y, z) {
    const G = this.g, W = G.world, e = s.e; q.seen.add(e.key); this.idle(q);
    const sp = Math.hypot(q.vx, q.vy, q.vz) || 1, p = Math.max(1, q.p), o = W.wreck(e, x, y, z, s.n, [q.vx / sp, q.vy / sp, q.vz / sp], p); if (!o) return false; G.wrecked(o, x, y, z, p); q.x = x; q.y = y; q.z = z;
    if (q.first) { q.first = false; if (q.bomb) { q.stuck = 0.5; q.hold = null; return true; } for (const b of q.ents) { const D = BALLS[b.id], l = b.lv; if (b.id === "plasma" || b.st === "volt") this.arc(x, y, z, b.id === "plasma" ? D.n[l] : 2); else if (b.id === "disco") { for (let i = 0; i < D.n[l]; i++) { const a = i / D.n[l] * 6.2832 + 0.26; this.lines.push({ k: 0, a: [x, y, z + 0.2], b: [x + Math.cos(a) * 4.5, y + Math.sin(a) * 4.5, z + 0.2], t: 0.22, m: 0.22, c: i % 3 }); } G.audio.sfx("ray", { x }); G.quake(x, y, z, 5, 45, { max: D.n[l], p: 3 }); } else if (b.id === "water") G.splash(x, y, z, D.rad[l]); else if (b.id === "magnet") G.pull(x, y, z, D.rad[l]); } }
    if (q.area) G.quake(x, y, z, q.area + 1.2, 60, { max: 10, p: q.p });
    if (q.hops > 0) { q.hops--; const L = W.near(x, y, z, 9).filter(n => !q.seen.has(n.e.key) && n.d > 0.6), g = this.near(x, y, z, 6).filter(b => !q.seen.has(b)); if (L.length || g.length) { const n = g.length ? g[0] : L[Math.min(L.length - 1, Math.random() * 4 | 0)], d = Math.max(0.5, Math.hypot(n.x - x, n.y - y, n.z - z)), v = 28; q.vx = (n.x - x) / d * v; q.vy = (n.y - y) / d * v; q.vz = (n.z - z) / d * v; q.G = 0; q.t = Math.min(q.t, 0.5); if (q.pin) { q.base++; q.p = q.base; } G.audio.sfx(q.pin ? "steel" : "boing", { x, n: q.hops }); return true; } }
    if (o.broke && p * 60 > o.kg) { q.vx *= 0.9; q.vz *= 0.9; return false; } this.off(q, s.n); return true;
  }
  /** lightning from thing to thing */
  arc(x, y, z, n) { const L = this.g.world.near(x, y, z, 9).slice(0, n + 1); this.g.audio.sfx("zap", { x }); let p = [x, y, z]; L.forEach((o, i) => { const a = p, b = p = [o.x, o.y, o.z]; this.later(0.04 + i * 0.05, () => { this.lines.push({ k: 1, a, b, t: 0.16, m: 0.16 }); this.g.ruin(o, 3); }); }); }
  /** it bounces off whatever it hit */
  off(q, n) { const d = q.vx * n[0] + q.vy * n[1] + q.vz * n[2], k = 0.26 * Math.min(1, 40 / (Math.hypot(q.vx, q.vy, q.vz) || 1)); q.spent = 0.0001; q.vx = (q.vx - 2 * d * n[0]) * k + rnd(-1, 1); q.vy = (q.vy - 2 * d * n[1]) * k + rnd(0.5, 2); q.vz = (q.vz - 2 * d * n[2]) * k; q.G = 14; }
  contact(q, b) {
    q.touched = true; if (b.g.prop) this.idle(q); else this.count(q); const G = this.g;
    if (q.coins > 0 && b.coin) { q.coins--; G.coin(b); }
    if (q.first) { this.special(q, b); if (q.stuck) return true; }
    if (q.base <= 0) { if (q.ents.every(e => e.id === "pingpong") && q.coins > 0) { b.flash = 0.3; G.audio.sfx("pok", { x: q.x }); return false; } G.audio.sfx("tap", { x: q.x }); this.bounceOff(q); return true; }
    if (q.area) { const P = q.p; for (const n of this.near(q.x, q.y, b.z, q.area)) if (n !== b) this.bite(n, P, q.x); }
    const before = q.p; q.p = this.bite(b, q.p, q.x);
    if (q.hops > 0) { q.hops--; if (q.pin) q.base++; q.p = q.base; const L = this.near(q.x, q.y, q.z, 5.2).filter(n => n !== b && !q.seen.has(n)); if (L.length) { const n = L[Math.min(L.length - 1, Math.random() * 3 | 0)], d = Math.max(0.5, Math.sqrt(n._t)), v = 26; q.vx = (n.x - q.x) / d * v; q.vy = (n.y - q.y) / d * v; q.vz = (n.z - q.z) / d * v; q.G = 0; q.t = Math.min(q.t, 0.5); G.audio.sfx(q.pin ? "steel" : "boing", { x: q.x, n: q.hops }); return true; } }
    if (q.p <= 0.01) { if (q.nest && q.nest.length) { q.p = q.base = q.nest.shift(); q.sc *= 0.76; G.audio.sfx("wood", { x: q.x }); return false; } this.bounceOff(q); return true; }
    const k = Math.max(0.55, q.p / before); q.vx *= k; q.vz *= Math.max(0.7, k); return false;
  }
  bounceOff(q) { q.spent = 0.0001; q.vx = q.vx * -0.12 + rnd(-1.5, 1.5); q.vy = rnd(1, 3); q.vz = Math.abs(q.vz) * 0.1 - this.g.speed * 0.6; q.G = 14; for (const e of q.ents) if (!q.child) this.g.landed(e, { x: q.x, y: q.y, z: q.z }); }
  update(dt) {
    for (let i = this.jobs.length - 1; i >= 0; i--) { const j = this.jobs[i]; if ((j[0] -= dt) <= 0) { this.jobs.splice(i, 1); j[1](); } }
    let w = 0; for (const l of this.lines) { l.t -= dt; if (l.t > 0) this.lines[w++] = l; } this.lines.length = w; w = 0;
    for (const q of this.L) {
      q.t += dt; if (q.spent) { q.spent += dt; q.vy -= q.G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.r) { q.y = q.r; q.vy = Math.abs(q.vy) * 0.45; } this.turn(q, dt); if (q.spent < 0.7) this.L[w++] = q; continue; }
      if (q.stuck) { q.stuck -= dt; if (q.hold && !q.hold.dead) { q.x = q.hold.x; q.y = q.hold.y; q.z = q.hold.z + 0.4; } if (q.stuck <= 0) { this.boom(q); if (q.thr.glass) for (const e of q.ents) if (!q.child) this.g.landed(e, { x: q.x, y: q.y, z: q.z }); continue; } this.L[w++] = q; continue; }
      if (q.seeds && q.t > q.T * 0.45) { const e = q.seeds, n = BALLS.dandelion.n[e.lv], pw = Math.max(1, Math.round(q.p / 1)); for (let i = 0; i < n; i++) { const a = i * 2.4, R = 0.5 + 0.62 * Math.sqrt(i); const c = this.launch([Object.assign({}, e, { id: "marble", p: pw, st: null, lv: 0 })], q, { x: q.at.x + Math.cos(a) * R, y: Math.max(0.4, q.at.y + Math.sin(a) * R), z: q.at.z }, { child: true, sc: 0.6, thr: q.thr }); c.fluff = true; } this.g.audio.sfx("puff", { x: q.x }); this.g.landed(e, { x: q.x, y: q.y, z: q.z }); if (q.ents.length === 1) continue; q.seeds = null; }
      const x0 = q.x, y0 = q.y, z0 = q.z; q.vy -= q.G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; this.turn(q, dt); let stop = false;
      const nx = q.x, ny = q.y, nz = q.z, R = q.r * q.sc * 0.85, W = this.g.world, H = this.g.blocks.sweep(x0, y0, z0, nx, ny, nz, R, this.hit).map(b => [b._t, b]); let hi = 0;
      /* whatever comes first on this step of the way: a pane, or a piece of the place */
      for (let n = 0; n < 16 && !stop; n++) {
        while (hi < H.length && (H[hi][1].dead || q.seen.has(H[hi][1]))) hi++; const p = H[hi], s = W.trace(x0, y0, z0, nx, ny, nz, R, q.thru, q.seen), k = p && (!s || p[0] <= s.t) ? p[0] : s ? s.t : -1; if (k < 0) break; const x = x0 + (nx - x0) * k, y = y0 + (ny - y0) * k, z = z0 + (nz - z0) * k;
        if (p && k === p[0]) { q.seen.add(p[1]); q.x = x; q.y = y; q.z = z; stop = this.contact(q, p[1]); } else stop = this.scene(q, s, x - s.n[0] * R, y - s.n[1] * R, z - s.n[2] * R); if (stop && (q.spent || q.stuck)) { q.x = x + (s ? s.n[0] * 0.05 : 0); q.y = y; q.z = z; }
      }
      if (!stop) { q.x = nx; q.y = ny; q.z = nz; if (!q.thru && W.door(x0, y0, z0, nx, ny, nz)) q.thru = true; }
      W.prick(x0, y0, z0, q.x, q.y, q.z) && this.g.audio.sfx("pop1", { x: q.x });
      if (!stop && q.y < q.r) { q.y = q.r; q.vy = Math.abs(q.vy) * 0.5; q.vx *= 0.8; q.vz *= 0.8; if (!q.down) { q.down = true; this.g.grounded(q); } this.g.audio.sfx("floor", { x: q.x, r: q.r }); q.t += 0.35; }
      if (q.t > q.T + 1.1 || q.z < this.g.cam.z - 340) { if (!q.child && !q.thr.glass && !q.thr.set) { this.count(q); this.g.missed(q.thr.f); } if (!q.child && q.thr.glass) for (const e of q.ents) this.g.landed(e, { x: q.x, y: q.y, z: q.z }); continue; }
      this.L[w++] = q;
    }
    this.L.length = w;
  }
  turn(q, dt) { _q.setFromAxisAngle(q.ax, dt * (q.fluff ? 2 : 11)); q.rot.premultiply(_q); }
  draw(S, B) {
    const cz = this.g.cam.z;
    for (const q of this.L) {
      const n = q.ents.length, al = q.spent ? Math.max(0, 1 - q.spent / 0.7) : Math.min(1, (cz - q.z + 1) * 0.5);
      q.ents.forEach((e, i) => { const D = BALLS[e.id], a = i * 2.1 + q.t * 9, o = n > 1 ? 0.2 : 0, r = D.r * q.sc, k = q.fluff ? 21 : D.k, lb = e.st ? STICKER_COL[e.st] : 0; const x = q.x + Math.cos(a) * o, y = q.y + Math.sin(a) * o, z = q.z + i * 0.18; if (!q.spent && !q.stuck) for (let j = 1; j < 3; j++) { const u = j * 0.011; S.add(x - q.vx * u, y - (q.vy + q.G * u * 0.5) * u, z - q.vz * u, r * (1 - j * 0.12), q.rot, k, 0, al * (0.3 - j * 0.09), e.b.seed); } S.add(x, y, z, r, q.rot, k, e.id === "cherry" && q.stuck ? 9 : lb, al, e.b.seed); });
    }
    const C = [[1, 0.9, 0.6], [0.6, 0.85, 1], [1, 0.65, 0.8]];
    for (const l of this.lines) { const k = l.t / l.m; if (l.k) { let px = l.a[0], py = l.a[1], pz = l.a[2]; for (let i = 1; i < 6; i++) { const u = i / 5, j = i < 5 ? 0.22 : 0, x = l.a[0] + (l.b[0] - l.a[0]) * u + rnd(-j, j), y = l.a[1] + (l.b[1] - l.a[1]) * u + rnd(-j, j), z = l.a[2] + (l.b[2] - l.a[2]) * u + 0.15; B.add(px, py, pz, x, y, z, 0.035, 0.7 * k, 0.6 * k, 1.1 * k, 0); px = x; py = y; pz = z; } } else { const c = C[l.c]; B.add(l.a[0], l.a[1], l.a[2], l.b[0], l.b[1], l.b[2], 0.05 * k + 0.01, c[0] * k, c[1] * k, c[2] * k, 1); } }
  }
}
