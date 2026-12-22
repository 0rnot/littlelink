/* SHATTER RUN // world.js — where you are. Two worlds can exist at once: the one you are in, and the one you can already see through
   the doorway ahead. Everything (pieces, floor, sky) asks "is this seen through the doorway?" per pixel, so walking from one
   world into the next is one continuous step: nothing fades, nothing cuts. (rewritten 2026-12-22) */
import * as THREE from "three";
import { STAGES, themeIndex } from "./palette.js?v=57";
import { M, DOOR, hsh, crushing } from "./kit.js?v=57";
import { PIECES, GATES, GATE, RIM, ROUND, STAY, FALL, DROP, CLOTH, POP, DRIFT } from "./props.js?v=57";
import { Inst, U, HEAD, TAIL } from "./gpu.js?v=57";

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
  attribute vec4 aC, iP, iQ; uniform float uMir; varying vec3 vN, vW, vC; varying vec2 vU; varying float vS, vH, vHue; flat varying int vZ; flat varying float vK;
#ifdef RUIN
  /* coming apart. aG the middle of this lump and a number of its own; iB where it was hit, seconds since; iV how, heading, force, life; iF its foot, seconds until it is down */
  attribute vec4 aG, iB, iV, iF; varying vec3 vR, vM;
  vec3 spun(vec3 v, vec3 k, float a){ float s = sin(a), c = cos(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }
#endif
  void main(){
    vec3 p = position, n = normal; float st = aC.a, sz = iQ.x;
#ifdef RUIN
    vec3 g = aG.xyz;
#endif
    if (st > 11.5 && st < 12.5) { float a = uTime * (.7 + iQ.y * .5) + iQ.y * 6., s = sin(a), c = cos(a); mat2 W = mat2(c, s, -s, c); p.xy = W * (p.xy - uv) + uv; n.xy = W * n.xy;
#ifdef RUIN
      g.xy = W * (g.xy - uv) + uv;
#endif
    }
    if (st > 8.5 && st < 9.5) { float k = TH == 0 ? 1. : .35, h = max(0., p.y - .4); p.x += sin(uTime * .9 + p.y * .8 + iQ.y * 9.) * .05 * h * k; p.z += cos(uTime * .7 + p.y * .6 + iQ.y * 7.) * .04 * h * k; }
    p *= sz; p.x *= iQ.z; n.x *= iQ.z; float s = sin(iP.w), c = cos(iP.w); mat2 R = mat2(c, -s, s, c); p.xz = R * p.xz; n.xz = R * n.xz; p += iP.xyz; vH = p.y;
#ifdef RUIN
    g *= sz; g.x *= iQ.z; g.xz = R * g.xz; g += iP.xyz; vR = p; vM = n;
    float t = iB.w, h = aG.w, h2 = fract(h * 17.31), h3 = fract(h * 43.73), how = iV.x, tb = 0., lo = iF.y; const float G = 13.; vec3 q = p - g, away = g - iB.xyz, v0 = vec3(0.); float far = length(away); away /= max(far, .05); vec3 rn = vec3(h - .5, h2 - .5, h3 - .5);
    if (how > 2.5 && how < 3.5) {          // cloth: the rail lets go, it folds up on the floor
      float top = iF.w - .5 * 9. * t * t, y = min(p.y, max(.05 + (.32 + .2 * sin(p.z * 3.1 + p.y * 2.)) * (p.y / iF.w), top + (p.y - iF.w) * .15)), k = clamp((p.y - y) / 3., 0., 1.); p.x += sign(iP.x + iQ.z * 1e-3) * -(k * (.5 + .45 * sin(p.z * 5.3 + p.y * 2.7))); p.z += k * .3 * sin(p.y * 4. + p.z * 3.); n = normalize(mix(n, vec3(n.x * .6, 1., sin(p.z * 9.) * .5), k * .7)); p.y = lo + y * (1. - smoothstep(iV.w - .5, iV.w, t));
    } else {
      if (how < .5) { tb = far * .012; v0 = (away * 1.25 + rn * 1.3 + vec3(0., .55 * h2, 0.)) * iV.z / (1. + far * .75 / max(1., sz)) + rn * 1.4; }
      else if (how < 1.5) {                // over it goes, slowly and then not
        vec3 k = vec3(cos(iV.y), 0., sin(iV.y)); float te = iF.w, u = min(t, te) / te, a = 1.53 * u * u * (.25 + .75 * u); vec3 f = g - iF.xyz; f = spun(f, k, a); q = spun(q, k, a); n = spun(n, k, a); g = iF.xyz + f; tb = te + h * .06; v0 = cross(k, f) * vec3(.9, 0., .9) / te + vec3(rn.x * 3.4, .5 + 2.6 * h2, rn.z * 3.4) * min(1.6, .5 + length(f) * .1);
      } else if (how < 2.5) {              // down it comes, and lands bit by bit
        tb = sqrt(max(0., g.y - lo) * 2. / G); float u = min(t, tb); vec3 k = vec3(cos(iV.y), 0., sin(iV.y)); float a = .16 * u * u * min(1., 2.2 / max(1., tb)); q = spun(q, k, a); n = spun(n, k, a); g.y -= .5 * G * u * u; v0 = vec3(rn.x * 2., .16 + h2 * .3, rn.z * 2.) * min(8. + sz * 2., 1.2 + G * tb * .42);
      } else if (how < 4.5) { float e = (1. - exp(-t * 5.5)) / 5.5; g += (away * 1.1 + rn) * iV.z * 1.7 * e + vec3(0., (st > 20.5 && st < 21.5 ? -6.5 : -1.2) * t * t + .3 * t, 0.); g.y = max(g.y, lo + .04); q = spun(q, normalize(rn + 1e-3), t * (5. + 9. * h2)); tb = 1e3; }
      else { float e = 1. - exp(-t * 1.6); g += (away * (.5 + h) + rn * .4) * e * .8 * sz + vec3(.5 + .5 * h2, .32 + .5 * h, -.25 + .5 * h3) * t * t * .32 + vec3(sin(t * 2. + h * 9.), cos(t * 1.7 + h2 * 9.), 0.) * .1 * e; q = spun(q, normalize(rn + 1e-3), t * (.4 + h2)); tb = 1e3; }
      float u = max(0., t - tb);
      if (u > 0.) { float H = max(0., g.y - lo - .05 * sz), w = sqrt(v0.y * v0.y + 2. * G * H), th = (v0.y + w) / G, ub = max(0., u - th), vb = .3 * w, uc = min(ub, 2. * vb / G), ua = min(u, th); g.xz += v0.xz * (ua + .5 * (1. - exp(-3.5 * ub)) / 3.5); g.y += u < th ? v0.y * u - .5 * G * u * u : -H + vb * uc - .5 * G * uc * uc;
        float a = (1.2 + 6. * h2) * (ua + .4 * uc) * min(1.3, .35 + length(v0) * .12) / max(1., sz * .3); vec3 k = normalize(rn + 1e-3); q = spun(q, k, a); n = spun(n, k, a); }
      vec3 dc = g - uCam; float ld = length(dc.xy) + 1e-3, kc = smoothstep(9., 3., abs(dc.z)) * smoothstep(4.2, 1.4, ld); g.xy += dc.xy / ld * kc * vec2(3.2, 1.6); g.y = max(g.y, lo + .02); q *= 1. - .6 * kc;   // nothing lands in your face: it goes past on either side
      p = g + q * (1. - smoothstep(iV.w - .45, iV.w, t + h * .2));
    }
#endif
    p.y = mix(p.y, -p.y, uMir); n.y = mix(n.y, -n.y, uMir); vK = floor(iQ.w * .5 + .01);
    vN = n; vW = p; vC = aC.rgb; vU = uv; vS = st; vHue = iQ.y; vZ = int(iQ.w - vK * 2. + .5); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
/* patterns stick to the thing, also while it flies: o3 is where this point was when the thing still stood */
const PF = COMMON + GRID + /* glsl */`
  uniform float uMir; uniform sampler2D tTile, tWall, tPlas, tGrass, tSign, tSky0, tSky1; uniform vec2 uHas; varying vec3 vN, vW, vC; varying vec2 vU; varying float vS, vH, vHue; flat varying int vZ; flat varying float vK;
#ifdef RUIN
  varying vec3 vR, vM;
  #define o3 vR
  #define oN vM
#else
  #define o3 vW
  #define oN vN
#endif
#ifdef MIR
  #define det(t, uv, k) 1.
#else
  float det(sampler2D t, vec2 uv, float k){ return 1. + (texture2D(t, uv).r - .5) * 2. * k; }
#endif
  /* how far the glass still reaches in from the frame at this point along it: a few long splinters, many stumps, some bare frame */
  float teeth(float x, float s){ float j = .01; for (int i = 0; i < 2; i++) { float I = float(i), u = x / (.66 - .27 * I) + I * .41 + s * 3.7, k = floor(u), f = fract(u), a = h21(vec2(k, s * 7. + I * 3.)), b = h21(vec2(k + 9., s * 5. + I)), m = .1 + .8 * fract(a * 7.7); j = max(j, step(.38, a) * (.05 + .62 * pow(b, 2.4)) * (1. - .45 * I) * min(f / m, (1. - f) / (1. - m))); } return j; }
  float bayHash(){ float k = floor(o3.z / 8.), a = step(0., o3.x), b = step(4.6, vH); return (mod(k * 7. + a * 5. + b * 10., 16.) + .02 + .95 * h21(vec2(k * 3.1, a * 15.4 + b * 13.))) / 16.; }   // sixteen kinds, in an order that never puts two alike side by side
  vec3 sky(vec3 d, int z){ vec2 uv = clamp(vec2(.5 + atan(d.x, abs(d.z)) / 2.3038, asin(clamp(abs(d.y), 0., 1.)) / .8029), .002, .998); vec3 c = uHz[z]; if ((z == 0 ? uHas.x : uHas.y) > .5) c = mix(c, z == 0 ? texture2D(tSky0, uv).rgb : texture2D(tSky1, uv).rgb, smoothstep(0., .1, abs(d.y))); return c; }
#ifdef S8
  float cap(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 q = p - a, d = b - a; float h = clamp(dot(q, d) / dot(d, d), 0., 1.); return length(q - d * h) - mix(ra, rb, h); }
  /* a room behind the shop window: five walls hit by the view ray, goods on the back one, dummies near the glass */
  vec3 shop(vec3 v, float br){
    float hs = bayHash(), id = floor(hs * 15.99); vec3 glow = mix(vec3(1., .74, .42), vec3(.75, 1., .92), step(.75, h11(hs * 517.))), wall = mix(vec3(.55, .42, .3), vec3(.3, .5, .5), h11(hs * 731.)); float lit = step(.24, h11(hs * 613.)) * step(br, 1.5); bool den = id < .5 || id == 2. || id > 14.5; if (den) { wall *= .35; glow = mix(vec3(1., .3, .5), vec3(.35, .55, 1.), fract(hs * 41.)); }
#ifdef MIR
    return wall * (lit * glow * .75 + .06);
#endif
    vec3 rd = -v; float base = vH > 4.6 ? 4.9 : .4; vec3 lo = vec3(0., base, floor(vW.z / 8.) * 8. + .3), sz = vec3(3.6, 2.75, 7.4);
    vec3 q = vec3(0., vH - lo.y, vW.z - lo.z), r = vec3(abs(rd.x) + 1e-4, uMir > .5 ? -rd.y : rd.y, rd.z); float tx = sz.x / r.x, ty = r.y > 0. ? (sz.y - q.y) / r.y : -q.y / r.y, tz = r.z > 0. ? (sz.z - q.z) / r.z : -q.z / r.z, t = min(tx, min(ty, tz)); vec3 h = q + r * t; vec3 c = wall * .5; float mess = br > .5 ? .62 : .1;
    if (t == tx) {
      if (den) { vec3 iv = 1. / (glow * lit + .12), s; float px = t * .0016, W = id < .5 ? .98 : id < 5. ? 1.24 : 2.4, k = floor(h.z / W), f = (fract(h.z / W) - .5) * W, a = abs(f), y = h.y, k1 = h11(k * 3.1 + hs * 77.), k2 = fract(k1 * 17.3), here = step(mess, fract(k1 * 7.3)); vec3 tint = rainbow(k1); c = wall * .4;
        if (id < .5) {   // a row of cabinets, all of them running
          s = mix(vec3(.05, .05, .08), tint * .3, .5) * (.45 + .55 * step(a, .33)); s = mix(s, mix(tint, vec3(1.), .5) * iv * (.35 + .55 * step(.05, abs(y - 1.76) + .1 * step(.4, h11(floor(f * 17.) + k * 5.)))), step(abs(y - 1.76), .095) * step(a, .33));
          vec2 g = floor(vec2(f + .27, y - 1.02) * 33.); float tm = floor(uTime * 2.5 + k1 * 9.), mx = mod(g.x + mod(tm, 3.), 6.), inv = step(.4, h21(vec2(abs(mx - 2.), mod(g.y, 4.)) + k * 7.)) * step(mx, 4.5) * step(6.5, g.y) * step(g.y, 14.5) * step(.5, mod(g.y, 4.)), ship = step(abs(g.x - 8. - floor(4.5 * sin(tm * .8))), 1.2) * step(g.y, 1.5), shot = step(abs(g.x - 4. - mod(tm, 9.)), .4) * step(2., g.y) * step(g.y, 6.) * step(1., mod(g.y, 2.));
          s = mix(s, (vec3(.012, .016, .04) + tint * .05 + mix(tint, vec3(1.), .35) * inv + vec3(.6, 1., .75) * ship + vec3(1., .9, .5) * shot) * iv * .8, step(a, .27) * step(1.02, y) * step(y, 1.52));
          s = mix(s, vec3(.17, .17, .21) + tint * .12, step(abs(y - .92), .06) * step(a, .36)); s = mix(s, vec3(1., .32, .25) * iv * .35, step(length(vec2(a - .12, y - .93)), .024)); s = mix(s, vec3(.025), step(a, .15) * step(abs(y - .42), .2)); s = mix(s, vec3(1., .55, .2) * iv * .45, step(length(vec2(a - .06, y - .5)), .016)); c = mix(c, s, smoothstep(px, -px, max(a - .37, y - 1.92)) * here);
        } else if (id < 5.) {   // what is on this week, in lit frames
          y -= .62; vec3 hi = mix(tint, vec3(.07, .04, .1), .5), lo2 = mix(rainbow(k1 + .16), vec3(1., .85, .6), .4); s = mix(lo2, hi, smoothstep(.15, 1.25, y)); s = mix(s, mix(vec3(1., .9, .72), rainbow(k2), .25), smoothstep(.006, -.006, length(vec2(f - .14 * (k2 - .5), y - .84 - .12 * k2)) - .17 - .09 * k2)); s = mix(s, hi * .2, step(y, .46 + .09 * sin(f * (5. + 6. * k2) + k1 * 9.) + .035 * sin(f * 23. + k2 * 20.)));
          vec2 m = vec2(f - .2 * (k2 - .4), y - .5); s = mix(s, vec3(.015), smoothstep(.006, -.006, min(length(m - vec2(0., .2)) - .042, max(abs(m.x) - .035 - .05 * (.16 - m.y), abs(m.y) - .16)))); s = mix(s, vec3(.98, .93, .8), step(abs(y - .2), .04) * step(a, .31) * step(.22, h11(floor(f * 24.) + k * 9.))); s = mix(s, vec3(.85, .8, .7), .6 * step(abs(y - .09), .01) * step(a, .33) * step(.3, h11(floor(f * 60.))));
          float fr = max(a - .5, abs(y - .66) - .73); c = mix(c, vec3(.5, .36, .16) * mix(.4, 1., here), smoothstep(px, -px, fr)); c += vec3(1., .75, .4) * iv * .5 * step(abs(fr + .025), .012) * step(.55, fract((a > .478 ? y : f) * 11.)) * here; c = mix(c, mix(wall * .16, s * iv * .55, here), smoothstep(px, -px, max(a - .44, abs(y - .66) - .66)));
        } else {   // the words on the screen, a long seat under it
          y -= 1.52; s = mix(vec3(.08, .12, .45), vec3(.85, .28, .55), clamp(y + .5 + .16 * sin(f * 3. + uTime * .5), 0., 1.)); s = mix(s, vec3(1., .8, .55), smoothstep(.02, -.02, length(vec2(f - .3, y - .1)) - .16)); for (int i = 0; i < 2; i++) { float yy = y + .16 + .15 * float(i), wd = step(.24, h11(floor(f * 12.) + float(i) * 7. + floor(uTime * .25) * 13.)); s = mix(s, mix(vec3(1.), vec3(1., .85, .2), step(f, fract(uTime * .25) * 2.6 - .7 - .65 * float(i))), step(abs(yy), .042) * step(a, .62) * wd); }
          c = mix(c, vec3(.03), smoothstep(px, -px, max(a - .84, abs(y) - .52))); c = mix(c, s * iv * .7, smoothstep(px, -px, max(a - .78, abs(y) - .46))); c = mix(c, vec3(.32, .05, .1) * (.6 + .6 * smoothstep(.5, 0., abs(fract(h.z / .8) - .5) * 1.1)) * (.7 + .5 * smoothstep(.45, .8, h.y)), step(h.y, .82)); c += vec3(1., .25, .6) * iv * .8 * smoothstep(.035, .012, abs(h.y - 2.32));
        } }
      else { bool book = id == 1. || id == 7.; float rh = book ? .46 : .62, cw = book ? .085 : id == 3. ? .34 : .4, row = floor(h.y / rh), y = fract(h.y / rh) * rh, off = h11(row * 7.3 + hs * 91.), cx = h.z / cw + off, cell = floor(cx), f = (fract(cx) - .5) * cw, a = h21(vec2(cell, row + hs * 50.)), b = h21(vec2(cell * 1.7, row + hs * 90.)); float hh = book ? .27 + .12 * a : .16 + .3 * a, ww = book ? cw * .46 : cw * (.26 + .14 * b); vec3 pc = mix(rainbow(h21(vec2(cell, row * 3. + hs * 9.))), vec3(.85, .78, .66), book ? .35 : .5);
        float d; if (book) d = max(abs(f) - ww, y - hh); else if (id == 4. || id == 8. || id == 14. || id == 11.) d = min(max(abs(f) - ww * .62, y - hh * .72), max(length(vec2(f, y - hh * .72)) - ww * .6, y - hh)); else if (id == 6. || id == 12. || id == 10.) d = length(vec2(f, y - ww)) - ww; else d = max(abs(f) - ww, y - hh * .7);
        float px = t * .0016, on = smoothstep(px, -px, d) * step(mess, b) * step(row, 3.) * step(h.y, rh * 4.); pc *= .72 + .5 * smoothstep(-ww, ww, f) * (book ? .4 : 1.); pc = mix(pc, vec3(.9, .88, .8), .8 * step(abs(y - hh * .38), .035) * (book ? 0. : 1.)); c = mix(wall * (.62 + .2 * smoothstep(0., rh, y)), pc * .85, on); c *= 1. - .5 * step(rh - .035, y) * step(h.y, rh * 4.2); c *= .62 + .38 * smoothstep(0., .12, rh - y); }
    } else if (t == ty) { c = r.y > 0. ? wall * 1.1 : wall * .42 * (.8 + .25 * step(.5, fract((floor(h.x / .6) + floor(h.z / .6)) * .5))); if (br > .5 && r.y < 0.) { vec2 g = h.xz * 3.1, i = floor(g), f = fract(g) - .5; float a = h21(i) * 6.28, k = h21(i + 9.); f = mat2(cos(a), sin(a), -sin(a), cos(a)) * (f - (vec2(h21(i + 3.), k) - .5) * .4); float d = max(abs(f.x) - .12 - .16 * h21(i + 5.), abs(f.y) - .08 - .1 * k); c = mix(c * .8, mix(rainbow(h21(i + 1.)), vec3(.8, .74, .62), .6) * .55, step(d, 0.) * step(.45, k)); c += vec3(.5, .8, .75) * .5 * step(.985, h21(floor(h.xz * 26.))); } } c *= mix(1., .55, smoothstep(0., 3.6, h.x));
    if ((id == 3. || id == 9. || id > 11.5 && id < 14.5) && br < .5) { float td = .8 / r.x; if (td < t) { vec3 m = q + r * td; for (int i = 0; i < 2; i++) { float zc = i == 0 ? 1.75 : 5.6, k = h11(hs * 31. + float(i)), lean = (k - .5) * .12; vec2 p2 = vec2(m.z - zc, m.y - .12); float d = cap(p2, vec2(0., 1.62), vec2(0., 1.68), .095, .1); d = min(d, cap(p2, vec2(lean, .98), vec2(0., 1.36), .13, .17)); d = min(d, cap(p2, vec2(lean, .95), vec2(-.1, .06), .12, .05)); d = min(d, cap(p2, vec2(lean, .95), vec2(.1, .06), .12, .05)); d = min(d, cap(p2, vec2(-.2, 1.42), vec2(-.27 - lean, .86), .06, .04)); d = min(d, cap(p2, vec2(.2, 1.42), vec2(.27 + k * .12, 1. + k * .4), .06, .04)); float on = smoothstep(.012, -.012, d); vec3 cl = p2.y > .9 && p2.y < 1.5 ? mix(rainbow(k + hs), vec3(.8), .45) : vec3(.86, .8, .72); c = mix(c, cl * (.55 + .5 * smoothstep(.15, -.15, p2.x)) * .8, on); } } }
    float lamp = t == ty && r.y > 0. ? smoothstep(.3, .1, abs(h.x - 1.5)) * step(abs(fract(h.z / 2.4) - .5), .36) : 0.; float fl = 1. - .7 * step(.92, h11(hs * 271.)) * step(.5, h11(floor(uTime * 9.) + hs * 40.)); c = c * (lit * glow * 1.05 * fl + .1) + lamp * glow * lit * 1.6 * fl;
#ifdef HURT
    c = c * vec3(.46, .74, .68) + (.25 + c) * vec3(.2, .4, .36) * caustic((t == ty ? h.xz : h.zy) * 1.1 + hs * 9.) * (.3 + .7 * smoothstep(2.9, .2, h.x));   // the water has come in
#endif
    return c;
  }
#endif
  void main(){
#ifdef GATE
    if (vZ == 1) { if (!through(vW)) discard; } else if (vW.z < uGate && through(vW)) discard;
#endif
    vec3 n = normalize(vN), v = normalize(uCam - vW), c = vC; if (dot(n, v) < 0. && vS < 13.5) n = -n; const int th = TH; int z = vZ; float gl = 0., glow = 0., metal = 0., soft = 0., ao = mix(.62, 1., smoothstep(0., 1.5, abs(vW.y))); vec3 om = abs(oN); bool up = om.y > .7;
    vec2 wuv = up ? o3.xz : (om.x > om.z ? vec2(o3.z, vH) : vec2(o3.x, vH));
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
#ifdef RUIN
    if (s == 4) { vec2 cu = om.y > .7 ? o3.xz : om.x > om.z ? o3.zy : o3.xy; c *= det(tPlas, cu * .7 + vHue * 7., .4) * mix(.96, 1.1, uBright); ao = 1.; }
#endif
#ifdef S5
    if (s == 5) { float f = up ? 0. : sin(vU.x * 41.) * .5 + .5; c *= .5 + .62 * clamp(n.z * .5 + .5, 0., 1.); c *= .9 + .16 * f; float sh = pow(1. - abs(dot(n, v)), 3.); c += c * sh * 1.1; ao = mix(.45, 1., smoothstep(0., 3., vH)) * mix(1., .55, smoothstep(5.5, 9.5, vH)); }
#endif
#ifdef S6
    if (s == 6) { glow = 1.; c *= mix(.74, 1.05, smoothstep(0., .85, abs(dot(n, v)))); }
#endif
#ifdef S7
    if (s == 7) {
      float hs = th == 0 ? bayHash() : 0., cell = floor(hs * 15.99); if (th != 0) cell = th == 4 ? 16. : 17.; else if (abs(o3.x) < 3.2) cell = vH > 7. ? 18. : 17.;
      vec2 u = vU; if (o3.x < 0. && om.x > .7) u.x = 1. - u.x;
      vec2 uv = (vec2(mod(cell, 2.), 9. - floor(cell / 2.)) + clamp(u, .004, .996)) / vec2(2., 10.); float tx = texture2D(tSign, uv).r, on = th == 0 ? step(.36, fract(hs * 31.)) : 1.; float fl = 1. - .8 * step(.9, fract(hs * 17.)) * step(.55, h11(floor(uTime * 11.) + hs * 70.));
      float kk = fract(hs * 5.); vec3 k = th == 0 ? (kk < .33 ? vec3(1., .78, .45) : kk < .66 ? vec3(1., .42, .34) : vec3(.72, 1., .9)) : th == 4 ? vec3(1., .5, .68) : vec3(.62, 1., .7), bg = th == 0 ? vec3(.055, .1, .1) : th == 4 ? vec3(.045, .035, .1) : vec3(.03, .16, .07); if (th == 0 && cell > 16.5) { k = cell > 17.5 ? vec3(1., .9, .7) : vec3(.6, 1., .7); on = 1.; fl = 1.; }
#ifdef RUIN
      on = 0.;
#endif
      bool box = th == 0 && cell < 16.5 && fract(hs * 23.) > .55 || cell > 17.5; if (box) { vec3 q = k; k = cell > 17.5 ? vec3(.8, .1, .08) : bg * .7; bg = q * mix(.2, .92, on * fl) * (.86 + .2 * u.y); c = mix(bg, k, tx); } else c = mix(bg, k * mix(.22, 1.15, on * fl), tx) + k * .05 * on * fl;
      vec2 e = min(u, 1. - u) * vec2(6., 1.); c *= .72 + .28 * smoothstep(0., .12, min(e.x, e.y)); glow = .92; }
#endif
#ifdef S8
    if (s == 8) { float fr = pow(1. - abs(dot(n, v)), 3.);
#ifndef HURT
      vec3 room = shop(v, 0.);
      c = room * .94 + uTop[z] * .1 * fr + caustic(wuv) * .06 + uTop[z] * .05 * smoothstep(.86, .94, sin((vH * .9 + vW.z) * .9 + 2.));
#else
      vec3 room = shop(v, vK); vec2 e = min(vU, vec2(7.2, 2.88) - vU); float w = min(e.x, e.y), sd = min(e.x, e.y) == e.x ? vU.y + 20. * step(3.6, vU.x) : vU.x + 40. + 20. * step(1.44, vU.y), d = teeth(sd, bayHash() * 9.) - w; float px = fwidth(w) + 1e-3; c = mix(room, room * vec3(.7, .95, .9) + .05 + uTop[z] * .16 * fr, step(0., d)); c = mix(c, vec3(.75, 1., .95) * .8, smoothstep(px * 1.4, 0., abs(d)) * .55);
#endif
      glow = 1.; }
#endif
#ifdef S9
    if (s == 9) { float m = abs(vU.x - .5) * 2.; c *= .58 + .5 * vU.y; c *= mix(.92, 1.3, smoothstep(.72, .95, m) * (th == 0 ? 1. : .25)); c *= .92 + .12 * sin(vU.y * 60. + m * 3.) * (th == 0 ? 1. : 0.); ao = 1.; c += c * uSunC[z] * .5 * pow(max(0., dot(-v, uSunD[z])), 3.); }
#endif
#ifdef S10
    if (s == 10) { metal = 1.; gl = .8; }
#endif
#ifdef S11
    if (s == 11) { float k = caustic(o3.xz * 1.6 + 3.), e = smoothstep(7.4, 0., abs(o3.x)); vec3 g = c * (.16 + .5 * e * e) + vec3(.8, 1., .93) * k * (.35 + 1.1 * e); c = g;
#ifdef HURT
      { vec2 k2 = texture2D(tCrack, vec2(o3.x * 1.25, o3.z * .9) / 6.).rg; float hh = k2.g; vec3 open = vec3(.55, .93, .86) * (.5 + .5 * e) + vec3(1., 1., .95) * pow(caustic(o3.xz * .8 + uTime * .1), .6) * 1.1; float hole = step(hh, .74); c = mix(g, open, hole); c = mix(c, vec3(.9, 1., 1.), smoothstep(.06, .0, k2.r * .5) * (1. - hole * .8) * .8); }
#endif
      glow = 1.; }
#endif
#ifdef S12
    if (s == 12) { ao = 1.; gl = .3; }
#endif
#ifdef S13
    if (s == 13) { c *= det(tGrass, (up ? o3.xz : wuv) * .17, .35) * (.88 + .24 * vn(o3.xz * .08)); ao = mix(.55, 1., smoothstep(-.5, .75, n.y)); }
#endif
#ifdef S14
    if (s == 14) { vec2 q = wuv / vec2(1.5, 3.1), f = fract(q), a = fwidth(q) + 1e-4; float far = clamp(1.6 - max(a.x, a.y) * 2.2, 0., 1.), w = smoothstep(.1 - a.x * .6, .1 + a.x * .6, min(f.x, 1.02 - f.x)) * smoothstep(.2 - a.y * .6, .2 + a.y * .6, min(f.y, 1.06 - f.y)) * (up ? 0. : 1.), hh = h21(floor(q) + floor(o3.x * .05)); w = mix(.72, w, far);
      if (th == 4) { c = mix(vec3(.29, .16, .3), vec3(.5, .24, .34), clamp(vH * .02, 0., 1.)); c = mix(c, vec3(1., .72, .42), w * step(.62, hh) * .9 * far); glow = .8; } else { vec3 r = reflect(-v, n); r.y = abs(r.y) + .12; vec3 e = sky(normalize(r + (hh - .5) * vec3(.05, .09, .05)), z); c = mix(vec3(.88, .95, 1.), mix(vec3(.1, .34, .52), e, .62 + .3 * pow(1. - max(0., dot(n, v)), 2.)) * (.86 + .2 * hh), w); glow = .55 * w; gl = .2 * w; } ao = 1.; }
#endif
#ifdef S15
    if (s == 15) { float k = floor(fract(vHue) * 5.); vec3 pal = k < 1. ? vec3(.98, .55, .68) : k < 2. ? vec3(.55, .72, .98) : k < 3. ? vec3(.99, .84, .45) : k < 4. ? vec3(.56, .87, .74) : vec3(.78, .66, .95); c = pow(pal, vec3(2.2)); gl = th == 4 ? .55 : .15; }
#endif
#ifdef S16
    if (s == 16) { vec2 q = vU / 1.2; float g = grid(q, .012); vec2 id = floor(q), f = fract(q); float on = step(.5, fract(id.x * .5)) * step(.6, fract(id.y / 3. + .1)), h = h21(id + 3.); float dead = step(.86, h), fl = 1. - .6 * step(.95, h) * step(.6, h11(floor(uTime * 14.) + h * 60.)); float lamp = on * step(.07, f.x) * step(f.x, .93) * step(.07, f.y) * step(f.y, .93); c *= det(tPlas, o3.xz * .35, .22); c = mix(c * (.9 - .25 * g), vec3(1.15, 1.13, .98) * mix(fl, .28, dead), lamp); c = mix(c * (.72), c, max(lamp, .0) ) ; glow = lamp; }
#endif
#ifdef S17
    if (s == 17) { vec3 m = normalize(oN); vec2 q = vec2(atan(m.x, m.z) * 3.2 * (1. - .35 * abs(m.y)), m.y * 5.); q.x += mod(floor(q.y), 2.) * .5; vec2 id = floor(q), f = fract(q) - .5; float r2 = dot(f, f) * 4.; c = pow(mix(rainbow(h21(id + vHue)), vec3(.95, .9, .8), .12), vec3(1.7)) * (1. - .55 * r2) + .5 * smoothstep(.06, .0, dot(f - vec2(-.13, .17), f - vec2(-.13, .17)) * 2.); c = mix(c, vec3(.1), smoothstep(.75, 1.15, r2)); gl = .8; ao = 1.; }
#endif
#ifdef S18
    if (s == 18) { vec2 q = vU; float a = fwidth(q.x) + fwidth(q.y) + 1e-4, bar = 0.; if (!up) { bar = max(smoothstep(.028 + a, .028, abs(q.x)), smoothstep(.028 + a, .028, abs(fract(q.y / .78) - .5) * .78)); } vec3 sk = mix(vec3(1., .985, .93), vec3(.72, .93, 1.), up ? .15 : smoothstep(.2, 3., q.y)); sk = mix(sk, vec3(1.), .45 * smoothstep(.5, .75, vn(q * vec2(1.3, 2.4) + 4.)));
#ifdef HURT
      { sk = mix(vec3(.93, .97, 1.), vec3(.3, .62, .95), smoothstep(-.4, 3.2, q.y)); sk = mix(sk, vec3(1.), smoothstep(.45, .7, vn(q * vec2(1.1, 2.6) + vec2(9., 4.)) * .7 + vn(q * 5.) * .3)); float w = min(.9 - abs(q.x), min(q.y, 3.1 - q.y)), sd = abs(q.x) > .6 ? q.y + 9. * step(0., q.x) : q.x + 27., d = .62 * teeth(sd * 1.6, h11(floor(o3.z / 6.) + 40. * step(0., o3.x)) * 9.) - w; bar = 0.; sk = mix(sk, sk * vec3(.72, .93, .92) + .06, step(0., d) * .7); sk = mix(sk, vec3(.9, 1., 1.), smoothstep(.03, 0., abs(d)) * .7); }
#endif
      c = mix(sk * 1.08, vec3(.62, .72, .7), bar); glow = 1.; }
#endif
#ifdef S19
    if (s == 19) { ao = 1.; soft = 1.; c = vC * (mix(uBot[z], uTop[z], smoothstep(-.7, .8, n.y)) * .92 + uSunC[z] * .16 * (dot(n, uSunD[z]) * .5 + .5)); glow = 1.; }
#endif
#ifdef S20
    if (s == 20) { vec2 q = wuv / vec2(.46, .16); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q), a = fwidth(q) + 1e-4; float m = 1. - smoothstep(.04, .04 + a.x, min(f.x, 1. - f.x)) * smoothstep(.1, .1 + a.y, min(f.y, 1. - f.y)); c *= .7 + .6 * h21(floor(q)); c = mix(c, vec3(.2, .16, .14), m * .8 * clamp(1.6 - a.y * 2., 0., 1.)); c *= det(tPlas, wuv * .5, .35); }
#endif
#ifdef S21
    if (s == 21) { vec2 q = om.y > .7 ? o3.zx : vec2(om.x > om.z ? o3.z : o3.x, vH).yx; c *= .8 + .4 * vn(q * vec2(2.4, 34.)) * (.7 + .3 * vn(q * vec2(9., 90.))); }
#endif
#if defined(S22) && !defined(MIR)
    if (s == 22) {   // a head of leaves: every dab is one leaf, turned its own way; at the edge some are missing
      vec3 q = o3 * 5.2 + vHue * 7., i0 = floor(q - .5), bk = vec3(.5), bd = vec3(0.); float b1 = 9., b2 = 9., far = smoothstep(.5, 1.7, length(fwidth(q))), up0 = n.y, nv = abs(dot(n, v));
      if (far < .97) for (int k = 0; k < 8; k++) { vec3 i = i0 + vec3(k & 1, (k >> 1) & 1, k >> 2), h = fract(i * vec3(.1031, .103, .0973)); h += dot(h, h.yxz + 33.33); h = fract((h.xxy + h.yxx) * h.zyx); vec3 d = q - i - .1 - .8 * h, u = normalize(h.zxy - .5); float l = dot(d, u), e = dot(d, d) - .62 * l * l; if (e < b1) { b2 = b1; b1 = e; bk = h; bd = u * l; } else b2 = min(b2, e); }
      if (nv + (bk.x - .5) * .8 * (1. - far * .5) < .17) discard;
      float leaf = smoothstep(.0, .3, sqrt(b2) - sqrt(b1)), tilt = dot(bk - .5, vec3(.9, 1.3, .7)); n = normalize(n + (bk - .5) * .9 * (1. - far * .7)); float day = clamp(up0 * .5 + .5 + tilt * .3 * (1. - far * .6), 0., 1.);
      c = mix(c * vec3(.16, .54, .4), mix(c, vec3(.55, .9, .1), .45) * 1.25, smoothstep(.1, .95, day)); c *= mix(.78 + .22 * leaf + .12 * dot(bd, vec3(.3, 1., .2)), .97, far);
      c *= .72 + .45 * max(0., dot(n, uSunD[z])); c += c * uSunC[z] * .55 * pow(max(0., dot(-v, uSunD[z])), 3.); ao = mix(.62, 1., smoothstep(-1., .4, up0)); }
#endif
    if (glow < .99) {
      vec3 lit = c * (mix(uBot[z], uTop[z], n.y * .5 + .5) * ao * .74 + uSunC[z] * max(0., dot(n, uSunD[z])) * .5);
#if (TH == 0 || TH == 2) && !defined(MIR)
      lit += c * caustic(up ? vW.xz : wuv + vW.x) * (up ? (n.y > 0. ? .9 : .4) : .26) * uTop[z];
#endif
#if TH == 6
      float foot = exp(-vH * .75) * smoothstep(8., 5., abs(vW.x)); lit += c * vec3(1., .66, .34) * (foot * .75 + .12);
#endif
#ifndef MIR
      if (gl > .01) {
        vec3 r = reflect(-v, n), env = mix(uBot[z] * .7, mix(uHz[z], uTop[z], smoothstep(0., .7, r.y)), smoothstep(-.15, .15, r.y)); float fr = pow(1. - max(0., dot(n, v)), 4.);
#ifdef S10
        if (metal > .5) lit = c * ((mix(uBot[z], uTop[z], n.y * .5 + .5) * ao) * .4 + env * .9) + pow(max(0., dot(r, normalize(vec3(-.3, .8, .5)))), 30.) * uSunC[z]; else
#endif
        lit += env * gl * (.06 + .8 * fr) + gl * uSunC[z] * pow(max(0., dot(r, normalize(vec3(uSunD[z].x, abs(uSunD[z].y), .6)))), 48.) * .9;
      }
#endif
      c = mix(lit, c * mix(1., 1.12, 1. - uBright), glow);
    } else if (soft < .5) c *= mix(1., 1.12, 1. - uBright);
    vec3 o = fogged(c, vW, z) * uGrade; gl_FragColor = vec4(o, 1.); ` + TAIL + `}`;
/* what a hit leaves behind on a wall or a floor. kind 0 chipped and cracked, 1 torn up earth, 2 a tile that is not there any more, 3 rings on water, 4 soot */
const MV = COMMON + /* glsl */`
  attribute vec4 iP, iN, iS, iC; varying vec3 vW, vA, vB, vD, vC; varying vec2 vU; flat varying vec4 vS; flat varying float vT, vR;
  void main(){ vec3 n = iN.xyz, a = abs(n.y) > .9 ? vec3(1., 0., 0.) : normalize(cross(vec3(0., 1., 0.), n)), b = cross(n, a); vT = iN.w; vR = iP.w; if (vT < 1.5 || vT > 2.5) { float r = iS.x * 6.2832, s = sin(r), c = cos(r); vec3 q = a * c + b * s; b = b * c - a * s; a = q; }
    float w = iP.w * (vT > 2.5 && vT < 3.5 ? min(1., .2 + (uTime - iS.y) * 1.1) : 1.); vU = position.xy * w; vec3 p = iP.xyz + (a * position.x + b * position.y) * w + n * .012; vW = p; vA = a; vB = b; vD = n; vS = iS; vC = iC.rgb; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_Position.z -= .0004 * gl_Position.w; }`;
const MF = COMMON + /* glsl */`
  uniform sampler2D tSky0, tSky1, tPlas; uniform vec2 uHas; varying vec3 vW, vA, vB, vD, vC; varying vec2 vU; flat varying vec4 vS; flat varying float vT, vR;
  void main(){ int z = int(vS.z + .5); if (z == 1) { if (!through(vW)) discard; } else if (vW.z < uGate && through(vW)) discard;
    vec2 q = vU; float r = length(q), a = atan(q.y, q.x), s = vS.x, al = 0., px = fwidth(r) + 1e-4, lit = 1., age = uTime - vS.y; vec3 c = vec3(0.), light = mix(uBot[z], uTop[z], vD.y * .5 + .5) * .74 + uSunC[z] * max(0., dot(vD, uSunD[z])) * .5; if (uTh[z] == 6) light *= .6;
    if (vT < .5) {      // a crater with a pale floor, and cracks running out of it
      float R = vR * (.17 + .13 * vn(q / max(r, .001) * 2.1 + s * 31.)), in_ = smoothstep(R + px, R - px, r), N = 5. + floor(s * 4.), k = a / 6.2832 * N + .12 * sin(r * 11. / vR + s * 20.), i = floor(k), f = fract(k) - .5 + (h11(i + s * 57.) - .5) * .6, w = abs(f) * 6.2832 / N * r, L = vR * (.4 + .6 * h11(i * 3.1 + s * 91.)), ln = smoothstep(.016 * vR + px, .004 * vR, w) * smoothstep(L, L * .4, r), ring = smoothstep(.014 * vR + px, 0., abs(r - vR * (.42 + .1 * vn(vec2(a * 2., s * 9.)))) ) * step(.45, vn(vec2(a * 1.6 + 9., s * 40.)));
      vec3 up = normalize(vec3(.2, 1., .3)); float sh = dot(q / max(r, .001), vec2(dot(vA, up), dot(vB, up))); vec3 fl = vC * light * (.72 + .4 * texture2D(tPlas, q * .7 + s).r) * (1. - .45 * sh * smoothstep(R * .45, R, r)); c = mix(vC * light * .16, fl, in_); al = max(in_, max(ln, ring * .7) * .72); }
    else if (vT < 1.5) { float R = vR * (.5 + .45 * vn(q * 2.6 / vR + s * 31.)), in_ = smoothstep(R, R * .82, r); c = vC * light * (.55 + .7 * vn(q * 9. + s * 7.)); c = mix(c, c * .45, smoothstep(.6, .2, r / R) * .6); al = in_ * .96; }
    else if (vT < 2.5) { // a square hole: walk the eye down its sides
      vec3 d = normalize(vW - uCam); vec2 e = vec2(dot(d, vA), dot(d, vB)); float dn = max(.02, -dot(d, vD)), D = vS.w; vec2 t2 = (sign(e) * vR - q) / (e + sign(e) * 1e-5); float t = min(t2.x, t2.y); if (t * dn < D) c = D > .3 ? vC * vC * light * vec3(1., .74, .9) * (.74 + .16 * step(t2.x, t2.y)) * (1. - .22 * t * dn / D) : vC * light * (.35 + .3 * step(t2.x, t2.y)) * (1. - .6 * t * dn / D); else if (D > .3) { vec2 uv = clamp(vec2(.5 + atan(d.x, abs(d.z)) / 2.3038, asin(clamp(abs(d.y), 0., 1.)) / .8029), .002, .998); c = z == 0 ? texture2D(tSky0, uv).rgb : texture2D(tSky1, uv).rgb; } else c = vec3(.012, .011, .008); al = 1.; if (max(abs(q.x), abs(q.y)) > vR * .985) c = vC * light * .5; }
    else if (vT < 3.5) { float k = r / vR; al = (.5 + .5 * sin(r * 13. - age * 9.)) * smoothstep(1., .75, k) * smoothstep(.0, .25, k) * .55 * smoothstep(1.3, .2, age); c = uTop[z] * 1.05; }
    else { al = smoothstep(vR, vR * .2, r * (.8 + .4 * vn(q * 2. + s * 9.))) * .82; c = vec3(.02, .017, .015); }
    if (al < .01) discard; gl_FragColor = vec4(fogged(c, vW, z) * uGrade, al); ` + TAIL + `}`;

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
    else if (uTh[z] == 2) { vec2 q = d.xz / max(h, .1) * .9 + vec2(uTime * .012, 0.); float k = vn(q * 1.4 + 3.) * .55 + vn(q * 3.3 + 9.) * .3 + vn(q * 7.1) * .15; c = mix(c, mix(mix(vec3(.72, .89, 1.), vec3(.2, .52, .92), smoothstep(.1, .9, h)), vec3(1.), smoothstep(.44, .7, k)), smoothstep(.03, .2, h)); }   // where the roof was
    else c = mix(c, uTop[z] * .5, smoothstep(.1, .9, h) * .5);
    gl_FragColor = vec4(c * uGrade, 1.); ` + TAIL + `}`;

/** tileable web of light: distance to the second-nearest point minus the nearest */
function causticTex() {
  const N = 128, P = []; for (let k = 0; k < 26; k++) P.push([hsh(k * 1.7) * N, hsh(k * 2.9 + 4) * N]); const d = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 1e9, b = 1e9; for (const q of P) { let dx = Math.abs(x - q[0]), dy = Math.abs(y - q[1]); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const e = dx * dx + dy * dy; if (e < a) { b = a; a = e; } else if (e < b) b = e; } const w = Math.sqrt(b) - Math.sqrt(a); d[y * N + x] = 255 * Math.pow(Math.max(0, 1 - w / 11), 2.2); }
  const t = new THREE.DataTexture(d, N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/** the lettering of the shops: white on black, coloured in the shader. [word, type, size, shape of the board it goes on (w / h)] */
export const SHOPS = [["ARCADE", "SR Deco", 104], ["Records", "SR Mall", 104], ["CINEMA", "SR Deco", 108], ["Shoes", "SR Script", 128], ["Coffee", "SR Script", 128], ["photo", "600 SR Pool", 116], ["TOYS", "SR Marker", 116], ["Books", "SR Mall", 108], ["Bakery", "SR Script", 126], ["TRAVEL", "italic 600 SR Pool", 100], ["Pets", "SR Mall", 112], ["Flowers", "SR Script", 126], ["HATS", "SR Deco", 108], ["FOOD COURT", "600 SR Pool", 92], ["WATCHES", "700 SR Aero", 84], ["KARAOKE", "SR Tape", 112], ["Motel", "SR Script", 150, 3], ["EXIT", "600 SR Pool", 124, 2.9], ["CLEARANCE", "SR Mall", 112, 4.5]];
function signTex() {
  const W = 1024, H = 128, w = W * 2, h = H * 10, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }), t = new THREE.DataTexture(new Uint8Array(w * h), w, h, THREE.RedFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  const font = (f, s) => { const m = /^((?:italic |[67]00 )*)(.*)$/.exec(f); return `${m[1]}${s}px "${m[2]}", Georgia, serif`; };
  const paint = () => {
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#000"; x.fillRect(0, 0, w, h); x.fillStyle = x.strokeStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "alphabetic";
    SHOPS.forEach(([s, f, z, asp], k) => { const X = (k % 2) * W + W / 2, Y = Math.floor(k / 2) * H + H / 2, wide = W / H / (asp || 6.6); x.save(); x.beginPath(); x.rect(X - W / 2 + 2, Y - H / 2 + 2, W - 4, H - 4); x.clip(); x.translate(X, Y); x.font = font(f, z); const m = x.measureText(s), tw = m.width, q = Math.min(1, (W - 70) / (tw * wide)), up = m.actualBoundingBoxAscent, dn = m.actualBoundingBoxDescent; x.scale(wide * q, q); x.fillText(s, 0, (up - dn) / 2); if (f === "SR Deco") { x.lineWidth = 3; for (const e of [-1, 1]) for (const d of [0, 11]) { x.beginPath(); x.moveTo(e * (tw / 2 + 26), d - 6); x.lineTo(e * (tw / 2 + 110 - d * 2), d - 6); x.stroke(); } } x.restore(); });
    const d = x.getImageData(0, 0, w, h).data, o = t.image.data; for (let r = 0; r < h; r++) for (let i = 0, a = r * w * 4, b = (h - 1 - r) * w; i < w; i++) o[b + i] = d[a + i * 4]; t.needsUpdate = true;
  };
  paint(); if (document.fonts) Promise.all([...new Set(SHOPS.map(q => font(q[1], 40)))].map(f => document.fonts.load(f, "AaBbRr").catch(() => 0))).then(paint); return t;
}
const V2 = (f) => ({ value: [f(), f()] });
/** the marks things leave on walls and floors; the oldest one goes first */
class Marks {
  constructor(scene, u) { this.max = 56; this.L = []; this.i = new Inst(new THREE.PlaneGeometry(2, 2), this.max, { iP: 4, iN: 4, iS: 4, iC: 4 }); this.m = this.i.mesh(new THREE.ShaderMaterial({ uniforms: u, vertexShader: MV, fragmentShader: MF, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 2.5); this.m.visible = false; scene.add(this.m); }
  add(x, y, z, n, size, kind, col, zone, key, deep) { if (this.L.length >= this.max) this.L.shift(); this.L.push({ x, y, z, n, size, kind, col, zone: zone || 0, key, seed: Math.random(), born: U.uTime.value, deep: deep || 0.16 }); this.dirty = true; }
  /** the thing they were on is gone */
  drop(key) { const k = this.L.length; this.L = this.L.filter(q => q.key !== key); if (k !== this.L.length) this.dirty = true; }
  update(camZ) { if (this.L.length && (this.L[0].z > camZ + 3 || this.L[0].kind === 3 && U.uTime.value - this.L[0].born > 1.4)) { this.L.shift(); this.dirty = true; } if (!this.dirty) return; this.dirty = false; const I = this.i, A = I.a; I.begin(); for (const q of this.L) { const n = I.n++ * 4; A.iP.set([q.x, q.y, q.z, q.size], n); A.iN.set([q.n[0], q.n[1], q.n[2], q.kind], n); A.iS.set([q.seed, q.born, q.zone, q.deep], n); A.iC.set([q.col[0], q.col[1], q.col[2], 0], n); } I.end(); this.m.visible = I.n > 0; }
  clear() { this.L.length = 0; this.dirty = true; }
}
/** the cloud that hangs where something heavy came down */
class Dust {
  constructor(scene, u) {
    this.L = []; this.i = new Inst(new THREE.PlaneGeometry(2, 2), 40, { iP: 4, iQ: 4, iC: 4 }); this.m = this.i.mesh(new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: COMMON + `attribute vec4 iP, iQ, iC; varying vec2 vU; varying vec3 vW, vC; flat varying vec4 vQ; void main(){ float s = sin(iQ.x * 9. + iQ.y * .5), c = cos(iQ.x * 9. + iQ.y * .5); vU = position.xy; vQ = iQ; vC = iC.rgb; vW = iP.xyz; vec4 m = viewMatrix * vec4(iP.xyz, 1.); m.xy += mat2(c, s, -s, c) * position.xy * iP.w; m.z += iP.w * .4; gl_Position = projectionMatrix * m; }`,
      fragmentShader: COMMON + `varying vec2 vU; varying vec3 vW, vC; flat varying vec4 vQ; void main(){ int z = int(vQ.w + .5); if (z == 1) { if (!through(vW)) discard; } else if (vW.z < uGate && through(vW)) discard; float r = length(vU); if (r > 1.) discard; float n = vn(vU * 2.1 + vQ.x * 40.) * .65 + vn(vU * 4.7 + vQ.x * 17.) * .35, a = smoothstep(1., .25, r + (n - .5) * .9) * vQ.z; if (a < .01) discard; vec3 c = vC * (mix(uBot[z], uTop[z], .55 + .45 * vU.y) * .8 + uSunC[z] * .16) * (.8 + .4 * n); gl_FragColor = vec4(fogged(c, vW, z) * uGrade, a); ` + TAIL + `}` }), 6); this.m.visible = false; scene.add(this.m);
  }
  add(x, y, z, r, c, zone, k, life) { if (this.L.length > 39) this.L.shift(); this.L.push({ x, y, z, r, c, zone: zone || 0, k: k || 0.5, t: 0, life: life || 1.3, s: Math.random(), vx: Math.random() - 0.5, vy: 0.3 + Math.random() * 0.5 }); }
  update(dt) { const L = this.L; if (!L.length) { this.m.visible = false; return; } const I = this.i, A = I.a; let w = 0; I.begin(); for (const q of L) { q.t += dt; const k = q.t / q.life; if (k >= 1) continue; L[w++] = q; const n = I.n++ * 4, e = 1 - Math.exp(-q.t * 3.5); A.iP.set([q.x + q.vx * e, q.y + q.vy * e * q.r, q.z, q.r * (0.45 + 0.75 * e)], n); A.iQ.set([q.s, q.t, q.k * (1 - k) * (1 - k) * Math.min(1, q.t * 14), q.zone], n); A.iC.set([q.c[0], q.c[1], q.c[2], 0], n); } L.length = w; I.end(); this.m.visible = I.n > 0; }
  clear() { this.L.length = 0; }
}
const GONE = 9, lin = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
/** what the floor of each world does when something lands on it: [mark, colour, what it sounds like] by distance from the middle */
const GROUND = { mall: () => [0, 0x8a8470, "stone"], dream: () => [0, 0xf6e3ea, "stone"], pool: () => [3, 0xffffff, "water"], aero: (x) => (Math.abs(x) < 4.2 ? [0, 0xc9d6de, "stone"] : [1, 0x5a3a1c, "turf"]), vapor: (x) => (Math.abs(x) > 11.8 ? [3, 0xffffff, "water"] : Math.abs(x) > 7.7 ? [1, 0xc98f6c, "turf"] : [0, 0x7a6a74, "stone"]), back: () => [1, 0x5c5230, "carpet"], stage: () => [0, 0xc79a66, "wood"] };

/** how far from the lane most of a thing's surface is */
function aside(g, at) { const P = g.attributes.position.array, I = g.index.array; let A = 0, S = 0; for (let k = 0; k < I.length; k += 3) { const a = I[k] * 3, b = I[k + 1] * 3, c = I[k + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], w = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), x = Math.abs((P[a] + P[b] + P[c]) / 3 + at.x), y = (P[a + 1] + P[b + 1] + P[c + 1]) / 3 + at.y; A += w; S += w * (y > 4 ? Math.max(x, y - 1) : x); } return S / (A || 1); }

export class World {
  constructor(scene, R) {
    this.scene = scene; this.t = 0; this.wi = 0; this.ni = -1; this.gate = -1e9; this.dirty = true; this.sets = {}; this.sky = {}; this.R = R; this.lite = false; this.kz = null; this.hurt = new Map(); this.live = []; this.pool = []; this.todo = []; this.tn = 0;
    const C3 = () => new THREE.Color(), V3 = () => new THREE.Vector3();
    this.u = Object.assign({}, U, { uHz: V2(C3), uTop: V2(C3), uBot: V2(C3), uSunC: V2(C3), uSunD: V2(V3), uEat: V2(V3), uFog: { value: [new THREE.Vector2(), new THREE.Vector2()] }, uTh: { value: [0, 0] }, uGate: { value: -1e9 }, uRound: { value: 0 }, uGrade: GRADE, tCaus: { value: causticTex() }, tSign: { value: signTex() }, tSky0: { value: null }, tSky1: { value: null }, uHas: { value: new THREE.Vector2() } });
    const grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); grey.needsUpdate = true; this.grey = grey; const an = Math.min(4, R.capabilities.getMaxAnisotropy()), L = this.loader = new THREE.TextureLoader();
    for (const [n, f] of [["tGrass", "grass"], ["tCarp", "carpet"], ["tTile", "tile"], ["tWall", "wallpaper"], ["tPlas", "plaster"], ["tAsph", "asphalt"]]) { this.u[n] = { value: grey }; L.load(this.url(f), (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; t.colorSpace = THREE.NoColorSpace; this.u[n].value = t; }); }
    /* Order: things near to far, their reflections, the sky where nothing else is, then the floor over the reflections */
    const mesh = this.mesh = (g, a, o) => { const q = new THREE.Mesh(g, a); q.frustumCulled = false; q.renderOrder = o; scene.add(q); return q; };
    this.skyM = [0, 1].map(gate => new THREE.ShaderMaterial({ uniforms: this.u, defines: gate ? { GATE: 1 } : {}, vertexShader: FV, fragmentShader: SF, side: THREE.BackSide, depthWrite: false })); this.dome = mesh(new THREE.SphereGeometry(380, 32, 20), this.skyM[1], 8);
    const fg = new THREE.PlaneGeometry(520, 1).translate(0, 0.5, 0).rotateX(-Math.PI / 2); this.floors = [0, 1, 2].map(() => mesh(fg, this.skyM[0], 2)); this.mats = {}; this.made = {}; this.hot = new Set(); this.pot = []; this.busy = false;
    const rm = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: FV, fragmentShader: COMMON + `varying vec3 vW; void main(){ gl_FragColor = vec4(fogged(mix(uTop[0], vec3(1.), .5) * 1.25, vW, 0) * uGrade, 1.); ` + TAIL + `}`, side: THREE.DoubleSide }); this.rims = [false, true].map(r => { const q = mesh(RIM(r).build(), rm, 0.4); q.visible = false; return q; });
    this.gates = {}; this.life(scene); this.marks = new Marks(scene, this.u); this.dust = new Dust(scene, this.u);
    this.env = { hor: C3(), zen: C3(), gnd: C3(), key: C3(), bright: 0.5, wet: 0, tape: 0, sat: 1, bloom: 0.15 }; this.envT = null; this.setStage(0); this.snap();
  }
  /** the shaders of a world: only the surfaces it has. Plain, with "is this seen through the doorway?" for whatever lies beyond it, and coming apart */
  mat(th, styles, bits) {
    if (this.mats[th]) return this.mats[th];
    const floor = [[0, 0], [1, 0], [1, 1]].map(([gate, zone]) => new THREE.ShaderMaterial({ uniforms: this.u, defines: Object.assign({ TH: themeIndex(th), ZONE: zone }, gate ? { GATE: 1 } : {}), vertexShader: FV, fragmentShader: FF, transparent: true, depthWrite: false })); return (this.mats[th] = { piece: this.kit(th, styles), floor, ruin: [0, 1].map(m => this.prog(th, bits, 1, m, "RUIN")) });
  }
  /** a program that knows these surfaces and no others: a big one it does not need would slow down every pixel */
  prog(th, styles, gate, mir, more) { return new THREE.ShaderMaterial({ uniforms: Object.assign({}, this.u, { uMir: { value: mir } }), defines: Object.assign({ TH: themeIndex(th) }, ...styles.map(k => ({ ["S" + k]: 1 })), gate ? { GATE: 1 } : {}, mir ? { MIR: 1 } : {}, more ? { [more]: 1 } : {}), vertexShader: PV, fragmentShader: PF, side: THREE.DoubleSide }); }
  /** [no door in sight, or one] × [the thing, the thing in the floor] */
  kit(th, styles) { return [0, 1].map(gate => [0, 1].map(mir => this.prog(th, styles, gate, mir))); }
  /** have the next world's shapes and shaders ready long before anybody sees them */
  prep(i) { const th = this.theme(i); if (this.made[th]) return; this.made[th] = 1; const S = this.set(th), D = this.gateOf(th), L = [...this.mats[th].floor, D.a, D.b]; for (const p of S.list) for (const M of p.M) L.push(...M); this.brew(L); }
  /** cut the things of the worlds in memory into their lumps, three milliseconds at a time, while nothing much is going on */
  apart(ms) { clearTimeout(this.apT); if (!this.todo.length) return; this.apT = setTimeout(() => { const t = performance.now(); while (this.todo.length && performance.now() - t < 3) { const p = this.todo[0]; if (p.low) { p.low(); this.todo.shift(); continue; } if (!p.W) { if (this.slice(p)) this.ruin(p); } else if (!p.V && !(p.q.geo && p.q.geo.bn)) { if (this.slice(p, true)) this.ruin(p, true); } else this.todo.shift(); } this.apart(16); }, ms); }
  /** a little further. true: all cut. far: fewer, bigger lumps with nothing behind their skin */
  slice(o, far) {
    const to = far ? "cutV" : "cut"; if (o[to]) return true; const q = o.q, k = q.geo, skip = (q.keep || []).concat(M.CEIL);
    o.gen = o.gen || (far ? crushing(k ? k.low().build() : o.g, q.cell * 1.8, 0, q.core, skip) : crushing(k && !k.bn ? k.low(["rbox"]).build() : o.g, q.cell, q.thick, q.core, skip, q.guts)); const r = o.gen.next(); if (r.done) { o[to] = r.value; o.gen = null; } return r.done;
  }
  gateOf(th) {
    let G = this.gates[th]; if (!G) { const M = this.mats[th].piece[1], g = GATES[th]().build(), I = new Inst(g, 1, { iP: 4, iQ: 4 }), a = I.mesh(M[0], 0), b = I.mesh(M[1], 4), w = DOOR.w, h = DOOR.h; a.visible = b.visible = false; this.scene.add(a); this.scene.add(b); g.computeBoundingBox(); const B = g.boundingBox;
      const q = { id: "gate", how: 0, st: GATE[th][0], core: GATE[th][1], kg: 300, cell: 0.75, thick: 0.12, hit: [[B.min.x, 0, -0.5, -w, h, 0.5], [w, 0, -0.5, B.max.x, h, 0.5], [B.min.x, h, -0.5, B.max.x, B.max.y, 0.5]] }; G = this.gates[th] = { I, a, b, o: this.part(q, 0, g, th, []) }; this.todo.push(G.o); } return G;
  }
  url(f) { return new URL(`../../assets/game/${f}.jpg`, import.meta.url).href; }
  get pal() { return this._pal; }
  get hz() { return this.env.hor; }
  get light() { return this.env.bright; }
  get wet() { return this.env.wet; }
  get tape() { return this.env.tape; }
  theme(i) { return STAGES[i % 7].theme; }
  /** one kind of thing: its mesh, its size, where it can be hit */
  part(q, qi, g, th, I) { g.computeBoundingBox(); const B = g.boundingBox, x = Math.max(-B.min.x, B.max.x), z = Math.max(-B.min.z, B.max.z); return { q, qi, g, th, far: q.far || 130, zmin: B.min.z, rad: Math.hypot(x, z), top: B.max.y, I, M: [], K: null, W: null, V: null }; }
  /** meshes of a theme, made the first time it is needed */
  set(th) {
    if (this.sets[th]) return this.sets[th]; const P = PIECES[th](), S = this.sets[th] = { floor: P.floor, list: [] }, built = P.list.map(q => q.geo.build()), st = new Set(), see = (g, S) => { const c = g.attributes.aC; for (let i = 3; i < c.array.length; i += 4) S.add(Math.round(c.array[i])); return S; }, own = built.map(g => see(g, new Set())), bits = see(GATES[th]().build(), new Set()); own.forEach((s, i) => { const q = P.list[i]; for (const k of s) { if (!s.has(M.SHOP)) st.add(k); if (q.how !== STAY && k !== M.CEIL && !(q.keep || []).includes(k)) bits.add(k); } }); for (const k of bits) st.add(k); const all = this.mat(th, [...st], [...bits]);
    /* drawn from the front to the back, so that little is painted twice: what stands closest to the lane first, what hangs over it last, and all that is far away after all that is near */
    const inst = (g, n, mir, mats, ord) => { const I = [], M = []; for (const w of [0, 1]) { const i = new Inst(g, n, { iP: 4, iQ: 4 }), m = [i.mesh(mats[w][0], w + ord)]; if (mir) m.push(i.mesh(mats[w][1], 4 + w + ord, true)); for (const x of m) { x.visible = false; this.scene.add(x); } I.push(i); M.push(m); } return { I, M }; };
    const more = []; P.list.forEach((q, qi) => {
      const far = q.far || 130, n = Math.max(4, (Math.ceil((far + BEHIND + 20) / q.L) + 2) * (q.both ? 2 : 1) * (q.n || 1)), g = built[qi], o = this.part(q, qi, g, th), mir = P.floor > 0.05 && q.mir !== 0; o.mir = mir; const mk = own[qi].has(M.SHOP) ? this.kit(th, [...own[qi]]) : all.piece, ord = 0.49 * (1 - 8 / (8 + aside(g, q.at(0, 1, 0.5, 0, () => false) || { x: 0, y: 0 }))); Object.assign(o, inst(g, n, mir, mk, ord)); o.ld = 24; this.todo.unshift({ low: () => { const l = q.geo.low().build(); if (far > 40) o.F = inst(l, n, mir, mk, ord + 0.5); if (mir) for (const S of [o, o.F]) if (S) for (const i of S.I) i.plain(l); this.dirty = true; } });
      if (q.keep) { const c = g.attributes.aC.array, ix = g.index.array, k = []; for (let i = 0; i < ix.length; i += 3) if (q.keep.includes(Math.round(c[ix[i] * 4 + 3]))) k.push(ix[i], ix[i + 1], ix[i + 2]); const h = new THREE.BufferGeometry(); for (const a in g.attributes) h.setAttribute(a, g.attributes[a]); h.setIndex(k); const left = [0, 1].map(m => this.prog(th, q.keep, 1, m, "HURT")); o.K = inst(h, n, mir, [left, left], ord); more.push(...left.slice(0, mir ? 2 : 1)); }
      S.list.push(o); if (q.how !== STAY) this.todo.push(o);
    });
    this.brew([...all.ruin, ...more], th === this.theme(this.wi)); this.apart(200); return S;
  }
  /** have shaders made in the background, one after the other: the picture stands still while the driver works on one, and ten at once would be a whole second.
      It finishes the job only when something is really drawn, so each one draws a speck at the start of a frame, under all the rest (see due). first: before the others, and even while playing. screen: painted straight onto the screen, not into the picture */
  brew(list, first, screen) {
    const L = []; for (const m of list) { const k = m.isMesh ? m.material : m; if (this.hot.has(k)) continue; this.hot.add(k); L.push({ g: m.isMesh ? m.geometry : this.floors[0].geometry, m: k, first, screen }); }
    if (first) this.pot.unshift(...L); else this.pot.push(...L); if (!this.busy) this.stir();
  }
  /** the next one. The game says how much may be done now (see rest): 0 nothing, 1 only what is needed first, 2 one now and then, 3 all of it */
  stir() {
    const P = this.pot, k = this.rest ? this.rest() : 3, again = (ms) => { this.busy = true; setTimeout(() => this.stir(), ms); }; this.busy = false; if (!P.length) return; if (!k || (k < 2 && !P[0].first && !P[0].dry)) return again(200);
    const L = [P.shift()], a = L[0], n = a.dry ? 8 : k > 2 ? 2 : 1; while (L.length < n && P.length && P[0].dry === a.dry && P[0].screen === a.screen) L.push(P.shift()); this.busy = true;
    const R = this.R, S = new THREE.Scene(), C = this.cam || new THREE.PerspectiveCamera(); for (const p of L) { const m = new THREE.Mesh(p.g, p.m); m.frustumCulled = false; S.add(m); }
    const into = (f) => { const old = R.getRenderTarget(), ac = R.autoClear; R.setRenderTarget(a.screen || !this.rt ? null : this.rt()); R.autoClear = false; try { return f(); } catch (e) {} finally { R.setRenderTarget(old); R.autoClear = ac; } };
    const next = () => again(k > 2 ? 0 : 350), speck = () => { this.due = () => { const none = L.filter(p => p.g.instanceCount === 0); for (const p of none) p.g.instanceCount = 1; into(() => R.render(S, C)); for (const p of none) p.g.instanceCount = 0; next(); }; };
    if (a.dry) return speck(); const w = into(() => R.compileAsync(S, C, this.scene)); if (w) w.then(speck, next); else next();
  }
  /** the same thing in lumps */
  ruin(o, far) {
    const to = far ? "V" : "W"; if (o[to]) return o[to]; while (!this.slice(o, far)); const I = new Inst(far ? o.cutV : o.cut, far ? 24 : 14, { iP: 4, iQ: 4, iB: 4, iV: 4, iF: 4 }), R = this.mats[o.th].ruin, m = [I.mesh(R[0], 0)]; if (o.mir) m.push(I.mesh(R[1], 4)); for (const x of m) { x.visible = false; this.scene.add(x); } this.pot.push({ g: I.geo, m: R[0], dry: 1 }); if (!this.busy) this.stir(); return (o[to] = { I, m, L: [] });
  }
  /** the sky photo of a world, fetched when it is next */
  photo(th, slot) { const n = LIGHT[th].sky; if (!n) return null; if (!this.sky[n]) { this.sky[n] = this.grey; this.loader.load(this.url("sky_" + n), (t) => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; this.sky[n] = t; this.lights(); }); } return this.sky[n]; }
  lights() {
    const u = this.u; [this.wi, this.ni].forEach((i, k) => { if (i < 0) return; const th = this.theme(i), L = LIGHT[th]; u.uHz.value[k].set(L.hz); u.uTop.value[k].set(L.top); u.uBot.value[k].set(L.bot); u.uSunC.value[k].set(L.sun); u.uSunD.value[k].set(...L.dir).normalize(); u.uEat.value[k].set(...L.eat); u.uFog.value[k].set(...L.fog); u.uTh.value[k] = themeIndex(th); const s = this.photo(th, k); (k ? u.tSky1 : u.tSky0).value = s || this.grey; u.uHas.value.setComponent(k, s && s !== this.grey ? 1 : 0); });
  }
  aim(i) { const S = STAGES[i % 7], L = LIGHT[S.theme]; this._pal = { sky1: col(S.sky1), tileB: col(S.tileB), primary: col(S.primary), secondary: col(S.secondary), sunCol: col(S.sunCol) }; this.envT = { hor: col(L.hz), zen: col(L.top).lerp(col(L.hz), 0.25).multiplyScalar(L.bright > 0.5 ? 0.95 : 0.6), gnd: col(L.bot).multiplyScalar(0.5), key: col(L.sun), bright: L.bright, wet: L.wet, tape: L.tape, sat: L.sat, bloom: L.bloom }; }
  /** you are in world i now */
  setStage(i) { this.wi = i % 7; if (this.ni === this.wi) { this.ni = -1; this.gate = -1e9; for (const q of this.marks ? this.marks.L : []) q.zone = 0; if (this.marks) this.marks.dirty = true; } this.aim(i); this.lights(); this.dirty = true; }
  snap() { const E = this.env, T = this.envT; for (const k of ["hor", "zen", "gnd", "key"]) E[k].copy(T[k]); for (const k of ["bright", "wet", "tape", "sat", "bloom"]) E[k] = T[k]; }
  /** the doorway at z, and what is on the other side */
  placeGate(z, next) { this.want = { z, next: next % 7 }; }
  gatePulse() {}
  reset(z) { this.gate = -1e9; this.ni = -1; this.want = null; this.dirty = true; this.u.uGate.value = -1e9; this.hurt.clear(); this.marks.clear(); this.dust.clear(); for (const W of this.ruined()) W.L.length = 0; for (const s of this.sch || []) s.z = 1e9; for (const b of this.bub || []) b.z = 1e9; }
  *ruined() { const L = []; for (const n in this.sets) L.push(...this.sets[n].list); for (const n in this.gates) L.push(this.gates[n].o); for (const o of L) { if (o.W) yield o.W; if (o.V) yield o.V; } }
  update(dt, camZ, _i, cam) {
    this.t += dt; const E = this.env, T = this.envT, k = Math.min(1, dt * 3.2); for (const c of ["hor", "zen", "gnd", "key"]) E[c].lerp(T[c], k); for (const c of ["bright", "wet", "tape", "sat", "bloom"]) E[c] += (T[c] - E[c]) * k;
    if (this.want && camZ - this.want.z < Math.min(230, LIGHT[this.theme(this.wi)].fog[1] + 10)) { this.gate = this.want.z; this.ni = this.want.next; this.want = null; this.lights(); this.dirty = true; }
    this.u.uGate.value = this.ni >= 0 ? this.gate : -1e9; this.u.uRound.value = ROUND.includes(this.theme(this.wi)) ? 1 : 0; this.set(this.theme(this.wi)); if (this.ni >= 0) this.set(this.theme(this.ni)); const on = this.ni >= 0, z0 = camZ + 12, zg = on ? Math.min(z0, this.gate) : camZ - 600, F = this.floors, A = this.mats[this.theme(this.wi)].floor; F[0].material = A[0]; F[0].position.z = z0; F[0].scale.z = Math.max(0.01, z0 - zg); F[1].visible = F[2].visible = on; if (on) { F[1].material = A[1]; F[2].material = this.mats[this.theme(this.ni)].floor[2]; for (const f of [F[1], F[2]]) { f.position.z = zg; f.scale.z = 600; } } this.mirror = this.set(this.theme(this.wi)).floor > 0.05 || (on && this.set(this.theme(this.ni)).floor > 0.05); this.dome.material = this.skyM[on ? 1 : 0]; this.dome.position.copy(cam);
    const kz = Math.floor(camZ / 3); if (this.dirty || kz !== this.kz) { this.kz = kz; this.dirty = false; this.fill(camZ); } this.fly(); this.marks.update(camZ); this.dust.update(dt); this.alive(dt, camZ, cam);
  }
  /** write the visible pieces of both worlds into their buffers */
  fill(camZ) {
    const all = (f) => { for (const n in this.sets) for (const p of this.sets[n].list) for (const S of [p, p.K, p.F]) if (S) for (const w of [0, 1]) f(S, w); }; all((p, w) => { p.I[w].begin(); for (const m of p.M[w]) m.visible = false; }); let ln = 0; const H = this.hurt;
    const zones = [[this.wi, 1e9, 0]]; if (this.ni >= 0) zones.push([this.ni, this.gate, 1]);
    for (const [w, from, zone] of zones) {
      const th = this.theme(w), S = this.set(th), mf = camZ - Math.min(130, LIGHT[th].fog[1] * 0.78);
      for (const p of S.list) {
        const q = p.q; if (this.title && q.shy) continue; const off = q.off || 0, L = q.L, k0 = Math.floor((-(camZ + BEHIND) - off) / L), k1 = Math.floor((-(camZ - p.far) - off) / L) + 1, id = w * 24 + p.qi;
        for (let k = k0; k <= k1; k++) for (let s = 1; s >= (q.both ? -1 : 1); s -= 2) for (let j = 0; j < (q.n || 1); j++) {
          const key = ((id * 4e5 + k + 1e5) * 4 + j) * 2 + (s > 0 ? 1 : 0), hurt = H.get(key) || 0; if (hurt === GONE) continue; const r = hsh(k * 1.37 + s * 5.3 + w * 3.1), o = q.at(k, s, r, j, (i) => H.get((((w * 24 + i) * 4e5 + k + 1e5) * 4) * 2 + (s > 0 ? 1 : 0)) === GONE); if (!o) continue; const z = -(k * L + off) + (o.z || 0); if (zone && z > from) continue;
          const sc = o.s || 1, yaw = o.yaw || 0, f = o.f || (q.both && !o.x ? s : 1), B = zone || (this.ni >= 0 && z + (yaw ? -p.rad : p.zmin) * sc < this.gate) ? 1 : 0, I = (hurt && p.K ? p.K : p.F && camZ - z > p.ld ? p.F : p).I[B]; if (I.n >= I.max) continue; const n = I.n++ * 4; if (z > mf) I.n2 = I.n; const P = I.a.iP, Z = I.a.iQ;
          P[n] = o.x; P[n + 1] = o.y; P[n + 2] = z; P[n + 3] = yaw; Z[n] = sc; Z[n + 1] = r; Z[n + 2] = f; Z[n + 3] = zone + 2 * (p.K ? hurt : 0);
          const e = this.pool[ln] || (this.pool[ln] = {}); this.live[ln++] = e; e.o = p; e.key = key; e.x = o.x; e.y = o.y; e.z = z; e.c = Math.cos(yaw); e.s = Math.sin(yaw); e.yaw = yaw; e.sc = sc; e.f = f; e.r = r; e.zone = zone; e.side = s; e.R = p.rad * sc; e.w = w;
        }
      }
    }
    all((p, w) => { p.I[w].end(); if (p.I[w].n) for (const m of p.M[w]) m.visible = true; });
    for (const n in this.gates) { const G = this.gates[n]; G.a.visible = G.b.visible = false; }
    for (const q of this.rims) q.visible = false;
    if (this.ni >= 0 && camZ > this.gate - 6) { const th = this.theme(this.wi), G = this.gateOf(th), key = -1 - Math.round(-this.gate); if (H.get(key) === GONE) { const q = this.rims[ROUND.includes(th) ? 1 : 0]; q.position.z = this.gate + 0.02; q.visible = true; } else { G.I.begin(); G.I.n = 1; G.I.a.iP.set([0, 0, this.gate + 0.01, 0]); G.I.a.iQ.set([1, 0.5, 1, 0]); G.I.end(); G.a.visible = true; G.b.visible = this.sets[th].floor > 0.05; const e = this.pool[ln] || (this.pool[ln] = {}); this.live[ln++] = e; Object.assign(e, { o: G.o, key, x: 0, y: 0, z: this.gate, c: 1, s: 0, yaw: 0, sc: 1, f: 1, r: 0.5, zone: 0, side: 1, R: G.o.rad, w: this.wi }); } }
    this.live.length = ln;
  }

  /* ---- being run into ---- */
  /** does the line a → b go through the doorway? */
  door(ax, ay, az, bx, by, bz) { if (this.ni < 0 || az < this.gate || bz > this.gate) return false; const t = (this.gate - az) / (bz - az || 1e-6), x = Math.abs(ax + (bx - ax) * t), y = ay + (by - ay) * t; return x < DOOR.w && y < DOOR.h; }
  /** the first thing on the way from a to b (something R thick). thru: it is already on the other side of the door. → { e, t, n: the face } */
  trace(ax, ay, az, bx, by, bz, R, thru, skip) {
    const H = this.hurt;
    const zl = Math.min(az, bz) - R, zh = Math.max(az, bz) + R; let best = null, bt = 1; if (!thru) thru = this.door(ax, ay, az, bx, by, bz) ? 1 : 0;
    for (const e of this.live) {
      if (e.z - e.R > zh || e.z + e.R < zl || (e.zone ? !thru : thru && e.z < this.gate - 1) || (skip && skip.has(e.key))) continue; const q = e.o.q, h = H.get(e.key); if (h === GONE || (h && q.keep && h >= (q.hp || 1))) continue; const i = 1 / e.sc, r = R * i, X = ax - e.x, Y = (ay - e.y) * i, Z = az - e.z, x = (e.c * X - e.s * Z) * i * e.f, z = (e.s * X + e.c * Z) * i, DX = bx - ax, DZ = bz - az, dx = (e.c * DX - e.s * DZ) * i * e.f, dy = (by - ay) * i, dz = (e.s * DX + e.c * DZ) * i;
      if (q.dome) { const [A, B, C] = q.dome, a = (dx / A) ** 2 + (dy / B) ** 2 + (dz / C) ** 2, b = x * dx / A / A + Y * dy / B / B + z * dz / C / C, c = (x / A) ** 2 + (Y / B) ** 2 + (z / C) ** 2 - 1, D = b * b - a * c; if (D <= 0) continue; const t = (-b - Math.sqrt(D)) / a; if (t < 0 || t >= bt) continue; const nx = (x + dx * t) / A / A, ny = (Y + dy * t) / B / B, nz = (z + dz * t) / C / C, l = Math.hypot(nx, ny, nz); bt = t; best = { e, t, n: this.face(e, nx / l, ny / l, nz / l) }; continue; }
      for (const b of q.hit) {
        let t0 = 0, t1 = bt, ax2 = -1, sg = 1, ok = true;
        for (let k = 0; k < 3; k++) { const o = k === 0 ? x : k === 1 ? Y : z, d = k === 0 ? dx : k === 1 ? dy : dz, lo = b[k] - r, hi = b[k + 3] + r; if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } continue; } let u = (lo - o) / d, v = (hi - o) / d, s = -1; if (u > v) { const w = u; u = v; v = w; s = 1; } if (u > t0) { t0 = u; ax2 = k; sg = s; } if (v < t1) t1 = v; if (t0 > t1) { ok = false; break; } }
        if (!ok || t0 >= bt) continue; bt = t0; if (ax2 < 0) { ax2 = 2; sg = 1; } best = { e, t: t0, n: this.face(e, ax2 === 0 ? sg : 0, ax2 === 1 ? sg : 0, ax2 === 2 ? sg : 0) };
      }
    }
    return best;
  }
  face(e, x, y, z) { x *= e.f; return [e.c * x + e.s * z, y, -e.s * x + e.c * z]; }
  /** everything that comes within R of a point, nearest first: [{ e, d, x, y, z }] */
  near(x, y, z, R, all) {
    const L = [], H = this.hurt; for (const e of this.live) { if (e.zone || H.get(e.key) === GONE || e.z - e.R > z + R || e.z + e.R < z - R || (!all && e.o.q.how === STAY)) continue; const q = e.o.q, X = x - e.x, Z = z - e.z, i = 1 / e.sc, px = (e.c * X - e.s * Z) * i * e.f, py = (y - e.y) * i, pz = (e.s * X + e.c * Z) * i; let bd = 1e9, B = null; for (const b of q.hit) { const cx = Math.max(b[0], Math.min(b[3], px)), cy = Math.max(b[1], Math.min(b[4], py)), cz = Math.max(b[2], Math.min(b[5], pz)), d = Math.hypot(cx - px, cy - py, cz - pz) * e.sc; if (d < bd) { bd = d; B = [cx, cy, cz]; } } if (bd > R) continue; const w = this.face(e, B[0] * e.sc, B[1] * e.sc, B[2] * e.sc); L.push({ e: Object.assign({}, e), d: bd, x: e.x + w[0], y: e.y + w[1], z: e.z + w[2] }); }
    return L.sort((a, b) => a.d - b.d);
  }
  /** n panels, here and there, of a ceiling that is made of them: the same as near() gives */
  panels(z, n) { const L = []; for (const e of this.live) if (e.o.q.tile && !e.zone && e.z < this.u.uCam.value.z - 4 && Math.abs(e.z - z) < 44) for (let i = 0; i < 3; i++) { const q = { e: Object.assign({}, e), x: e.side * Math.random() * 6, y: 7.4, z: e.z - Math.random() * 5.9, o: Math.random() }; q.d = Math.hypot(q.x, q.z - z); L.push(q); } return L.sort((a, b) => a.o - b.o).slice(0, n); }
  /** Something hits e at (x, y, z), going v, with so much force. → { st: what it sounds like, kg, broke, id } or null if it was already gone */
  wreck(e, x, y, z, n, v, force, sure) {
    const q = e.o.q, H = this.hurt, h = H.get(e.key) || 0, hard = Math.min(1.6, 0.5 + force * 0.09); if (h === GONE) return null; const out = { st: q.st, id: q.id, kg: 0, broke: false, e, core: lin(q.core || 0xcfc8ba), cell: q.cell * e.sc, big: e.o.top * e.sc };
    if (q.how === STAY) {
      if (q.tile) { const X = Math.abs(x), S = q.tile, i = Math.floor(X / S), k = Math.floor((e.z - z) / S), key = "t" + e.key + "," + i + "," + k; if (this.hurt.get(key)) return out; this.hurt.set(key, 1); this.marks.add(Math.sign(x || 1) * (i + 0.5) * S, 7.4, e.z - (k + 0.5) * S, [0, -1, 0], S * 0.47, 2, lin(0xd9d2b4), e.zone, e.key, 0.12); out.tile = [Math.sign(x || 1) * (i + 0.5) * S, 7.3, e.z - (k + 0.5) * S, S]; out.kg = q.kg; out.broke = true; const id = i, jd = k % 3; out.lamp = id % 2 === 1 && jd === 2; return out; }
      if (n) this.marks.add(x, y, z, n, q.st === "turf" ? hard * 1.6 : hard, q.st === "turf" ? 1 : 0, q.st === "turf" ? lin(0x5a3a1c) : out.core, e.zone, e.key); return out;
    }
    const need = q.keep ? 1 : q.hp || 1; if (h + 1 < need && !sure && force < 5) { H.set(e.key, h + 1); if (n) this.marks.add(x, y, z, n, hard * 1.15, 0, out.core, e.zone, e.key); out.hurt = true; return out; }
    if (q.keep) { if (h >= (q.hp || 1)) return out; H.set(e.key, h + 1); this.dirty = true; if (h) { out.again = h; return out; } } else H.set(e.key, GONE);
    this.dirty = true; this.marks.drop(e.key); out.broke = true; out.kg = Math.round(q.kg * Math.min(3, e.sc * e.sc));
    const W = e.o.V && this.u.uCam.value.z - e.z > 16 ? e.o.V : this.ruin(e.o); if (W.L.length >= W.I.max) W.L.shift(); const fx = q.foot ? this.face(e, q.foot[0] * e.sc, 0, q.foot[2] * e.sc) : [0, 0, 0], big = e.o.top * e.sc, head = Math.atan2(v ? v[2] : -1, v ? v[0] : 0) + (Math.random() - 0.5) * 0.9, up = e.y > 1 && !q.stand, ground = q.how === DROP || up ? Math.min(0, e.y) : e.y;
    let te = 0.62 * Math.sqrt(Math.max(1, big)) * (q.how === FALL ? 1 : 0), life = 1.9; if (up) te = 0; if (q.how === FALL) life = te + 1.5; if (q.how === DROP) life = Math.sqrt((big + Math.max(0, e.y)) * 2 / 13) + 1.6; if (q.how === CLOTH) { life = 2.7; te = e.o.top * e.sc; } if (q.how === POP) life = 1 + Math.min(1.6, big / 6); if (q.how === DRIFT) life = 3.4;
    /* it goes over the way it was pushed: the axis is square to that */
    W.L.push({ t0: this.t + (q.slow || 0), P: [e.x, e.y, e.z, e.yaw], Q: [e.sc, e.r, e.f, e.zone], B: [x, y, z], V: [q.how === FALL && up ? DROP : q.how, head + Math.PI / 2, Math.min(7, 2.3 + force * 0.36) * Math.max(1, Math.sqrt(q.cell * e.sc) * 0.9), life], F: [e.x + fx[0], ground, e.z + fx[2], te] }); out.dir = q.how === FALL && te ? [Math.cos(head), Math.sin(head)] : null; out.te = q.how === FALL ? te : q.how === DROP ? Math.sqrt(Math.max(0, e.y + q.hit[0][1] * e.sc - ground) * 2 / 13) : 0; out.slow = q.slow || 0; return out;
  }
  /** what is coming apart just now */
  fly() { for (const W of this.ruined()) { const I = W.I, A = I.a; if (!W.L.length) { if (W.on) { W.on = false; for (const m of W.m) m.visible = false; } continue; } let n = 0; for (const q of W.L) if (this.t - q.t0 < q.V[3] + 0.25) W.L[n++] = q; W.L.length = n; I.begin(); for (const q of W.L) { const i = I.n++ * 4; A.iP.set(q.P, i); A.iQ.set(q.Q, i); A.iB.set(q.B, i); A.iB[i + 3] = Math.max(0, this.t - q.t0); A.iV.set(q.V, i); A.iF.set(q.F, i); } I.end(); W.on = I.n > 0; for (const m of W.m) m.visible = W.on; } }
  groundCol(x, z) { return lin(GROUND[this.theme(this.ni >= 0 && z < this.gate && Math.abs(x) < DOOR.w ? this.ni : this.wi)](x)[1]); }
  /** the sheets of glass a thing has, where they are: [corner, along, up] */
  panes(e) { const f = (v) => this.face(e, v[0] * e.sc, v[1] * e.sc, v[2] * e.sc); return (e.o.q.panes || []).map(([o, u, v]) => { const c = f(o); return [[e.x + c[0], e.y + c[1], e.z + c[2]], f(u), f(v)]; }); }
  /** something lands on the floor. → what it sounds like */
  land(x, z, force) { const inside = this.ni >= 0 && z < this.gate && Math.abs(x) < DOOR.w, th = this.theme(inside ? this.ni : this.wi), [kind, c, st] = GROUND[th](x), size = Math.min(1.5, 0.42 + force * 0.08); if (th === "dream" && force > 3.5 && Math.abs(x) < 40) { const S = 2.2, X = (Math.round(x / S - 0.5) + 0.5) * S, Z = (Math.round(z / S - 0.5) + 0.5) * S, key = "f" + X + "," + Z; if (!this.hurt.get(key)) { this.hurt.set(key, 1); this.marks.add(X, 0, Z, [0, 1, 0], S * 0.5, 2, lin(0xf3d8e2), inside ? 1 : 0, null, 0.45); return { st, tile: [X, 0, Z, S] }; } } this.marks.add(x, 0, z, [0, 1, 0], kind === 3 ? 1.5 + size : size, kind, lin(c), inside ? 1 : 0, null); return { st, kind }; }
  /* ---- fish, bubbles, drifting specks ---- */
  life(scene) {
    /* a fish: a lofted body, flat fins, two eyes. aK: 0 body 1 fin 2 eye */
    const v = [], nn = [], kk = [], ix = [], X = [0.5, 0.45, 0.35, 0.2, 0.02, -0.15, -0.29, -0.36], hh = [0.012, 0.06, 0.115, 0.165, 0.16, 0.105, 0.05, 0.04], hw = [0.01, 0.034, 0.056, 0.072, 0.066, 0.043, 0.02, 0.01], N = 12, put = (p, n, k) => { v.push(...p); const l = Math.hypot(...n) || 1; nn.push(n[0] / l, n[1] / l, n[2] / l); kk.push(k); return kk.length - 1; };
    X.forEach((x, j) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), sl = j ? (hh[j] - hh[j - 1]) / (X[j - 1] - X[j]) : 1; put([x, q * hh[j] * (q < 0 ? 1.06 : 1), c * hw[j]], [sl * 0.8, q / hh[j] * 0.06, c / hw[j] * 0.03], 0); } }); for (let j = 0; j < 7; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; ix.push(a, b, b + N, a, b + N, a + N); }
    const fin = (P, dz) => { const o = P.map(p => put([p[0], p[1], p[2] || 0], [0.1, 0.55, dz || 0.8], 1)); for (let i = 1; i < o.length - 1; i++) ix.push(o[0], o[i], o[i + 1]); }; fin([[-0.33, 0], [-0.5, 0.13], [-0.66, 0.23], [-0.61, 0.08], [-0.54, 0], [-0.61, -0.08], [-0.66, -0.23], [-0.5, -0.13]]); fin([[0.14, 0.15], [0.05, 0.25], [-0.06, 0.27], [-0.2, 0.21], [-0.23, 0.08], [0, 0.13]]); fin([[-0.02, -0.15], [-0.1, -0.25], [-0.2, -0.2], [-0.2, -0.08]]); for (const e of [-1, 1]) fin([[0.2, -0.05, e * 0.06], [0.1, -0.12, e * 0.15], [0.02, -0.11, e * 0.13], [0.1, -0.05, e * 0.065]], e);
    for (const e of [-1, 1]) { const c = put([0.37, 0.025, e * 0.062], [0, 0.2, e], 2), o = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return put([0.37 + Math.cos(a) * 0.021, 0.025 + Math.sin(a) * 0.021, e * 0.052], [Math.cos(a) * 0.5, Math.sin(a) * 0.5, e], 2); }); for (let i = 0; i < 8; i++) ix.push(c, o[i], o[(i + 1) % 8]); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute("aK", new THREE.Float32BufferAttribute(kk, 1)); g.setIndex(ix);
    this.fi = new Inst(g, 60, { iP: 4, iQ: 4 }); this.fish = Array.from({ length: 48 }, (_, k) => ({ s: k >> 3, o: [hsh(k) * 2.6 - 1.3, hsh(k + 50) * 1.4 - 0.7, hsh(k + 90) * 2.8 - 1.4], h: hsh(k * 3) })); this.sch = Array.from({ length: 6 }, () => ({ z: 1e9, f: 0 }));
    const fm = this.fi.mesh(new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: COMMON + `attribute vec4 iP, iQ; attribute float aK; varying vec3 vN, vW, vL; varying float vK, vS, vH; void main(){ vec3 p = position; vL = p; vK = aK; vH = iQ.y; vS = iQ.z > .5 ? 0. : iQ.y > .8 ? 1. : 2.; p.y *= vS < .5 ? 1. : vS < 1.5 ? 1.55 : .74; float tail = .5 - p.x; p.z += sin(uTime * (7. + iQ.w * 14.) + iQ.y * 20. - p.x * 5.) * (.03 + .1 * tail) * tail; p *= iQ.x; float s = sin(iP.w), c = cos(iP.w); mat2 R = mat2(c, -s, s, c); p.xz = R * p.xz; vN = normal; vN.xz = R * vN.xz; vW = p + iP.xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, fragmentShader: COMMON + `varying vec3 vN, vW, vL; varying float vK, vS, vH; void main(){ if (vW.z < uGate && through(vW)) discard; vec3 n = normalize(vN), v = normalize(uCam - vW), c; if (dot(n, v) < 0.) n = -n;
      if (vS < .5) c = mix(vec3(1., .33, .07), vec3(1., .93, .84), smoothstep(.46, .56, vn(vec2(vL.x * 6. + vH * 40., vL.y * 7. + vH * 9.)))); else if (vS < 1.5) { c = mix(vec3(1., .78, .2), vec3(.08, .1, .14), smoothstep(.55, .8, sin(vL.x * 17. + 1.2)) * step(vK, .5)); } else c = mix(vec3(.86, .95, .96), vec3(.16, .42, .5), smoothstep(-.02, .1, vL.y)) * (1. + .35 * smoothstep(.012, .0, abs(vL.y - .02)));
      if (vK < .5) { vec2 q = vec2(vL.x * 34., vL.y * 34.); q.x += .5 * mod(floor(q.y), 2.); c *= .9 + .16 * smoothstep(.5, .1, length(fract(q) - .5)) * step(vL.x, .3); c *= 1. - .3 * smoothstep(.012, .0, abs(vL.x - .29 + vL.y * vL.y * 3.)); } else if (vK < 1.5) c = mix(c, vec3(1.), .2) * (.72 + .3 * sin(atan(vL.y, vL.x + .3) * 40.)); else c = mix(vec3(.01), vec3(1.), step(.93, n.y * .6 + .55));
      float l = .42 + .42 * n.y + .4 * pow(max(0., n.y), 3.) + caustic(vW.xz * .9) * .5 * max(0., n.y), sp = pow(max(0., dot(reflect(-v, n), vec3(-.2, .96, .2))), 20.); gl_FragColor = vec4(fogged(c * l * uTop[0] + sp * .55 * step(vK, .5), vW, 0) * uGrade, 1.); ` + TAIL + `}` }), 0); scene.add(fm); this.fm = fm;
    this.bi = new Inst(new THREE.PlaneGeometry(2, 2), 90, { iP: 4, iQ: 4 }); this.bub = Array.from({ length: 26 }, (_, k) => ({ z: 1e9, x: 0, y: 0, r: 0.2, v: 0.5, p: hsh(k) * 6 }));
    const bm = this.bi.mesh(new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: COMMON + `attribute vec4 iP, iQ; varying vec2 vU; varying vec3 vW; varying float vA, vK; void main(){ vU = position.xy; vW = iP.xyz; vA = iQ.x; vK = iQ.y; vec4 m = viewMatrix * vec4(iP.xyz, 1.); m.xy += position.xy * iP.w * (1. + .05 * sin(uTime * 3. + iP.x * 9.) * vec2(1., -1.)); gl_Position = projectionMatrix * m; }`, fragmentShader: COMMON + `varying vec2 vU; varying vec3 vW; varying float vA, vK; void main(){ if (vW.z < uGate && through(vW)) discard; float r = length(vU); if (r > 1.) discard; if (vK > .5) { gl_FragColor = vec4(uHz[0] * 1.3 + .1, (1. - r) * vA); } else { float rim = smoothstep(.72, .98, r) * smoothstep(1., .96, r); vec3 c = mix(vec3(1.), rainbow(r * 1.4 + vU.x * .5 + .1), .35); float hi = smoothstep(.2, .05, length(vU - vec2(-.42, .48))) + .4 * smoothstep(.14, .04, length(vU - vec2(.45, -.5))); gl_FragColor = vec4(c * uGrade, (rim * .62 + hi * .9 + .035) * vA); } ` + TAIL + `}` }), 6); scene.add(bm); this.bm = bm; this.mote = Array.from({ length: 60 }, () => ({ z: 1e9, x: 0, y: 0 }));
  }
  alive(dt, camZ, cam) {
    const th = this.theme(this.wi), mall = th === "mall", on = mall || th === "aero", F = this.fi, B = this.bi; F.begin(); B.begin(); this.fm.visible = mall; this.bm.visible = on; const rnd = (a, b) => a + Math.random() * (b - a);
    if (mall) {
      for (const s of this.sch) { if (s.z > camZ + 2 || s.z === 1e9) { s.z = camZ - rnd(18, 80); s.x = rnd(-5, 5); s.y = rnd(3.4, 8); s.a = rnd(-0.5, 0.5) + (Math.random() < 0.5 ? 0 : Math.PI); s.v = rnd(0.7, 1.6); s.k = Math.random() < 0.3 ? 1 : 0; } s.f = Math.max(0, (s.f || 0) - dt * 0.7); const V = s.v * (1 + s.f * 6); s.a += Math.sin(this.t * 0.4 + s.y) * dt * 0.35; s.x += Math.cos(s.a) * V * dt; s.z -= Math.sin(s.a) * V * dt * 0.7; if (Math.abs(s.x) > 5.6) { s.a = Math.PI - s.a; s.x = Math.sign(s.x) * 5.5; } }
      for (const f of this.fish) { const s = this.sch[f.s]; const n = F.n++ * 4; const w = 1 + s.f * 1.3; F.a.iP[n] = s.x + f.o[0] * w + Math.sin(this.t * 0.8 + f.h * 9) * 0.25; F.a.iP[n + 1] = s.y + f.o[1] * w + Math.sin(this.t + f.h * 20) * 0.12; F.a.iP[n + 2] = s.z + f.o[2] * w; F.a.iP[n + 3] = s.a; F.a.iQ[n] = 0.34 + f.h * 0.22; F.a.iQ[n + 1] = f.h; F.a.iQ[n + 2] = s.k; F.a.iQ[n + 3] = s.f; }
      for (const m of this.mote) { if (m.z > camZ - 0.6) { m.x = rnd(-5, 5); m.y = rnd(0.2, 7); m.z = camZ - rnd(3, 34); } m.y -= dt * 0.07; if (m.y < 0) m.y = 7; const n = B.n++ * 4; B.a.iP[n] = m.x; B.a.iP[n + 1] = m.y; B.a.iP[n + 2] = m.z; B.a.iP[n + 3] = 0.022; B.a.iQ[n] = 0.55; B.a.iQ[n + 1] = 1; }
    }
    if (on) for (const b of this.bub) { if (b.z > camZ - 1 || b.y > (mall ? 8.4 : 9)) { const far = mall ? 45 : 70; b.x = (Math.random() < 0.5 ? -1 : 1) * rnd(mall ? 1 : 3, mall ? 5.5 : 14); b.y = mall ? 0.1 : rnd(0, 3); b.z = camZ - rnd(8, far); b.r = mall ? rnd(0.04, 0.13) : rnd(0.16, 0.5); b.v = mall ? rnd(0.8, 1.6) : rnd(0.25, 0.7); } b.y += b.v * dt; b.x += Math.sin(this.t * 1.6 + b.p) * dt * 0.25; const n = B.n++ * 4; B.a.iP[n] = b.x; B.a.iP[n + 1] = b.y; B.a.iP[n + 2] = b.z; B.a.iP[n + 3] = b.r; B.a.iQ[n] = Math.min(1, (camZ - b.z) * 0.25); B.a.iQ[n + 1] = 0; }
    F.end(); B.end();
  }
  /** fish near a bang turn away and are gone */
  scare(x, y, z, R) { if (this.theme(this.wi) !== "mall") return; for (const s of this.sch) { const d = Math.hypot(s.x - x, s.y - y, s.z - z); if (d < R + 3) { s.f = 1; s.a = Math.atan2(-(s.z - z), s.x - x); } } }
  /** bubbles the line a → b runs through are no more. → where they were */
  prick(ax, ay, az, bx, by, bz) { const th = this.theme(this.wi); if (th !== "mall" && th !== "aero") return null; let L = null; const dx = bx - ax, dy = by - ay, dz = bz - az, l = dx * dx + dy * dy + dz * dz + 1e-9; for (const b of this.bub) { if (b.z > 1e8) continue; const t = Math.max(0, Math.min(1, ((b.x - ax) * dx + (b.y - ay) * dy + (b.z - az) * dz) / l)); if (Math.hypot(ax + dx * t - b.x, ay + dy * t - b.y, az + dz * t - b.z) < b.r + 0.24) { (L = L || []).push([b.x, b.y, b.z, b.r]); b.z = 1e9; } } return L; }
}
