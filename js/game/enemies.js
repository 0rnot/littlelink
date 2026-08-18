/* 創造的破壊 // enemies.js — platonic solids with intent. Pools per type, enemy bullets. */
import * as THREE from "three";
import { C } from "./palette.js";

export const TYPES = {
  tetra:  { r: 1.0, hp: 1,  score: 100,  color: C.cyan,    speed: 6,  name: "正四面体", role: "SCOUT",    pool: 28 },
  cube:   { r: 1.15, hp: 3, score: 250,  color: C.cyan,    speed: 3,  name: "正六面体", role: "DRONE",    pool: 16 },
  octa:   { r: 1.25, hp: 2, score: 200,  color: C.magenta, speed: 2,  name: "正八面体", role: "SENTINEL", pool: 22, fires: true },
  icosa:  { r: 1.7, hp: 6,  score: 500,  color: C.white,   speed: 0,  name: "正二十面体", role: "WARDEN", pool: 10 },
  dodeca: { r: 2.4, hp: 14, score: 1200, color: C.amber,   speed: -4, name: "正十二面体", role: "MONOLITH", pool: 5, fires: true },
};

function geoFor(t) {
  switch (t) {
    case "tetra":  return new THREE.TetrahedronGeometry(1, 0);
    case "cube":   return new THREE.BoxGeometry(1.5, 1.5, 1.5);
    case "octa":   return new THREE.OctahedronGeometry(1.2, 0);
    case "icosa":  return new THREE.IcosahedronGeometry(1.5, 0);
    case "dodeca": return new THREE.DodecahedronGeometry(2.1, 0);
  }
}

export class Enemies {
  constructor(scene) {
    this.scene = scene;
    this.pools = {};
    this.active = [];
    for (const key of Object.keys(TYPES)) {
      const T = TYPES[key];
      const geo = geoFor(key);
      const edgesGeo = new THREE.EdgesGeometry(geo, 1);
      const col = new THREE.Color(T.color);
      const list = [];
      for (let i = 0; i < T.pool; i++) {
        const g = new THREE.Group();
        const faceMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
        const edgeMat = new THREE.LineBasicMaterial({ color: col.clone().lerp(new THREE.Color(0xffffff), 0.35).multiplyScalar(2.2), transparent: true, opacity: 1 });
        const faces = new THREE.Mesh(geo, faceMat);
        const edges = new THREE.LineSegments(edgesGeo, edgeMat);
        // nucleus: a tiny bright dual solid inside — the "core" you are cracking open
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(T.r * 0.28, 0), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        g.add(faces, edges, core);
        g.visible = false;
        scene.add(g);
        list.push({ g, faceMat, edgeMat, core, type: key, T, alive: false, x: 0, y: 0, z: 0, x0: 0, y0: 0, t: 0, hp: 1, hit: 0, pattern: "straight", amp: 0, freq: 0, phase: 0, fireT: 0, spinA: 0, spinB: 0, spinC: 0, seed: 0 });
      }
      this.pools[key] = list;
    }

    /* enemy bullets */
    this.maxB = 140;
    const bg = new THREE.OctahedronGeometry(0.34, 0);
    bg.scale(1, 1, 1.9);
    this.bMesh = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: new THREE.Color(C.magenta).multiplyScalar(2.0), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), this.maxB);
    this.bMesh.frustumCulled = false;
    this.bMesh.count = 0;
    scene.add(this.bMesh);
    this.bullets = [];
    for (let i = 0; i < this.maxB; i++) this.bullets.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0 });
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1); this._p = new THREE.Vector3();
    this._e = new THREE.Euler();
    this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
  }

  spawn(type, x, y, z, opts) {
    const list = this.pools[type];
    const e = list.find(e => !e.alive);
    if (!e) return null;
    const T = e.T;
    Object.assign(e, { alive: true, x, y, z, x0: x, y0: y, t: 0, hp: T.hp * (opts.hpMul || 1), hit: 0,
      pattern: opts.pattern || "straight", amp: opts.amp || 0, freq: opts.freq || 1, phase: opts.phase || 0,
      fireT: 1.2 + Math.random() * 1.5, seed: Math.random(),
      spinA: (Math.random() - 0.5) * 2.2, spinB: (Math.random() - 0.5) * 2.2, spinC: (Math.random() - 0.5) * 1.2 });
    e.g.visible = true; e.g.scale.setScalar(0.01);
    e.faceMat.opacity = 0.16; e.edgeMat.opacity = 1;
    this.active.push(e);
    return e;
  }

  kill(e) {
    e.alive = false; e.g.visible = false;
    const i = this.active.indexOf(e); if (i >= 0) this.active.splice(i, 1);
  }

  fire(e, tx, ty, tz, speed) {
    const b = this.bullets.find(b => !b.alive);
    if (!b) return;
    const dx = tx - e.x, dy = ty - e.y, dz = tz - e.z;
    const L = Math.hypot(dx, dy, dz) || 1;
    Object.assign(b, { alive: true, x: e.x, y: e.y, z: e.z, vx: dx / L * speed, vy: dy / L * speed, vz: dz / L * speed, t: 0 });
  }

  /** returns list of enemies that passed the player (for "missed" tallies) */
  update(dt, worldV, player, difficulty, mayFire) {
    const passed = [];
    for (let i = this.active.length - 1; i >= 0; i--) {
      const e = this.active[i];
      const T = e.T;
      e.t += dt;
      // approach: world flow + own thrust (scaled by difficulty)
      e.z += (worldV + T.speed * (0.7 + difficulty * 0.35)) * dt;
      switch (e.pattern) {
        case "sine":   e.x = e.x0 + Math.sin(e.t * e.freq + e.phase) * e.amp; break;
        case "vsine":  e.y = e.y0 + Math.sin(e.t * e.freq + e.phase) * e.amp; break;
        case "homing": { const k = 0.55 + difficulty * 0.25; e.x += (player.x - e.x) * Math.min(1, dt * k); e.y += (player.y - e.y) * Math.min(1, dt * k * 0.6); break; }
        case "orbit":  { e.x = e.x0 + Math.cos(e.t * e.freq + e.phase) * e.amp; e.y = e.y0 + Math.sin(e.t * e.freq + e.phase) * e.amp * 0.55; break; }
        case "bounce": { e.x += e.amp * dt; if (Math.abs(e.x) > 7) { e.amp = -e.amp; e.x = Math.sign(e.x) * 7; } break; }
      }
      e.y = Math.max(0.5, e.y);
      // materialise (scale-in), then tumble
      const s = Math.min(1, e.t * 3);
      e.g.scale.setScalar(s * (1 + e.hit * 0.25));
      e.g.position.set(e.x, e.y, e.z);
      e.g.rotation.x += e.spinA * dt; e.g.rotation.y += e.spinB * dt; e.g.rotation.z += e.spinC * dt;
      e.core.rotation.x -= dt * 3; e.core.rotation.y += dt * 2;
      if (e.hit > 0) { e.hit = Math.max(0, e.hit - dt * 8); }
      const flash = e.hit > 0 ? 1 : 0;
      e.faceMat.opacity = 0.16 + flash * 0.55;
      // fire
      if (T.fires && mayFire && e.z < -6 && e.z > -95) {
        e.fireT -= dt;
        if (e.fireT <= 0) {
          e.fireT = (T === TYPES.dodeca ? 0.9 : 1.6) / (0.8 + difficulty * 0.3) + Math.random() * 0.6;
          const sp = 30 + difficulty * 4;
          if (T === TYPES.dodeca) {
            // 3-way spread
            for (let k = -1; k <= 1; k++) this.fire(e, player.x + k * 3.2, player.y, 0, sp);
          } else this.fire(e, player.x, player.y, 0, sp);
        }
      }
      if (e.z > 9) { passed.push(e); this.kill(e); }
    }
    // bullets
    let n = 0;
    for (const b of this.bullets) {
      if (!b.alive) continue;
      b.t += dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += (b.vz + worldV * 0.6) * dt;
      if (b.z > 10 || b.z < -200 || b.t > 6) { b.alive = false; continue; }
      // orient along velocity
      this._p.set(b.x, b.y, b.z);
      const yaw = Math.atan2(b.vx, b.vz), pitch = -Math.atan2(b.vy, Math.hypot(b.vx, b.vz));
      this._q.setFromEuler(this._e.set(pitch, yaw, b.t * 6, "YXZ"));
      this._m.compose(this._p, this._q, this._s);
      this.bMesh.setMatrixAt(n++, this._m);
    }
    this.bMesh.count = n;
    if (n) this.bMesh.instanceMatrix.needsUpdate = true;
    return passed;
  }

  clearAll() {
    for (const e of [...this.active]) this.kill(e);
    for (const b of this.bullets) b.alive = false;
    this.bMesh.count = 0;
  }
}
