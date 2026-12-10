/* 創造的破壊 // balls.js — chrome spheres with gravity, bounces, and short trails */
import * as THREE from "three";

export const BALL_R = 0.19;
const MAX = 40;

export class Balls {
  constructor(scene) {
    this.scene = scene;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xe8eefc, metalness: 1.0, roughness: 0.18, envMapIntensity: 1.6 });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 22, 16), this.mat, MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    scene.add(this.mesh);
    this.items = [];
    for (let i = 0; i < MAX; i++) this.items.push({ alive: false, p: new THREE.Vector3(), pp: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, bounces: 0, hist: [], broke: 0 });
    // trails: one polyline per ball
    this.trailN = 10;
    this.trailGeo = new THREE.BufferGeometry();
    this.trailPos = new Float32Array(MAX * this.trailN * 2 * 3);
    this.trailCol = new Float32Array(MAX * this.trailN * 2 * 3);
    this.trailGeo.setAttribute("position", new THREE.BufferAttribute(this.trailPos, 3));
    this.trailGeo.setAttribute("color", new THREE.BufferAttribute(this.trailCol, 3));
    this.trails = new THREE.LineSegments(this.trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.trails.frustumCulled = false;
    scene.add(this.trails);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1);
    this.trailColor = new THREE.Color(0xffffff);
    this.g = 10.5; this.scale = 1; this.maxBounces = 3;   // perks tweak these
    this.magnets = null; this.magnetK = 0; this.magnetR = 4; this.wind = 0;
    this.onDead = null;   // called when a ball expires (the game counts misses)
  }

  throw(origin, dir, speed, inheritV) {
    const b = this.items.find(b => !b.alive); if (!b) return null;
    b.alive = true; b.t = 0; b.bounces = 0; b.broke = 0;
    b.p.copy(origin); b.pp.copy(origin);
    b.v.copy(dir).multiplyScalar(speed).add(inheritV);
    b.hist.length = 0;
    return b;
  }

  /** dt; solids: array of {x,y,z,w,h,d} AABBs (origin at base centre) */
  update(dt, solids, onBounce) {
    let n = 0;
    for (const b of this.items) {
      if (!b.alive) continue;
      b.t += dt;
      b.pp.copy(b.p);
      b.v.y -= this.g * dt;
      if (this.wind) b.v.x += this.wind * dt;
      // crystal magnet: bend toward the nearest crystal within reach
      if (this.magnetK > 0 && this.magnets) {
        let best = null, bd = this.magnetR * this.magnetR;
        for (const c of this.magnets) { const dx = c.x - b.p.x, dy = c.y - b.p.y, dz = c.z - b.p.z; const d2 = dx * dx + dy * dy + dz * dz; if (d2 < bd) { bd = d2; best = c; } }
        if (best) { const d = Math.sqrt(bd) || 1; const k = this.magnetK * (1 - d / this.magnetR) * dt; b.v.x += (best.x - b.p.x) / d * k; b.v.y += (best.y - b.p.y) / d * k; b.v.z += (best.z - b.p.z) / d * k; }
      }
      b.p.addScaledVector(b.v, dt);
      // floor
      const R = BALL_R * this.scale;
      if (b.p.y < R) {
        b.p.y = R;
        if (b.v.y < 0) { b.v.y = -b.v.y * 0.45; b.v.x *= 0.85; b.v.z *= 0.85; b.bounces++; if (onBounce && Math.abs(b.v.y) > 1.5) onBounce(b.p, Math.abs(b.v.y)); }
      }
      // solid boxes
      for (const a of solids) {
        const hx = a.w / 2 + R, hy = a.h / 2 + R, hz = a.d / 2 + R;
        const cx = a.x, cy = a.y + a.h / 2, cz = a.z;
        const dx = b.p.x - cx, dy = b.p.y - cy, dz = b.p.z - cz;
        if (Math.abs(dx) < hx && Math.abs(dy) < hy && Math.abs(dz) < hz) {
          const px = hx - Math.abs(dx), py = hy - Math.abs(dy), pz = hz - Math.abs(dz);
          if (px < py && px < pz) { b.p.x = cx + Math.sign(dx) * hx; b.v.x = -b.v.x * 0.5; }
          else if (py < pz) { b.p.y = cy + Math.sign(dy) * hy; b.v.y = -b.v.y * 0.5; }
          else { b.p.z = cz + Math.sign(dz) * hz; b.v.z = -b.v.z * 0.5; }
          b.bounces++;
          if (onBounce) onBounce(b.p, b.v.length());
        }
      }
      if (b.t > 3.6 || b.bounces > this.maxBounces) { b.alive = false; if (this.onDead) this.onDead(b); continue; }
      // trail history
      b.hist.unshift([b.p.x, b.p.y, b.p.z]);
      if (b.hist.length > this.trailN + 1) b.hist.length = this.trailN + 1;
      // instance
      this._q.setFromAxisAngle(this._s.set(0.3, 1, 0.2).normalize(), b.t * 6);
      this._m.compose(b.p, this._q, this._s.set(this.scale, this.scale, this.scale));
      this.mesh.setMatrixAt(n, this._m);
      // trail segments
      const base = n * this.trailN * 6;
      for (let i = 0; i < this.trailN; i++) {
        const a = b.hist[Math.min(i, b.hist.length - 1)] || [b.p.x, b.p.y, b.p.z];
        const c = b.hist[Math.min(i + 1, b.hist.length - 1)] || a;
        const o = base + i * 6;
        this.trailPos[o] = a[0]; this.trailPos[o + 1] = a[1]; this.trailPos[o + 2] = a[2];
        this.trailPos[o + 3] = c[0]; this.trailPos[o + 4] = c[1]; this.trailPos[o + 5] = c[2];
        const k = Math.pow(1 - i / this.trailN, 1.5) * Math.max(0, 1 - b.t * 0.3);
        const tc = this.trailColor;
        this.trailCol[o] = this.trailCol[o + 3] = tc.r * k; this.trailCol[o + 1] = this.trailCol[o + 4] = tc.g * k; this.trailCol[o + 2] = this.trailCol[o + 5] = tc.b * k;
      }
      n++;
    }
    // collapse unused trail segments
    for (let i = n * this.trailN * 6; i < this.trailPos.length; i += 3) { this.trailPos[i] = 0; this.trailPos[i + 1] = -999; this.trailPos[i + 2] = 0; }
    this.mesh.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailGeo.attributes.color.needsUpdate = true;
  }
  clear() { for (const b of this.items) b.alive = false; this.mesh.count = 0; }
}
