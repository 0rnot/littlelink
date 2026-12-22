/* SHATTER RUN // bot.js — plays by itself for tests (?cd=1&auto=feet). Never loaded into the pointer path otherwise. */
import { T } from "./blocks.js?v=58";
const g0 = (b) => b.g;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Bot {
  /** mode: pro (knows what falls on what, starts early), feet (aims at the legs), center (holds in the middle), mash (taps anywhere), idle */
  constructor(game, mode, build) { this.g = game; this.mode = mode; this.build = build; this.t = 0; this.wait = 0.4; this.hold = 0; game.input.lastPt = { x: 0, y: 0 }; }
  aimAt(x, y, z) { const g = this.g; g.camera.updateMatrixWorld(); const v = g._v.set(x, y, z).project(g.camera); g.input.lastPt = { x: clamp(v.x, -1, 1), y: clamp(v.y, -1, 1) }; }
  update(dt) {
    const g = this.g; this.t += dt; if (g.state === "bench") { this.shop(dt); return; } if (g.state !== "play") return; this.wait -= dt;
    if (this.mode === "idle") return;
    if (this.mode === "center") { g.input.lastPt = { x: 0, y: 0 }; if (!g.held) g.down(); if (g.loaded.length >= g.max() || (g.held && !g.queue.length && g.loaded.length)) g.release(); return; }
    if (this.mode === "mash") { if (this.wait <= 0) { this.wait = 0.22; g.input.lastPt = { x: Math.random() * 1.2 - 0.6, y: Math.random() * 0.9 - 0.5 }; g.down(); g.release(); } return; }
    if (g.inFree) { const L = g.blocks.groups.filter(q => q.rush && g.cam.z - q.z > 4 && g.cam.z - q.z < 40); const q = L.sort((a, b) => b.z - a.z)[0]; if (q) { const b = q.tiles.find(t => !t.dead); if (b) this.aimAt(b.x, b.y, b.z); } if (!g.held) g.down(); return; }
    if (g.held && !g.loaded.length) g.release();
    const f = g.cur; if (!f || !f.built) return; const d = g.cam.z - f.front; if (d > (this.mode === "pro" ? 52 : 34)) return;
    if (this.wait > 0) return; const c = this.mode === "good" || this.mode === "pro" ? this.coin(f, d) : null; if (c) { this.aimAt(c.x, c.y, c.z + c.ez); g.down(); g.release(); this.wait = 0.55; return; } const b = this.target(f); if (!b) return;
    this.aimAt(b.x, b.y, b.z + b.ez); if (!g.held) { g.down(); this.want = this.need(b); this.wait = 0.05; return; }
    const p = this.power(g.loaded); if (p >= b.hp || g.loaded.length >= g.max() || !g.queue.length) { g.release(); this.wait = 0.75; }
  }
  power(L) { let p = 0; for (const e of L) p += e.p; return p * [0, 1, 1.5, 2, 2.6][L.length]; }
  need(b) { return b.hp; }
  /** a coin pane worth a cheap ball while there is time */
  coin(f, d) {
    if (d < 15 || g0(this).loaded.length) return null; const q = this.g.queue[0]; if (!q || q.p > 3 || this.g.queue.length < 3) return null; let best = null, bs = 1e9; for (const g of f.g) for (const b of g.tiles) if (b.coin && !b.dead && !b.free && b.hp <= q.p + 0.01 && this.seen(b)) { const s = Math.abs(b.x) + Math.abs(b.y - 2); if (s < bs) { bs = s; best = b; } } return best;
  }
  /** nothing in front of it */
  seen(b) { const g = this.g, c = g.camera.position, d = g._d.set(b.x - c.x, b.y - c.y, b.z - c.z).normalize(), h = g.blocks.ray(c, d, 92, 0); return !!h && (h.b === b || Math.abs(h.b.z - b.z) < 0.3 && Math.hypot(h.b.x - b.x, h.b.y - b.y) < 0.3); }
  target(f) {
    if (this.mode === "pro") { const t = this.best(f); if (t !== undefined) return t; }
    if (this.mode === "good") { let best = null, bs = 1e9; for (const g of f.g) { if (this.g.blocks.standing(g) <= 0 || g.strains.length) continue; const L = g.tiles.filter(b => !b.dead && !b.free && b.anc && !b.stat); if (!L.length) continue; const cx = L.reduce((a, b) => a + b.x, 0) / L.length; for (const b of L) { const vis = this.seen(b) ? 0 : 6, side = -Math.abs(b.x - cx) * 0.35, s = b.hp + vis + side + (g.z < f.z - 0.5 ? 1 : 0); if (s < bs) { bs = s; best = b; } } } if (best) return best; if (f.g.some(g => g.strains.length)) return null; }
    let best = null, bs = 1e9; for (const g of f.g) { if (this.g.blocks.standing(g) <= 0) continue; for (const b of g.tiles) if (!b.dead && !b.free && b.anc && !b.stat) { const s = b.hp + Math.abs(b.x) * 0.05 - b.z * 0.02; if (s < bs) { bs = s; best = b; } } if (best) return best; }
    if (!best) for (const g of f.g) for (const b of g.tiles) if (!b.dead && !b.free && !b.stat && this.g.blocks.standing(g) > 0) { const s = -b.hp; if (s < bs) { bs = s; best = b; } } return best;
  }
  /** the cheapest piece to bring down; one that lands on the rest counts double, and of a row the end one, by its inner leg */
  best(f) {
    const B = this.g.blocks, K = B.constructor; let out, low = 1e9, wait = false; for (const g of f.g) { if (B.standing(g) <= 0 || g.on) continue; if (g.strains.length) { wait = true; continue; } const m = ++K.stamp, P = []; for (const b of g.tiles) { if (b.mark === m || b.dead || b.free || b.stat) continue; const L = B.flood(b, m), A = L.filter(t => t.anc).sort((a, c) => a.hp - c.hp), n0 = g.feet[b.foot] || 0, k = A.length - Math.floor(n0 * g.keep + 1e-6); if (A.length) P.push({ A, cost: A.slice(0, Math.max(1, k)).reduce((s, t) => s + t.hp, 0), x: A.reduce((s, t) => s + t.x, 0) / A.length }); }
      if (!P.length) continue; P.sort((a, b) => a.x - b.x); for (const p of P) { let cost = p.cost * (g.hits ? 0.4 : 1) * (g.z < f.z - 0.5 ? 1.2 : 1), t = p.A.find(q => this.seen(q)) || p.A[0]; if (P.length > 1) { const e = p === P[0] ? 1 : p === P[P.length - 1] ? -1 : 0; if (e) { cost *= 0.5; t = [...p.A].sort((a, b) => (b.x - a.x) * e)[0]; } } if (cost < low) { low = cost; out = t; } } }
    return out || (wait ? null : undefined);
  }
  shop() { if (this.g.t - (this.st || 0) < 0.6) return; this.st = this.g.t; if (this.g.ui.autoShop) { if (this.g.ui.autoShop(this.build)) return; } this.g.closeBench(); }
}
