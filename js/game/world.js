/* 創造的破壊 // world.js — the hall you glide through: floor grid, outlined architecture (instanced),
   stage gates, lights, environment map, and a palette that lerps between stages. */
import * as THREE from "three";
import { STAGES } from "./palette.js";

export const HALL_W = 11;       // x ∈ [-5.5, 5.5]
export const HALL_H = 7;
const AHEAD = 230, BEHIND = 18;
const FOG_NEAR = 40, FOG_FAR = 210;

/* ---------- floor grid (world-space, palette-tinted) ---------- */
const GridShader = {
  uniforms: {
    uColor: { value: new THREE.Color() }, uColor2: { value: new THREE.Color() }, uBg: { value: new THREE.Color() },
    uPulseZ: { value: -1e9 }, uPulseT: { value: 1 },
    uPath: { value: new THREE.Vector4(0, 0, 0, 1) },   // p1, p2, p3, gain
  },
  vertexShader: /* glsl */`
    varying vec3 vW; varying float vDist;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
      vec4 mv = viewMatrix * w; vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 uColor, uColor2, uBg; uniform float uPulseZ, uPulseT; uniform vec4 uPath;
    varying vec3 vW; varying float vDist;
    float pathX(float z) {
      float a = clamp((-z - 120.0) / 80.0, 0.0, 6.0) * uPath.w;
      return a * (0.62 * sin(z * 0.0072 + uPath.x) + 0.28 * sin(z * 0.0151 + uPath.y) + 0.1 * sin(z * 0.029 + uPath.z));
    }
    float gridLine(vec2 p, float cell) {
      vec2 g = abs(fract(p / cell - 0.5) - 0.5) / fwidth(p / cell);
      return 1.0 - min(min(g.x, g.y), 1.0);
    }
    void main() {
      vec2 p = vW.xz;
      float minor = gridLine(p, 1.0) * 0.10;
      float major = gridLine(p, 5.0) * 0.5;
      float cx = pathX(vW.z);
      float edge = 1.0 - smoothstep(0.0, 0.18, abs(abs(vW.x - cx) - ${(HALL_W / 2).toFixed(2)}));
      // stage-gate pulse: a bright bar at the gate that fades
      float pulse = (1.0 - smoothstep(0.0, 2.5, abs(vW.z - uPulseZ))) * (1.0 - uPulseT);
      float fog = 1.0 - smoothstep(${FOG_NEAR.toFixed(1)}, ${FOG_FAR.toFixed(1)}, vDist);
      float near = smoothstep(0.0, 4.0, vDist);
      // soft lit patch under the hall (keeps the floor from being pure void)
      float lane = 1.0 - smoothstep(3.0, ${(HALL_W / 2).toFixed(2)}, abs(vW.x - cx));
      vec3 col = uBg * (0.4 + 0.35 * lane) + uColor * (minor + major) * 0.5 + uColor2 * edge * 0.9 + uColor * pulse * 2.0;
      col = mix(uBg * 0.45, col, fog * near);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/* ---------- architecture: instanced boxes with screen-space edge outlines ---------- */
const ArchShader = {
  uniforms: {
    uEdge: { value: new THREE.Color() }, uFill: { value: new THREE.Color() }, uBg: { value: new THREE.Color() },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */`
    attribute vec3 aSize; attribute float aSeed;
    varying vec2 vUv; varying vec3 vN; varying vec3 vSize; varying float vSeed; varying float vDist;
    void main() {
      vUv = uv; vN = normal; vSize = aSize; vSeed = aSeed;
      vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vec4 mv = viewMatrix * w; vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */`
    uniform vec3 uEdge, uFill, uBg; uniform float uTime;
    varying vec2 vUv; varying vec3 vN; varying vec3 vSize; varying float vSeed; varying float vDist;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + vSeed * 17.0) * 43758.5453); }
    void main() {
      vec2 fs = abs(vN.y) > 0.5 ? vSize.xz : (abs(vN.x) > 0.5 ? vSize.zy : vSize.xy);
      vec2 p = vUv * fs;
      vec2 e2 = min(p, fs - p);
      float e = min(e2.x, e2.y);
      float edge = 1.0 - smoothstep(0.0, fwidth(e) * 1.5, e);
      // thin horizontal seams every 1.5 units on tall faces (panelling)
      float seam = 0.0;
      if (abs(vN.y) < 0.5 && fs.y > 3.0) {
        float fy = fract(p.y / 1.5);
        seam = (1.0 - smoothstep(0.0, fwidth(p.y) * 1.2, min(fy, 1.0 - fy) * 1.5)) * 0.14;
      }
      // a few emissive slots
      float slot = 0.0;
      if (abs(vN.y) < 0.5) {
        vec2 id = floor(p / vec2(1.2, 0.5));
        vec2 f = fract(p / vec2(1.2, 0.5));
        float lit = step(0.975, hash(id));
        lit *= step(0.3, fract(hash(id + 5.0) + uTime * 0.07));
        slot = lit * step(0.15, f.x) * step(f.x, 0.85) * step(0.35, f.y) * step(f.y, 0.65);
      }
      // faux shading so boxes read as solid
      float shade = 0.55 + 0.45 * abs(vN.y) + 0.2 * abs(vN.x);
      float fog = 1.0 - smoothstep(${FOG_NEAR.toFixed(1)}, ${FOG_FAR.toFixed(1)}, vDist);
      vec3 col = uFill * shade + uEdge * (edge * 0.7 + seam) + uEdge * slot * 0.6;
      col = mix(uBg * 0.6, col, fog);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

function rnd(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export class World {
  constructor(scene, renderer, path) {
    this.scene = scene; this.path = path;
    this.t = 0;
    this.stageIdx = 0;
    this.pal = this.makePal(STAGES[0]);      // current (lerped)
    this.target = this.makePal(STAGES[0]);

    /* environment map for glass + chrome — rebuilt per stage so reflections carry the mood */
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envTex = null;
    this.buildEnv(STAGES[0]);

    /* lights (palette-driven) */
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.7);
    this.key = new THREE.DirectionalLight(0xffffff, 1.4);
    this.key.position.set(3, 8, 4);
    scene.add(this.key.target);
    this.fill = new THREE.PointLight(0xffffff, 14, 40, 2);
    scene.add(this.hemi, this.key, this.fill);

    /* fog */
    scene.fog = new THREE.Fog(0x000000, FOG_NEAR, FOG_FAR);
    this.fogTarget = FOG_FAR;

    /* floor */
    const gg = new THREE.PlaneGeometry(240, 520, 1, 1); gg.rotateX(-Math.PI / 2);
    this.gridMat = new THREE.ShaderMaterial({ ...GridShader, uniforms: THREE.UniformsUtils.clone(GridShader.uniforms) });
    this.floor = new THREE.Mesh(gg, this.gridMat); this.floor.frustumCulled = false;
    scene.add(this.floor);
    // ceiling, dim mirror of the floor
    this.ceilMat = this.gridMat.clone();
    this.ceil = new THREE.Mesh(gg.clone().rotateX(Math.PI), this.ceilMat); this.ceil.frustumCulled = false;
    this.ceil.position.y = HALL_H + 2;
    scene.add(this.ceil);

    /* architecture instances */
    this.nArch = 200;
    const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
    const sizes = new Float32Array(this.nArch * 3), seeds = new Float32Array(this.nArch);
    box.setAttribute("aSize", new THREE.InstancedBufferAttribute(sizes, 3));
    box.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    this.archMat = new THREE.ShaderMaterial({ ...ArchShader, uniforms: THREE.UniformsUtils.clone(ArchShader.uniforms) });
    this.arch = new THREE.InstancedMesh(box, this.archMat, this.nArch);
    this.arch.frustumCulled = false;
    this.sizesAttr = box.getAttribute("aSize");
    this.archData = [];
    for (let i = 0; i < this.nArch; i++) { this.archData.push({ x: 0, y: 0, z: 1e9, w: 1, h: 1, d: 1, solid: false, yaw: 0 }); seeds[i] = Math.random(); }
    scene.add(this.arch);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._up = new THREE.Vector3(0, 1, 0);
    this.nextArchZ = -10; this.room = null; this.roomEnd = 0;

    /* stage gates: big rings that mark a palette change */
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

    /* zone motes: drifting points that make wind / low-g / boost visible */
    this.nMotes = 360;
    const mp = new Float32Array(this.nMotes * 3);
    this.moteData = [];
    for (let i = 0; i < this.nMotes; i++) { const m = { x: rnd(-8, 8), y: rnd(0.2, HALL_H), z: rnd(-60, 6) }; this.moteData.push(m); mp[i * 3] = m.x; mp[i * 3 + 1] = m.y; mp[i * 3 + 2] = m.z; }
    const mg = new THREE.BufferGeometry(); mg.setAttribute("position", new THREE.BufferAttribute(mp, 3));
    this.moteMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    this.motes = new THREE.Points(mg, this.moteMat); this.motes.frustumCulled = false; scene.add(this.motes);
    this.moteMode = null; this.moteVel = new THREE.Vector3();
    this.applyPal();
  }
  /** mode: null | "wind" (vx) | "lowg" | "boost" | "highg" */
  setMotes(mode, vx) {
    this.moteMode = mode;
    if (mode === "wind") this.moteVel.set(vx, 0.2, 0);
    else if (mode === "lowg") this.moteVel.set(0, 0.7, 0);
    else if (mode === "highg") this.moteVel.set(0, -3.5, 0);
    else if (mode === "boost") this.moteVel.set(0, 0, 0);
    else this.moteVel.set(0, 0, 0);
  }

  /** small synthetic room: gradient dome + a few soft light strips in the stage colours */
  buildEnv(S) {
    const sc = new THREE.Scene();
    const bg = new THREE.Color(S.bg), pri = new THREE.Color(S.primary), sec = new THREE.Color(S.secondary);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uA: { value: bg.clone().multiplyScalar(0.25) }, uB: { value: pri.clone().lerp(bg, 0.55).multiplyScalar(0.9) }, uC: { value: bg.clone().multiplyScalar(0.6) } },
      vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "uniform vec3 uA,uB,uC; varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = h < 0.0 ? mix(uB, uA, smoothstep(0.0,-0.6,h)) : mix(uB, uC, smoothstep(0.0,0.7,h)); gl_FragColor = vec4(c,1.0); }",
    }));
    sc.add(dome);
    const strip = (col, x, y, z, w, h, ry, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.rotation.y = ry; m.lookAt(0, y * 0.5, 0); sc.add(m);
    };
    strip(pri, -8, 6, -6, 6, 1.2, 0, 1.3); strip(sec, 8, 5, -4, 5, 1.0, 0, 1.1);
    strip(new THREE.Color(0xffffff), 0, 12, 2, 4, 4, 0, 0.9); strip(pri, 0, 4, 12, 10, 0.6, 0, 0.8);
    strip(sec, -6, 2.5, 8, 3, 3, 0, 0.7);
    const tex = this.pmrem.fromScene(sc, 0.03).texture;
    if (this.envTex) this.envTex.dispose();
    this.envTex = tex; this.scene.environment = tex;
    dome.geometry.dispose();
  }
  makePal(S) {
    return { bg: new THREE.Color(S.bg), fog: new THREE.Color(S.fog), primary: new THREE.Color(S.primary), secondary: new THREE.Color(S.secondary), glass: new THREE.Color(S.glass), ball: new THREE.Color(S.ball), floor: new THREE.Color(S.floor) };
  }
  setStage(idx) {
    this.stageIdx = idx;
    const S = STAGES[idx % STAGES.length];
    this.target = this.makePal(S);
    this.buildEnv(S);
  }
  /** place a gate ring at world z */
  placeGate(z) {
    const G = this.gates.find(g => g.z === 1e9) || this.gates[0];
    G.z = z; G.g.position.z = z; G.g.position.x = this.path.x(z); G.g.rotation.y = Math.atan2(-this.path.dx(z), 1); G.g.visible = true;
  }
  gatePulse(z) { this.pulseZ = z; this.pulseT = 0; }

  applyPal() {
    const P = this.pal;
    this.gridMat.uniforms.uPath.value.set(this.path.p1, this.path.p2, this.path.p3, this.path.gain);
    this.ceilMat.uniforms.uPath.value.copy(this.gridMat.uniforms.uPath.value);
    this.gridMat.uniforms.uColor.value.copy(P.primary);
    this.gridMat.uniforms.uColor2.value.copy(P.secondary);
    this.gridMat.uniforms.uBg.value.copy(P.floor).lerp(P.bg, 0.65);
    this.ceilMat.uniforms.uColor.value.copy(P.primary).multiplyScalar(0.35);
    this.ceilMat.uniforms.uColor2.value.copy(P.secondary).multiplyScalar(0.3);
    this.ceilMat.uniforms.uBg.value.copy(P.bg);
    this.archMat.uniforms.uEdge.value.copy(P.primary).multiplyScalar(0.9);
    this.archMat.uniforms.uFill.value.copy(P.bg).lerp(P.floor, 0.35);
    this.archMat.uniforms.uBg.value.copy(P.bg);
    this.scene.fog.color.copy(P.fog).lerp(P.bg, 0.45);
    if (!this.scene.background) this.scene.background = new THREE.Color();
    this.scene.background.copy(P.bg);
    this.hemi.color.copy(P.primary); this.hemi.groundColor.copy(P.bg);
    this.key.color.copy(P.secondary);
    this.fill.color.copy(P.primary);
    for (const G of this.gates) { G.ring.material.color.copy(P.primary).multiplyScalar(1.6); G.ring2.material.color.copy(P.secondary).multiplyScalar(1.2); }
  }

  /* ---------- procedural architecture: rooms, not clutter ----------
     Every 90–170 m the hall changes character. Each room type places a few large,
     clean elements; nothing sits on the floor of the lane. */
  pickRoom(z) {
    const kinds = ["corridor", "cathedral", "open", "tunnel", "colonnade"];
    this.room = kinds[Math.floor(Math.random() * kinds.length)];
    this.roomEnd = z - rnd(90, 170);
  }
  spawnArchAt(z, stage) {
    if (!this.room || z < this.roomEnd) this.pickRoom(z);
    const free = () => this.archData.find(a => a.z === 1e9) || null;
    const yaw = Math.atan2(-this.path.dx(z), 1);
    const put = (x, y, z, w, h, d, solid) => { const a = free(); if (!a) return; Object.assign(a, { x: x + this.path.x(z), y, z, w, h, d, solid: !!solid, yaw }); this.mark(a); };
    const hw = HALL_W / 2;
    switch (this.room) {
      case "corridor": {   // continuous side walls in 10 m runs, low beam every other bay
        put(-hw - 0.6, 0, z, 0.5, HALL_H + 1.5, 10.5, true); put(hw + 0.6, 0, z, 0.5, HALL_H + 1.5, 10.5, true);
        if (Math.random() < 0.5) put(0, HALL_H + 0.2, z, HALL_W + 1.6, 0.4, 0.5, false);
        return 10;
      }
      case "cathedral": {  // tall paired columns, a high crossbeam, nothing at floor level inside the lane
        put(-hw - 0.3, 0, z, 0.7, HALL_H + 5, 0.7, true); put(hw + 0.3, 0, z, 0.7, HALL_H + 5, 0.7, true);
        put(0, HALL_H + 4.2, z, HALL_W + 2, 0.5, 0.7, false);
        return rnd(8, 11);
      }
      case "colonnade": {  // slim columns closer together, offset rows
        for (let i = 0; i < 2; i++) { put(-hw - 0.4, 0, z - i * 4, 0.32, HALL_H + 2, 0.32, true); put(hw + 0.4, 0, z - i * 4, 0.32, HALL_H + 2, 0.32, true); }
        return 8;
      }
      case "tunnel": {     // square frames every 7 m
        put(-hw - 0.4, 0, z, 0.6, HALL_H + 0.6, 0.6, true); put(hw + 0.4, 0, z, 0.6, HALL_H + 0.6, 0.6, true); put(0, HALL_H + 0.6, z, HALL_W + 2, 0.6, 0.6, false);
        return 7;
      }
      default: {           // open: distant monoliths only, wide spacing
        const side = Math.random() < 0.5 ? -1 : 1;
        put(side * rnd(12, 30), 0, z - rnd(0, 20), rnd(2, 6), rnd(6, 26), rnd(2, 6), false);
        if (Math.random() < 0.4) put(-side * rnd(12, 30), 0, z - rnd(0, 20), rnd(2, 6), rnd(6, 26), rnd(2, 6), false);
        return rnd(14, 24);
      }
    }
  }
  mark(a) {
    const i = this.archData.indexOf(a);
    this.sizesAttr.setXYZ(i, a.w, a.h, a.d); this.sizesAttr.needsUpdate = true;
  }
  /** axis-aligned solid boxes near z (for ball bounces) */
  solidsNear(z, range, out) {
    out.length = 0;
    for (const a of this.archData) if (a.solid && Math.abs(a.z - z) < range) out.push(a);
    return out;
  }

  update(dt, camZ, stage) {
    this.t += dt;
    // palette lerp
    const P = this.pal, T = this.target;
    const k = Math.min(1, dt * 0.9);
    for (const key of Object.keys(P)) P[key].lerp(T[key], k);
    this.applyPal();
    this.scene.fog.far += (this.fogTarget - this.scene.fog.far) * Math.min(1, dt * 0.8);
    this.scene.fog.near = Math.min(FOG_NEAR, this.scene.fog.far * 0.3);
    this.archMat.uniforms.uTime.value = this.t;
    if (this.pulseT < 1) { this.pulseT = Math.min(1, this.pulseT + dt * 0.5); this.gridMat.uniforms.uPulseZ.value = this.pulseZ; this.gridMat.uniforms.uPulseT.value = this.pulseT; }

    // floor + ceiling + lights ride along
    this.floor.position.z = camZ - 200; this.ceil.position.z = camZ - 200;
    this.fill.position.set(0, HALL_H - 1, camZ - 6);
    this.key.position.set(3, 8, camZ + 4); this.key.target.position.set(0, 0, camZ - 20);

    // recycle architecture behind camera; seed ahead
    for (const a of this.archData) if (a.z !== 1e9 && a.z - a.d * 0.5 > camZ + BEHIND) a.z = 1e9;
    let guard = 0;
    while (this.nextArchZ > camZ - AHEAD && guard++ < 60) { this.nextArchZ -= this.spawnArchAt(this.nextArchZ, stage); }
    for (let i = 0; i < this.nArch; i++) {
      const a = this.archData[i];
      if (a.z === 1e9) this._m.makeScale(0, 0, 0);
      else { this._q.setFromAxisAngle(this._up, a.yaw || 0); this._m.compose(this._p.set(a.x, a.y, a.z), this._q, this._s.set(a.w, a.h, a.d)); }
      this.arch.setMatrixAt(i, this._m);
    }
    this.arch.instanceMatrix.needsUpdate = true;

    // motes
    const mo = this.moteMat;
    mo.opacity += (((this.moteMode ? 0.7 : 0) - mo.opacity) * Math.min(1, dt * 1.5));
    if (mo.opacity > 0.01) {
      const arr = this.motes.geometry.attributes.position.array;
      const cx = this.path.x(camZ);
      for (let i = 0; i < this.nMotes; i++) {
        const m = this.moteData[i];
        m.x += this.moteVel.x * dt; m.y += this.moteVel.y * dt; m.z += this.moteVel.z * dt;
        if (this.moteMode === "boost") m.z += 18 * dt;   // rush past
        // recycle around the camera
        const rz = m.z - camZ;
        if (rz > 8 || rz < -70 || Math.abs(m.x - cx) > 10 || m.y < 0 || m.y > HALL_H + 1) { m.x = cx + rnd(-8, 8); m.y = rnd(0.2, HALL_H); m.z = camZ - rnd(4, 65); }
        arr[i * 3] = m.x; arr[i * 3 + 1] = m.y; arr[i * 3 + 2] = m.z;
      }
      this.motes.geometry.attributes.position.needsUpdate = true;
      mo.color.copy(this.pal.primary);
      mo.size = this.moteMode === "boost" ? 0.18 : 0.09;
    }
    // gates
    for (const G of this.gates) {
      if (G.z === 1e9) continue;
      G.g.rotation.z += dt * G.spin; G.ring2.rotation.z -= dt * G.spin * 1.7;
      if (G.z > camZ + BEHIND) { G.z = 1e9; G.g.visible = false; }
    }
  }
  reset(camZ) {
    for (const a of this.archData) a.z = 1e9;
    for (const G of this.gates) { G.z = 1e9; G.g.visible = false; }
    this.nextArchZ = camZ - 6; this.room = null;
    this.stageIdx = 0; this.target = this.makePal(STAGES[0]); this.pal = this.makePal(STAGES[0]); this.applyPal();
    this.buildEnv(STAGES[0]);
  }
}
