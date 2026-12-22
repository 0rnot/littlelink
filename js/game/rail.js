/* SHATTER RUN // rail.js — the rail at the bottom of the screen: your balls, in order, rolling up to be thrown.
   Drawn after everything else with its own flat camera, one unit = one CSS pixel. */
import * as THREE from "three";
import { Spheres, BALLS } from "./balls.js?v=53";
import { STICKER_COL } from "./rack.js?v=53";
import { mat, HEAD, TAIL } from "./gpu.js?v=53";
const _q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

export class Rail {
  constructor() {
    this.S = new THREE.Scene(); this.C = new THREE.OrthographicCamera(0, 1, 1, 0, -200, 200); this.sp = new Spheres(this.S, 24, 2, 0, true); this.items = new Map(); this.w = 1; this.h = 1; this.up = 0; this.out = [];
    /* two rods and the little cup for the pocket ball: one quad, one shader */
    this.rod = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), mat({ depthTest: false, vertexShader: HEAD + `varying vec2 vP; uniform vec2 uWH; void main(){ vP = position.xy * uWH; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0., 1.); }`,
      fragmentShader: HEAD + /* glsl */`varying vec2 vP; uniform vec2 uWH; uniform vec4 uL; uniform vec3 uInk; uniform float uAl;
        float rod(float y, float c, float r){ return clamp((r - abs(y - c)) + .5, 0., 1.); }
        void main(){ float y = vP.y, x = vP.x, a = 0.; vec3 c = vec3(0.); for (int i = 0; i < 2; i++) { float cy = uL.x - (i == 0 ? 3. : 13.), r = i == 0 ? 3.2 : 2.4, m = rod(y, cy, r) * step(uL.y, x); float s = (y - cy) / r; vec3 k = mix(vec3(.2), vec3(.96), smoothstep(-1., .55, s)) * mix(1., .55, smoothstep(.55, 1., s)); k = mix(k, uInk, .16); c = mix(c, k, m); a = max(a, m); }
          vec2 q = vec2(x - uL.z, y - uL.x + 1.); float d = abs(length(q) - uL.w), cup = clamp(2.6 - d, 0., 1.) * step(q.y, uL.w * .15); c = mix(c, mix(vec3(.3), vec3(.94), smoothstep(-uL.w, uL.w, q.x + q.y * .6)), cup); a = max(a, cup);
          float sh = smoothstep(16., 0., abs(y - uL.x + 16.)) * step(uL.y - 6., x) * .16; a = max(a, sh * (1. - a)); gl_FragColor = vec4(c, a * uAl); ` + TAIL + `}` }, { uWH: { value: new THREE.Vector2(1, 1) }, uL: { value: new THREE.Vector4() }, uInk: { value: new THREE.Color(1, 1, 1) }, uAl: { value: 1 } })); this.rod.renderOrder = 1; this.rod.frustumCulled = false; this.S.add(this.rod);
  }
  resize(w, h, safe) { this.w = w; this.h = h; this.C.right = w; this.C.top = h; this.C.updateProjectionMatrix(); this.base = 44 + (safe || 0); const n = Math.min(w, 560), x0 = (w - n) / 2; this.x0 = x0 + n * 0.25; this.px = x0 + n * 0.095; this.span = n * 0.72; const u = this.rod.material.uniforms; u.uWH.value.set(w, 110 + (safe || 0)); u.uL.value.set(this.base, this.x0 - 30, this.px, 25); }
  slot(i, n) { const s = Math.min(46, (this.span - 40) / Math.max(1, n - 0.5)); return this.x0 + i * s; }
  /** px radius: the balls keep their real proportions, squeezed a little */
  rad(id) { return 11 + 26 * Math.min(0.42, BALLS[id].r); }
  sync(queue, loaded, pocket) {
    const seen = new Set(), put = (e, x, y, z) => { const id = e.b.uid; seen.add(id); let it = this.items.get(id); if (!it) { it = { x: this.w + 40 + seen.size * 26, y: this.base, q: new THREE.Quaternion().setFromAxisAngle(Y, Math.random()), v: 0, new: 1 }; this.items.set(id, it); } it.e = e; it.tx = x; it.ty = y; it.z = z; };
    const n = Math.max(5, queue.length + loaded.length); queue.forEach((e, i) => put(e, this.slot(i + (loaded.length ? 0.3 : 0), n), this.base, 10 - i)); loaded.forEach((e, i) => { const r = this.rad(e.id); put(e, this.w / 2, this.base + 62 + i * 34 + r * 0.4, 20 + i); });
    if (pocket) put(pocket, this.px, this.base, 1); for (const k of this.items.keys()) if (!seen.has(k)) this.items.delete(k);
  }
  /** where the ball that is thrown next sits, in CSS px from the bottom left */
  front(loaded) { return loaded ? [this.w / 2, this.base + 62] : [this.slot(0, 5), this.base]; }
  update(dt, shake) {
    let clack = 0; for (const it of this.items.values()) {
      const r = this.rad(it.e.id), dx = it.tx - it.x, k = Math.min(1, dt * (it.ty > this.base + 5 ? 22 : 13)), mx = dx * k; it.x += mx; it.y += (it.ty + r * 0.92 - 14 - it.y) * Math.min(1, dt * 20); _q.setFromAxisAngle(Z, -mx / r); it.q.premultiply(_q); if (Math.abs(dx) > 3) it.mv = 1; else if (it.mv) { it.mv = 0; clack++; }
      if (it.ty > this.base + 5) { _q.setFromAxisAngle(Y, dt * 2.5); it.q.premultiply(_q); it.j = shake; } else it.j = 0;
    } return clack;
  }
  draw(R, alpha) {
    const t = performance.now(), d = Math.min(0.05, (t - (this.lt || t)) / 1000); this.lt = t; this.up += (alpha - this.up) * (1 - Math.exp(-d * 10)); if (this.up > 0.998) this.up = 1; if (this.el && this.up !== this.ue) { this.ue = this.up; this.el.style.transform = this.up === 1 ? "" : `translateY(${((1 - this.up) * 90).toFixed(1)}px)`; this.el.style.opacity = this.up; } if (this.up < 0.01) return; this.rod.material.uniforms.uAl.value = this.up; const oy = (1 - this.up) * -90; this.rod.position.y = oy; this.sp.begin();
    const L = [...this.items.values()].sort((a, b) => a.z - b.z); for (const it of L) { const j = it.j ? (Math.random() - 0.5) * it.j : 0; this.sp.add(it.x + j, it.y + oy + j, 0, this.rad(it.e.id), it.q, BALLS[it.e.b.id].k, it.e.b.st ? STICKER_COL[it.e.b.st] : 0, it.dim ? 0.35 * this.up : this.up, it.e.b.seed); } this.sp.end();
    const ac = R.autoClear; R.autoClear = false; R.setRenderTarget(null); R.clearDepth(); R.render(this.S, this.C); R.autoClear = ac;
  }
}
