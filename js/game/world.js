/* SHATTER RUN // world.js — the hall you glide through: floor, sky dome, architecture (instanced),
   clouds and bubbles, stage gates, lights, environment map, and a palette that lerps between stages.
   v6 (2026-12-10): six themes (see palette.js). Floor / sky / ceiling crossfade by theme weights;
   architecture carries its theme per instance so rooms past the next gate already wear the next look. */
import * as THREE from "three";
import { STAGES, THEMES, themeIndex } from "./palette.js?v=26";

export const HALL_W = 11;       // x ∈ [-5.5, 5.5]
export const HALL_H = 7;
const AHEAD = 230, BEHIND = 18;
const FOG_NEAR = 40, FOG_FAR = 210;
const HW = (HALL_W / 2).toFixed(2);
const NT = THEMES.length;

const NOISE = /* glsl */`
  float hash21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
  float gridLine(vec2 p, float cell) { vec2 g = abs(fract(p / cell - 0.5) - 0.5) / fwidth(p / cell); return 1.0 - min(min(g.x, g.y), 1.0); }
  float checker(vec2 p) { vec2 w = fwidth(p) + 1e-4; vec2 i = 2.0 * (abs(fract((p - 0.5 * w) * 0.5) - 0.5) - abs(fract((p + 0.5 * w) * 0.5) - 0.5)) / w; return 0.5 - 0.5 * i.x * i.y; }
  float det(sampler2D t, vec2 uv, float k) { return 1.0 + (texture2D(t, uv).r - 0.5) * 2.0 * k; }
  // bright themes are authored as display colours: undo the composer's sRGB lift + ACES squash
  vec3 lin(vec3 c, float k) { return mix(c, pow(max(c, 0.0), vec3(2.2)) * 1.4, k); }
  float caustic(vec2 p, float t) { vec2 q = p * 0.9; float c = 0.0;
    for (int i = 0; i < 3; i++) { q += vec2(sin(q.y * 1.7 + t * 0.9), cos(q.x * 1.3 - t * 0.7)) * 0.55; c += abs(sin(q.x + q.y)); }
    return pow(max(0.0, 1.0 - c / 3.0), 3.0) * 2.2; }
`;

/* ---------- floor (and ceiling) — world-space, theme-weighted ---------- */
const FloorShader = {
  uniforms: {
    uColor: { value: new THREE.Color() }, uColor2: { value: new THREE.Color() }, uBg: { value: new THREE.Color() }, uHz: { value: new THREE.Color() },
    uTileA: { value: new THREE.Color() }, uTileB: { value: new THREE.Color() },
    uPulseZ: { value: -1e9 }, uPulseT: { value: 1 }, uTime: { value: 0 }, uCeil: { value: 0 },
    uW0: { value: new THREE.Vector3(1, 0, 0) }, uW1: { value: new THREE.Vector3(0, 0, 0) },   // cyber dream pool | aero vapor back
    uPath: { value: new THREE.Vector4(0, 0, 0, 1) },
    uZone: { value: new THREE.Vector4(0, 0, 0, 0) },    // z0, z1, kind (0 none, 1 wind, 2 boost, 3 other), wind
    uZoneCol: { value: new THREE.Color() },
    tGrass: { value: null }, tCarpet: { value: null }, tTile: { value: null },
  },
  vertexShader: /* glsl */`
    varying vec3 vW; varying float vDist;
    void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vDist = -mv.z; gl_Position = projectionMatrix * mv; }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 uColor, uColor2, uBg, uHz, uTileA, uTileB, uZoneCol, uW0, uW1;
    uniform sampler2D tGrass, tCarpet, tTile;
    uniform float uPulseZ, uPulseT, uTime, uCeil; uniform vec4 uPath, uZone;
    varying vec3 vW; varying float vDist;
    ${NOISE}
    float pathX(float z) {
      float a = clamp((-z - 120.0) / 80.0, 0.0, 6.0) * uPath.w;
      return a * (0.62 * sin(z * 0.0072 + uPath.x) + 0.28 * sin(z * 0.0151 + uPath.y) + 0.1 * sin(z * 0.029 + uPath.z));
    }
    void main() {
      vec2 p = vW.xz;
      float cx = pathX(vW.z), lx = vW.x - cx;
      float edge = 1.0 - smoothstep(0.0, 0.18, abs(abs(lx) - ${HW}));
      float lane = 1.0 - smoothstep(3.0, ${HW}, abs(lx));
      float fog = 1.0 - smoothstep(${FOG_NEAR.toFixed(1)}, ${FOG_FAR.toFixed(1)}, vDist);
      float near = smoothstep(0.0, 4.0, vDist);
      vec3 col = vec3(0.0);
      if (uCeil > 0.5) {
        // ceiling: only cyber / pool / back have one; dither it away elsewhere
        float vis = uW0.x + uW0.z + uW1.z;
        if (hash21(gl_FragCoord.xy) > vis) discard;
        if (uW0.x > 0.001) { float g = gridLine(p, 1.0) * 0.10 + gridLine(p, 5.0) * 0.5; col += uW0.x * (uBg * (0.4 + 0.35 * lane) + uColor * g * 0.5 + uColor2 * edge * 0.9); }
        if (uW0.z > 0.001) { col += uW0.z * mix(uTileA, uTileB, 0.25) * 0.92 * det(tTile, p / 2.4, 0.55); }
        if (uW1.z > 0.001) {   // backrooms: ceiling tiles with fluorescent panels
          vec2 c = p / vec2(1.2, 1.2); float g = gridLine(p, 1.2);
          vec2 id = floor(c); vec2 f = fract(c);
          float lamp = step(0.62, hash21(id * 0.73)) * step(0.15, f.x) * step(f.x, 0.85) * step(0.2, f.y) * step(f.y, 0.8);
          float flick = 0.85 + 0.15 * step(0.97, hash21(id + floor(uTime * 12.0)));
          col += uW1.z * (mix(uTileA * 0.95, uTileB, g * 0.6) + lamp * flick * vec3(1.6, 1.6, 1.4));
        }
        col /= max(0.001, vis);
      } else {
        if (uW0.x > 0.001) {   // cyber: neon grid
          float g = gridLine(p, 1.0) * 0.10 + gridLine(p, 5.0) * 0.5;
          col += uW0.x * (uBg * (0.4 + 0.35 * lane) + uColor * g * 0.5 + uColor2 * edge * 0.9);
        }
        if (uW0.y > 0.001) {   // dreamcore: soft checkerboard to the horizon
          vec3 d = mix(uTileA, uTileB, checker(p / 2.0));
          d = mix(d, uColor, edge * 0.7);
          col += uW0.y * d;
        }
        if (uW0.z > 0.001) {   // poolrooms: tile under shallow water, caustics
          vec3 d = mix(uTileA, uTileB, 0.62 - 0.2 * lane) * det(tTile, p / 2.4, 0.7);
          d += caustic(p, uTime) * 0.32 * vec3(0.85, 1.0, 1.0);
          d = mix(d, uColor, edge * 0.5);
          col += uW0.z * d;
        }
        if (uW1.x > 0.001) {   // aero: mown grass with a glossy sheen
          float n = vnoise(p * 0.3);
          float stripe = step(0.5, fract(lx / 2.4));
          vec3 d = mix(uTileB, uTileA, 0.3 + 0.22 * stripe + 0.3 * n) * det(tGrass, p / 3.0, 0.75);
          d += vec3(0.25, 0.3, 0.15) * pow(1.0 - smoothstep(0.0, 60.0, vDist), 2.0) * 0.25;
          d = mix(d, vec3(1.0), edge * 0.55);
          col += uW1.x * d;
        }
        if (uW1.y > 0.001) {   // vapor: dark floor, glowing magenta grid
          float g = gridLine(p, 3.0);
          vec3 d = uTileB + uColor * g * 1.4 + uColor2 * edge * 1.2;
          col += uW1.y * d;
        }
        if (uW1.z > 0.001) {   // backrooms: damp carpet
          float n = vnoise(p * 0.35);
          vec3 d = mix(uTileB, uTileA, 0.45 + 0.3 * n) * det(tCarpet, p / 1.6, 0.8);
          col += uW1.z * d;
        }
        // stage-gate pulse
        float pulse = (1.0 - smoothstep(0.0, 2.5, abs(vW.z - uPulseZ))) * (1.0 - uPulseT);
        col += uColor * pulse * 2.0;
        // zone marks: bright bands at the start / end, and a pattern inside
        if (uZone.z > 0.5) {
          float inZ = step(uZone.y, vW.z) * step(vW.z, uZone.x);
          float inLane = 1.0 - smoothstep(${(HALL_W / 2 - 0.3).toFixed(2)}, ${HW}, abs(lx));
          float band = (1.0 - smoothstep(0.0, 0.7, abs(vW.z - uZone.x))) + (1.0 - smoothstep(0.0, 0.7, abs(vW.z - uZone.y)));
          float mark = 0.0;
          if (uZone.z < 1.5) {          // wind: chevrons pointing downwind, sliding with it
            float s = sign(uZone.w);
            float u = lx * s - uTime * (1.5 + abs(uZone.w) * 0.45);
            mark = step(0.8, fract(u / 1.8 - abs(fract(vW.z / 2.4) - 0.5) * 1.1)) * 0.75;
          } else if (uZone.z < 2.5) {   // boost: chevrons pointing forward
            mark = step(0.75, fract((-vW.z + uTime * 9.0) / 3.0 - abs(lx) * 0.22));
          } else {                      // other zones: dotted floor
            mark = 1.0 - smoothstep(0.0, 0.05, length(fract(p / 1.5) - 0.5) - 0.08);
          }
          col = mix(col, uZoneCol * mix(1.7, 0.8, 1.0 - uW0.x - uW1.y), clamp(mark * inZ * 0.7 + band, 0.0, 1.0) * inLane);
        }
      }
      float nearK = mix(1.0, near, uW0.x);
      col = mix(uHz, col, fog * nearK);
      gl_FragColor = vec4(lin(col, 1.0 - uW0.x), 1.0);
    }
  `,
};

/* ---------- sky dome (follows the camera) ---------- */
const SkyShader = {
  uniforms: {
    uSky1: { value: new THREE.Color() }, uSky2: { value: new THREE.Color() }, uBg: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() },
    uSkyK: { value: 0 }, uClouds: { value: 0 }, uSun: { value: 0 }, uSunSize: { value: 0.03 }, uStripe: { value: 0 }, uTime: { value: 0 },
  },
  vertexShader: /* glsl */`varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSky1, uSky2, uBg, uSunCol; uniform float uSkyK, uClouds, uSun, uSunSize, uStripe, uTime;
    varying vec3 vDir;
    ${NOISE}
    void main() {
      vec3 d = normalize(vDir); float h = d.y;
      vec3 sky = mix(uSky2, uSky1, smoothstep(-0.02, 0.6, h));
      vec3 sd3 = normalize(vec3(0.0, 0.1, -1.0));
      float sd = dot(d, sd3);
      if (uSun > 0.01) {
        float ang = acos(clamp(sd, -1.0, 1.0));
        float disc = 1.0 - smoothstep(uSunSize * 0.92, uSunSize, ang);
        if (uStripe > 0.5) {   // vaporwave sun: horizontal cuts toward its lower half
          float rel = (d.y - sd3.y) / uSunSize;
          float cut = step(0.55 + rel * 0.5, fract(rel * 6.0 + 0.5)) * step(rel, 0.15);
          disc *= 1.0 - cut;
          vec3 sc = mix(vec3(1.0, 0.25, 0.55), uSunCol, smoothstep(-1.0, 0.8, rel));
          sky = mix(sky, sc * 1.4, disc * uSun);
        } else sky = mix(sky, uSunCol * 1.6, disc * uSun);
        sky += uSunCol * (pow(max(sd, 0.0), 90.0) * 0.6 + pow(max(sd, 0.0), 9.0) * 0.18) * uSun;
      }
      if (uClouds > 0.01 && h > -0.05) {
        vec2 q = d.xz / (h + 0.22) * 1.3 + vec2(uTime * 0.012, uTime * 0.004);
        float c = smoothstep(0.52, 0.78, fbm(q));
        float shade = 0.9 + 0.1 * fbm(q * 2.0 + 3.0);
        sky = mix(sky, vec3(1.0) * shade, c * uClouds * smoothstep(-0.05, 0.18, h));
      }
      gl_FragColor = vec4(lin(mix(uBg, sky, uSkyK), uSkyK), 1.0);
    }
  `,
};

/* ---------- architecture: instanced boxes, styled per instance ---------- */
const ArchShader = {
  uniforms: {
    uEdge: { value: new THREE.Color() }, uFill: { value: new THREE.Color() }, uHz: { value: new THREE.Color() },
    uTileA: { value: new THREE.Color() }, uTileB: { value: new THREE.Color() }, uSec: { value: new THREE.Color() },
    uTime: { value: 0 }, tTile: { value: null }, tWall: { value: null },
  },
  vertexShader: /* glsl */`
    attribute vec3 aSize; attribute float aSeed; attribute float aStyle;
    varying vec2 vUv; varying vec3 vN; varying vec3 vSize; varying float vSeed; varying float vDist; varying float vStyle; varying float vY;
    void main() {
      vUv = uv; vN = normal; vSize = aSize; vSeed = aSeed; vStyle = aStyle; vY = position.y;
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vec4 mv = viewMatrix * w; vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 uEdge, uFill, uHz, uTileA, uTileB, uSec; uniform float uTime; uniform sampler2D tTile, tWall;
    float det(sampler2D t, vec2 uv, float k) { return 1.0 + (texture2D(t, uv).r - 0.5) * 2.0 * k; }
    vec3 lin(vec3 c, float k) { return mix(c, pow(max(c, 0.0), vec3(2.2)) * 1.4, k); }
    varying vec2 vUv; varying vec3 vN; varying vec3 vSize; varying float vSeed; varying float vDist; varying float vStyle; varying float vY;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vSeed * 17.0) * 43758.5453); }
    float gl(float v, float cell) { float f = abs(fract(v / cell - 0.5) - 0.5) / fwidth(v / cell); return 1.0 - min(f, 1.0); }
    void main() {
      vec2 fs = abs(vN.y) > 0.5 ? vSize.xz : (abs(vN.x) > 0.5 ? vSize.zy : vSize.xy);
      vec2 p = vUv * fs;
      vec2 e2 = min(p, fs - p);
      float e = min(e2.x, e2.y);
      float edge = 1.0 - smoothstep(0.0, fwidth(e) * 1.5, e);
      float side = abs(vN.y) < 0.5 ? 1.0 : 0.0;
      float shade = 0.55 + 0.45 * abs(vN.y) + 0.2 * abs(vN.x);
      int st = int(vStyle + 0.5);
      vec3 col;
      if (st == 1) {          // dream: chalky white-pastel, faint outline, soft vertical gradient
        col = mix(uTileB, uTileA, 0.55 + 0.45 * vY) * (0.82 + 0.18 * abs(vN.y) + 0.08 * abs(vN.x)) + uEdge * edge * 0.25;
      } else if (st == 2) {   // pool: white tile with aqua grout
        col = mix(uTileA, uTileB, 0.2) * det(tTile, p / 2.4, 0.55) * (0.85 + 0.15 * abs(vN.y) + 0.06 * abs(vN.x));
      } else if (st == 3) {   // aero: glossy glass-blue, white rim, a specular band
        float band = smoothstep(0.62, 0.7, vY) * (1.0 - smoothstep(0.7, 0.86, vY));
        col = mix(uEdge * 0.55 + vec3(0.1, 0.25, 0.35), vec3(0.85, 0.97, 1.0), 0.25 + 0.6 * vY) * shade + vec3(1.0) * (edge * 0.8 + band * 0.55 * side);
      } else if (st == 4) {   // vapor: pale marble, neon outline
        float vein = smoothstep(0.92, 1.0, sin(p.x * 3.1 + sin(p.y * 1.7) * 2.0) * 0.5 + 0.5) * 0.12;
        col = uTileA * shade * (0.92 - vein) + uEdge * edge * 1.1;
      } else if (st == 5) {   // backrooms: striped yellow wallpaper, dark baseboard
        float stripe = step(0.5, fract(p.x / 0.34)) * 0.04;
        float base = 1.0 - step(0.12, p.y);
        col = mix(uTileA * (0.92 + stripe) * det(tWall, p / 2.2, 0.55), uTileB * 0.6, base * side) * (0.8 + 0.2 * abs(vN.y));
      } else {                // cyber: dark fill, neon edges, seams, emissive slots
        float seam = 0.0;
        if (side > 0.5 && fs.y > 3.0) { float fy = fract(p.y / 1.5); seam = (1.0 - smoothstep(0.0, fwidth(p.y) * 1.2, min(fy, 1.0 - fy) * 1.5)) * 0.14; }
        float slot = 0.0;
        if (side > 0.5) {
          vec2 id = floor(p / vec2(1.2, 0.5)); vec2 f = fract(p / vec2(1.2, 0.5));
          float lit = step(0.975, hash(id)) * step(0.3, fract(hash(id + 5.0) + uTime * 0.07));
          slot = lit * step(0.15, f.x) * step(f.x, 0.85) * step(0.35, f.y) * step(f.y, 0.65);
        }
        col = uFill * shade + uEdge * (edge * 0.7 + seam) + uEdge * slot * 0.6;
      }
      float fog = 1.0 - smoothstep(${FOG_NEAR.toFixed(1)}, ${FOG_FAR.toFixed(1)}, vDist);
      gl_FragColor = vec4(lin(mix(uHz, col, fog), st == 0 ? 0.0 : 1.0), 1.0);
    }
  `,
};

function rnd(a, b) { return a + Math.random() * (b - a); }

/** soft sprite textures, drawn once */
function cloudTex() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 128; const x = c.getContext("2d");
  for (let i = 0; i < 14; i++) {
    const px = 40 + Math.random() * 176, py = 56 + Math.random() * 36, r = 22 + Math.random() * 30;
    const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.6, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 6.3); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function bubbleTex() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 40, 64, 64, 62); g.addColorStop(0, "rgba(200,240,255,.05)"); g.addColorStop(0.75, "rgba(170,230,255,.25)"); g.addColorStop(0.93, "rgba(255,255,255,.85)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.beginPath(); x.arc(64, 64, 62, 0, 6.3); x.fill();
  const h = x.createRadialGradient(44, 40, 0, 44, 40, 20); h.addColorStop(0, "rgba(255,255,255,.95)"); h.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = h; x.beginPath(); x.arc(44, 40, 20, 0, 6.3); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class World {
  constructor(scene, renderer, path) {
    this.scene = scene; this.path = path;
    this.t = 0;
    this.stageIdx = 0;
    this.pal = this.makePal(STAGES[0]);      // current (lerped)
    this.target = this.makePal(STAGES[0]);
    this.w = new Float32Array(NT); this.w[0] = 1; this.wT = new Float32Array(NT); this.wT[0] = 1;
    this.sky = { clouds: 0, sun: 0, sunSize: 0.03, stripe: 0 }; this.skyT = { ...this.sky };

    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envTex = null;
    this.buildEnv(STAGES[0]);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.7);
    this.key = new THREE.DirectionalLight(0xffffff, 1.4);
    this.key.position.set(3, 8, 4);
    scene.add(this.key.target);
    this.fill = new THREE.PointLight(0xffffff, 14, 40, 2);
    scene.add(this.hemi, this.key, this.fill);

    scene.fog = new THREE.Fog(0x000000, FOG_NEAR, FOG_FAR);
    this.fogTarget = FOG_FAR;

    /* sky dome */
    this.skyMat = new THREE.ShaderMaterial({ ...SkyShader, uniforms: THREE.UniformsUtils.clone(SkyShader.uniforms), side: THREE.BackSide, depthWrite: false, fog: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), this.skyMat);
    this.dome.renderOrder = -10; this.dome.frustumCulled = false;
    scene.add(this.dome);

    /* floor + ceiling */
    const gg = new THREE.PlaneGeometry(240, 520, 1, 1); gg.rotateX(-Math.PI / 2);
    this.gridMat = new THREE.ShaderMaterial({ ...FloorShader, uniforms: THREE.UniformsUtils.clone(FloorShader.uniforms) });
    this.floor = new THREE.Mesh(gg, this.gridMat); this.floor.frustumCulled = false;
    scene.add(this.floor);
    this.ceilMat = new THREE.ShaderMaterial({ ...FloorShader, uniforms: THREE.UniformsUtils.clone(FloorShader.uniforms) });
    this.ceilMat.uniforms.uCeil.value = 1;
    this.ceil = new THREE.Mesh(gg.clone().rotateX(Math.PI), this.ceilMat); this.ceil.frustumCulled = false;
    this.ceil.position.y = HALL_H + 2;
    scene.add(this.ceil);

    /* architecture instances */
    this.nArch = 240;
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const sizes = new Float32Array(this.nArch * 3), seeds = new Float32Array(this.nArch), styles = new Float32Array(this.nArch);
    box.setAttribute("aSize", new THREE.InstancedBufferAttribute(sizes, 3));
    box.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    box.setAttribute("aStyle", new THREE.InstancedBufferAttribute(styles, 1));
    this.archMat = new THREE.ShaderMaterial({ ...ArchShader, uniforms: THREE.UniformsUtils.clone(ArchShader.uniforms) });
    this.arch = new THREE.InstancedMesh(box, this.archMat, this.nArch);
    this.arch.frustumCulled = false;
    this.sizesAttr = box.getAttribute("aSize"); this.styleAttr = box.getAttribute("aStyle");
    this.archData = [];
    for (let i = 0; i < this.nArch; i++) { this.archData.push({ x: 0, y: 0, z: 1e9, w: 1, h: 1, d: 1, solid: false, yaw: 0, style: 0 }); seeds[i] = Math.random(); }
    scene.add(this.arch);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
    this.nextArchZ = -10; this.room = null; this.roomEnd = 0; this.roomTheme = "cyber";
    this.gateTheme = null;   // { z, theme } — rooms beyond the next gate use the next stage's theme

    /* clouds + bubbles (sprites), faded in by theme */
    this.cloudMap = cloudTex(); this.bubbleMap = bubbleTex();
    this.sprites = [];
    for (let i = 0; i < 46; i++) {
      const bubble = i >= 28;
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubble ? this.bubbleMap : this.cloudMap, transparent: true, depthWrite: false, opacity: 0, fog: !bubble }));
      m.visible = false; scene.add(m);
      this.sprites.push({ m, bubble, x: 0, y: 0, z: 1e9, s: 1, ph: Math.random() * 6.28, vy: 0 });
    }

    /* stage gates */
    this.gates = [];
    const ringGeo = new THREE.TorusGeometry(HALL_W * 0.62, 0.16, 8, 48);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(HALL_W * 0.62 + 0.9, 0.05, 6, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      ring2.rotation.z = Math.PI / 8;
      g.add(ring, ring2);
      g.position.set(0, HALL_H * 0.5, 1e9);
      g.visible = false;
      scene.add(g);
      this.gates.push({ g, ring, ring2, z: 1e9, spin: rnd(0.2, 0.5) });
    }
    this.pulseZ = -1e9; this.pulseT = 1;

    /* zone motes */
    this.nMotes = 360;
    const mp = new Float32Array(this.nMotes * 3);
    this.moteData = [];
    for (let i = 0; i < this.nMotes; i++) { const m = { x: rnd(-8, 8), y: rnd(0.2, HALL_H), z: rnd(-60, 6) }; this.moteData.push(m); mp[i * 3] = m.x; mp[i * 3 + 1] = m.y; mp[i * 3 + 2] = m.z; }
    const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.BufferAttribute(mp, 3));
    this.moteMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.motes = new THREE.Points(mg, this.moteMat); this.motes.frustumCulled = false; scene.add(this.motes);
    this.moteMode = null; this.moteVel = new THREE.Vector3();
    this.zoneCol = new THREE.Color();
    this.loadTextures(renderer);
    this.applyPal();
  }
  /** CC0 detail maps from Poly Haven (assets/game/CREDITS.md); grey until loaded, so nothing waits on them */
  loadTextures(renderer) {
    const grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); grey.needsUpdate = true;
    const set = (name, tex) => { for (const M of [this.gridMat, this.ceilMat, this.archMat]) if (M.uniforms[name]) M.uniforms[name].value = tex; };
    for (const n of ["tGrass", "tCarpet", "tTile", "tWall"]) set(n, grey);
    const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1);
    const L = new THREE.TextureLoader();
    for (const [n, f] of [["tGrass", "grass"], ["tCarpet", "carpet"], ["tTile", "tile"], ["tWall", "wallpaper"]]) {
      L.load(new URL(`../../assets/game/${f}.jpg`, import.meta.url).href, (t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
        set(n, t);
      });
    }
  }

  /** mode: null | "wind" (vx) | "lowg" | "boost" | "highg" */
  setMotes(mode, vx) {
    this.moteMode = mode;
    if (mode === "wind") this.moteVel.set(vx, 0.2, 0);
    else if (mode === "lowg") this.moteVel.set(0, 0.7, 0);
    else if (mode === "highg") this.moteVel.set(0, -3.5, 0);
    else this.moteVel.set(0, 0, 0);
  }
  /** floor marking for a coming / current zone. z = {z0, z1, kind, wind} or null */
  setZoneMark(z) {
    const u = this.gridMat.uniforms.uZone.value;
    if (!z) { u.set(0, 0, 0, 0); return; }
    const kind = z.kind === "wind" ? 1 : z.kind === "boost" ? 2 : 3;
    u.set(z.z0, z.z1, kind, z.wind || 0);
    this.zoneCol.set(z.kind === "wind" ? 0xffb84a : z.kind === "boost" ? 0x19f0ff : z.kind === "lowg" ? 0x3dff9a : z.kind === "highg" ? 0xff2b3f : 0xb0b0c0);
    this.gridMat.uniforms.uZoneCol.value.copy(this.zoneCol);
  }

  buildEnv(S) {
    const sc = new THREE.Scene();
    const bright = S.theme !== "cyber";
    const bg = new THREE.Color(S.bg), pri = new THREE.Color(S.primary), sec = new THREE.Color(S.secondary);
    const top = new THREE.Color(S.sky1), hz = new THREE.Color(S.sky2);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uA: { value: (bright ? new THREE.Color(S.tileB) : bg.clone()).multiplyScalar(bright ? 0.7 : 0.25) }, uB: { value: bright ? hz.clone() : pri.clone().lerp(bg, 0.55).multiplyScalar(0.9) }, uC: { value: bright ? top.clone() : bg.clone().multiplyScalar(0.6) } },
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 uA,uB,uC; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h < 0.0 ? mix(uB, uA, smoothstep(0.0,-0.6,h)) : mix(uB, uC, smoothstep(0.0,0.7,h)); gl_FragColor = vec4(c,1.0); }",
    }));
    sc.add(dome);
    const strip = (col, x, y, z, w, h, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, y * 0.5, 0); sc.add(m);
    };
    strip(pri, -8, 6, -6, 6, 1.2, 1.3); strip(sec, 8, 5, -4, 5, 1.0, 1.1);
    strip(new THREE.Color(0xffffff), 0, 12, 2, 4, 4, bright ? 1.4 : 0.9); strip(pri, 0, 4, 12, 10, 0.6, 0.8);
    strip(sec, -6, 2.5, 8, 3, 3, 0.7);
    const tex = this.pmrem.fromScene(sc, 0.03).texture;
    if (this.envTex) this.envTex.dispose();
    this.envTex = tex; this.scene.environment = tex;
    dome.geometry.dispose();
  }
  makePal(S) {
    const c = (h) => new THREE.Color(h);
    return { bg: c(S.bg), fog: c(S.fog), primary: c(S.primary), secondary: c(S.secondary), glass: c(S.glass), ball: c(S.ball), floor: c(S.floor),
      sky1: c(S.sky1), sky2: c(S.sky2), tileA: c(S.tileA), tileB: c(S.tileB), sunCol: c(S.sunCol) };
  }
  stageDef(idx) { return STAGES[idx % STAGES.length]; }
  /** weight of the bright (non-cyber) themes right now, 0..1 */
  get bright() { return 1 - this.w[0]; }
  /** weight of the daylight themes (dream, pool, aero, backrooms) — vapor stays a night scene */
  get light() { return this.w[1] + this.w[2] + this.w[3] + this.w[5]; }
  get themeName() { let b = 0; for (let i = 1; i < NT; i++) if (this.w[i] > this.w[b]) b = i; return THEMES[b]; }
  setStage(idx) {
    this.stageIdx = idx;
    const S = this.stageDef(idx);
    this.target = this.makePal(S);
    this.wT.fill(0); this.wT[themeIndex(S.theme)] = 1;
    this.skyT = { clouds: S.clouds, sun: S.sun, sunSize: S.sunSize, stripe: S.stripe };
    this.buildEnv(S);
  }
  /** jump straight to the target look (no lerp) */
  snap() {
    for (const k of Object.keys(this.pal)) this.pal[k].copy(this.target[k]);
    this.w.set(this.wT); this.sky = { ...this.skyT }; this.room = null; this.applyPal();
  }
  /** place a gate ring at world z; rooms past it are built in the next stage's theme */
  placeGate(z, nextIdx) {
    const G = this.gates.find(g => g.z === 1e9) || this.gates[0];
    G.z = z; G.g.position.z = z; G.g.position.x = this.path.x(z); G.g.rotation.y = Math.atan2(-this.path.dx(z), 1); G.g.visible = true;
    if (nextIdx != null) { this.gateTheme = { z, theme: this.stageDef(nextIdx).theme }; if (this.nextArchZ < z) this.room = null; }
  }
  gatePulse(z) { this.pulseZ = z; this.pulseT = 0; }

  applyPal() {
    const P = this.pal, w = this.w;
    for (const M of [this.gridMat, this.ceilMat]) {
      const u = M.uniforms;
      u.uPath.value.set(this.path.p1, this.path.p2, this.path.p3, this.path.gain);
      u.uW0.value.set(w[0], w[1], w[2]); u.uW1.value.set(w[3], w[4], w[5]);
      u.uTileA.value.copy(P.tileA); u.uTileB.value.copy(P.tileB);
    }
    this.gridMat.uniforms.uColor.value.copy(P.primary);
    this.gridMat.uniforms.uColor2.value.copy(P.secondary);
    this.gridMat.uniforms.uBg.value.copy(P.floor).lerp(P.bg, 0.65);
    this.ceilMat.uniforms.uColor.value.copy(P.primary).multiplyScalar(0.35);
    this.ceilMat.uniforms.uColor2.value.copy(P.secondary).multiplyScalar(0.3);
    this.ceilMat.uniforms.uBg.value.copy(P.bg);
    // horizon / fog colour: dark for cyber, the sky's horizon for the bright themes
    const hz = this._hz || (this._hz = new THREE.Color());
    hz.copy(P.bg).multiplyScalar(0.45).lerp(P.fog, this.bright);
    this.gridMat.uniforms.uHz.value.copy(hz); this.ceilMat.uniforms.uHz.value.copy(hz);
    const A = this.archMat.uniforms;
    A.uEdge.value.copy(P.primary).multiplyScalar(0.9);
    A.uFill.value.copy(P.bg).lerp(P.floor, 0.35);
    A.uHz.value.copy(P.bg).multiplyScalar(0.6).lerp(P.fog, this.bright);
    A.uTileA.value.copy(P.tileA); A.uTileB.value.copy(P.tileB); A.uSec.value.copy(P.secondary);
    this.scene.fog.color.copy(P.fog).lerp(P.bg, 0.45 * (1 - this.bright));
    if (!this.scene.background) this.scene.background = new THREE.Color();
    this.scene.background.copy(P.bg);
    const K = this.skyMat.uniforms;
    K.uSky1.value.copy(P.sky1); K.uSky2.value.copy(P.sky2); K.uBg.value.copy(P.bg); K.uSunCol.value.copy(P.sunCol);
    K.uSkyK.value = this.bright; K.uClouds.value = this.sky.clouds; K.uSun.value = this.sky.sun; K.uSunSize.value = this.sky.sunSize; K.uStripe.value = this.sky.stripe;
    this.hemi.color.copy(P.primary).lerp(P.sky1, this.bright * 0.7); this.hemi.groundColor.copy(P.bg).lerp(P.tileB, this.bright);
    this.hemi.intensity = 0.7 + this.bright * 0.6;
    this.key.color.copy(P.secondary).lerp(P.sunCol, this.bright);
    this.fill.color.copy(P.primary);
    for (const G of this.gates) { G.ring.material.color.copy(P.primary).multiplyScalar(1.6); G.ring2.material.color.copy(P.secondary).multiplyScalar(1.2); }
  }

  /* ---------- procedural architecture: rooms per theme ---------- */
  pickRoom(z, theme) {
    const kinds = {
      cyber: ["corridor", "cathedral", "open", "tunnel", "colonnade"],
      dream: ["doors", "stairs", "arches", "floaters", "doors"],
      pool: ["poolhall", "poolcols", "poolhall"],
      aero: ["towers", "floaters", "glassarch"],
      vapor: ["marble", "arches", "pyramids"],
      back: ["backwalls", "backwalls", "backmaze"],
    }[theme] || ["corridor"];
    this.room = kinds[Math.floor(Math.random() * kinds.length)];
    this.roomTheme = theme;
    this.roomEnd = z - rnd(90, 170);
  }
  spawnArchAt(z, stage) {
    const theme = this.gateTheme && z < this.gateTheme.z ? this.gateTheme.theme : this.stageDef(this.stageIdx).theme;
    if (!this.room || z < this.roomEnd || theme !== this.roomTheme) this.pickRoom(z, theme);
    const style = themeIndex(theme);
    const free = () => this.archData.find(a => a.z === 1e9) || null;
    const yaw = Math.atan2(-this.path.dx(z), 1);
    const put = (x, y, zz, w, h, d, solid) => { const a = free(); if (!a) return; Object.assign(a, { x: x + this.path.x(zz), y, z: zz, w, h, d, solid: !!solid, yaw, style }); this.mark(a); };
    const hw = HALL_W / 2;
    const sd = () => (Math.random() < 0.5 ? -1 : 1);
    switch (this.room) {
      /* cyber */
      case "corridor": put(-hw - 0.6, 0, z, 0.5, HALL_H + 1.5, 10.5, true); put(hw + 0.6, 0, z, 0.5, HALL_H + 1.5, 10.5, true); if (Math.random() < 0.5) put(0, HALL_H + 0.2, z, HALL_W + 1.6, 0.4, 0.5, false); return 10;
      case "cathedral": put(-hw - 0.3, 0, z, 0.7, HALL_H + 5, 0.7, true); put(hw + 0.3, 0, z, 0.7, HALL_H + 5, 0.7, true); put(0, HALL_H + 4.2, z, HALL_W + 2, 0.5, 0.7, false); return rnd(8, 11);
      case "colonnade": for (let i = 0; i < 2; i++) { put(-hw - 0.4, 0, z - i * 4, 0.32, HALL_H + 2, 0.32, true); put(hw + 0.4, 0, z - i * 4, 0.32, HALL_H + 2, 0.32, true); } return 8;
      case "tunnel": put(-hw - 0.4, 0, z, 0.6, HALL_H + 0.6, 0.6, true); put(hw + 0.4, 0, z, 0.6, HALL_H + 0.6, 0.6, true); put(0, HALL_H + 0.6, z, HALL_W + 2, 0.6, 0.6, false); return 7;
      /* dreamcore: doors standing in the open, stairs to nowhere, arches, things floating */
      case "doors": {
        const s = sd(), x = s * rnd(hw + 1.5, hw + 9), w = rnd(1.1, 1.5), h = rnd(2.3, 2.8);
        put(x - w / 2, 0, z, 0.18, h, 0.18, false); put(x + w / 2, 0, z, 0.18, h, 0.18, false); put(x, h, z, w + 0.18, 0.18, 0.18, false);
        if (Math.random() < 0.5) put(x, 0, z + 0.25, w, h, 0.06, false);   // a door leaf, shut
        return rnd(9, 16);
      }
      case "stairs": {
        const s = sd(), x0 = s * rnd(hw + 2, hw + 7), n = 6 + (Math.random() * 6 | 0);
        for (let i = 0; i < n; i++) put(x0 + s * i * 0.55, 0, z, 0.6, 0.35 * (i + 1), 2.2, false);
        return rnd(14, 22);
      }
      case "arches": {
        const h = HALL_H + rnd(1, 3);
        put(-hw - 0.5, 0, z, 0.8, h, 0.8, true); put(hw + 0.5, 0, z, 0.8, h, 0.8, true); put(0, h, z, HALL_W + 1.8, 0.9, 0.8, false);
        return rnd(11, 16);
      }
      case "floaters": {
        put(sd() * rnd(hw + 3, 24), rnd(4, 14), z - rnd(0, 10), rnd(1.2, 4), rnd(1.2, 4), rnd(1.2, 4), false);
        if (Math.random() < 0.6) put(sd() * rnd(hw + 3, 24), rnd(3, 12), z - rnd(0, 10), rnd(0.8, 2.5), rnd(0.8, 2.5), rnd(0.8, 2.5), false);
        return rnd(8, 14);
      }
      /* poolrooms: tiled walls with openings, square columns */
      case "poolhall": {
        const gap = Math.random() < 0.35;
        if (!gap || Math.random() < 0.5) put(-hw - 0.5, 0, z, 0.5, HALL_H + 2, 8, true);
        if (!gap || Math.random() < 0.5) put(hw + 0.5, 0, z, 0.5, HALL_H + 2, 8, true);
        return 8;
      }
      case "poolcols": put(-hw - 0.2, 0, z, 1.1, HALL_H + 2, 1.1, true); put(hw + 0.2, 0, z, 1.1, HALL_H + 2, 1.1, true); if (Math.random() < 0.5) put(sd() * rnd(hw + 3, hw + 8), 0, z - 3, 1.1, HALL_H + 2, 1.1, false); return rnd(6, 9);
      /* aero: glassy towers far off, floating glossy blocks, light arches */
      case "towers": {
        put(sd() * rnd(14, 40), 0, z - rnd(0, 20), rnd(3, 7), rnd(14, 46), rnd(3, 7), false);
        if (Math.random() < 0.5) put(sd() * rnd(14, 40), 0, z - rnd(0, 20), rnd(3, 6), rnd(10, 30), rnd(3, 6), false);
        return rnd(14, 22);
      }
      case "glassarch": put(-hw - 0.6, 0, z, 0.5, HALL_H + 1, 0.5, true); put(hw + 0.6, 0, z, 0.5, HALL_H + 1, 0.5, true); put(0, HALL_H + 1, z, HALL_W + 1.7, 0.35, 1.4, false); return rnd(12, 18);
      /* vapor: marble colonnade, arches, pyramids (stepped) on the horizon */
      case "marble": put(-hw - 0.5, 0, z, 0.7, HALL_H + 1.5, 0.7, true); put(hw + 0.5, 0, z, 0.7, HALL_H + 1.5, 0.7, true); put(-hw - 0.5, HALL_H + 1.5, z, 1.1, 0.4, 1.1, false); put(hw + 0.5, HALL_H + 1.5, z, 1.1, 0.4, 1.1, false); return 7;
      case "pyramids": {
        const s = sd(), x = s * rnd(20, 40), zz = z - rnd(0, 20), b = rnd(10, 18);
        for (let i = 0; i < 5; i++) put(x, i * b * 0.16, zz, b * (1 - i * 0.19), b * 0.16, b * (1 - i * 0.19), false);
        return rnd(20, 30);
      }
      /* backrooms: walls everywhere, openings at random */
      case "backwalls": {
        if (Math.random() < 0.8) put(-hw - 0.4, 0, z, 0.3, HALL_H + 2, 6, true);
        if (Math.random() < 0.8) put(hw + 0.4, 0, z, 0.3, HALL_H + 2, 6, true);
        if (Math.random() < 0.3) put(sd() * rnd(hw + 3, hw + 10), 0, z, rnd(4, 9), HALL_H + 2, 0.3, false);
        return 6;
      }
      case "backmaze": {
        for (let i = 0; i < 3; i++) { const s = sd(); put(s * rnd(hw + 1, hw + 14), 0, z - rnd(0, 8), Math.random() < 0.5 ? 0.3 : rnd(3, 8), HALL_H + 2, Math.random() < 0.5 ? 0.3 : rnd(3, 8), false); }
        return rnd(6, 10);
      }
      default: {   // cyber "open": distant monoliths
        const side = sd();
        put(side * rnd(12, 30), 0, z - rnd(0, 20), rnd(2, 6), rnd(6, 26), rnd(2, 6), false);
        if (Math.random() < 0.4) put(-side * rnd(12, 30), 0, z - rnd(0, 20), rnd(2, 6), rnd(6, 26), rnd(2, 6), false);
        return rnd(14, 24);
      }
    }
  }
  mark(a) {
    const i = this.archData.indexOf(a);
    this.sizesAttr.setXYZ(i, a.w, a.h, a.d); this.sizesAttr.needsUpdate = true;
    this.styleAttr.setX(i, a.style || 0); this.styleAttr.needsUpdate = true;
  }
  solidsNear(z, range, out) {
    out.length = 0;
    for (const a of this.archData) if (a.solid && Math.abs(a.z - z) < range) out.push(a);
    return out;
  }

  update(dt, camZ, stage, camPos) {
    this.t += dt;
    const P = this.pal, T = this.target;
    const k = Math.min(1, dt * 0.9);
    for (const key of Object.keys(P)) P[key].lerp(T[key], k);
    for (let i = 0; i < NT; i++) this.w[i] += (this.wT[i] - this.w[i]) * k;
    for (const key of Object.keys(this.sky)) this.sky[key] += (this.skyT[key] - this.sky[key]) * k;
    this.applyPal();
    // bright themes see further
    const far = this.fogTarget * (1 + this.bright * 0.35);
    this.scene.fog.far += (far - this.scene.fog.far) * Math.min(1, dt * 0.8);
    this.scene.fog.near = Math.min(FOG_NEAR, this.scene.fog.far * 0.3);
    this.archMat.uniforms.uTime.value = this.t;
    this.gridMat.uniforms.uTime.value = this.t; this.ceilMat.uniforms.uTime.value = this.t; this.skyMat.uniforms.uTime.value = this.t;
    if (this.pulseT < 1) { this.pulseT = Math.min(1, this.pulseT + dt * 0.5); this.gridMat.uniforms.uPulseZ.value = this.pulseZ; this.gridMat.uniforms.uPulseT.value = this.pulseT; }

    this.floor.position.z = camZ - 200; this.ceil.position.z = camZ - 200;
    this.dome.position.set(camPos ? camPos.x : 0, 0, camZ);
    this.fill.position.set(0, HALL_H - 1, camZ - 6);
    this.key.position.set(3, 8, camZ + 4); this.key.target.position.set(0, 0, camZ - 20);

    // architecture
    for (const a of this.archData) if (a.z !== 1e9 && a.z - a.d * 0.5 > camZ + BEHIND) a.z = 1e9;
    if (this.gateTheme && this.gateTheme.z > camZ + BEHIND) this.gateTheme = null;
    let guard = 0;
    while (this.nextArchZ > camZ - AHEAD && guard++ < 60) { this.nextArchZ -= this.spawnArchAt(this.nextArchZ, stage); }
    for (let i = 0; i < this.nArch; i++) {
      const a = this.archData[i];
      if (a.z === 1e9) this._m.makeScale(0, 0, 0);
      else { this._q.setFromAxisAngle(this._up, a.yaw || 0); this._m.compose(this._p.set(a.x, a.y, a.z), this._q, this._s.set(a.w, a.h, a.d)); }
      this.arch.setMatrixAt(i, this._m);
    }
    this.arch.instanceMatrix.needsUpdate = true;

    // clouds (dream / aero) and bubbles (aero, a few in pool)
    const cloudK = this.w[1] + this.w[3] * 0.9, bubbleK = this.w[3] + this.w[2] * 0.35;
    const cx = this.path.x(camZ);
    for (const s of this.sprites) {
      const want = s.bubble ? bubbleK : cloudK;
      if (want < 0.02) { if (s.m.visible) s.m.visible = false; s.z = 1e9; continue; }
      if (s.z === 1e9 || s.z > camZ + 6) {   // (re)seed ahead
        if (s.bubble) { const sdx = Math.random() < 0.5 ? -1 : 1; s.x = cx + sdx * rnd(1.8, 8); s.y = rnd(0.3, 5); s.z = camZ - rnd(10, 90); s.s = rnd(0.35, 1.1); s.vy = rnd(0.3, 0.8); }
        else { const sdx = Math.random() < 0.5 ? -1 : 1; s.x = cx + sdx * rnd(10, 60); s.y = rnd(6, 26); s.z = camZ - rnd(40, 220); s.s = rnd(10, 26); s.vy = 0; }
      }
      if (s.bubble) { s.y += s.vy * dt; s.x += Math.sin(this.t * 1.3 + s.ph) * 0.3 * dt; if (s.y > HALL_H + 2) s.y = 0.2; }
      s.m.position.set(s.x, s.y, s.z); s.m.scale.set(s.s * (s.bubble ? 1 : 2), s.s, 1);
      s.m.material.opacity = Math.min(1, want) * (s.bubble ? 0.85 : 0.9);
      s.m.visible = true;
    }

    // motes
    const mo = this.moteMat;
    mo.opacity += (((this.moteMode ? 0.7 : 0) - mo.opacity) * Math.min(1, dt * 1.5));
    mo.blending = this.light > 0.5 ? THREE.NormalBlending : THREE.AdditiveBlending;
    if (mo.opacity > 0.01) {
      const arr = this.motes.geometry.attributes.position.array;
      for (let i = 0; i < this.nMotes; i++) {
        const m = this.moteData[i];
        m.x += this.moteVel.x * dt; m.y += this.moteVel.y * dt; m.z += this.moteVel.z * dt;
        if (this.moteMode === "boost") m.z += 18 * dt;
        const rz = m.z - camZ;
        if (rz > 8 || rz < -70 || Math.abs(m.x - cx) > 10 || m.y < 0 || m.y > HALL_H + 1) { m.x = cx + rnd(-8, 8); m.y = rnd(0.2, HALL_H); m.z = camZ - rnd(4, 65); }
        arr[i * 3] = m.x; arr[i * 3 + 1] = m.y; arr[i * 3 + 2] = m.z;
      }
      this.motes.geometry.attributes.position.needsUpdate = true;
      mo.color.copy(this.moteMode === "wind" ? this.zoneCol : this.pal.primary);
      mo.size = this.moteMode === "boost" ? 0.18 : this.moteMode === "wind" ? 0.13 : 0.09;
    }
    for (const G of this.gates) {
      if (G.z === 1e9) continue;
      G.g.rotation.z += dt * G.spin; G.ring2.rotation.z -= dt * G.spin * 1.7;
      if (G.z > camZ + BEHIND) { G.z = 1e9; G.g.visible = false; }
    }
  }
  reset(camZ) {
    for (const a of this.archData) a.z = 1e9;
    for (const G of this.gates) { G.z = 1e9; G.g.visible = false; }
    for (const s of this.sprites) { s.z = 1e9; s.m.visible = false; }
    this.nextArchZ = camZ - 6; this.room = null; this.gateTheme = null;
    this.setZoneMark(null);
    this.stageIdx = 0; this.target = this.makePal(STAGES[0]); this.pal = this.makePal(STAGES[0]);
    this.w.fill(0); this.w[0] = 1; this.wT.fill(0); this.wT[0] = 1;
    this.sky = { clouds: 0, sun: 0, sunSize: 0.03, stripe: 0 }; this.skyT = { ...this.sky };
    this.applyPal();
    this.buildEnv(STAGES[0]);
  }
}
