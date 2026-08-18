/* 創造的破壊 // glass.js — the things you break: panes, crystals (pyramids), cubes.
   Pools + per-stage spawner + motion + swept collision helpers + break dispatch. */
import * as THREE from "three";
import { HALL_W, HALL_H } from "./world.js";

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const HW = HALL_W / 2;

export class Glass {
  constructor(scene, shards, fx) {
    this.scene = scene; this.shards = shards; this.fx = fx;
    this.items = [];
    this.nextZ = 0;
    this._inv = new THREE.Matrix4(); this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._n = new THREE.Matrix3();
    this._mat = new THREE.Matrix4(); this._qI = new THREE.Quaternion(); this._one = new THREE.Vector3(1, 1, 1);

    /* shared materials (palette-tinted each frame) */
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.05, transparent: true, opacity: 0.26,
      envMapIntensity: 0.45, side: THREE.DoubleSide, depthWrite: false,
      clearcoat: 0.6, clearcoatRoughness: 0.04, specularIntensity: 0.8,
    });
    this.crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.1, transparent: true, opacity: 0.5,
      envMapIntensity: 0.7, side: THREE.DoubleSide, depthWrite: false, emissive: 0xffffff, emissiveIntensity: 0.3,
    });
    this.edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    this.edgeMatC = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitBoxEdges = new THREE.EdgesGeometry(unitBox);
    const pyr = new THREE.ConeGeometry(0.62, 1.5, 4, 1); pyr.rotateY(Math.PI / 4);
    const pyrEdges = new THREE.EdgesGeometry(pyr, 10);
    const cube = new THREE.BoxGeometry(0.9, 0.9, 0.9);
    const cubeEdges = new THREE.EdgesGeometry(cube);

    const mk = (kind, n) => {
      for (let i = 0; i < n; i++) {
        const g = new THREE.Group();
        let mesh, edges;
        if (kind === "pane") { mesh = new THREE.Mesh(unitBox, this.glassMat); edges = new THREE.LineSegments(unitBoxEdges, this.edgeMat); }
        else if (kind === "crystal") { mesh = new THREE.Mesh(pyr, this.crystalMat); edges = new THREE.LineSegments(pyrEdges, this.edgeMatC); }
        else { mesh = new THREE.Mesh(cube, this.crystalMat); edges = new THREE.LineSegments(cubeEdges, this.edgeMatC); }
        g.add(mesh, edges); g.visible = false; scene.add(g);
        this.items.push({ kind, g, mesh, edges, alive: false, x: 0, y: 0, z: 1e9, w: 1, h: 1, t: 0.08, r: 0.7, must: false,
          motion: "static", amp: 0, freq: 1, ph: 0, pivot: 0, spin: 0, age: 0, missed: false });
      }
    };
    mk("pane", 44); mk("crystal", 40); mk("cube", 24);
    this.solids = [];
  }

  free(kind) { return this.items.find(i => i.kind === kind && !i.alive) || null; }

  /* ---------- spawning ---------- */
  pane(x, y, z, w, h, opts) {
    const it = this.free("pane"); if (!it) return null;
    Object.assign(it, { alive: true, x, y, z, w, h, t: 0.09, must: !!(opts && opts.must), motion: (opts && opts.motion) || "static",
      amp: (opts && opts.amp) || 0, freq: (opts && opts.freq) || 1, ph: Math.random() * 6.28, pivot: (opts && opts.pivot) || 0, age: 0, missed: false });
    it.mesh.scale.set(w, h, it.t); it.edges.scale.set(w, h, it.t);
    // pivot=1: hang from top edge (swing); mesh hangs below the group origin
    it.mesh.position.set(0, it.pivot ? -h / 2 : 0, 0); it.edges.position.copy(it.mesh.position);
    it.g.position.set(x, y, z); it.g.rotation.set(0, 0, 0); it.g.visible = true;
    return it;
  }
  crystal(x, y, z, opts) {
    const it = this.free("crystal"); if (!it) return null;
    const r = (opts && opts.r) || 0.7;
    Object.assign(it, { alive: true, x, y, z, r, must: false, motion: (opts && opts.motion) || "bob", amp: (opts && opts.amp) || 0.15, freq: (opts && opts.freq) || 1.2, ph: Math.random() * 6.28, spin: rnd(0.4, 0.9), age: 0, missed: false });
    it.mesh.scale.setScalar(r * 1.35); it.edges.scale.setScalar(r * 1.35);
    it.mesh.position.set(0, 0, 0); it.edges.position.set(0, 0, 0);
    it.g.position.set(x, y, z); it.g.rotation.set(0, Math.random() * 6.28, 0); it.g.visible = true;
    return it;
  }
  cube(x, y, z, opts) {
    const it = this.free("cube"); if (!it) return null;
    const r = (opts && opts.r) || 0.55;
    Object.assign(it, { alive: true, x, y, z, r, must: false, motion: "tumble", amp: 0.1, freq: rnd(0.6, 1.2), ph: Math.random() * 6.28, spin: rnd(0.3, 1.0), age: 0, missed: false });
    it.mesh.scale.setScalar(r * 1.6); it.edges.scale.setScalar(r * 1.6);
    it.mesh.position.set(0, 0, 0); it.edges.position.set(0, 0, 0);
    it.g.position.set(x, y, z); it.g.rotation.set(Math.random(), Math.random(), Math.random()); it.g.visible = true;
    return it;
  }
  kill(it) { it.alive = false; it.g.visible = false; it.z = 1e9; }

  /** lay out one obstacle set at z; returns gap to next set */
  spawnSet(z, stage, camY) {
    const s = stage;
    const list = ["wall", "wall", "crystalArc", "wallPair", "crystalLine", "cubes"];
    if (s >= 1) list.push("hanging", "grid", "crystalArc");
    if (s >= 2) list.push("spinner", "sidePanes", "hanging");
    if (s >= 3) list.push("slider", "bigWall", "grid");
    if (s >= 4) list.push("spinner", "slider", "doubleWall");
    if (s >= 5) list.push("bigWall", "doubleWall", "gauntlet");
    const kind = pick(list);
    let gap = rnd(15, 22) - Math.min(6, s * 0.9);
    const wallAt = (zz, opts) => this.pane(rnd(-0.5, 0.5), camY + rnd(-0.3, 0.4), zz, rnd(2.8, 3.8), rnd(2.6, 3.2), Object.assign({ must: true }, opts));
    switch (kind) {
      case "wall": wallAt(z); break;
      case "wallPair": { const w = 3.2; wallAt(z); this.pane(Math.random() < 0.5 ? -w - 0.4 : w + 0.4, camY + rnd(0, 1), z, w, rnd(2.4, 3.2)); break; }
      case "doubleWall": wallAt(z); wallAt(z - rnd(5, 8)); gap += 4; break;
      case "grid": { // 3x2 lattice, the centre bottom is on the path
        const cw = 3.4, ch = 2.6;
        for (let i = -1; i <= 1; i++) for (let j = 0; j < 2; j++) {
          const must = i === 0 && j === 0;
          if (!must && Math.random() < 0.35) continue;
          this.pane(i * (cw + 0.25), 0.4 + ch / 2 + j * (ch + 0.25), z, cw, ch, { must });
        }
        break;
      }
      case "bigWall": { const cw = 2.6, ch = 2.2; for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) { if (Math.random() < 0.15 && !(i === 0 && j === 0)) continue; this.pane(i * (cw + 0.2), 0.3 + ch / 2 + j * (ch + 0.2), z, cw, ch, { must: i === 0 && j === 0 }); } gap += 4; break; }
      case "hanging": { const h = rnd(2.6, 3.4); this.pane(rnd(-0.6, 0.6), HALL_H - 0.2, z, rnd(2.8, 3.6), h, { must: true, motion: "swing", amp: rnd(0.25, 0.55), freq: rnd(0.9, 1.5), pivot: 1 }); break; }
      case "spinner": this.pane(rnd(-0.4, 0.4), camY + rnd(0, 0.5), z, rnd(3.2, 4.2), rnd(2.6, 3.2), { must: true, motion: "rotY", freq: rnd(0.6, 1.1) * (Math.random() < 0.5 ? -1 : 1) }); break;
      case "slider": this.pane(0, camY + rnd(0, 0.5), z, rnd(3, 3.6), rnd(2.6, 3.2), { must: true, motion: "slide", amp: rnd(1.6, 2.6), freq: rnd(0.8, 1.4) }); break;
      case "sidePanes": { for (let i = 0; i < 3; i++) { const side = Math.random() < 0.5 ? -1 : 1; this.pane(side * rnd(2.6, 3.8), rnd(1.6, 4.5), z - i * 4, rnd(1.4, 2.4), rnd(1.6, 3), {}); } break; }
      case "gauntlet": { for (let i = 0; i < 3; i++) wallAt(z - i * 6, { motion: i % 2 ? "slide" : "static", amp: 1.4, freq: 1.2 }); gap += 10; break; }
      case "crystalArc": { const n = 3 + (Math.random() * 3 | 0); const cy = rnd(1.5, 3.5); const spread = rnd(2.5, 4.5); for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1) - 0.5; this.crystal(t * spread * 2, cy + Math.cos(t * Math.PI) * 1.2, z - Math.abs(t) * 3, {}); } gap -= 3; break; }
      case "crystalLine": { const x = rnd(-3, 3), y = rnd(1.4, 4); for (let i = 0; i < 5; i++) this.crystal(x + Math.sin(i * 0.9) * 0.6, y, z - i * 3.2, {}); gap += 6; break; }
      case "cubes": { const n = 3 + (Math.random() * 4 | 0); const cx = rnd(-2.5, 2.5), cy = rnd(1.5, 4); for (let i = 0; i < n; i++) this.cube(cx + rnd(-1.6, 1.6), cy + rnd(-1.2, 1.2), z - rnd(0, 4), { r: rnd(0.4, 0.7) }); break; }
    }
    return gap;
  }

  /** keep the road ahead populated */
  populate(camZ, stage, camY, ahead) {
    if (this.nextZ > camZ - 30) this.nextZ = camZ - 30;
    let guard = 0;
    while (this.nextZ > camZ - ahead && guard++ < 20) this.nextZ -= this.spawnSet(this.nextZ, stage, camY);
  }

  /* ---------- per frame ---------- */
  update(dt, time, camZ, pal) {
    // palette tint
    this.glassMat.color.copy(pal.glass);
    this.crystalMat.color.copy(pal.glass); this.crystalMat.emissive.copy(pal.primary);
    this.edgeMat.color.copy(pal.primary).multiplyScalar(1.5);
    this.edgeMatC.color.copy(pal.primary).multiplyScalar(2.0);
    const passed = [];
    for (const it of this.items) {
      if (!it.alive) continue;
      it.age += dt;
      const g = it.g;
      switch (it.motion) {
        case "swing": g.rotation.x = Math.sin(time * it.freq + it.ph) * it.amp; break;
        case "rotY":  g.rotation.y = time * it.freq + it.ph; break;
        case "slide": g.position.x = it.x + Math.sin(time * it.freq + it.ph) * it.amp; break;
        case "bob":   g.position.y = it.y + Math.sin(time * it.freq + it.ph) * it.amp; g.rotation.y += dt * it.spin; break;
        case "tumble": g.rotation.x += dt * it.spin * 0.7; g.rotation.y += dt * it.spin; g.position.y = it.y + Math.sin(time * it.freq + it.ph) * it.amp; break;
      }
      // materialise
      const sc = Math.min(1, it.age * 4);
      if (sc < 1) g.scale.setScalar(sc); else if (g.scale.x !== 1) g.scale.setScalar(1);
      if (it.z > camZ + 4) { passed.push(it); this.kill(it); }
    }
    return passed;
  }

  /* ---------- collision ---------- */
  /** swept sphere (p0→p1, radius r) vs pane. Returns {lx,ly,dir} (local metric hit) or null */
  hitPane(it, p0, p1, r) {
    it.g.updateMatrixWorld(true);
    this._inv.copy(it.mesh.matrixWorld).invert();
    const a = this._v.copy(p0).applyMatrix4(this._inv), b = this._v2.copy(p1).applyMatrix4(this._inv);
    // unit-box local → metric
    const ax = a.x * it.w, ay = a.y * it.h, az = a.z * it.t, bx = b.x * it.w, by = b.y * it.h, bz = b.z * it.t;
    const rr = r * 0.6;
    let hx, hy;
    if ((az > 0) !== (bz > 0) || Math.abs(bz) < rr) {
      const t = (az - bz) !== 0 ? az / (az - bz) : 0;
      const tt = Math.max(0, Math.min(1, t));
      hx = ax + (bx - ax) * tt; hy = ay + (by - ay) * tt;
      if (Math.abs(hx) < it.w / 2 + rr && Math.abs(hy) < it.h / 2 + rr) {
        // direction in local frame
        this._n.setFromMatrix4(this._inv);
        const d = this._v.subVectors(p1, p0).applyMatrix3(this._n);   // unit-box local
        d.set(d.x * it.w, d.y * it.h, d.z * it.t);                     // → metric local
        if (d.lengthSq() < 1e-8) d.set(0, 0, -1);
        d.normalize();
        return { lx: Math.max(-it.w / 2, Math.min(it.w / 2, hx)), ly: Math.max(-it.h / 2, Math.min(it.h / 2, hy)), dir: [d.x, d.y, d.z] };
      }
    }
    return null;
  }
  /** swept sphere vs crystal/cube (as sphere) */
  hitSolid(it, p0, p1, r) {
    const c = it.g.position;
    const R = it.r * 0.95 + r;
    // closest point on segment
    const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
    const L2 = dx * dx + dy * dy + dz * dz;
    let t = L2 > 0 ? ((c.x - p0.x) * dx + (c.y - p0.y) * dy + (c.z - p0.z) * dz) / L2 : 0;
    t = Math.max(0, Math.min(1, t));
    const qx = p0.x + dx * t - c.x, qy = p0.y + dy * t - c.y, qz = p0.z + dz * t - c.z;
    return qx * qx + qy * qy + qz * qz < R * R;
  }

  /** break an item; hit = result of hitPane for panes; ballDir world (Vector3) */
  shatter(it, hit, pal, world) {
    if (!it.alive) return;
    if (it.kind === "pane") {
      it.g.updateMatrixWorld(); it.mesh.updateMatrixWorld();
      // shard count scales with area
      const n = Math.round(10 + it.w * it.h * 2.2);
      const impact = hit || { lx: 0, ly: 0, dir: [0, 0, -1] };
      // centre frame of the pane without its w/h/t scale (shards are built in metres)
      this._mat.compose(it.mesh.position, this._qI, this._one).premultiply(it.g.matrixWorld);
      this.shards.spawn(this._mat, it.w, it.h, it.t, impact.lx, impact.ly, impact.dir, pal.glass, pal.primary, Math.min(42, n));
      // impact sparkle in world space
      const wp = this._v.set(impact.lx / it.w, impact.ly / it.h, 0).applyMatrix4(it.mesh.matrixWorld);
      this.fx.flash(wp.x, wp.y, wp.z, pal.primary.getHex(), 1.6, 0.16);
      this.fx.ring(wp.x, wp.y, wp.z, pal.glass.getHex(), 0.2, 3.5, 0.45, 2);
      this.fx.glints(wp.x, wp.y, wp.z, pal.glass.getHex(), 14);
    } else {
      const p = it.g.position;
      this.fx.explode(p.x, p.y, p.z, pal.glass.getHex(), it.r * 1.1, it.kind === "cube");
      this.fx.glints(p.x, p.y, p.z, pal.primary.getHex(), 10);
    }
    this.kill(it);
  }

  clear() { for (const it of this.items) this.kill(it); }
}
