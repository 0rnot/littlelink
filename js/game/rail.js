/* SHATTER RUN // rail.js — the ball return at the bottom of the screen: what you throw next sits in the cup in the middle, large, the rest
   queue up behind it in order. Drawn after everything else with its own flat camera, one unit = one CSS pixel. */
import * as THREE from "three";
import { Spheres, BALLS } from "./balls.js?v=57";
import { STICKER_COL } from "./rack.js?v=57";
import { mat, HEAD, TAIL } from "./gpu.js?v=57";
const _q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);

export class Rail {
  constructor() {
    this.S = new THREE.Scene(); this.C = new THREE.OrthographicCamera(0, 1, 1, 0, -200, 200); this.sp = new Spheres(this.S, 24, 2, 0, true); this.items = new Map(); this.w = 1; this.h = 1; this.k = 1; this.up = 0; this.from = new Map();
    /* two rods, the cup they lead to, and a smaller one for the pocket ball: one quad, one shader */
    this.rod = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0.5, 0.5, 0), mat({ depthTest: false, vertexShader: HEAD + `varying vec2 vP; uniform vec2 uWH; void main(){ vP = position.xy * uWH; gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 0., 1.); }`,
      fragmentShader: HEAD + /* glsl */`varying vec2 vP; uniform vec2 uWH; uniform vec4 uL, uCup, uPk; uniform vec3 uInk; uniform float uAl;
        float rod(float y, float c, float r){ return clamp((r - abs(y - c)) + .5, 0., 1.); }
        void cup(vec4 q, float k, inout vec3 c, inout float a){ vec2 p = vP - q.xy; float R = q.z, m = clamp(1.9 * k - abs(length(p) - R) + .5, 0., 1.) * smoothstep(R * .06 + 1., R * .06, p.y) * q.w; float s = dot(p / R, vec2(-.5, .4)); c = mix(c, mix(mix(vec3(.26), vec3(.97), smoothstep(-.5, .5, s)), uInk, .16), m); a = max(a, m); }
        void main(){ float y = vP.y, x = vP.x, k = uL.z, a = 0.; vec3 c = vec3(0.); for (int i = 0; i < 2; i++) { float cy = uL.x - (i == 0 ? 3. : 13.) * k, r = (i == 0 ? 3.2 : 2.4) * k, m = rod(y, cy, r) * step(uL.y, x); float s = (y - cy) / r; vec3 q = mix(vec3(.2), vec3(.96), smoothstep(-1., .55, s)) * mix(1., .55, smoothstep(.55, 1., s)); q = mix(q, uInk, .16); c = mix(c, q, m); a = max(a, m); }
          float sh = smoothstep(16. * k, 0., abs(y - uL.x + 16. * k)) * step(uL.y - 6., x) * .16; a = max(a, sh * (1. - a)); cup(uCup, k, c, a); cup(uPk, k * .8, c, a); gl_FragColor = vec4(c, a * uAl); ` + TAIL + `}` }, { uWH: { value: new THREE.Vector2(1, 1) }, uL: { value: new THREE.Vector4() }, uCup: { value: new THREE.Vector4() }, uPk: { value: new THREE.Vector4() }, uInk: { value: new THREE.Color(1, 1, 1) }, uAl: { value: 1 } })); this.rod.renderOrder = 1; this.rod.frustumCulled = false; this.S.add(this.rod);
  }
  /** cx: where the next ball sits. On a narrow screen that is left of the middle, or the queue would not fit */
  resize(w, h, safe) {
    this.w = w; this.h = h; this.C.right = w; this.C.top = h; this.C.updateProjectionMatrix(); const k = this.k = Math.max(1, Math.min(1.5, w / 700, h / 620)); this.base = 44 * k + (safe || 0); this.cx = w > 640 ? w / 2 : w * 0.36; this.foot = this.base - 27 * k; this.x0 = this.cx + 62 * k; this.px = this.cx - 82 * k; this.span = Math.min(w - this.x0 - 16, 330 * k);
    const u = this.rod.material.uniforms; u.uWH.value.set(w, 130 * k + (safe || 0)); u.uL.value.set(this.base, this.cx + 40 * k, k, 0); u.uCup.value.set(this.cx, this.foot + 35 * k, 35 * k, 1); u.uPk.value.set(this.px, this.foot + 26 * k, 24 * k, 0);
  }
  /** the ones waiting behind it. n: how many the rack holds */
  slot(i, n) { return this.x0 + i * Math.min(46 * this.k, this.span / Math.max(1, n - 1.6)); }
  /** px radius: the balls keep their real proportions, squeezed a little */
  rad(id, s) { return (11 + 26 * Math.min(0.42, BALLS[id].r)) * this.k * (s || 1); }
  sync(queue, loaded, pocket) {
    const seen = new Set(), k = this.k, put = (e, x, y, z, s) => { const id = e.b.uid; seen.add(id); let it = this.items.get(id); if (!it) { const f = this.from.get(id); it = { x: this.w + 40 + seen.size * 26, y, s, q: new THREE.Quaternion().setFromAxisAngle(Y, Math.random()) }; if (f) { it.x0 = it.x = f[0]; it.y0 = it.y = f[1]; it.s = 0.3; it.fly = 0; it.wait = f[2]; } this.items.set(id, it); } it.e = e; it.tx = x; it.ty = y; it.ts = s; it.z = z; it.up = 0; return it; };
    const L = loaded.length, n = Math.max(5, queue.length + L), o = L ? 1 : 0, y = this.foot + 2 * k, H = [1.56, 1.56, 1.24, 1.16, 1.04][L] || 1; this.top = y;
    queue.forEach((e, i) => { if (i + o) { put(e, this.slot(i + o - 1, n), this.base + this.rad(e.id) * 0.92 - 14 * k, 10 - i, 1); return; } const r = this.rad(e.id, H); put(e, this.cx, y + r, 12, H); this.top = y + r * 2; });
    if (L) { let a = 0; for (const e of loaded) a += this.rad(e.id, H) / L; loaded.forEach((e, i) => { const r = this.rad(e.id, H), row = L > 1 ? i >> 1 : 0, x = L === 1 || (L === 3 && i === 2) ? 0 : (i & 1 ? a : -a), Y = y + 13 * k + r + row * a * (L === 3 ? 1.72 : 1.9); put(e, this.cx + x, Y, 20 + i, H).up = 1; this.top = Math.max(this.top, Y + r); }); }
    if (pocket) put(pocket, this.px, this.foot + 4 * k + this.rad(pocket.id, 1.1), 1, 1.1); this.rod.material.uniforms.uPk.value.w = pocket ? 1 : 0; for (const q of this.items.keys()) if (!seen.has(q)) this.items.delete(q); this.from.clear();
  }
  /** these come back: they fly in from that point of the screen, one after the other, instead of rolling in from the side */
  home(ents, x, y) { ents.forEach((e, i) => this.from.set(e.b.uid, [x, y, i * 0.06])); }
  /** where the ball that is thrown next sits, in CSS px from the bottom left */
  front(loaded) { return [this.cx, this.foot + (loaded ? 56 : 32) * this.k]; }
  update(dt, shake) {
    let clack = 0; for (const it of this.items.values()) {
      if (it.fly != null) { /* an arc into its place, growing on the way */ if ((it.wait -= dt) > 0) continue; it.fly = Math.min(1, it.fly + dt * 3.4); const u = it.fly, e = u * u * (3 - 2 * u); it.x = it.x0 + (it.tx - it.x0) * e; it.y = it.y0 + (it.ty - it.y0) * u * u + Math.sin(u * Math.PI) * 46 * this.k; it.s = 0.3 + (it.ts - 0.3) * u; it.j = 0; _q.setFromAxisAngle(Z, dt * 9); it.q.premultiply(_q); if (u >= 1) { it.fly = null; clack++; } continue; }
      const r = this.rad(it.e.id, it.s), dx = it.tx - it.x, k = Math.min(1, dt * (it.up ? 22 : 13)), mx = dx * k; it.x += mx; it.y += (it.ty - it.y) * Math.min(1, dt * 20); it.s += (it.ts - it.s) * Math.min(1, dt * 15); _q.setFromAxisAngle(Z, -mx / r); it.q.premultiply(_q); if (Math.abs(dx) > 3) it.mv = 1; else if (it.mv) { it.mv = 0; clack++; }
      if (it.up) { _q.setFromAxisAngle(Y, dt * 2.5); it.q.premultiply(_q); it.j = shake; } else it.j = 0;
    } return clack;
  }
  draw(R, alpha) {
    const t = performance.now(), d = Math.min(0.05, (t - (this.lt || t)) / 1000); this.lt = t; this.up += (alpha - this.up) * (1 - Math.exp(-d * 10)); if (this.up > 0.998) this.up = 1; if (this.el && this.up !== this.ue) { this.ue = this.up; this.el.style.transform = this.up === 1 ? "" : `translateY(${((1 - this.up) * 90).toFixed(1)}px)`; this.el.style.opacity = this.up; } if (this.up < 0.01) return; this.rod.material.uniforms.uAl.value = this.up; const oy = (1 - this.up) * -90; this.rod.position.y = oy; this.sp.begin();
    const L = [...this.items.values()].sort((a, b) => a.z - b.z); for (const it of L) { const j = it.j ? (Math.random() - 0.5) * it.j : 0; this.sp.add(it.x + j, it.y + oy + j, 0, this.rad(it.e.id, it.s), it.q, BALLS[it.e.b.id].k, it.e.b.st ? STICKER_COL[it.e.b.st] : 0, it.dim ? 0.35 * this.up : this.up, it.e.b.seed); } this.sp.end();
    const ac = R.autoClear; R.autoClear = false; R.setRenderTarget(null); R.clearDepth(); R.render(this.S, this.C); R.autoClear = ac;
  }
}
