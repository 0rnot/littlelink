/* SHATTER RUN // balls.js — the balls you own: what each one does (numbers) and what each one looks like (one shader).
   A ball on screen is a flat quad that shades itself into a perfect sphere, so 90 of them cost less than one old mesh. */
import * as THREE from "three";
import { Inst, HEAD, TAIL, mat, U } from "./gpu.js?v=57";

/* k: look, p: PWR per level, n/rad: the other number per level, r: radius, v: speed, g: gravity ×, price, rar: 0 common 1 uncommon 2 rare */
export const BALLS = {
  marble:     { k: 1,  p: [1, 2, 4], r: 0.17, v: 54, price: 2, rar: 0, snd: "glass" },
  pingpong:   { k: 2,  p: [0, 0, 0], n: [3, 5, 9], r: 0.16, v: 50, price: 3, rar: 0, snd: "pok" },
  golf:       { k: 3,  p: [1, 2, 3], n: [1, 1, 2], r: 0.16, v: 64, price: 4, rar: 0, snd: "tick" },
  bouncy:     { k: 4,  p: [1, 2, 3], n: [3, 4, 6], r: 0.18, v: 52, price: 4, rar: 0, snd: "boing" },
  tennis:     { k: 5,  p: [1, 2, 4], n: [1, 1, 2], r: 0.21, v: 50, price: 4, rar: 0, snd: "thup" },
  water:      { k: 6,  p: [0, 0, 0], rad: [2.3, 3, 4], r: 0.26, v: 42, price: 4, rar: 0, snd: "splash" },
  egg:        { k: 7,  p: [0, 0, 0], n: [6, 6, 6], r: 0.21, v: 40, price: 4, rar: 0, snd: "tick" },
  pinball:    { k: 8,  p: [1, 1, 2], n: [3, 4, 6], r: 0.18, v: 54, price: 5, rar: 1, snd: "steel" },
  cue:        { k: 9,  p: [1, 2, 3], n: [3, 5, 8], r: 0.21, v: 56, price: 4, rar: 1, snd: "clack" },
  eight:      { k: 10, p: [1, 1, 1], n: [8, 14, 24], r: 0.21, v: 56, price: 5, rar: 1, snd: "clack" },
  snow:       { k: 11, p: [1, 2, 3], r: 0.2, v: 46, price: 5, rar: 1, snd: "thup" },
  plasma:     { k: 12, p: [1, 2, 3], n: [4, 6, 9], r: 0.24, v: 48, price: 6, rar: 1, snd: "zap" },
  disco:      { k: 13, p: [1, 1, 2], n: [6, 8, 12], r: 0.25, v: 46, price: 6, rar: 1, snd: "glass" },
  matryoshka: { k: 14, p: [3, 5, 8], r: 0.26, v: 48, price: 5, rar: 1, snd: "wood" },
  bowling:    { k: 15, p: [5, 9, 15], r: 0.36, v: 38, price: 6, rar: 1, snd: "bowl" },
  cannon:     { k: 16, p: [9, 15, 24], r: 0.31, v: 36, g: 2.4, price: 7, rar: 1, snd: "iron" },
  cherry:     { k: 17, p: [2, 3, 5], rad: [2.1, 2.6, 3.3], r: 0.24, v: 46, price: 6, rar: 1, snd: "tick" },
  foil:       { k: 18, p: [1, 1, 1], n: [1, 2, 3], r: 0.22, v: 50, price: 6, rar: 1, snd: "steel" },
  pearl:      { k: 19, p: [1, 2, 3], n: [2, 3, 4], r: 0.18, v: 54, price: 5, rar: 1, snd: "tick" },
  roulette:   { k: 20, p: [0, 0, 0], n: [12, 20, 36], r: 0.22, v: 52, price: 5, rar: 1, snd: "clack" },
  dandelion:  { k: 21, p: [1, 1, 2], n: [7, 9, 12], r: 0.26, v: 44, price: 6, rar: 1, snd: "puff" },
  globe:      { k: 22, p: [1, 2, 3], n: [3, 4, 6], r: 0.27, v: 46, price: 6, rar: 1, snd: "glass" },
  magnet:     { k: 23, p: [1, 1, 2], rad: [3.5, 5, 7], r: 0.23, v: 50, price: 5, rar: 1, snd: "steel" },
  crystal:    { k: 24, p: [0, 0, 0], r: 0.25, v: 50, price: 8, rar: 2, snd: "glass" },
  gold:       { k: 25, p: [4, 6, 9], n: [3, 5, 8], r: 0.22, v: 44, price: 10, rar: 2, snd: "iron" },
  wrecking:   { k: 26, p: [16, 26, 40], rad: [1.3, 1.6, 2], r: 0.6, v: 32, slots: 2, price: 11, rar: 2, snd: "iron" },
};
export const CAPSULE = 40;

const VERT = HEAD + /* glsl */`
  attribute vec4 iP, iQ, iK; varying vec2 vU, vC, vR; varying vec4 vQ, vK; varying float vD;
  void main(){ vU = position.xy; vQ = iQ; vK = iK; vec4 mv = viewMatrix * vec4(iP.xyz, 1.); vD = -mv.z;
    vec4 c = projectionMatrix * mv; vC = c.xy / c.w * .5 + .5; vec4 e = projectionMatrix * (mv + vec4(iP.w, iP.w, 0., 0.)); vR = (e.xy / e.w * .5 + .5) - vC;
    mv.xy += position.xy * iP.w * 1.45; mv.z += iP.w * .6; gl_Position = projectionMatrix * mv; }`;
const FRAG = HEAD + /* glsl */`
  varying vec2 vU, vC, vR; varying vec4 vQ, vK; varying float vD; uniform float uFlat;
  vec3 qrot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  vec3 env(vec3 r){ vec3 e = mix(uHor, uZen, smoothstep(.0, .75, r.y)); return mix(uGround, e, smoothstep(-.22, .06, r.y)); }
  vec3 hue(float h){ return .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + h)); }
  float vor(vec3 p, out vec3 c){ vec3 i = floor(p), f = fract(p); float m = 9.; for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec3 g = vec3(x, y, z), q = i + g; vec3 o = vec3(h11(dot(q, vec3(1., 57., 113.))), h11(dot(q, vec3(31., 7., 71.))), h11(dot(q, vec3(17., 91., 3.)))); float d = length(g + o - f); if (d < m) { m = d; c = o; } } return m; }
  float nz(vec3 p){ return sin(p.x * 3.1 + sin(p.y * 2.3 + p.z)) * .5 + sin(p.y * 4.7 + sin(p.z * 3.1)) * .3 + sin(p.z * 6.1 + p.x * 2.) * .2; }
  void main(){
    int k = int(vK.x + .5); vec2 p = vU * 1.45, pe = p; float t = uTime, sd = vK.w;
    if (k == 7) { pe.y *= .82; pe.x *= 1. + .14 * p.y; }
    float r = length(pe), aa = max(fwidth(r), .003), cov = 1. - smoothstep(1. - aa * 1.5, 1., r);
    vec3 nv = vec3(pe, sqrt(max(0., 1. - r * r))), n = normalize((vec4(nv, 0.) * viewMatrix).xyz), vw = normalize((vec4(0., 0., 1., 0.) * viewMatrix).xyz), o = qrot(vec4(-vQ.xyz, vQ.w), n);
    vec3 a = vec3(.9), em = vec3(0.); float gl = .6, me = 0., tr = 0.; vec4 ex = vec4(0.);
    if (k == 1) { float s = sin(o.y * 4. + 2.6 * sin(atan(o.z, o.x) + o.y * 3.2)); vec3 c1 = hue(sd * 5.1), c2 = hue(sd * 5.1 + .42); a = mix(vec3(.86, .95, .94), mix(c1, c2, smoothstep(-.2, .9, o.y)), smoothstep(.25, .6, s)); tr = 1. - smoothstep(.2, .55, s); gl = 1.; }
    else if (k == 2) { a = vec3(1., .52, .16); gl = .22; a *= 1. - .12 * smoothstep(.02, .0, abs(o.y)); }
    else if (k == 3) { vec3 c = fract(o * 5.2) - .5; float d = smoothstep(.46, .2, length(c)); n = normalize(n - c * d * .5 * (n + .2)); a = vec3(.97) * (1. - d * .13); gl = .55; }
    else if (k == 4) { float s = nz(o * 2.4 + sd * 9.); a = mix(vec3(.95, .16, .42), vec3(.12, .5, .95), smoothstep(-.12, .02, s)); a = mix(a, vec3(1., .86, .1), smoothstep(.22, .34, s)); gl = .8; }
    else if (k == 5) { float s = abs(o.y - .8 * (o.x * o.x - o.z * o.z)); a = mix(vec3(.96), vec3(.8, .92, .14) * (.9 + .1 * h21(floor(gl_FragCoord.xy * .7))), smoothstep(.05, .09, s)); gl = .0; }
    else if (k == 6) { a = vec3(.98, .3, .52); tr = .35; gl = 1.; vec2 q = p - vec2(0., 1.06); float kn = smoothstep(.17, .14, length(q * vec2(1., .8))); ex = vec4(a * .8, kn); a *= .8 + .3 * n.y; }
    else if (k == 7) { a = vec3(.98, .95, .87) * (1. - .22 * step(.86, h21(floor(vec2(atan(o.z, o.x) * 6., o.y * 9.))))); gl = .18; }
    else if (k == 8) { a = vec3(.82, .86, .9); me = 1.; gl = 1.; }
    else if (k == 9) { a = vec3(.97, .94, .86); gl = .95; for (int i = 0; i < 3; i++) { vec3 d = i == 0 ? vec3(0., 0., 1.) : i == 1 ? vec3(.8, .6, 0.) : vec3(-.7, -.2, -.68); a = mix(a, vec3(.85, .1, .1), smoothstep(.985, .99, dot(o, normalize(d)))); } }
    else if (k == 10) { a = vec3(.035); gl = 1.; if (o.z > 0.) { float d = length(o.xy); a = mix(vec3(.97), a, smoothstep(.46, .48, d)); float e = min(abs(length(o.xy - vec2(0., .14)) - .1), abs(length(o.xy + vec2(0., .11)) - .135)); if (d < .45) a = mix(vec3(.03), a, smoothstep(.035, .055, e)); } }
    else if (k == 11) { a = vec3(.93, .97, 1.) * (.9 + .12 * nz(o * 7.)); n = normalize(n + .16 * vec3(nz(o * 9.), nz(o.yzx * 9.), nz(o.zxy * 9.))); gl = .05; }
    else if (k == 12) { a = vec3(.05, .02, .1); gl = 1.; float g = atan(p.y, p.x), rr = length(p); for (int i = 0; i < 5; i++) { float f = float(i), g2 = f * 1.257 + .8 * sin(t * (1.1 + f * .23) + f * 2.) + .35 * sin(rr * 7. - t * 6. + f); float d = abs(mod(g - g2 + 3.1416, 6.2832) - 3.1416) * rr; em += vec3(.75, .35, 1.) * smoothstep(.09, .0, d) * smoothstep(1.02, .8, rr); } em += vec3(1., .75, .95) * smoothstep(.24, .1, rr); }
    else if (k == 13) { float la = floor((asin(clamp(o.y, -1., 1.)) / 1.5708 + 1.) * 6.), cl = cos((la + .5) / 6. * 1.5708 - 1.5708), m = max(3., floor(22. * cl)), lo = floor((atan(o.z, o.x) / 6.2832 + .5) * m); vec2 f = vec2(fract((atan(o.z, o.x) / 6.2832 + .5) * m), fract((asin(clamp(o.y, -1., 1.)) / 1.5708 + 1.) * 6.)); float gr = step(.08, f.x) * step(.09, f.y); vec2 h = vec2(h21(vec2(la, lo)), h21(vec2(lo, la + 9.))) - .5; n = normalize(n + vec3(h.x, h.y, h.x * h.y) * .5); a = vec3(.9) * gr + .08; me = gr; gl = 1.; em = hue(h.x * 3.) * step(.965, h21(vec2(la, lo) + floor(t * 5.))) * gr; }
    else if (k == 14) { a = vec3(.83, .1, .12); gl = .75; float d = length(o.xy - vec2(0., .28)); if (o.z > 0.) { a = mix(vec3(1., .85, .7), a, smoothstep(.36, .38, d)); a = mix(vec3(.18, .09, .05), a, smoothstep(.05, .06, min(length(o.xy - vec2(-.13, .33)), length(o.xy - vec2(.13, .33))))); a = mix(vec3(1., .5, .45), a, smoothstep(.05, .09, min(length(o.xy - vec2(-.2, .2)), length(o.xy - vec2(.2, .2))))); a = mix(vec3(.8, .1, .15), a, smoothstep(.03, .04, length((o.xy - vec2(0., .16)) * vec2(.6, 1.)))); } if (o.y < -.12) { a = vec3(1., .78, .18); float pt = length(o.xy - vec2(0., -.52)); if (o.z > 0.) { a = mix(vec3(.15, .5, .25), a, smoothstep(.3, .32, pt)); float w = .16 + .05 * cos(5. * atan(o.y + .52, o.x)); a = mix(vec3(.9, .15, .3), a, smoothstep(w, w + .02, pt)); a = mix(vec3(1., .85, .3), a, smoothstep(.05, .06, pt)); } } a = mix(vec3(.1), a, smoothstep(.01, .02, abs(o.y + .12))); }
    else if (k == 15) { float s = nz(o * 2.2 + sd * 7.); a = mix(vec3(.1, .08, .32), vec3(.42, .12, .5), smoothstep(-.3, .5, s)); a = mix(a, vec3(.12, .4, .62), smoothstep(.3, .7, s)); gl = 1.; if (o.z > 0.) { float d = min(length(o.xy - vec2(-.15, .5)), min(length(o.xy - vec2(.13, .56)), length(o.xy - vec2(.02, .26)))); a = mix(vec3(.01), a, smoothstep(.075, .1, d)); gl *= smoothstep(.075, .1, d); } }
    else if (k == 16) { a = vec3(.17, .17, .18) * (.85 + .3 * nz(o * 11.)); n = normalize(n + .07 * vec3(nz(o * 15.), nz(o.yzx * 15.), 0.)); gl = .3; me = .25; }
    else if (k == 17) { a = vec3(.86, .07, .1); gl = .5; vec2 q = p - vec2(.0, 1.); float cx = .22 * q.y * q.y * 3.; float fz = smoothstep(.055, .035, abs(q.x - cx)) * step(-.06, q.y) * step(q.y, .36); ex = vec4(vec3(.35, .55, .2), fz); if (vK.y > 8.5) { float sp = smoothstep(.26, .0, length(q - vec2(.09, .38))); ex = mix(ex, vec4(1., .8, .3, 1.), sp * (.6 + .4 * h11(floor(t * 30.)))); } }
    else if (k == 18) { vec3 c; float d = vor(o * 3.2 + sd, c); n = normalize(n + (c - .5) * .95); a = vec3(.86, .87, .9); me = .92; gl = .8; }
    else if (k == 19) { a = mix(vec3(1., .95, .93), .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + dot(n, vw) * .9)), .16); gl = .7; me = .12; }
    else if (k == 20) { float lo = (atan(o.z, o.x) / 6.2832 + .5) * 12.; float id = floor(lo); a = mod(id, 2.) < .5 ? vec3(.78, .05, .08) : vec3(.05); if (id < .5) a = vec3(.05, .5, .2); a = mix(a, vec3(.95, .82, .5), step(.94, fract(lo))); if (abs(o.y) > .5) a = vec3(.95, .9, .8); a = mix(vec3(.85, .66, .3), a, smoothstep(.02, .035, abs(abs(o.y) - .5))); gl = .9; }
    else if (k == 21) { float g = atan(p.y, p.x), rr = length(p), f = .5 + .5 * sin(g * 38. + sin(rr * 9.) * 1.5); cov = smoothstep(1.12, .7, rr) * (.35 + .65 * mix(f, 1., smoothstep(.75, .3, rr))); a = mix(vec3(1.), vec3(.72, .62, .42), smoothstep(.22, .12, rr)); gl = 0.; em = vec3(.16); }
    else if (k == 22) { tr = .75; gl = 1.; a = vec3(.8, .93, 1.); float gy = -.22 + .05 * sin(p.x * 5.); if (p.y < gy) { a = vec3(.97, .98, 1.); tr = 0.; } vec2 h = p - vec2(.02, -.08); if (abs(h.x) < .2 && h.y > -.16 && h.y < .1) { a = vec3(.75, .3, .22); tr = 0.; if (length(h - vec2(.0, -.04)) < .055) { a = vec3(1., .85, .4); em = a * .8; } } if (h.y >= .1 && h.y < .3 && abs(h.x) < .28 * (1. - (h.y - .1) / .2)) { a = vec3(.96); tr = 0.; } for (int i = 0; i < 9; i++) { float f = float(i); vec2 q = vec2(sin(f * 2.4 + t * .4) * .7, .75 - fract(f * .37 + t * .16) * 1.1); if (length(p - q) < .045) { a = vec3(1.); tr = 0.; } } if (p.y < -.76) { a = vec3(.36, .2, .12); tr = 0.; gl = .4; } }
    else if (k == 23) { a = o.y > .12 ? vec3(.86, .1, .12) : o.y < -.12 ? vec3(.1, .25, .75) : vec3(.86, .88, .9); me = abs(o.y) < .12 ? .9 : 0.; gl = .75; }
    else if (k == 24) { tr = 1.; gl = 1.; a = vec3(.96, .97, 1.); }
    else if (k == 25) { a = vec3(1., .7, .22); me = 1.; gl = .85; }
    else if (k == 26) { a = vec3(.21, .2, .2) * (.85 + .25 * nz(o * 8.)); a = mix(a, vec3(.5, .22, .1), smoothstep(.35, .8, nz(o * 3. + 4.)) * .6); gl = .25; me = .3; float d = length(p - vec2(0., 1.12)); ex = vec4(vec3(.25), smoothstep(.05, .03, abs(d - .16))); }
    else if (k == 40) { vec3 c = sd < .5 ? vec3(.92, .95, .96) : sd < 1.5 ? vec3(.12, .42, .92) : sd < 2.5 ? vec3(1., .73, .16) : vec3(.05, .05, .06); if (o.y > .04) { tr = sd > 2.5 ? 0. : .8; a = sd > 2.5 ? c : vec3(.93, .97, 1.); } else a = c; a = mix(c * .7, a, smoothstep(.0, .05, abs(o.y - .02))); gl = .95; me = sd > 1.5 && sd < 2.5 && o.y < .04 ? .6 : 0.; }
    if (vK.y > .5 && vK.y < 8. && o.z > 0. && abs(o.x + .12) < .4 && abs(o.y + .3) < .2) { vec2 q = vec2(o.x + .12, o.y + .3); a = vK.y < 1.5 ? vec3(1., .85, .1) : vK.y < 2.5 ? vec3(.98) : vec3(.95, .25, .15); a = mix(a, vec3(.08), step(.6, fract(q.y * 9. + .2)) * step(abs(q.x), .3) * step(abs(q.y), .13)); em = vec3(0.); tr = 0.; me = 0.; gl = .15; n = normalize((vec4(nv, 0.) * viewMatrix).xyz); }
    vec3 key = normalize(vec3(-.42, .78, .5)), rf = reflect(-vw, n), E = env(rf); float nd = max(0., dot(n, vw)), fr = .04 + .96 * pow(1. - nd, 5.);
    float dif = max(0., dot(n, key)); vec3 amb = mix(uGround * .5 + .2, uHor * .55 + .34, n.y * .5 + .5);
    vec3 col = a * (amb + dif * .85 * (uKey * .5 + .5));
    if (tr > .01) { vec2 uv = uRefr > .5 ? vC - nv.xy * vR * (k == 24 ? 2.6 : 1.7) * r * r : vec2(.5); vec3 b = uRefr > .5 && uFlat < .5 ? textureLod(uBack, clamp(uv, .003, .997), 0.).rgb : env(vec3(-nv.xy, -.4) * vec3(1., 1., 1.)) * .8 + .12; col = mix(col, b * mix(vec3(1.), a, .55) + a * .1 * dif, tr); }
    vec3 mr = E * a * 1.25 + a * .1; col = mix(col, mr, me); col = mix(col, E, fr * gl * .7 * (1. - me));
    col += pow(max(0., dot(rf, key)), mix(6., 90., gl)) * gl * 1.1; col *= 1. - .35 * smoothstep(.72, 1., r) * (1. - tr); col += em;
    float al = max(cov, 0.); if (ex.a > 0.) { col = mix(ex.rgb, col, cov); al = max(cov, ex.a); }
    gl_FragColor = vec4(col, al * vK.z); ` + TAIL + `}`;

const quad = () => new THREE.PlaneGeometry(2, 2);
export class Spheres {
  constructor(scene, max, order, layer, flat) {
    this.i = new Inst(quad(), max, { iP: 4, iQ: 4, iK: 4 }); this.m = this.i.mesh(mat({ vertexShader: VERT, fragmentShader: FRAG, depthTest: !flat }, { uFlat: { value: flat ? 1 : 0 } }), order); if (layer) this.m.layers.set(layer); scene.add(this.m);
  }
  begin() { this.i.begin(); } end() { this.i.end(); }
  /** label: 0 none, 1-3 a sticker, 9 lit fuse */
  add(x, y, z, r, q, k, label, alpha, seed) {
    const I = this.i; if (I.n >= I.max) return; const p = I.n++ * 4, P = I.a.iP, Q = I.a.iQ, K = I.a.iK;
    P[p] = x; P[p + 1] = y; P[p + 2] = z; P[p + 3] = r; Q[p] = q.x; Q[p + 1] = q.y; Q[p + 2] = q.z; Q[p + 3] = q.w; K[p] = k; K[p + 1] = label || 0; K[p + 2] = alpha == null ? 1 : alpha; K[p + 3] = seed || 0;
  }
}

/** pictures of balls for the paper parts of the game (shop, collection): rendered once each, kept as data URLs */
export class Portraits {
  constructor(renderer) {
    this.R = renderer; this.S = new THREE.Scene(); this.C = new THREE.OrthographicCamera(-1.35, 1.35, 1.35, -1.35, 0.1, 10); this.C.position.z = 5; this.sp = new Spheres(this.S, 2, 0, 0, true);
    this.rt = new THREE.WebGLRenderTarget(144, 144, { depthBuffer: false }); this.rt.texture.colorSpace = THREE.SRGBColorSpace; this.map = {}; this.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, -0.3, 0.12)); this.cv = document.createElement("canvas"); this.cv.width = this.cv.height = 144;
  }
  get(k, label, seed) {
    const id = k + "," + (label || 0) + "," + (seed || 0); if (this.map[id]) return this.map[id];
    const R = this.R, keep = ["uZen", "uHor", "uGround", "uKey"].map(n => [n, U[n].value.clone()]), rf = U.uRefr.value, old = R.getRenderTarget(), ac = R.autoClear, cc = new THREE.Color(); R.getClearColor(cc); const ca = R.getClearAlpha();
    U.uZen.value.setRGB(0.75, 0.82, 0.92); U.uHor.value.setRGB(0.95, 0.93, 0.9); U.uGround.value.setRGB(0.32, 0.29, 0.27); U.uKey.value.setRGB(1, 1, 1); U.uRefr.value = 0;
    this.sp.begin(); this.sp.add(0, 0, 0, 0.92, this.q, k, label, 1, seed || 0.31); this.sp.end(); R.autoClear = true; R.setClearColor(0, 0); R.setRenderTarget(this.rt); R.clear(); R.render(this.S, this.C);
    const px = new Uint8Array(144 * 144 * 4); R.readRenderTargetPixels(this.rt, 0, 0, 144, 144, px); R.setRenderTarget(old); R.setClearColor(cc, ca); R.autoClear = ac; for (const [n, v] of keep) U[n].value.copy(v); U.uRefr.value = rf;
    const c = this.cv.getContext("2d"), im = c.createImageData(144, 144), g = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    for (let y = 0; y < 144; y++) for (let x = 0; x < 144; x++) { const s = ((143 - y) * 144 + x) * 4, d = (y * 144 + x) * 4, al = px[s + 3] / 255; for (let q = 0; q < 3; q++) im.data[d + q] = al ? Math.min(255, g(Math.min(1, px[s + q] / 255 / al))) : 0; im.data[d + 3] = px[s + 3]; }
    c.putImageData(im, 0, 0); return (this.map[id] = this.cv.toDataURL());
  }
}
