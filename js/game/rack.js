/* SHATTER RUN // rack.js — your rack: which balls, in what order, with what stuck on them. All the sums live here,
   so the shop can show the same PWR the throw will use. */
import { BALLS } from "./balls.js?v=57";
import { BALL_T, STICKER_T, TOY_T } from "./text.js?v=57";

export const MULT = [0, 1, 1.5, 2, 2.6];                    // balls thrown together
export const STICKERS = { heavy: 5, two: 7, fragile: 4, rts: 5, paint: 3, volt: 5, up: 4, first: 4, last: 6, cash: 4 };   // price
export const STICKER_COL = { heavy: 3, two: 1, fragile: 3, rts: 2, paint: 1, volt: 1, up: 2, first: 2, last: 1, cash: 2 };
export const TOYS = { duck: 0, cat: 0, crown: 0, metro: 0, spring: 0, bandage: 0, pinwheel: 0, tape: 0, dumbbell: 1, hourglass: 1, domino: 1, socks: 1, odd: 1, piggy: 1, dice: 1, ladder: 2, train: 2, stool: 2 };   // rarity
export const BAGS = {
  marbles: { slots: ["marble", "marble", "marble", "marble", "bowling"], coins: 4 },
  pool: { slots: ["marble", "cue", "marble", "marble", "eight"], coins: 4, need: 2 },
  bowling: { slots: ["golf", "bowling", "bowling"], coins: 6, need: 4 },
  lost: { slots: null, coins: 9, need: 6 },
};
const NOP = { pingpong: 1, water: 1, egg: 1 };              // these never carry PWR
let uid = 1;
export const ball = (id, lv, st) => ({ id, lv: lv || 0, st: st || null, grow: 0, age: 0, seed: Math.random(), uid: uid++ });
export const slotsOf = (b) => BALLS[b.id].slots || 1;
export const pick = (a) => a[Math.random() * a.length | 0];

export class Rack {
  constructor() { this.slots = []; this.pocket = null; this.toys = []; this.cap = 5; }
  has(t) { return this.toys.includes(t); }
  get size() { return this.cap + (this.has("ladder") ? 1 : 0); }
  get used() { let n = 0; for (const b of this.slots) n += slotsOf(b); return n; }
  fits(b) { return this.used + slotsOf(b) <= this.size; }
  /** what every ball in the rack is worth right now, in throwing order. [{ b, i, id, lv, st, p, max, first, last, pos }] */
  eval(coins) {
    const L = this.slots, n = L.length, E = L.map((b, i) => {
      if (b.id === "crystal") { let j = i + 1; while (j < n && (L[j].id === "crystal" || L[j].id === "egg")) j++; const o = L[j]; if (o) return { b, i, id: o.id, lv: Math.max(o.lv, b.lv), st: b.st || o.st, grow: o.grow, copy: true }; return { b, i, id: "marble", lv: b.lv, st: b.st, grow: 0, copy: true }; }
      return { b, i, id: b.id, lv: b.lv, st: b.st, grow: b.grow };
    });
    const live = E.filter(e => e.id !== "egg"), ids = L.map(b => b.id), odd = this.has("odd") && new Set(ids).size === ids.length;
    live.forEach((e, k) => { e.pos = k; e.first = k === 0; e.last = k === live.length - 1; this.worth(e, live[k - 1], L, coins, odd); });
    for (const e of E) if (e.id === "egg") { e.p = 0; e.pos = -1; } return E;
  }
  worth(e, prev, L, coins, odd) {
    const D = BALLS[e.id], l = e.lv; if (NOP[e.id]) { e.p = 0; return e; }
    let p = D.p[l]; if (e.id === "eight") p = e.last ? D.n[l] : 1; else if (e.id === "snow") p = D.p[l] * ((e.pos || 0) + 1); else if (e.id === "foil") p += e.grow || 0;
    let add = 0; if (prev && prev.id === "cue") add += BALLS.cue.n[prev.lv]; if (e.st === "first" && e.first) add += 4;
    if (this.has("socks") && L && ((L[e.i - 1] && L[e.i - 1].id === e.b.id) || (L[e.i + 1] && L[e.i + 1].id === e.b.id))) add += 2; if (odd) add += 2; if (this.has("piggy") && e.first) add += Math.floor((coins || 0) / 5);
    const mul = (e.st === "heavy" ? 1.5 : 1) * (e.st === "last" && e.last ? 2 : 1), fin = (v) => { let q = v + add; if (this.has("pinwheel") && q <= 2) q += 1; if (this.has("dumbbell") && q >= 5) q += 3; return Math.ceil(q * mul - 1e-6); };
    if (e.id === "roulette") { e.lo = fin(0); e.max = fin(D.n[l]); e.p = Math.round((e.lo + e.max) / 2); e.roll = () => fin(Math.floor(Math.random() * (D.n[l] + 1))); } else e.p = fin(p); return e;
  }
  /** the ball in the pocket is thrown first, on its own terms */
  evalPocket(coins) { const b = this.pocket; if (!b) return null; const e = { b, i: -9, id: b.id === "crystal" ? "marble" : b.id, lv: b.lv, st: b.st, grow: b.grow, pos: 0, first: false, last: false }; if (b.id === "egg") { e.p = 0; return e; } return this.worth(e, null, null, coins, false); }
  canMerge(a, b) { return a && b && a !== b && a.id === b.id && a.lv === b.lv && a.lv < 2 && a.id !== "egg"; }
  /** a goes into b */
  merge(a, b) { b.lv++; b.st = b.st || a.st; b.grow = (b.grow || 0) + (a.grow || 0); return b; }
  sellPrice(b) { const D = BALLS[b.id]; return b.id === "gold" ? D.price + b.lv * 5 : Math.max(1, Math.floor(D.price * [0.5, 1.1, 2.4][b.lv]) + (b.st ? 1 : 0)); }
  /** one more frame went by: eggs get older. returns the balls that hatched */
  tickEggs() { const out = []; for (const b of [...this.slots, this.pocket]) if (b && b.id === "egg" && ++b.age >= 6) { b.id = pick(["gold", "crystal", "eight", "disco", "wrecking"].filter(k => k !== "wrecking" || this.used + 1 <= this.size)); b.lv = b.id === "eight" || b.id === "disco" ? 1 : 0; b.age = 0; out.push(b); } return out; }
}

/** one line of Japanese with this level's number in it */
export function describe(id, lv, b) {
  const D = BALLS[id], t = BALL_T[id][1]; let n = D.n ? D.n[lv] : ""; if (id === "egg") n = 6 - (b ? b.age : 0); if (id === "matryoshka") { const p = D.p[lv]; n = [p, Math.ceil(p * 0.6), Math.ceil(p * 0.3)].join("→"); }
  return t.replace("{n}", n);
}
export const nameOf = (o) => (o.kind === "toy" ? TOY_T[o.id][0] : o.kind === "sticker" ? STICKER_T[o.id][0] : BALL_T[o.id][0]);

/** what the bench has for sale. w = world 0.., luck shifts to rarer things */
export function stockOne(w, kind, own) {
  if (kind === "sticker") { const id = pick(Object.keys(STICKERS)); return { kind, id, price: STICKERS[id] }; }
  const want = Math.random(), r = want < 0.05 + w * 0.025 ? 2 : want < 0.42 + w * 0.05 ? 1 : 0, L = Object.keys(BALLS).filter(k => BALLS[k].rar === r);
  // now and then the shelf remembers what you already carry
  if (own && own.length && Math.random() < 0.3) { const o = pick(own); if (o.id !== "egg" && o.lv < 2) return { kind: "ball", id: o.id, price: BALLS[o.id].price }; }
  const id = pick(L); return { kind: "ball", id, price: BALLS[id].price };
}
/** one capsule. have = toys you own */
export function capsule(have, dice, w) {
  const d = dice ? 2 : 1, r = Math.random(); let rar = r < 0.03 * d ? 3 : r < 0.15 * d + 0.02 * w ? 2 : r < 0.5 ? 1 : 0;
  if (rar === 3) { const id = pick(["gold", "wrecking", "crystal"]); return { rar, kind: "ball", id, lv: 1 }; }
  for (let k = rar; k >= 0; k--) { const L = Object.keys(TOYS).filter(t => TOYS[t] === k && !have.includes(t)); if (L.length) return { rar: k, kind: "toy", id: pick(L) }; }
  return { rar: 1, kind: "ball", id: pick(Object.keys(BALLS).filter(k => BALLS[k].rar === 1)), lv: 1 };
}
