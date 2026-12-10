/* 創造的破壊 // post.js — bloom + CRT/chromatic pass */
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* Final composite: chromatic aberration (pulses on hit), barrel warp,
   fine scanline shimmer, vignette, and a hit-flash tint. */
const CRTShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime:    { value: 0 },
    uShift:   { value: 0.0015 },   // chromatic aberration amount
    uWarp:    { value: 0.06 },     // barrel distortion
    uFlash:   { value: 0 },        // 0..1 white/magenta hit tint
    uVig:     { value: 0.55 },
    uRes:     { value: new THREE.Vector2(1, 1) },
    uSpeed:   { value: 0 },        // 0..1 radial speed streaks at the edges
    uOD:      { value: 0 },        // 0..1 overdrive: saturation + hue push + edge glow
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uShift, uWarp, uFlash, uVig, uSpeed, uOD;
    uniform vec2 uRes;
    varying vec2 vUv;

    vec2 warp(vec2 uv) {
      vec2 c = uv * 2.0 - 1.0;
      float r2 = dot(c, c);
      c *= (1.0 + uWarp * r2) / (1.0 + uWarp * 1.4);   // slight zoom so corners stay filled
      return c * 0.5 + 0.5;
    }
    void main() {
      vec2 uv = warp(vUv);
      // outside the barrel: black
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
      vec2 d = (uv - 0.5);
      float k = uShift * (1.0 + 2.5 * dot(d, d) * 4.0);
      // radial chromatic split
      float r = texture2D(tDiffuse, uv + d * k * 2.0).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - d * k * 2.0).b;
      vec3 col = vec3(r, g, b);
      // subtle rolling scanline shimmer (CSS overlay does the heavy lines)
      float sl = 0.94 + 0.06 * sin(uv.y * uRes.y * 1.5 + uTime * 6.0);
      col *= sl;
      // vignette
      float v = smoothstep(0.95, 0.35, length(d) * (1.0 + uVig));
      col *= mix(1.0 - uVig * 0.6, 1.0, v);
      // speed streaks: thin radial lines near the edges that rush outward
      if (uSpeed > 0.01) {
        float ang = atan(d.y, d.x);
        float cell = floor(ang * 110.0);
        float rnd = fract(sin(cell * 91.7) * 43758.55);
        float len = length(d);
        float run = fract(len * 1.6 - uTime * (1.4 + rnd * 1.6) + rnd);
        float w = abs(fract(ang * 110.0) - 0.5);
        float line = step(0.86, rnd) * smoothstep(0.3, 0.62, len) * smoothstep(0.45, 0.0, run) * smoothstep(0.12, 0.02, w);
        col += line * uSpeed * vec3(0.6, 0.9, 1.0) * 0.32;
      }
      // overdrive: punchier saturation, warm/magenta edge bloom
      if (uOD > 0.01) {
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        col = mix(col, mix(vec3(lum), col, 1.6), uOD);
        float e = smoothstep(0.42, 0.78, length(d));
        col += e * e * uOD * mix(vec3(1.0, 0.17, 0.84), vec3(0.1, 0.94, 1.0), 0.5 + 0.5 * sin(uTime * 5.0)) * 0.35;
      }
      // hit flash: push toward magenta-white
      col = mix(col, vec3(1.0, 0.55, 0.95) * (0.35 + col), uFlash * 0.7);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export class Post {
  constructor(renderer, scene, camera, opts) {
    this.renderer = renderer;
    this.composer = new EffectComposer(renderer);
    this.renderPass = new RenderPass(scene, camera);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), opts.bloomStrength, opts.radius != null ? opts.radius : 0.4, opts.threshold != null ? opts.threshold : 0.32);
    this.crt = new ShaderPass(CRTShader);
    this.out = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.crt);
    this.composer.addPass(this.out);
    this.baseShift = opts.reduced ? 0.0006 : 0.0015;
    this.shiftPulse = 0;
    this.flash = 0;
    this.reduced = opts.reduced;
  }
  setSize(w, h, pr) {
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.crt.uniforms.uRes.value.set(w * pr, h * pr);
    // bloom at half res keeps mobile fill-rate sane
    this.bloom.setSize(Math.max(64, (w * pr) >> 1), Math.max(64, (h * pr) >> 1));
  }
  /** kick chromatic aberration (0..1); tint=true also washes the frame magenta (player damage) */
  hit(strength, tint) {
    if (this.reduced) strength *= 0.35;
    this.shiftPulse = Math.max(this.shiftPulse, strength);
    if (tint) this.flash = Math.max(this.flash, strength * 0.9);
  }
  update(dt, t) {
    this.shiftPulse = Math.max(0, this.shiftPulse - dt * 2.4);
    this.flash = Math.max(0, this.flash - dt * 3.5);
    const u = this.crt.uniforms;
    u.uTime.value = t;
    u.uShift.value = this.baseShift + this.shiftPulse * 0.012;
    u.uFlash.value = this.flash;
    u.uSpeed.value += ((this.reduced ? 0 : this.speedTarget || 0) - u.uSpeed.value) * Math.min(1, dt * 4);
    u.uOD.value += ((this.odTarget || 0) - u.uOD.value) * Math.min(1, dt * 5);
  }
  render() { this.composer.render(); }
  dispose() { this.composer.dispose && this.composer.dispose(); }
}
