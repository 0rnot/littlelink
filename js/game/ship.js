/* 創造的破壊 // ship.js — the player's dart: low-poly hull, neon edges, engine, twin trails */
import * as THREE from "three";
import { C } from "./palette.js";

const TRAIL_N = 26;

function hullGeometry() {
  // A flattened dart: nose, two wingtips, dorsal spine, keel, and a notched tail.
  const v = [
    [0, 0, -2.4],       // 0 nose
    [-1.7, 0, 1.3],     // 1 left tip
    [1.7, 0, 1.3],      // 2 right tip
    [0, 0.55, 0.3],     // 3 dorsal
    [0, -0.3, 0.5],     // 4 keel
    [-0.5, 0, 1.6],     // 5 tail L
    [0.5, 0, 1.6],      // 6 tail R
    [0, 0.12, 1.05],    // 7 tail notch
  ];
  const f = [
    [0, 3, 1], [0, 2, 3],           // upper front
    [0, 1, 4], [0, 4, 2],           // lower front
    [3, 5, 1], [3, 2, 6],           // upper rear
    [3, 7, 5], [3, 6, 7],           // upper tail
    [4, 1, 5], [4, 6, 2],           // lower rear
    [4, 5, 7], [4, 7, 6],           // lower tail
  ];
  const pos = [];
  for (const t of f) for (const i of t) pos.push(...v[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export class Ship {
  constructor(scene) {
    this.group = new THREE.Group();
    this.hull = new THREE.Group();

    const geo = hullGeometry();
    this.faceMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.92 });
    const faces = new THREE.Mesh(geo, this.faceMat);
    this.edgeMat = new THREE.LineBasicMaterial({ color: new THREE.Color(C.white).multiplyScalar(1.6) });
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), this.edgeMat);
    // inner accent line: cyan spine
    const spineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.56, 0.3), new THREE.Vector3(0, 0.02, -2.35)]);
    const spine = new THREE.Line(spineGeo, new THREE.LineBasicMaterial({ color: new THREE.Color(C.cyan).multiplyScalar(2) }));
    this.hull.add(faces, edges, spine);

    // engine: small additive octahedron + halo sprite
    const engGeo = new THREE.OctahedronGeometry(0.22, 0);
    this.engMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.cyan).multiplyScalar(2.2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    this.engine = new THREE.Mesh(engGeo, this.engMat);
    this.engine.position.set(0, 0.05, 1.35);
    this.hull.add(this.engine);

    // wingtip pods (tiny tetra) — muzzle origins
    const podGeo = new THREE.TetrahedronGeometry(0.16, 0);
    const podMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(C.magenta).multiplyScalar(1.6) });
    this.podL = new THREE.Mesh(podGeo, podMat); this.podL.position.set(-1.45, 0, 1.0);
    this.podR = new THREE.Mesh(podGeo, podMat); this.podR.position.set(1.45, 0, 1.0);
    this.hull.add(this.podL, this.podR);

    // shield ring (visible while invulnerable)
    this.shield = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.05, 6, 8),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(C.cyan).multiplyScalar(1.8), transparent: true, opacity: 0 }));
    this.shield.rotation.x = Math.PI / 2;
    this.hull.add(this.shield);

    this.group.add(this.hull);
    scene.add(this.group);

    // trails: two fading polylines from the wingtips (world space)
    this.trails = [];
    for (let k = 0; k < 2; k++) {
      const pts = new Float32Array(TRAIL_N * 3);
      const cols = new Float32Array(TRAIL_N * 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pts, 3));
      g.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      line.frustumCulled = false;
      scene.add(line);
      this.trails.push({ line, pts, cols, hist: [] });
    }

    this.pos = new THREE.Vector3(0, 1.6, 0);
    this.vel = new THREE.Vector3();
    this.bank = 0;
    this.t = 0;
    this._v = new THREE.Vector3();
    this.bounds = { x: 7.2, yMin: 0.6, yMax: 6.2 };
  }

  reset() {
    this.pos.set(0, 1.6, 0); this.vel.set(0, 0, 0); this.bank = 0;
    for (const t of this.trails) t.hist.length = 0;
    this.hull.visible = true;
  }

  /** target: desired position (x,y) from input; dt seconds */
  update(dt, target, invuln) {
    this.t += dt;
    // critically damped chase
    const k = 14, d = 2 * Math.sqrt(k);
    const ax = k * (target.x - this.pos.x) - d * this.vel.x;
    const ay = k * (target.y - this.pos.y) - d * this.vel.y;
    this.vel.x += ax * dt; this.vel.y += ay * dt;
    this.pos.x += this.vel.x * dt; this.pos.y += this.vel.y * dt;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, -this.bounds.x, this.bounds.x);
    this.pos.y = THREE.MathUtils.clamp(this.pos.y, this.bounds.yMin, this.bounds.yMax);

    this.group.position.copy(this.pos);
    // bank into turns, pitch with climb, tiny idle hover
    const bankT = THREE.MathUtils.clamp(-this.vel.x * 0.09, -0.9, 0.9);
    this.bank += (bankT - this.bank) * Math.min(1, dt * 9);
    this.hull.rotation.z = this.bank;
    this.hull.rotation.x = THREE.MathUtils.clamp(this.vel.y * 0.035, -0.4, 0.4);
    this.hull.position.y = Math.sin(this.t * 3.1) * 0.05;

    // engine pulse
    const p = 0.85 + Math.sin(this.t * 40) * 0.15;
    this.engine.scale.set(p, p, 1.6 + Math.random() * 0.5);

    // shield ring
    const sm = this.shield.material;
    sm.opacity += (((invuln ? 0.9 : 0) - sm.opacity) * Math.min(1, dt * 12));
    this.shield.rotation.z += dt * 3;
    this.shield.scale.setScalar(1 + Math.sin(this.t * 12) * 0.04);
    if (invuln) this.hull.visible = Math.floor(this.t * 18) % 3 !== 0; else this.hull.visible = true;

    // trails
    const tips = [this.podL, this.podR];
    for (let k = 0; k < 2; k++) {
      const T = this.trails[k];
      tips[k].getWorldPosition(this._v);
      T.hist.unshift([this._v.x, this._v.y, this._v.z]);
      if (T.hist.length > TRAIL_N) T.hist.length = TRAIL_N;
      // world moves toward +z: older points drift back
      for (let i = 1; i < T.hist.length; i++) T.hist[i][2] += dt * 40;
      const cy = k === 0 ? [0.1, 0.94, 1.0] : [1.0, 0.17, 0.84];
      for (let i = 0; i < TRAIL_N; i++) {
        const h = T.hist[Math.min(i, T.hist.length - 1)] || [this._v.x, this._v.y, this._v.z];
        T.pts[i * 3] = h[0]; T.pts[i * 3 + 1] = h[1]; T.pts[i * 3 + 2] = h[2];
        const a = Math.pow(1 - i / TRAIL_N, 1.6);
        T.cols[i * 3] = cy[0] * a; T.cols[i * 3 + 1] = cy[1] * a; T.cols[i * 3 + 2] = cy[2] * a;
      }
      T.line.geometry.attributes.position.needsUpdate = true;
      T.line.geometry.attributes.color.needsUpdate = true;
    }
  }

  setVisible(v) { this.group.visible = v; for (const t of this.trails) t.line.visible = v; }
}
