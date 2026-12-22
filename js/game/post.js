/* SHATTER RUN // post.js — draw the world, copy it (so glass can bend it), draw the glass, a little glow, one last pass. */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { U } from "./gpu.js?v=56";

const HF = (o) => new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), MIP = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter };
const quad = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader }));

/** what is brighter than white, small, in all its smaller sizes, and those spread out again: two little passes */
class Glow {
  constructor() {
    this.a = HF(MIP); this.b = HF(); this.px = new THREE.Vector2();
    this.pick = quad({ t: { value: null }, px: { value: this.px } }, "varying vec2 vUv; uniform sampler2D t; uniform vec2 px; vec3 q(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(6.)); return c * smoothstep(.95, 1.2, dot(c, vec3(.3, .6, .1))); } void main(){ gl_FragColor = vec4(.25 * (q(vec2(-1.)) + q(vec2(1.)) + q(vec2(1., -1.)) + q(vec2(-1., 1.))), 1.); }");
    this.wide = quad({ t: { value: this.a.texture }, px: { value: this.px } }, "varying vec2 vUv; uniform sampler2D t; uniform vec2 px; vec3 q(float l){ vec2 o = px * 4. * exp2(l); return .28 * textureLod(t, vUv, l).rgb + .18 * (textureLod(t, vUv + o, l).rgb + textureLod(t, vUv - o, l).rgb + textureLod(t, vUv + vec2(o.x, -o.y), l).rgb + textureLod(t, vUv + vec2(-o.x, o.y), l).rgb); } void main(){ gl_FragColor = vec4(q(.6) + q(2.) + q(3.) + q(4.) + q(5.), 1.); }");
  }
  setSize(w, h) { const a = Math.max(8, w >> 2), b = Math.max(8, h >> 2); this.a.setSize(a, b); this.b.setSize(a >> 1, b >> 1); this.px.set(1 / w, 1 / h); }
  render(R, src) { this.pick.material.uniforms.t.value = src; R.setRenderTarget(this.a); this.pick.render(R); R.setRenderTarget(this.b); this.wide.render(R); }
}

/** what a frame costs the graphics chip, where the browser will say. ms = null until it knows */
export class Gauge {
  constructor(R) { const gl = this.gl = R.getContext(); this.x = gl.getExtension("EXT_disjoint_timer_query_webgl2"); this.q = null; this.n = 0; this.L = []; this.ms = null; }
  clear() { this.L.length = 0; this.ms = null; }
  begin() { if (!this.x || this.q || ++this.n % 6) return; this.q = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.q); this.open = true; }
  end() { if (this.open) { this.gl.endQuery(this.x.TIME_ELAPSED_EXT); this.open = false; return; } const gl = this.gl, q = this.q; if (!q || !gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return; if (!gl.getParameter(this.x.GPU_DISJOINT_EXT)) { this.L.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); if (this.L.length > 14) this.L.shift(); if (this.L.length > 7) this.ms = [...this.L].sort((a, b) => a - b)[this.L.length >> 1]; } gl.deleteQuery(q); this.q = null; }
}

const Final = {
  uniforms: { tDiffuse: { value: null }, tGlow: { value: null }, uGlow: { value: 0.1 }, uTime: { value: 0 }, uShift: { value: 0 }, uVig: { value: 0.1 }, uRes: { value: new THREE.Vector2(1, 1) }, uHurt: { value: 0 }, uWater: { value: 0 }, uTape: { value: 0 }, uBars: { value: 0 }, uDark: { value: 0 }, uSat: { value: 1 }, uAA: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", depthTest: false, depthWrite: false,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse, tGlow; uniform float uGlow, uTime, uShift, uVig, uHurt, uWater, uTape, uBars, uDark, uSat, uAA; uniform vec2 uRes; varying vec2 vUv;
    vec3 tx(vec2 u){ return texture2D(tDiffuse, u).rgb; } float lu(vec3 c){ return dot(min(c, vec3(1.)), vec3(.3, .6, .1)); }
    void main(){
      vec2 uv = vUv, px = 1. / uRes; uv += vec2(sin(uv.y * 13. + uTime * 1.7), cos(uv.x * 9. + uTime * 1.3)) * .0016 * uWater;
      vec3 col = tx(uv);
      if (uAA > .5) {      // small FXAA: glass is all edges
        float m = lu(col), a = lu(tx(uv + vec2(-1., -1.) * px)), b = lu(tx(uv + vec2(1., -1.) * px)), c = lu(tx(uv + vec2(-1., 1.) * px)), d = lu(tx(uv + vec2(1., 1.) * px));
        float lo = min(m, min(min(a, b), min(c, d))), hi = max(m, max(max(a, b), max(c, d)));
        if (hi - lo > max(.05, hi * .14)) { vec2 g = vec2((c + d) - (a + b), (a + c) - (b + d)); float k = 1. / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03, .008)); g = clamp(g * k, -6., 6.) * px; vec3 e = .5 * (tx(uv - g * .1667) + tx(uv + g * .1667)); vec3 f = e * .5 + .25 * (tx(uv - g * .5) + tx(uv + g * .5)); float l = lu(f); col = l < lo || l > hi ? e : f; }
      }
      vec2 q = uv - .5; if (uShift > .0004) { col.r = tx(uv + q * uShift).r; col.b = tx(uv - q * uShift).b; } col += texture2D(tGlow, uv).rgb * uGlow;
      if (uTape > .01) { float ln = fract(sin(dot(vUv + fract(uTime), vec2(91.7, 47.3))) * 9631.7) - .5; col += ln * .035 * uTape; }
      col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, uSat);
      float d = length(q * vec2(min(1., uRes.x / uRes.y) * .4 + .6, 1.)); col *= 1. - (uVig + uDark * .75) * smoothstep(.36 - uDark * .18, .86, d); col *= 1. - uDark * .3;
      col = mix(col, vec3(.75, .02, .03), uHurt * .62 * smoothstep(.12, .7, d));
      float bar = uBars * .085; col *= step(bar, vUv.y) * step(vUv.y, 1. - bar);
      gl_FragColor = vec4(col, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/** layer 0 = the world, layer 1 = glass and everything in front of it */
export class Post {
  constructor(renderer, scene, camera, opts) {
    const R = this.R = renderer, gl = R.getContext(); this.scene = scene; this.camera = camera; this.reduced = opts.reduced; this.shift = 0; this.hurtK = 0; this.bars = 0; this.dark = 0; this.sat = 1; this.aa = 0; this.rt = null;
    /* four bytes a pixel where the card can draw to them: half the traffic of half floats, and it still holds more than white */
    this.small = !!gl.getExtension("EXT_color_buffer_float"); this.back = HF(MIP); this.glow = new Glow(); this.copy = quad({ t: { value: null } }, "varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(4.)), 1.); }");
    this.final = new FullScreenQuad(new THREE.ShaderMaterial(Final)); this.u = this.final.material.uniforms; this.u.tGlow.value = this.glow.b.texture; this.gauge = new Gauge(R);
  }
  /** aa: samples per pixel, 0 = smooth the finished picture instead */
  setSize(w, h, pr, aa) {
    const W = Math.max(8, Math.floor(w * pr)), H = Math.max(8, Math.floor(h * pr)); if (!this.rt || this.aa !== aa) { if (this.rt) this.rt.dispose(); this.aa = aa; this.rt = new THREE.WebGLRenderTarget(W, H, Object.assign({ samples: aa, resolveDepthBuffer: false }, this.small ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType })); } else this.rt.setSize(W, H);
    this.back.setSize(Math.max(8, W >> 1), Math.max(8, H >> 1)); this.glow.setSize(W, H); U.uRes.value.set(W, H); this.u.uRes.value.set(W, H); this.u.uAA.value = !aa && pr < 1.6 ? 1 : 0; this.gauge.clear();
  }
  hit(k) { this.shift = Math.max(this.shift, this.reduced ? k * 0.3 : k); }
  hurt() { this.hurtK = 1; }
  update(dt, t) {
    const u = this.u, e = (a, b, k) => a + (b - a) * Math.min(1, dt * k); this.shift = Math.max(0, this.shift - dt * 2.2); this.hurtK = Math.max(0, this.hurtK - dt * 1.6);
    u.uTime.value = t; u.uShift.value = this.shift * 0.022; u.uHurt.value = this.hurtK * 0.8; u.uBars.value = e(u.uBars.value, this.bars, 3); u.uDark.value = e(u.uDark.value, this.dark, 2.5); u.uSat.value = e(u.uSat.value, this.sat, 2.5);
  }
  render() {
    const R = this.R, C = this.camera, S = this.scene, rt = this.rt, ac = R.autoClear; R.autoClear = false; U.uRefr.value = 1; U.uBack.value = this.back.texture;
    R.setRenderTarget(rt); R.clear(); C.layers.set(0); R.render(S, C);
    this.copy.material.uniforms.t.value = rt.texture; R.setRenderTarget(this.back); this.copy.render(R);
    R.setRenderTarget(rt); C.layers.set(1); R.render(S, C); C.layers.enableAll();
    this.glow.render(R, rt.texture); this.u.tDiffuse.value = rt.texture; R.setRenderTarget(null); this.final.render(R); R.autoClear = ac;
  }
}
