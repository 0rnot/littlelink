/* 創造的破壊 // balls.js — chrome spheres with gravity, bounces, and short trails */
import * as THREE from "three";

export const BALL_R = 0.19;
const MAX = 48;
/* per-ball state the ACTIVE panels write (game.js fires them); children inherit all of it */
const FXD = { gm: 1, rest: 0.45, home: 0, mag: 0, pull: 0, pierce: 0, blast: 0, shock: 0, zap: 0, drill: 0, freeze: 0, ric: 0, smul: 1,
  recov: 0, alch: 0, mito: 0, fork: 0, heavy: 0, grow: 0, phaseT: 0, critMul: 1, loopLeft: -1, shardN: 0, well: 0, helix: 0, helixT0: 0,
  hoverT: 0, vortex: 0, life: 0, comboAdd: 0, rushN: 0, pdt: 1, aimD: null, mods: null, si: 0, nt: 0, last: null, grp: null, waitF: null, hold: 0, twinned: false, cloned: false };
const FXK = Object.keys(FXD);

export class Balls {
  constructor(scene) {
    this.scene = scene;
    this.mat = new THREE.MeshStandardMaterial({ color: 0xe8eefc, metalness: 1.0, roughness: 0.18, envMapIntensity: 1.6 });
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(BALL_R, 14, 10), this.mat, MAX);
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
    this.magnets = null; this.magnetK = 0; this.magnetR = 4; this.wind = 0; this.homeTargets = null; this.paneTargets = null;
    this.onDead = null;   // called when a ball expires (the game counts misses)
  }

  throw(origin, dir, speed, inheritV) {
    const b = this.items.find(b => !b.alive); if (!b) return null;
    b.alive = true; b.t = 0; b.bounces = 0; b.broke = 0;
    b.p.copy(origin); b.pp.copy(origin);
    b.v.copy(dir).multiplyScalar(speed).add(inheritV);
    b.hist.length = 0;
    // build-panel state (game.js fires the panels): size, gravity, bounces, steering, one-shot effects
    Object.assign(b, FXD); b.sc = this.scale; b.bmax = this.maxBounces; b.gen = 0;
    return b;
  }
  /** a child of b heading along dir (unit), same speed; inherits everything fired so far */
  /** free slots in the pool */
  free() { let n = 0; for (const x of this.items) if (!x.alive) n++; return n; }
  spawnFrom(b, dir) {
    const c = this.items.find(x => !x.alive); if (!c) return null;
    const sp = b.v.length();
    c.alive = true; c.t = b.t; c.bounces = b.bounces; c.broke = 0;
    c.p.copy(b.p); c.pp.copy(b.p); c.v.copy(dir).multiplyScalar(sp); c.hist.length = 0;
    for (const k of FXK) c[k] = b[k];
    c.sc = b.sc; c.bmax = b.bmax;
    c.gen = b.gen + 1;
    if (c.grp) c.grp.left++;
    return c;
  }

  /** dt; solids: array of {x,y,z,w,h,d} AABBs (origin at base centre) */
  update(dt, solids, onBounce) {
    let n = 0;
    for (const b of this.items) {
      if (!b.alive) continue;
      b.t += dt;
      b.pp.copy(b.p);
      // 滞空: hang in the air, then go again faster
      if (b.hoverT > 0) { b.hoverT -= dt; if (b.hoverT <= 0) b.v.multiplyScalar(1.3); }
      else {
      b.v.y -= this.g * b.gm * dt;
      // 追尾 (weak spots) / 引力弾 (pane centres): steer toward the nearest target in front of the ball
      if (b.home > 0) this.steer(b, this.homeTargets, b.home, dt);
      if (b.pull > 0) this.steer(b, this.paneTargets, b.pull, dt);
      if (b.grow) b.sc = Math.min(3.5, b.sc * Math.pow(b.grow, dt));
      if (this.wind) b.v.x += this.wind * dt;
      // crystal magnet: bend toward the nearest crystal within reach
      if ((this.magnetK > 0 || b.mag > 0) && this.magnets) {
        const MK = Math.max(this.magnetK, b.mag), MR = b.mag > 0 ? 7 : this.magnetR;
        let best = null, bd = MR * MR;
        for (const c of this.magnets) { const dx = c.x - b.p.x, dy = c.y - b.p.y, dz = c.z - b.p.z; const d2 = dx * dx + dy * dy + dz * dz; if (d2 < bd) { bd = d2; best = c; } }
        if (best) { const d = Math.sqrt(bd) || 1; const k = MK * (1 - d / MR) * dt; b.v.x += (best.x - b.p.x) / d * k; b.v.y += (best.y - b.p.y) / d * k; b.v.z += (best.z - b.p.z) / d * k; }
      }
      b.p.addScaledVector(b.v, dt);
      if (b.helix) { const a = (b.t - b.helixT0) * 11; b.p.x += Math.cos(a) * b.helix * 11 * dt; b.p.y += Math.sin(a) * b.helix * 7 * dt; }
      // floor
      const R = BALL_R * b.sc;
      if (b.p.y < R) {
        b.p.y = R;
        if (b.v.y < 0) { b.v.y = -b.v.y * b.rest; b.v.x *= 0.85 + (b.rest - 0.45) * 0.3; b.v.z *= 0.85 + (b.rest - 0.45) * 0.3; b.bounces++; if (onBounce && Math.abs(b.v.y) > 1.5) onBounce(b.p, Math.abs(b.v.y)); }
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
      }
      if (b.t > 3.6 + b.life || b.bounces > b.bmax) { b.alive = false; if (this.onDead) this.onDead(b); continue; }
      // trail history
      b.hist.unshift([b.p.x, b.p.y, b.p.z]);
      if (b.hist.length > this.trailN + 1) b.hist.length = this.trailN + 1;
      // instance
      this._q.setFromAxisAngle(this._s.set(0.3, 1, 0.2).normalize(), b.t * 6);
      this._m.compose(b.p, this._q, this._s.set(b.sc, b.sc, b.sc));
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
  steer(b, list, str, dt) {
    if (!list || !list.length) return;
    let best = null, bd = 400;
    for (const c of list) { const dz = b.p.z - c.z; if (dz < 0.3) continue; const dx = c.x - b.p.x, dy = c.y - b.p.y; const d2 = dx * dx + dy * dy + dz * dz; if (d2 < bd && dx * dx + dy * dy < dz * dz * 1.2 + 4) { bd = d2; best = c; } }
    if (!best) return;
    const sp = b.v.length(), d = Math.sqrt(bd) || 1, k = Math.min(1, str * dt);
    b.v.x += ((best.x - b.p.x) / d * sp - b.v.x) * k; b.v.y += ((best.y - b.p.y) / d * sp - b.v.y) * k; b.v.z += ((best.z - b.p.z) / d * sp - b.v.z) * k;
  }
  clear() { for (const b of this.items) b.alive = false; this.mesh.count = 0; }
}
