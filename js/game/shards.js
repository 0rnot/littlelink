/* SHATTER RUN // shards.js — broken glass. Each pane is really cut into tiling triangles; every piece is one
   instance whose whole flight (burst → tumble → sucked into the player) runs in the vertex shader, so a
   60-tile collapse costs one buffer write and one draw call. */
import * as THREE from "three";
import { HEAD, TAIL, mat } from "./gpu.js?v=56";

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
  varying vec3 vN, vW, vC, vB; varying float vE;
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
    vC = iC.rgb; vB = position; vE = aN == 0. ? 1. : 0.; p.y = mix(p.y, -p.y, uMir); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  }`;
const FRAG = HEAD + /* glsl */`
  uniform float uMir; varying vec3 vN, vW, vC, vB; varying float vE;
  vec3 env(vec3 r){ vec3 e = mix(uHor, uZen, smoothstep(.0, .75, r.y)); return mix(uGround, e, smoothstep(-.22, .06, r.y)); }
  void main(){
    vec3 n = normalize(vN), v = normalize(uCam - vW); if (dot(n, v) < 0.) n = -n; float nd = dot(n, v), dist = length(uCam - vW), fog = clamp((uCam.z - vW.z) / uFogD, 0., 1.);
    vec3 r = reflect(-v, n), E = env(r); float sp = pow(max(0., dot(r, normalize(vec3(-.35, .8, .5)))), 26.);
#ifdef SOLID
    /* plaster, wood, tin: nothing to see through */
    vec3 col = vC * (mix(uGround, uZen, n.y * .5 + .5) * .55 + uKey * (.16 + .4 * max(0., dot(n, normalize(vec3(-.35, .8, .5))))) + uBright * (.26 + .1 * n.y)) * (1. - .22 * vE) + sp * .05; float a = 1.;
#else
    /* thin clear glass: what is behind it, tinted and a little shifted; the cut edges are where the colour sits, and one bright line of light runs along them */
    vec3 fw = fwidth(vB) + 1e-5, q = vB / fw; float px = uRes.y / 900., big = 1. / max(fw.x, max(fw.y, fw.z)), ln = (1. - smoothstep(.5 * px, 1.7 * px, min(q.x, min(q.y, q.z)))) * (1. - vE) * smoothstep(3., 14., big / px), fr = .05 + .95 * pow(1. - nd, 4.);
    vec3 b = uRefr * (1. - uMir) > .5 ? textureLod(uBack, clamp(gl_FragCoord.xy / uRes + (viewMatrix * vec4(n, 0.)).xy * .045, .002, .998), 0.).rgb : E * .7;
    vec3 col = b * mix(vec3(1.), vC, .55) + vC * .05; col = mix(col, E, fr * .7);
    col = mix(col, b * vC * vC * .5 + vC * vC * mix(.5, .3, uBright) + E * .16, vE * .92); col = mix(col, mix(vC * .75 + .5, vC * vC * .42, smoothstep(.4, .8, uBright)), ln * .85); col += sp * (1.3 + .5 * uKey);
    float a = clamp(.5 + fr * .3 + sp + .42 * max(vE, ln), 0., 1.);
#endif
    a *= smoothstep(.5, 2.4, dist); col = mix(col, uHor * mix(.55, .95, uBright), fog * fog * .85); if (uMir > .5) a *= .4;
    gl_FragColor = vec4(col, a); ` + TAIL + `}`;

/** flying pieces. solid = bits of wall and wood instead of glass */
export class Shards {
  constructor(scene, max, solid) {
    this.max = max; this.head = 0; this.time = 0; this.top = 0; this.until = -1;   // top: how much of the buffer has been in use since it was last empty
    const base = prism(), g = this.geo = new THREE.InstancedBufferGeometry();
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    this.at = {};
    for (const k of ["iO", "iV", "iA", "iB", "iC"]) { const at = this.at[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); }
    g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    const mk = (mir, order) => { const m = new THREE.Mesh(g, mat({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, defines: solid ? { SOLID: 1 } : {}, depthWrite: !!solid }, { uMir: { value: mir } })); m.frustumCulled = false; m.renderOrder = order; m.layers.set(mir || solid ? 0 : 1); m.visible = false; scene.add(m); return m; };
    this.mir = mk(1, 1); this.mesh = mk(0, solid ? 3 : 6);
    this.cnt = 0;
    this.P = []; this.wet = true;        // wet: the floor mirrors
  }
  put(x, y, z, vx, vy, vz, spin, ax, ay, bx, by, cx, cy, roll, th, r, g, b, life, delay) {
    const i = this.head; this.head = (i + 1) % this.max; this.cnt++; if (i >= this.top) this.top = i + 1; const end = this.time + (delay || 0) + life; if (end > this.until) this.until = end;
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
      this.put(x + ox, y + oy, z, ux * cr - uy * sr * 0.4, uy, back * f * (2.5 + Math.random() * 6), 3 + Math.random() * 11, ax - mx, ay - my, bx - mx, by - my, cx - mx, cy - my, roll, Math.min(0.035, d / 2), r * lit, g * lit, b * lit, 1.5 + Math.random() * 1.1);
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
  /** a sheet of any size and direction: from corner o along u and v. The crack runs out from (x, y, z), and it goes piece by piece */
  sheet(o, u, v, x, y, z, pw, cell, r, g, b) {
    const U = Math.hypot(...u), V = Math.hypot(...v), nu = Math.max(1, Math.round(U / cell)), nv = Math.max(1, Math.round(V / cell)), a = U / nu * 0.52, c = V / nv * 0.52, n = [(u[1] * v[2] - u[2] * v[1]) / U / V, (u[2] * v[0] - u[0] * v[2]) / U / V, (u[0] * v[1] - u[1] * v[0]) / U / V], R = Math.random;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const k of [1, -1]) {
      const s = (i + 0.5 - k * 0.17 + (R() - 0.5) * 0.3) / nu, t = (j + 0.5 - k * 0.17 + (R() - 0.5) * 0.3) / nv, X = o[0] + u[0] * s + v[0] * t, Y = Math.max(0.05, o[1] + u[1] * s + v[1] * t), Z = o[2] + u[2] * s + v[2] * t, dx = X - x, dy = Y - y, dz = Z - z, d = Math.hypot(dx, dy, dz) + 0.2, f = pw * (0.35 + 1.9 / (0.9 + d / cell * 0.6)), w = (R() < 0.45 ? 1 : -1) * f * (0.35 + R() * 0.7), l = 0.8 + R() * 0.5, e = f * 0.55 / d, q = 0.6 + R() * 0.5;
      this.put(X, Y, Z, dx * e + n[0] * w + (R() - 0.5), dy * e + n[1] * w + R() * 1.2, dz * e + n[2] * w + (R() - 0.5), 1 + R() * 8, -a * k * q, -c * k * q, a * k * q, -c * k * (0.4 + R() * 0.6), -a * k * R(), c * k * q, R() * 0.5, 0.014, r * l, g * l, b * l, 1.5 + R() * 0.9, d * 0.011);
    }
  }
  /** a burst of small splinters */
  burst(x, y, z, n, sp, size, r, g, b) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u), v = sp * (0.35 + Math.random()), q = size * (0.4 + Math.random());
      this.put(x, y, z, Math.cos(a) * s * v, u * v + 2, Math.sin(a) * s * v, 6 + Math.random() * 14, -q, -q * 0.5, q, -q * 0.4, 0, q, a, q * 0.3, r, g, b, 0.5 + Math.random() * 0.8);
    }
  }
  flush() {
    if (this.top && this.time > this.until + 0.05) this.clear();     // all gone: start again at the front, and draw nothing
    const on = this.top > 0; this.mesh.visible = on; this.mir.visible = on && this.wet; this.geo.instanceCount = this.top; if (!this.cnt) return;
    const n = Math.min(this.cnt, this.max), s = (this.head - n + this.max) % this.max;
    for (const k in this.at) { const at = this.at[k]; at.clearUpdateRanges(); if (s + n <= this.max) at.addUpdateRange(s * 4, n * 4); else { at.addUpdateRange(s * 4, (this.max - s) * 4); at.addUpdateRange(0, (s + n - this.max) * 4); } at.needsUpdate = true; }
    this.cnt = 0;
  }
  clear() { this.head = this.top = this.cnt = 0; this.until = -1; }
}
