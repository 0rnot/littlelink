/* SHATTER RUN // structures.js — the glass things of each world, and the one big thing at the end of it.
   Every builder puts tiles into one group (a few use two). `foot` tiles hold the rest up; blocks.js works out what falls. */
import { T, SH } from "./blocks.js?v=56";
const R = (a, b) => a + Math.random() * (b - a), I = (n) => Math.random() * n | 0, side = () => (Math.random() < 0.5 ? -1 : 1), PI = Math.PI, TAU = PI * 2;

/* S: { B, z, hp: strength of a foot, col(t): glass colour 0..1, fr, fr2: frame colours, lamp, lamp2 } */
const pane = (S, g, x, y, z, w, h, t, o) => S.B.add(g, x, y, z, w, h, (o && o.d) || 0.12, Object.assign({ c: S.col(t) }, o));
const foot = (S, g, x, y, z, w, h, d, o) => S.B.add(g, x, y, z, w, h, d, Object.assign({ c: S.col(0.5), t: T.THICK, hp: S.hp, anc: 1, sup: 1 }, o));
const bar = (S, g, x, y, z, w, h, d, o) => S.B.add(g, x, y, z, w, h, d, Object.assign({ c: S.fr, t: T.FRAME, hp: S.fh, snd: 1 }, o));
const lamp = (S, g, x, y, z, w, h, d, o) => S.B.add(g, x, y, z, w, h, d, Object.assign({ c: S.lamp, t: T.LAMP, snd: 2 }, o));
const ball = (S, g, x, y, z, r, t, o) => S.B.add(g, x, y, z, r * 2, r * 2, r * 2, Object.assign({ c: S.col(t), s: SH.BALL, snd: 2 }, o));
const G = (S, o, dz) => S.B.group(0, 0, S.z + (dz || 0), o);

export const KINDS = {
  /* ---------------- SUBMERGED: a drowned street ---------------- */
  billboard(S) {   // a neon sign on three legs; the lit panes draw a picture
    const g = G(S), A = [["..XX...", ".XXXX.X", "XX.XXXX", ".XXXX.X", "..XX..."], ["...X...", "...XX..", "XXXXXX.", "...XX..", "...X..."], [".X...X.", "XXX.XXX", "XXXXXXX", ".XXXXX.", "...X..."]][I(3)], p = 0.92;
    for (const x of S.first ? [-1.9, 1.9] : [-2.5, 0, 2.5]) { foot(S, g, x, 0.6, 0, 0.42, 1.2, 0.42, { s: SH.TUBE }); bar(S, g, x, 1.55, 0, 0.3, 0.7, 0.3, { s: SH.TUBE }); }
    bar(S, g, 0, 2.02, 0, 6.8, 0.24, 0.36); A.forEach((r, j) => [...r].forEach((c, i) => { const x = (i - 3) * p, y = 2.02 + 0.6 + (4 - j) * p; if (c === "X") lamp(S, g, x, y, 0, 0.86, 0.86, 0.2, { c: S.lamp2, s: SH.BOX }); else pane(S, g, x, y, 0, 0.86, 0.86, (i + j) / 11); }));
    bar(S, g, 0, 2.02 + 0.6 + 4.6 * p + 0.1, 0, 6.8, 0.2, 0.36); return [g];
  },
  tank(S) {        // an aquarium on a stand; the fish are still in it
    const g = G(S), y0 = 1.3; for (const x of [-2.2, 2.2]) for (const z of [0, -1.9]) foot(S, g, x, y0 / 2, z, 0.5, y0, 0.5);
    bar(S, g, 0, y0 + 0.12, -0.95, 5.8, 0.24, 2.6);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = (i - 1.5) * 1.35, y = y0 + 0.95 + j * 1.35; pane(S, g, x, y, 0.1, 1.31, 1.31, i / 4, { d: 0.14, t: T.CLEAR, lay: 1 }); pane(S, g, x, y, -2, 1.31, 1.31, i / 4); S.B.add(g, x, y - (j ? 0.18 : 0), -0.95, 1.33, j ? 0.98 : 1.33, 1.7, { c: [0.16, 0.5, 0.62], t: T.WATER, snd: 3 }); }
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.02 + R(-0.2, 0.2), y = y0 + 0.62 + (i * 2 % 5) * 0.36, z = -R(0.3, 0.7), k = R(0.8, 1.15), s = side(), c = i % 3 === 1 ? [1, 0.9, 0.82] : [1, 0.4, 0.1]; S.B.add(g, x, y, z, 0.52 * k, 0.32 * k, 0.24 * k, { c, s: SH.BALL, t: T.FRAME, snd: 0, lay: 1 }); S.B.add(g, x + s * 0.33 * k, y, z, 0.2 * k, 0.2 * k, 0.05, { c, t: T.FRAME, snd: 0, roll: PI / 4 }); }
    bar(S, g, 0, y0 + 2.75, -0.95, 5.7, 0.14, 2.3); return [g];
  },
  booths(S) {      // three phone booths: knock the first the right way and it takes the others with it
    const g = G(S); for (const k of [-1, 0, 1]) { const x = k * 2.7, w = 1.5;
      for (const s of [-1, 1]) { foot(S, g, x + s * 0.55, 0.45, 0, 0.34, 0.9, 0.7, { hp: Math.max(1, S.hp >> 1) }); bar(S, g, x + s * 0.72, 2.5, 0, 0.12, 3.1, 0.7); }
      for (let j = 0; j < 3; j++) pane(S, g, x, 1.45 + j * 1.04, 0.2, w - 0.2, 0.98, j / 3 + k * 0.1);
      /* somebody left the line open */ S.B.add(g, x + 0.06, 2.5, -0.14, 0.56, 0.78, 0.24, { c: S.lamp2, t: T.FRAME, snd: 1, lay: 1 }); S.B.add(g, x - 0.12, 2.5, 0.02, 0.11, 0.6, 0.12, { c: [0.09, 0.09, 0.1], t: T.FRAME, snd: 1, lay: 1 }); S.B.add(g, x + 0.16, 2.44, 0, 0.22, 0.28, 0.06, { c: S.lamp, t: T.LAMP, snd: 1, lay: 1 }); bar(S, g, x, 4.15, 0, w + 0.2, 0.3, 0.9); lamp(S, g, x, 4.5, 0, w - 0.1, 0.34, 0.5); }
    return [g];
  },
  buoys(S) {       // glass floats on strings under one long cable
    const g = G(S); for (const s of [-1, 1]) foot(S, g, s * 4.1, 7.5, 0, 0.7, 0.7, 0.7); bar(S, g, 0, 7.5, 0, 7.6, 0.1, 0.1, { s: SH.BOX });
    for (let i = 0; i < 6; i++) { let y = 7.4; const x = (i - 2.5) * 1.35, n = 2 + (i * 7 % 3); for (let k = 0; k < n; k++) { const l = R(0.35, 0.8), r = R(0.36, 0.56); bar(S, g, x, y - l / 2, 0, 0.05, l, 0.05, { hp: 1 }); y -= l + r; const q = (i * 2 + k) % 4; ball(S, g, x, y, 0, r, 0, q === 1 ? { t: T.LAMP, c: S.lamp } : { c: [[0.42, 1, 0.82], 0, [1, 0.5, 0.28], [0.75, 0.95, 1]][q] }); y -= r; } }
    return [g];
  },
  /* ---------------- AERO: clean water, clean glass ---------------- */
  orbstack(S) {    // a heap of glossy globes on a glass table
    const g = G(S); for (const x of [-2.3, 0, 2.3]) foot(S, g, x, 0.6, 0, 0.5, 1.2, 0.9); S.B.add(g, 0, 1.29, 0, 6.2, 0.18, 1.9, { c: S.col(0.2), t: T.THICK, hp: S.fh });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4 - j; i++) for (const z of j < 2 ? [0.45, -0.45] : [0]) ball(S, g, (i - (3 - j) / 2) * 1.26, 2.0 + j * 1.04, z, 0.62, (i * 2 + j) % 4 / 3);
    return [g];
  },
  greenhouse(S) {
    const g = G(S), p = 1.24; for (const z of [0, -2.6]) { for (let i = -3; i <= 3; i++) { if (i % 3 === 0) { foot(S, g, i * p, 0.62, z, 0.34, 1.24, 0.34); bar(S, g, i * p, 1.86, z, 0.16, 1.24, 0.16); } } for (let i = -3; i < 3; i++) for (let j = 0; j < 2; j++) pane(S, g, (i + 0.5) * p, 0.64 + j * p, z, p - 0.1, p - 0.1, (i + 3) / 6, { d: 0.08 }); bar(S, g, 0, 2.56, z, 7.7, 0.14, 0.16); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) for (const z of [-0.6, -2]) pane(S, g, s * (3.3 - k * 1.22), 2.98 + k * 0.62, z, 1.36, 0.08, 0.2 + k * 0.2, { d: 1.3, roll: -s * 0.47 }); bar(S, g, 0, 4.62, -1.3, 0.5, 0.14, 3);
    for (let i = 0; i < 3; i++) ball(S, g, (i - 1) * 2, 0.7, -1.3, 0.55, 0.5, { c: [0.25, 0.7, 0.25], t: T.FRAME, stat: 0, snd: 0 }); return [g];
  },
  flowers(S) {     // one stem each. Hit the left of a stem and it falls left
    const g = G(S); [[-2.7, 3.4], [0.1, 5.1], [2.8, 4.0]].forEach(([x, h], k) => { const z = -Math.abs(k - 1) * 0.8, n = 3; for (let i = 0; i < n; i++) (i ? bar : foot)(S, g, x, (i + 0.5) * h / n, z, 0.3, h / n - 0.02, 0.3, i ? { s: SH.TUBE, c: [0.25, 0.68, 0.22] } : { s: SH.TUBE });
      ball(S, g, x, h + 0.35, z + 0.12, 0.42, 0, { c: [1, 0.8, 0.15] }); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + k; pane(S, g, x + Math.cos(a) * 0.98, h + 0.35 + Math.sin(a) * 0.98, z, 1.1, 0.66, (i % 3) / 2, { roll: a, d: 0.14 }); }
      for (const s of [-1, 1]) pane(S, g, x + s * 0.6, h * 0.45, z, 0.95, 0.4, 0.5, { roll: s * 0.5, c: [0.4, 0.85, 0.35] }); }); return [g];
  },
  bottles(S) {     // water, shelf after shelf
    const g = G(S); for (const s of [-1, 1]) { foot(S, g, s * 3.3, 0.45, 0, 0.4, 0.9, 0.9); bar(S, g, s * 3.3, 2.75, 0, 0.16, 3.7, 0.8); }
    for (let j = 0; j < 3; j++) { const y = 0.98 + j * 1.6; bar(S, g, 0, y, 0, 6.5, 0.14, 0.9); for (let i = 0; i < 7; i++) S.B.add(g, (i - 3) * 0.9, y + 0.72, 0, 0.62, 1.26, 0.62, { c: S.col((i + j) % 3 / 2), s: SH.BOTTLE, snd: 2 }); } return [g];
  },
  /* ---------------- DAYDREAM: things from a house that is not there ---------------- */
  mobile(S) {      // a cot mobile, big as a house. Cut a string and a branch goes; cut the top and it all goes
    const g = G(S, { sway: 0.35, swayF: 0.7 }), toy = [(x, y) => { ball(S, g, x, y, 0, 0.62, 0, { c: [1, 0.86, 0.4] }); }, (x, y) => { for (let i = 0; i < 5; i++) { const a = PI / 2 + i / 5 * TAU; pane(S, g, x + Math.cos(a) * 0.42, y + Math.sin(a) * 0.42, 0, 0.62, 0.3, 0.9, { roll: a, d: 0.2 }); } }, (x, y) => { for (const [dx, dy, r] of [[-0.5, 0, 0.4], [0, 0.18, 0.52], [0.55, 0, 0.38]]) ball(S, g, x + dx, y + dy, 0, r, 0.5); }, (x, y) => S.B.add(g, x, y, 0, 1.1, 1.1, 1.1, { c: S.col(0.2), s: SH.GOBLET, roll: PI, snd: 2, skin: 1 })];
    const str = (x, y0, y1, o) => bar(S, g, x, (y0 + y1) / 2, 0, 0.06, y0 - y1, 0.06, Object.assign({ hp: 1 }, o));
    foot(S, g, 0, 8.1, 0, 0.5, 1.1, 0.5); str(0, 7.55, 7.0); bar(S, g, 0, 6.95, 0, 6.2, 0.14, 0.14); const k = I(4);
    [-1, 1].forEach((s, n) => { const x = s * 3, y = 6.88 - n * 0.5; str(x, 6.88, y - 0.6); bar(S, g, x, y - 0.65, 0, 2.6, 0.12, 0.12); [-1, 1].forEach((q, m) => { const L = 0.5 + ((n + m) % 2) * 1.1; str(x + q * 1.2, y - 0.7, y - 0.7 - L); toy[(k + n * 2 + m) % 4](x + q * 1.2, y - 0.7 - L - 0.5); }); });
    str(0, 6.88, 5.2); toy[k](0, 4.7); str(0, 4.2, 3.2, {}); toy[(k + 1) % 4](0, 2.7); return [g];
  },
  bigdoor(S) {     // a front door for someone very tall
    const g = G(S), h = 6.4; for (const s of [-1, 1]) { foot(S, g, s * 2.5, 0.55, 0, 0.6, 1.1, 0.5); bar(S, g, s * 2.5, 3.7, 0, 0.56, 5.2, 0.4, { skin: 1 }); } bar(S, g, 0, h + 0.2, 0, 5.8, 0.6, 0.5, { skin: 1 }); bar(S, g, 0, h + 0.58, 0, 6.3, 0.16, 0.7);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) pane(S, g, (i - 1.5) * 1.12, 0.65 + j * 1.2, 0, 1.06, 1.14, (i + j) / 7); ball(S, g, 1.7, 3, 0.25, 0.2, 0, { t: T.BRASS, c: [1, 0.75, 0.3], snd: 1, lay: 1 });
    for (let i = 0; i < 5; i++) { const a = PI * (i + 0.5) / 5; pane(S, g, Math.cos(a) * 1.5, h + 0.7 + Math.sin(a) * 1.3, 0, 1.0, 0.9, i / 5, { roll: a + PI / 2 }); } return [g];
  },
  dollhouse(S) {
    const g = G(S), p = 1.16; for (let i = -2; i <= 2; i++) { if (i % 2 === 0) foot(S, g, i * p, 0.58, 0, 1.0, 1.16, 0.6); else pane(S, g, i * p, 0.58, 0, 1.0, 1.1, 0.9); for (let j = 1; j < 4; j++) (i % 2 && j !== 1 ? lamp(S, g, i * p, 0.58 + j * p, 0, 1.06, 1.06, 0.2, { s: SH.BOX }) : pane(S, g, i * p, 0.58 + j * p, 0, 1.1, 1.1, (j + i + 2) / 8, { d: 0.3 })); }
    for (let k = 0; k < 4; k++) for (let i = 0; i < 6 - k * 1.6; i++) { const n = Math.ceil(6 - k * 1.6); pane(S, g, (i - (n - 1) / 2) * 1.12, 5.05 + k * 0.62, 0, 1.08, 0.58, 0, { d: 0.5 }); } bar(S, g, 1.7, 6.7, -0.1, 0.6, 1.5, 0.5); return [g];
  },
  chandelier(S, scale, hp) {
    const k = scale || 1, g = G(S), y = 8.6; foot(S, g, 0, y - 0.5, 0, 0.36 * k, 1, 0.36 * k, { s: SH.TUBE, hp: hp || S.hp }); bar(S, g, 0, y - 1.4, 0, 0.16, 0.9, 0.16, { s: SH.TUBE, t: T.BRASS, c: S.brass }); ball(S, g, 0, y - 2.1, 0, 0.5 * k, 0, { t: T.BRASS, c: S.brass, hp: 2, snd: 1 });
    for (const [r, n, yy] of [[1.55, 8, 2.35], [2.75, 12, 3.0]]) for (let i = 0; i < n; i++) { const a = i / n * TAU, x = Math.cos(a) * r * k, z = Math.sin(a) * r * k * 0.6; if (r < 2) S.B.add(g, x * 0.6, y - yy + 0.05, z * 0.6, 1.2 * k, 0.1, 0.12, { t: T.BRASS, c: S.brass, yaw: -a, snd: 1 }); else S.B.add(g, x * 0.78, y - yy + 0.35, z * 0.78, 1.3 * k, 0.1, 0.12, { t: T.BRASS, c: S.brass, yaw: -a, snd: 1 });
      lamp(S, g, x, y - yy + 0.42, z, 0.26 * k, 0.5 * k, 0.26 * k, { s: SH.BALL }); S.B.add(g, x, y - yy - 0.1, z, 0.44 * k, 0.6 * k, 0.44 * k, { c: S.col(i % 3 / 2), s: SH.GOBLET, snd: 2 }); if (i % 2) pane(S, g, x, y - yy - 0.75, z, 0.2 * k, 0.66 * k, 0.5, { d: 0.2, yaw: 0.78 }); }
    for (let i = 0; i < 3; i++) ball(S, g, 0, y - 3.0 - i * 0.72, 0, (0.42 - i * 0.08) * k, i / 3); return [g];
  },
  /* ---------------- POOLROOMS ---------------- */
  glassblocks(S) { // a wall of glass blocks with a way through the middle, hung with a curtain
    const g = G(S), p = 1.13; for (let i = -3; i <= 3; i++) for (let j = 0; j < 5; j++) { const door = Math.abs(i) < 2 && j < 3 - (i ? 0 : -1); if (door) { if (j < 3) pane(S, g, i * p, 0.6 + j * p, -0.25, 1.05, 1.07, 0.9, { d: 0.05 }); continue; } if (!j) foot(S, g, i * p, 0.57, 0, 1.08, 1.1, 0.6); else pane(S, g, i * p, 0.57 + j * p, 0, 1.08, 1.08, (i + j + 3) / 10, { d: 0.56 }); }
    return [g];
  },
  columns(S) {     // five columns, one slab
    const g = G(S), h = 4.2; for (let i = -2; i <= 2; i++) { foot(S, g, i * 1.85, 0.6, 0, 0.8, 1.2, 0.8, { s: SH.TUBE }); for (let j = 0; j < 2; j++) pane(S, g, i * 1.85, 1.95 + j * 1.5, 0, 0.72, 1.46, (i + 2) / 5, { d: 0.72, s: SH.TUBE }); }
    bar(S, g, 0, h + 0.6, 0, 8.6, 0.42, 1.2, { skin: 1 }); for (let i = 0; i < 7; i++) for (let j = 0; j < 2 - (i % 2); j++) pane(S, g, (i - 3) * 1.16, h + 1.34 + j * 1.12, 0, 1.08, 1.08, i / 7, { d: 0.7 }); return [g];
  },
  tubeslide(S, hp, hh) {   // a glass slide around a pole
    const g = G(S), h = hh || 5.6, n = 18, r = 2.3; for (let i = 0; i < 4; i++) (i ? pane(S, g, 0, (i + 0.5) * h / 4, -r, 0.6, h / 4 - 0.02, 0.1, { d: 0.6, s: SH.TUBE }) : foot(S, g, 0, h / 8, -r, 0.8, h / 4, 0.8, { s: SH.TUBE, hp: hp || S.hp }));
    for (let i = 0; i < n; i++) { const a = i / n * TAU * 1.5 + PI / 2, x = Math.cos(a) * r, z = -r + Math.sin(a) * r, y = 0.9 + (i / n) * (h - 0.9); S.B.add(g, x, y, z, 1.35, 0.95, 0.95, { c: [1, 0.42 + (i / n) * 0.34, 0.34 + (i / n) * 0.3], yaw: -a - PI / 2, d: 0.95 }); if (i % 5 === 1) foot(S, g, x, (y - 0.45) / 2, z, 0.3, y - 0.45, 0.3, { hp: hp || S.hp, s: SH.TUBE }); if (i % 6 === 3) S.B.add(g, x / 2, y, -r + (z + r) / 2, r, 0.12, 0.12, { c: S.fr, t: T.FRAME, yaw: -a, snd: 1 }); }
    return [g];
  },
  lifeguard(S) {   // the chair nobody sits in
    const g = G(S); for (const s of [-1, 1]) for (const z of [0, -1.5]) { foot(S, g, s * 1.3, 0.7, z, 0.34, 1.4, 0.34); bar(S, g, s * 1.15, 2.4, z, 0.2, 2, 0.2); } for (let i = 0; i < 4; i++) pane(S, g, 0, 0.7 + i * 0.75, 0.05, 2.3, 0.3, i / 4, { d: 0.2 }); S.B.add(g, 0, 3.5, -0.75, 2.8, 0.24, 1.9, { c: S.col(0.8), hp: 1 });
    for (let j = 0; j < 2; j++) for (let i = -1; i <= 1; i++) pane(S, g, i * 0.9, 4.1 + j * 0.92, -1.5, 0.84, 0.86, (i + 1 + j) / 4); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; ball(S, g, 2.05 + Math.cos(a) * 0.62, 2.9 + Math.sin(a) * 0.62, 0, 0.2, 0, { c: i % 5 < 3 ? [1, 0.98, 0.95] : [1, 0.3, 0.22], t: T.FRAME, snd: 0 }); } bar(S, g, 1.5, 2.9, 0, 0.7, 0.1, 0.1);
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) pane(S, g, s * 3.1, 0.55 + j * 1.06, -0.6, 1.0, 1.0, j / 4, j ? { d: 0.5 } : { t: T.THICK, hp: S.hp, anc: 1, sup: 1, d: 0.5 }); return [g];
  },
  /* ---------------- SUNSET DRIVE ---------------- */
  temple(S, k, hp) {
    const s0 = k || 1, g = G(S), n = 4; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 2.3 * s0; foot(S, g, x, 0.6, 0, 1.0 * s0, 1.2, 1.0, { hp: hp || S.hp }); for (let j = 0; j < 3; j++) pane(S, g, x, 1.85 + j * 1.24 * s0, 0, 0.8 * s0, 1.2 * s0, j / 3, { d: 0.8, s: SH.TUBE }); bar(S, g, x, 1.25 + 3.9 * s0, 0, 1.1 * s0, 0.24, 1.0, { skin: 1 }); }
    const y = 1.55 + 3.9 * s0; bar(S, g, 0, y + 0.06, 0, 8.2 * s0, 0.36, 1.2, { skin: 1 }); bar(S, g, 0, y + 0.29, 0, 8.7 * s0, 0.1, 1.4); for (let j = 0; j < 3; j++) { const m = 6 - j * 2; for (let i = 0; i < m; i++) pane(S, g, (i - (m - 1) / 2) * 1.2 * s0, y + 0.72 + j * 0.86, 0, 1.14 * s0, 0.8, j / 3, { d: 0.6 }); } return [g];
  },
  cocktails(S) {   // three drinks, very cold
    const g = G(S); [-2.75, 0, 2.75].forEach((x, k) => { const h = 3.4 + (k % 2) * 0.7, z = (k % 2) * 0.6 - 0.6; S.B.add(g, x, h / 2, z, 2.3, h, 2.3, { c: S.col(k / 2), s: SH.GOBLET, t: T.THICK, hp: S.hp, anc: 1, sup: 1, snd: 2 });
      for (let i = 0; i < 3; i++) pane(S, g, x + (i - 1) * 0.62, h + 0.2 + (i % 2) * 0.34, z, 0.62, 0.62, 0.8, { d: 0.62, roll: R(-0.5, 0.5) }); ball(S, g, x + 0.75, h + 0.72, z + 0.2, 0.3, 0, { c: [0.9, 0.08, 0.16] }); bar(S, g, x - 0.6, h + 0.95, z, 0.1, 2, 0.1, { roll: 0.3, c: S.lamp2, hp: 1 }); }); return [g];
  },
  tvwall(S) {      // showroom sets, all on
    const g = G(S), w = 1.86, h = 1.5; for (const x of [-2.6, 0, 2.6]) foot(S, g, x, 0.4, 0, 1.3, 0.8, 1); for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * w, y = 0.84 + h / 2 + j * h; bar(S, g, x, y, -0.35, w - 0.06, h - 0.06, 0.9); lamp(S, g, x - 0.12, y, 0.16, 1.36, 1.1, 0.14, { skin: 1, snd: 4 }); for (const s of [0.3, -0.02]) ball(S, g, x + 0.75, y + s, 0.13, 0.08, 0, { t: T.BRASS, c: S.brass, snd: 1, lay: 1 }); } return [g];
  },
  neonpalms(S) {   // chop one so it lands on the other
    const g = G(S); [[-2, 5.4, 0.12], [1.9, 4.5, -0.1]].forEach(([x, h, l], k) => { const n = 5; for (let i = 0; i < n; i++) { const y = (i + 0.5) * h / n, xx = x + l * i * i * 0.3; if (i) lamp(S, g, xx, y, 0, 0.3, h / n, 0.3, { s: SH.TUBE, c: S.lamp2, roll: -l * i * 0.5 }); else foot(S, g, xx, y, 0, 0.46, h / n, 0.46, { s: SH.TUBE }); }
      const tx = x + l * 16 * 0.3; ball(S, g, tx, h + 0.1, 0, 0.32, 0.3); for (let i = 0; i < 7; i++) { const a = -0.55 + i / 6 * (PI + 1.1); for (let q = 0; q < 3; q++) pane(S, g, tx + Math.cos(a) * (0.7 + q * 0.62), h + 0.1 + Math.sin(a) * (0.62 + q * 0.42) - q * q * 0.16, 0, 0.7, 0.4 - q * 0.07, q / 3, { roll: a - q * 0.3 * Math.sign(Math.cos(a)), c: [0.25, 0.9, 0.75], d: 0.16 }); } }); return [g];
  },
  /* ---------------- LEVEL 0 ---------------- */
  partitions(S) {  // office glass, and more office glass behind it
    const out = []; for (let k = 0; k < 2; k++) { const g = G(S, null, -k * 3.2), n = 5, w = 1.62; for (let i = 0; i <= n; i++) { const x = (i - n / 2) * w; if (i % 2 === k % 2 || i === n) foot(S, g, x, 0.55, 0, 0.36, 1.1, 0.4); else bar(S, g, x, 0.55, 0, 0.14, 1.1, 0.14); bar(S, g, x, 2.9, 0, 0.14, 3.5, 0.14); } for (let i = 0; i < n; i++) { const x = (i + 0.5 - n / 2) * w; pane(S, g, x, 1.05, 0, w - 0.18, 1.9, i / n * 0.5, { d: 0.08 }); pane(S, g, x, 3.3, 0, w - 0.18, 2.4, i / n * 0.5 + k * 0.4, { d: 0.08 }); } bar(S, g, 0, 4.72, 0, n * w + 0.2, 0.2, 0.2); out.push(g); } return out;
  },
  coolers(S) {     // water cooler bottles, stacked by nobody
    const g = G(S); for (let j = 0; j < 5; j++) for (let i = 0; i < 5 - j; i++) S.B.add(g, (i - (4 - j) / 2) * 1.32, 0.72 + j * 1.34, 0, 1.2, 1.4, 1.2, Object.assign({ c: S.col(0.9), s: SH.BOTTLE, snd: 2 }, j ? {} : { t: T.THICK, hp: S.hp, anc: 1, sup: 1 })); return [g];
  },
  striplights(S) { // fluorescent tubes on wires, buzzing
    const g = G(S), w = 2.7; for (let i = -1; i <= 1; i++) { let y = 7.6; for (const s of [-1, 1]) foot(S, g, i * w + s * 0.95, y - 0.2, 0, 0.34, 0.5, 0.34); y -= 0.45; for (let j = 0; j < 4; j++) { const L = j ? 0.75 : 0.5; for (const s of [-1, 1]) bar(S, g, i * w + s * 0.95, y - L / 2, 0, 0.05, L, 0.05, { hp: 1 }); y -= L + 0.14; lamp(S, g, i * w, y, 0, 0.26, 2.5, 0.26, { s: SH.TUBE, roll: PI / 2, snd: 4 }); y -= 0.12; } } return [g];
  },
  vending(S) {     // tall, top-heavy, and next to each other
    const g = G(S); for (const k of [-1, 1]) { const x = k * 1.85, w = 2.8; for (const s of [-1, 1]) { foot(S, g, x + s * 1.0, 0.25, 0, 0.5, 0.5, 1); bar(S, g, x + s * (w / 2 - 0.1), 2.75, -0.1, 0.2, 4.4, 1.2); } bar(S, g, x, 0.62, -0.1, w, 0.22, 1.3); lamp(S, g, x, 2.6, -0.62, w - 0.3, 3.7, 0.1, { c: [0.8, 0.86, 0.84], s: SH.BOX }); for (let j = 0; j < 3; j++) { const y = 0.75 + j * 1.2; if (j) bar(S, g, x, y, -0.2, w - 0.4, 0.08, 0.9, { hp: 1 }); for (let i = 0; i < 4; i++) S.B.add(g, x + (i - 1.5) * 0.6, y + 0.52, -0.2, 0.42, 0.9, 0.42, { c: [[1, 0.36, 0.2], [0.3, 0.72, 0.3], [1, 0.72, 0.16], [0.32, 0.55, 0.95]][(i + j * 3) % 4], s: SH.BOTTLE, snd: 2, lay: 1 }); } for (let j = 0; j < 2; j++) pane(S, g, x, 1.65 + j * 1.8, 0.42, w - 0.44, 1.74, 0.5, { d: 0.08, t: T.CLEAR, lay: 1 }); lamp(S, g, x, 4.75, -0.05, w, 0.62, 1.1); } return [g];
  },
  /* ---------------- CURTAIN CALL ---------------- */
  champagne(S, n0, hp, z0) {
    const n = n0 || 5, w = 1.16, h = 1.3, g = G(S, { shade: 0.5 }, z0 || 0); for (let j = 0; j < n; j++) for (let k = 0; k < (n0 ? Math.min(3, n - j) : 1); k++) for (let i = 0; i < n - j; i++) S.B.add(g, (i - (n - 1 - j) / 2) * w, h / 2 + j * (h - 0.02), -k * 1.0 + j * -0.2, w * 0.98, h, w * 0.98, Object.assign({ c: [[1, 0.7, 0.22], [1, 0.78, 0.36], [1, 0.62, 0.3]][(i + j) % 3], s: SH.GOBLET, snd: 2 }, j ? {} : { t: T.THICK, hp: hp || Math.max(1, S.hp >> 1), anc: 1, sup: 1 })); return [g];
  },
  mirrors(S) {     // dressing mirrors. They stand very close together
    const g = G(S); for (let k = 0; k < 4; k++) { const x = (k - 1.5) * 2.15, h = 3.9 + (k % 2) * 0.8; for (const s of [-1, 1]) { foot(S, g, x + s * 0.55, 0.3, 0, 0.36, 0.6, 0.6, { hp: Math.max(1, S.hp >> 1) }); S.B.add(g, x + s * 0.86, 0.6 + h / 2, 0, 0.14, h, 0.24, { t: T.BRASS, c: S.brass, hp: S.fh, snd: 1 }); } S.B.add(g, x, 0.68, 0, 1.84, 0.16, 0.3, { t: T.BRASS, c: S.brass, hp: S.fh, snd: 1 }); for (let j = 0; j < 3; j++) S.B.add(g, x, 0.78 + (j + 0.5) * (h - 0.2) / 3, 0, 1.56, (h - 0.3) / 3, 0.1, { t: T.MIRROR, c: S.col(0.5), snd: 0 }); S.B.add(g, x, 0.7 + h, 0, 1.9, 0.26, 0.3, { t: T.BRASS, c: S.brass, hp: S.fh, snd: 1 }); } return [g];
  },
  piano(S) {       // a concert grand, all glass, lid up. The keys face you, or nobody would know them for keys
    const g = G(S, { tag: "piano" }), dk = S.col(0); for (const [x, z] of [[-2.1, 0], [2.1, 0], [0.4, -2.6]]) foot(S, g, x, 0.85, z, 0.4, 1.7, 0.4); for (let i = 0; i < 4; i++) for (let k = 0; k < 3 - (i > 2); k++) S.B.add(g, (i - 1.5) * 1.42, 2.1, -0.5 - k * 1.1, 1.38, 0.72, 1.06, { c: dk, snd: 5 });
    for (let i = 0; i < 14; i++) { S.B.add(g, (i - 6.5) * 0.405, 2.12, 0.14, 0.385, 0.66, 0.16, { c: [1.5, 1.42, 1.28], t: T.FRAME, hp: 1, snd: 5 }); if (i < 13 && (i % 7) !== 2 && (i % 7) !== 6) S.B.add(g, (i - 6) * 0.405, 2.27, 0.27, 0.2, 0.38, 0.12, { c: [0.05, 0.04, 0.05], t: T.FRAME, hp: 1, snd: 5 }); }
    bar(S, g, 0, 2.52, 0.1, 5.8, 0.1, 0.3, { t: T.BRASS, c: S.brass }); S.B.add(g, 0, 3.06, -0.1, 2.5, 0.94, 0.08, { c: S.col(0), snd: 5 });
    for (let i = 0; i < 4; i++) S.B.add(g, (i - 1.5) * 1.42, 2.56 + (i + 0.5) * 0.54, -1.5, 1.5, 0.14, 2.5, { c: [1.3, 1.16, 0.96], t: T.FRAME, roll: 0.363, snd: 5 }); bar(S, g, 2.3, 3.45, -0.6, 0.09, 1.9, 0.09, { roll: 0.06, t: T.BRASS, c: S.brass, hp: 1 }); return [g];
  },
};

/* ---------------- the big one at the end of each world ---------------- */
export const LANDMARKS = {
  ferris(S) {      // a ferris wheel at the bottom of the sea
    const g = G(S, { shade: 0.5 }), c = 5.6, h = S.hp * 3; for (const s of [-1, 1]) for (const z of [0.7, -1.7]) for (let i = 0; i < 4; i++) { const k = (i + 0.5) / 4, x = s * 3.5 * (1 - k), y = c * k; const o = { roll: s * 0.558, s: SH.BOX }; if (!i) foot(S, g, x, y, z, 0.62, c / 4 * 1.2, 0.62, Object.assign({ hp: h }, o)); else S.B.add(g, x, y, z, 0.4, c / 4 * 1.18, 0.4, Object.assign({ c: S.fr, t: T.FRAME, hp: S.fh + 2, snd: 1 }, o)); }
    S.B.add(g, 0, c, -0.5, 0.8, 0.8, 3.2, { c: S.fr, t: T.FRAME, hp: 6, snd: 1 });
    const w = S.B.group(0, c, S.z - 0.5, { spin: 0.16, on: g, shade: 0 }), r = 4.5; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; pane(S, w, Math.cos(a) * r, Math.sin(a) * r, 0, 0.34, r * TAU / 24 * 0.96, i / 24, { roll: a, d: 0.5 }); } for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; for (let q = 1; q < 4; q++) lamp(S, w, Math.cos(a) * (q * 1.16 - 0.1), Math.sin(a) * (q * 1.16 - 0.1), 0, 1.08, 0.16, 0.16, { roll: a, c: q % 2 ? S.lamp : S.lamp2, s: SH.BOX }); pane(S, w, Math.cos(a + 0.13) * (r + 0.62), Math.sin(a + 0.13) * (r + 0.62), 0, 1.0, 1.0, (i % 3) / 2, { d: 1, roll: a }); } return [g, w];
  },
  globe(S) {       // a tower of glossy bubbles on one stem and four stays
    const g = G(S, { shade: 0.35 }), y0 = 5.4, r = 2.9; for (let i = 0; i < 3; i++) (i ? pane(S, g, 0, 0.45 + i * 0.9, 0, 1.3 - i * 0.2, 0.88, 0.1, { d: 1.3 - i * 0.2, s: SH.TUBE }) : foot(S, g, 0, 0.45, 0, 1.6, 0.9, 1.6, { s: SH.TUBE, hp: S.hp * 5 }));
    for (const [x, z] of [[-2.4, 0.4], [2.4, 0.4], [-1.5, -2], [1.5, -2]]) { foot(S, g, x, 0.6, z, 0.4, 1.2, 0.4, { hp: S.hp * 2 }); bar(S, g, x * 0.98, 2.1, z * 0.95, 0.2, 1.9, 0.2); }
    for (let i = 0; i < 84; i++) { const y = 1 - (i + 0.5) / 42, q = Math.sqrt(1 - y * y), a = i * 2.39996; ball(S, g, Math.cos(a) * q * r, y0 + y * r, Math.sin(a) * q * r, 0.56, (i * 5 % 9) / 8, i % 6 === 0 ? { c: [1, 1, 1] } : {}); } for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; S.B.add(g, Math.cos(a) * 1.2, y0 + Math.sin(a) * 1.2, 0, 1.2, 0.8, 0.8, { c: [0.35, 0.85, 0.3], roll: a, hp: 1 }); } return [g];
  },
  balloonhouse(S) { // a house on a bunch of balloons: it sinks with every one that goes
    const g = G(S, { shade: 0.25, keep: 0.5, sway: 0.5, swayF: 0.45, lift: 1.1 }), y0 = 3.4, p = 1.2; for (let i = -1; i <= 1; i++) for (let j = 0; j < 2; j++) for (const z of [0, -1.8]) ((i + j) % 2 ? lamp(S, g, i * p, y0 + j * p, z, 1.12, 1.12, 0.16, { s: SH.BOX }) : pane(S, g, i * p, y0 + j * p, z, 1.12, 1.12, (i + j + 1) / 3, { d: 0.3 })); S.B.add(g, 0, y0 - 0.68, -0.9, 3.9, 0.2, 2.4, { c: S.fr, t: T.FRAME, hp: 2, snd: 1 });
    for (let k = 0; k < 3; k++) { const n = 4 - k; for (let i = 0; i < n; i++) S.B.add(g, (i - (n - 1) / 2) * 1.1, y0 + 2.0 + k * 0.6, -0.9, 1.06, 0.56, 2.2 - k * 0.3, { c: S.col(0), hp: 1 }); } bar(S, g, 0, y0 + 3.75, -0.9, 0.5, 0.3, 0.5);
    for (let i = 0; i < 22; i++) { const a = i * 2.39996, q = Math.sqrt(i / 22) * 2.9, x = Math.cos(a) * q, z = -0.9 + Math.sin(a) * q * 0.45, y = 9.2 - q * q * 0.12 + (i % 3) * 0.35, r = R(0.5, 0.66); const dx = x, dy = y - r - (y0 + 3.9), L = Math.hypot(dx, dy); const str = bar(S, g, x / 2, (y - r + y0 + 3.9) / 2, z / 2 - 0.45, 0.035, L, 0.035, { thin: 1, roll: -Math.atan2(dx, dy) }); ball(S, g, x, y, z, r, 0, { str, pop: 0.12, c: [[1, 0.35, 0.4], [1, 0.8, 0.3], [0.45, 0.75, 1], [0.6, 0.9, 0.55], [1, 0.6, 0.85]][i % 5], anc: 1, hp: 1 + (S.hp > 12), snd: 6 }); } return [g];
  },
  waterslide(S) {
    const out = KINDS.tubeslide(S, S.hp * 3, 8.4), g = out[0]; g.shade = 0.45; for (const s of [-1, 1]) for (const z of [0.6, -5.2]) { foot(S, g, s * 3.3, 0.7, z, 0.7, 1.4, 0.7, { hp: S.hp * 3, s: SH.TUBE }); for (let j = 0; j < 5; j++) pane(S, g, s * 3.3, 2.1 + j * 1.36, z, 0.56, 1.32, j / 5, { d: 0.56, s: SH.TUBE }); } bar(S, g, 0, 8.86, -2.3, 7.4, 0.24, 6.4, { hp: 6 }); for (let i = -2; i <= 2; i++) pane(S, g, i * 1.3, 9.6, 0.4, 1.2, 1.2, (i + 2) / 4, { d: 0.5 }); return out;
  },
  sunset(S) {      // the sun, hung between two towers
    const g = G(S, { shade: 0.4 }), cy = 5.2, rad = 3.7; for (const s of [-1, 1]) { foot(S, g, s * 4.5, 0.8, 0, 1.0, 1.6, 1.0, { hp: S.hp * 4 }); for (let j = 0; j < 6; j++) pane(S, g, s * 4.5, 2.2 + j * 1.24, 0, 0.8, 1.2, j / 6, { d: 0.8 }); } bar(S, g, 0, 9.3, 0, 10, 0.4, 0.8, { hp: 8 }); for (const s of [-1, 0, 1]) bar(S, g, s * 1.6, 9, -0.05, 0.1, 0.4, 0.1);
    for (let j = 0; j < 10; j++) { const y = -rad + 0.42 + j * 0.76, half = Math.sqrt(Math.max(0.3, rad * rad - y * y)), n = Math.max(2, Math.round(half * 2 / 1.15)), h = 0.24 + j * 0.055, t = j / 9; for (let i = 0; i < n; i++) lamp(S, g, (i - (n - 1) / 2) * (half * 2 / n), cy + y, 0, half * 2 / n * 0.97, h, 0.26, { c: [1, 0.28 + t * 0.55, 0.5 - t * 0.28], s: SH.BOX, snd: 0 }); if (j < 9) for (const s of [-1, 1]) bar(S, g, s * Math.min(half * 0.6, 1.6), cy + y + 0.38, -0.05, 0.07, 0.6, 0.07, { hp: 1 }); } return [g];
  },
  ceiling(S) {     // six columns holding up every light in the building
    const g = G(S, { shade: 0.5 }), y = 6.3; for (const z of [0, -4.6]) for (const x of [-3.7, 0, 3.7]) { foot(S, g, x, 0.7, z, 1.0, 1.4, 1.0, { hp: S.hp * 3 }); for (let j = 0; j < 3; j++) bar(S, g, x, 2.2 + j * 1.5, z, 0.8, 1.48, 0.8, { c: [0.74, 0.62, 0.24], skin: 1, hp: S.fh + 1 }); bar(S, g, x, 1.53, z, 0.88, 0.2, 0.88, { c: [0.3, 0.21, 0.07] }); bar(S, g, x, 5.98, z, 0.9, 0.12, 0.9, { c: [0.3, 0.21, 0.07] }); }
    for (let i = 0; i < 6; i++) for (let k = 0; k < 5; k++) ((i + k) % 2 ? lamp(S, g, (i - 2.5) * 1.5, y, 0.7 - k * 1.45, 1.44, 0.2, 1.4, { s: SH.BOX, snd: 4 }) : pane(S, g, (i - 2.5) * 1.5, y, 0.7 - k * 1.45, 1.44, 0.16, 0.2, { d: 1.4 })); for (let i = 0; i < 7; i++) S.B.add(g, (i - 3) * 1.3, y + 0.9, -2.3, 1.2, 1.4, 1.2, { c: S.col(0.9), s: SH.BOTTLE, snd: 2 }); return [g];
  },
  finale(S) {      // a chandelier, and under it the glasses. One of them can do the work of both
    const c = KINDS.chandelier(Object.assign({}, S, { z: S.z }), 1.5, S.hp * 3)[0], g = KINDS.champagne(S, 7, S.hp, 1.6)[0]; g.shade = 0.55; c.shade = 0.2; c.hits = g; return [c, g];
  },
};

/** what each world is made of, easy ones first */
export const SETS = [
  ["billboard", "booths", "tank", "buoys"], ["flowers", "orbstack", "bottles", "greenhouse"], ["dollhouse", "mobile", "bigdoor", "chandelier"], ["columns", "glassblocks", "lifeguard", "tubeslide"],
  ["neonpalms", "cocktails", "temple", "tvwall"], ["vending", "coolers", "striplights", "partitions"], ["champagne", "mirrors", "piano", "chandelier"],
];
export const LAND = ["ferris", "globe", "balloonhouse", "waterslide", "sunset", "ceiling", "finale"];

/** put `n` coins (and maybe a capsule) into panes that are not feet, spread out, preferring the high ones */
export function placeCoins(groups, n, token) {
  const L = []; for (const g of groups) for (const b of g.tiles) if (!b.anc && !b.stat && !b.sup && b.type !== T.FRAME && b.type !== T.BRASS && b.type !== T.WATER && Math.min(b.w, b.h) > 0.5 && b.y > 0.5 && b.y < 8.5 && Math.abs(b.x) < 4.4) L.push(b);
  const got = []; for (let k = 0; k < n + (token ? 1 : 0) && L.length; k++) { let best = null, bs = -1; for (let i = 0; i < 9; i++) { const b = L[I(L.length)]; if (b.coin) continue; let d = 3; for (const q of got) d = Math.min(d, Math.hypot(q.x - b.x, q.y - b.y)); const s = d + b.y * 0.12 + Math.random() * 0.6 + b.z * 0.02; if (s > bs) { bs = s; best = b; } } if (best) { best.coin = token && k === n ? 2 : 1; got.push(best); } } return got.length;
}

/* ---------------- RUSH: thin things, wall to wall ---------------- */
export function rushRow(S, w, k) {
  const g = S.B.group(0, 0, S.z, { lone: true, rush: true, shade: 0 }), v = (k * 7 + I(2)) % 5, o = (t, e) => Object.assign({ c: S.col(t) }, e);
  if (v === 0) for (let i = -3; i <= 3; i++) S.B.add(g, i * 1.3, R(0.9, 1.4), R(-0.6, 0.6), 0.55, 1.2, 0.55, o((i + 3) / 6, { s: w === 6 ? SH.GOBLET : SH.BOTTLE, snd: 2 }));
  else if (v === 1) for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) { if (Math.random() < 0.8) S.B.add(g, i * 1.7, 1.0 + j * 1.5, 0, 1.5, 1.35, 0.06, o((i + j + 2) / 7, {})); }
  else if (v === 2) for (let i = -3; i <= 3; i++) S.B.add(g, i * 1.25, R(3.2, 4.6), R(-1, 1), 0.72, 0.72, 0.72, o((i + 3) / 6, { s: SH.BALL, t: i % 2 ? T.LAMP : T.GLASS, c: i % 2 ? S.lamp : S.col((i + 3) / 6), snd: 2 }));
  else if (v === 3) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) S.B.add(g, s * R(2.4, 3.6), 0.7 + j * 1.05, R(-0.4, 0.4), 1.3, 0.95, 0.3, o(j / 4, {}));
  else for (let i = 0; i < 4; i++) S.B.add(g, 0, 1.1 + i * 1.05, 0, 0.16, R(5, 8), 0.16, o(i / 4, { s: SH.TUBE, roll: PI / 2, t: i % 2 ? T.LAMP : T.GLASS, c: i % 2 ? S.lamp2 : S.col(i / 4), snd: 4 }));
  return g;
}
/** something small on its own by the road: nobody has to break it */
export function trinket(S, w) {
  const s = side(), x = s * R(2.2, 4), g = S.B.group(x, 0, S.z, { prop: true, shade: 0.3 }), h = R(0.7, 1.2), v = I(4), f = (y, a, b, o) => S.B.add(g, 0, y + b / 2, 0, a, b, a, Object.assign({ c: S.fr, t: T.FRAME, snd: 1 }, o));
  f(0, 0.74, 0.12, { anc: 1 }); f(0.12, 0.54, h - 0.22, { hp: 2 }); f(h - 0.1, 0.72, 0.1);
  if (v === 0) S.B.add(g, 0, h + 0.55, 0, 0.5, 1.1, 0.5, { c: S.col(Math.random()), s: SH.BOTTLE, snd: 2 }); else if (v === 1) S.B.add(g, 0, h + 0.5, 0, 0.7, 1, 0.7, { c: S.col(Math.random()), s: SH.GOBLET, snd: 2 }); else if (v === 2) S.B.add(g, 0, h + 0.42, 0, 0.8, 0.8, 0.8, { c: S.lamp, t: T.LAMP, s: SH.BALL, snd: 2 }); else S.B.add(g, 0, h + 0.5, 0, 0.7, 0.95, 0.3, { c: S.col(Math.random()), snd: 0 });
  if (Math.random() < 0.35) g.tiles[3].coin = 1; return S.B.link(g);
}
