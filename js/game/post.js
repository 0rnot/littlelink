/* SHATTER RUN // post.js — draw the world, copy it (so glass can bend it), draw the glass, a little glow, one last pass. */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { U } from "./gpu.js?v=52";

const HF = (o) => new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: false, ...o }), MIP = { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter };
const quad = (uniforms, fragmentShader) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader }));

/** what is brighter than white, small, in all its smaller sizes, and those spread out again: two little passes */
class Glow {
  constructor() {
    this.a = HF(MIP); this.b = HF(); this.px = new THREE.Vector2();
    this.pick = quad({ t: { value: null }, px: { value: this.px } }, "varying vec2 vUv; uniform sampler2D t; uniform vec2 px; vec3 q(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(6.)); return c * smoothstep(.95, 1.2, dot(c, vec3(.3, .6, .1))); } void main(){ gl_FragColor = vec4(.25 * (q(vec2(-1.)) + q(vec2(1.)) + q(vec2(1., -1.)) + q(vec2(-1., 1.))), 1.); }");
    this.wide = quad({ t: { value: this.a.texture }, px: { value: this.px } }, "varying vec2 vUv; uniform sampler2D t; uniform vec2 px; vec3 q(float l){ vec2 o = px * 4. * exp2(l); return .28 * textureLod(t, vUv, l).rgb + .18 * (textureLod(t, vUv + o, l).rgb + textureLod(t, vUv - o, l).rgb + textureLod(t, vUv + vec2(o.x, -o.y), l).rgb + textureLod(t, vUv + vec2(-o.x, o.y), l).rgb); } void main(){ gl_FragColor = vec4(q(.6) + q(2.) + q(3.) + q(4.) + q(5.), 1.); }");
  }
  setSize(w, h) { const a = Math.max(8, w >> 2), b = Math.max(8, h >> 2); this.a.setSize(a, b); this.b.setSize(a, b); this.px.set(1 / w, 1 / h); }
  render(R, src) { this.pick.material.uniforms.t.value = src; R.setRenderTarget(this.a); this.pick.render(R); R.setRenderTarget(this.b); this.wide.render(R); }
}

/** layer 0 = the world, layer 1 = glass and everything in front of it */
class WorldPass extends Pass {
  constructor(scene, camera) {
    super(); this.scene = scene; this.camera = camera; this.needsSwap = false; this.clear = true;
    this.back = HF(MIP); this.glow = new Glow(); this.fs = quad({ t: { value: null } }, "varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(4.)), 1.); }");
  }
  setSize(w, h) { this.back.setSize(Math.max(8, w >> 1), Math.max(8, h >> 1)); this.glow.setSize(w, h); U.uRes.value.set(w, h); }
  render(R, wb, rb) {
    const ac = R.autoClear, C = this.camera, S = this.scene; R.autoClear = false; U.uRefr.value = 1; U.uBack.value = this.back.texture;
    R.setRenderTarget(rb); R.clear(); C.layers.set(0); R.render(S, C);
    this.fs.material.uniforms.t.value = rb.texture; R.setRenderTarget(this.back); this.fs.render(R);
    const bg = S.background; S.background = null; R.setRenderTarget(rb); C.layers.set(1); R.render(S, C); S.background = bg; C.layers.enableAll(); this.glow.render(R, rb.texture); R.autoClear = ac;
  }
}

const Final = {
  uniforms: { tDiffuse: { value: null }, tGlow: { value: null }, uGlow: { value: 0.1 }, uTime: { value: 0 }, uShift: { value: 0 }, uVig: { value: 0.1 }, uRes: { value: new THREE.Vector2(1, 1) }, uHurt: { value: 0 }, uWater: { value: 0 }, uTape: { value: 0 }, uBars: { value: 0 }, uDark: { value: 0 }, uSat: { value: 1 }, uAA: { value: 1 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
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

export class Post {
  constructor(renderer, scene, camera, opts) {
    this.R = renderer; this.composer = new EffectComposer(renderer); this.world = new WorldPass(scene, camera); this.final = new ShaderPass(Final); this.final.uniforms.tGlow.value = this.world.glow.b.texture;
    this.composer.addPass(this.world); this.composer.addPass(this.final); this.reduced = opts.reduced; this.shift = 0; this.hurtK = 0; this.bars = 0; this.dark = 0; this.sat = 1;
  }
  get u() { return this.final.uniforms; }
  setSize(w, h, pr) {
    this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.u.uRes.value.set(w * pr, h * pr); this.u.uAA.value = pr < 1.6 ? 1 : 0;
  }
  hit(k) { this.shift = Math.max(this.shift, this.reduced ? k * 0.3 : k); }
  hurt() { this.hurtK = 1; }
  update(dt, t) {
    const u = this.u, e = (a, b, k) => a + (b - a) * Math.min(1, dt * k); this.shift = Math.max(0, this.shift - dt * 2.2); this.hurtK = Math.max(0, this.hurtK - dt * 1.6);
    u.uTime.value = t; u.uShift.value = this.shift * 0.022; u.uHurt.value = this.hurtK * 0.8; u.uBars.value = e(u.uBars.value, this.bars, 3); u.uDark.value = e(u.uDark.value, this.dark, 2.5); u.uSat.value = e(u.uSat.value, this.sat, 2.5);
  }
  render() { this.composer.render(); }
}
