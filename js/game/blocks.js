/* SHATTER RUN // blocks.js — every breakable thing, and what holds it up.
   A thing is a group of tiles. Tiles that touch are joined; some of them are feet (or hooks). Break too many feet and
   what is left creaks, then comes down: tiles fall for real and break on the floor. A leaning thing knocks its neighbour over.
   Drawn as five instanced shapes (box, tube, ball, goblet, bottle), each once more upside down as the floor reflection. */
import * as THREE from "three";
import { Inst, HEAD, TAIL, mat } from "./gpu.js?v=55";

/** GLASS thin, THICK a foot (frosted, bolted), FRAME paint/metal/wood, LAMP lit from inside, MIRROR, WATER, BRASS */
export const T = { GLASS: 0, THICK: 1, FRAME: 2, LAMP: 3, MIRROR: 4, WATER: 5, BRASS: 6 };
export const SH = { BOX: 0, TUBE: 1, BALL: 2, GOBLET: 3, BOTTLE: 4 };
export const SHOW = 104, GRAV = 15, CREAK = 0.95;

const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
const GEO = () => [
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.CylinderGeometry(0.5, 0.5, 1, 24, 1),
  new THREE.IcosahedronGeometry(0.5, 5),
  lathe([[0, -0.5], [0.32, -0.49], [0.2, -0.462], [0.09, -0.44], [0.045, -0.38], [0.036, -0.16], [0.05, -0.09], [0.1, -0.045], [0.21, 0.02], [0.32, 0.11], [0.41, 0.22], [0.465, 0.34], [0.5, 0.5], [0.47, 0.5], [0.425, 0.31], [0.36, 0.2], [0.24, 0.1], [0, 0.045]], 28),
  lathe([[0, -0.5], [0.44, -0.5], [0.48, -0.488], [0.5, -0.46], [0.5, 0.08], [0.49, 0.15], [0.45, 0.215], [0.37, 0.27], [0.27, 0.31], [0.2, 0.35], [0.175, 0.4], [0.17, 0.455], [0.2, 0.462], [0.21, 0.475], [0.21, 0.492], [0.19, 0.5], [0, 0.5]], 30),
];
/* the same five for when they are small on the screen, and for the image in the floor */
const LOW = () => [
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1),
  new THREE.IcosahedronGeometry(0.5, 2),
  lathe([[0, -0.5], [0.32, -0.49], [0.2, -0.462], [0.045, -0.4], [0.036, -0.16], [0.1, -0.045], [0.32, 0.11], [0.465, 0.34], [0.5, 0.5], [0.425, 0.31], [0.26, 0.11], [0, 0.045]], 16),
  lathe([[0, -0.5], [0.44, -0.5], [0.5, -0.46], [0.5, 0.08], [0.45, 0.215], [0.2, 0.35], [0.17, 0.455], [0.21, 0.475], [0.19, 0.5], [0, 0.5]], 16),
];

const VERT = HEAD + /* glsl */`
  uniform float uMir; attribute vec4 iP, iS, iC, iF;   // pos+roll, size+fade, colour+type, damage flash seed yaw
  varying vec3 vL, vN, vW, vC, vS; varying vec4 vF; varying float vT;
  void main(){
    vec3 s = iS.xyz, l = position * s; float y = iF.w; mat2 Y = mat2(cos(y), sin(y), -sin(y), cos(y)); l.xz = Y * l.xz;
    vec3 n = normalize(normal / max(s, .01)); n.xz = Y * n.xz;
    float r = iP.w; mat2 R = mat2(cos(r), sin(r), -sin(r), cos(r)); l.xy = R * l.xy; n.xy = R * n.xy;
    vec3 p = iP.xyz + l; p.y = mix(p.y, -p.y, uMir); n.y = mix(n.y, -n.y, uMir);
    vL = position; vN = n; vW = p; vS = s; vC = iC.rgb; vT = iC.w; vF = vec4(iF.xyz, iS.w);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
/* shared by the flat and the round shapes: glass is what is behind it, bent and tinted, plus what it reflects */
const LIT = HEAD + /* glsl */`
  uniform float uMir; varying vec3 vL, vN, vW, vC, vS; varying vec4 vF; varying float vT;
  float cracks(vec2 p){ return smoothstep(.07, .0, texture2D(tCrack, p / 6.).r * .5); }
  vec3 env(vec3 r){ vec3 e = mix(uHor, uZen, smoothstep(.0, .75, r.y)); return mix(uGround, e, smoothstep(-.22, .06, r.y)); }
  vec3 behind(vec2 bend, float blur){ vec2 uv = gl_FragCoord.xy / uRes + bend; return textureLod(uBack, clamp(uv, .002, .998), blur).rgb; }
  vec4 done(vec3 col, float a){
    float d = uCam.z - vW.z, fog = clamp(d / uFogD, 0., 1.); fog = fog * fog * .85;
    col = mix(col, uHor * mix(.55, .95, uBright), fog); a *= vF.w * smoothstep(-.2, 1.6, d);
    if (uMir > .5) a *= .36 * exp(vW.y * .2);
    return vec4(col, a); }
  /* n normal, v to the eye, e metres to the rim, bn outward direction of the nearest rim, q face uv in metres */
  float gA = 1.;   // less than one where the surface turns within a pixel (the lip of a glass): no glitter there
  vec4 body(vec3 n, vec3 v, float e, vec2 bn, vec2 q, float face){
    float d = max(1., uCam.z - vW.z), nd = abs(dot(n, v)), fr = .05 + .95 * pow(1. - nd, 4.) * gA; vec3 r = reflect(-v, n), E = env(r);
    vec3 key = normalize(vec3(-.35, .8, .5)); float sp = pow(max(0., dot(r, key)), 60.) * gA;
    vec3 c = vC, col; float a, T = vT; vec2 vn = (viewMatrix * vec4(n, 0.)).xy; float mp = 1.2 * d / uRes.y;   // metres a pixel: a rim never gets thinner than one
    float rim = smoothstep(.05 + mp * 1.4, .012 + mp * .5, e) * (.35 + .65 * gA), bev = smoothstep(1.3, .2, abs(e - .062 - mp * 2.) / max(.012, mp)), cr = vF.x > .01 ? cracks(q * (1.4 + vF.x * 2.2) + vF.z * 40.) * smoothstep(0., .3, vF.x) : 0.;
    if (T > 1.5 && T < 2.5 || T > 5.5) {                 // paint, wood, metal, brass: opaque and matt
      float up = .62 + .38 * max(0., n.y) - .16 * max(0., -n.y) + .1 * n.x;
      col = c * up * mix(uHor * .75 + .3, vec3(1.), uBright); if (T > 5.5) col = c * (.35 + .5 * up) + E * c * .7 + sp * vec3(1.4, 1.1, .7); a = 1.; col += sp * .15 - rim * .06 * c;
    } else if (T > 2.5 && T < 3.5) {                       // a lamp
      float hot = exp(-dot(q, q) / max(.02, vS.x * vS.y * .16)) * face + (1. - face) * nd * .8; col = c * (.62 + .75 * hot) + hot * hot * vec3(.3, .27, .22); col *= mix(1.12, .98, uBright); float sh = smoothstep(.55, .72, sin((vW.x * .8 + vW.y) * .8 + vF.z * 5.)) * face; col = mix(col, c * c * .55, rim * .8); col += (bev * (.16 + .2 * max(0., bn.y)) + sh * .07) * (.5 + .5 * E) + E * fr * .3 + sp * .4; a = .98;
    } else if (T > 3.5 && T < 4.5) {                       // a mirror
      col = E * .9 + smoothstep(.55, .9, sin((vW.x + vW.y) * 1.3 + vF.z * 6.)) * .14; col = mix(col, c, .12) - rim * .1; a = .98;
    } else {
      float thick = T > .5 && T < 1.5 ? 1. : 0., wat = T > 4.5 ? 1. : 0.;
      vec2 bend = (vn * .03 + bn * rim * .05) * (6. / (d + 5.)) * (1. + thick * 1.6);
      vec3 b = uRefr * (1. - uMir) > .5 ? behind(bend, thick * 3.2 + wat * 2.) : mix(uHor, uZen, .3) * .55;
      /* the longer the way through the glass, the deeper its colour: most of all along the edges */
      float deep = exp(-e * 8.); vec3 tint = pow(max(c, vec3(.03)), vec3(.85 + 1.5 * deep + .8 * thick + .5 * wat));
      col = b * tint * (.98 - .1 * thick) + c * (.045 + .1 * thick + .1 * wat) * (uKey + uHor * .5);
      col = mix(col, E, fr * .62);
      float sheen = smoothstep(.55, .72, sin((vW.x * .8 + vW.y) * .8 + vF.z * 5.)) * face; col += sheen * E * .09;
      col = mix(col, mix(c * .95 + E * .25 + .1, c * c * .4 + E * .06, smoothstep(.35, .8, uBright)), rim * (.72 + .15 * thick)); col += (sp * (.5 + .5 * thick) + bev * face * (.1 + .16 * max(0., bn.y))) * (.6 + .4 * E);
      if (thick > .5) { vec2 bp = abs(q) - (vS.xy * .5 - .13); float bolt = smoothstep(.055, .04, length(bp)) * face; col = mix(col, vec3(.72, .72, .7) * (.5 + .5 * n.y + .4), bolt); }
      a = uRefr * (1. - uMir) > .5 ? mix(.84, .98, max(rim, thick)) : .4 + rim * .4 + thick * .3 + fr * .3;
    }
    col = mix(col, mix(vec3(.95, .97, 1.) * (uKey * .6 + .5), vec3(1.), uBright), cr * .8); a = max(a, cr * .9);
    col += vF.y * (.35 + c * .5);
    return vec4(col, a); }
`;
const FLAT_F = LIT + /* glsl */`
  void main(){ vec3 an = abs(vL * 2.); vec2 q, dim; float face = 1.;
    if (an.z > .999) { q = vL.xy * vS.xy; dim = vS.xy; } else if (an.x > .999) { q = vL.zy * vS.zy; dim = vS.zy; face = 0.; } else { q = vL.xz * vS.xz; dim = vS.xz; face = 0.; }
    vec2 e2 = dim * .5 - abs(q); float e = min(e2.x, e2.y); vec2 bn = e2.x < e2.y ? vec2(sign(q.x), 0.) : vec2(0., sign(q.y));
    vec4 c = body(normalize(vN), normalize(uCam - vW), e, bn, q, face); gl_FragColor = done(c.rgb, c.a); ` + TAIL + `}`;
const ROUND_F = LIT + /* glsl */`
  void main(){ vec3 n = normalize(vN), v = normalize(uCam - vW); if (dot(n, v) < 0.) n = -n; float nd = dot(n, v); gA = 1. - .85 * smoothstep(.22, .8, length(fwidth(vN)));
    vec4 c = body(n, v, mix(.0, .3, smoothstep(.05, .42, nd)), normalize((viewMatrix * vec4(n, 0.)).xy + 1e-4), vL.xy * vS.xy * 1.3 + vL.z, 0.); gl_FragColor = done(c.rgb, c.a); ` + TAIL + `}`;
/* coins and capsule tokens held inside a pane */
const COIN_F = LIT + /* glsl */`
  void main(){ vec3 n = normalize(vN), v = normalize(uCam - vW); vec3 r = reflect(-v, n); float sp = pow(max(0., dot(r, normalize(vec3(-.35, .8, .5)))), 24.);
    float ring = step(.36, length(vL.xz)) * step(length(vL.xz), .43); vec3 c = vC * (.55 + .45 * abs(n.y) + .25 * n.x) * (1. - ring * .25) + env(r) * vC * .5 + sp;
    gl_FragColor = done(c, 1.); ` + TAIL + `}`;
/* a round sticker on every leg: how much PWR it takes. Yellow = what you hold now is enough */
const NUM_V = HEAD + /* glsl */`attribute vec4 iP, iK; varying vec2 vU; varying vec4 vK; void main(){ float k = 1. + iK.w * 1.8; vU = position.xy * 2. * k; vK = iK; vec4 mv = viewMatrix * vec4(iP.xyz, 1.); mv.xy += position.xy * iP.w * k; gl_Position = projectionMatrix * mv; }`;
const NUM_F = HEAD + /* glsl */`uniform sampler2D uNum; varying vec2 vU; varying vec4 vK; void main(){ float r = length(vU), w = fwidth(r) * 1.2; float a = smoothstep(1., 1. - w, r); vec3 ink = vec3(.012, .011, .014), c = vK.y > 1.5 ? vec3(.2, .62, .95) : vK.y > .5 ? vec3(1., .62, .045) : vec3(.96, .94, .88);
  c = mix(ink, c, smoothstep(.9, .9 - w, r)); vec2 cell = vec2(mod(vK.x, 10.), 9. - floor(vK.x / 10.)), uv = (cell + clamp(vU, -1.05, 1.05) * .46 + .5) / 10.; c = mix(c, ink, texture2D(uNum, uv).r * step(r, 1.));
  /* the very first one: rings run out from it, aim here */ if (vK.w > .5 && r > 1.) { float t = fract(uTime * .8), R = mix(1.12, 2.55, t), e = abs(r - R), f = (1. - t) * (1. - t * .4); c = mix(ink, vec3(1., .62, .045), smoothstep(.15 + w, .15, e)); a = smoothstep(.24 + w, .24, e) * f; }
  gl_FragColor = vec4(c, a * vK.z); ` + TAIL + `}`;
function numbers() {
  const c = document.createElement("canvas"); c.width = c.height = 640; const x = c.getContext("2d"), t = new THREE.CanvasTexture(c); const draw = () => { x.fillStyle = "#000"; x.fillRect(0, 0, 640, 640); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "alphabetic"; for (let i = 0; i < 100; i++) { x.font = `600 ${i > 9 ? 44 : 54}px "SR Pool", Futura, "Century Gothic", sans-serif`; x.fillText(String(i), (i % 10) * 64 + 32, (i / 10 | 0) * 64 + (i > 9 ? 47 : 51)); } t.needsUpdate = true; };
  draw(); if (document.fonts && document.fonts.load) document.fonts.load('600 44px "SR Pool"').then(draw, () => {}); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
const SHADOW_V = HEAD + /* glsl */`attribute vec4 iP; attribute vec2 iS; varying vec2 vU; varying float vA; void main(){ vU = position.xz * 2.; vA = iS.y * smoothstep(uFogD, uFogD * .5, uCam.z - iP.z); gl_Position = projectionMatrix * viewMatrix * vec4(iP.x + position.x * iP.y, .012, iP.z + position.z * iP.w, 1.); }`;
const SHADOW_F = HEAD + /* glsl */`varying vec2 vU; varying float vA; void main(){ vec2 q = smoothstep(1., .35, abs(vU)); gl_FragColor = vec4(0., 0., 0., q.x * q.y * vA); }`;

export class Blocks {
  constructor(scene, max) {
    this.max = max; this.groups = []; this.count = 0; this.dirty = [];
    const at = { iP: 4, iS: 4, iC: 4, iF: 4 }, caps = [max, 260, 420, 220, 220];
    const low = LOW(); this.I = GEO().map((g, i) => new Inst(g, caps[i], at)); this.J = low.map((g, i) => (i ? new Inst(g, caps[i], at) : null));
    this.mirs = []; const mk = (I, fs, mir, order) => { const m = I.mesh(mat({ vertexShader: VERT, fragmentShader: fs }, { uMir: { value: mir } }), order, !!mir); m.layers.set(mir ? 0 : 1); scene.add(m); if (mir) this.mirs.push(m); };
    for (const [L, o] of [[this.J, 4.99], [this.I, 5]]) L.forEach((I, i) => { if (!I) return; mk(I, i ? ROUND_F : FLAT_F, 1, 1); mk(I, i ? ROUND_F : FLAT_F, 0, o); I.plain(low[i]); });
    this.coin = new Inst(new THREE.CylinderGeometry(0.5, 0.5, 0.16, 20).rotateX(Math.PI / 2), 80, at); mk(this.coin, COIN_F, 0, 4);
    this.sh = new Inst(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), 40, { iP: 4, iS: 2 }); const sm = this.sh.mesh(mat({ vertexShader: SHADOW_V, fragmentShader: SHADOW_F }), 3); sm.layers.set(0); scene.add(sm);
    this.num = new Inst(new THREE.PlaneGeometry(1, 1), 64, { iP: 4, iK: 4 }); const nm = this.num.mesh(mat({ vertexShader: NUM_V, fragmentShader: NUM_F }, { uNum: { value: numbers() } }), 6); nm.layers.set(1); scene.add(nm); this.hand = 0; this.numK = 0.024; this.wetK = 2; this.aim = this.point = this.only = null;
    /* the game listens to these */
    this.onSmash = null; this.onCreak = null; this.onDrop = null;
  }
  /** o: { spin, sway, swayF, bob, lone (no weight bearing), tag } */
  group(x, y, z, o) {
    const g = Object.assign({ x, y, z, x0: x, y0: y, rot: 0, spin: 0, sway: 0, swayF: 1, ph: Math.random() * 6.28, t: 0, tiles: [], dz0: 0, dz1: 0, lone: false, linked: false, loose: 0, strains: [], keep: 0.5, on: null, kg0: 0, down: 0, minX: 0, maxX: 0, still: true, fallN: 0 }, o || {});
    g.still = !g.spin && !g.sway; g.c = 1; g.s = 0; this.groups.push(g); return g;
  }
  /** o: { t: type, s: shape, hp, c: colour, roll, yaw, anc: foot or hook, sup: it is a drawn foot, coin, spin, dull } */
  add(g, lx, ly, lz, w, h, d, o) {
    if (this.count >= this.max) return null;
    const b = { nb: [], shake: 0, dmgV: 0 }, c = o.c || [1, 1, 1];
    b.g = g; b.lx = lx; b.ly = ly; b.lz = lz; b.w = w; b.h = h; b.d = d; b.type = o.t || 0; b.shp = o.s || 0; b.r = c[0]; b.gr = c[1]; b.b = c[2]; b.hp = b.mhp = o.hp || 1; b.roll = o.roll || 0; b.yaw = o.yaw || 0; b.spin = o.spin || 0;
    b.anc = !!o.anc; b.sup = !!o.sup; b.coin = o.coin || 0; b.snd = o.snd || 0; b.dead = false; b.free = false; b.hold = 0; b.wet = 0; b.flash = 0; b.seed = Math.random(); b.mark = 0; b.vx = b.vy = b.vz = b.wr = 0; b.a = 0; b.stat = !!o.stat; b.foot = 0; b.lost = false;
    const vol = w * h * Math.max(0.1, d) * (b.shp === SH.GOBLET ? 0.35 : b.shp ? 0.6 : 1); b.kg = Math.max(1, Math.round(vol * 60));
    const cr = Math.abs(Math.cos(b.roll)), sr = Math.abs(Math.sin(b.roll)), cy = Math.abs(Math.cos(b.yaw)), sy = Math.abs(Math.sin(b.yaw)), wx = w * cy + d * sy; b.ex = (wx * cr + h * sr) / 2; b.ey = (wx * sr + h * cr) / 2; b.ez = (w * sy + d * cy) / 2;
    g.tiles.push(b); this.count++; if (!b.stat) g.kg0 += b.kg;
    if (lz - b.ez < g.dz0) g.dz0 = lz - b.ez; if (lz + b.ez > g.dz1) g.dz1 = lz + b.ez; if (lx - b.ex < g.minX) g.minX = lx - b.ex; if (lx + b.ex > g.maxX) g.maxX = lx + b.ex;
    this.place(g, b); return b;
  }
  /** call once a builder is done: join touching tiles, number the separate pieces, remember how many feet each had */
  link(g, gap = 0.13) {
    const L = g.tiles; g.linked = true;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (a.stat || b.stat) continue;
      if (Math.abs(a.lx - b.lx) < a.ex + b.ex + gap && Math.abs(a.ly - b.ly) < a.ey + b.ey + gap && Math.abs(a.lz - b.lz) < a.ez + b.ez + gap) { a.nb.push(b); b.nb.push(a); }
    }
    g.feet = []; let id = 0; const seen = ++Blocks.stamp;
    for (const b of L) { if (b.mark === seen || b.stat) continue; const comp = this.flood(b, seen); id++; let n = 0; for (const t of comp) { t.foot = id; if (t.anc) n++; } g.feet[id] = n; }
    return g;
  }
  flood(b, m) { const out = [b]; b.mark = m; for (let i = 0; i < out.length; i++) for (const n of out[i].nb) if (n.mark !== m && !n.dead && !n.free) { n.mark = m; out.push(n); } return out; }
  place(g, b) { b.x = g.x + b.lx * g.c - b.ly * g.s; b.y = g.y + b.lx * g.s + b.ly * g.c; b.z = g.z + b.lz; b.a = b.roll + g.rot; }
  /** something in g broke: what still stands? hit = the world x of the blow (decides which way a lone stem goes) */
  touch(g, hitX) { if (g.lone) return; g.hitX = hitX; if (!g.dirty) { g.dirty = true; this.dirty.push(g); } }
  settle(g) {
    g.dirty = false; if (!g.linked) return;
    const m = ++Blocks.stamp;
    for (const b of g.tiles) {
      if (b.mark === m || b.dead || b.free || b.stat) continue;
      const comp = this.flood(b, m); let kg = 0, cx = 0, lo = 1e9, hi = -1e9, n = 0, busy = false, top = 0, hang = false;
      for (const t of comp) { kg += t.kg; cx += t.lx * t.kg; if (t.ly + t.ey > top) top = t.ly + t.ey; if (t.lost) busy = true; if (t.anc) { n++; if (t.anc && t.ly > 3.2) hang = true; if (t.lx - t.ex < lo) lo = t.lx - t.ex; if (t.lx + t.ex > hi) hi = t.lx + t.ex; } }
      cx /= kg; const n0 = g.feet[b.foot] || 0;
      if (g.on && g.on.gone) { this.drop(g, comp, 0, 0.02); continue; }
      if (g.on) continue;                                    // a wheel on its axle: held by the other group
      if (!n) { const s = n0 === 1 && g.hitX != null && top > 2.5 ? (g.hitX < g.x + cx ? -1 : 1) : 0; this.drop(g, comp, s, 0); continue; }
      if (busy) continue;
      const need = Math.floor(n0 * g.keep + 1e-6) + 1, tip = cx < lo - 0.12 ? -1 : cx > hi + 0.12 ? 1 : 0;
      if (n < need || tip || kg < g.kg0 * 0.1) { for (const t of comp) t.lost = true; g.strains.push({ comp, t: kg < g.kg0 * 0.1 ? 0.25 : CREAK, tip: hang ? 0 : tip, kg }); if (this.onCreak && kg >= g.kg0 * 0.1) this.onCreak(g, comp, kg); }
    }
  }
  /** let go of these tiles. tip -1/1 = falls to that side like a tree */
  drop(g, comp, tip, wait) {
    let top = 0, px = 0, kg = 0, lo = 1e9, hi = -1e9, n = 0; for (const t of comp) { if (t.free || t.dead) continue; n++; kg += t.kg; top = Math.max(top, t.y + t.ey); lo = Math.min(lo, t.x - t.ex); hi = Math.max(hi, t.x + t.ex); }
    if (!n) return; px = tip < 0 ? lo : hi; const w = tip ? tip * (0.9 + 0.5 * Math.random()) : 0;
    for (const t of comp) {
      if (t.free || t.dead) continue; t.free = true; g.loose++; t.hold = wait + (tip ? 0 : t.y * 0.012) + Math.random() * 0.05;
      t.vx = tip ? w * t.y * 0.75 : (Math.random() - 0.5) * 0.5; t.vy = tip ? -Math.abs(w) * Math.abs(t.x - px) * 0.12 : 0; t.vz = (Math.random() - 0.5) * 0.9; t.wr = tip ? -w * (0.7 + 0.5 * Math.random()) : (Math.random() - 0.5) * 1.6;
    }
    g.down += kg; g.fallN += n; if (!g.gone && !g.on && this.standing(g) < g.kg0 * 0.35) { g.gone = true; for (const o of this.groups) if (o.on === g) this.touch(o, null); }
    if (this.onDrop) this.onDrop(g, comp, tip, kg, n);
    if (tip && top > 2) g.strains.push({ knock: true, t: 0.2, tip, from: tip > 0 ? hi : lo, reach: top * 0.8, comp: null });
  }
  /** a falling neighbour leans on whatever is next to it */
  knock(g, s) {
    let best = null, bd = 1e9;
    for (const b of g.tiles) { if (b.dead || b.free || b.lost || b.stat || b.y < 1) continue; const d = (b.x - s.from) * s.tip; if (d > -0.4 && d < s.reach && d < bd) { bd = d; best = b; } }
    if (!best) return; const comp = this.flood(best, ++Blocks.stamp); for (const t of comp) t.lost = true; g.strains.push({ comp, t: 0.12 + bd * 0.05, tip: s.tip, kg: 0 });
  }
  update(dt, camZ) {
    let live = 0; while (this.dirty.length) this.settle(this.dirty.pop());
    for (let i = this.groups.length - 1; i >= 0; i--) {
      const g = this.groups[i]; g.t += dt;
      if (g.z + g.dz0 > camZ + 4) { this.groups.splice(i, 1); g.passed = true; continue; }
      if (camZ - (g.z + g.dz1) < SHOW + 20) {
        if (!g.still) { g.rot += g.spin * dt; g.c = Math.cos(g.rot); g.s = Math.sin(g.rot); g.x = g.x0 + Math.sin(g.t * g.swayF + g.ph) * g.sway; }
        for (let k = g.strains.length - 1; k >= 0; k--) {
          const s = g.strains[k]; s.t -= dt;
          if (s.comp) for (const b of s.comp) if (!b.dead && !b.free) { const u = Math.max(0, 1 - s.t / CREAK); if (b.anc || b.sup) b.dmgV = Math.max(b.dmgV || 0, u); b.shake = u; }
          if (s.t <= 0) { g.strains.splice(k, 1); if (s.knock) this.knock(g, s); else this.drop(g, s.comp.filter(b => !b.dead && !b.free), s.tip, 0); }
        }
        const L = g.tiles; let n = 0;
        for (let k = 0; k < L.length; k++) {
          const b = L[k]; if (b.dead) continue;
          if (b.flash > 0) b.flash = Math.max(0, b.flash - dt * 6); if (b.spin) b.yaw += b.spin * dt;
          if (b.free) {
            if (b.hold > 0) b.hold -= dt;
            else { b.vy -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.wr * dt; b.shake = 0; if (b.y - Math.min(b.ey, b.ex) * 0.8 < 0) { b.dead = true; g.loose--; if (this.onSmash) this.onSmash(b); continue; } }
          } else if (!g.still) this.place(g, b);
          L[n++] = b;
        }
        L.length = n;
      }
      live += g.tiles.length;
    }
    this.count = live;
  }
  kill(b, hitX) { if (b.dead) return; b.dead = true; if (b.free) b.g.loose--; else { b.g.down += b.kg; this.touch(b.g, hitX); } }
  /** the PWR it still takes to break this one */
  need(b) { return Math.max(1, Math.ceil((b.wet > 0 ? b.hp / this.wetK : b.hp) - 1e-6)); }
  /** kg still standing (0 = the whole thing is down or on its way) */
  standing(g) { let k = 0; for (const b of g.tiles) if (!b.dead && !b.free && !b.stat) k += b.kg; return k; }
  draw(camZ, t) {
    const G = this.groups, I = this.I, J = this.J, C = this.coin, S = this.sh, M = this.num, all = [...I, ...J.slice(1)]; for (const i of all) i.begin(); C.begin(); S.begin(); M.begin();
    if (G.length > 1) G.sort((a, b) => (a.z + a.dz0) - (b.z + b.dz0));
    for (const g of G) {
      const gd = camZ - (g.z + g.dz1); if (gd > SHOW + 6) continue;
      if (!g.srt) { g.tiles.sort((a, b) => (a.lz - b.lz) || (a.type === T.WATER ? -1 : 0)); g.srt = 1; }
      if (S.n < S.max && !g.lone && g.tiles.length) { const k = S.n++, p = k * 4; S.a.iP[p] = g.x + (g.minX + g.maxX) / 2; S.a.iP[p + 1] = (g.maxX - g.minX) * 1.15; S.a.iP[p + 2] = g.z + (g.dz0 + g.dz1) / 2 + 0.2; S.a.iP[p + 3] = (g.dz1 - g.dz0) + 1.6; S.a.iS[k * 2] = 0; S.a.iS[k * 2 + 1] = (g.shade == null ? 0.4 : g.shade) * (this.shadeK == null ? 1 : this.shadeK); }
      /* the numbers belong to the one that is up; the next one has to wait for its turn */ const up = !this.only || this.only.includes(g) ? 1 : 0; g.numA = g.numA == null ? up : g.numA + (up - g.numA) * 0.12;
      for (const b of g.tiles) {
        if (b.dead) continue; const d = camZ - b.z; if (d < -1.5 || d > SHOW) continue;
        const N = (b.shp && Math.max(b.w, b.h) < d * 0.13 ? J : I)[b.shp]; if (N.n >= N.max) continue; const p = N.n++ * 4, P = N.a.iP, Z = N.a.iS, Q = N.a.iC, F = N.a.iF;
        let ap = (SHOW - d) / 14; ap = ap > 1 ? 1 : ap; const sk = b.shake ? Math.sin(t * 70 + b.seed * 40) * 0.018 * b.shake : 0;
        P[p] = b.x + sk; P[p + 1] = b.y; P[p + 2] = b.z; P[p + 3] = b.a; Z[p] = b.w; Z[p + 1] = b.h; Z[p + 2] = b.d; Z[p + 3] = ap;
        const w = b.wet > 0 ? 0.72 : 1; Q[p] = b.r * w; Q[p + 1] = b.gr * w; Q[p + 2] = b.b; Q[p + 3] = b.type;
        F[p] = Math.max(b.dmgV || 0, b.mhp > 1 && b.hp < b.mhp ? 0.25 + (1 - b.hp / b.mhp) * 0.75 : 0); F[p + 1] = b.flash; F[p + 2] = b.seed; F[p + 3] = b.yaw;
        if (b.sup && !b.free && !g.rush && d < 64 && d > 1.2 && g.numA > 0.02 && M.n < M.max) { const m = M.n++ * 4, hp = this.need(b), on = b === this.aim ? 1 : 0; b.em = b.em || on ? (b.em || 0) + (on - (b.em || 0)) * 0.22 : 0; M.a.iP[m] = b.x; M.a.iP[m + 1] = b.y; M.a.iP[m + 2] = b.z + b.ez + 0.05; M.a.iP[m + 3] = Math.max(0.46, d * this.numK) * (1 + b.flash * 0.45 + b.em * 0.5); M.a.iK[m] = Math.min(99, hp); M.a.iK[m + 1] = this.hand >= hp ? 1 : b.wet > 0 ? 2 : 0; M.a.iK[m + 2] = Math.min(1, (64 - d) / 8, d - 1.2) * g.numA; M.a.iK[m + 3] = b === this.point ? 1 : 0; }
        if (b.coin && C.n < C.max) { const c = C.n++ * 4, A = C.a, cap = b.coin === 2; A.iP[c] = b.x; A.iP[c + 1] = b.y; A.iP[c + 2] = b.z; A.iP[c + 3] = 0; const r = cap ? 0.5 : 0.44; A.iS[c] = r; A.iS[c + 1] = r; A.iS[c + 2] = cap ? 2.2 : 0.6; A.iS[c + 3] = ap; A.iC[c] = cap ? 0.95 : 1; A.iC[c + 1] = cap ? 0.25 : 0.72; A.iC[c + 2] = cap ? 0.2 : 0.2; A.iC[c + 3] = 0; A.iF[c] = 0; A.iF[c + 1] = 0; A.iF[c + 2] = 0; A.iF[c + 3] = t * 2.2 + b.seed * 6; }
      }
    }
    for (const i of all) { i.n2 = i.n; i.end(); } C.end(); S.end(); M.end();
  }
  /** tiles a moving ball crosses between two points, near first */
  sweep(x0, y0, z0, x1, y1, z1, R, out) {
    out.length = 0; const zl = Math.min(z0, z1) - R, zh = Math.max(z0, z1) + R;
    for (const g of this.groups) {
      if (!g.loose && (g.z + g.dz0 - 0.4 > zh || g.z + g.dz1 + 0.4 < zl)) continue;
      for (const b of g.tiles) {
        if (b.dead) continue; if (b.z - b.ez > zh || b.z + b.ez < zl) continue;
        const dz = z1 - z0; let t = Math.abs(dz) > 1e-6 ? (b.z - z0) / dz : 1; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = x0 + (x1 - x0) * t - b.x, dy = y0 + (y1 - y0) * t - b.y;
        if (b.shp === SH.BALL) { const r = b.w / 2 + R; if (dx * dx + dy * dy > r * r) continue; b._ix = dx; b._iy = dy; }
        else { const c = Math.cos(b.a), s = Math.sin(b.a), lx = dx * c + dy * s, ly = -dx * s + dy * c; if (Math.abs(lx) > (b.yaw ? b.ex : b.w / 2) + R || Math.abs(ly) > b.h / 2 + R) continue; b._ix = lx; b._iy = ly; }
        b._t = t; out.push(b);
      }
    }
    if (out.length > 1) out.sort((a, b) => a._t - b._t);
    return out;
  }
  near(x, y, z, R, out) {
    out.length = 0; const R2 = R * R;
    for (const g of this.groups) { if (!g.loose && (g.z + g.dz0 - 0.5 > z + R || g.z + g.dz1 + 0.5 < z - R)) continue;
      for (const b of g.tiles) { if (b.dead || b.stat) continue; const dx = b.x - x, dy = b.y - y, dz = b.z - z, d = dx * dx + dy * dy + dz * dz; if (d < R2) { b._t = d; out.push(b); } } }
    if (out.length > 1) out.sort((a, b) => a._t - b._t); return out;
  }
  /** what a ray from the eye meets first */
  ray(o, d, maxD, assist) {
    let best = null, bd = 1e9;
    for (const g of this.groups) for (const b of g.tiles) {
      if (b.dead) continue; const t = (b.z + b.ez * 0.8 - o.z) / d.z; if (!(t > 1) || t > maxD || t >= bd) continue;
      const dx = o.x + d.x * t - b.x, dy = o.y + d.y * t - b.y, k = assist * (0.05 + t * 0.004);
      if (b.shp === SH.BALL) { const r = b.w / 2 + k; if (dx * dx + dy * dy > r * r) continue; }
      else { const c = Math.cos(b.a), s = Math.sin(b.a); if (Math.abs(dx * c + dy * s) > (b.yaw ? b.ex : b.w / 2) + k || Math.abs(-dx * s + dy * c) > b.h / 2 + k) continue; }
      bd = t; best = b;
    }
    return best ? { t: bd, b: best } : null;
  }
  clear() { this.groups.length = 0; this.dirty.length = 0; this.count = 0; }
}
Blocks.stamp = 1;
