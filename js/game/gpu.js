/* SHATTER RUN // gpu.js — small instanced-drawing kit: everything on screen is one of a handful of draw calls. */
import * as THREE from "three";

/** instanced geometry with named float attributes, rewritten from the front every frame */
export class Inst {
  constructor(base, max, attrs) {
    this.max = max; this.n = 0;
    const g = this.geo = new THREE.InstancedBufferGeometry();
    if (base.index) g.setIndex(base.index);
    for (const k in base.attributes) g.setAttribute(k, base.attributes[k]);
    this.a = {}; this._at = [];
    for (const k in attrs) {
      const at = new THREE.InstancedBufferAttribute(new Float32Array(max * attrs[k]), attrs[k]).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, at); this.a[k] = at.array; this._at.push(at);
    }
    g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
  }
  /** part: a second count, n2, for drawing only the first of them (and in a plainer shape, see plain) */
  mesh(mat, order, part) { let g = this.geo; if (part) { g = this.geo2 = this.geo2 || Object.assign(new THREE.InstancedBufferGeometry(), { boundingSphere: this.geo.boundingSphere }); if (!g.index) { g.setIndex(this.geo.index); for (const k in this.geo.attributes) g.setAttribute(k, this.geo.attributes[k]); g.instanceCount = 0; } } const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; return m; }
  /** the second count draws this shape instead */
  plain(low) { const g = this.geo2; if (g) { g.setIndex(low.index); for (const k in low.attributes) g.setAttribute(k, low.attributes[k]); } }
  begin() { this.n = this.n2 = 0; }
  end() { this.geo.instanceCount = this.n; if (this.geo2) this.geo2.instanceCount = this.n2; for (const at of this._at) { at.clearUpdateRanges(); if (this.n) { at.addUpdateRange(0, this.n * at.itemSize); at.needsUpdate = true; } } }
}

/** uniforms every material shares (same objects, set once per frame) */
/** broken glass, worked out once and kept: r how far it is to the crack between two splinters (half metres), g a number for every splinter. Repeats every six splinters */
function crackMap(n = 256, N = 6) {
  const h = (k) => { const s = Math.sin(k * 127.1 + 74.7) * 43758.5453; return s - Math.floor(s); }, P = Array.from({ length: N * N }, (_, k) => [h(k), h(k + 311), h(k + 617)]), out = new Uint8Array(n * n * 2); let o = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * N, v = (j + 0.5) / n * N, I = Math.floor(u), J = Math.floor(v); let a = 9, b = 9, id = 0; for (let y = J - 1; y < J + 2; y++) for (let x = I - 1; x < I + 2; x++) { const p = P[((y + N) % N) * N + (x + N) % N], X = x + p[0] - u, Y = y + p[1] - v, d = X * X + Y * Y; if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d; } out[o++] = Math.min(255, (Math.sqrt(b) - Math.sqrt(a)) * 510); out[o++] = id * 255; }
  const t = new THREE.DataTexture(out, n, n, THREE.RGFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const U = {
  uTime: { value: 0 }, uCam: { value: new THREE.Vector3() },
  uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGround: { value: new THREE.Color() },
  uAcc: { value: new THREE.Color() }, uAcc2: { value: new THREE.Color() },
  uFever: { value: 0 }, uBeat: { value: 0 }, uTheme: { value: 0 }, uFogD: { value: 118 }, uBright: { value: 0 }, uFall: { value: 1 },
  /* the world without glass, half size: what you see through a pane (post.js fills it) */
  uBack: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uRefr: { value: 0 }, uKey: { value: new THREE.Color(1, 1, 1) }, tCrack: { value: crackMap() },
};
export const HEAD = /* glsl */`
  uniform float uTime, uFever, uBeat, uTheme, uFogD, uBright, uFall, uRefr; uniform vec3 uCam, uZen, uHor, uGround, uAcc, uAcc2, uKey; uniform vec2 uRes; uniform sampler2D uBack, tCrack;
  float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec3 rainbow(float t){ return .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + t)); }
`;
export const TAIL = /* glsl */`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;
export const mat = (o, extra) => new THREE.ShaderMaterial(Object.assign({
  uniforms: Object.assign({}, U, extra || {}), transparent: true, depthWrite: false,
}, o));

/* ---- sprites: camera-facing glows. kind 0 soft glow, 1 ring, 2 star flare, 3 target brackets ---- */
export class Sprites {
  constructor(scene, max) {
    this.i = new Inst(new THREE.PlaneGeometry(2, 2), max, { iP: 4, iC: 4, iK: 2 });
    this.m = this.i.mesh(mat({
      blending: THREE.AdditiveBlending,
      vertexShader: HEAD + /* glsl */`
        attribute vec4 iP, iC; attribute vec2 iK; varying vec2 vU; varying vec4 vC; varying float vK;
        void main(){ vU = position.xy; vC = iC; vK = iK.x; float s = sin(iK.y), c = cos(iK.y);
          vec4 mv = viewMatrix * vec4(iP.xyz, 1.); vC.a *= smoothstep(.5, 9., -mv.z); mv.xy += mat2(c, s, -s, c) * position.xy * iP.w; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: HEAD + /* glsl */`
        varying vec2 vU; varying vec4 vC; varying float vK;
        void main(){ float r = length(vU), a;
          if (vK < .5) { a = max(0., 1. - r); a = a * a * a; }
          else if (vK < 1.5) { a = smoothstep(.12, 0., abs(r - .84)) + .18 * smoothstep(.84, .3, 1. - r) * step(r, .84); }
          else if (vK < 2.5) { vec2 q = abs(vU); a = max(0., 1. - r); a = a * a * .7 + .035 / (q.x * 14. + .05) * max(0., 1. - q.y) * .6 + .035 / (q.y * 14. + .05) * max(0., 1. - q.x); a *= smoothstep(1., .5, r); }
          else { vec2 q = abs(vU); float e = max(q.x, q.y); a = smoothstep(.07, .02, abs(e - .86)) * step(.45, min(q.x, q.y)); }
          gl_FragColor = vec4(vC.rgb * vC.a * a, 1.); ` + TAIL + `}`,
    }), 9);
    scene.add(this.m);
  }
  begin() { this.i.begin(); }
  end() { this.i.end(); }
  add(x, y, z, size, r, g, b, a, kind, rot) {
    const I = this.i; if (I.n >= I.max) return; const n = I.n++, p = n * 4, P = I.a.iP, C = I.a.iC, K = I.a.iK;
    P[p] = x; P[p + 1] = y; P[p + 2] = z; P[p + 3] = size; C[p] = r; C[p + 1] = g; C[p + 2] = b; C[p + 3] = a; K[n * 2] = kind || 0; K[n * 2 + 1] = rot || 0;
  }
}

/* ---- beams: glowing ribbons between two points (trails, lightning, speed lines) ---- */
export class Beams {
  constructor(scene, max) {
    this.i = new Inst(new THREE.PlaneGeometry(1, 2).translate(0.5, 0, 0), max, { iA: 4, iB: 4, iC: 3 });
    this.m = this.i.mesh(mat({
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: HEAD + /* glsl */`
        attribute vec4 iA, iB; attribute vec3 iC; varying vec2 vU; varying vec3 vC; varying float vF;
        void main(){ vU = position.xy; vC = iC; vF = iB.w; vec3 p = mix(iA.xyz, iB.xyz, position.x); vec3 d = normalize(iB.xyz - iA.xyz + 1e-5);
          vec3 s = normalize(cross(d, uCam - p) + 1e-5); p += s * position.y * iA.w; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: HEAD + /* glsl */`
        varying vec2 vU; varying vec3 vC; varying float vF;
        void main(){ float a = 1. - abs(vU.y); a = a * a; float core = smoothstep(.72, 1., 1. - abs(vU.y)); float t = mix(1., 1. - vU.x, vF);
          gl_FragColor = vec4((vC * a + core * .8) * t, 1.); ` + TAIL + `}`,
    }), 8);
    scene.add(this.m);
  }
  begin() { this.i.begin(); }
  end() { this.i.end(); }
  /** fade 1 = bright at A, gone at B; 0 = even */
  add(ax, ay, az, bx, by, bz, w, r, g, b, fade) {
    const I = this.i; if (I.n >= I.max) return; const n = I.n++, p = n * 4, A = I.a.iA, B = I.a.iB, C = I.a.iC;
    A[p] = ax; A[p + 1] = ay; A[p + 2] = az; A[p + 3] = w; B[p] = bx; B[p + 1] = by; B[p + 2] = bz; B[p + 3] = fade || 0; C[n * 3] = r; C[n * 3 + 1] = g; C[n * 3 + 2] = b;
  }
}
