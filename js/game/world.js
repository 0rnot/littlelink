/* SHATTER RUN // world.js — where you are. Two worlds can exist at once: the one you are in, and the one you can already see through
   the doorway ahead. Everything (pieces, floor, sky) asks "is this seen through the doorway?" per pixel, so walking from one
   world into the next is one continuous step: nothing fades, nothing cuts. (rewritten 2026-12-22) */
import * as THREE from "three";
import { STAGES, themeIndex } from "./palette.js?v=53";
import { PIECES, GATES, DOOR, ROUND, hsh } from "./kit.js?v=53";
import { Inst, U, HEAD, TAIL } from "./gpu.js?v=53";

export const GRADE = { value: new THREE.Color(1, 1, 1) };
const BEHIND = 10, col = (h) => new THREE.Color(h);
/** light of each world: horizon, light from above, from below, sun colour and direction, fog near/far, what water eats per metre */
const LIGHT = {
  mall: { hz: 0x2a7f78, top: 0xa9e6da, bot: 0x3d6b66, sun: 0x9fe8d6, dir: [0.1, 1, 0.25], fog: [2, 92], eat: [0.017, 0.0035, 0.0045], bright: 0.12, wet: 1, tape: 0, sat: 1.05, bloom: 0.2, refl: 0x2a7f78 },
  dream: { hz: 0xffd0e2, top: 0xf4f0ff, bot: 0xffc9dc, sun: 0xfff0e0, dir: [-0.5, 0.75, 0.45], fog: [26, 190], eat: [0, 0, 0], bright: 0.92, wet: 0, tape: 0, sat: 1, bloom: 0.12, sky: "dream" },
  pool: { hz: 0xc9ece6, top: 0xf6fffb, bot: 0x8fd6d8, sun: 0xfff3da, dir: [0.35, 0.9, 0.3], fog: [14, 118], eat: [0, 0, 0], bright: 0.85, wet: 0, tape: 0, sat: 1, bloom: 0.14 },
  aero: { hz: 0xcfe9f8, top: 0xcfe9ff, bot: 0x9fcf8a, sun: 0xfff3d6, dir: [0.55, 0.75, 0.35], fog: [60, 330], eat: [0, 0, 0], bright: 0.95, wet: 0, tape: 0, sat: 1.06, bloom: 0.1, sky: "aero" },
  vapor: { hz: 0xffc49a, top: 0xdccfff, bot: 0xffc3c8, sun: 0xffc79a, dir: [0.55, 0.45, 0.6], fog: [40, 290], eat: [0, 0, 0], bright: 0.62, wet: 0, tape: 0.35, sat: 1.05, bloom: 0.2, sky: "sunset" },
  back: { hz: 0xe2d698, top: 0xfffbe6, bot: 0xefe2a8, sun: 0xfffbe4, dir: [0.05, -1, 0.1], fog: [16, 104], eat: [0, 0, 0], bright: 0.7, wet: 0, tape: 0.6, sat: 0.94, bloom: 0.1 },
  stage: { hz: 0x2c0709, top: 0xffd9a8, bot: 0x6a1c1a, sun: 0xffdcae, dir: [0, 0.5, 0.9], fog: [16, 112], eat: [0, 0, 0], bright: 0.16, wet: 0, tape: 0, sat: 1.04, bloom: 0.24 },
};

/* ---- shared by pieces, floor and sky ---- */
const COMMON = HEAD + /* glsl */`
  uniform vec3 uHz[2], uTop[2], uBot[2], uSunC[2], uSunD[2], uEat[2]; uniform vec2 uFog[2]; uniform int uTh[2]; uniform float uGate, uRound; uniform vec3 uGrade; uniform sampler2D tCaus;
  /* does the line from the eye to p go through the doorway? */
  bool through(vec3 p){ float t = (uGate - uCam.z) / (p.z - uCam.z); if (p.z > uGate) return false; vec2 h = abs(uCam.xy + (p.xy - uCam.xy) * t) / vec2(${DOOR.w.toFixed(3)}, ${(DOOR.w * 0.62).toFixed(3)}); h.y -= ${(DOOR.h / DOOR.w / 0.62 - 1).toFixed(4)}; return h.x < 1. && h.y < 1. && (uRound < .5 || h.y < 0. || dot(h, h) < 1.); }
  float caustic(vec2 p){ return min(texture2D(tCaus, p * .11 + vec2(uTime * .021, uTime * .013)).r, texture2D(tCaus, p * .13 - vec2(uTime * .017, -uTime * .019) + .37).r); }
  vec3 fogged(vec3 c, vec3 w, int z){ float d = distance(w, uCam); if (uEat[z].x > 0.) c *= exp(-uEat[z] * d); return mix(c, uHz[z], smoothstep(uFog[z].x, uFog[z].y, d)); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
`;
/* derivatives: fragment shaders only */
const GRID = `float grid(vec2 p, float w){ vec2 f = abs(fract(p - .5) - .5), a = fwidth(p) + 1e-4; vec2 g = 1. - smoothstep(vec2(w), w + a * 1.3, f); g *= clamp(1.4 - a * 3., 0., 1.); return max(g.x, g.y); }
`;
const PV = COMMON + /* glsl */`
  attribute vec4 aC, iP, iQ; uniform float uMir; varying vec3 vN, vW, vC; varying vec2 vU; varying float vS, vH; flat varying int vZ;
  void main(){
    vec3 p = position, n = normal; float st = aC.a;
    if (st > 11.5 && st < 12.5) { float a = uTime * (.7 + iQ.y * .5) + iQ.y * 6., s = sin(a), c = cos(a); p.xy = mat2(c, s, -s, c) * (p.xy - uv) + uv; }
    if (st > 8.5 && st < 9.5) { float k = TH == 0 ? 1. : .35, h = max(0., p.y - .4); p.x += sin(uTime * .9 + p.y * .8 + iQ.y * 9.) * .05 * h * k; p.z += cos(uTime * .7 + p.y * .6 + iQ.y * 7.) * .04 * h * k; }
    p *= iQ.x; p.x *= iQ.z; n.x *= iQ.z; float s = sin(iP.w), c = cos(iP.w); mat2 R = mat2(c, -s, s, c); p.xz = R * p.xz; n.xz = R * n.xz;
    p += iP.xyz; vH = p.y; p.y = mix(p.y, -p.y, uMir); n.y = mix(n.y, -n.y, uMir);
    vN = n; vW = p; vC = aC.rgb; vU = uv; vS = st; vZ = int(iQ.w); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const PF = COMMON + GRID + /* glsl */`
  uniform float uMir; uniform sampler2D tTile, tWall, tPlas, tGrass, tSign; varying vec3 vN, vW, vC; varying vec2 vU; varying float vS, vH; flat varying int vZ;
#ifdef MIR
  #define det(t, uv, k) 1.
#else
  float det(sampler2D t, vec2 uv, float k){ return 1. + (texture2D(t, uv).r - .5) * 2. * k; }
#endif
  float bayHash(){ return h21(vec2(floor(vW.z / 8.) * 3.1, sign(vW.x) * 7.7 + step(4.6, vH) * 13.)); }
#ifdef S8
  /* a room behind the shop window: five walls hit by the view ray, shelves on the back one */
  vec3 shop(vec3 v){
    float hs = bayHash();
#ifdef MIR
    { vec3 g = mix(vec3(1., .74, .42), vec3(.75, 1., .92), step(.75, fract(hs * 13.))); return mix(vec3(.55, .42, .3), vec3(.3, .5, .5), fract(hs * 7.3)) * (step(.3, hs) * g * .75 + .06); }
#endif
    vec3 rd = -v; float side = sign(vW.x); float base = vH > 4.6 ? 4.9 : .4; float z0 = floor(vW.z / 8.) * 8. + 4.; vec3 lo = vec3(0., base, z0 - 3.7), sz = vec3(3.6, 2.75, 7.4);
    vec3 q = vec3(0., vH - lo.y, vW.z - lo.z), r = vec3(abs(rd.x) + 1e-4, uMir > .5 ? -rd.y : rd.y, rd.z); float tx = sz.x / r.x, ty = r.y > 0. ? (sz.y - q.y) / r.y : -q.y / r.y, tz = r.z > 0. ? (sz.z - q.z) / r.z : -q.z / r.z, t = min(tx, min(ty, tz)); vec3 h = q + r * t;
    float lit = step(.3, hs); vec3 wall = mix(vec3(.55, .42, .3), vec3(.3, .5, .5), fract(hs * 7.3)); vec3 c = wall * .5;
    if (t == tx) { float row = floor(h.y / .68), cel = floor(h.z / .46 + row * .5); float item = step(.18, fract(h.z / .46 + row * .5)) * step(fract(h.y / .68), .35 + .5 * h21(vec2(cel, row + hs * 50.))) * step(.12, h21(vec2(cel * 1.7, row + hs * 90.))) * step(h.y, 2.1); vec3 pc = mix(rainbow(h21(vec2(cel, row * 3. + hs * 9.))), vec3(.8, .75, .65), .55); c = mix(wall * .75, pc * .8, item); c *= 1. - .55 * step(.92, fract(h.y / .68)) * step(h.y, 2.2); }
    else if (t == ty) c = r.y > 0. ? wall * 1.1 : wall * .42; c *= mix(1., .55, smoothstep(0., 3.6, h.x));
    float lamp = t == ty && r.y > 0. ? smoothstep(.3, .1, abs(h.x - 1.5)) * step(abs(fract(h.z / 2.4) - .5), .36) : 0.; vec3 glow = mix(vec3(1., .74, .42), vec3(.75, 1., .92), step(.75, fract(hs * 13.)));
    float fl = 1. - .7 * step(.93, hs) * step(.5, h11(floor(uTime * 9.) + hs * 40.)); c = c * (lit * glow * 1.05 * fl + .1) + lamp * glow * lit * 1.6 * fl; return c;
  }
#endif
  void main(){
#ifdef GATE
    if (vZ == 1) { if (!through(vW)) discard; } else if (vW.z < uGate && through(vW)) discard;
#endif
    vec3 n = normalize(vN), v = normalize(uCam - vW), c = vC; if (dot(n, v) < 0. && vS < 13.5) n = -n; const int th = TH; int z = vZ; float gl = 0., glow = 0., metal = 0., ao = mix(.62, 1., smoothstep(0., 1.5, vH)); bool up = abs(n.y) > .7;
    vec2 wuv = up ? vW.xz : (abs(n.x) > abs(n.z) ? vec2(vW.z, vH) : vec2(vW.x, vH));
    int s = int(vS + .5);
#ifdef S0
    if (s == 0) c *= det(tPlas, wuv * .21, .16);
#endif
#ifdef S1
    if (s == 1) gl = .5;
#endif
#ifdef S2
    if (s == 2) { vec2 q = wuv / .3; float g = grid(q, .035); c *= mix(1., .93 + .1 * h21(floor(q)), .8); c = mix(c, c * .72, g); gl = .22 * (1. - g); c *= det(tPlas, wuv * .13, .1); }
#endif
#ifdef S3
    if (s == 3) { float st = smoothstep(.46, .5, abs(fract(wuv.x / .42) - .5)); c *= .95 + .07 * st; vec2 q = vec2(wuv.x / .42, wuv.y / .55); q.x += step(1., mod(floor(q.y), 2.)) * .5; vec2 f = fract(q) - .5; c *= 1. - .1 * smoothstep(.17, .13, abs(f.x) + abs(f.y) * .8); c *= det(tWall, wuv * .3, .13); c *= 1. - .13 * smoothstep(.5, .85, vn(wuv * vec2(.35, .2))); }
#endif
#ifdef S5
    if (s == 5) { float f = up ? 0. : sin(vU.x * 41.) * .5 + .5; c *= .5 + .62 * clamp(dot(n, normalize(vec3(uCam.xy * vec2(.0, 0.) , 1.)) ) * .5 + .5, 0., 1.) ; c *= .9 + .16 * f; float sh = pow(1. - abs(dot(n, v)), 3.); c += c * sh * 1.1; ao = mix(.45, 1., smoothstep(0., 3., vH)) * mix(1., .55, smoothstep(5.5, 9.5, vH)); }
#endif
#ifdef S6
    if (s == 6) glow = 1.;
#endif
#ifdef S7
    if (s == 7) {
      float hs = th == 0 ? bayHash() : fract(iround_(vW.z) * .37 + .21), cell = floor(hs * 15.99); if (th != 0) cell = th == 4 ? 16. : 17.; else if (abs(vW.x) < 3.2) cell = vH > 7. ? 18. : 17.;
      vec2 u = vec2(vU.x, vU.y); vec3 vr = cross(vec3(0., 1., 0.), n); if (dot(vr, vec3(1., 0., 0.)) * 0. + (vW.x < 0. && abs(n.x) > .7 ? 1. : 0.) > .5) u.x = 1. - u.x;
      vec2 uv = (vec2(mod(cell, 4.), 4. - floor(cell / 4.)) + clamp(u, .01, .99)) / vec2(4., 5.); float tx = texture2D(tSign, uv).r, on = th == 0 ? step(.36, fract(hs * 31.)) : 1.; float fl = 1. - .8 * step(.9, fract(hs * 17.)) * step(.55, h11(floor(uTime * 11.) + hs * 70.));
      vec3 k = th == 0 ? (fract(hs * 5.) < .33 ? vec3(1., .78, .45) : fract(hs * 5.) < .66 ? vec3(1., .42, .34) : vec3(.72, 1., .9)) : th == 4 ? vec3(1., .5, .68) : vec3(.62, 1., .7); if (th == 0 && cell > 16.5) { k = cell > 17.5 ? vec3(1., .9, .7) : vec3(.6, 1., .7); on = 1.; fl = 1.; }
      c = mix(th == 0 ? vec3(.055, .1, .1) : th == 4 ? vec3(.045, .035, .1) : vec3(.03, .16, .07), k * mix(.22, 1.15, on * fl), tx) + k * .05 * on * fl; glow = .92; }
#endif
#ifdef S8
    if (s == 8) { c = shop(v); vec3 r = reflect(-v, n); c += uTop[z] * .1 * pow(1. - abs(dot(n, v)), 3.) + caustic(wuv) * .06; glow = 1.; }
#endif
#ifdef S9
    if (s == 9) { c *= .62 + .55 * vU.y; ao = 1.; c *= .85 + .3 * abs(vU.x - .5); }
#endif
#ifdef S10
    if (s == 10) { metal = 1.; gl = .8; }
#endif
#ifdef S11
    if (s == 11) { float k = caustic(vW.xz * 1.6 + 3.), e = smoothstep(7.4, 0., abs(vW.x)); c = c * (.16 + .5 * e * e) + vec3(.8, 1., .93) * k * (.35 + 1.1 * e); glow = 1.; }
#endif
#ifdef S12
    if (s == 12) ao = 1.;
#endif
#ifdef S13
    if (s == 13) { c *= det(tGrass, (up ? vW.xz : wuv) * .17, .35) * (.88 + .24 * vn(vW.xz * .08)); ao = mix(.55, 1., smoothstep(-.5, .75, n.y)); }
#endif
#ifdef S14
    if (s == 14) { vec2 q = wuv / vec2(1.5, 3.1); float w = step(.12, fract(q.x)) * step(.2, fract(q.y)) * (up ? 0. : 1.); float hh = h21(floor(q) + floor(vW.x * .05)); vec3 sky = mix(uHz[z], uTop[z], clamp(n.y * .5 + vH * .012, 0., 1.)); if (th == 4) { c = mix(vec3(.29, .16, .3), vec3(.5, .24, .34), clamp(vH * .02, 0., 1.)); c = mix(c, vec3(1., .72, .42), w * step(.62, hh) * .9); glow = .8; } else { c = mix(vec3(.92, .97, 1.), mix(vec3(.2, .5, .72), sky, .45 + .3 * hh), w); gl = .3 * w; } ao = 1.; }
#endif
#ifdef S15
    if (s == 15) { float k = floor(h21(vec2(floor(vW.x * .02), 3.) + float(z)) * 0. + fract(vHue_) * 5.); vec3 pal = k < 1. ? vec3(.98, .55, .68) : k < 2. ? vec3(.55, .72, .98) : k < 3. ? vec3(.99, .84, .45) : k < 4. ? vec3(.56, .87, .74) : vec3(.78, .66, .95); c = pow(pal, vec3(2.2)); gl = th == 4 ? .55 : .15; }
#endif
#ifdef S16
    if (s == 16) { vec2 q = vU / 1.2; float g = grid(q, .012); vec2 id = floor(q), f = fract(q); float on = step(.5, fract(id.x * .5)) * step(.6, fract(id.y / 3. + .1)), h = h21(id + 3.); float dead = step(.86, h), fl = 1. - .6 * step(.95, h) * step(.6, h11(floor(uTime * 14.) + h * 60.)); float lamp = on * step(.07, f.x) * step(f.x, .93) * step(.07, f.y) * step(f.y, .93); c *= det(tPlas, vW.xz * .35, .22); c = mix(c * (.9 - .25 * g), vec3(1.15, 1.13, .98) * mix(fl, .28, dead), lamp); c = mix(c * (.72), c, max(lamp, .0) ) ; glow = lamp; }
#endif
    if (glow < .99) {
      vec3 lit = c * (mix(uBot[z], uTop[z], n.y * .5 + .5) * ao * .74 + uSunC[z] * max(0., dot(n, uSunD[z])) * .5);
#if (TH == 0 || TH == 2) && !defined(MIR)
      lit += c * caustic(up ? vW.xz : wuv + vW.x) * (up ? (n.y > 0. ? .9 : .4) : .26) * uTop[z];
#endif
#if TH == 6
      float foot = exp(-vH * .75) * smoothstep(8., 5., abs(vW.x)); lit += c * vec3(1., .66, .34) * (foot * .75 + .12);
#endif
      if (gl > .01) {
        vec3 r = reflect(-v, n), env = mix(uBot[z] * .7, mix(uHz[z], uTop[z], smoothstep(0., .7, r.y)), smoothstep(-.15, .15, r.y)); float fr = pow(1. - max(0., dot(n, v)), 4.);
#ifdef S10
        if (metal > .5) lit = c * ((mix(uBot[z], uTop[z], n.y * .5 + .5) * ao) * .4 + env * .9) + pow(max(0., dot(r, normalize(vec3(-.3, .8, .5)))), 30.) * uSunC[z]; else
#endif
        lit += env * gl * (.06 + .8 * fr) + gl * uSunC[z] * pow(max(0., dot(r, normalize(vec3(uSunD[z].x, abs(uSunD[z].y), .6)))), 48.) * .9;
      }
      c = mix(lit, c * mix(1., 1.12, 1. - uBright), glow);
    } else c *= mix(1., 1.12, 1. - uBright);
    vec3 o = fogged(c, vW, z) * uGrade; gl_FragColor = vec4(o, 1.); ` + TAIL + `}`;

const FV = `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FF = COMMON + GRID + /* glsl */`
  uniform sampler2D tPlas, tAsph, tGrass, tCarp; varying vec3 vW;
  float det(sampler2D t, vec2 uv, float k){ return 1. + (texture2D(t, uv).r - .5) * 2. * k; }
  float chk(vec2 p){ vec2 w = fwidth(p) + 1e-4, i = 2. * (abs(fract((p - .5 * w) * .5) - .5) - abs(fract((p + .5 * w) * .5) - .5)) / w; return .5 - .5 * i.x * i.y; }
  void main(){
#ifdef GATE
    if (through(vW) != (ZONE == 1)) discard;
#endif
    const int z = ZONE, th = TH; vec2 p = vW.xz; float ax = abs(p.x); vec3 v = normalize(uCam - vW), c; float d = distance(vW, uCam), fr = pow(1. - max(0., v.y), 5.), re = 0., lit = 1., aa = fwidth(p.x) + 1e-4, ex = 0.; vec3 add = vec3(0.);
#if TH == 0
    { // the mall: big stone tiles under water, silt along the shops
      vec2 q = p / 1.1; float g = grid(q, .012); c = mix(vec3(.62, .59, .47), vec3(.55, .54, .45), h21(floor(q))) ; vec2 f = abs(fract(q - .5) - .5); float dia = smoothstep(.2, .19, f.x + f.y) * step(.5, fract((floor(q.x - .5) + floor(q.y - .5)) * .5 + .25)); float w = fwidth(q.x) * 3.; c = mix(c, vec3(.12, .2, .2), dia * clamp(1.5 - w, 0., 1.)); c *= 1. - .35 * g; c *= det(tPlas, p * .12, .3); float silt = smoothstep(4.2, 6.2, ax + vn(p * .7) * 1.2); c = mix(c, vec3(.36, .33, .22) * det(tPlas, p * .3, .3), silt * .85); add = caustic(p) * vec3(.75, 1., .9) * .85; re = .2 + .5 * fr; re *= 1. - silt * .8; }
#endif
#if TH == 1
    { // daydream: a soft checkerboard as far as it goes
      float k = chk(p / 2.2); c = mix(vec3(.985, .955, .95), vec3(.93, .62, .74), k); c *= det(tPlas, p * .09, .07); re = .1 + .4 * fr; }
#endif
#if TH == 2
    { // poolrooms: tile under a hand of warm water
      vec2 b = vec2(caustic(p * .7), caustic(p * .7 + 5.)) * .16; vec2 q = (p + b) / .42; float g = grid(q, .03); c = mix(vec3(.78, .93, .92), vec3(.72, .9, .9), h21(floor(q))); c = mix(c, c * vec3(.55, .75, .78), g); c *= mix(vec3(1.), vec3(.45, .8, .84), .55); add = caustic(p * 1.15) * vec3(.9, 1., .95) * .6; re = .24 + .62 * fr; }
#endif
#if TH == 3
    { // aero: mown grass, a path of pale glossy slabs
      float e = smoothstep(3.95 + aa, 3.95 - aa, ax), cu = smoothstep(4.25 + aa, 4.25 - aa, ax); vec3 gr = mix(vec3(.13, .36, .06), vec3(.26, .52, .1), .5 * step(.5, fract(p.x / 5.)) + .5 * vn(p * .25)) * det(tGrass, p * .33, .5); vec2 q = vec2(p.x / 1.975, p.y / 1.975); float g = grid(q + vec2(0., .5 * step(.5, fract(floor(q.x) * .5))), .012); vec3 sl = mix(vec3(.8, .89, .94), vec3(.86, .93, .96), h21(floor(q))) * (1. - .3 * g) * det(tPlas, p * .15, .06); c = mix(gr, vec3(.93, .97, 1.), cu); c = mix(c, sl, e); re = e * (.14 + .5 * fr) * (1. - g * .6); }
#endif
#if TH == 4
    { // sunset drive: the coast road; past the rail there is only sea
      float sea = smoothstep(11.5, 12.6, ax + vn(p * .35) * .7); vec3 rd = vec3(.33, .27, .33) * det(tAsph, p * .22, .5) * (1. - .12 * smoothstep(1.4, .2, abs(ax - 2.6))); float ln = smoothstep(.09 + aa, .09, abs(ax - 5.35)) + smoothstep(.07 + aa, .07, ax) * step(.5, fract(p.y / 6.)); rd = mix(rd, vec3(.95, .9, .86) * det(tAsph, p * .22, .3), clamp(ln, 0., 1.) * .9); vec3 wk = vec3(.82, .66, .66) * (1. - .22 * grid(p / vec2(1.4, 1.4), .02)) * det(tPlas, p * .2, .2); c = mix(rd, wk, smoothstep(5.75, 5.75 + aa, ax)); vec3 sand = vec3(.86, .62, .52) * det(tPlas, p * .3, .2); c = mix(c, sand, smoothstep(7.7, 7.8, ax));
      vec2 wv = vec2(vn(p * vec2(.5, 1.6) + uTime * vec2(.2, .9)), vn(p * vec2(1.1, 3.1) - uTime * vec2(.3, .6))) - .5; float gli = pow(max(0., 1. - abs(p.x * .012 / max(1., -(p.y - uCam.z) * .02)) ), 3.); c = mix(c, vec3(.2, .16, .34) + (wv.x + wv.y) * .16, sea); re = mix(.13 + .42 * fr, clamp(.5 + .4 * fr + wv.x * .5, 0., .92), sea); re *= 1. - .85 * smoothstep(7.7, 7.8, ax) * (1. - sea); add = sea * vec3(1., .62, .36) * smoothstep(.3, .62, wv.x + wv.y * .6 + .12) * .35; }
#endif
#if TH == 5
    { // level 0: damp carpet
      float s = smoothstep(.56, .78, vn(p * .22)); c = vec3(.6, .53, .27) * det(tCarp, p * .55, .5) * (1. - .3 * s); c *= .9 + .1 * smoothstep(.0, 1., vn(p * 1.3)); }
#endif
#if TH == 6
    { // curtain call: zigzag boards, polished
      float zz = p.x / 1.5; float t = fract(p.y / 1.5 + abs(fract(zz) - .5) * 1.1); float w = fwidth(p.y / 1.5) + fwidth(zz) * 1.1 + 1e-4; float k = smoothstep(0., w, t) * smoothstep(.5 + w, .5, t); k = mix(k, .5, clamp(w * 1.3 - .3, 0., 1.)); c = mix(vec3(.045, .025, .025), vec3(.88, .78, .62), k) * det(tPlas, p * .16, .12); re = .16 + .5 * fr; float f = exp(-abs(ax - 5.9) * 1.1); add = c * vec3(1., .62, .3) * f * .9; }
#endif
    float wall = th == 0 ? 6.5 : th == 2 ? 6.2 : th == 5 ? 6.2 : th == 6 ? 6.5 : 1e3; float ao = mix(.55, 1., smoothstep(-.1, 1.5, abs(wall - ax))); vec3 up = (uTop[z] * .74 + uSunC[z] * max(0., uSunD[z].y) * .5) * ao; if (th == 6) up *= .5; vec3 o = c * up + c * add * uTop[z] * (th == 6 ? 0. : 1.) + (th == 6 || th == 4 ? add : vec3(0.));
    float dd = d; o *= exp(-uEat[z] * dd); float fg = smoothstep(uFog[z].x, uFog[z].y, dd); o = mix(o, uHz[z], fg); gl_FragColor = vec4(o * uGrade, 1. - re * (1. - fg)); ` + TAIL + `}`;

const SF = COMMON + /* glsl */`
  uniform sampler2D tSky0, tSky1; uniform vec2 uHas; varying vec3 vW;
  void main(){ vec3 d = normalize(vW - uCam); 
#ifdef GATE
    bool in1 = d.z < -.001 && through(uCam + d * 400.);
#else
    const bool in1 = false;
#endif
    int z = in1 ? 1 : 0; float h = abs(d.y); vec3 c = uHz[z]; float has = in1 ? uHas.y : uHas.x;
    if (has > .5) { vec2 uv = vec2(.5 + atan(d.x, -d.z) / 2.3038, asin(clamp(h, 0., 1.)) / .8029); uv = clamp(uv, .002, .998); vec3 t = in1 ? texture2D(tSky1, uv).rgb : texture2D(tSky0, uv).rgb; c = mix(c, t, smoothstep(.0, .1, h)); }
    else c = mix(c, uTop[z] * .5, smoothstep(.1, .9, h) * .5);
    gl_FragColor = vec4(c * uGrade, 1.); ` + TAIL + `}`;

/** tileable web of light: distance to the second-nearest point minus the nearest */
function causticTex() {
  const N = 128, P = []; for (let k = 0; k < 26; k++) P.push([hsh(k * 1.7) * N, hsh(k * 2.9 + 4) * N]); const d = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 1e9, b = 1e9; for (const q of P) { let dx = Math.abs(x - q[0]), dy = Math.abs(y - q[1]); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const e = dx * dx + dy * dy; if (e < a) { b = a; a = e; } else if (e < b) b = e; } const w = Math.sqrt(b) - Math.sqrt(a); d[y * N + x] = 255 * Math.pow(Math.max(0, 1 - w / 11), 2.2); }
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** the lettering of the shops: white on black, coloured in the shader */
export const SHOPS = ["ARCADE", "RECORDS", "CINEMA", "SHOES", "COFFEE", "PHOTO", "TOYS", "BOOKS", "BAKERY", "TRAVEL", "PETS", "FLOWERS", "HATS", "FOOD COURT", "WATCHES", "KARAOKE", "MOTEL", "EXIT", "CLEARANCE"];
const FACE = ["900 58px 'Arial Black', Impact, sans-serif", "italic 700 56px Georgia, 'Times New Roman', serif", "700 54px 'Courier New', monospace", "900 60px Impact, 'Arial Narrow', sans-serif", "700 52px 'Trebuchet MS', Verdana, sans-serif"];
function signTex() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 400; const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, 1024, 400); x.fillStyle = "#fff"; x.strokeStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
  SHOPS.forEach((s, k) => { const X = (k % 4) * 256 + 128, Y = Math.floor(k / 4) * 80 + 41; x.save(); x.beginPath(); x.rect(X - 126, Y - 39, 252, 78); x.clip(); x.font = s === "EXIT" || s === "CLEARANCE" ? FACE[0] : FACE[(k * 7 + 1) % 5]; x.translate(X, Y); const w = x.measureText(s).width; x.scale(Math.min(1, 226 / w), 1); x.fillText(s, 0, 2); x.restore(); });
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.colorSpace = THREE.NoColorSpace; return t;
}

export class World {
  constructor(scene, R) {
    this.scene = scene; this.t = 0; this.wi = 0; this.ni = -1; this.gate = -1e9; this.dirty = true; this.sets = {}; this.sky = {}; this.R = R; this.lite = false; this.kz = null;
    const v2 = (f) => ({ value: [f(), f()] }), C3 = () => new THREE.Color(), V3 = () => new THREE.Vector3();
    this.u = Object.assign({}, U, { uHz: v2(C3), uTop: v2(C3), uBot: v2(C3), uSunC: v2(C3), uSunD: v2(V3), uEat: v2(V3), uFog: { value: [new THREE.Vector2(), new THREE.Vector2()] }, uTh: { value: [0, 0] }, uGate: { value: -1e9 }, uRound: { value: 0 }, uGrade: GRADE, tCaus: { value: causticTex() }, tSign: { value: signTex() }, tSky0: { value: null }, tSky1: { value: null }, uHas: { value: new THREE.Vector2() } });
    const grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); grey.needsUpdate = true; this.grey = grey; const an = Math.min(8, R.capabilities.getMaxAnisotropy()), L = this.loader = new THREE.TextureLoader();
    for (const [n, f] of [["tGrass", "grass"], ["tCarp", "carpet"], ["tTile", "tile"], ["tWall", "wallpaper"], ["tPlas", "plaster"], ["tAsph", "asphalt"]]) { this.u[n] = { value: grey }; L.load(this.url(f), (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; t.colorSpace = THREE.NoColorSpace; this.u[n].value = t; }); }
    /* Order: things near to far, their reflections, the sky where nothing else is, then the floor over the reflections */
    const mesh = this.mesh = (g, a, o) => { const q = new THREE.Mesh(g, a); q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; };
    this.skyM = [0, 1].map(gate => new THREE.ShaderMaterial({ uniforms: this.u, defines: gate ? { GATE: 1 } : {}, vertexShader: FV, fragmentShader: SF, side: THREE.BackSide, depthWrite: false })); this.dome = mesh(new THREE.SphereGeometry(380, 32, 20), this.skyM[1], 8);
    const fg = new THREE.PlaneGeometry(520, 1).translate(0, 0.5, 0).rotateX(-Math.PI / 2); this.floors = [0, 1, 2].map(() => mesh(fg, this.skyM[0], 2)); this.mats = {}; this.made = {};
    this.gates = {}; this.life(scene);
    this.env = { hor: C3(), zen: C3(), gnd: C3(), key: C3(), bright: 0.5, wet: 0, tape: 0, sat: 1, bloom: 0.15 }; this.envT = null; this.setStage(0); this.snap();
  }
  /** the shaders of a world: only the surfaces it has. Plain, and with "is this seen through the doorway?" for whatever lies beyond it */
  mat(th, styles) {
    if (this.mats[th]) return this.mats[th]; const D = Object.assign({ TH: themeIndex(th) }, ...styles.map(k => ({ ["S" + k]: 1 }))), pv = PV.replace("varying float vS, vH;", "varying float vS, vH, vHue;").replace("vS = st;", "vS = st; vHue = iQ.y;"), pf = PF.replace("iround_(vW.z)", "floor(vW.z / 20.)").replace("fract(vHue_)", "fract(vHue)").replace("varying float vS, vH;", "varying float vS, vH, vHue;");
    const g = (gate) => (gate ? { GATE: 1 } : {}), piece = [0, 1].map(gate => [0, 1].map(mir => new THREE.ShaderMaterial({ uniforms: Object.assign({}, this.u, { uMir: { value: mir } }), defines: Object.assign({}, D, g(gate), mir ? { MIR: 1 } : {}), vertexShader: pv, fragmentShader: pf, side: THREE.DoubleSide })));
    const floor = [[0, 0], [1, 0], [1, 1]].map(([gate, zone]) => new THREE.ShaderMaterial({ uniforms: this.u, defines: Object.assign({ TH: themeIndex(th), ZONE: zone }, g(gate)), vertexShader: FV, fragmentShader: FF, transparent: true, depthWrite: false })); return (this.mats[th] = { piece, floor });
  }
  /** have the next world's shapes and shaders ready long before anybody sees them */
  prep(i, rt) { const th = this.theme(i); if (this.made[th]) return; this.made[th] = 1; const S = this.set(th), G = new THREE.Group(); this.gateOf(th); for (const f of this.mats[th].floor) G.add(new THREE.Mesh(this.floors[0].geometry, f)); const R = this.R, old = R.getRenderTarget(); for (const p of S.list) for (const M of p.M) for (const m of M) G.add(new THREE.Mesh(m.geometry, m.material)); R.setRenderTarget(rt || null); try { R.compileAsync(G, this.cam || new THREE.PerspectiveCamera(), this.scene).catch(() => {}); } catch (e) {} R.setRenderTarget(old); }
  gateOf(th) { let G = this.gates[th]; if (!G) { const M = this.mats[th].piece[1], g = GATES[th]().build(), I = new Inst(g, 1, { iP: 4, iQ: 4 }), a = I.mesh(M[0], 0), b = I.mesh(M[1], 4); a.visible = b.visible = false; this.scene.add(a); this.scene.add(b); G = this.gates[th] = { I, a, b }; } return G; }
  url(f) { return new URL(`../../assets/game/${f}.jpg`, import.meta.url).href; }
  get pal() { return this._pal; }
  get hz() { return this.env.hor; }
  get light() { return this.env.bright; }
  get wet() { return this.env.wet; }
  get tape() { return this.env.tape; }
  theme(i) { return STAGES[i % 7].theme; }
  /** meshes of a theme, made the first time it is needed */
  set(th) {
    if (this.sets[th]) return this.sets[th]; const P = PIECES[th](), S = this.sets[th] = { floor: P.floor, list: [] }, built = P.list.map(q => q.geo.build()), st = new Set(), see = (g) => { const c = g.attributes.aC; for (let i = 3; i < c.array.length; i += 4) st.add(Math.round(c.array[i])); }; built.forEach(see); see(GATES[th]().build()); const mats = this.mat(th, [...st]).piece;
    P.list.forEach((q, qi) => {
      const far = q.far || 130, n = Math.max(4, (Math.ceil((far + BEHIND + 20) / q.L) + 2) * (q.both || q.side ? 2 : 1)), g = built[qi]; g.computeBoundingBox(); const B = g.boundingBox, o = { q, far, zmin: B.min.z, rad: Math.hypot(Math.max(-B.min.x, B.max.x), Math.max(-B.min.z, B.max.z)), I: [], M: [] };
      for (const w of [0, 1]) { const I = new Inst(g, n, { iP: 4, iQ: 4 }), M = [I.mesh(mats[w][0], w)]; if (P.floor > 0.05 && q.mir !== 0) M.push(I.mesh(mats[w][1], 4 + w)); for (const x of M) { x.visible = false; this.scene.add(x); } o.I.push(I); o.M.push(M); }
      S.list.push(o);
    });
    return S;
  }
  /** the sky photo of a world, fetched when it is next */
  photo(th, slot) { const n = LIGHT[th].sky; if (!n) return null; if (!this.sky[n]) { this.sky[n] = this.grey; this.loader.load(this.url("sky_" + n), (t) => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.sky[n] = t; this.lights(); }); } return this.sky[n]; }
  lights() {
    const u = this.u; [this.wi, this.ni].forEach((i, k) => { if (i < 0) return; const th = this.theme(i), L = LIGHT[th]; u.uHz.value[k].set(L.hz); u.uTop.value[k].set(L.top); u.uBot.value[k].set(L.bot); u.uSunC.value[k].set(L.sun); u.uSunD.value[k].set(...L.dir).normalize(); u.uEat.value[k].set(...L.eat); u.uFog.value[k].set(...L.fog); u.uTh.value[k] = themeIndex(th); const s = this.photo(th, k); (k ? u.tSky1 : u.tSky0).value = s || this.grey; u.uHas.value.setComponent(k, s && s !== this.grey ? 1 : 0); });
  }
  aim(i) { const S = STAGES[i % 7], L = LIGHT[S.theme]; this._pal = { sky1: col(S.sky1), tileB: col(S.tileB), primary: col(S.primary), secondary: col(S.secondary), sunCol: col(S.sunCol) }; this.envT = { hor: col(L.hz), zen: col(L.top).lerp(col(L.hz), 0.25).multiplyScalar(L.bright > 0.5 ? 0.95 : 0.6), gnd: col(L.bot).multiplyScalar(0.5), key: col(L.sun), bright: L.bright, wet: L.wet, tape: L.tape, sat: L.sat, bloom: L.bloom }; }
  /** you are in world i now */
  setStage(i) { this.wi = i % 7; if (this.ni === this.wi) { this.ni = -1; this.gate = -1e9; } this.aim(i); this.lights(); this.dirty = true; }
  snap() { const E = this.env, T = this.envT; for (const k of ["hor", "zen", "gnd", "key"]) E[k].copy(T[k]); for (const k of ["bright", "wet", "tape", "sat", "bloom"]) E[k] = T[k]; }
  /** the doorway at z, and what is on the other side */
  placeGate(z, next) { this.want = { z, next: next % 7 }; }
  gatePulse() {}
  reset(z) { this.gate = -1e9; this.ni = -1; this.want = null; this.dirty = true; this.u.uGate.value = -1e9; for (const f of this.fish || []) f.z = 1e9; for (const b of this.bub || []) b.z = 1e9; }
  update(dt, camZ, _i, cam) {
    this.t += dt; const E = this.env, T = this.envT, k = Math.min(1, dt * 3.2); for (const c of ["hor", "zen", "gnd", "key"]) E[c].lerp(T[c], k); for (const c of ["bright", "wet", "tape", "sat", "bloom"]) E[c] += (T[c] - E[c]) * k;
    if (this.want && camZ - this.want.z < Math.min(230, LIGHT[this.theme(this.wi)].fog[1] + 10)) { this.gate = this.want.z; this.ni = this.want.next; this.want = null; this.lights(); this.dirty = true; }
    this.u.uGate.value = this.ni >= 0 ? this.gate : -1e9; this.u.uRound.value = ROUND.includes(this.theme(this.wi)) ? 1 : 0; this.set(this.theme(this.wi)); if (this.ni >= 0) this.set(this.theme(this.ni)); const on = this.ni >= 0, z0 = camZ + 12, zg = on ? Math.min(z0, this.gate) : camZ - 600, F = this.floors, A = this.mats[this.theme(this.wi)].floor; F[0].material = A[0]; F[0].position.z = z0; F[0].scale.z = Math.max(0.01, z0 - zg); F[1].visible = F[2].visible = on; if (on) { F[1].material = A[1]; F[2].material = this.mats[this.theme(this.ni)].floor[2]; for (const f of [F[1], F[2]]) { f.position.z = zg; f.scale.z = 600; } } this.mirror = this.set(this.theme(this.wi)).floor > 0.05 || (on && this.set(this.theme(this.ni)).floor > 0.05); this.dome.material = this.skyM[on ? 1 : 0]; this.dome.position.copy(cam);
    const kz = Math.floor(camZ / 3); if (this.dirty || kz !== this.kz) { this.kz = kz; this.dirty = false; this.fill(camZ); } this.alive(dt, camZ, cam);
  }
  /** write the visible pieces of both worlds into their buffers */
  fill(camZ) {
    const all = (f) => { for (const n in this.sets) for (const p of this.sets[n].list) for (const w of [0, 1]) f(p, w); }; all((p, w) => { p.I[w].begin(); for (const m of p.M[w]) m.visible = false; });
    const zones = [[this.wi, 1e9, 0]]; if (this.ni >= 0) zones.push([this.ni, this.gate, 1]);
    for (const [w, from, zone] of zones) {
      const th = this.theme(w), S = this.set(th);
      for (const p of S.list) {
        const q = p.q, off = q.off || 0, L = q.L, k0 = Math.floor((-(camZ + BEHIND) - off) / L), k1 = Math.floor((-(camZ - p.far) - off) / L) + 1, two = q.both || q.side;
        for (let k = k0; k <= k1; k++) for (let s = 1; s >= (two ? -1 : 1); s -= 2) {
          const r = hsh(k * 1.37 + s * 5.3 + w * 3.1), o = q.at(k, s, r); if (!o) continue; const z = -(k * L + off) + (o.z || 0); if (zone && z > from) continue;
          const sc = o.s || 1, I = p.I[zone || (this.ni >= 0 && z + (o.yaw ? -p.rad : p.zmin) * sc < this.gate) ? 1 : 0]; if (I.n >= I.max) continue; const n = I.n++ * 4, P = I.a.iP, Z = I.a.iQ;
          P[n] = o.x; P[n + 1] = o.y; P[n + 2] = z; P[n + 3] = o.yaw || 0; Z[n] = sc; Z[n + 1] = r; Z[n + 2] = q.both && !o.x ? s : 1; Z[n + 3] = zone;
        }
      }
    }
    all((p, w) => { p.I[w].end(); if (p.I[w].n) for (const m of p.M[w]) m.visible = true; });
    for (const n in this.gates) { const G = this.gates[n]; G.a.visible = G.b.visible = false; }
    if (this.ni >= 0 && camZ > this.gate - 6) { const th = this.theme(this.wi); const G = this.gateOf(th); G.I.begin(); G.I.n = 1; G.I.a.iP.set([0, 0, this.gate + 0.01, 0]); G.I.a.iQ.set([1, 0.5, 1, 0]); G.I.end(); G.a.visible = true; G.b.visible = this.sets[th].floor > 0.05; }
  }
  /* ---- fish, bubbles, drifting specks ---- */
  life(scene) {
    const g = new THREE.BufferGeometry(), v = [], nn = [], P = [[0.5, 0, 0], [0.1, 0.17, 0], [-0.3, 0.02, 0], [0.1, -0.15, 0], [-0.6, 0.18, 0], [-0.6, -0.18, 0], [0.08, 0, 0.07], [0.08, 0, -0.07]], tri = [[0, 1, 6], [1, 2, 6], [2, 3, 6], [3, 0, 6], [1, 0, 7], [2, 1, 7], [3, 2, 7], [0, 3, 7], [2, 4, 5]]; for (const t of tri) { const a = P[t[0]], b = P[t[1]], c = P[t[2]], n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize(); for (const q of [a, b, c]) { v.push(...q); nn.push(n.x, n.y, n.z); } } g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3));
    this.fi = new Inst(g, 60, { iP: 4, iQ: 4 }); this.fish = Array.from({ length: 48 }, (_, k) => ({ s: k >> 3, x: 0, y: 0, z: 1e9, o: [hsh(k) * 2.2 - 1.1, hsh(k + 50) * 1.1 - 0.5, hsh(k + 90) * 2.4 - 1.2], h: hsh(k * 3) })); this.sch = Array.from({ length: 6 }, () => ({ z: 1e9 }));
    const fm = this.fi.mesh(new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: COMMON + `attribute vec4 iP, iQ; varying vec3 vN, vW, vC; void main(){ vec3 p = position; p.z += sin(uTime * 9. + iQ.y * 20. - p.x * 5.) * .09 * (.5 - p.x); p *= iQ.x; float s = sin(iP.w), c = cos(iP.w); mat2 R = mat2(c, -s, s, c); p.xz = R * p.xz; vN = normal; vN.xz = R * vN.xz; vW = p + iP.xyz; vC = iQ.z > .5 ? vec3(1., .5, .16) : mix(vec3(.75, .9, .92), vec3(.98, .85, .4), step(.8, iQ.y)); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, fragmentShader: COMMON + `varying vec3 vN, vW, vC; void main(){ if (vW.z < uGate && through(vW)) discard; vec3 n = normalize(vN); float l = .45 + .45 * n.y + .35 * pow(max(0., n.y), 3.); gl_FragColor = vec4(fogged(vC * l * uTop[0], vW, 0) * uGrade, 1.); ` + TAIL + `}` }), 0); scene.add(fm); this.fm = fm;
    this.bi = new Inst(new THREE.PlaneGeometry(2, 2), 90, { iP: 4, iQ: 4 }); this.bub = Array.from({ length: 26 }, (_, k) => ({ z: 1e9, x: 0, y: 0, r: 0.2, v: 0.5, p: hsh(k) * 6 }));
    const bm = this.bi.mesh(new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: COMMON + `attribute vec4 iP, iQ; varying vec2 vU; varying vec3 vW; varying float vA, vK; void main(){ vU = position.xy; vW = iP.xyz; vA = iQ.x; vK = iQ.y; vec4 m = viewMatrix * vec4(iP.xyz, 1.); m.xy += position.xy * iP.w * (1. + .05 * sin(uTime * 3. + iP.x * 9.) * vec2(1., -1.)); gl_Position = projectionMatrix * m; }`, fragmentShader: COMMON + `varying vec2 vU; varying vec3 vW; varying float vA, vK; void main(){ if (vW.z < uGate && through(vW)) discard; float r = length(vU); if (r > 1.) discard; if (vK > .5) { gl_FragColor = vec4(uHz[0] * 1.3 + .1, (1. - r) * vA); } else { float rim = smoothstep(.72, .98, r) * smoothstep(1., .96, r); vec3 c = mix(vec3(1.), rainbow(r * 1.4 + vU.x * .5 + .1), .35); float hi = smoothstep(.2, .05, length(vU - vec2(-.42, .48))) + .4 * smoothstep(.14, .04, length(vU - vec2(.45, -.5))); gl_FragColor = vec4(c * uGrade, (rim * .62 + hi * .9 + .035) * vA); } ` + TAIL + `}` }), 6); scene.add(bm); this.bm = bm; this.mote = Array.from({ length: 60 }, () => ({ z: 1e9, x: 0, y: 0 }));
  }
  alive(dt, camZ, cam) {
    const th = this.theme(this.wi), mall = th === "mall", on = mall || th === "aero", F = this.fi, B = this.bi; F.begin(); B.begin(); this.fm.visible = mall; this.bm.visible = on; const rnd = (a, b) => a + Math.random() * (b - a);
    if (mall) {
      for (const s of this.sch) { if (s.z > camZ + 2 || s.z === 1e9) { s.z = camZ - rnd(18, 80); s.x = rnd(-5, 5); s.y = rnd(3.4, 8); s.a = rnd(-0.5, 0.5) + (Math.random() < 0.5 ? 0 : Math.PI); s.v = rnd(0.7, 1.6); s.k = Math.random() < 0.3 ? 1 : 0; } s.a += Math.sin(this.t * 0.4 + s.y) * dt * 0.35; s.x += Math.cos(s.a) * s.v * dt; s.z -= Math.sin(s.a) * s.v * dt * 0.7; if (Math.abs(s.x) > 5.6) { s.a = Math.PI - s.a; s.x = Math.sign(s.x) * 5.5; } }
      for (const f of this.fish) { const s = this.sch[f.s]; const n = F.n++ * 4; F.a.iP[n] = s.x + f.o[0] + Math.sin(this.t * 0.8 + f.h * 9) * 0.25; F.a.iP[n + 1] = s.y + f.o[1] + Math.sin(this.t + f.h * 20) * 0.12; F.a.iP[n + 2] = s.z + f.o[2]; F.a.iP[n + 3] = s.a; F.a.iQ[n] = 0.34 + f.h * 0.22; F.a.iQ[n + 1] = f.h; F.a.iQ[n + 2] = s.k; F.a.iQ[n + 3] = 0; }
      for (const m of this.mote) { if (m.z > camZ - 0.6) { m.x = rnd(-5, 5); m.y = rnd(0.2, 7); m.z = camZ - rnd(3, 34); } m.y -= dt * 0.07; if (m.y < 0) m.y = 7; const n = B.n++ * 4; B.a.iP[n] = m.x; B.a.iP[n + 1] = m.y; B.a.iP[n + 2] = m.z; B.a.iP[n + 3] = 0.022; B.a.iQ[n] = 0.55; B.a.iQ[n + 1] = 1; }
    }
    if (on) for (const b of this.bub) { if (b.z > camZ - 1 || b.y > (mall ? 8.4 : 9)) { const far = mall ? 45 : 70; b.x = (Math.random() < 0.5 ? -1 : 1) * rnd(mall ? 1 : 3, mall ? 5.5 : 14); b.y = mall ? 0.1 : rnd(0, 3); b.z = camZ - rnd(8, far); b.r = mall ? rnd(0.04, 0.13) : rnd(0.16, 0.5); b.v = mall ? rnd(0.8, 1.6) : rnd(0.25, 0.7); } b.y += b.v * dt; b.x += Math.sin(this.t * 1.6 + b.p) * dt * 0.25; const n = B.n++ * 4; B.a.iP[n] = b.x; B.a.iP[n + 1] = b.y; B.a.iP[n + 2] = b.z; B.a.iP[n + 3] = b.r; B.a.iQ[n] = Math.min(1, (camZ - b.z) * 0.25); B.a.iQ[n + 1] = 0; }
    F.end(); B.end();
  }
}
