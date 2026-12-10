/* 創造的破壊 // shatter.js — Voronoi fracture of a glass pane into a single-draw-call shard cloud.
   The pane is split in its own XY plane; every shard carries centroid / velocity / spin as
   vertex attributes and the vertex shader animates the fall, so a broken pane costs one mesh. */
import * as THREE from "three";

/* ---------- 2D convex polygon clipping (Sutherland–Hodgman against a half-plane) ---------- */
function clipHalfPlane(poly, mx, my, dx, dy) {
  // keep points p with dot(p - m, d) <= 0
  const out = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const da = (a[0] - mx) * dx + (a[1] - my) * dy;
    const db = (b[0] - mx) * dx + (b[1] - my) * dy;
    if (da <= 0) out.push(a);
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** Voronoi cells of `sites` inside rect [-w/2,w/2]x[-h/2,h/2]. Returns array of convex polygons. */
export function voronoiCells(sites, w, h) {
  const rect = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const cells = [];
  for (let i = 0; i < sites.length; i++) {
    let poly = rect;
    const [sx, sy] = sites[i];
    for (let j = 0; j < sites.length && poly.length; j++) {
      if (i === j) continue;
      const [tx, ty] = sites[j];
      poly = clipHalfPlane(poly, (sx + tx) / 2, (sy + ty) / 2, tx - sx, ty - sy);
    }
    if (poly.length >= 3) cells.push(poly);
  }
  return cells;
}

/* Sites: denser near the impact point so the break radiates from where the ball hit. */
export function fractureSites(w, h, ix, iy, count) {
  const sites = [];
  const n = Math.max(6, count | 0);
  for (let i = 0; i < n; i++) {
    let x, y;
    if (i < n * 0.55) {
      const a = Math.random() * Math.PI * 2, r = Math.pow(Math.random(), 1.6) * Math.max(w, h) * 0.5;
      x = ix + Math.cos(a) * r; y = iy + Math.sin(a) * r;
    } else { x = (Math.random() - 0.5) * w; y = (Math.random() - 0.5) * h; }
    x = Math.max(-w / 2 + 0.02, Math.min(w / 2 - 0.02, x));
    y = Math.max(-h / 2 + 0.02, Math.min(h / 2 - 0.02, y));
    sites.push([x, y]);
  }
  return sites;
}

/** Build the shard-cloud geometry for a pane w×h×t broken at local (ix,iy) by a ball moving `dir` (local). */
export function buildShardGeometry(w, h, t, ix, iy, dir, count) {
  let sites = fractureSites(w, h, ix, iy, count);
  let cells = voronoiCells(sites, w, h);
  // refine: long slivers and oversized cells get an extra site at their centroid, then recut once
  const extra = [];
  for (const cell of cells) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, cx = 0, cy = 0;
    for (const p of cell) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); cx += p[0]; cy += p[1]; }
    cx /= cell.length; cy /= cell.length;
    const bw = x1 - x0, bh = y1 - y0;
    if (Math.max(bw, bh) > 1.3 || (Math.max(bw, bh) > 0.7 && Math.max(bw, bh) / Math.max(0.05, Math.min(bw, bh)) > 3.5)) {
      extra.push([cx + (Math.random() - 0.5) * 0.2, cy + (Math.random() - 0.5) * 0.2]);
      if (Math.max(bw, bh) > 2.2) extra.push([x0 + bw * 0.25 + Math.random() * bw * 0.5, y0 + bh * 0.25 + Math.random() * bh * 0.5]);
    }
  }
  if (extra.length) { sites = sites.concat(extra); cells = voronoiCells(sites, w, h); }
  const pos = [], nor = [], cen = [], vel = [], ang = [];
  const push = (p, n, c, v, a) => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); cen.push(c[0], c[1], c[2]); vel.push(v[0], v[1], v[2]); ang.push(a[0], a[1], a[2]); };
  const hz = t / 2;
  for (const cell of cells) {
    // centroid
    let cx = 0, cy = 0; for (const p of cell) { cx += p[0]; cy += p[1]; } cx /= cell.length; cy /= cell.length;
    const c = [cx, cy, 0];
    // velocity: mostly along the ball direction (through the pane), plus radial from impact, plus jitter
    const rx = cx - ix, ry = cy - iy; const rl = Math.hypot(rx, ry) || 1;
    const near = Math.exp(-rl * 0.9);
    const sp = 2.5 + near * 9 + Math.random() * 2;
    const v = [
      dir[0] * sp * (0.6 + near) + rx / rl * (1.5 + near * 3) + (Math.random() - 0.5) * 1.5,
      dir[1] * sp * (0.6 + near) + ry / rl * (1.5 + near * 3) + (Math.random() - 0.5) * 1.5 + 0.8,
      dir[2] * sp * (0.6 + near) + (Math.random() - 0.5) * 1.5,
    ];
    const asp = 2 + near * 10 + Math.random() * 4;
    const ax = Math.random() - 0.5, ay = Math.random() - 0.5, az = Math.random() - 0.5;
    const al = Math.hypot(ax, ay, az) || 1;
    const a = [ax / al * asp, ay / al * asp, az / al * asp];
    // front + back faces (fan)
    for (let i = 1; i < cell.length - 1; i++) {
      const p0 = cell[0], p1 = cell[i], p2 = cell[i + 1];
      push([p0[0], p0[1], hz], [0, 0, 1], c, v, a); push([p1[0], p1[1], hz], [0, 0, 1], c, v, a); push([p2[0], p2[1], hz], [0, 0, 1], c, v, a);
      push([p0[0], p0[1], -hz], [0, 0, -1], c, v, a); push([p2[0], p2[1], -hz], [0, 0, -1], c, v, a); push([p1[0], p1[1], -hz], [0, 0, -1], c, v, a);
    }
    // sides
    for (let i = 0; i < cell.length; i++) {
      const p0 = cell[i], p1 = cell[(i + 1) % cell.length];
      const ex = p1[0] - p0[0], ey = p1[1] - p0[1]; const el = Math.hypot(ex, ey) || 1;
      const n = [ey / el, -ex / el, 0];
      push([p0[0], p0[1], hz], n, c, v, a); push([p0[0], p0[1], -hz], n, c, v, a); push([p1[0], p1[1], -hz], n, c, v, a);
      push([p0[0], p0[1], hz], n, c, v, a); push([p1[0], p1[1], -hz], n, c, v, a); push([p1[0], p1[1], hz], n, c, v, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("aCenter", new THREE.Float32BufferAttribute(cen, 3));
  g.setAttribute("aVel", new THREE.Float32BufferAttribute(vel, 3));
  g.setAttribute("aAng", new THREE.Float32BufferAttribute(ang, 3));
  return g;
}

/* ---------- shard cloud material ---------- */
const ShardShader = {
  uniforms: {
    uT: { value: 0 }, uLife: { value: 1.8 }, uG: { value: 9.8 },
    uColor: { value: new THREE.Color(0xffffff) }, uRim: { value: new THREE.Color(0xffffff) },
    uLight: { value: new THREE.Vector3(0.3, 1, 0.5).normalize() },
    uCam: { value: new THREE.Vector3() },
  },
  vertexShader: /* glsl */`
    attribute vec3 aCenter, aVel, aAng;
    uniform float uT, uG;
    varying vec3 vN; varying vec3 vW; varying float vFall;
    mat3 rot(vec3 axis, float a) {
      float s = sin(a), c = cos(a), oc = 1.0 - c;
      return mat3(oc*axis.x*axis.x + c, oc*axis.x*axis.y + axis.z*s, oc*axis.z*axis.x - axis.y*s,
                  oc*axis.x*axis.y - axis.z*s, oc*axis.y*axis.y + c, oc*axis.y*axis.z + axis.x*s,
                  oc*axis.z*axis.x + axis.y*s, oc*axis.y*axis.z - axis.x*s, oc*axis.z*axis.z + c);
    }
    void main() {
      float w = length(aAng);
      mat3 R = rot(aAng / max(w, 1e-4), w * uT);
      vec3 p = aCenter + R * (position - aCenter);
      vec4 world = modelMatrix * vec4(p, 1.0);
      world.xyz += mat3(modelMatrix) * aVel * uT;
      world.y -= 0.5 * uG * uT * uT;
      // soft floor: shards settle instead of sinking (y=0 floor)
      world.y = max(world.y, 0.02);
      vW = world.xyz;
      vN = normalize(mat3(modelMatrix) * (R * normal));
      vFall = uT;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uT, uLife; uniform vec3 uColor, uRim, uLight, uCam;
    varying vec3 vN; varying vec3 vW; varying float vFall;
    void main() {
      vec3 n = normalize(vN);
      vec3 v = normalize(uCam - vW);
      float diff = 0.35 + 0.65 * abs(dot(n, uLight));
      float fres = pow(1.0 - abs(dot(n, v)), 2.5);
      // glints as shards tumble
      vec3 h = normalize(uLight + v);
      float spec = pow(max(dot(n, h), 0.0), 60.0);
      vec3 col = uColor * diff * 0.55 + uRim * fres * 0.9 + vec3(1.0) * spec * 1.2;
      col = min(col, vec3(1.25));
      float k = uT / uLife;
      float alpha = mix(0.85, 0.0, smoothstep(0.55, 1.0, k));
      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export class ShardClouds {
  constructor(scene, n) {
    this.scene = scene;
    this.items = [];
    for (let i = 0; i < n; i++) {
      const mat = new THREE.ShaderMaterial({ ...ShardShader, uniforms: THREE.UniformsUtils.clone(ShardShader.uniforms), transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.BufferGeometry(), mat);
      m.frustumCulled = false; m.visible = false;
      scene.add(m);
      this.items.push({ m, t: 0, life: 1.8, busy: false });
    }
  }
  /** mat: world matrix of the pane's centre frame WITHOUT the w/h/t scale; sizes in metres. */
  spawn(mat, w, h, t, ix, iy, dirLocal, color, rim, count) {
    let it = this.items.find(i => !i.busy);
    if (!it) { it = this.items.reduce((a, b) => (a.t > b.t ? a : b)); }   // steal the oldest
    it.m.geometry.dispose();
    it.m.geometry = buildShardGeometry(w, h, t, ix, iy, dirLocal, count);
    it.m.matrixAutoUpdate = false;
    it.m.matrix.copy(mat);
    it.m.matrixWorld.copy(mat);
    it.m.material.uniforms.uColor.value.set(color);
    it.m.material.uniforms.uRim.value.set(rim);
    it.t = 0; it.life = 1.7 + Math.random() * 0.5; it.busy = true; it.m.visible = true;
    it.m.material.uniforms.uT.value = 0; it.m.material.uniforms.uLife.value = it.life;
  }
  update(dt, camPos) {
    for (const it of this.items) {
      if (!it.busy) continue;
      it.t += dt;
      if (it.t >= it.life) { it.busy = false; it.m.visible = false; continue; }
      it.m.material.uniforms.uT.value = it.t;
      it.m.material.uniforms.uCam.value.copy(camPos);
    }
  }
  clear() { for (const it of this.items) { it.busy = false; it.m.visible = false; } }
}
