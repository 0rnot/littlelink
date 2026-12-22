/* SHATTER RUN // blocks.js — every breakable thing. Tiles belong to a group (a structure) that can spin, sway and bob;
   a structure carries a core, and breaking the core brings the whole thing down in a wave.
   Drawn as instanced boxes (tiles) and instanced gems (cores, hearts, orbs), each once more upside down as the floor reflection. */
import * as THREE from "three";
import { Inst, HEAD, TAIL, mat } from "./gpu.js?v=51";

export const T = { GLASS: 0, THICK: 1, GOLD: 2, BOMB: 3, CORE: 4, STEEL: 5, HEART: 6, ORB: 7, BOSS: 8 };
export const isGem = (t) => t === T.CORE || t >= T.HEART;
export const SHOW = 96;          // metres ahead where a structure starts to assemble

const VERT = HEAD + /* glsl */`
  uniform float uMir; attribute vec4 iP, iS, iC, iF;   // pos+roll, size+appear, colour+type, damage flash seed yaw
  varying vec3 vL, vN, vW, vC, vS; varying vec4 vF; varying float vT;
  void main(){
    float ap = iS.w; vec3 s = iS.xyz * (.35 + .65 * ap);
    vec3 l = position * s; float y = iF.w; l.xz = mat2(cos(y), sin(y), -sin(y), cos(y)) * l.xz;
    vec3 n = normal; n.xz = mat2(cos(y), sin(y), -sin(y), cos(y)) * n.xz;
    float r = iP.w + (1. - ap) * (iF.z - .5) * 5.; mat2 R = mat2(cos(r), sin(r), -sin(r), cos(r)); l.xy = R * l.xy; n.xy = R * n.xy;
    vec3 p = iP.xyz + l + (1. - ap) * vec3((iF.z - .5) * 16., (fract(iF.z * 7.) - .2) * 9., -6.);
    p.y = mix(p.y, -p.y, uMir); n.y = mix(n.y, -n.y, uMir);
    vL = position; vN = n; vW = p; vS = s; vC = iC.rgb; vT = iC.w; vF = vec4(iF.xyz, ap);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const COMMON = HEAD + /* glsl */`
  uniform float uMir; varying vec3 vL, vN, vW, vC, vS; varying vec4 vF; varying float vT;
  float cracks(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
    for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = vec2(h21(i + g), h21(i + g + 31.)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return smoothstep(.09, .0, b - a); }
  vec4 done(vec3 col, float a){
    float d = uCam.z - vW.z, fog = clamp(d / uFogD, 0., 1.); fog *= fog;
    col = mix(col, uHor * .8, fog * .75); a *= vF.w * smoothstep(-.4, 1.4, d);
    if (uMir > .5) a *= .42 * exp(vW.y * .16);
    return vec4(col, a); }
`;
const BOX_F = COMMON + /* glsl */`
  void main(){
    vec3 n = normalize(vN), v = normalize(uCam - vW), an = abs(vL * 2.);
    vec2 dim, q; float face = 1.;
    if (an.z > .999) { q = vL.xy * vS.xy; dim = vS.xy; } else if (an.x > .999) { q = vL.zy * vS.zy; dim = vS.zy; face = 0.; } else { q = vL.xz * vS.xz; dim = vS.xz; face = 0.; }
    vec2 e2 = dim * .5 - abs(q); float e = min(e2.x, e2.y), nd = abs(dot(n, v)), fr = pow(1. - nd, 3.);
    vec3 r = reflect(-v, n); float band = smoothstep(.72, .97, sin((vW.x + vW.y * 1.4) * .9 + uTime * .7 + vF.z * 2.));
    float edge = smoothstep(.055, .012, e), glow = exp(-e * 7.);
    vec3 base = vC, env = mix(uHor, uZen, clamp(r.y * 1.4 + .3, 0., 1.));
    vec3 film = rainbow(nd * 1.2 + (vW.x + vW.y) * .07 + vF.z * .15 + uFever * uTime * .5);
    vec3 col = base * (.28 + .2 * vL.y) + env * (.18 + fr) + film * (.07 + fr * .4 + .1 * uFever) + band * .16 * face;
    float a = .36 + fr * .35 + glow * .2 + band * .08;
    vec3 ec = base * 1.9 + .22;
    if (vT > .5 && vT < 1.5) { float dg = smoothstep(.12, .0, abs(fract((q.x + q.y) * 2.2) - .5) - .12); col = base * .42 + env * .3 + dg * .09; a = .82; float in2 = smoothstep(.03, .0, abs(e - .14)); col += in2 * base * 1.2; }
    else if (vT > 1.5 && vT < 2.5) { float sh = pow(max(0., sin(vW.x * 2. + vW.y * 2.6 + uTime * 5.)), 10.); col = vec3(1., .62, .12) * (.75 + .3 * vL.y) + sh * vec3(1.6, 1.3, .7) + film * .1; a = .86; ec = vec3(2.6, 1.9, .7); }
    else if (vT > 2.5 && vT < 3.5) { float p = .5 + .5 * sin(uTime * 9. + vF.z * 6.); float st = step(.5, fract((q.x + q.y) * 1.6)); col = mix(vec3(.9, .12, .05), vec3(.14, .02, .02), st * .8) * (.8 + p * .8) + p * vec3(.5, .08, .02); a = .85; ec = vec3(3., .7, .2) * (.7 + p); }
    else if (vT > 4.5 && vT < 5.5) { float dg = step(.5, fract((q.x + q.y) * 1.1)); col = vec3(.07, .08, .1) + env * .35 + dg * vec3(.05, .05, .04) + band * .2; a = 1.; ec = vec3(.8, .85, .95); }
    // in daylight glass has to be colour, not light: denser body, darker rim
    if (vT < .5) { col = mix(col, base * (.5 + .3 * vL.y) + film * .12 + band * .3 * face + fr * .3, uBright * .85); a = mix(a, .72 + band * .1, uBright); ec = mix(ec, base * .75 + .75 * step(0., vL.y), uBright); }
    if (vF.x > .01) { float c = cracks(q * (2. + vF.x * 2.) + vF.z * 40.) * vF.x; col += c * 1.4; a += c * .4; }
    col = mix(col, ec, edge * .85) + base * glow * .5; a = max(a, edge * .95);
    col += vF.y * 2.5; a = min(1., a + vF.y);
    gl_FragColor = done(col, a); ` + TAIL + `}`;
const GEM_F = COMMON + /* glsl */`
  void main(){
    vec3 n = normalize(cross(dFdx(vW), dFdy(vW))), v = normalize(uCam - vW); if (dot(n, v) < 0.) n = -n;
    float nd = abs(dot(n, v)), fr = pow(1. - nd, 2.), p = .5 + .5 * sin(uTime * 8.);
    vec3 r = reflect(-v, n); float sp = pow(max(0., dot(r, normalize(vec3(.3, .8, .4)))), 10.);
    vec3 film = rainbow(nd * 1.1 + uTime * .25 + vL.y * .5);
    vec3 col = vC * (.55 + .7 * nd) + film * (.25 + .5 * fr) + sp * 2.;
    if (vT < 4.5) col = vC * (.8 + .5 * p) + film * .45 + sp * 2.4 + fr * 1.2;
    if (vT > 6.5 && vT < 7.5) col = vec3(1.6, .25, .12) * (.7 + p) + sp * 1.5;
    if (vF.x > .01) col += cracks(vL.xy * 5. + vL.z * 3.) * vF.x * 1.6;
    col += vF.y * 2.;
    gl_FragColor = done(col, .94); ` + TAIL + `}`;

export class Blocks {
  constructor(scene, max) {
    this.max = max; this.groups = []; this.pool = []; this.orbs = null;
    const at = { iP: 4, iS: 4, iC: 4, iF: 4 };
    this.box = new Inst(new THREE.BoxGeometry(1, 1, 1), max, at);
    this.gem = new Inst(new THREE.OctahedronGeometry(0.5, 0), 96, at);
    const mk = (I, fs, mir, order) => scene.add(I.mesh(mat({ vertexShader: VERT, fragmentShader: fs }, { uMir: { value: mir } }), order));
    mk(this.box, BOX_F, 1, 1); mk(this.gem, GEM_F, 1, 1); mk(this.box, BOX_F, 0, 5); mk(this.gem, GEM_F, 0, 5);
    this.count = 0;
  }
  /** a structure at z. m: { spin, sway, swayF, bob, bobF } */
  group(x, y, z, m) {
    const g = Object.assign({ x, y, z, x0: x, y0: y, rot: 0, spin: 0, sway: 0, swayF: 1, bob: 0, bobF: 1, ph: Math.random() * 6.28, t: 0, tiles: [], total: 0, alive: 0, broken: 0, follow: 0, boss: false, dz0: 0, dz1: 0, split: 0, open: 0, loose: false }, m || {});
    g.c = 1; g.s = 0; this.groups.push(g); return g;
  }
  add(g, lx, ly, lz, w, h, d, type, col, o) {
    if (this.count >= this.max) return null;
    const b = this.pool.pop() || {};
    b.g = g; b.lx = lx; b.ly = ly; b.lz = lz; b.w = w; b.h = h; b.d = d; b.type = type; b.r = col[0]; b.gr = col[1]; b.b = col[2]; b.hp = b.mhp = (o && o.hp) || 1; b.roll = (o && o.roll) || 0;
    b.yaw = 0; b.flash = 0; b.seed = Math.random(); b.dead = false; b.at = 0; b.side = (o && o.side) || 0; b.spinSelf = (o && o.spin) || 0; b.xp = (o && o.xp) || 1; b.x = b.y = b.z = 0; b.a = 0; b.vx = b.vy = b.vz = 0; b.free = false; b.big = !!(o && o.big);
    g.tiles.push(b); if (type !== T.STEEL) { g.total++; g.alive++; } this.count++;
    if (lz < g.dz0) g.dz0 = lz; if (lz > g.dz1) g.dz1 = lz;
    this.place(g, b); return b;
  }
  place(g, b) {
    let lx = b.lx; if (b.side) lx += b.side * g.open;
    if (b.free) return;
    b.x = g.x + lx * g.c - b.ly * g.s; b.y = g.y + lx * g.s + b.ly * g.c; b.z = g.z + b.lz; b.a = b.roll + g.rot;
  }
  update(dt, camZ) {
    let live = 0;
    for (let i = this.groups.length - 1; i >= 0; i--) {
      const g = this.groups[i]; g.t += dt;
      if (g.follow) g.z = camZ - g.follow;
      if (g.z + g.dz0 > camZ + 3 && !g.keep) { for (const b of g.tiles) this.pool.push(b); this.groups.splice(i, 1); continue; }
      if (camZ - (g.z + g.dz1) < SHOW + 20) {
        g.rot += g.spin * dt; g.c = Math.cos(g.rot); g.s = Math.sin(g.rot);
        g.x = g.x0 + Math.sin(g.t * g.swayF + g.ph) * g.sway; g.y = g.y0 + Math.sin(g.t * g.bobF + g.ph) * g.bob;
        if (g.split) g.open = g.split * (0.5 + 0.5 * Math.sin(g.t * g.swayF + g.ph));
        const T0 = g.tiles; let n = 0;
        for (let k = 0; k < T0.length; k++) {
          const b = T0[k]; if (b.dead) { this.pool.push(b); continue; }
          if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 7);
          if (b.spinSelf) b.yaw += b.spinSelf * dt;
          if (b.free) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; } else this.place(g, b);
          T0[n++] = b;
        }
        T0.length = n;
      }
      live += g.tiles.length;
    }
    this.count = live;
  }
  kill(b) { if (b.dead) return; b.dead = true; if (b.type !== T.STEEL) { b.g.alive--; b.g.broken++; } }
  /** fill the draw lists, far to near */
  draw(camZ) {
    const G = this.groups, B = this.box, M = this.gem; B.begin(); M.begin();
    if (this.groups.length > 1) G.sort((a, b) => a.z - b.z);
    for (const g of G) {
      if (camZ - (g.z + g.dz1) > SHOW + 12) continue;
      const L = g.tiles;
      if (g.dz0 < -0.5 || g.dz1 > 0.5) { if (g.srt == null) { L.sort((a, b) => a.lz - b.lz); g.srt = 1; } }
      for (const b of L) {
        if (b.dead) continue; const d = camZ - b.z; if (d < -1.5) continue;
        const I = isGem(b.type) ? M : B; if (I.n >= I.max) continue;
        const p = I.n++ * 4, P = I.a.iP, S = I.a.iS, C = I.a.iC, F = I.a.iF;
        let ap = g.follow ? Math.min(1, b.g.t * 1.2 - b.seed * 0.5) : (SHOW - d) / 20 - b.seed * 0.7; ap = ap < 0 ? 0 : ap > 1 ? 1 : ap; ap = ap * ap * (3 - 2 * ap);
        P[p] = b.x; P[p + 1] = b.y; P[p + 2] = b.z; P[p + 3] = b.a; S[p] = b.w; S[p + 1] = b.h; S[p + 2] = b.d; S[p + 3] = ap;
        C[p] = b.r; C[p + 1] = b.gr; C[p + 2] = b.b; C[p + 3] = b.type; F[p] = b.mhp > 1 ? Math.min(1, (1 - b.hp / b.mhp) * 1.3) : 0; F[p + 1] = b.flash; F[p + 2] = b.seed; F[p + 3] = b.yaw;
      }
    }
    B.end(); M.end();
  }
  /** first tile a moving sphere crosses between (x0..) and (x1..); calls hit(b, t) for each, near first */
  sweep(x0, y0, z0, x1, y1, z1, R, out) {
    out.length = 0; const zl = Math.min(z0, z1) - R, zh = Math.max(z0, z1) + R;
    for (const g of this.groups) {
      if (g.z + g.dz0 - 0.8 > zh && !g.loose || g.z + g.dz1 + 0.8 < zl && !g.loose) continue;
      for (const b of g.tiles) {
        if (b.dead) continue;
        const hd = b.d / 2 + (isGem(b.type) ? 0 : R * 0.4); if (b.z - hd > zh || b.z + hd < zl) continue;
        const dz = z1 - z0; let t = Math.abs(dz) > 1e-6 ? (b.z - z0) / dz : 1; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = x0 + (x1 - x0) * t - b.x, dy = y0 + (y1 - y0) * t - b.y;
        if (isGem(b.type)) { const r = b.w * 0.5 + R + 0.08; if (dx * dx + dy * dy > r * r) continue; }
        else { const c = Math.cos(b.a), s = Math.sin(b.a), lx = dx * c + dy * s, ly = -dx * s + dy * c; if (Math.abs(lx) > b.w / 2 + R || Math.abs(ly) > b.h / 2 + R) continue; b._ix = lx; b._iy = ly; }
        b._t = t; out.push(b);
      }
    }
    if (out.length > 1) out.sort((a, b) => a._t - b._t);
    return out;
  }
  near(x, y, z, R, out) {
    out.length = 0; const R2 = R * R;
    for (const g of this.groups) {
      if (!g.loose && (g.z + g.dz0 - 1 > z + R || g.z + g.dz1 + 1 < z - R)) continue;
      for (const b of g.tiles) { if (b.dead || b.type === T.STEEL) continue; const dx = b.x - x, dy = b.y - y, dz = b.z - z, d = dx * dx + dy * dy + dz * dz; if (d < R2) { b._t = d; out.push(b); } }
    }
    return out;
  }
  /** what a ray from o along d meets first (tiles, with a soft magnet on cores and orbs) */
  ray(o, d, maxD, assist) {
    let best = null, bd = 1e9, gem = null, gs = 1e9;
    for (const g of this.groups) {
      for (const b of g.tiles) {
        if (b.dead) continue; const t = (b.z - o.z) / d.z; if (!(t > 1.5) || t > maxD) continue;
        const dx = o.x + d.x * t - b.x, dy = o.y + d.y * t - b.y;
        if (isGem(b.type)) { const r = b.w * 0.5 + assist * (0.35 + t * 0.012), m = dx * dx + dy * dy; if (m < r * r && t < gs) { gs = t; gem = b; } continue; }
        if (t >= bd) continue;
        const c = Math.cos(b.a), s = Math.sin(b.a); if (Math.abs(dx * c + dy * s) < b.w / 2 + 0.05 && Math.abs(-dx * s + dy * c) < b.h / 2 + 0.05) { bd = t; best = b; }
      }
    }
    if (gem && gs < bd + 6) return { t: gs, b: gem };
    return best ? { t: bd, b: best } : null;
  }
  clear() { for (const g of this.groups) for (const b of g.tiles) this.pool.push(b); this.groups.length = 0; this.count = 0; }
}
