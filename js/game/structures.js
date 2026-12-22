/* SHATTER RUN // structures.js — what stands on the road. Every builder makes one group of tiles with (usually) one core. */
import { T } from "./blocks.js?v=51";
const R = (a, b) => a + Math.random() * (b - a), I = (n) => Math.random() * n | 0, side = () => Math.random() < 0.5 ? -1 : 1;
export const CY = 2.7;
/* pixel art, drawn in glass */
const ART = {
  heart: [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."],
  invader: ["..X...X..", "...XXX...", ".XX.X.XX.", "XXXXXXXXX", "X.XXXXX.X", "X.X...X.X"],
  skull: [".XXXXX.", "XXXXXXX", "X..X..X", "XXXXXXX", ".XX.XX.", ".X.X.X."],
  star: ["...X...", "...X...", "XXXXXXX", ".XXXXX.", ".XX.XX.", "XX...XX"],
  cat: ["X.....X", "XX...XX", "XXXXXXX", "X.XXX.X", "XXX.XXX", ".XXXXX."],
  smile: [".XXXXX.", "XX.X.XX", "XXXXXXX", "X.XXX.X", "XX...XX", ".XXXXX."],
  bolt: ["...XXX", "..XXX.", ".XXXXX", "...XX.", "..XX..", ".XX..."],
  crown: ["X..X..X", "XX.X.XX", "XXXXXXX", "XXXXXXX", "XXXXXXX"],
};
/** S: { B: Blocks, z, lv: difficulty 0…, col(t, u): colour at 0..1, thick, thp, gold, bomb } */
const tile = (S, g, x, y, z, w, h, t, o) => {
  let type = T.GLASS, hp = 1; const r = Math.random();
  if (!(o && o.plain)) { if (r < S.gold) type = T.GOLD; else if (r < S.gold + S.bomb) type = T.BOMB; else if (r < S.gold + S.bomb + S.thick) { type = T.THICK; hp = S.thp; } }
  return S.B.add(g, x, y, z, w, h, (o && o.d) || 0.16, type, S.col(t), Object.assign({ hp, xp: type === T.GOLD ? 6 : type === T.THICK ? 2 : 1 }, o));
};
const core = (S, g, x, y, z, o) => { const c = S.B.add(g, x, y, z, 0.95, 1.15, 0.95, T.CORE, [1.5, 0.5, 1.3], Object.assign({ hp: S.chp, spin: 2.4, xp: 5 }, o)); g.core = c; return c; };
/** the hole a core sits in: skip tiles overlapping it */
const hole = (x, y, cx, cy, r) => Math.abs(x - cx) < r && Math.abs(y - cy) < r;

export const KINDS = {
  wall(S) {
    const g = S.B.group(0, 0, S.z), nx = 9, ny = 5, p = 1.12, cx = (I(5) - 2) * p, cy = 0.75 + (1 + I(3)) * p;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = (i - 4) * p, y = 0.75 + j * p; if (hole(x, y, cx, cy, 0.3)) continue; tile(S, g, x, y, 0, 1.04, 1.04, (i + j) / 13); }
    core(S, g, cx, cy, 0); return 0;
  },
  brick(S) {
    const g = S.B.group(0, 0, S.z, { sway: S.lv > 2 ? 0.8 : 0, swayF: 1.1 }), cx = side() * R(0.8, 2.6), cy = R(1.6, 4.2);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 6; i++) { const x = (i - 2.5 + (j % 2 ? 0.5 : 0)) * 1.5 - 0.35, y = 0.45 + j * 0.68; if (hole(x, y, cx, cy, 0.75)) continue; tile(S, g, x, y, 0, 1.42, 0.6, j / 8); }
    core(S, g, cx, cy, 0); return 0;
  },
  wheel(S) {
    const g = S.B.group(0, CY + 0.3, S.z, { spin: side() * R(0.35, 0.7) * (1 + S.lv * 0.07) }); let ci = I(12);
    for (const [r, n, w] of [[1.05, 6, 0.95], [2.15, 12, 1.0], [3.2, 18, 1.0]]) for (let i = 0; i < n; i++) { const a = i / n * 6.2832; if (n === 12 && i === ci) { core(S, g, Math.cos(a) * r, Math.sin(a) * r, 0); continue; } tile(S, g, Math.cos(a) * r, Math.sin(a) * r, 0, 0.98, w, r / 3.4, { roll: a }); }
    tile(S, g, 0, 0, 0, 0.9, 0.9, 0, {}); return 2;
  },
  pillars(S) {
    const g = S.B.group(0, 0, S.z), n = 7, ci = I(n);
    for (let i = 0; i < n; i++) { const x = (i - 3) * 1.45, z = -Math.abs(i - 3) * 1.3 * (S.flip = S.flip || side()), h = 5 + I(2); for (let j = 0; j < h; j++) { const y = 0.5 + j * 0.92; if (i === ci && j === 2) { core(S, g, x, y, z); continue; } tile(S, g, x, y, z, 0.86, 0.86, (i + j * 0.6) / 9, { d: 0.86 }); } }
    return 4;
  },
  tunnel(S) {
    const g = S.B.group(0, CY, S.z, { spin: side() * 0.25 }), N = 5;
    for (let k = 0; k < N; k++) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 + k * 0.2; tile(S, g, Math.cos(a) * 2.6, Math.sin(a) * 2.3, -k * 2.6, 0.95, 1.15, k / N + i * 0.02, { roll: a }); }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i || j) tile(S, g, i * 1.05, j * 1.05, -N * 2.6, 1, 1, 0.9);
    core(S, g, 0, 0, -N * 2.6); return 13;
  },
  pyramid(S) {
    const g = S.B.group(0, 0, S.z), n = 6;
    for (let j = 0; j < n; j++) for (let i = 0; i < 9 - j * 1.5; i++) { const w = 9 - j * 1.5, x = (i - (Math.ceil(w) - 1) / 2) * 1.1, y = 0.6 + j * 1.0; if (j === 2 && i === 2) { core(S, g, x, y, j * -0.5); continue; } tile(S, g, x, y, j * -0.5, 1.02, 0.92, j / n, { d: 0.5 }); }
    return 3;
  },
  art(S) {
    const k = ARTS[S.theme] || Object.keys(ART), A = ART[k[I(k.length)]], p = 0.94, W = A[0].length, H = A.length, g = S.B.group(0, CY + 0.35, S.z, { bob: 0.25, bobF: 1.6, sway: S.lv > 1 ? 1.1 : 0.4, swayF: 0.9 });
    const cells = []; A.forEach((row, j) => [...row].forEach((c, i) => { if (c === "X") cells.push([i, j]); }));
    const c = cells[I(cells.length)];
    for (const [i, j] of cells) { const x = (i - (W - 1) / 2) * p, y = ((H - 1) / 2 - j) * p; if (i === c[0] && j === c[1]) core(S, g, x, y, 0); else tile(S, g, x, y, 0, 0.88, 0.88, (i + j) / (W + H), { d: 0.34 }); }
    return 0;
  },
  helix(S) {
    const g = S.B.group(0, CY, S.z, { spin: side() * 0.5 }), n = 34;
    for (let i = 0; i < n; i++) for (const s of [0, Math.PI]) { const a = i * 0.36 + s; tile(S, g, Math.cos(a) * 2.2, Math.sin(a) * 2.0, -i * 0.4, 1.3, 0.5, i / n, { roll: a, d: 0.3 }); }
    core(S, g, 0, 0, -n * 0.2); tile(S, g, 0, 0, 0, 1.4, 1.4, 0.5); return 13;
  },
  doors(S) {
    const g = S.B.group(0, 0, S.z, { split: 2.2, swayF: 1.5 + S.lv * 0.1 });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) tile(S, g, s * (0.55 + i * 1.08), 0.75 + j * 1.08, 0, 1.0, 1.0, i / 4, { side: s });
    core(S, g, 0, CY + R(-0.6, 0.9), -1.2); return 1;
  },
  cluster(S) {   // one good bomb takes the lot
    const g = S.B.group(0, CY, S.z, { sway: 0.5 });
    for (let i = 0; i < 40; i++) { const a = i * 2.39996, r = 0.62 * Math.sqrt(i); const b = i % 8 === 3; S.B.add(g, Math.cos(a) * r, Math.sin(a) * r * 0.72, -I(4) * 0.8, 0.8, 0.8, 0.8, b ? T.BOMB : T.GLASS, S.col(r / 4), { roll: a }); }
    return 3;
  },
  fan(S) {   // two counter-turning crosses
    let ex = 0; for (const s of [-1, 1]) { const g = S.B.group(0, CY + 0.2, S.z - (s > 0 ? 3 : 0), { spin: s * (0.5 + S.lv * 0.05) }); for (let k = 0; k < 4; k++) for (let i = 1; i < 6; i++) { const a = k * Math.PI / 2; if (k === 1 && i === 3) { core(S, g, 0, i * 0.98, 0); continue; } tile(S, g, Math.cos(a) * i * 0.98, Math.sin(a) * i * 0.98, 0, 0.92, 1.5 - i * 0.1, i / 6, { roll: a }); } tile(S, g, 0, 0, 0, 0.92, 0.92, 0); ex = 3; } return ex;
  },
  shutter(S) {   // steel bars that slide over a wall
    KINDS.wall(S); const g = S.B.group(0, 0, S.z + 1.6, { sway: 2.6, swayF: 1.3 });
    for (let i = -2; i <= 2; i++) S.B.add(g, i * 2.5, 3, 0, 0.7, 5.6, 0.2, T.STEEL, [0.4, 0.4, 0.45], { hp: 1e9 });
    return 2;
  },
  /* ---- shapes that belong to one world ---- */
  doorway(S) {   // dreamcore: a door the size of a house
    const g = S.B.group(0, 0, S.z, { sway: 0.5, swayF: 0.6 }), p = 0.98;
    for (let i = -3; i <= 3; i++) for (let j = 0; j < 7; j++) { const fr = Math.abs(i) === 3 || j === 6, x = i * p, y = 0.6 + j * p * 0.92; if (i === 2 && j === 3) { core(S, g, x, y, 0); continue; } tile(S, g, x, y, fr ? 0.3 : 0, 0.92, 0.84, fr ? 0.05 : 0.95, { d: fr ? 0.5 : 0.14, plain: fr }); }
    return 0;
  },
  stairs(S) {   // stairs to nowhere
    const g = S.B.group(0, 0, S.z), s = side();
    for (let i = 0; i < 9; i++) for (let j = 0; j <= Math.min(5, i * 0.7); j++) { const x = s * (i - 4) * 1.05, y = 0.5 + j * 0.86; if (i === 7 && j === 2) { core(S, g, x, y, 0); continue; } tile(S, g, x, y, 0, 0.98, 0.78, i / 9, { d: 0.9 }); }
    for (let i = 0; i < 4; i++) tile(S, g, -s * (i * 1.05), 3 + i * 0.7, -1.5, 0.98, 0.4, 0.2, { d: 0.9 });
    return 1;
  },
  arch(S) {   // poolrooms: a tiled archway
    const g = S.B.group(0, 0, S.z);
    for (let r = 0; r < 3; r++) { const rr = 2.0 + r * 0.95, n = 8 + r * 3; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; tile(S, g, Math.cos(a) * rr, 1.9 + Math.sin(a) * rr, 0, 0.9, Math.PI * rr / n * 0.94, r / 3, { roll: a, d: 0.5 }); } for (const s of [-1, 1]) tile(S, g, s * rr, 0.95, 0, 0.9, 1.7, r / 3, { d: 0.5 }); }
    for (let i = -1; i <= 1; i++) for (let j = 0; j < 3; j++) if (i || j !== 1) tile(S, g, i * 1.1, 0.8 + j * 1.1, -1.2, 1.02, 1.02, 0.9);
    core(S, g, 0, 1.9, -1.2); return 1;
  },
  sun(S) {   // vaporwave: the striped sun
    const g = S.B.group(0, CY + 0.4, S.z, { bob: 0.3, bobF: 0.8 }), rad = 3.1; let c = null;
    for (let j = 0; j < 8; j++) { const y = -rad + 0.4 + j * 0.8, half = Math.sqrt(Math.max(0, rad * rad - y * y)), n = Math.max(1, Math.round(half * 2 / 1.0)), h = 0.3 + j * 0.065; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (half * 2 / n); if (j === 5 && !c && i === (n >> 1) + 1) { c = core(S, g, x, y, 0); continue; } tile(S, g, x, y, 0, half * 2 / n * 0.95, h, 1 - j / 8, { plain: j < 2 }); } }
    return 0;
  },
  balloon(S) {   // frutiger aero: a glassy globe
    const g = S.B.group(0, CY + 0.2, S.z - 2.5, { bob: 0.5, bobF: 1.3, sway: 0.8, swayF: 0.7 }), rad = 2.5;
    for (let i = 0; i < 58; i++) { const y = 1 - (i + 0.5) / 29, r = Math.sqrt(1 - y * y), a = i * 2.39996; tile(S, g, Math.cos(a) * r * rad, y * rad, Math.sin(a) * r * rad, 0.86, 0.86, (y + 1) / 2, { roll: a, d: 0.22 }); }
    core(S, g, 0, 0, 0); return 4;
  },
  cells(S) {   // backrooms: wall behind wall behind wall
    for (let k = 0; k < 3; k++) { const g = S.B.group(0, 0, S.z - k * 3.4), gap = I(5) - 2; for (let i = -3; i <= 3; i++) for (let j = 0; j < 4; j++) { if (i === gap && j < 3 && k < 2) continue; if (k === 2 && i === gap && j === 1) { core(S, g, i * 1.36, 0.8 + j * 1.3, 0); continue; } tile(S, g, i * 1.36, 0.8 + j * 1.3, 0, 1.28, 1.22, (i + 3) / 7 * 0.6 + k * 0.2); } }
    return 7;
  },
  /* ---- not in the random list ---- */
  gold(S) {
    const g = S.B.group(0, CY, S.z, { spin: 0.4 });
    for (let k = 0; k < 9; k++) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832 + k * 0.26; S.B.add(g, Math.cos(a) * 1.9, Math.sin(a) * 1.7, -k * 3, 0.85, 0.85, 0.3, T.GOLD, [1, 0.7, 0.2], { roll: a, xp: 3 }); }
    return 27;
  },
};
const ARTS = { cyber: ["invader", "skull", "bolt"], aero: ["smile", "heart", "star"], dream: ["cat", "heart", "star"], pool: ["smile", "crown", "heart"], vapor: ["bolt", "crown", "heart"], back: ["skull", "smile"] };
/** what each world is made of: [kind, weight, from difficulty] */
const MIX = {
  cyber: [["wall", 1, 0], ["wheel", 1.4, 0], ["art", 1, 0], ["tunnel", 1.4, 0], ["cluster", 0.8, 0], ["fan", 1, 1], ["helix", 1, 1], ["shutter", 1, 3]],
  aero:  [["balloon", 2.4, 0], ["art", 1.2, 0], ["cluster", 1.2, 0], ["wheel", 1, 0], ["helix", 0.8, 0], ["fan", 0.8, 0]],
  dream: [["doorway", 2, 0], ["stairs", 2, 0], ["art", 1.8, 0], ["balloon", 0.6, 0], ["wheel", 0.6, 0]],
  pool:  [["arch", 2.4, 0], ["pillars", 1.6, 0], ["brick", 1.4, 0], ["art", 0.6, 0], ["cluster", 0.8, 0]],
  vapor: [["sun", 2.2, 0], ["pyramid", 2, 0], ["pillars", 1.2, 0], ["art", 0.8, 0], ["doors", 0.8, 0], ["fan", 0.6, 0]],
  back:  [["cells", 2.4, 0], ["doors", 1.8, 0], ["brick", 1.2, 0], ["wall", 1, 0], ["shutter", 1, 0], ["art", 0.5, 0]],
};
let last = "";
export function pickKind(theme, lv) {
  const L = MIX[theme].filter(k => k[2] <= lv && k[0] !== last); let t = 0; for (const k of L) t += k[1];
  let r = Math.random() * t; for (const k of L) { r -= k[1]; if (r <= 0) return last = k[0]; } return last = L[0][0];
}

/** boss: a big gem inside turning rings of armour; three layouts */
export function buildBoss(B, z, idx, hp, col, follow) {
  const kind = idx % 3, g = B.group(0, CY + 0.7, z, { follow, boss: true, sway: 1.5, swayF: 0.7, bob: 0.35, bobF: 1.1, keep: true });
  const big = B.add(g, 0, 0, 0, 1.9, 2.3, 1.9, T.BOSS, [1.5, 0.45, 0.7], { hp, spin: 1.1, xp: 60, big: true });
  const ring = B.group(0, CY + 0.7, z + 1.2, { follow: follow - 1.2, sway: 1.5, swayF: 0.7, bob: 0.35, bobF: 1.1, ph: g.ph, spin: 0.55 + idx * 0.06, armor: true, keep: true });
  const r2 = B.group(0, CY + 0.7, z + 0.5, { follow: follow - 0.5, sway: 1.5, swayF: 0.7, bob: 0.35, bobF: 1.1, ph: g.ph, spin: -0.4 - idx * 0.05, armor: true, keep: true });
  return { g, big, ring, r2, kind, col };
}
export function bossArmor(B, boss, hp) {
  const put = (g, a, r, w, h, t) => B.add(g, Math.cos(a) * r, Math.sin(a) * r, 0, w, h, 0.3, hp > 1 ? T.THICK : T.GLASS, boss.col(t), { roll: a, hp, xp: 1 });
  const { ring, r2, kind } = boss; if (ring.tiles.length > 6) return;
  if (kind === 0) { for (let i = 0; i < 9; i++) put(ring, i / 12 * 6.283, 1.45, 0.9, 0.72, i / 9); for (let i = 0; i < 20; i++) put(r2, i / 20 * 6.283, 2.7, 0.8, 0.8, i / 20); }
  else if (kind === 1) { for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) put(ring, k / 3 * 6.283, 0.7 + i * 0.95, 0.9, 1.25, i / 4); for (let i = 0; i < 16; i++) if (i % 4) put(r2, i / 16 * 6.283, 2.9, 0.9, 1.05, i / 16); }
  else { for (let i = 0; i < 6; i++) put(ring, i / 6 * 6.283, 1.2, 0.8, 1.0, i / 6); for (let i = 0; i < 24; i++) put(r2, i * 0.39, 1.7 + i * 0.075, 0.6, 0.6, i / 24); }
}
