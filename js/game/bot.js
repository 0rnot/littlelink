/* SHATTER RUN // bot.js — plays by itself for tests (?cd=1&auto=feet). Never loaded into the pointer path otherwise. */
import { T } from "./blocks.js?v=51";
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export class Bot {
  /** mode: feet (aims at the legs), center (holds in the middle), mash (taps anywhere), idle */
  constructor(game, mode, build) { this.g = game; this.mode = mode; this.build = build; this.t = 0; this.wait = 0.4; this.hold = 0; game.input.lastPt = { x: 0, y: 0 }; }
  aimAt(x, y, z) { const g = this.g, v = g._v.set(x, y, z).project(g.camera); g.input.lastPt = { x: clamp(v.x, -1, 1), y: clamp(v.y, -1, 1) }; }
  update(dt) {
    const g = this.g; this.t += dt; if (g.state === "bench") { this.shop(dt); return; } if (g.state !== "play") return; this.wait -= dt;
    if (this.mode === "idle") return;
    if (this.mode === "center") { g.input.lastPt = { x: 0, y: 0 }; if (!g.held) g.down(); if (g.loaded.length >= g.max() || (g.held && !g.queue.length && g.loaded.length)) g.release(); return; }
    if (this.mode === "mash") { if (this.wait <= 0) { this.wait = 0.22; g.input.lastPt = { x: Math.random() * 1.2 - 0.6, y: Math.random() * 0.9 - 0.5 }; g.down(); g.release(); } return; }
    if (g.inFree) { const L = g.blocks.groups.filter(q => q.rush && g.cam.z - q.z > 4 && g.cam.z - q.z < 40); const q = L.sort((a, b) => b.z - a.z)[0]; if (q) { const b = q.tiles.find(t => !t.dead); if (b) this.aimAt(b.x, b.y, b.z); } if (!g.held) g.down(); return; }
    if (g.held && !g.loaded.length) g.release();
    const f = g.cur; if (!f || !f.built) return; const d = g.cam.z - f.front; if (d > 34) return;
    if (this.wait > 0) return; const b = this.target(f); if (!b) return;
    this.aimAt(b.x, b.y, b.z + b.ez); if (!g.held) { g.down(); this.want = this.need(b); this.wait = 0.05; return; }
    const p = this.power(g.loaded); if (p >= b.hp || g.loaded.length >= g.max() || !g.queue.length) { g.release(); this.wait = 0.75; }
  }
  power(L) { let p = 0; for (const e of L) p += e.p; return p * [0, 1, 1.5, 2, 2.6][L.length]; }
  need(b) { return b.hp; }
  target(f) {
    let best = null, bs = 1e9; for (const g of f.g) { if (this.g.blocks.standing(g) <= 0) continue; for (const b of g.tiles) if (!b.dead && !b.free && b.anc && !b.stat) { const s = b.hp + Math.abs(b.x) * 0.05 - b.z * 0.02; if (s < bs) { bs = s; best = b; } } if (best) return best; }
    if (!best) for (const g of f.g) for (const b of g.tiles) if (!b.dead && !b.free && !b.stat && this.g.blocks.standing(g) > 0) { const s = -b.hp; if (s < bs) { bs = s; best = b; } } return best;
  }
  shop() { if (this.g.t - (this.st || 0) < 0.6) return; this.st = this.g.t; if (this.g.ui.autoShop) { if (this.g.ui.autoShop(this.build)) return; } this.g.closeBench(); }
}
