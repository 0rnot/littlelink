/* SHATTER RUN // kit.js — tools for building the things that stand around, and for taking them apart.
   A thing is one merged mesh (position, normal, uv in metres, colour + surface style). crush() cuts the same mesh into lumps with a
   thickness, so whatever is hit comes apart into pieces of itself. props.js has the things, world.js puts them down. */
import * as THREE from "three";

/** surface styles, read by the world shader */
export const M = { PLAIN: 0, GLOSS: 1, TILE: 2, PAPER: 3, CORE: 4, VELVET: 5, GLOW: 6, SIGN: 7, SHOP: 8, LEAF: 9, METAL: 10, SURFACE: 11, SPIN: 12, GRASS: 13, TOWER: 14, TINT: 15, CEIL: 16, GUM: 17, PANE: 18, CLOUD: 19, BRICK: 20, WOOD: 21, FLUFF: 22 };
export const DOOR = { w: 3.6, h: 5.7 };          // half width, height of the way through to the next world
const _c = new THREE.Color(), PI = Math.PI, TAU = PI * 2;
/** hash the world shader and the placer agree on */
export const hsh = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Kit {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.b = []; this.bn = 0; this.f = [0]; this.log = []; }
  /** a new solid begins here: what comes next is one piece of stuff */
  part() { const n = this.p.length / 3; if (this.f[this.f.length - 1] !== n) this.f.push(n); return this; }
  ink(hex, st) { _c.set(hex); this.k = [_c.r, _c.g, _c.b, st || 0]; return this; }
  /** from here on: a bit of its own when the thing breaks */
  bit() { this.bn++; return this; }
  v(x, y, z, nx, ny, nz, u, v) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(...this.k); this.b.push(this.bn); return this.p.length / 3 - 1; }
  /** four corners, counter-clockwise; uv given or in metres along the edges */
  quad(a, b, c, d, uv) {
    const e1 = sub(b, a), e2 = sub(d, a), n = unit(cross(e1, e2)), w = Math.hypot(...e1), h = Math.hypot(...e2), U = uv || [[0, 0], [w, 0], [w, h], [0, h]], o = [a, b, c, d].map((q, k) => this.v(q[0], q[1], q[2], n[0], n[1], n[2], U[k][0], U[k][1])); this.i.push(o[0], o[1], o[2], o[0], o[2], o[3]); return this;
  }
  /** a sharp box standing on y */
  box(x, y, z, w, h, d, ry) {
    this.part();
    const s = Math.sin(ry || 0), c = Math.cos(ry || 0), X = w / 2, Z = d / 2, P = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c];
    this.quad(P(-X, 0, Z), P(X, 0, Z), P(X, h, Z), P(-X, h, Z)); this.quad(P(X, 0, -Z), P(-X, 0, -Z), P(-X, h, -Z), P(X, h, -Z)); this.quad(P(X, 0, Z), P(X, 0, -Z), P(X, h, -Z), P(X, h, Z)); this.quad(P(-X, 0, -Z), P(-X, 0, Z), P(-X, h, Z), P(-X, h, -Z)); this.quad(P(-X, h, Z), P(X, h, Z), P(X, h, -Z), P(-X, h, -Z)); this.quad(P(-X, 0, -Z), P(X, 0, -Z), P(X, 0, Z), P(-X, 0, Z)); return this;
  }
  /** a box with its edges taken off, so they catch the light. b = how much; rx ry rz turn it about its middle */
  rbox(x, y, z, w, h, d, b, rx, ry, rz) {
    this.part();
    const H = [w / 2, h / 2, d / 2], m = this.mat(x, y + h / 2, z, rx, ry, rz), q = new THREE.Vector3(), nm = new THREE.Vector3(), id = {}; b = Math.min(b == null ? 0.03 : b, H[0] * 0.9, H[1] * 0.9, H[2] * 0.9);
    const at = (sx, sy, sz, ax) => { const S = [sx, sy, sz], P = S.map((s, k) => s * (H[k] - (k === ax ? 0 : b))); const key = sx + "," + sy + "," + sz + "," + ax; if (id[key] != null) return id[key]; const u = ax === 0 ? P[2] : P[0], v = ax === 1 ? P[2] : P[1]; q.set(...P).applyMatrix4(m); nm.set(ax === 0 ? sx : 0, ax === 1 ? sy : 0, ax === 2 ? sz : 0).transformDirection(m); return (id[key] = this.v(q.x, q.y, q.z, nm.x, nm.y, nm.z, u, v)); };
    const tri = (a, b2, c) => { const P = this.p, e = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], n = cross(sub(e(b2), e(a)), sub(e(c), e(a))), N = this.n; const o = (N[a * 3] + N[b2 * 3] + N[c * 3]) * n[0] + (N[a * 3 + 1] + N[b2 * 3 + 1] + N[c * 3 + 1]) * n[1] + (N[a * 3 + 2] + N[b2 * 3 + 2] + N[c * 3 + 2]) * n[2]; if (o < 0) this.i.push(a, c, b2); else this.i.push(a, b2, c); };
    const four = (a, b2, c, e) => { tri(a, b2, c); tri(a, c, e); };
    for (const s of [-1, 1]) { four(at(s, -1, -1, 0), at(s, 1, -1, 0), at(s, 1, 1, 0), at(s, -1, 1, 0)); four(at(-1, s, -1, 1), at(1, s, -1, 1), at(1, s, 1, 1), at(-1, s, 1, 1)); four(at(-1, -1, s, 2), at(1, -1, s, 2), at(1, 1, s, 2), at(-1, 1, s, 2)); }
    for (const s of [-1, 1]) for (const t of [-1, 1]) { four(at(s, t, -1, 0), at(s, t, 1, 0), at(s, t, 1, 1), at(s, t, -1, 1)); four(at(s, -1, t, 0), at(s, 1, t, 0), at(s, 1, t, 2), at(s, -1, t, 2)); four(at(-1, s, t, 1), at(1, s, t, 1), at(1, s, t, 2), at(-1, s, t, 2)); for (const r of [-1, 1]) tri(at(s, t, r, 0), at(s, t, r, 1), at(s, t, r, 2)); }
    return this;
  }
  /** any three.js geometry, moved into place; uv from the biggest normal axis, in metres */
  geo(g, m) {
    this.part();
    if (m) g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3;
    for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), a = N.getX(k), q = N.getY(k), r = N.getZ(k), A = Math.abs(a), Q = Math.abs(q), R = Math.abs(r); const u = A >= Q && A >= R ? z : x, v = Q > A && Q > R ? z : y; this.v(x, y, z, a, q, r, u, v); }
    if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(b + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(b + k); g.dispose(); return this;
  }
  mat(x, y, z, rx, ry, rz, sx, sy, sz) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new THREE.Vector3(sx || 1, sy || sx || 1, sz || sx || 1)); }
  cyl(x, y, z, r0, r1, h, seg, rx, rz) { return this.geo(new THREE.CylinderGeometry(r1, r0, h, seg || 14, 1).translate(0, h / 2, 0), this.mat(x, y, z, rx, 0, rz)); }
  ball(x, y, z, r, d, sx, sy, sz) { return this.geo(new THREE.IcosahedronGeometry(r, d == null ? 3 : d), this.mat(x, y, z, 0, 0, 0, sx || 1, sy || 1, sz || 1)); }
  /** turned on a lathe: profile [[r, y], …] from the bottom up; edges sharper than ~40° stay sharp */
  turn(x, y, z, pts, seg, a0, a1, m) {
    this.part();
    seg = seg || 18; a0 = a0 || 0; a1 = a1 == null ? TAU : a1; const L = pts.length, sn = []; for (let k = 0; k < L - 1; k++) { const dr = pts[k + 1][0] - pts[k][0], dy = pts[k + 1][1] - pts[k][1], l = Math.hypot(dr, dy) || 1; sn.push([dy / l, -dr / l]); }
    const q = new THREE.Vector3(), nm = new THREE.Vector3(), M4 = this.mat(x, y, z); if (m) M4.multiply(m);
    for (let k = 0; k < L - 1; k++) { const A = sn[k], pr = sn[k - 1], nx = sn[k + 1], mix = (o) => { if (!o || o[0] * A[0] + o[1] * A[1] < 0.76) return A; const a = A[0] + o[0], b = A[1] + o[1], l = Math.hypot(a, b) || 1; return [a / l, b / l]; }, N = [mix(pr), mix(nx)], row = [0, 1].map(e => Array.from({ length: seg + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / seg, c = Math.cos(t), s = Math.sin(t), P = pts[k + e]; q.set(P[0] * s, P[1], P[0] * c).applyMatrix4(M4); nm.set(N[e][0] * s, N[e][1], N[e][0] * c).transformDirection(M4); return this.v(q.x, q.y, q.z, nm.x, nm.y, nm.z, t * Math.max(0.05, P[0]), P[1]); })); for (let i = 0; i < seg; i++) { const a = row[0][i], b = row[0][i + 1], c = row[1][i + 1], d = row[1][i]; if (pts[k][0] > 1e-5) this.i.push(a, b, c); if (pts[k + 1][0] > 1e-5) this.i.push(a, c, d); } }
    return this;
  }
  torus(x, y, z, R, r, a, b, arc, rx, ry, rz) { return this.geo(new THREE.TorusGeometry(R, r, a || 10, b || 32, arc || TAU), this.mat(x, y, z, rx, ry, rz)); }
  tube(pts, r, seg, rad) { return this.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), seg || 20, r, rad || 10)); }
  /** a flat outline with an optional hole, pushed back by depth. outline in (x, y) */
  plate(out, hole, depth, m) { const S = new THREE.Shape(out.map(q => new THREE.Vector2(q[0], q[1]))); if (hole) S.holes.push(new THREE.Path(hole.map(q => new THREE.Vector2(q[0], q[1])))); return this.geo(new THREE.ExtrudeGeometry(S, { depth, bevelEnabled: false }), m); }
  /** a skin over ribs that all have the same number of points. ring: the ribs close on themselves; cap: shut the ends; uz: u is always the way down the lane */
  loft(R, ring, cap, uz) {
    this.part();
    const m = R.length, n = R[0].length, b = this.p.length / 3, N = Array.from({ length: m * n }, () => [0, 0, 0]), I = [], add = (i, f) => { N[i][0] += f[0]; N[i][1] += f[1]; N[i][2] += f[2]; }, P = (i) => R[(i / n) | 0][i % n];
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < (ring ? n : n - 1); i++) { const a = j * n + i, c = j * n + (i + 1) % n, d = a + n, e = c + n; for (const t of [[a, c, e], [a, e, d]]) { const f = cross(sub(P(t[1]), P(t[0])), sub(P(t[2]), P(t[0]))); if (Math.hypot(...f) < 1e-9) continue; I.push(...t); for (const q of t) add(q, f); } }
    for (let i = 0; i < m * n; i++) { const p = P(i), f = unit(N[i]), A = f.map(Math.abs), side = A[0] >= A[1] && A[0] >= A[2]; this.v(p[0], p[1], p[2], f[0], f[1], f[2], uz ? -p[2] : side ? p[2] : p[0], A[1] > A[0] && A[1] > A[2] ? p[2] : p[1]); } for (const q of I) this.i.push(b + q);
    if (cap) for (const [j, s] of [[0, -1], [m - 1, 1]]) { const r = R[j], c = r.reduce((a, q) => [a[0] + q[0] / n, a[1] + q[1] / n, a[2] + q[2] / n], [0, 0, 0]); for (let i = 0; i < n; i++) { const a = r[i], d = r[(i + 1) % n], T = s > 0 ? [c, a, d] : [c, d, a], f = unit(cross(sub(T[1], T[0]), sub(T[2], T[0]))), o = T.map(q => this.v(q[0], q[1], q[2], ...f, q[0], q[1])); this.i.push(...o); } }
    return this;
  }
  /** one drooping leaf: base, heading, length, width, droop */
  frond(x, y, z, a, len, w, up, droop, n) {
    this.part();
    const N = n || 5, ca = Math.cos(a), sa = Math.sin(a); let px, py, pz, b = -1;
    for (let k = 0; k <= N; k++) { const t = k / N, ww = w * Math.sin(PI * Math.min(1, 0.12 + t * 0.9)), r = len * t, h = up * r - droop * r * r / len; px = x + ca * r; pz = z + sa * r; py = y + h; const l = this.v(px - sa * ww, py - ww * 0.35, pz + ca * ww, -sa * 0.4, 0.9, ca * 0.4, 0, t), m = this.v(px, py, pz, 0, 1, 0, 0.5, t), q = this.v(px + sa * ww, py - ww * 0.35, pz - ca * ww, sa * 0.4, 0.9, -ca * 0.4, 1, t); if (b >= 0) this.i.push(b, b + 1, l, b + 1, m, l, b + 1, b + 2, m, b + 2, q, m); b = l; }
    return this;
  }
  /** a feather leaf: a rib with a comb of leaflets on both sides (palms) */
  feather(x, y, z, a, len, w, up, droop, n) {
    this.part();
    const ca = Math.cos(a), sa = Math.sin(a), at = (t) => { const r = len * t; return [x + ca * r, y + up * r - droop * r * r / len, z + sa * r]; }, dir = (t) => unit(sub(at(Math.min(1, t + 0.02)), at(Math.max(0, t - 0.02))));
    for (let k = 0; k < n; k++) { const t = 0.1 + 0.88 * k / (n - 1), P = at(t), D = dir(t), W = w * Math.pow(Math.sin(PI * (0.1 + 0.83 * t)), 0.7), h = len / n * 0.62; for (const s of [-1, 1]) { const S = [-sa * s, 0, ca * s], tip = [P[0] + S[0] * W + D[0] * W * 0.75, P[1] + D[1] * W * 0.75 - W * (0.32 + 0.4 * t), P[2] + S[2] * W + D[2] * W * 0.75], n3 = unit([S[0] * 0.45, 0.85, S[2] * 0.45]); const o = [this.v(P[0] - D[0] * h, P[1] - D[1] * h, P[2] - D[2] * h, ...n3, 0.5, t * 0.7 + 0.1), this.v(P[0] + D[0] * h, P[1] + D[1] * h, P[2] + D[2] * h, ...n3, 0.5, t * 0.7 + 0.16), this.v(...tip, ...n3, s > 0 ? 1 : 0, t * 0.7 + 0.42)]; this.i.push(...o); } }
    let b = -1; for (let k = 0; k <= 6; k++) { const t = k / 6, P = at(t), r = 0.045 * (1 - t * 0.75) * (len / 3), l = this.v(P[0] - sa * r, P[1], P[2] + ca * r, -sa * 0.5, 0.85, ca * 0.5, 0.35, 0.8), q = this.v(P[0] + sa * r, P[1], P[2] - ca * r, sa * 0.5, 0.85, -ca * 0.5, 0.65, 0.8); if (b >= 0) this.i.push(b, b + 1, l, b + 1, q, l); b = l; } return this;
  }
  /** a round crown of leaves: a dark heart with leaves stuck all over it */
  crown(x, y, z, r, n, cols, seed, big = 1) {
    this.part();
    const k0 = this.k, u0 = this.u.length; this.ink(cols[0], M.FLUFF).ball(x, y, z, r * 0.84, big > 1 ? 1 : 2); for (let i = u0; i < this.u.length; i++) this.u[i] = -9;
    for (let i = 0; i < n; i++) { const u = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + seed, s = Math.sqrt(1 - u * u), N = [Math.cos(a) * s, u, Math.sin(a) * s], h = hsh(i + seed * 31), R = r * (0.88 + 0.2 * h), P = [x + N[0] * R, y + N[1] * R, z + N[2] * R], t = unit(cross(N, [hsh(i * 3 + seed) - 0.5, hsh(i * 5 + seed) - 0.5, hsh(i * 7 + seed) - 0.5])), q = cross(N, t), l = r * (0.27 + 0.13 * h) * big, w = l * 0.82, lift = l * 0.5; this.ink(cols[1 + (h * 2.99 | 0)], M.FLUFF);
      const c = (A, B, C) => this.v(P[0] + t[0] * A + q[0] * B + N[0] * C, P[1] + t[1] * A + q[1] * B + N[1] * C, P[2] + t[2] * A + q[2] * B + N[2] * C, ...N, 0.5 + A / l / 2, 0.5 + B / w / 2), o = [c(-l, -w, -lift * 0.3), c(l, -w, lift * 0.8), c(l, w, lift * 0.8), c(-l, w, -lift * 0.3)]; this.i.push(o[0], o[1], o[2], o[0], o[2], o[3]); }
    this.k = k0; return this;
  }
  build() {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute("aC", new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i); g.parts = this.f; if (this.bn) g.bits = this.b; return g;
  }
}
/* Every part remembers how it was made, so that a plainer one can be made for far away and for the image in the floor. */
const PLAIN = {
  rbox: (k, [x, y, z, w, h, d, b, rx, ry, rz]) => k.geo(new THREE.BoxGeometry(w, h, d), k.mat(x, y + h / 2, z, rx, ry, rz)),
  ball: (k, [x, y, z, r, d, ...o]) => k.ball(x, y, z, r, Math.min(d == null ? 3 : d, r < 0.14 ? 0 : r < 0.4 ? 1 : 2), ...o),
  cyl: (k, [x, y, z, r0, r1, h, n, ...o]) => { const r = Math.max(r0, r1); return k.cyl(x, y, z, r0, r1, h, Math.min(n || 14, r < 0.06 ? 3 : r < 0.2 ? 6 : r < 0.6 ? 10 : 16), ...o); },
  turn: (k, [x, y, z, pts, n, ...o]) => { const R = Math.max(...pts.map(q => q[0])), min = Math.max(0.05, R * 0.14); let l = pts[0]; const P = pts.filter((q, i) => { if (i && i < pts.length - 1 && Math.hypot(q[0] - l[0], q[1] - l[1]) < min) return false; l = q; return true; }); return k.turn(x, y, z, P, Math.min(n || 18, Math.round(6 + R * 8)), ...o); },
  torus: (k, [x, y, z, R, r, a, b, A, ...o]) => k.torus(x, y, z, R, r, r < 0.07 ? 3 : 5, Math.min(b || 32, Math.max(5, Math.round((R * 10 + 6) * (A || TAU) / TAU))), A, ...o),
  tube: (k, [pts, r, n, m]) => k.tube(pts, r, n < 3 ? n : Math.ceil((n || 20) / 2), Math.min(m || 10, r < 0.06 ? 3 : r < 0.2 ? 5 : 10)),
  loft: (k, [R, ring, cap, uz]) => { const th = (L, s, end) => L.filter((_, i) => i % s === 0 || (end && i === L.length - 1)), n = R[0].length, m = R.length, a = n > 40 ? 3 : n > 12 ? 2 : 1, b = m > 20 ? 3 : m > 12 ? 2 : 1; return k.loft(th(R, b, true).map(q => th(q, a, !ring)), ring, cap, uz); },
  crown: (k, [x, y, z, r, n, cols, seed]) => k.crown(x, y, z, r, Math.round(n * 0.45), cols, seed, 1.4),
  feather: (k, [x, y, z, a, len, w, up, droop, n]) => k.feather(x, y, z, a, len, w, up, droop, Math.ceil(n * 0.55)),
  frond: (k, [x, y, z, a, len, w, up, droop]) => k.frond(x, y, z, a, len, w, up, droop, 3),
};
const total = (L, a, b) => { let s = 0; for (let i = a; i < b; i++) s += L[i]; return s; };
for (const n of ["quad", "box", "rbox", "geo", "cyl", "ball", "turn", "torus", "tube", "plate", "loft", "frond", "feather", "crown"]) { const f = Kit.prototype[n]; Kit.prototype[n] = function (...a) { if (this.deep) return f.apply(this, a); const e = { n, a, k: this.k, v: this.p.length / 3, i: this.i.length }; this.deep = 1; f.apply(this, a); this.deep = 0; e.v1 = this.p.length / 3; e.i1 = this.i.length; e.s = total(this.u, e.v * 2, e.v1 * 2); this.log.push(e); return this; }; }
/** the plainer one (only: just these kinds of part). What was put together by hand, or changed afterwards, is copied (a fluffy thing keeps one in `sparse` of its hairs) */
Kit.prototype.low = function (only) {
  const q = new Kit(), copy = (v, v1, i, i1, k) => { const b = q.p.length / 3 - v; for (const [n, w] of [["p", 3], ["n", 3], ["u", 2], ["c", 4], ["b", 1]]) for (let e = v * w; e < v1 * w; e++) q[n].push(this[n][e]); for (let e = i; e < i1; e += 3) if (!k || (e / 3) % k === 0) q.i.push(this.i[e] + b, this.i[e + 1] + b, this.i[e + 2] + b); }; let v = 0, i = 0;
  for (const e of this.log) { if (e.v > v) copy(v, e.v, i, e.i, only ? 0 : this.sparse); if (PLAIN[e.n] && (!only || only.includes(e.n)) && Math.abs(total(this.u, e.v * 2, e.v1 * 2) - e.s) < 1e-6) { q.k = e.k; PLAIN[e.n](q, e.a); } else copy(e.v, e.v1, e.i, e.i1); v = e.v1; i = e.i1; }
  if (this.p.length / 3 > v) copy(v, this.p.length / 3, i, this.i.length, only ? 0 : this.sparse); return q;
};
/** points on an ellipse arc */
export const arc = (cx, cy, r, a0, a1, n, ry) => Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * (ry || r)]; });

/** Take a mesh apart. What is too big is cut, the triangles are gathered into lumps about `cell` metres across, and every lump gets a back
    and sides of the raw stuff (`core`), at most `thick` deep, never deeper than the thing itself. aG = the middle of the lump, and a number of
    its own. skip: styles to leave out. guts: a kit of small whole things (bit() between them) that were inside all along.
    A generator, so that it can be done a few milliseconds at a time */
const FLAT = new Set([M.LEAF, M.VELVET, M.GLOW, M.SPIN, M.SIGN, M.FLUFF, M.CLOUD, M.GUM]);
export function* crushing(g, cell, thick, core, skip, guts) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, C = g.attributes.aC.array, I = g.index.array, bits = g.bits, parts = g.parts || [0], nv0 = P.length / 3, W = 12; let step = 0;
  /* corners in rows of 12 (place, normal, uv, colour, style); vp: which solid each belongs to */
  let V = new Float32Array(Math.max(nv0 * 3, 3000) * W), nv = nv0; const vp = Array.from({ length: nv0 }, () => 0); for (let k = 0, i = 0; i < nv0; i++) { while (k + 1 < parts.length && parts[k + 1] <= i) k++; vp[i] = k; const o = i * W; V[o] = P[i * 3]; V[o + 1] = P[i * 3 + 1]; V[o + 2] = P[i * 3 + 2]; V[o + 3] = N[i * 3]; V[o + 4] = N[i * 3 + 1]; V[o + 5] = N[i * 3 + 2]; V[o + 6] = U[i * 2]; V[o + 7] = U[i * 2 + 1]; V[o + 8] = C[i * 4]; V[o + 9] = C[i * 4 + 1]; V[o + 10] = C[i * 4 + 2]; V[o + 11] = C[i * 4 + 3]; }
  const d2 = (a, b) => { a *= W; b *= W; const x = V[a] - V[b], y = V[a + 1] - V[b + 1], z = V[a + 2] - V[b + 2]; return x * x + y * y + z * z; }, areaOf = (a, b, c) => { a *= W; b *= W; c *= W; const x = V[b] - V[a], y = V[b + 1] - V[a + 1], z = V[b + 2] - V[a + 2], u = V[c] - V[a], v = V[c + 1] - V[a + 1], w = V[c + 2] - V[a + 2]; return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2; };
  const S = []; let area = 0; for (let i = 0; i < I.length; i += 3) { if (skip && skip.includes(C[I[i] * 4 + 3])) continue; area += areaOf(I[i], I[i + 1], I[i + 2]); S.push(I[i], I[i + 1], I[i + 2]); } yield;
  /* cut: always across the longest side, at the same place for both neighbours */
  const T = [], lim = Math.max(cell * 0.95, Math.sqrt(area / 420)) ** 2, mids = new Map();
  const half = (a, b) => { const oa = a * W, ob = b * W; if ((V[oa] - V[ob] || V[oa + 1] - V[ob + 1] || V[oa + 2] - V[ob + 2]) > 0) return half(b, a); const key = a * 1e6 + b; let m = mids.get(key); if (m != null) return m; if ((nv + 1) * W > V.length) { const n = new Float32Array(V.length * 2); n.set(V); V = n; } m = nv++; const o = m * W, k = 0.36 + 0.28 * hsh(V[oa] * 3.1 + V[ob + 1] * 7.7 + V[oa + 2] * 1.3 + V[ob]); for (let j = 0; j < 11; j++) V[o + j] = V[oa + j] + (V[ob + j] - V[oa + j]) * k; V[o + 11] = V[oa + 11]; vp[m] = vp[a]; mids.set(key, m); return m; };
  const cut = (a, b, c, dep) => { const x = d2(a, b), y = d2(b, c), z = d2(c, a), m = Math.max(x, y, z); if (m < lim || dep > 9) { T.push(a, b, c); return; } if (m === y) { const t = a; a = b; b = c; c = t; } else if (m === z) { const t = c; c = b; b = a; a = t; } const h = half(a, b); cut(a, h, c, dep + 1); cut(h, b, c, dep + 1); };
  if (bits) for (const i of S) T.push(i); else for (let i = 0; i < S.length; i += 3) { cut(S[i], S[i + 1], S[i + 2], 0); if (++step % 60 === 0) yield; } yield;
  /* gather */
  const n = T.length / 3, id = new Int32Array(n), mx = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = T[i * 3] * W, b = T[i * 3 + 1] * W, c = T[i * 3 + 2] * W; for (let j = 0; j < 3; j++) mx[i * 3 + j] = (V[a + j] + V[b + j] + V[c + j]) / 3; } let L = 0;
  if (bits) { const mp = new Map(); for (let i = 0; i < n; i++) { const e = bits[T[i * 3]]; let q = mp.get(e); if (q == null) mp.set(e, (q = L++)); id[i] = q; } }
  else { const far = (cell * 0.9) ** 2, st = 1 + ((n * 0.618) | 0) | 1, sd = []; for (let k = 0, i = 0; k < n && sd.length < 390; k++, i = (i + st) % n) { const x = mx[i * 3], y = mx[i * 3 + 1], z = mx[i * 3 + 2]; let ok = true; for (let e = 0; e < sd.length; e += 3) if ((sd[e] - x) ** 2 + (sd[e + 1] - y) ** 2 + (sd[e + 2] - z) ** 2 < far) { ok = false; break; } if (ok) sd.push(x, y, z); if (k % 400 === 399) yield; } L = sd.length / 3; for (let i = 0; i < n; i++) { const x = mx[i * 3], y = mx[i * 3 + 1], z = mx[i * 3 + 2]; let b = 0, bd = 1e9; for (let e = 0; e < sd.length; e += 3) { const q = (sd[e] - x) ** 2 + (sd[e + 1] - y) ** 2 + (sd[e + 2] - z) ** 2; if (q < bd) { bd = q; b = e / 3; } } id[i] = b; if (i % 400 === 399) yield; } }
  const G = new Float32Array(L * 4); for (let i = 0; i < n; i++) { const w = areaOf(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]) + 1e-7, q = id[i] * 4; for (let j = 0; j < 3; j++) G[q + j] += mx[i * 3 + j] * w; G[q + 3] += w; } for (let k = 0; k < L; k++) { const q = k * 4; for (let j = 0; j < 3; j++) G[q + j] /= G[q + 3] || 1; G[q + 3] = hsh(k * 1.93 + 0.7); } yield;
  /* how deep the stuff can be here: not through to the other side of the same solid */
  const deep = new Map(), depth = (v) => { const o = v * W, p = vp[v], a = Math.round(V[o + 3] * 6), b = Math.round(V[o + 4] * 6), c = Math.round(V[o + 5] * 6), key = p * 4096 + (a + 6) * 256 + (b + 6) * 16 + c + 6; let t = deep.get(key); if (t != null) return t; const i0 = parts[p], i1 = p + 1 < parts.length ? parts[p + 1] : nv0, st = Math.max(1, Math.floor((i1 - i0) / 60)), l = Math.hypot(a, b, c) || 1; let lo = 1e9, hi = -1e9; for (let i = i0; i < i1; i += st) { const q = (P[i * 3] * a + P[i * 3 + 1] * b + P[i * 3 + 2] * c) / l; if (q < lo) lo = q; if (q > hi) hi = q; } t = hi - lo > 0.004 ? Math.min(thick, (hi - lo) * 0.4) : thick; deep.set(key, t); return t; };
  let cap = Math.max(1200, n * 5), nn = 0; let A = { position: [3], normal: [3], uv: [2], aC: [4], aG: [4] }; for (const k in A) A[k][1] = new Float32Array(cap * A[k][0]); const ix = []; _c.set(core == null ? 0xcfc8ba : core); const K = [_c.r, _c.g, _c.b, M.CORE];
  const put = (x, y, z, a, b, c, u, v, k, ko, l) => { if (nn >= cap) { cap *= 2; for (const e in A) { const q = new Float32Array(cap * A[e][0]); q.set(A[e][1]); A[e][1] = q; } } const p = A.position[1], m = A.normal[1], w = A.uv[1], c4 = A.aC[1], g4 = A.aG[1], i = nn * 3, j = nn * 4; p[i] = x; p[i + 1] = y; p[i + 2] = z; m[i] = a; m[i + 1] = b; m[i + 2] = c; w[nn * 2] = u; w[nn * 2 + 1] = v; for (let e = 0; e < 4; e++) { c4[j + e] = k[ko + e]; g4[j + e] = G[l * 4 + e]; } return nn++; };
  const seen = new Map(), pos = new Map(), E = new Map(), pid = (v) => { const o = v * W, k = (Math.round(V[o] * 400) + 65536) * 17179869184 + (Math.round(V[o + 1] * 400) + 65536) * 131072 + Math.round(V[o + 2] * 400) + 65536; let q = pos.get(k); if (q == null) pos.set(k, (q = pos.size)); return q; };
  for (let i = 0; i < n; i++) {
    const l = id[i], t = [T[i * 3], T[i * 3 + 1], T[i * 3 + 2]], solid = thick && !FLAT.has(V[t[0] * W + 11]), F = t.map(v => { const k = v * 1024 + l; let q = seen.get(k); if (q == null) { const o = v * W; q = put(V[o], V[o + 1], V[o + 2], V[o + 3], V[o + 4], V[o + 5], V[o + 6], V[o + 7], V, o + 8, l); if (solid) { const e = depth(v) / (Math.hypot(V[o + 3], V[o + 4], V[o + 5]) || 1); put(V[o] - V[o + 3] * e, V[o + 1] - V[o + 4] * e, V[o + 2] - V[o + 5] * e, -V[o + 3], -V[o + 4], -V[o + 5], V[o + 6], V[o + 7], K, 0, l); } seen.set(k, q); } return q; });
    ix.push(F[0], F[1], F[2]); if (solid) { ix.push(F[0] + 1, F[2] + 1, F[1] + 1); const p = t.map(pid); for (let e = 0; e < 3; e++) { const a = p[e], b = p[(e + 1) % 3], k = (l * 1048576 + Math.min(a, b)) * 1048576 + Math.max(a, b), o = E.get(k); if (o) o[0]++; else E.set(k, [1, F[e], F[(e + 1) % 3], l, F[(e + 2) % 3]]); } }
    if (i % 120 === 119) yield;
  } yield;
  const inset = Math.min(0.06, cell * 0.014); for (const [k, a, b, l, m] of E.values()) if (k === 1) { const p = A.position[1], q = (i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], x = q(a), y = q(b), z = q(a + 1), w = q(b + 1), f = unit(cross(sub(y, x), sub(z, x))), u = A.uv[1], i3 = sub(q(m), x), side = i3[0] * f[0] + i3[1] * f[1] + i3[2] * f[2] > 0 ? inset : -inset, r = [[x, a], [z, a], [w, b], [y, b]].map(([c, i]) => put(c[0] + f[0] * side, c[1] + f[1] * side, c[2] + f[2] * side, f[0], f[1], f[2], u[i * 2], u[i * 2 + 1], K, 0, l)); ix.push(r[0], r[1], r[2], r[0], r[2], r[3]); if (++step % 200 === 0) yield; }
  const out = new THREE.BufferGeometry(); let J = Object.fromEntries(Object.entries(A).map(([k, [s, a]]) => [k, [s, a.slice(0, nn * s)]]));
  if (guts) { const g2 = guts.build(), n2 = g2.attributes.position.count, b2 = g2.bits, X = new Map(), q2 = new Float32Array(n2 * 4), p2 = g2.attributes.position.array; for (let i = 0; i < n2; i++) { const e = X.get(b2[i]) || [0, 0, 0, 0]; for (let j = 0; j < 3; j++) e[j] += p2[i * 3 + j]; e[3]++; X.set(b2[i], e); } for (let i = 0; i < n2; i++) { const e = X.get(b2[i]); for (let j = 0; j < 3; j++) q2[i * 4 + j] = e[j] / e[3]; q2[i * 4 + 3] = hsh(b2[i] * 2.37 + 0.3); } g2.setAttribute("aG", new THREE.BufferAttribute(q2, 4)); for (const k in J) { const a = J[k][1], b = g2.attributes[k].array, c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); J[k][1] = c; } for (const i of g2.index.array) ix.push(i + nn); }
  for (const k in J) out.setAttribute(k, new THREE.BufferAttribute(J[k][1], J[k][0])); out.setIndex(ix); out.lumps = L; return out;
}
