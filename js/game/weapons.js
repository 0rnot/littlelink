/* SHATTER RUN // weapons.js — everything the player sends down the road. One pool of projectiles; `k` says how each kind
   moves and looks. Kinds that fire by themselves live in `auto`. */
import * as THREE from "three";
import { T, isGem } from "./blocks.js?v=51";
import { Inst, HEAD, TAIL, mat } from "./gpu.js?v=51";
import { ACT, defOf } from "./skills.js?v=51";

const V0 = 64;                     // m/s of a thrown ball
const rnd = (a, b) => a + Math.random() * (b - a);
const HEX = {}; const colOf = (id) => { if (!HEX[id]) { const c = new THREE.Color(defOf(id).c); HEX[id] = [c.r, c.g, c.b]; } return HEX[id]; };
const WHITE = [0.75, 0.9, 1];

export class Weapons {
  constructor(game, scene, max) {
    this.g = game; this.max = max; this.items = []; this.pool = []; this.hits = []; this.tmp = []; this.tm = {}; this.laserT = 0; this.orbA = 0;
    this.aim = { x: 0, y: 0, z: -40 };
    this.i = new Inst(new THREE.IcosahedronGeometry(1, 3), max, { iP: 4, iC: 4 });
    scene.add(this.i.mesh(mat({
      transparent: false, depthWrite: true,
      vertexShader: HEAD + `attribute vec4 iP, iC; varying vec3 vN, vW; varying vec4 vC; void main(){ vN = normal; vC = iC; vW = iP.xyz + position * iP.w; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
      fragmentShader: HEAD + /* glsl */`varying vec3 vN, vW; varying vec4 vC;
        void main(){ vec3 n = normalize(vN), v = normalize(uCam - vW), r = reflect(-v, n); float fr = pow(1. - max(0., dot(n, v)), 2.5);
          vec3 c = mix(uHor * .5, uZen, smoothstep(-.1, .5, r.y)) + smoothstep(.75, .95, dot(r, normalize(vec3(.3, .8, .4)))) * 2. + vC.rgb * (.35 + fr * 1.8);
          if (vC.a > .5) c = vec3(.01, 0., .03) + vC.rgb * pow(fr, 1.6) * 3.;
          gl_FragColor = vec4(c, 1.); ` + TAIL + `}`,
    }), 4));
  }
  clear() { for (const b of this.items) this.pool.push(b); this.items.length = 0; this.tm = {}; this.laserT = 0; }
  spawn(k, x, y, z, vx, vy, vz, R, dmg, o) {
    if (this.items.length >= this.max) return null;
    const b = this.pool.pop() || {};
    b.k = k; b.x = b.px = x; b.y = b.py = y; b.z = b.pz = z; b.vx = vx; b.vy = vy; b.vz = vz; b.R = R; b.dmg = dmg; b.t = 0; b.life = 1; b.pierce = 0; b.bounce = 0; b.split = 0; b.depth = 0; b.last = null; b.c = WHITE; b.fall = false; b.u = 0; b.x0 = x; b.tgt = null; b.hot = 0;
    if (o) Object.assign(b, o); this.items.push(b); return b;
  }
  /* ---- the hand ---- */
  shoot() {
    const G = this.g, c = G.cam, S = G.S, lv = S.lv, fever = G.feverT > 0;
    let n = 1 + (lv.multi || 0); if (S.evo.multi) n *= 2; if (fever) n += 2;
    const ox = c.x + 0.35, oy = c.y - 0.55, oz = c.z - 0.7, A = this.aim;
    let dx = A.x - ox, dy = A.y - oy, dz = A.z - oz; const L = Math.hypot(dx, dy, dz) || 1; dx /= L; dy /= L; dz /= L;
    const R = 0.17 * G.st.big, col = S.evo.multi ? colOf("multi") : fever ? [1, 0.5, 0.9] : WHITE, sp = Math.min(0.036, 0.3 / n);
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * sp, b = n > 6 ? (i % 3 - 1) * 0.025 : 0;
      this.spawn("ball", ox, oy, oz, (dx + a) * V0, (dy + b) * V0, dz * V0, R, G.st.dmg, {
        life: 0.62 * G.st.dur, pierce: S.evo.pierce ? 99 : (lv.pierce || 0) + (fever ? 4 : 0), bounce: S.evo.bounce ? 16 : lv.bounce || 0, split: lv.split ? (S.evo.split ? 2 : 1) : 0, c: S.evo.pierce ? colOf("pierce") : col });
    }
  }
  /* ---- actives that work by themselves ---- */
  auto(dt) {
    const G = this.g, S = G.S, lv = S.lv, evo = S.evo, c = G.cam, st = G.st, D = st.dmg;
    const due = (id, every) => { if (!lv[id]) return 0; this.tm[id] = (this.tm[id] == null ? 0.4 : this.tm[id]) - dt * (G.feverT > 0 ? 1.6 : 1) / st.cool; if (this.tm[id] > 0) return 0; this.tm[id] = every; return Math.random() < st.echo ? 2 : 1; };
    let n;
    if (n = due("home", evo.home ? 0.8 : 1.7)) { const m = lv.home * n * (evo.home ? 3 : 1); for (let i = 0; i < m; i++) { const a = i / m * 6.283 + 0.4; this.spawn("missile", c.x + Math.cos(a) * 0.9, c.y + Math.sin(a) * 0.7, c.z - 0.8, Math.cos(a) * 9, Math.sin(a) * 8 + 2, -14, 0.18 * st.big, D * 2.2, { life: 2.6, c: colOf("home"), u: rnd(0, 0.15) }); } G.audio.shot("home"); }
    if (n = due("wave", evo.wave ? 2.4 : 3.6)) for (let i = 0; i < n; i++) { this.spawn("wave", c.x, 2.5, c.z - 1 + i * 3, 0, 0, -34, (evo.wave ? 5.2 : 1.4 + lv.wave * 0.5) * st.big, D * 1.5, { life: 1.5 * st.dur, pierce: 999, c: colOf("wave"), u: evo.wave ? 1 : 0 }); G.audio.shot("wave"); }
    if (n = due("meteor", 2.6)) { const m = lv.meteor * n * (evo.meteor ? 2 : 1); for (let i = 0; i < m; i++) { const t = G.randomTile(55), tx = t ? t.x : rnd(-4, 4), ty = t ? t.y : 1, tz = t ? t.z : c.z - rnd(12, 40); this.spawn("meteor", tx + rnd(-3, 3), 17 + i * 1.6, tz + 9, 0, 0, 0, 0.34 * st.big, D * 3, { life: 2.2, c: colOf("meteor"), tx, ty, tz }); } }
    if (n = due("hole", evo.hole ? 4.2 : 5.5)) for (let i = 0; i < n; i++) this.spawn("hole", c.x, 2.4, c.z - 3, (this.aim.x - c.x) * 0.25 + i, 0, -21, (1.8 + lv.hole * 0.35) * (evo.hole ? 1.7 : 1) * st.big, D * 1.2, { life: 2.3 * st.dur, pierce: 999, c: colOf("hole") });
    if (n = due("boomer", 2.4)) { const m = (1 + (lv.boomer >> 1)) * n; for (let i = 0; i < m; i++) { const s = i % 2 ? 1 : -1; this.spawn("boomer", c.x, c.y - 0.3, c.z - 1, s * (5 + i * 2), rnd(0, 2), -42, 0.75 * st.big, D * 1.2, { life: 2.3 * st.dur, pierce: 999, c: colOf("boomer"), u: evo.boomer ? 2 : 0 }); } G.audio.shot("wave"); }
    if (n = due("gale", 4.4)) for (let i = 0; i < n * (evo.gale ? 2 : 1); i++) this.spawn("gale", 0, 2.2, c.z - 4, 0, 0, -17, (0.8 + lv.gale * 0.18) * (evo.gale ? 1.4 : 1) * st.big, D * 1.1, { life: 2.8 * st.dur, pierce: 999, c: colOf("gale"), u: i % 2 ? Math.PI : 0 });
    if (n = due("saw", evo.saw ? 2.2 : 3)) { const m = evo.saw ? 1 : (1 + (lv.saw >> 1)) * n; for (let i = 0; i < m; i++) { const R = (evo.saw ? 2.9 : 0.85) * st.big; this.spawn("saw", m === 1 ? 0 : (i - (m - 1) / 2) * 2.2, evo.saw ? 2.6 : R * 0.9, c.z - 1, 0, 0, -30, R, D * 2, { life: 1.9 * st.dur, pierce: 999, c: colOf("saw") }); } }
    if (n = due("flak", 2.2)) for (let i = 0; i < n; i++) this.spawn("flak", c.x, c.y, c.z - 1, (this.aim.x - c.x) * 0.5 + rnd(-3, 3), 3, -48, 0.24 * st.big, D * (evo.flak ? 2.6 : 1.5), { life: 0.55 + i * 0.15, c: colOf("flak"), u: evo.flak ? 2 : 1 });
    if (lv.drone) { const m = evo.drone ? 5 : 1 + (lv.drone >> 1); if (due("drone", (evo.drone ? 0.13 : 0.62 - lv.drone * 0.07) / st.rate)) { const k = this.dn = ((this.dn || 0) + 1) % m, p = this.dronePos(k, m), t = G.randomTile(38); if (t) { const dx = t.x - p[0], dy = t.y - p[1], dz = t.z - p[2], L = Math.hypot(dx, dy, dz) || 1; this.spawn("ball", p[0], p[1], p[2], dx / L * V0, dy / L * V0, dz / L * V0, (evo.drone ? 0.26 : 0.17) * st.big, D * (evo.drone ? 1.8 : 1.1), { life: 0.8, pierce: evo.drone ? 2 : 0, c: colOf("drone"), depth: 1 }); } } }
    // 光線: a beam from the hand through the aim point
    if (lv.laser) { if (this.laserT > 0) { this.laserT -= dt; this.lz = (this.lz || 0) - dt; if (this.lz <= 0) { this.lz = 0.07; this.burn(); } } else if (due("laser", evo.laser ? 1.1 : 3.4)) { this.laserT = (0.5 + lv.laser * 0.15) * st.dur * (evo.laser ? 1.6 : 1); G.audio.shot("laser"); } }
    // 衛星: blades circling in front
    if (lv.orbit) {
      this.orbA += dt * (evo.orbit ? 5.5 : 4.2); this.oz = (this.oz || 0) - dt;
      if (this.oz <= 0) { this.oz = 0.06; for (const [x, y, z] of this.orbits()) { G.blocks.near(x, y, z, (evo.orbit ? 1.15 : 0.8) * st.big, this.tmp); for (let i = 0; i < this.tmp.length; i++) G.damage(this.tmp[i], D * 0.8, 0, 0, 1, 1, null); } }
    }
  }
  dronePos(k, m) { const c = this.g.cam, a = this.g.time * 1.6 + k / m * 6.283; return [c.x + Math.cos(a) * 1.9, c.y + 0.5 + Math.sin(a) * 0.8, c.z - 3.2]; }
  orbits() {
    const S = this.g.S, c = this.g.cam, out = [], n = S.lv.orbit + 1, e = S.evo.orbit;
    for (let i = 0; i < n; i++) { const a = this.orbA + i / n * 6.283; out.push([c.x + Math.cos(a) * 1.9, 2.4 + Math.sin(a) * 1.6, c.z - 7]); if (e) out.push([c.x + Math.cos(-a * 0.8) * 3.4, 2.6 + Math.sin(-a * 0.8) * 2.4, c.z - 9]); }
    return out;
  }
  laserEnds() { const c = this.g.cam, A = this.aim, ox = c.x + 0.3, oy = c.y - 0.5, oz = c.z - 0.8, dx = A.x - ox, dy = A.y - oy, dz = A.z - oz, k = 52 / Math.max(1, Math.hypot(dx, dy, dz)); return [ox, oy, oz, ox + dx * k, oy + dy * k, oz + dz * k]; }
  burn() { const G = this.g, [a, b, c, d, e, f] = this.laserEnds(); G.blocks.sweep(a, b, c, d, e, f, 0.45 * G.st.big, this.tmp); const L = this.tmp; for (let i = 0; i < L.length; i++) G.damage(L[i], G.st.dmg * 0.7, 0, 0, 1.2, 1, null); }

  /* ---- flight ---- */
  update(dt) {
    const G = this.g, B = G.blocks, I = this.items;
    for (let i = I.length - 1; i >= 0; i--) {
      const b = I[i]; b.t += dt; b.px = b.x; b.py = b.y; b.pz = b.z;
      let dead = b.t > b.life;
      switch (b.k) {
        case "ball": if (b.fall) b.vy -= 24 * dt; break;
        case "missile": if (b.t > 0.22 + b.u) { if (!b.tgt || b.tgt.dead || b.tgt.z > b.z + 2) b.tgt = G.nextCore(b); const t = b.tgt; if (t) { const dx = t.x - b.x, dy = t.y - b.y, dz = t.z - b.z, L = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, dt * 9), s = 46; b.vx += (dx / L * s - b.vx) * k; b.vy += (dy / L * s - b.vy) * k; b.vz += (dz / L * s - b.vz) * k; } else b.vz -= 60 * dt; } break;
        case "meteor": { const k = Math.max(0.05, 0.62 - b.t); b.vx = (b.tx - b.x) / k; b.vy = (b.ty - b.y) / k; b.vz = (b.tz - b.z) / k; if (b.t > 0.6) { G.explode(b.x, b.y, b.z, (G.S.evo.meteor ? 2.3 : 1.6) * G.st.big, b.dmg, b.c, 1); if (G.S.evo.meteor) G.goldRain(b.x, b.y, b.z); dead = true; } break; }
        case "hole": { if (dead) { if (G.S.evo.hole) G.explode(b.x, b.y, b.z, b.R * 1.7, b.dmg * 4, b.c, 1); break; } b.hot -= dt; if (b.hot <= 0) { b.hot = 0.09; B.near(b.x, b.y, b.z, b.R, this.tmp); for (let j = 0; j < this.tmp.length; j++) G.damage(this.tmp[j], b.dmg, 0, 0, 0.4, 1, null); } break; }
        case "boomer": b.vz += 46 * dt; b.vx -= Math.sign(b.x - G.cam.x) * 11 * dt; if (b.vz > 0) { b.vx += (G.cam.x - b.x) * 6 * dt; b.vz = Math.min(b.vz, 34); if (b.z > G.cam.z - 1) { if (b.u > 0) { b.u--; b.t = 0; b.vz = -44; b.vx = -b.vx; } else dead = true; } b.last = null; } break;
        case "gale": b.x = Math.sin(b.t * 2.6 + b.u) * 3.2; b.px = b.x; break;
        case "flak": if (dead) { G.flash(b.x, b.y, b.z, 2.4, b.c); const n = 6 + (G.S.lv.flak || 1) * 3; for (let j = 0; j < n; j++) { const a = j / n * 6.283 + b.t, s = 26; this.spawn(b.u > 1 && j % 3 === 0 ? "flak" : "ball", b.x, b.y, b.z, Math.cos(a) * s, Math.sin(a) * s * 0.8, -16 - (j % 2) * 16, 0.24 * G.st.big, b.dmg, { life: b.u > 1 && j % 3 === 0 ? 0.24 : 0.6, c: b.c, depth: 1, pierce: b.u > 1 ? 4 : 2, u: 0.5 }); } G.audio.shot("flak"); } break;
      }
      if (!dead) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
      if (!dead && b.k !== "meteor" && b.k !== "hole" && !b.fall) dead = this.hit(b);
      if (b.k === "ball" && b.y < b.R) { b.y = b.R; if (Math.abs(b.vy) < 2 && b.fall) dead = true; b.vy = Math.abs(b.vy) * 0.5; if (!b.fall) { b.fall = true; b.life = b.t + 0.4; } }
      if (dead) { I[i] = I[I.length - 1]; I.pop(); this.pool.push(b); }
    }
  }
  /** what b runs into this step. true = it is spent */
  hit(b) {
    const G = this.g, H = G.blocks.sweep(b.px, b.py, b.pz, b.x, b.y, b.z, b.R, this.hits); if (!H.length) return false;
    let plane = null;
    for (let i = 0; i < H.length; i++) {
      const o = H[i]; if (o.dead || o === b.last) continue;
      if (plane !== null && Math.abs(o.z - plane) > 0.35) {   // next layer: only with pierce left
        if (b.pierce-- <= 0) return this.spent(b, o);
      }
      plane = o.z;
      if (o.type === T.STEEL) { if (b.k === "ball" || b.k === "missile") { b.vz = Math.abs(b.vz) * 0.4; b.x = b.px; b.y = b.py; b.z = b.pz; b.fall = true; b.life = b.t + 0.5; G.clang(b.x, b.y, b.z); return false; } continue; }
      if (b.pierce > 90 && o.bigT && G.time - o.bigT < 0.16) continue;      // long-lived sweepers tick on bosses instead of melting them
      if (o.big) o.bigT = b.pierce > 90 ? G.time : 0;
      G.damage(o, b.dmg, isGem(o.type) ? 0 : o._ix, isGem(o.type) ? 0 : o._iy, b.k === "ball" ? 1 : 1.4, b.depth, b); b.last = o;
      if (o.big && b.pierce < 90) return this.spent(b, o);
    }
    if (plane === null) return false;
    if (b.pierce-- > 0) return false;
    return this.spent(b, b.last);
  }
  spent(b, from) {
    if (b.bounce > 0) {   // 跳弾: on to the next pane
      const t = this.g.nearestTile(b.x, b.y, b.z, 13, from);
      if (t) { b.bounce--; if (this.g.S.evo.bounce) b.dmg *= 1.12; const dx = t.x - b.x, dy = t.y - b.y, dz = t.z - b.z, L = Math.hypot(dx, dy, dz) || 1; b.vx = dx / L * 52; b.vy = dy / L * 52; b.vz = dz / L * 52; b.life = Math.max(b.life, b.t + 0.35); b.pierce = 0; b.depth = Math.max(b.depth, 1); this.g.flash(b.x, b.y, b.z, 0.8, b.c); return false; }
    }
    if (b.k !== "ball") return true;
    b.fall = true; b.vz *= -0.12; b.vx *= 0.25; b.vy = 3; b.life = b.t + 0.35; return false;
  }
  /* ---- looks ---- */
  draw(spr, beams) {
    const G = this.g, I = this.i, k0 = G.fxK; I.begin();
    const ball = (x, y, z, r, c, dark) => { if (I.n >= I.max) return; const p = I.n++ * 4, P = I.a.iP, C = I.a.iC; P[p] = x; P[p + 1] = y; P[p + 2] = z; P[p + 3] = r; C[p] = c[0]; C[p + 1] = c[1]; C[p + 2] = c[2]; C[p + 3] = dark ? 1 : 0; };
    for (const b of this.items) {
      const c = b.c, t = b.t;
      switch (b.k) {
        case "ball": ball(b.x, b.y, b.z, b.R * Math.min(1, 0.12 + t * 4.5), c); if (!b.fall) { const L = 0.045 * Math.min(1, t * 14); beams.add(b.x, b.y, b.z, b.x - b.vx * L, b.y - b.vy * L, b.z - b.vz * L, b.R * 0.95 * Math.min(1, 0.1 + t * 4.5), c[0] * k0, c[1] * k0, c[2] * k0, 1); } break;
        case "missile": case "meteor": { const m = b.k === "meteor" ? 0.09 : 0.075; ball(b.x, b.y, b.z, b.R, c); spr.add(b.x, b.y, b.z, b.R * 4, c[0], c[1], c[2], 0.8 * k0, 0); beams.add(b.x, b.y, b.z, b.x - b.vx * m, b.y - b.vy * m, b.z - b.vz * m, b.R * 1.5, c[0] * k0, c[1] * k0, c[2] * k0, 1); break; }
        case "wave": for (let j = 0; j < 3; j++) spr.add(b.x, b.y, b.z + j * 0.9, b.R * 1.18, c[0], c[1], c[2], (0.8 - j * 0.25) * k0, 1); break;
        case "hole": ball(b.x, b.y, b.z, b.R * 0.42, c, true); spr.add(b.x, b.y, b.z, b.R * 1.15, c[0], c[1], c[2], 0.9 * k0, 1); spr.add(b.x, b.y, b.z, b.R * 1.5, c[0], c[1], c[2], 0.5 * k0, 0); for (let j = 0; j < 5; j++) { const a = t * 9 + j * 1.257, r = b.R * (1 - (t * 1.6 + j * 0.2) % 1); beams.add(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, b.z, b.x + Math.cos(a - 0.5) * r * 1.15, b.y + Math.sin(a - 0.5) * r * 1.15, b.z, 0.06, c[0] * k0, c[1] * k0, c[2] * k0, 1); } break;
        case "boomer": case "saw": { const n = b.k === "saw" ? 6 : 3, sp = b.k === "saw" ? -20 : 17; for (let j = 0; j < n; j++) { const a = t * sp + j / n * 6.283, a2 = a + 0.7; beams.add(b.x + Math.cos(a) * b.R, b.y + Math.sin(a) * b.R, b.z, b.x + Math.cos(a2) * b.R * 0.35, b.y + Math.sin(a2) * b.R * 0.35, b.z, b.R * 0.2, c[0] * k0, c[1] * k0, c[2] * k0, 0); } spr.add(b.x, b.y, b.z, b.R * 1.15, c[0], c[1], c[2], 0.6 * k0, 1); if (b.k === "saw") spr.add(b.x, 0.1, b.z, 0.9, 1, 0.6, 0.2, 0.9 * k0, 2, t * 30); break; }
        case "gale": for (let j = 0; j < 7; j++) { const y = j * 0.85, r = b.R * (0.45 + j * 0.12), a = t * 11 + j * 0.9; const x = b.x + Math.sin(t * 4 + j * 0.5) * 0.25; for (let q = 0; q < 2; q++) { const a1 = a + q * 3.14; beams.add(x + Math.cos(a1) * r, y, b.z + Math.sin(a1) * r, x + Math.cos(a1 - 1.3) * r, y - 0.3, b.z + Math.sin(a1 - 1.3) * r, 0.1, c[0] * k0, c[1] * k0, c[2] * k0, 1); } } break;
        case "flak": ball(b.x, b.y, b.z, b.R, c); spr.add(b.x, b.y, b.z, 0.9, c[0], c[1], c[2], k0, 2, t * 8); break;
      }
    }
    const S = G.S;
    if (S.lv.orbit) { const c = colOf("orbit"), s = (S.evo.orbit ? 1.05 : 0.75) * G.st.big; for (const [x, y, z] of this.orbits()) { for (let j = 0; j < 3; j++) { const a = G.time * 16 + j * 2.094; beams.add(x + Math.cos(a) * s, y + Math.sin(a) * s, z, x, y, z, s * 0.22, c[0] * k0, c[1] * k0, c[2] * k0, 0); } spr.add(x, y, z, s * 1.1, c[0], c[1], c[2], 0.4 * k0, 1); } }
    if (S.lv.drone) { const m = S.evo.drone ? 5 : 1 + (S.lv.drone >> 1), c = colOf("drone"); for (let k = 0; k < m; k++) { const [x, y, z] = this.dronePos(k, m); ball(x, y, z, 0.11, c); spr.add(x, y, z, 0.34, c[0], c[1], c[2], 0.8 * k0, 3, G.time * 2); } }
    if (this.laserT > 0 && S.lv.laser) { const c = colOf("laser"), [a, b, d, e, f, g] = this.laserEnds(), w = (0.3 + 0.06 * Math.sin(G.time * 60)) * G.st.big; beams.add(a, b, d, e, f, g, w, c[0] * 1.4 * k0, c[1] * 1.4 * k0, c[2] * 1.4 * k0, 0); beams.add(a, b, d, e, f, g, w * 2.6, c[0] * 0.35, c[1] * 0.35, c[2] * 0.35, 0); }
    I.end();
  }
}
export const actColor = colOf;
