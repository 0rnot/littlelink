/* 創造的破壊 // world.js — infinite grid, wire towers, gates, horizon monolith, stars, streaks */
import * as THREE from "three";
import { C } from "./palette.js";

const FAR = 340;           // recycle distance
const FOG_NEAR = 90, FOG_FAR = 300;

/* ---------- floor grid ---------- */
const GridShader = {
  uniforms: {
    uOffset: { value: 0 },
    uColor:  { value: new THREE.Color(C.cyan) },
    uColor2: { value: new THREE.Color(C.magenta) },
    uBg:     { value: new THREE.Color(C.bg) },
    uPulse:  { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec3 vW; varying float vDist;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz;
      vec4 mv = viewMatrix * w;
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uOffset, uPulse; uniform vec3 uColor, uColor2, uBg;
    varying vec3 vW; varying float vDist;
    float gridLine(vec2 p, float cell) {
      vec2 g = abs(fract(p / cell - 0.5) - 0.5) / fwidth(p / cell);
      float l = min(g.x, g.y);
      return 1.0 - min(l, 1.0);
    }
    void main() {
      vec2 p = vec2(vW.x, vW.z + uOffset);
      float minor = gridLine(p, 2.0) * 0.12;
      float major = gridLine(p, 8.0);
      // lane edges glow (x = ±8)
      float lane = 1.0 - smoothstep(0.0, 0.25, abs(abs(vW.x) - 8.0));
      // pulse ring travelling outward from the ship on burst
      float ring = 0.0;
      if (uPulse > 0.0) {
        float d = length(vec2(vW.x, vW.z));
        float r = (1.0 - uPulse) * 90.0;
        ring = (1.0 - smoothstep(0.0, 3.0, abs(d - r))) * uPulse;
      }
      float fog = 1.0 - smoothstep(${FOG_NEAR.toFixed(1)}, ${FOG_FAR.toFixed(1)}, vDist);
      float near = smoothstep(-2.0, 6.0, vDist);   // don't blind under the camera
      vec3 col = uColor * (minor + major * 0.5) * 0.75;
      col += uColor2 * lane * 1.1;
      col += mix(uColor, uColor2, 0.5) * ring * 2.5;
      col *= fog * near;
      // gentle horizon haze
      float haze = (1.0 - fog) * 0.03;
      col += uColor * haze;
      gl_FragColor = vec4(col + uBg * 0.0, 1.0);
    }
  `,
};

/* ---------- towers: instanced boxes with screen-space wire edges + window grid ---------- */
const TowerShader = {
  uniforms: {
    uEdge:   { value: new THREE.Color(C.cyan) },
    uWin:    { value: new THREE.Color(C.magenta) },
    uWin2:   { value: new THREE.Color(C.cyan) },
    uBg:     { value: new THREE.Color(C.bg) },
    uTime:   { value: 0 },
  },
  vertexShader: /* glsl */`
    attribute vec3 aSize; attribute float aSeed;
    varying vec2 vUv; varying vec3 vN; varying vec3 vSize; varying float vSeed; varying float vDist;
    void main() {
      vUv = uv; vN = normal; vSize = aSize; vSeed = aSeed;
      vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 uEdge, uWin, uWin2, uBg; uniform float uTime;
    varying vec2 vUv; varying vec3 vN; varying vec3 vSize; varying float vSeed; varying float vDist;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vSeed * 17.0) * 43758.5453); }
    void main() {
      // face dimensions in world units (uv maps 0..1 on each face)
      vec2 fs = abs(vN.y) > 0.5 ? vSize.xz : (abs(vN.x) > 0.5 ? vSize.zy : vSize.xy);
      vec2 p = vUv * fs;
      // edge outline, ~1.5px in screen space
      vec2 e2 = min(p, fs - p);
      float e = min(e2.x, e2.y);
      float w = fwidth(e) * 1.6;
      float edge = 1.0 - smoothstep(0.0, w, e);
      // windows on side faces only
      float win = 0.0;
      if (abs(vN.y) < 0.5) {
        vec2 cell = vec2(1.6, 1.15);
        vec2 id = floor(p / cell);
        vec2 f = fract(p / cell);
        float lit = step(0.72, hash(id));
        // flicker a few
        lit *= step(0.08, fract(hash(id + 3.0) + uTime * (0.05 + hash(id + 9.0) * 0.1)));
        float inside = step(0.22, f.x) * step(f.x, 0.78) * step(0.28, f.y) * step(f.y, 0.72);
        win = lit * inside;
      }
      float fog = 1.0 - smoothstep(${FOG_NEAR.toFixed(1)}, ${FOG_FAR.toFixed(1)}, vDist);
      vec3 wcol = mix(uWin, uWin2, step(0.5, hash(vec2(vSeed, 2.0))));
      vec3 col = uBg * 0.5 + uEdge * edge * 0.62 + wcol * win * 0.34;
      col = mix(uBg, col, fog);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

function rnd(a, b) { return a + Math.random() * (b - a); }

export class World {
  constructor(scene) {
    this.scene = scene;
    this.speed = 38;
    this.t = 0;

    /* floor */
    const gg = new THREE.PlaneGeometry(400, 800, 1, 1);
    gg.rotateX(-Math.PI / 2);
    this.gridMat = new THREE.ShaderMaterial({ ...GridShader, uniforms: THREE.UniformsUtils.clone(GridShader.uniforms) });
    const grid = new THREE.Mesh(gg, this.gridMat);
    grid.position.set(0, 0, -300);
    grid.frustumCulled = false;
    scene.add(grid);

    /* ceiling grid, dimmer, mirrored high above — makes a "data canyon" */
    this.gridMat2 = this.gridMat.clone();
    this.gridMat2.uniforms.uColor.value = new THREE.Color(C.cyan).multiplyScalar(0.18);
    this.gridMat2.uniforms.uColor2.value = new THREE.Color(C.magenta).multiplyScalar(0.12);
    const ceil = new THREE.Mesh(gg.clone().rotateX(Math.PI), this.gridMat2);
    ceil.position.set(0, 46, -300);
    ceil.frustumCulled = false;
    scene.add(ceil);

    /* towers */
    this.nTowers = 110;
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);           // origin at base
    const sizes = new Float32Array(this.nTowers * 3);
    const seeds = new Float32Array(this.nTowers);
    box.setAttribute("aSize", new THREE.InstancedBufferAttribute(sizes, 3));
    box.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    this.towerMat = new THREE.ShaderMaterial({ ...TowerShader, uniforms: THREE.UniformsUtils.clone(TowerShader.uniforms) });
    this.towers = new THREE.InstancedMesh(box, this.towerMat, this.nTowers);
    this.towers.frustumCulled = false;
    this.towerData = [];
    for (let i = 0; i < this.nTowers; i++) {
      const d = this.makeTower(i, true);
      this.towerData.push(d);
      sizes[i * 3] = d.w; sizes[i * 3 + 1] = d.h; sizes[i * 3 + 2] = d.d;
      seeds[i] = Math.random();
    }
    this.sizesAttr = box.getAttribute("aSize");
    scene.add(this.towers);

    /* gates: octagonal rings drifting past overhead */
    this.gates = [];
    const ringGeo = new THREE.TorusGeometry(15, 0.1, 6, 8);
    const ringMatC = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.cyan).multiplyScalar(0.9) });
    const ringMatM = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.magenta).multiplyScalar(0.9) });
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, i % 2 ? ringMatM : ringMatC);
      ring.rotation.z = Math.PI / 8;
      // inner spokes: 4 short bars for machined feel
      const barGeo = new THREE.BoxGeometry(0.12, 2.2, 0.12);
      for (let k = 0; k < 8; k++) {
        const bar = new THREE.Mesh(barGeo, ring.material);
        const a = k * Math.PI / 4 + Math.PI / 8;
        bar.position.set(Math.cos(a) * 13.6, Math.sin(a) * 13.6, 0);
        bar.rotation.z = a - Math.PI / 2;
        g.add(bar);
      }
      g.add(ring);
      g.position.set(0, 12, -i * (FAR / 6) - 20);
      g.userData.spin = (i % 2 ? -1 : 1) * rnd(0.05, 0.12);
      scene.add(g);
      this.gates.push(g);
    }

    /* horizon monolith: colossal wire octahedron + orbit ring */
    this.monolith = new THREE.Group();
    const octa = new THREE.OctahedronGeometry(1, 0);
    const edges = new THREE.EdgesGeometry(octa);
    const wire = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: new THREE.Color(C.magenta).multiplyScalar(1.5), transparent: true, opacity: 0.85 }));
    wire.scale.setScalar(48);
    const faces = new THREE.Mesh(octa, new THREE.MeshBasicMaterial({ color: C.magenta, transparent: true, opacity: 0.06, depthWrite: false }));
    faces.scale.setScalar(48);
    const inner = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 0)),
      new THREE.LineBasicMaterial({ color: new THREE.Color(C.cyan).multiplyScalar(1.6), transparent: true, opacity: 0.9 }));
    inner.scale.setScalar(20);
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(70, 0.35, 6, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(C.cyan).multiplyScalar(0.9) }));
    orbit.rotation.x = Math.PI / 2.4;
    this.monolith.add(wire, faces, inner, orbit);
    this.monolith.position.set(0, 42, -290);
    this.monoInner = inner;
    this.monoOrbit = orbit;
    scene.add(this.monolith);

    /* stars */
    const nStars = 700;
    const sp = new Float32Array(nStars * 3);
    for (let i = 0; i < nStars; i++) {
      sp[i * 3] = rnd(-260, 260); sp[i * 3 + 1] = rnd(-10, 160); sp[i * 3 + 2] = rnd(-330, -120);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.55 }));
    scene.add(this.stars);

    /* speed streaks */
    this.nStreaks = 90;
    const lp = new Float32Array(this.nStreaks * 6);
    this.streakData = [];
    for (let i = 0; i < this.nStreaks; i++) {
      const s = { x: rnd(-40, 40), y: rnd(-2, 30), z: rnd(-160, 10), len: rnd(1.5, 4), v: rnd(1.4, 2.4) };
      if (Math.abs(s.x) < 9 && s.y < 8) s.y += 10;   // keep out of the play lane
      this.streakData.push(s);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.BufferAttribute(lp, 3));
    this.streaks = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 }));
    this.streaks.frustumCulled = false;
    scene.add(this.streaks);

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this.pulse = 0;
  }

  makeTower(i, initial) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const w = rnd(2.5, 7), d = rnd(2.5, 9);
    // taller far from lane, tiered heights for a skyline
    const dist = rnd(11, 46);
    const h = rnd(3, 10) + Math.pow(Math.random(), 0.6) * (dist * 0.9);
    return { x: side * dist, z: initial ? rnd(-FAR, 20) : rnd(-FAR, -FAR + 40), w, h, d };
  }

  /** dt seconds; speed multiplier from game */
  update(dt, speedMul) {
    this.t += dt;
    const v = this.speed * speedMul * dt;
    // grid scroll (world moves toward +z, so offset decreases)
    this.gridMat.uniforms.uOffset.value -= v;
    this.gridMat2.uniforms.uOffset.value -= v;
    if (this.pulse > 0) this.pulse = Math.max(0, this.pulse - dt * 0.9);
    this.gridMat.uniforms.uPulse.value = this.pulse;
    this.towerMat.uniforms.uTime.value = this.t;

    // towers
    let dirty = false;
    for (let i = 0; i < this.nTowers; i++) {
      const T = this.towerData[i];
      T.z += v;
      if (T.z > 30) {
        Object.assign(T, this.makeTower(i, false));
        this.sizesAttr.setXYZ(i, T.w, T.h, T.d); dirty = true;
      }
      this._m.compose(this._p.set(T.x, 0, T.z), this._q, this._s.set(T.w, T.h, T.d));
      this.towers.setMatrixAt(i, this._m);
    }
    this.towers.instanceMatrix.needsUpdate = true;
    if (dirty) this.sizesAttr.needsUpdate = true;

    // gates
    for (const g of this.gates) {
      g.position.z += v;
      g.rotation.z += g.userData.spin * dt;
      if (g.position.z > 22) g.position.z -= FAR;
    }

    // monolith breathes
    this.monolith.rotation.y += dt * 0.08;
    this.monoInner.rotation.x -= dt * 0.25;
    this.monoInner.rotation.z += dt * 0.17;
    this.monoOrbit.rotation.z += dt * 0.12;
    this.monolith.position.y = 42 + Math.sin(this.t * 0.4) * 1.5;

    // streaks
    const pos = this.streaks.geometry.attributes.position.array;
    for (let i = 0; i < this.nStreaks; i++) {
      const s = this.streakData[i];
      s.z += v * s.v;
      if (s.z > 12) { s.z = rnd(-180, -120); s.x = rnd(-40, 40); s.y = rnd(-2, 30); if (Math.abs(s.x) < 9 && s.y < 8) s.y += 10; }
      const o = i * 6;
      pos[o] = s.x; pos[o + 1] = s.y; pos[o + 2] = s.z;
      pos[o + 3] = s.x; pos[o + 4] = s.y; pos[o + 5] = s.z - s.len * speedMul;
    }
    this.streaks.geometry.attributes.position.needsUpdate = true;
  }

  burstPulse() { this.pulse = 1; }
}
