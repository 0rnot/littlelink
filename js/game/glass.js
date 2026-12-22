/* 創造的破壊 // glass.js — the things you break: panes, crystals (pyramids), cubes.
   Pools + per-stage spawner + motion + swept collision helpers + break dispatch. */
import * as THREE from "three";
import { HALL_W, HALL_H } from "./world.js?v=41";

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const HW = HALL_W / 2;

export class Glass {
  constructor(scene, shards, fx, path) {
    this.scene = scene; this.shards = shards; this.fx = fx; this.path = path;
    this.items = [];
    this.nextZ = 0;
    this._inv = new THREE.Matrix4(); this._v = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._n = new THREE.Matrix3();
    this._mat = new THREE.Matrix4(); this._qI = new THREE.Quaternion(); this._one = new THREE.Vector3(1, 1, 1);

    /* shared materials (palette-tinted each frame) */
    this.glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.14, transparent: true, opacity: 0.26,
      envMapIntensity: 0.4, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true,
      clearcoat: 0.3, clearcoatRoughness: 0.12, specularIntensity: 0.6,
    });
    this.crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.1, transparent: true, opacity: 0.5,
      envMapIntensity: 0.7, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true, emissive: 0xffffff, emissiveIntensity: 0.3,
    });
    this.edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    this.edgeMatC = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    /* v5 specials: gold = JACKPOT (balls + score), bomb = takes everything within 5 m with it */
    this.goldMat = new THREE.MeshPhysicalMaterial({ color: 0xffd36a, metalness: 0.3, roughness: 0.2, transparent: true, opacity: 0.55,
      emissive: 0xffb84a, emissiveIntensity: 0.9, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true, clearcoat: 1 });
    this.bombMat = new THREE.MeshPhysicalMaterial({ color: 0xff5a3c, metalness: 0, roughness: 0.25, transparent: true, opacity: 0.45,
      emissive: 0xff2b1a, emissiveIntensity: 0.8, side: THREE.DoubleSide, depthWrite: false, forceSinglePass: true });
    this.edgeGold = new THREE.LineBasicMaterial({ color: new THREE.Color(0xffe08a).multiplyScalar(2.4), transparent: true, opacity: 1 });
    this.edgeBomb = new THREE.LineBasicMaterial({ color: new THREE.Color(0xff4a2a).multiplyScalar(2.2), transparent: true, opacity: 1 });
    /* v8: FORTRESS (only the weak spot breaks it) and LOCK (a key on the corner opens it) */
    // fort / boss plates write depth, so the batched edges and crystals behind them stay hidden. Only the near face
    // is drawn then: the opacity is what the two faces used to add up to (0.86 → 0.98, 0.94 → 0.996)
    const std1 = (o) => Object.assign(new THREE.MeshStandardMaterial(o), { forceSinglePass: true });
    this.fortMat = std1({ color: 0x6a7690, metalness: 0.75, roughness: 0.3, transparent: true, opacity: 0.98, envMapIntensity: 0.8, side: THREE.DoubleSide, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    this.bossMat = std1({ color: 0x4a1424, metalness: 0.8, roughness: 0.32, transparent: true, opacity: 0.996, emissive: 0x3a0010, emissiveIntensity: 0.6, envMapIntensity: 0.9, side: THREE.DoubleSide, depthWrite: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    this.edgeFort = new THREE.LineBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.8), transparent: true, opacity: 1 });
    this.edgeBoss = new THREE.LineBasicMaterial({ color: new THREE.Color(0xff3a5a).multiplyScalar(2.2), transparent: true, opacity: 1 });
    this.lockMat = std1({ color: 0x5a2a8a, metalness: 0.4, roughness: 0.3, transparent: true, opacity: 0.6, emissive: 0x2a0a55, emissiveIntensity: 0.6, side: THREE.DoubleSide, depthWrite: false });
    this.edgeLock = new THREE.LineBasicMaterial({ color: new THREE.Color(0xc78bff).multiplyScalar(2.0), transparent: true, opacity: 1 });
    this.keyMat = std1({ color: 0xff7ae6, metalness: 0.2, roughness: 0.2, transparent: true, opacity: 0.85, emissive: 0xff2bd6, emissiveIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false });
    this.edgeKey = new THREE.LineBasicMaterial({ color: new THREE.Color(0xffc8f5).multiplyScalar(2.4), transparent: true, opacity: 1 });
    this.keyC = new THREE.Color(0xff9aea); this.keyRim = new THREE.Color(0xff2bd6); this.fortC = new THREE.Color(0x8a96b8);
    this.lockScale = 1;
    this.goldC = new THREE.Color(0xffd36a); this.goldRim = new THREE.Color(0xffb84a);
    this.bombC = new THREE.Color(0xff8a6a); this.bombRim = new THREE.Color(0xff2b1a);
    this.bombChance = 0; this.goldGap = 140; this.lastGoldZ = 0;

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitBoxEdges = new THREE.EdgesGeometry(unitBox);
    const pyr = new THREE.OctahedronGeometry(0.75, 0);      // a regular octahedron: the crystal
    const pyrEdges = new THREE.EdgesGeometry(pyr, 10);
    /* metal: unbreakable, balls clang off it */
    this.metalMat = new THREE.MeshStandardMaterial({ color: 0x14161c, metalness: 0.85, roughness: 0.6, envMapIntensity: 0.45 });
    this.edgeMatM = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });
    const orbGeo = new THREE.SphereGeometry(0.34, 16, 12);
    /* perk core: small, bright, restless — the roguelike pickup */
    this.coreMat = new THREE.MeshBasicMaterial({ color: 0xffb84a, transparent: true, opacity: 0.85 });
    this.coreEdge = new THREE.LineBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 1 });
    const coreGeo = new THREE.IcosahedronGeometry(0.34, 0);
    const coreRingGeo = new THREE.TorusGeometry(0.62, 0.035, 6, 24);
    const turretGeo = new THREE.BoxGeometry(1.1, 0.9, 1.1);
    const barrelGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.9, 10); barrelGeo.rotateX(Math.PI / 2); barrelGeo.translate(0, 0.1, 0.7);
    const cube = new THREE.BoxGeometry(0.9, 0.9, 0.9);
    const cubeEdges = new THREE.EdgesGeometry(cube);

    /* weak spot (CRITICAL): a small target ring + dot on the pane's face. Normal blending so it reads on
       dark and on daylight themes; pink core, white ring. */
    this.critRingMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.6), side: THREE.DoubleSide, depthWrite: false, transparent: true });
    this.critDotMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2bd6).multiplyScalar(1.4), side: THREE.DoubleSide, depthWrite: false, transparent: true });
    const critRing = new THREE.RingGeometry(0.21, 0.28, 20), critDot = new THREE.CircleGeometry(0.11, 14);
    const critTick = new THREE.RingGeometry(0.34, 0.38, 4, 1, 0, Math.PI * 2);
    this.critR = 0.4;   // metres from the mark centre that count as a hit
    const mk = (kind, n) => {
      for (let i = 0; i < n; i++) {
        const g = new THREE.Group();
        let mesh, edges;
        let inner = null;
        let crit = null;
        if (kind === "pane") { mesh = new THREE.Mesh(unitBox, this.glassMat); edges = new THREE.LineSegments(unitBoxEdges, this.edgeMat); inner = new THREE.LineSegments(unitBoxEdges, this.edgeMatC); inner.visible = false;
          crit = new THREE.Group(); crit.visible = false; }   // a frame only: the marks are drawn by the batch
        else if (kind === "crystal") { mesh = new THREE.Mesh(pyr, this.crystalMat); edges = new THREE.LineSegments(pyrEdges, this.edgeMatC); }
        else if (kind === "metal") { mesh = new THREE.Mesh(unitBox, this.metalMat); edges = new THREE.LineSegments(unitBoxEdges, this.edgeMatM); }
        else if (kind === "turret") { mesh = new THREE.Mesh(turretGeo, this.metalMat); edges = new THREE.LineSegments(new THREE.EdgesGeometry(turretGeo), this.edgeMatM); const barrel = new THREE.Mesh(barrelGeo, this.metalMat); mesh.add(barrel); }
        else if (kind === "core") { mesh = new THREE.Mesh(coreGeo, this.coreMat); edges = new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), this.coreEdge); const r1 = new THREE.Mesh(coreRingGeo, this.coreEdge.clone ? new THREE.MeshBasicMaterial({ color: 0xffe2a8 }) : this.coreMat); const r2 = r1.clone(); r2.rotation.x = Math.PI / 2; mesh.add(r1, r2); }
        else if (kind === "orb") { mesh = new THREE.Mesh(orbGeo, this.crystalMat); edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.36, 0)), this.edgeMatC); }
        else { mesh = new THREE.Mesh(cube, this.crystalMat); edges = new THREE.LineSegments(cubeEdges, this.edgeMatC); }
        // panes / crystals / cubes / plates: edges (and crystal bodies) are drawn by the batch, see buildBatch
        const batched = kind === "pane" || kind === "crystal" || kind === "cube" || kind === "metal";
        g.add(mesh); if (!batched) g.add(edges); if (crit) g.add(crit); g.visible = false; scene.add(g);
        if (kind === "crystal" || kind === "cube") mesh.visible = false;
        this.items.push({ kind, g, mesh, edges, inner, crit, cu: 0, cv: 0, hasCrit: false, alive: false, hp: 1, armor: false, x: 0, y: 0, z: 1e9, w: 1, h: 1, t: 0.08, r: 0.7, must: false,
          motion: "static", amp: 0, freq: 1, ph: 0, pivot: 0, spin: 0, age: 0, missed: false, yaw: 0, fireT: 0, vx: 0, vy: 0, vz: 0 });
      }
    };
    mk("pane", 44); mk("crystal", 40); mk("cube", 24); mk("metal", 24); mk("turret", 6); mk("orb", 24); mk("core", 4);
    this.buildBatch(scene, pyr, cube, critRing, critDot, critTick);
    this.lastCoreZ = 0;
    this.solids = [];
    this.crystalScale = 1; this.crystalBias = 0;
    this.critChance = 0.7;
  }

  /* ---------- batching ----------
     One object per edge set / mark / crystal cost ~200 draw calls a frame. They share a handful of looks, so:
     all edges → one LineSegments (world-space, colour per vertex), weak spots → 2 instanced meshes,
     crystals and cubes → 1 instanced mesh each. Filled right before drawing, when matrixWorld is fresh. */
  buildBatch(scene, pyr, cube, critRing, critDot, critTick) {
    let nv = 0;
    for (const it of this.items) if (it.kind === "pane" || it.kind === "crystal" || it.kind === "cube" || it.kind === "metal") nv += it.edges.geometry.attributes.position.count * (it.inner ? 2 : 1);
    const geo = new THREE.BufferGeometry();
    this.ePos = new THREE.BufferAttribute(new Float32Array(nv * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.eCol = new THREE.BufferAttribute(new Float32Array(nv * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", this.ePos); geo.setAttribute("color", this.eCol);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);   // rewritten every frame, never culled
    this.edgeBatch = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true }));
    this.edgeBatch.frustumCulled = false; this.edgeBatch.renderOrder = 2;
    const inst = (g, mat, n, order) => { const m = new THREE.InstancedMesh(g, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = order; m.count = 0; return m; };
    const count = (k) => this.items.reduce((n, i) => n + (i.kind === k ? 1 : 0), 0);
    this.crystalBatch = inst(pyr, this.crystalMat, count("crystal"), 1);
    this.cubeBatch = inst(cube, this.crystalMat, count("cube"), 1);
    // ring + tick share a material: one geometry
    const ring = new THREE.BufferGeometry(), a = critRing.attributes.position, b = critTick.attributes.position;
    const pos = new Float32Array((a.count + b.count) * 3); pos.set(a.array, 0); pos.set(b.array, a.count * 3);
    ring.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    ring.setIndex([...critRing.index.array, ...Array.from(critTick.index.array, (i) => i + a.count)]);
    this.ringBatch = inst(ring, this.critRingMat, count("pane"), 0);
    this.dotBatch = inst(critDot, this.critDotMat, count("pane"), 0);
    this.dotBatch.instanceMatrix = this.ringBatch.instanceMatrix;
    const marks = new THREE.Group(); marks.renderOrder = 3; marks.add(this.ringBatch, this.dotBatch);   // over everything else, as before
    scene.add(this.edgeBatch, this.crystalBatch, this.cubeBatch, marks);
    this._far = (p, q) => p.g.position.z - q.g.position.z;
    this._cr = []; this._cu = [];
    scene.onBeforeRender = (r, s, camera) => this.fillBatch(camera.position.z);
  }
  /** append one object's edges, in world space */
  pushEdges(g, e, n) {
    e.updateMatrix(); const m = this._mat.multiplyMatrices(g.matrixWorld, e.matrix).elements;
    const src = e.geometry.attributes.position.array, P = this.ePos.array, K = this.eCol.array, c = e.material.color, o = e.material.opacity;
    for (let i = 0; i < src.length; i += 3, n++) {
      const x = src[i], y = src[i + 1], z = src[i + 2], p = n * 3, k = n * 4;
      P[p] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[p + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[p + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      K[k] = c.r; K[k + 1] = c.g; K[k + 2] = c.b; K[k + 3] = o;
    }
    return n;
  }
  fillBatch(camZ) {
    let n = 0, marks = 0; const cr = this._cr, cu = this._cu; cr.length = cu.length = 0;
    for (const it of this.items) {
      if (!it.alive || !it.g.visible || it.g.position.z > camZ + 4) continue;
      if (it.kind === "crystal") cr.push(it); else if (it.kind === "cube") cu.push(it);
      else if (it.kind !== "pane" && it.kind !== "metal") continue;
      n = this.pushEdges(it.g, it.edges, n);
      if (it.inner && it.inner.visible) n = this.pushEdges(it.g, it.inner, n);
      if (it.crit && it.crit.visible) this.ringBatch.setMatrixAt(marks++, it.crit.matrixWorld);
    }
    const send = (attr, len) => { attr.clearUpdateRanges(); if (len) { attr.addUpdateRange(0, len); attr.needsUpdate = true; } };
    this.edgeBatch.geometry.setDrawRange(0, n); this.edgeBatch.visible = n > 0; send(this.ePos, n * 3); send(this.eCol, n * 4);
    this.ringBatch.count = this.dotBatch.count = marks; send(this.ringBatch.instanceMatrix, marks * 16);
    const fill = (mesh, list) => { list.sort(this._far); for (let i = 0; i < list.length; i++) mesh.setMatrixAt(i, list[i].mesh.matrixWorld); mesh.count = list.length; send(mesh.instanceMatrix, list.length * 16); };
    fill(this.crystalBatch, cr); fill(this.cubeBatch, cu);
  }

  /** phones: physical (clearcoat) glass drawn twice per face is the single most expensive thing on screen.
      Swap to standard materials drawn in one pass. */
  useLite() {
    const swap = (old, make) => { const m = make(); for (const it of this.items) if (it.mesh.material === old) it.mesh.material = m; for (const x of [this.crystalBatch, this.cubeBatch]) if (x.material === old) x.material = m; old.dispose(); return m; };
    const std = (o) => Object.assign(new THREE.MeshStandardMaterial(o), { forceSinglePass: true });
    this.glassMat = swap(this.glassMat, () => std({ color: 0xffffff, metalness: 0, roughness: 0.12, transparent: true, opacity: 0.3, envMapIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
    this.crystalMat = swap(this.crystalMat, () => std({ color: 0xffffff, metalness: 0, roughness: 0.1, transparent: true, opacity: 0.55, envMapIntensity: 0.7, side: THREE.DoubleSide, depthWrite: false, emissive: 0xffffff, emissiveIntensity: 0.45 }));
    this.goldMat = swap(this.goldMat, () => std({ color: 0xffd36a, metalness: 0.3, roughness: 0.2, transparent: true, opacity: 0.6, emissive: 0xffb84a, emissiveIntensity: 1.1, side: THREE.DoubleSide, depthWrite: false }));
    this.bombMat = swap(this.bombMat, () => std({ color: 0xff5a3c, metalness: 0, roughness: 0.25, transparent: true, opacity: 0.5, emissive: 0xff2b1a, emissiveIntensity: 1.0, side: THREE.DoubleSide, depthWrite: false }));
  }
  free(kind) { return this.items.find(i => i.kind === kind && !i.alive) || null; }

  /* ---------- spawning ---------- */
  pane(x, y, z, w, h, opts) {
    const it = this.free("pane"); if (!it) return null;
    const o = opts || {};
    x += this.path.x(z); if (o.cx != null) o.cx += this.path.x(z);
    Object.assign(it, { alive: true, x, y, z, w, h, t: 0.09, must: !!o.must, motion: o.motion || "static",
      amp: o.amp || 0, freq: o.freq || 1, ph: o.ph != null ? o.ph : Math.random() * 6.28, pivot: o.pivot || 0, age: 0, missed: false,
      hp: o.armor ? 2 : 1, armor: !!o.armor, fort: !!o.fort, fh: 0, locks: 0, keys: null, lockOf: null, frozenT: 0, lt: 0, trig: false, trigT: 0, x2: o.x2 || 0, y2: o.y2 || 0, r2: o.r2 || 0, cx: o.cx || 0, cy: o.cy || 0 });
    // specials: explicit, or a random bomb (never armored; must panes half as often)
    let sp = o.special || null;
    if (!sp && !o.armor && !o.fort && !o.lock && this.bombChance && Math.random() < this.bombChance * (o.must ? 0.5 : 1)) sp = "bomb";
    it.special = sp;
    it.mesh.material = sp === "gold" ? this.goldMat : sp === "bomb" ? this.bombMat : sp === "key" ? this.keyMat : o.fort ? this.fortMat : o.lock ? this.lockMat : this.glassMat;
    it.edges.material = sp === "gold" ? this.edgeGold : sp === "bomb" ? this.edgeBomb : sp === "key" ? this.edgeKey : o.fort ? this.edgeFort : o.lock ? this.edgeLock : this.edgeMat;
    it.mesh.scale.set(w, h, it.t); it.edges.scale.set(w, h, it.t);
    // pivot=1: hang from top edge (swing); mesh hangs below the group origin
    it.mesh.position.set(0, it.pivot ? -h / 2 : 0, 0); it.edges.position.copy(it.mesh.position);
    // armored: inner rectangle marks the second layer
    it.inner.visible = !!o.armor || !!o.fort; it.inner.scale.set(w * 0.82, h * 0.82, it.t); it.inner.position.copy(it.mesh.position);
    it.g.position.set(x, y, z); it.g.rotation.set(0, Math.atan2(-this.path.dx(z), 1), 0); it.g.visible = true;
    it.yaw = it.g.rotation.y;
    // weak spot: most must panes and armour, some others; kept off the dead centre so it has to be aimed
    const want = o.crit != null ? o.crit : (sp || o.lock ? false : (o.armor || o.fort) ? true : Math.random() < (o.must ? this.critChance : this.critChance * 0.55));
    it.hasCrit = want && w > 0.9 && h > 0.9;
    if (it.hasCrit) {
      const mu = Math.max(0, w / 2 - 0.35), mv = Math.max(0, h / 2 - 0.35);
      let u = (Math.random() * 2 - 1) * mu, v = (Math.random() * 2 - 1) * mv;
      if (o.fort) {   // fortress: the mark sits well away from the centre, so a centre tap never lands on it
        if (mu >= 0.75 && (mv < 0.75 || Math.random() < 0.5)) { u = (Math.random() < 0.5 ? -1 : 1) * rnd(0.75, mu); v = (Math.random() * 2 - 1) * Math.min(mv, 0.5); }
        else { v = (Math.random() < 0.5 ? -1 : 1) * rnd(Math.min(0.75, mv), mv); u = (Math.random() * 2 - 1) * Math.min(mu, 0.5); }
      } else if (Math.abs(u) < 0.45 && Math.abs(v) < 0.45 && (mu > 0.5 || mv > 0.5)) { if (mu >= mv) u = Math.sign(u || 1) * Math.min(mu, rnd(0.55, 0.9)); else v = Math.sign(v || 1) * Math.min(mv, rnd(0.55, 0.9)); }
      it.cu = u; it.cv = v;
      it.crit.position.set(u, v + it.mesh.position.y, it.t / 2 + 0.012);
      it.crit.visible = true;
    } else it.crit.visible = false;
    // lock: n keys hang on the corners, outside the pane, sharing its motion
    if (o.lock) {
      it.locks = 0; it.keys = [];
      const corners = [[1, 1], [-1, -1], [-1, 1], [1, -1]], c0 = Math.random() * 4 | 0, ks = 0.62 * this.lockScale;
      for (let k = 0; k < o.lock; k++) {
        const [cx, cy] = corners[(c0 + k * 1) % 4];
        const kx = x - this.path.x(z) + cx * (w / 2 + ks * 0.35), ky = y + (it.pivot ? -h / 2 : 0) + cy * (h / 2 - ks * 0.2);
        const key = this.pane(kx, Math.max(0.5, ky), z + 0.25, ks, ks, { special: "key", crit: false, motion: o.motion, amp: o.amp, freq: o.freq, ph: it.ph });
        if (!key) continue;
        key.lockOf = it; it.keys.push(key); it.locks++;
        key.g.rotation.z = Math.PI / 4;
      }
      if (!it.locks) { it.mesh.material = this.glassMat; it.edges.material = this.edgeMat; }
    }
    return it;
  }
  /** did this hit land on the weak spot? */
  isCrit(it, hit, mul) { if (!it.hasCrit || !hit) return false; const dx = hit.lx - it.cu, dy = hit.ly - it.cv, R = this.critR * (mul || 1); return dx * dx + dy * dy < R * R; }
  crystal(x, y, z, opts) {
    const it = this.free("crystal"); if (!it) return null;
    x += this.path.x(z);
    const r = ((opts && opts.r) || 0.7) * this.crystalScale;
    Object.assign(it, { alive: true, x, y, z, r, must: false, motion: (opts && opts.motion) || "bob", amp: (opts && opts.amp) || 0.15, freq: (opts && opts.freq) || 1.2, ph: Math.random() * 6.28, spin: rnd(0.4, 0.9), age: 0, missed: false });
    it.mesh.scale.setScalar(r * 1.35); it.edges.scale.setScalar(r * 1.35);
    it.mesh.position.set(0, 0, 0); it.edges.position.set(0, 0, 0);
    it.g.position.set(x, y, z); it.g.rotation.set(0, Math.random() * 6.28, 0); it.g.visible = true;
    return it;
  }
  cube(x, y, z, opts) {
    const it = this.free("cube"); if (!it) return null;
    x += this.path.x(z);
    const r = (opts && opts.r) || 0.55;
    Object.assign(it, { alive: true, x, y, z, r, must: false, motion: "tumble", amp: 0.1, freq: rnd(0.6, 1.2), ph: Math.random() * 6.28, spin: rnd(0.3, 1.0), age: 0, missed: false });
    it.mesh.scale.setScalar(r * 1.6); it.edges.scale.setScalar(r * 1.6);
    it.mesh.position.set(0, 0, 0); it.edges.position.set(0, 0, 0);
    it.g.position.set(x, y, z); it.g.rotation.set(Math.random(), Math.random(), Math.random()); it.g.visible = true;
    return it;
  }
  /** unbreakable steel plate; same motions as panes; balls bounce, the camera passes (never on the path when you arrive) */
  metal(x, y, z, w, h, opts) {
    const it = this.free("metal"); if (!it) return null;
    const o = opts || {};
    x += this.path.x(z); if (o.cx != null) o.cx += this.path.x(z);
    Object.assign(it, { alive: true, x, y, z, w, h, t: o.t || 0.16, must: false, motion: o.motion || "static",
      amp: o.amp || 0, freq: o.freq || 1, ph: o.ph != null ? o.ph : Math.random() * 6.28, pivot: o.pivot || 0, age: 0, missed: false,
      hp: 999, armor: false, trig: false, trigT: 0, x2: o.x2 || 0, y2: o.y2 || 0, r2: o.r2 || 0, cx: o.cx || 0, cy: o.cy || 0 });
    it.mesh.scale.set(w, h, it.t); it.edges.scale.set(w, h, it.t);
    it.mesh.position.set(0, it.pivot ? -h / 2 : 0, 0); it.edges.position.copy(it.mesh.position);
    it.g.position.set(x, y, z); it.g.rotation.set(0, Math.atan2(-this.path.dx(z), 1), 0); it.g.visible = true;
    it.yaw = it.g.rotation.y;
    return it;
  }
  turret(x, y, z, opts) {
    const it = this.free("turret"); if (!it) return null;
    x += this.path.x(z);
    Object.assign(it, { alive: true, x, y, z, r: 0.8, must: false, motion: "turret", amp: 0, freq: (opts && opts.rate) || 1.6, ph: 0, age: 0, missed: false, fireT: 1.0 + Math.random(), hp: 999 });
    it.mesh.scale.setScalar(1); it.edges.scale.setScalar(1);
    it.g.position.set(x, y, z); it.g.rotation.set(0, 0, 0); it.g.visible = true;
    return it;
  }
  /** glass orb fired at the camera; breakable, hurts if it arrives */
  orb(x, y, z, vx, vy, vz) {
    const it = this.free("orb"); if (!it) return null;
    Object.assign(it, { alive: true, x, y, z, r: 0.36, must: false, motion: "orb", vx, vy, vz, age: 0, missed: false, hp: 1 });
    it.mesh.scale.setScalar(1); it.edges.scale.setScalar(1);
    it.g.position.set(x, y, z); it.g.visible = true;
    return it;
  }
  core(x, y, z, opts) {
    const it = this.free("core"); if (!it) return null;
    x += this.path.x(z);
    Object.assign(it, { alive: true, x, y, z, r: 0.5, must: false, motion: "core", amp: (opts && opts.amp) || 1.2, freq: (opts && opts.freq) || 2.0, ph: Math.random() * 6.28, spin: 3, age: 0, missed: false, hp: 1 });
    it.mesh.scale.setScalar(1); it.edges.scale.setScalar(1);
    it.g.position.set(x, y, z); it.g.visible = true;
    return it;
  }
  /** boss plates: put the weak spot somewhere new after each hit (always well off centre) */
  moveCrit(it) {
    const mu = Math.max(0, it.w / 2 - 0.35), mv = Math.max(0, it.h / 2 - 0.35);
    let u, v;
    if (Math.random() < 0.5) { u = (Math.random() < 0.5 ? -1 : 1) * rnd(Math.min(0.6, mu), mu); v = (Math.random() * 2 - 1) * mv; }
    else { v = (Math.random() < 0.5 ? -1 : 1) * rnd(Math.min(0.6, mv), mv); u = (Math.random() * 2 - 1) * mu; }
    it.cu = u; it.cv = v; it.crit.position.set(u, v + it.mesh.position.y, it.t / 2 + 0.012); it.crit.visible = true; it.hasCrit = true;
  }
  kill(it) { it.alive = false; it.g.visible = false; it.z = 1e9; it.follow = false; it.fd = null; it.boss = false; if (it.keys) { for (const k of it.keys) if (k.alive && k.lockOf === it) this.kill(k); it.keys = null; } }

  /** a pane that is guaranteed to cover the camera point (0, camY), but with random size + offset.
      Small ones with the camera near a corner are the hard shots. */
  mustPane(z, camY, s, opts) {
    const hard = Math.min(1, s * 0.12);
    const w = rnd(1.4 + (1 - hard) * 1.2, 3.8 - hard * 0.8), h = rnd(1.3 + (1 - hard) * 1.0, 3.2 - hard * 0.6);
    // offset so the camera point stays inside with a 0.35 m margin
    const ox = (Math.random() - 0.5) * 2 * Math.max(0, w / 2 - 0.35), oy = (Math.random() - 0.5) * 2 * Math.max(0, h / 2 - 0.35);
    const armor = Math.random() < Math.min(0.6, Math.max(0, s - 1) * 0.11);
    return this.pane(ox, camY + oy, z, w, h, Object.assign({ must: true, armor }, opts));
  }
  /** lay out one obstacle set at z; returns gap to next set */
  /** lay out one obstacle set at z; returns gap to next set.
      v8: a short curated list per stage — each stage adds ONE new idea (the banner names it), and
      spacing is in seconds of travel, so faster stages are not also denser. Centre taps stop working
      from stage 3 (fortress: weak spot only) and 4 (lock: shoot the key on the corner). */
  spawnSet(z, stage, camY) {
    const s = stage;
    const W = [];
    const add = (k, w) => W.push([k, w]);
    add("wall", Math.max(0.8, 3 - s * 0.3)); add("wallSmall", 1.2); add("wallPair", 1.2); add("crystalArc", 1.1); add("cubes", 0.5);
    if (s <= 2) add("crystalLine", 0.9);
    if (s >= 1) { add("hanging", 0.9); add("slider", 0.9); add("door", 0.8); add("bombCluster", 0.6); add("pillars", 0.5); add("keyhole", 0.4); }
    if (s >= 2) { add("fort", 2.2 + s * 0.25); add("spinner", 0.6); }
    if (s >= 3) { add("lock", 1.6 + s * 0.2); add("drop", 0.7); add("shutter", 0.8); }
    if (s >= 4) { add("fortMove", 1.2 + s * 0.2); add("advance", 0.6); add("zigzag", 0.6); }
    if (s >= 5) { add("lock2", 1.0 + s * 0.15); add("bars", 0.7); add("turret", 0.35); }
    if (s >= 6) { add("fortPair", 1.0 + s * 0.1); add("lockMove", 1.0 + s * 0.12); }
    if (this.crystalBias) add("crystalArc", 1.5);
    let tot = 0; for (const [, w] of W) tot += w;
    let r = Math.random() * tot, kind = W[0][0];
    for (const [k, w] of W) { r -= w; if (r <= 0) { kind = k; break; } }
    if (this.forceKind) kind = this.forceKind;
    const spd = Math.min(30, 9.5 + s * 1.8);
    let gap = spd * (Math.max(0.95, 1.7 - s * 0.08) + rnd(-0.1, 0.25));
    const fq = 1 + Math.min(1.0, s * 0.1);       // motion speed multiplier
    const am = 1 + Math.min(0.6, s * 0.08);       // motion amplitude multiplier
    const side = () => (Math.random() < 0.5 ? -1 : 1);
    const fortPane = (zz, mo) => { const w = rnd(2.3, 3.2), h = rnd(2.1, 2.8); const ox = rnd(-0.3, 0.3), oy = rnd(-0.2, 0.3); return this.pane(ox, camY + oy, zz, w, h, Object.assign({ must: true, fort: true }, mo || {})); };
    const lockPane = (zz, n, mo) => { const w = rnd(2.4, 3.2), h = rnd(2.2, 2.8); return this.pane(rnd(-0.3, 0.3), camY + rnd(-0.1, 0.3), zz, w, h, Object.assign({ must: true, lock: n }, mo || {})); };
    switch (kind) {
      case "fort": fortPane(z); break;
      case "fortMove": fortPane(z, { motion: "slide", amp: rnd(0.4, 0.8) * am, freq: rnd(0.7, 1.1) * fq }); break;
      case "fortPair": fortPane(z); fortPane(z - rnd(7, 10), Math.random() < 0.5 ? { motion: "slide", amp: rnd(0.4, 0.7) * am, freq: rnd(0.7, 1.0) * fq } : null); gap += 6; break;
      case "lock": lockPane(z, 1); break;
      case "lock2": lockPane(z, 2); gap += 2; break;
      case "lockMove": lockPane(z, 1 + (Math.random() < 0.4 ? 1 : 0), { motion: "bobp", amp: rnd(0.25, 0.45), freq: rnd(0.8, 1.2) * fq }); gap += 2; break;
      case "wall": this.mustPane(z, camY, s); break;
      case "wallSmall": { const w = rnd(1.1, 1.7), h = rnd(1.0, 1.6); this.pane((Math.random() - 0.5) * (w - 0.7), camY + (Math.random() - 0.5) * (h - 0.7), z, w, h, { must: true, motion: Math.random() < 0.4 ? "slide" : "static", amp: 0.5 * am, freq: 1.4 * fq }); break; }
      case "wallPair": { const w = rnd(2.4, 3.6); this.mustPane(z, camY, s); this.pane(side() * (w + rnd(0.2, 1.4)), camY + rnd(-0.5, 1.2), z, w, rnd(1.6, 3.2), { motion: Math.random() < 0.5 ? "bobp" : "static", amp: 0.4, freq: 1.1 * fq }); break; }
      case "hanging": { const h = rnd(2.0, 3.4), w = rnd(2.0, 3.6); this.pane(rnd(-0.5, 0.5), HALL_H - 0.2, z, w, h, { must: true, motion: "swing", amp: rnd(0.25, 0.7) * am, freq: rnd(0.9, 1.6) * fq, pivot: 1, armor: s >= 4 && Math.random() < 0.3 }); break; }
      case "spinner": this.pane(rnd(-0.4, 0.4), camY + rnd(0, 0.5), z, rnd(2.6, 4.2), rnd(2.0, 3.2), { must: true, motion: "rotY", freq: rnd(0.6, 1.3) * fq * side() }); break;
      case "slider": this.pane(0, camY + rnd(0, 0.5), z, rnd(2.2, 3.4), rnd(1.8, 3.0), { must: true, motion: "slide", amp: rnd(1.4, 2.8) * am, freq: rnd(0.8, 1.6) * fq }); break;
      case "zigzag": this.pane(0, camY, z, rnd(1.6, 2.6), rnd(1.6, 2.4), { must: true, motion: "zigzag", amp: rnd(1.4, 2.4) * am, freq: rnd(0.9, 1.5) * fq, r2: rnd(0.6, 1.4) }); break;
      case "drop": this.pane(rnd(-0.4, 0.4), HALL_H + 2.5, z, rnd(2.2, 3.6), rnd(2.0, 3.0), { must: true, motion: "drop", y2: camY + rnd(-0.2, 0.4), amp: 0.5 * am, r2: 26 - Math.min(10, s * 1.5) }); break;
      case "pillars": { // row of tall narrow columns across the hall; the one on the path is must
        const n = 5 + (Math.random() * 3 | 0), pw = rnd(0.45, 0.8), ph = rnd(3.5, HALL_H - 0.5);
        const pitch = HALL_W / n;
        for (let i = 0; i < n; i++) { const cx = (i - (n - 1) / 2) * pitch + rnd(-0.2, 0.2); this.pane(cx, ph / 2 + 0.05, z - rnd(0, 1.5), pw, ph, { must: Math.abs(cx) < pw / 2 - 0.05, armor: s >= 4 && Math.random() < 0.3 }); }
        gap += 2; break;
      }
      case "door": { // two leaves parting and closing; break one leaf on the path or time the gap
        const w = rnd(1.8, 2.6), h = rnd(2.4, 3.2), open = rnd(1.4, 2.4) * am, fr = rnd(0.7, 1.2) * fq, ph = Math.random() * 6.28;
        this.pane(-w / 2 + 0.05, camY + rnd(-0.2, 0.3), z, w, h, { must: true, motion: "door", amp: open, freq: fr, ph, r2: -1 });
        this.pane(w / 2 - 0.05, camY + rnd(-0.2, 0.3), z, w, h, { must: true, motion: "door", amp: open, freq: fr, ph, r2: 1 });
        break;
      }
      case "advance": { const w = rnd(1.8, 3.0), h = rnd(1.8, 2.8); this.pane(rnd(-0.3, 0.3), camY + rnd(-0.2, 0.4), z - 12, w, h, { must: true, motion: "advance", amp: 6 + s * 0.6 }); break; }
      case "keyhole": { // full lattice with the one cell on the path missing — a free pass that looks like a wall
        const cw = rnd(2.0, 2.6), ch = rnd(1.8, 2.2);
        for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) { const cx = i * (cw + 0.15), cy = 0.3 + ch / 2 + j * (ch + 0.15); const onPath = Math.abs(cx) < cw / 2 && Math.abs(cy - camY) < ch / 2; if (onPath) continue; this.pane(cx, cy, z, cw, ch, {}); }
        break;
      }
      case "shutter": { // steel plate sweeps across a must pane; it parks open when you get close, so break the glass in the gaps
        const it = this.mustPane(z, camY, s); if (!it) break;
        this.metal(it.x - this.path.x(z), it.y, z + 0.9, it.w + 0.6, it.h + 0.4, { motion: "shutter", amp: it.w + 0.9, freq: rnd(0.9, 1.4) * fq, r2: side() });
        break;
      }
      case "bars": { // steel grille in front of a pane; throw between the bars (the camera passes between them too)
        const it = this.mustPane(z, camY, s); if (!it) break;
        const pitch = rnd(0.9, 1.3), n = 5;
        for (let i = 0; i < n; i++) { const bx = (i - (n - 1) / 2) * pitch + pitch / 2; if (Math.abs(bx) < 0.35) continue; this.metal(bx, camY, z + 1.2, 0.14, HALL_H - 0.4, { t: 0.14 }); }
        break;
      }
      case "turret": { // wall-mounted cannon lobbing glass orbs at you; shoot the orbs or eat −5 each
        const sd = side();
        this.turret(sd * (HW - 0.9), rnd(2.2, 4.5), z, { rate: 1.9 - Math.min(0.9, s * 0.1) });
        if (s >= 5 && Math.random() < 0.5) this.turret(-sd * (HW - 0.9), rnd(2.2, 4.5), z - 6, { rate: 2.1 - Math.min(0.9, s * 0.1) });
        gap += 6; break;
      }
      case "crystalArc": { const n = 3 + (Math.random() * 3 | 0); const cy = rnd(1.5, 3.5); const spread = rnd(2.5, 4.5); for (let i = 0; i < n; i++) { const t = n === 1 ? 0 : i / (n - 1) - 0.5; this.crystal(t * spread * 2, cy + Math.cos(t * Math.PI) * 1.2, z - Math.abs(t) * 3, s >= 3 && Math.random() < 0.5 ? { motion: "orbitc", amp: 0.8, freq: 1.5 } : {}); } gap -= 3; break; }
      case "crystalLine": { const x = rnd(-3, 3), y = rnd(1.4, 4); for (let i = 0; i < 5; i++) this.crystal(x + Math.sin(i * 0.9) * 0.6, y, z - i * 3.2, {}); gap += 6; break; }
      case "bombCluster": { // a red pane ringed by glass and crystals: one good throw clears the lot
        const cx = rnd(-1.6, 1.6), cy = camY + rnd(0.2, 1.2);
        this.pane(cx, cy, z, 1.5, 1.5, { special: "bomb", motion: "bobp", amp: 0.25, freq: 1.3 });
        for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.3; this.pane(cx + Math.cos(a) * 2.3, Math.max(0.9, cy + Math.sin(a) * 1.8), z - 0.6, rnd(1.0, 1.5), rnd(1.0, 1.5), { motion: "static" }); }
        for (let k = 0; k < 3; k++) this.crystal(cx + rnd(-2.6, 2.6), Math.max(1.1, cy + rnd(-1.5, 1.5)), z - 1.2 - k * 0.6, {});
        this.mustPane(z - 9, camY, s);
        gap += 6; break;
      }
      case "cubes": { const n = 3 + (Math.random() * 4 | 0); const cx = rnd(-2.5, 2.5), cy = rnd(1.5, 4); for (let i = 0; i < n; i++) this.cube(cx + rnd(-1.6, 1.6), cy + rnd(-1.2, 1.2), z - rnd(0, 4), { r: rnd(0.4, 0.7) }); break; }
    }
    return Math.max(8, gap);
  }

  /** BONUS RUSH: a 48 m stretch of loot (crystals in rings, gold panes, cubes) injected at the spawn front.
      Returns the z where it starts so the game can announce it. */
  rush(camY) {
    const z0 = this.nextZ - 4;
    for (let i = 0; i < 16; i++) {
      const a = i * 2.39996, rr = 1.6 + (i % 4) * 0.7;
      this.crystal(Math.cos(a) * rr, camY + 0.6 + Math.sin(a) * rr * 0.6, z0 - i * 2.8, { motion: i % 3 ? "bob" : "orbitc", amp: 0.5, freq: 1.4 });
    }
    for (let k = 0; k < 3; k++) {
      const gx = (k % 2 ? -1 : 1) * rnd(1.4, 3.2);
      this.pane(gx, rnd(1.6, 4.2), z0 - 10 - k * 13, 1.3, 1.3, { special: "gold", motion: "slide", amp: rnd(0.6, 1.2), freq: rnd(1.6, 2.4) });
    }
    for (let i = 0; i < 8; i++) this.cube(rnd(-3.5, 3.5), rnd(1.2, 4.6), z0 - rnd(4, 44), { r: rnd(0.45, 0.7) });
    this.nextZ = z0 - 52;
    return z0;
  }
  /** keep the road ahead populated */
  populate(camZ, stage, camY, ahead) {
    if (this.nextZ > camZ - 30) this.nextZ = camZ - 30;
    let guard = 0;
    while (this.nextZ > camZ - ahead && guard++ < 20) {
      const z = this.nextZ;
      this.nextZ -= this.spawnSet(z, stage, camY);
      // JACKPOT: a small gold pane that dodges about off the path
      if (this.lastGoldZ - z > this.goldGap && Math.random() < 0.3) {
        this.lastGoldZ = z;
        const gz = z - 6, gx = (Math.random() < 0.5 ? -1 : 1) * rnd(1.2, 3.4), gy = rnd(1.5, 4.4);
        this.pane(gx, gy, gz, 1.25, 1.25, { special: "gold", motion: Math.random() < 0.5 ? "slide" : "bobp", amp: rnd(0.6, 1.4), freq: rnd(1.4, 2.2) });
      }
      // perk core: rare, off-centre, restless; sometimes boxed in glass
      if (this.lastCoreZ - z > 170 && Math.random() < 0.28) {
        this.lastCoreZ = z;
        const cz = z - 4, cx = (Math.random() < 0.5 ? -1 : 1) * rnd(1.8, 3.6), cy = rnd(1.6, 4.6);
        this.core(cx, cy, cz, { amp: rnd(0.9, 1.5), freq: rnd(1.6, 2.6) });
        if (Math.random() < 0.35) { this.pane(cx, cy, cz + 1.4, 3.4, 3.2, {}); }
      }
    }
  }

  /* ---------- per frame ---------- */
  update(dt, time, camZ, pal, mul) {
    mul = mul == null ? 1 : mul;
    // palette tint
    this.glassMat.color.copy(pal.glass);
    this.crystalMat.color.copy(pal.glass); this.crystalMat.emissive.copy(pal.primary);
    this.edgeMat.color.copy(pal.primary).multiplyScalar(1.5);
    this.edgeMatC.color.copy(pal.primary).multiplyScalar(2.0);
    this.edgeMatM.color.copy(pal.primary).multiplyScalar(0.55);
    this.keyMat.emissiveIntensity = 0.9 + 0.5 * Math.sin(time * 7);
    this.bombMat.emissiveIntensity = 0.55 + 0.45 * Math.sin(time * 9);
    this.goldMat.emissiveIntensity = 0.8 + 0.3 * Math.sin(time * 5);
    const cp = 0.75 + 0.25 * Math.sin(time * 8); this.critDotMat.opacity = cp; this.critRingMat.opacity = 0.65 + 0.35 * cp;
    const passed = [];
    for (const it of this.items) {
      if (!it.alive) continue;
      it.age += dt;
      const g = it.g;
      // local motion clock: 凍結 / 時止め stop it, 見切り slows it
      if (it.frozenT > 0) it.frozenT -= dt; else it.lt += dt * mul;
      const T = it.lt;
      switch (it.motion) {
        case "swing": g.rotation.x = Math.sin(T * it.freq + it.ph) * it.amp; break;
        case "rotY":  g.rotation.y = it.yaw + T * it.freq + it.ph; break;
        case "rotX":  g.rotation.x = T * it.freq + it.ph; break;
        case "slide": g.position.x = it.x + Math.sin(T * it.freq + it.ph) * it.amp; break;
        case "door":  g.position.x = it.x + it.r2 * (0.5 + 0.5 * Math.sin(T * it.freq + it.ph)) * it.amp; break;   // r2 = ±1 side
        case "shutter": {   // sweep while far; ease to the open side once the camera is within 7 m
          const openX = it.x + it.r2 * it.amp;
          if (it.z > camZ - 7) { it.trigT = Math.min(1, it.trigT + dt * 3); g.position.x += (openX - g.position.x) * Math.min(1, dt * 8); }
          else g.position.x = it.x + Math.sin(T * it.freq + it.ph) * it.amp * 0.5 + it.r2 * it.amp * 0.5;
          break;
        }
        case "turret": {
          g.lookAt(this.camTarget || g.position);
          if (it.z > camZ - 48 && it.z < camZ + 2) { it.fireT -= dt; if (it.fireT <= 0) { it.fireT = it.freq; if (this.onFire) this.onFire(it); } }
          break;
        }
        case "core": { const a = T * it.freq + it.ph; g.position.x = it.x + Math.cos(a) * it.amp; g.position.y = Math.max(0.7, it.y + Math.sin(a * 1.7) * it.amp * 0.6); g.rotation.y += dt * it.spin; g.rotation.x += dt * it.spin * 0.6; break; }
        case "orb": { g.position.x += it.vx * dt; g.position.y += it.vy * dt; g.position.z += it.vz * dt; g.rotation.x += dt * 4; g.rotation.y += dt * 3; if (it.age > 5) { this.kill(it); continue; } break; }
        case "advance": {   // slides toward the camera once you're within range
          if (!it.trig && it.z > camZ - 40) it.trig = true;
          if (it.trig) { it.trigT += dt; g.position.z = it.z + it.trigT * it.amp; }
          break;
        }
        case "bobp":  g.position.y = it.y + Math.sin(T * it.freq + it.ph) * it.amp; break;
        case "zigzag": { const ph = T * it.freq + it.ph; const tri = 2 * Math.abs(2 * (ph / 6.283 - Math.floor(ph / 6.283 + 0.5))) - 1; g.position.x = it.x + tri * it.amp; g.position.y = it.y + Math.sin(ph * 2) * it.r2 * 0.5; break; }
        case "orbit": { const a = T * it.freq + it.ph; g.position.x = it.cx + Math.cos(a) * it.amp; g.position.y = Math.max(0.8, it.cy + Math.sin(a) * it.amp); g.rotation.z = a + Math.PI / 2; break; }
        case "orbitc": { const a = T * it.freq + it.ph; g.position.x = it.x + Math.cos(a) * it.amp; g.position.y = it.y + Math.sin(a) * it.amp * 0.6; g.rotation.y += dt * it.spin; break; }
        case "drop": case "rise": {   // triggered when the camera closes in; eases to the path height, then sways
          if (!it.trig && it.z > camZ - (it.r2 || 26)) it.trig = true;
          if (it.trig) { it.trigT = Math.min(1, it.trigT + dt * 1.6); const k = 1 - Math.pow(1 - it.trigT, 3); g.position.y = it.y + (it.y2 - it.y) * k + (it.trigT >= 1 ? Math.sin(T * 2) * (it.amp || 0) : 0); }
          break;
        }
        case "bob":   g.position.y = it.y + Math.sin(T * it.freq + it.ph) * it.amp; g.rotation.y += dt * it.spin; break;
        case "tumble": g.rotation.x += dt * it.spin * 0.7; g.rotation.y += dt * it.spin; g.position.y = it.y + Math.sin(T * it.freq + it.ph) * it.amp; break;
      }
      // boss parts keep their distance from the camera
      if (it.follow) { if (it.fd == null) it.fd = camZ - it.z; it.z = camZ - it.fd; g.position.z = it.z; }
      // materialise
      const sc = Math.min(1, it.age * 4);
      if (sc < 1) g.scale.setScalar(sc); else if (g.scale.x !== 1) g.scale.setScalar(1);
      if (it.z > camZ + 4 || (it.kind === "orb" && g.position.z > camZ + 4)) { passed.push(it); this.kill(it); }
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
  /** swept sphere vs steel plate: reflects the ball if it crosses; returns true on clang */
  bounceMetal(it, b, r) {
    const h = this.hitPane(it, b.pp, b.p, r);
    if (!h) return false;
    // reflect velocity across the plate's local z axis
    it.g.updateMatrixWorld(true);
    this._n.setFromMatrix4(it.mesh.matrixWorld);          // local → world (with scale)
    const zAxis = this._v.set(0, 0, 1).applyMatrix3(this._n).normalize();
    const vn = b.v.dot(zAxis);
    b.v.addScaledVector(zAxis, -1.7 * vn);                 // restitution 0.7
    b.p.copy(b.pp).addScaledVector(zAxis, Math.sign(vn) < 0 ? 0.05 : -0.05);
    b.bounces += 1;
    return true;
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

  /** armored pane takes a hit: returns true if it survived (first layer gone) */
  crackLayer(it, hit, pal) {
    if (it.hp <= 1) return false;
    it.hp -= 1; it.inner.visible = false;
    it.g.updateMatrixWorld(true);
    const impact = hit || { lx: 0, ly: 0 };
    const wp = this._v.set(impact.lx / it.w, impact.ly / it.h, 0).applyMatrix4(it.mesh.matrixWorld);
    this.fx.flash(wp.x, wp.y, wp.z, pal.primary.getHex(), 1.2, 0.12);
    this.fx.glints(wp.x, wp.y, wp.z, pal.glass.getHex(), 18);
    return true;
  }
  /** break an item; hit = result of hitPane for panes */
  shatter(it, hit, pal, world) {
    if (!it.alive) return;
    if (it.kind === "pane") {
      it.g.updateMatrixWorld(); it.mesh.updateMatrixWorld();
      // shard count scales with area
      const n = Math.round(10 + it.w * it.h * 2.2);
      const impact = hit || { lx: 0, ly: 0, dir: [0, 0, -1] };
      // centre frame of the pane without its w/h/t scale (shards are built in metres)
      this._mat.compose(it.mesh.position, this._qI, this._one).premultiply(it.g.matrixWorld);
      const sc = it.special === "gold" ? this.goldC : it.special === "bomb" ? this.bombC : it.special === "key" ? this.keyC : it.fort ? this.fortC : pal.glass;
      const sr = it.special === "gold" ? this.goldRim : it.special === "bomb" ? this.bombRim : it.special === "key" ? this.keyRim : pal.primary;
      this.shards.spawn(this._mat, it.w, it.h, it.t, impact.lx, impact.ly, impact.dir, sc, sr, Math.min(42, n));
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

  clear() { for (const it of this.items) this.kill(it); this.lastCoreZ = 0; this.lastGoldZ = 0; }
}
