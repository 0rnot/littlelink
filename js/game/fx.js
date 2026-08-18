/* 創造的破壊 // fx.js — shards, shock rings, muzzle flashes, player bullets, score popups */
import * as THREE from "three";
import { C } from "./palette.js";

export class FX {
  constructor(scene, hudEl) {
    this.scene = scene;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(); this._p = new THREE.Vector3(); this._e = new THREE.Euler();

    /* shards: instanced tetra, per-instance color; scale shrinks with life */
    this.maxShards = 520;
    const sg = new THREE.TetrahedronGeometry(0.34, 0);
    this.shardMesh = new THREE.InstancedMesh(sg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }), this.maxShards);
    this.shardMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.maxShards * 3), 3);
    this.shardMesh.frustumCulled = false;
    this.shardMesh.count = 0;
    scene.add(this.shardMesh);
    this.shards = [];
    for (let i = 0; i < this.maxShards; i++) this.shards.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, life: 0, max: 1, size: 1, r: 1, g: 1, b: 1 });

    /* wire shards: edge fragments (line segments) for that "cracked polyhedron" look */
    this.maxWire = 300;
    const wp = new Float32Array(this.maxWire * 6);
    const wc = new Float32Array(this.maxWire * 6);
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.BufferAttribute(wp, 3));
    wg.setAttribute("color", new THREE.BufferAttribute(wc, 3));
    this.wireLines = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.wireLines.frustumCulled = false;
    scene.add(this.wireLines);
    this.wires = [];
    for (let i = 0; i < this.maxWire; i++) this.wires.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dx: 0, dy: 0, dz: 0, life: 0, max: 1, r: 1, g: 1, b: 1 });

    /* shock rings */
    this.rings = [];
    const rg = new THREE.TorusGeometry(1, 0.05, 6, 32);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; scene.add(m);
      this.rings.push({ m, life: 0, max: 1, r0: 0, r1: 1, axis: 0 });
    }

    /* muzzle / hit flashes: additive icosa that pops */
    this.flashes = [];
    const fg = new THREE.IcosahedronGeometry(0.5, 0);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.visible = false; scene.add(m);
      this.flashes.push({ m, life: 0, max: 1, size: 1 });
    }

    /* player bullets */
    this.maxBullets = 160;
    const bg = new THREE.BoxGeometry(0.22, 0.22, 3.2);
    this.bulletMesh = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: new THREE.Color(C.cyan).lerp(new THREE.Color(0xffffff), 0.5).multiplyScalar(3.0), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), this.maxBullets);
    this.bulletMesh.frustumCulled = false;
    this.bulletMesh.count = 0;
    scene.add(this.bulletMesh);
    this.bullets = [];
    for (let i = 0; i < this.maxBullets; i++) this.bullets.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vz: 0, dmg: 1 });

    /* score popups (DOM, projected) */
    this.hud = hudEl;
    this.pops = [];
    for (let i = 0; i < 14; i++) {
      const el = document.createElement("span");
      el.className = "cd-pop"; el.hidden = true;
      hudEl.appendChild(el);
      this.pops.push({ el, life: 0, x: 0, y: 0, z: 0, v: new THREE.Vector3() });
    }
    this._col = new THREE.Color();
  }

  /* ---------- spawners ---------- */
  explode(x, y, z, color, radius, big) {
    const c = this._col.set(color);
    const n = big ? 46 : 22;
    for (let i = 0; i < n; i++) {
      const s = this.shards.find(s => !s.alive); if (!s) break;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      const sp = (6 + Math.random() * 16) * (big ? 1.4 : 1);
      Object.assign(s, { alive: true, x, y, z,
        vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.sin(ph) * Math.sin(th) * sp + 3, vz: Math.cos(ph) * sp,
        rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
        life: 0, max: 0.7 + Math.random() * 0.7, size: (0.4 + Math.random() * 0.9) * radius * (big ? 1.2 : 1),
        r: c.r * 1.8, g: c.g * 1.8, b: c.b * 1.8 });
      if (Math.random() < 0.3) { s.r = 1.8; s.g = 1.8; s.b = 1.8; }
    }
    // wire fragments
    const nw = big ? 40 : 18;
    for (let i = 0; i < nw; i++) {
      const w = this.wires.find(w => !w.alive); if (!w) break;
      const th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
      const sp = 8 + Math.random() * 20;
      const L = radius * (0.5 + Math.random() * 0.9);
      const dth = Math.random() * Math.PI * 2, dph = Math.acos(2 * Math.random() - 1);
      Object.assign(w, { alive: true, x, y, z,
        vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.sin(ph) * Math.sin(th) * sp + 2, vz: Math.cos(ph) * sp,
        dx: Math.sin(dph) * Math.cos(dth) * L, dy: Math.sin(dph) * Math.sin(dth) * L, dz: Math.cos(dph) * L,
        life: 0, max: 0.6 + Math.random() * 0.8, r: c.r * 2, g: c.g * 2, b: c.b * 2 });
    }
    this.ring(x, y, z, color, radius * 0.6, radius * (big ? 9 : 5), big ? 0.7 : 0.45);
    if (big) this.ring(x, y, z, C.white, radius * 0.4, radius * 6, 0.5, 1);
    this.flash(x, y, z, color, radius * (big ? 3.2 : 2.0), big ? 0.22 : 0.14);
  }
  ring(x, y, z, color, r0, r1, dur, axis) {
    const R = this.rings.find(r => r.life >= r.max) || this.rings[0];
    R.m.material.color.set(color).multiplyScalar(1.8);
    R.m.position.set(x, y, z);
    R.m.rotation.set(axis === 1 ? 0 : Math.PI / 2, 0, Math.random() * Math.PI);
    if (axis === 2) R.m.rotation.set(0, Math.PI / 2, 0);
    R.life = 0; R.max = dur; R.r0 = r0; R.r1 = r1; R.m.visible = true;
  }
  flash(x, y, z, color, size, dur) {
    const F = this.flashes.find(f => f.life >= f.max) || this.flashes[0];
    F.m.material.color.set(color).multiplyScalar(2.2);
    F.m.position.set(x, y, z);
    F.life = 0; F.max = dur; F.size = size; F.m.visible = true;
  }
  shoot(x, y, z, vx, vz, dmg) {
    const b = this.bullets.find(b => !b.alive); if (!b) return false;
    Object.assign(b, { alive: true, x, y, z, vx, vz, dmg: dmg || 1 });
    return true;
  }
  pop(x, y, z, text, cls) {
    const P = this.pops.find(p => p.life <= 0) || this.pops[0];
    P.el.textContent = text; P.el.className = "cd-pop " + (cls || "");
    P.el.hidden = false; P.life = 1.0; P.x = x; P.y = y; P.z = z;
  }

  /* ---------- per frame ---------- */
  update(dt, worldV, camera, w, h) {
    // shards
    let n = 0;
    for (const s of this.shards) {
      if (!s.alive) continue;
      s.life += dt;
      if (s.life >= s.max) { s.alive = false; continue; }
      s.vy -= 9 * dt; s.vx *= 0.985; s.vz *= 0.985;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += (s.vz + worldV) * dt;
      const k = 1 - s.life / s.max;
      this._p.set(s.x, s.y, s.z);
      this._q.setFromEuler(this._e.set(s.rx + s.life * 7, s.ry + s.life * 5, s.rz));
      this._s.setScalar(s.size * k);
      this._m.compose(this._p, this._q, this._s);
      this.shardMesh.setMatrixAt(n, this._m);
      this.shardMesh.setColorAt(n, this._col.setRGB(s.r * k + 0.2, s.g * k + 0.2, s.b * k + 0.2));
      n++;
    }
    this.shardMesh.count = n;
    if (n) { this.shardMesh.instanceMatrix.needsUpdate = true; this.shardMesh.instanceColor.needsUpdate = true; }

    // wire fragments
    const wp = this.wireLines.geometry.attributes.position.array;
    const wc = this.wireLines.geometry.attributes.color.array;
    let m = 0;
    for (const w of this.wires) {
      if (!w.alive) continue;
      w.life += dt;
      if (w.life >= w.max) { w.alive = false; continue; }
      w.vy -= 6 * dt;
      w.x += w.vx * dt; w.y += w.vy * dt; w.z += (w.vz + worldV) * dt;
      const k = Math.pow(1 - w.life / w.max, 0.8);
      const o = m * 6;
      wp[o] = w.x - w.dx * 0.5; wp[o + 1] = w.y - w.dy * 0.5; wp[o + 2] = w.z - w.dz * 0.5;
      wp[o + 3] = w.x + w.dx * 0.5; wp[o + 4] = w.y + w.dy * 0.5; wp[o + 5] = w.z + w.dz * 0.5;
      wc[o] = wc[o + 3] = w.r * k; wc[o + 1] = wc[o + 4] = w.g * k; wc[o + 2] = wc[o + 5] = w.b * k;
      m++;
    }
    // hide the rest by collapsing to a point far away
    for (let i = m; i < this.maxWire; i++) { const o = i * 6; wp[o] = wp[o + 3] = 0; wp[o + 1] = wp[o + 4] = -999; wp[o + 2] = wp[o + 5] = 0; }
    this.wireLines.geometry.attributes.position.needsUpdate = true;
    this.wireLines.geometry.attributes.color.needsUpdate = true;

    // rings
    for (const R of this.rings) {
      if (R.life >= R.max) { if (R.m.visible) R.m.visible = false; continue; }
      R.life += dt;
      const k = Math.min(1, R.life / R.max);
      const e = 1 - Math.pow(1 - k, 3);
      const r = R.r0 + (R.r1 - R.r0) * e;
      R.m.scale.set(r, r, 1);
      R.m.material.opacity = (1 - k) * 0.9;
      R.m.position.z += worldV * dt;
    }
    // flashes
    for (const F of this.flashes) {
      if (F.life >= F.max) { if (F.m.visible) F.m.visible = false; continue; }
      F.life += dt;
      const k = Math.min(1, F.life / F.max);
      const s = F.size * (0.3 + k * 0.7);
      F.m.scale.setScalar(s);
      F.m.material.opacity = (1 - k);
      F.m.position.z += worldV * dt;
      F.m.rotation.y += dt * 9;
    }
    // player bullets
    let nb = 0;
    for (const b of this.bullets) {
      if (!b.alive) continue;
      b.x += b.vx * dt; b.z += b.vz * dt;
      if (b.z < -170) { b.alive = false; continue; }
      this._p.set(b.x, b.y, b.z);
      this._q.setFromEuler(this._e.set(0, Math.atan2(b.vx, b.vz) + Math.PI, 0));
      this._s.set(1, 1, 1);
      this._m.compose(this._p, this._q, this._s);
      this.bulletMesh.setMatrixAt(nb++, this._m);
    }
    this.bulletMesh.count = nb;
    if (nb) this.bulletMesh.instanceMatrix.needsUpdate = true;

    // popups
    for (const P of this.pops) {
      if (P.life <= 0) continue;
      P.life -= dt * 0.9;
      if (P.life <= 0) { P.el.hidden = true; continue; }
      P.z += worldV * dt * 0.5; P.y += dt * 2.5;
      P.v.set(P.x, P.y, P.z).project(camera);
      const sx = (P.v.x * 0.5 + 0.5) * w, sy = (-P.v.y * 0.5 + 0.5) * h;
      P.el.style.transform = `translate(${sx.toFixed(0)}px, ${sy.toFixed(0)}px) translate(-50%,-50%)`;
      P.el.style.opacity = Math.min(1, P.life * 2).toFixed(2);
    }
  }

  clearAll() {
    for (const s of this.shards) s.alive = false;
    for (const w of this.wires) w.alive = false;
    for (const b of this.bullets) b.alive = false;
    for (const R of this.rings) { R.life = R.max; R.m.visible = false; }
    for (const F of this.flashes) { F.life = F.max; F.m.visible = false; }
    for (const P of this.pops) { P.life = 0; P.el.hidden = true; }
    this.shardMesh.count = 0; this.bulletMesh.count = 0;
  }
}
