/* SHATTER RUN // shards.js — broken glass. Each pane is really cut into tiling triangles; every piece is one
   instance whose whole flight (burst → tumble → sucked into the player) runs in the vertex shader, so a
   60-tile collapse costs one buffer write and one draw call. */
import * as THREE from "three";
import { HEAD, TAIL, mat } from "./gpu.js?v=52";

function prism() {
  // three corners × two faces; aW picks the corner, aS the face, aN the local normal hint
  const w = [], s = [], n = [];
  const v = (c, f, nx) => { w.push(c === 0 ? 1 : 0, c === 1 ? 1 : 0, c === 2 ? 1 : 0); s.push(f); n.push(nx); };
  v(0, 1, 1); v(1, 1, 1); v(2, 1, 1); v(0, -1, -1); v(2, -1, -1); v(1, -1, -1);
  for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { v(a, 1, 0); v(a, -1, 0); v(b, -1, 0); v(a, 1, 0); v(b, -1, 0); v(b, 1, 0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(w, 3));
  g.setAttribute("aS", new THREE.Float32BufferAttribute(s, 1));
  g.setAttribute("aN", new THREE.Float32BufferAttribute(n, 1));
  return g;
}
const VERT = HEAD + /* glsl */`
  uniform float uMir;
  attribute float aS, aN; attribute vec4 iO, iV, iA, iB, iC;
  varying vec3 vN, vW, vC; varying float vK, vE;
  mat3 rot(vec3 a, float t){ float s = sin(t), c = cos(t), o = 1. - c;
    return mat3(o*a.x*a.x+c, o*a.x*a.y+a.z*s, o*a.z*a.x-a.y*s, o*a.x*a.y-a.z*s, o*a.y*a.y+c, o*a.y*a.z+a.x*s, o*a.z*a.x+a.y*s, o*a.y*a.z-a.x*s, o*a.z*a.z+c); }
  void main(){
    float t = uTime - iO.w, life = iC.w;
    if (t < 0. || t > life) { gl_Position = vec4(2., 2., 2., 1.); return; }
    float k = t / life, id = float(gl_InstanceID), g = 7.2, sc = 1. - smoothstep(.72, 1., k);
    vec3 ax = normalize(vec3(h11(id) - .5, h11(id + 7.) - .5, h11(id + 13.) - .5) + 1e-3);
    sc *= mix(.25, 1., smoothstep(.8, 6., distance(iO.xyz + iV.xyz * t * .6, uCam)));   // never a windscreen-sized shard
    vec3 l = vec3(iA.xy * position.x + iA.zw * position.y + iB.xy * position.z, aS * iB.w) * sc;
    /* time of the first touch of the floor: after it a piece hops once, then slides and lies flat */
    float vy = iV.y, y0 = max(.05, iO.y - .03), tf = (vy + sqrt(max(0., vy * vy + 4. * g * y0))) / (2. * g), td = max(0., t - tf), hop = abs(2. * g * tf - vy) * .22, th = hop / g, u = min(td, th);
    float dr = (1. - exp(-1.2 * min(t, tf))) / 1.2 + (1. - exp(-4.5 * td)) / 4.5 * .5;
    vec3 p = iO.xyz + vec3(iV.x, 0., iV.z) * dr; p.y = t < tf ? iO.y + vy * t - g * t * t : .03 + max(0., hop * u - g * u * u);
    float spin = iV.w * (min(t, tf) + .3 * (1. - exp(-5. * td))), flat_ = smoothstep(0., .25, td - th * .6);
    mat3 R = rot(ax, spin); float cr = cos(iB.z), sr = sin(iB.z); mat3 Z = mat3(cr, sr, 0., -sr, cr, 0., 0., 0., 1.);
    vec3 q = R * (Z * l), lie = Z * l; lie = vec3(lie.x, lie.z + .02, lie.y); q = mix(q, lie, flat_); p += q;
    vec2 e = position.x > .5 ? iA.zw - iA.xy : (position.y > .5 ? iB.xy - iA.zw : iA.xy - iB.xy);
    vec3 n = aN != 0. ? vec3(0., 0., aN) : normalize(vec3(e.y, -e.x, 0.) + 1e-4), nl = Z * n; vN = mix(R * nl, vec3(nl.x, nl.z, nl.y), flat_);
    vC = iC.rgb; vK = k; vE = aN == 0. ? 1. : 0.; p.y = mix(p.y, -p.y, uMir); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const FRAG = HEAD + /* glsl */`
  uniform float uMir; varying vec3 vN, vW, vC; varying float vK, vE;
  vec3 env(vec3 r){ vec3 e = mix(uHor, uZen, smoothstep(.0, .75, r.y)); return mix(uGround, e, smoothstep(-.22, .06, r.y)); }
  void main(){
    vec3 n = normalize(vN), v = normalize(uCam - vW); if (dot(n, v) < 0.) n = -n; float nd = dot(n, v), fr = .06 + .94 * pow(1. - nd, 4.);
    vec3 r = reflect(-v, n), E = env(r); float sp = pow(max(0., dot(r, normalize(vec3(-.35, .8, .5)))), 26.);
    vec3 b = uRefr * (1. - uMir) > .5 ? textureLod(uBack, clamp(gl_FragCoord.xy / uRes + n.xy * .03, .002, .998), 0.).rgb : E * .6;
    vec3 col = b * mix(vec3(1.), vC, .62) + vC * .06; col = mix(col, E, fr * .6); col = mix(col, vC * mix(.9, .55, uBright) + E * .25, vE * .65); col += sp * (.9 + .6 * uKey);
    float dist = length(uCam - vW), a = (.8 + .2 * vE) * smoothstep(.5, 2.4, dist), fog = clamp((uCam.z - vW.z) / uFogD, 0., 1.); col = mix(col, uHor * mix(.55, .95, uBright), fog * fog * .85); if (uMir > .5) a *= .4;
    gl_FragColor = vec4(col, a); ` + TAIL + `}`;

export class Shards {
  constructor(scene, max) {
    this.max = max; this.head = 0; this.time = 0;
    const base = prism(), g = this.geo = new THREE.InstancedBufferGeometry();
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    this.at = {};
    for (const k of ["iO", "iV", "iA", "iB", "iC"]) { const at = this.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); }
    for (let i = 0; i < max; i++) this.at.iO.array[i * 4 + 3] = -99;
    g.instanceCount = max; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const mk = (mir, order) => { const m = new THREE.Mesh(g, mat({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide }, { uMir: { value: mir } })); m.frustumCulled = false; m.renderOrder = order; m.layers.set(mir ? 0 : 1); scene.add(m); return m; };
    this.mir = mk(1, 1); this.mesh = mk(0, 6);
    this.lo = -1; this.cnt = 0;
    this.P = [];
  }
  put(x, y, z, vx, vy, vz, spin, ax, ay, bx, by, cx, cy, roll, th, r, g, b, life, delay) {
    const i = this.head; this.head = (i + 1) % this.max; this.cnt++;
    const o = i * 4, A = this.at, O = A.iO.array, V = A.iV.array, a = A.iA.array, B = A.iB.array, C = A.iC.array;
    O[o] = x; O[o + 1] = y; O[o + 2] = z; O[o + 3] = this.time + (delay || 0); V[o] = vx; V[o + 1] = vy; V[o + 2] = vz; V[o + 3] = spin;
    a[o] = ax; a[o + 1] = ay; a[o + 2] = bx; a[o + 3] = by; B[o] = cx; B[o + 1] = cy; B[o + 2] = roll; B[o + 3] = th; C[o] = r; C[o + 1] = g; C[o + 2] = b; C[o + 3] = life;
  }
  /** cut a w×h pane at (x,y,z), rolled by `roll`, hit at local (ix,iy); q = 0..1 how finely */
  pane(x, y, z, w, h, d, roll, ix, iy, r, g, b, power, q) {
    const nx = Math.max(1, Math.min(4, Math.round(w / (0.62 - 0.26 * q)))), ny = Math.max(1, Math.min(4, Math.round(h / (0.62 - 0.26 * q))));
    const P = this.P, W = nx + 1, cr = Math.cos(roll), sr = Math.sin(roll);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const k = (j * W + i) * 2, jx = i > 0 && i < nx ? (Math.random() - 0.5) * 0.7 : 0, jy = j > 0 && j < ny ? (Math.random() - 0.5) * 0.7 : 0;
      P[k] = ((i + jx) / nx - 0.5) * w; P[k + 1] = ((j + jy) / ny - 0.5) * h;
    }
    const tri = (a, bb, c) => {
      const ax = P[a * 2], ay = P[a * 2 + 1], bx = P[bb * 2], by = P[bb * 2 + 1], cx = P[c * 2], cy = P[c * 2 + 1];
      const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, rx = mx - ix, ry = my - iy, L = Math.hypot(rx, ry) + 0.15, f = power * (0.5 + 0.9 / (0.4 + L));
      const ox = mx * cr - my * sr, oy = mx * sr + my * cr, ux = rx / L * f * 3 + (Math.random() - 0.5) * 3, uy = ry / L * f * 3 + (Math.random() - 0.5) * 3 + 1.8;
      const back = Math.random() < (this.toward || 0.3) ? 0.8 : -1;   // some of it comes at you
      const lit = 0.75 + Math.random() * 0.6;
      this.put(x + ox, y + oy, z, ux * cr - uy * sr * 0.4, uy, back * f * (2.5 + Math.random() * 6), 3 + Math.random() * 11, ax - mx, ay - my, bx - mx, by - my, cx - mx, cy - my, roll, Math.min(0.09, d / 2), r * lit, g * lit, b * lit, 1.5 + Math.random() * 1.1);
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const a = j * W + i, b2 = a + 1, c = a + W, e = c + 1;
      if (Math.random() < 0.5) { tri(a, b2, e); tri(a, e, c); } else { tri(a, b2, c); tri(b2, e, c); }
    }
  }
  /** break a tile of any shape. toward = how much of it comes at you */
  tile(b, ix, iy, pw, toward) {
    this.toward = toward; const x = b.x, y = Math.max(0.05, b.y), z = b.z, o = b.type === 2 || b.type === 6, q = o ? 0.1 : Math.min(1, 0.45 + pw * 0.2);
    if (!b.shp) { if (b.yaw || b.d > b.w * 1.5) this.pane(x, y, z, Math.min(b.w, 1.2), Math.max(0.12, Math.min(1.2, b.h > 0.3 ? b.h : b.d)), 0.1, b.a, 0, 0, b.r, b.gr, b.b, pw, q); else { this.pane(x, y, z, b.w, b.h, b.d, b.a, ix, iy, b.r, b.gr, b.b, pw, q); if (b.d > 0.4 && !o) this.pane(x, y, z - b.d / 2, b.w, b.h, 0.1, b.a, ix, iy, b.r, b.gr, b.b, pw, 0.2); } }
    else { const w = b.w * 0.8, h = Math.min(b.h, 1.6) * 0.85; this.pane(x, y, z + w * 0.3, w, h, 0.06, b.a, 0, 0, b.r, b.gr, b.b, pw, q); this.pane(x, y, z - w * 0.3, w, h, 0.06, b.a, 0, 0, b.r, b.gr, b.b, pw * 0.8, q * 0.6); }
    this.toward = 0;
  }
  /** a burst of small splinters */
  burst(x, y, z, n, sp, size, r, g, b) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), v = sp * (0.35 + Math.random()), q = size * (0.4 + Math.random());
      this.put(x, y, z, Math.cos(a) * s * v, u * v + 2, Math.sin(a) * s * v, 6 + Math.random() * 14, -q, -q * 0.5, q, -q * 0.4, 0, q, a, q * 0.3, r, g, b, 0.5 + Math.random() * 0.8);
    }
  }
  flush() {
    if (!this.cnt) return;
    const n = Math.min(this.cnt, this.max), s = (this.head - n + this.max) % this.max;
    for (const k in this.at) { const at = this.at[k]; at.clearUpdateRanges(); if (s + n <= this.max) at.addUpdateRange(s * 4, n * 4); else { at.addUpdateRange(s * 4, (this.max - s) * 4); at.addUpdateRange(0, (s + n - this.max) * 4); } at.needsUpdate = true; }
    this.cnt = 0;
  }
  clear() { for (let i = 0; i < this.max; i++) this.at.iO.array[i * 4 + 3] = -99; this.cnt = this.max; }
}
