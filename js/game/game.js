/* SHATTER RUN // game.js — hold to throw, everything is glass, everything you break comes back to you.
   One loop: structures → cores → collapse → shards → level-up → bigger collapses. (remade 2026-12-22) */
import * as THREE from "three";
import { STAGES, RUN_STAGES } from "./palette.js?v=51";
import { PATH } from "./path.js?v=51";
import { Post } from "./post.js?v=51";
import { World, GRADE } from "./world.js?v=51";
import { U, Sprites, Beams } from "./gpu.js?v=51";
import { Blocks, T, isGem } from "./blocks.js?v=51";
import { KINDS, CY, pickKind, buildBoss, bossArmor } from "./structures.js?v=51";
import { Shards } from "./shards.js?v=51";
import { Weapons, actColor } from "./weapons.js?v=51";
import { ACT, PAS, MISC, PERM, MAX_LV, defOf, rollCards } from "./skills.js?v=51";
import { Audio } from "./audio.js?v=51";
import { Input } from "./input.js?v=51";
import { UI } from "./ui.js?v=51";

const Q = location.search, has = (k) => new RegExp("[?&]" + k).test(Q), arg = (k, d) => { const m = new RegExp("[?&]" + k + "=([^&]+)").exec(Q); return m ? m[1] : d; };
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, isTouch = matchMedia("(hover: none)").matches;
const CAM_Y = 2.25, STAGE_SEC = 36, FEVER_SEC = 8, BASE_RATE = 5.5, BASE_HP = 5;
const rnd = (a, b) => a + Math.random() * (b - a);
/* what happens to the world halfway through a stage: every world has its own */
export const EVENTS = {
  over:   { n: "オーバークロック", d: "速度 1.5 倍・経験値 1.5 倍", speed: 1.45, xp: 1.5 },
  bubble: { n: "バブルラッシュ", d: "金のガラスが泡になって浮かぶ", gold: 0.16, xp: 1.2 },
  zero:   { n: "無重力", d: "破片が落ちない。スコア 2 倍", score: 2 },
  sub:    { n: "水没", d: "水の中はゆっくり。核がもろい", time: 0.8, core: 0.5 },
  rewind: { n: "巻き戻し", d: "壊した物が元に戻る。もう一度壊せる", xp: 1 },
  dark:   { n: "停電", d: "光る物だけが頼り。経験値 2 倍", xp: 2 },
  melt:   { n: "炉心融解", d: "爆弾だらけ。全部つながる", bomb: 0.16, speed: 1.12 },
};
const BASE_GRADE = { pool: 0.66, back: 0.72, dream: 0.86, aero: 0.9, vapor: 0.85 };
const PRAISE = [[30, "NICE"], [80, "GREAT"], [160, "AMAZING"], [300, "INSANE"], [500, "GODLIKE"], [800, "UNREAL"], [1200, "BEYOND"], [2000, "INFINITE"]];
const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || "{}")); } catch (e) { return d; } };

export class Game {
  constructor(stage) {
    this.stage = stage; this.canvas = stage.querySelector("#cd-canvas");
    // "sozoteki" is what the site's other tab reads; v2 records live beside the old ones
    this.stats = load("sozoteki", { best: 0, runs: 0, kills: 0, wave: 0, bestScore: 0, bestCombo: 0 });
    this.rec = load("srun-v2", { shard: null, perm: {}, score: 0, combo: 0, chain: 0, stage: 0, clears: 0, seen: {}, evo: {} });
    if (this.rec.shard == null) { const old = load("srun-meta-v1", { total: 0 }); this.rec.shard = old.total || 0; this.saveRec(); }   // everything earned in the old game carries over

    const R = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    R.debug.checkShaderErrors = has("cd="); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 0.95;
    this.lite = (isTouch || has("lite")) && !has("full");
    this.maxPR = Math.min(window.devicePixelRatio || 1, this.lite ? 1.4 : 1.75); this.pr = this.maxPR; this.minPR = 0.7; this.slowN = 0;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(72, 1, 0.1, 420);
    this.cam = new THREE.Vector3(0, CAM_Y, 0); this.camPrev = this.cam.clone(); this._v = new THREE.Vector3(); this._d = new THREE.Vector3();
    this.world = new World(this.scene, R, PATH); this.world.lite = this.lite;
    this.blocks = new Blocks(this.scene, 1300);
    this.shards = new Shards(this.scene, this.lite ? 3000 : 7000);
    this.weapons = new Weapons(this, this.scene, this.lite ? 150 : 260);
    this.spr = new Sprites(this.scene, 420); this.beams = new Beams(this.scene, 900);
    this.fx = []; this.arcs = [];
    this.post = new Post(R, this.scene, this.camera, { bloomStrength: reduced ? 0.25 : 0.42, radius: 0.45, threshold: 0.95, reduced }); this.post.low = this.lite;
    this.audio = new Audio(); this.input = new Input(stage); this.ui = new UI(this, stage);
    this.noPost = has("nopost"); this.state = "title"; this.active = false; this.raf = 0; this.last = 0; this.time = 0; this.t = 0; this.god = has("god"); this.auto = arg("auto", ""); this.autoPick = has("autopick");
    this.near = []; this.q = []; this.xq = [];
    this.reset();

    this.input.tapCb = () => this.state !== "play";
    this.input.pauseCb = () => { if (this.state === "play" || this.state === "pause") this.pause(); };
    this.input.muteCb = () => this.mute(); this.input.anyCb = () => this.audio.resume();
    document.addEventListener("mutechange", () => { this.audio.applyMute(); this.ui.mute(); });
    window.addEventListener("resize", this.onResize = () => this.resize()); this.resize();
    this.attract(); this.ui.title();
    if (has("cd=")) { this.start(); const k = /skip:(\d+)/.exec(Q); if (k) this.skip = +k[1]; }
    try { R.compileAsync(this.scene, this.camera).catch(() => {}); } catch (e) {}
  }
  saveRec() { try { localStorage.setItem("srun-v2", JSON.stringify(this.rec)); } catch (e) {} }
  saveStats() { try { localStorage.setItem("sozoteki", JSON.stringify(this.stats)); } catch (e) {} document.dispatchEvent(new CustomEvent("scorechange")); }
  mute() { if (window.Casino) window.Casino.setMuted(!window.Casino.muted); this.audio.applyMute(); this.ui.mute(); }
  setActive(on) {
    if (this.active === on) return; this.active = on; this.input.enabled = on;
    if (on) { this.last = performance.now(); this.resize(); if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t)); if (this.state !== "title" && this.state !== "pause" && this.state !== "dead") this.song(); }
    else { if (this.state === "play") this.pause(); this.audio.stop(); if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; } }
  }
  resize() {
    const w = this.stage.clientWidth || innerWidth, h = this.stage.clientHeight || innerHeight; this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.fov0 = w / h < 0.75 ? 74 : 62; this.camera.fov = this.fov0; this.camera.updateProjectionMatrix(); this.post.setSize(w, h, this.pr);
  }

  /* ================= a run ================= */
  reset() {
    this.S = { lv: {}, evo: {} }; this.level = 1; this.xp = 0; this.need = 32; this.pend = 0; this.score = 0; this.combo = 0; this.comboT = 0; this.maxCombo = 0; this.prIdx = 0; this.breaks = 0; this.cores = 0; this.bestChain = 0; this.bosses = 0; this.kills0 = this.stats.kills;
    this.fever = 0; this.feverT = 0; this.feverN = 0; this.stageIdx = 0; this.loop = 0; this.boss = null; this.bossAt = 0; this.gateZ = null; this.hitStop = 0; this.slow = 1; this.inv = 0; this.shake = 0; this.throwT = 0; this.speed = 10; this.shieldOn = true; this.shieldT = 0; this.warnT = 0; this.chestAt = 0; this.runT = 0; this.ev = null; this.evK = 0; this.evZ = null; this.went = false; this.paid = 0; this.locked = null; this.slowMo = 0; this.evOut = false; this.after = 0; this.healN = 0;
    this.q.length = 0; this.xq.length = 0; this.fx.length = 0; this.arcs.length = 0; this.blend = false; this.rolls = this.rec.perm.roll || 0;
    this.maxHp = BASE_HP + (this.rec.perm.hp || 0); this.hp = this.maxHp; this.calc();
  }
  /** numbers that depend on the passives */
  calc() {
    const L = this.S.lv, P = this.rec.perm, l = (k) => L[k] || 0;
    const mh = BASE_HP + (P.hp || 0) + l("heart"); if (this.maxHp !== mh) { this.maxHp = mh; }
    this.st = { rate: 1 + l("rate") * 0.18, dmg: (1 + l("power") * 0.35) * (1 + (P.power || 0) * 0.1), big: 1 + l("big") * 0.16, cool: 1 - l("cool") * 0.11, crit: l("crit") * 0.09, xp: 1 + l("xp") * 0.14, fever: 1 + l("fever") * 0.2, luck: (1 + l("luck") * 0.35) * (1 + (P.luck || 0) * 0.08), gold: 1 + l("gold"), chain: l("chain") * 0.14, core: 1 + l("core") * 0.4, combo: 2.4 + l("combo") * 0.5, dur: 1 + l("dur") * 0.18, echo: l("echo") * 0.12, shield: l("shield") ? 44 - l("shield") * 6 : 0 };
  }
  attract() { this.blocks.clear(); this.shards.clear(); this.weapons.clear(); this.world.reset(0); this.cam.set(0, CAM_Y, 0); this.stageStart(0, -26); }
  start() {
    this.blocks.clear(); this.shards.clear(); this.weapons.clear(); this.reset();
    this.cam.set(0, CAM_Y, 0); this.camPrev.copy(this.cam); this.world.reset(0);
    const s0 = +arg("stage", 0); this.stageIdx = s0; this.loop = Math.floor(s0 / STAGES.length);
    this.world.setStage(s0); this.world.snap(); this.stageStart(s0, -34);
    for (const g of (arg("give", "") || "").split(",")) if (g) { const [k, l] = g.split(":"); if (defOf(k)) { this.S.lv[k] = Math.min(MAX_LV, +l || 1); if (+l > 5) this.S.evo[k] = 1; } }
    this.calc(); this.hp = this.maxHp; this.state = "play"; this.input.held = false; this.ui.hide(); this.ui.build(); this.stats.runs++; this.saveStats();
    this.audio.resume(); this.audio.play(this.sd().theme, this.sd().bpm); this.audio.tint(18000);
    this.ui.stageCard(s0, this.sd()); this.pend = this.rec.perm.head || 0; this.after = 0.6;
    if (has("fever")) this.fever = 0.97; if (has("boss")) this.endZ = -40; if (has("ev")) this.evZ = [-20, -260]; if (has("chest")) this.chestAt = 0.5;
  }
  sd(i) { return STAGES[(i == null ? this.stageIdx : i) % STAGES.length]; }
  /** difficulty: stage number, plus everything gained by going round again */
  lvOf(i) { return i; }
  stageStart(i, z) {
    const spd = this.speedOf(i), S = this.sd(i); this.nextZ = z; this.endZ = z - spd * STAGE_SEC; this.stZ = z; const L = z - this.endZ;
    this.evZ = [z - L * 0.42, z - L * 0.74]; this.theme(S);
  }
  theme(S) { this.cols = S.c.map(h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }); this.spawnTheme = S; this.colFn = this.mkCol(this.cols); }
  mkCol(C) { return (t) => { t = Math.max(0, Math.min(0.999, t)) * 2; const i = t | 0, f = t - i, a = C[i], b = C[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }; }
  speedOf(i) { return Math.min(21, 10.5 + i * 1); }
  song() { const S = this.sd(); this.audio.play(S.theme, S.bpm); }

  spawnNext() {
    const i = this.stageIdx, S = this.spawnTheme, z = this.nextZ, evOn = this.evZ && z < this.evZ[0] && z > this.evZ[1] ? EVENTS[S.ev] : null;
    const o = { B: this.blocks, z, lv: i, theme: S.theme, col: this.colFn, gold: 0.012 * this.st.gold + (evOn && evOn.gold || 0), bomb: 0.02 + Math.min(0.03, i * 0.005) + (evOn && evOn.bomb || 0), thick: Math.min(0.5, i * 0.07), thp: 1.6 + i * 0.9 + i * i * 0.25, chp: (1.5 + i * 2.4 + i * i * 0.9) * (evOn && evOn.core || 1) };
    this.sN = (this.sN || 0) + 1; const kind = arg("kind", "") || (this.sN % 11 === 7 ? "gold" : pickKind(S.theme, i));
    const deep = KINDS[kind](o) || 0;
    // a heart now and then, when it is needed
    if (this.hp < this.maxHp && ++this.healN >= 4 + Math.min(4, i)) { this.healN = 0; const g = this.blocks.group(rnd(-3, 3), rnd(1.8, 3.8), z + 6, { bob: 0.5, bobF: 2 }); this.blocks.add(g, 0, 0, 0, 0.9, 0.9, 0.9, T.HEART, [0.3, 1.5, 0.6], { spin: 2 }); }
    this.nextZ -= deep + this.speedOf(i) * Math.max(1.12, 1.75 - i * 0.09);
  }

  /* ================= breaking things ================= */
  randomTile(maxD) { const G = this.blocks.groups; for (let k = 0; k < 7; k++) { const g = G[Math.random() * G.length | 0]; if (!g || !g.tiles.length) continue; const b = g.tiles[Math.random() * g.tiles.length | 0], d = this.cam.z - b.z; if (!b.dead && b.type !== T.STEEL && d > 4 && d < maxD) return b; } return null; }
  nextCore(from) { let best = null, bd = 1e9; for (const g of this.blocks.groups) for (const b of g.tiles) { if (b.dead || !(b.type === T.CORE || b.type === T.BOSS || b.type === T.ORB)) continue; const d = this.cam.z - b.z; if (d < 5 || d > 48) continue; const m = d + Math.random() * 6 + (b.type === T.ORB ? -10 : 0); if (m < bd) { bd = m; best = b; } } return best || this.randomTile(45); }
  nearestTile(x, y, z, R, not) { const L = this.blocks.near(x, y, z, R, this.near); let b = null, d = 1e9; for (const o of L) if (o !== not && o._t < d && this.cam.z - o.z > 2) { d = o._t; b = o; } return b; }
  /** every hit lands here. depth 0 = thrown by hand (sets off the on-hit actives), 1 = by a skill, 2 = by a chain reaction */
  damage(b, dmg, ix, iy, pow, depth, ball) {
    if (b.dead || b.type === T.STEEL) return; const L = this.S.lv, E = this.S.evo, st = this.st; let crit = false;
    if (this.cam.z - b.z > 88) return;
    if (st.crit && Math.random() < st.crit) { dmg *= 4; crit = true; }
    if (b.type === T.CORE || b.big) dmg *= st.core; if (this.feverT > 0) dmg *= 2;
    if (b.big && this.boss) { const B = this.boss; dmg = Math.min(dmg * (1 + Math.max(0, B.t - 12) * 0.16), B.cap); B.cap -= dmg; }   // never over in a blink, never a slog
    b.hp -= dmg; b.flash = 0.55; if (crit) this.flash(b.x, b.y, b.z + 0.2, 1.3, [1, 0.9, 0.3], 2);
    if (b.hp > 0) { this.audio.crack(); if (b.big) this.ui.bossHp(b.hp / b.mhp); if (Math.random() < 0.6) this.shards.burst(b.x + ix, b.y + iy, b.z + 0.3, 3, 5, 0.07, b.r * 1.5, b.gr * 1.5, b.b * 1.5); if (depth > 0) return; }
    else this.destroy(b, ix, iy, pow, depth);
    if (depth > 1 || (depth === 1 && !(ball && ball.k === "ball"))) { if (E.blast && Math.random() < 0.12) this.later(0.05, "blast", b.x, b.y, b.z, 1.6, dmg); return; }
    if (crit) this.splash(b.x, b.y, b.z, 1.5 * st.big, dmg * 0.6);
    if (depth > 0) return;
    // ---- on-hit actives ----
    if (L.blast && Math.random() < (E.blast ? 1 : 0.18 + L.blast * 0.09)) this.later(0.02, "blast", b.x, b.y, b.z, (E.blast ? 2.6 : 1.35 + L.blast * 0.14) * st.big, dmg);
    if (L.zap) this.zap(b, E.zap ? 14 : 1 + L.zap, dmg * 0.8);
    if (L.infect && Math.random() < (E.infect ? 0.75 : L.infect * 0.09)) { const t = this.nearestTile(b.x, b.y, b.z, 2.4, b); if (t && t.type === T.GLASS) { t.type = T.BOMB; t.hp = t.mhp = 1; t.flash = 1; if (E.infect) this.later(0.25, "tile", 0, 0, 0, 0, 9, t); } }
    if (L.mirror && Math.random() < (E.mirror ? 1 : L.mirror * 0.18)) { const pts = E.mirror ? [[-b.x, b.y], [b.x, 2 * CY - b.y], [-b.x, 2 * CY - b.y]] : [[-b.x, b.y]]; for (const [x, y] of pts) { this.splash(x, y, b.z, E.mirror ? 1.15 : 0.75, dmg); this.flash(x, y, b.z, 1, [0.85, 0.85, 1], 1); } }
    if (L.cross && Math.random() < L.cross * (E.cross ? 0.14 : 0.07)) { const c = actColor("cross"); this.arc(b.x - 6, b.y, b.z, b.x + 6, b.y, b.z, 0.2, c, 0.22); this.arc(b.x, 0, b.z, b.x, 7, b.z, 0.2, c, 0.22); for (const o of b.g.tiles) if (!o.dead && o !== b && (Math.abs(o.x - b.x) < 0.5 || Math.abs(o.y - b.y) < 0.5) && Math.abs(o.z - b.z) < 2.5) this.later(0.015 * Math.hypot(o.x - b.x, o.y - b.y), "tile", 0, 0, 0, 0, dmg * (E.cross ? 3 : 1.5), o); }
    if (ball && ball.split > 0) { const n = 1 + L.split; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + Math.random(); this.weapons.spawn("ball", b.x, b.y, b.z - 0.4, Math.cos(a) * 13, Math.sin(a) * 9, -44, 0.13 * st.big, dmg * 0.7, { life: 0.55 * st.dur, c: actColor("split"), depth: ball.split > 1 ? 0 : 1, split: ball.split - 1, last: b }); } }
  }
  /** something to do in a moment (chains read better, and cost less, spread over a few frames) */
  later(t, k, x, y, z, R, dmg, b) { if (this.q.length < 900) this.q.push({ t, k, x, y, z, R, dmg, b }); }
  runQueue(dt) {
    let n = 0; const Q2 = this.q, cap = this.lite ? 34 : 60;
    for (let i = 0; i < Q2.length; i++) { const e = Q2[i]; e.t -= dt; if (e.t > 0 || n >= cap) continue; n++; e.done = true; if (e.k === "blast") this.explode(e.x, e.y, e.z, e.R, e.dmg, [1, 0.5, 0.15], 2); else if (e.b && !e.b.dead && e.b.g === (e.g || e.b.g)) { if (e.k === "fall") this.destroy(e.b, 0, 0, 1.3, 3); else this.damage(e.b, e.dmg, 0, 0, 1, 2, null); } }
    let w = 0; for (let i = 0; i < Q2.length; i++) if (!Q2[i].done) Q2[w++] = Q2[i]; Q2.length = w;
  }
  splash(x, y, z, R, dmg) { const L = this.blocks.near(x, y, z, R, []); for (const o of L) this.damage(o, dmg, 0, 0, 1.2, 2, null); }
  explode(x, y, z, R, dmg, c, depth) {
    this.flash(x, y, z, R * 1.5, c, 0, 0.22); this.flash(x, y, z, R * 1.2, c, 1, 0.3); this.shards.burst(x, y, z, this.lite ? 4 : 8, 9, 0.12, c[0] * 2, c[1] * 2, c[2] * 2); this.audio.boom(Math.min(1, R / 4)); this.kick(0.12 + R * 0.03);
    const L = this.blocks.near(x, y, z, R, []); for (const o of L) if (o.type === T.CORE || o.big) this.damage(o, dmg, 0, 0, 1.6, 2, null); else this.later(Math.sqrt(o._t) * 0.03, "tile", 0, 0, 0, 0, dmg * 1.5, o);
  }
  zap(b, n, dmg) {
    const now = this.time; if (now < (this.zapT || 0)) return; this.zapT = now + 0.05; const c = actColor("zap"); let from = b; const used = new Set([b]); this.audio.zap();
    for (let i = 0; i < n; i++) { const L = this.blocks.near(from.x, from.y, from.z, 6.5, this.near); let t = null, d = 1e9; for (const o of L) { if (used.has(o)) continue; const m = o._t * (0.5 + Math.random()); if (m < d) { d = m; t = o; } } if (!t) break; used.add(t); this.bolt(from.x, from.y, from.z, t.x, t.y, t.z, c); this.later(0.02 * i, "tile", 0, 0, 0, 0, dmg, t); from = t; }
  }
  bolt(ax, ay, az, bx, by, bz, c) { const n = 4; let px = ax, py = ay, pz = az; for (let i = 1; i <= n; i++) { const k = i / n, j = i < n ? 0.5 : 0, x = ax + (bx - ax) * k + rnd(-j, j), y = ay + (by - ay) * k + rnd(-j, j), z = az + (bz - az) * k; this.arc(px, py, pz + 0.2, x, y, z + 0.2, 0.09, c, 0.16); px = x; py = y; pz = z; } }
  arc(ax, ay, az, bx, by, bz, w, c, life) { if (this.arcs.length < 160) this.arcs.push([ax, ay, az, bx, by, bz, w, c, life, life]); }
  goldRain(x, y, z) { const L = this.blocks.near(x, y, z, 3.2, []); for (const o of L) if (o.type === T.GLASS || o.type === T.THICK) { o.type = T.GOLD; o.hp = o.mhp = 1; o.xp = 4; o.flash = 1; } }

  destroy(b, ix, iy, pow, depth) {
    if (b.dead) return; const g = b.g, gem = isGem(b.type); this.blocks.kill(b);
    if (this.evK > 0.5 && this.ev === "rewind" && depth < 9 && !g.boss && !g.armor && !gem && !g.rew) (g.lost || (g.lost = [])).push([b.lx, b.ly, b.lz, b.w, b.h, b.d, b.type, [b.r, b.gr, b.b], { hp: b.mhp, roll: b.roll, side: b.side, xp: b.xp }]);
    const col = b.type === T.GOLD ? [1.4, 0.85, 0.22] : b.type === T.BOMB ? [1.4, 0.3, 0.12] : [b.r, b.gr, b.b], far = this.cam.z - b.z, q = this.busy > 0.5 ? 0 : far > 34 ? 0.2 : this.lite ? 0.3 : 0.7;
    if (gem) { this.shards.burst(b.x, b.y, b.z, b.big ? 160 : this.lite ? 14 : 26, b.big ? 17 : 10, b.big ? 0.34 : 0.17, col[0] * 1.4, col[1] * 1.4, col[2] * 1.4, true); }
    else { this.shards.pane(b.x, b.y, b.z, b.w, b.h, b.d, b.a, ix, iy, col[0], col[1], col[2], pow, q); }
    if (far < 40 && Math.random() < 0.5) this.flash(b.x, b.y, b.z, 0.9, col, 0, 0.12);
    this.gain(b, depth);
    switch (b.type) {
      case T.CORE: this.collapse(g, b); break;
      case T.BOMB: this.later(0.05, "blast", b.x, b.y, b.z, this.S.evo.infect ? 3.2 : 2.3, 3 + this.stageIdx); break;
      case T.GOLD: this.audio.gold(); this.score += 500 * this.mult(); this.flash(b.x, b.y, b.z, 1.4, [1, 0.8, 0.25], 2, 0.3); break;
      case T.HEART: this.hp = Math.min(this.maxHp, this.hp + 1); this.audio.heal(); this.ui.pop("♥ +1", b, "heal"); this.ui.hearts(); break;
      case T.BOSS: this.bossDown(b); break;
    }
    if (g.alive === 0 && g.total > 14 && !g.boss && !g.armor && !g.cleared) { g.cleared = true; this.addScore(1500 * this.mult()); this.addFever(0.03); }
    if (g.lost && g.alive <= g.total * 0.2 && !g.rewT && !g.rew) g.rewT = 0.9;
  }
  /** the core is gone: everything it held up lets go, outward from it */
  collapse(g, c) {
    this.cores++; let n = 0; for (const o of g.tiles) if (!o.dead && o.type !== T.STEEL) { n++; this.later(0.03 + Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z) * 0.045, "fall", 0, 0, 0, 0, 0, o); }
    this.audio.collapse(n); this.flash(c.x, c.y, c.z, 5, [1, 0.5, 0.95], 0, 0.3); this.flash(c.x, c.y, c.z, 6, [1, 0.8, 1], 1, 0.5); this.flash(c.x, c.y, c.z, 3.4, [1, 0.8, 1], 2, 0.35); this.kick(0.35); this.stop(0.05); this.post.hit(0.35); this.addFever(0.05);
    if (n > this.bestChain) this.bestChain = n; const pts = n * 60 * this.mult(); this.addScore(pts); if (n > 3) this.ui.chain(n, pts);
    if (this.st.chain && Math.random() < this.st.chain) { let nx = null; for (const o of this.blocks.groups) if (o !== g && o.z < c.z && o.core && !o.core.dead && c.z - o.z < 45 && (!nx || o.z > nx.z)) nx = o; if (nx) { this.arc(c.x, c.y, c.z, nx.core.x, nx.core.y, nx.core.z, 0.24, actColor("zap"), 0.35); this.later(0.25, "tile", 0, 0, 0, 0, 1e6, nx.core); } }
  }
  mult() { return (1 + Math.min(19, Math.floor(this.combo / 40))) * (this.feverT > 0 ? 3 : 1) * (this.evK > 0.5 && EVENTS[this.ev].score || 1); }
  addScore(n) { this.score += Math.round(n); }
  addFever(n) { if (this.feverT <= 0 && this.state === "play") this.fever = Math.min(1, this.fever + n * this.st.fever / (1 + this.feverN * 0.16)); }
  gain(b, depth) {
    this.breaks++; this.combo++; this.comboT = this.st.combo; if (this.combo > this.maxCombo) this.maxCombo = this.combo; this.frameBreaks++;
    this.addScore(100 * this.mult()); this.addFever(0.0032); this.audio.smash(this.combo, b.w * b.h * 0.4);
    this.xq.push(this.time + rnd(0.85, 1.15), b.xp * this.st.xp * (this.evK > 0.5 && EVENTS[this.ev].xp || 1));
    if (this.prIdx < PRAISE.length && this.combo >= PRAISE[this.prIdx][0]) { this.ui.praise(PRAISE[this.prIdx][1], `${PRAISE[this.prIdx][0]} COMBO`, this.prIdx); this.audio.praise(this.prIdx); this.prIdx++; }
  }

  /* ================= FEVER ================= */
  feverOn() { this.feverT = FEVER_SEC; this.feverN++; this.audio.feverOn(); this.ui.fever(true); this.ui.praise("FEVER", "無敵・火力 2 倍・スコア 3 倍", 9); this.post.hit(1); this.kick(0.5); this.stop(0.1); this.flash(this.cam.x, this.cam.y, this.cam.z - 6, 9, [1, 0.4, 0.9], 1, 0.6); }
  /** it ends by blowing up everything in sight */
  feverOff() { this.feverT = 0; this.fever = 0; this.ui.fever(false); this.audio.feverEnd(); this.kick(0.8); this.post.hit(1); this.inv = Math.max(this.inv, 1); for (let i = 0; i < 4; i++) this.flash(this.cam.x, 2.5, this.cam.z - 6 - i * 9, 9 + i * 2, [1, 0.6, 0.95], 1, 0.6); for (const g of this.blocks.groups) for (const b of g.tiles) { const d = this.cam.z - b.z; if (!b.dead && d < 62 && b.type !== T.STEEL) { if (b.big) this.damage(b, this.st.dmg * 30, 0, 0, 1, 2, null); else this.later(Math.max(0, d) * 0.011, "fall", 0, 0, 0, 0, 0, b); } } }

  /* ================= getting hurt ================= */
  clang(x, y, z) { this.audio.clang(); this.flash(x, y, z, 0.7, [1, 0.9, 0.6], 2, 0.12); }
  crash(b) {
    const orb = b.type === T.ORB;
    if (b.type === T.HEART) { this.destroy(b, 0, 0, 1, 3); return; }
    if (this.feverT > 0 || this.inv > 0) { if (b.type !== T.STEEL && !b.big) this.destroy(b, 0, 0, 1.6, 3); if (this.feverT > 0) this.kick(0.15); return; }
    if (b.type === T.STEEL) return;   // bars never hurt, they only block shots
    if (b.big) return;
    this.destroy(b, 0, 0, 1.6, 3); for (const o of this.blocks.near(this.cam.x, this.cam.y, b.z, 1.9, [])) this.destroy(o, 0, 0, 1.2, 3);
    this.inv = Math.max(1.3, 3.4 - this.stageIdx * 0.6); this.kick(0.9); this.post.hit(1, true); if (this.st.shield && this.shieldOn) { this.shieldOn = false; this.shieldT = this.st.shield; this.audio.guard(); this.ui.pop("BLOCK", { x: this.cam.x, y: this.cam.y, z: this.cam.z - 4 }, "guard"); this.ui.hearts(); return; }
    this.audio.hit(); if (this.god) return; this.hp--; this.combo = this.combo >> 1; this.prIdx = PRAISE.findIndex(p => p[0] > this.combo); if (this.prIdx < 0) this.prIdx = PRAISE.length; this.ui.hurt(orb); this.ui.hearts(); this.stop(0.09);
    if (this.hp <= 0) this.die(false);
  }
  settle(clear) {
    const got = Math.floor(this.breaks / 45) + this.bosses * 8 + (clear ? 40 : 0), R = this.rec, nb = { score: this.score > R.score, combo: this.maxCombo > R.combo, chain: this.bestChain > R.chain, stage: this.stageIdx + 1 > R.stage };
    const prev = R.score; R.score = Math.max(R.score, this.score); R.combo = Math.max(R.combo, this.maxCombo); R.chain = Math.max(R.chain, this.bestChain); R.stage = Math.max(R.stage, this.stageIdx + 1); this.pay(got); if (clear) R.clears++; this.saveRec();
    const S = this.stats; S.kills = (this.kills0 || 0) + this.breaks; S.bestScore = Math.max(S.bestScore || 0, this.score); S.bestCombo = Math.max(S.bestCombo || 0, this.maxCombo); S.best = Math.max(S.best || 0, Math.round(-this.cam.z)); S.wave = Math.max(S.wave || 0, this.stageIdx + 1); this.saveStats();
    return { got, nb, prev };
  }
  /** SHARD already paid out this run is remembered, so going on after a clear doesn't pay twice */
  pay(got) { const d = Math.max(0, got - (this.paid || 0)); this.paid = got; this.rec.shard += d; }
  die() { this.state = "dying"; this.deadT = 0; this.audio.stop(); this.audio.dead(); this.kick(1); this.feverT = 0; this.ui.fever(false); this.result = this.settle(false); this.paid = 0; }

  /* ================= boss ================= */
  startBoss() {
    this.warnT = 0; const i = this.stageIdx, dps = 7 + i * 9 + i * i * 2.2, hp = (dps * (i === 0 ? 5 : 8)) * (1 + this.loop);
    const B = this.boss = buildBoss(this.blocks, this.cam.z - 19, i, hp, this.colFn, 19); B.t = 0; B.cap = hp / 9; B.orbT = 2.4; B.armT = 0; B.i = i; B.hurry = false; bossArmor(this.blocks, B, i > 2 ? 1 + i * 0.6 : 1); this.ui.boss(true, this.sd()); this.ui.bossHp(1);
  }
  /** a red orb that reaches you in T0 seconds unless it is shot down (or you lean out of its way) */
  fireOrb(x, y, z, T0) {
    const g = this.blocks.group(0, 0, z, { loose: true, keep: true }), i = this.stageIdx, b = this.blocks.add(g, 0, 0, 0, 0.85, 0.85, 0.85, T.ORB, [1.5, 0.2, 0.1], { spin: 6, xp: 2, hp: 1 + i * 1.8 + i * i * 0.5 }); if (!b) return;
    b.free = true; b.x = x; b.y = y; b.z = z; b.vz = -this.speed + (this.cam.z - z) / T0; b.vx = (this.cam.x - x) / T0; b.vy = (this.cam.y - y) / T0; this.audio.orb(); this.flash(x, y, z, 1.6, [1, 0.3, 0.2], 0, 0.25);
  }
  /** from the second stage on some cores shoot back: break them first, or shoot the orb */
  sentries(dt) {
    const i = this.stageIdx; if (i < 1 || this.boss) return; const p = Math.min(1, 0.28 + i * 0.13), tel = Math.max(0.6, 1.15 - i * 0.08), n = 1 + (i >> 1);
    for (const g of this.blocks.groups) { const c = g.core; if (!c || c.dead) continue; const d = this.cam.z - c.z; if (g.sen == null && d < 60) g.sen = Math.random() < p ? tel : 0; if (g.sen > 0 && d < 58 && d > 12) { g.sen -= dt; g.hot = Math.max(0, 1 - g.sen / tel); if (g.sen <= 0) { for (let k = 0; k < n; k++) this.fireOrb(c.x + (k - (n - 1) / 2) * 1.7, c.y + (k % 2) * 0.8, c.z + 0.8, Math.max(1.15, 1.75 - i * 0.07) + k * 0.28); g.hot = 0; if (i > 2) g.sen = Math.max(0.7, 1.9 - i * 0.16); } } else g.hot = 0; }
  }
  updateBoss(dt) {
    const B = this.boss; B.t += dt; B.cap = Math.min(B.big.mhp / 5, B.cap + B.big.mhp / 9 * dt); B.orbT -= dt; B.armT += dt; const half = B.big.hp < B.big.mhp * 0.5;
    if (half && !B.hurry) { B.hurry = true; B.ring.spin *= 1.7; B.r2.spin *= 1.7; B.armT = 99; this.audio.warn(); this.kick(0.4); this.ui.praise("RAGE", "あと半分", 3); }
    if (B.armT > (half ? 6 : 8)) { B.armT = 0; bossArmor(this.blocks, B, B.i > 2 ? 1 + B.i * 0.6 : 1); this.flash(B.g.x, B.g.y, B.g.z, 6, [1, 0.3, 0.4], 1, 0.5); }
    if (B.orbT <= 0) {   // red orbs: shoot them down
      B.orbT = Math.max(0.8, 2.2 - B.i * 0.16) * (half ? 0.7 : 1); const n = half && B.i > 1 ? 2 : 1; for (let k = 0; k < n; k++) this.fireOrb(B.g.x + rnd(-2.4, 2.4), B.g.y + rnd(-1.4, 1.4), B.g.z + 1.6, 1.9 + k * 0.35); }
  }
  bossDown(b) {
    const B = this.boss; this.boss = null; this.bosses++; this.ui.boss(false); for (const g of [B.g, B.ring, B.r2]) { g.keep = false; g.follow = 0; }
    for (const g of [B.ring, B.r2]) for (const o of g.tiles) if (!o.dead) this.later(0.1 + Math.random() * 0.5, "fall", 0, 0, 0, 0, 0, o);
    for (const g of this.blocks.groups) if (g.loose) { g.keep = false; for (const o of g.tiles) this.later(0.1, "fall", 0, 0, 0, 0, 0, o); }
    this.audio.burst(2); this.audio.boom(1); this.kick(1); this.post.hit(1); this.slowMo = 1.3; const c = this.colFn(0.5);
    for (let i = 0; i < 5; i++) this.flash(b.x, b.y, b.z, 5 + i * 3, i % 2 ? [1, 1, 1] : c, i % 3, 0.5 + i * 0.16);
    const pts = 20000 * (this.stageIdx + 1) * (this.loop + 1); this.addScore(pts); this.ui.praise("BOSS BREAK", "+" + pts.toLocaleString("en-US"), 9); this.hp = Math.min(this.maxHp, this.hp + 1); this.ui.hearts(); this.chestAt = 2.3; this.inv = 3;
    // the next world is already standing behind the gate
    const n = this.stageIdx + 1; if (n !== RUN_STAGES || this.went) this.openGate(n);
  }
  openGate(n) { this.gateZ = this.cam.z - 74; this.world.placeGate(this.gateZ, n); this.stageNext = n; this.stageStart(n, this.gateZ - 24); this.blend = true; }
  passGate() { this.gateZ = null; this.stageIdx = this.stageNext; this.loop = Math.floor(this.stageIdx / STAGES.length); this.world.gatePulse(this.cam.z); this.audio.gate(); this.post.hit(0.7); this.ui.stageCard(this.stageIdx, this.sd()); this.addScore(5000 * this.stageIdx); }
  goOn() { this.went = true; this.state = "play"; this.ui.hide(); this.openGate(this.stageIdx + 1); this.song(); this.audio.tint(18000); this.inv = 1; }

  /* ================= level-up, chest ================= */
  openCards() { this.pend--; this.state = "cards"; this.cards = rollCards(this.S, this.st.luck, 3); this.audio.tint(700); this.audio.levelUp(); this.ui.cards(this.cards); if (this.autoPick) this.take(this.cards.reduce((a, b) => (b.r > a.r ? b : a))); }
  reroll() { if (this.rolls <= 0) return; this.rolls--; this.cards = rollCards(this.S, this.st.luck, 3); this.audio.tick(); this.ui.cards(this.cards); }
  /** apply a card; returns what changed */
  grant(c) {
    const S = this.S; if (c.misc) { if (c.id === "heal") this.hp = Math.min(this.maxHp, this.hp + 2); else if (c.id === "bonus") this.score = Math.round(this.score * 1.1); else this.fever = 1; }
    else if (c.evo) { S.evo[c.id] = 1; this.rec.evo[c.id] = 1; } else { S.lv[c.id] = Math.min(MAX_LV, (S.lv[c.id] || 0) + c.r + 1); this.rec.seen[c.id] = 1; }
    this.calc(); if (c.id === "heart") this.hp = this.maxHp; if (c.id === "shield") this.shieldOn = true; this.ui.build(); this.ui.hearts();
  }
  take(c) { if (this.state !== "cards") return; this.grant(c); this.audio.pick(c.r); this.audio.tint(18000); this.state = "play"; this.ui.hide(); this.last = performance.now(); this.slow = 0.15; this.inv = Math.max(this.inv, 0.7); this.after = this.pend ? 2.5 : 4.5; if (c.evo) { this.ui.praise(ACT[c.id].evo[0], "進化", 9); this.audio.burst(2); this.kick(0.6); } }
  openChest() {
    this.state = "chest"; this.input.held = false; this.audio.tint(500);
    // 1, 3 or 5 prizes; an evolution that is ready is always inside
    const r = Math.random() / this.st.luck, n = r < 0.12 ? 5 : r < 0.5 ? 3 : 1, out = [];
    const sim = { lv: Object.assign({}, this.S.lv), evo: Object.assign({}, this.S.evo) };
    for (let i = 0; i < n; i++) { const c = rollCards(sim, this.st.luck * 1.8, 1)[0]; out.push(c); if (c.evo) sim.evo[c.id] = 1; else if (!c.misc) sim.lv[c.id] = (sim.lv[c.id] || 0) + c.r + 1; }
    const done = () => { for (const c of out) this.grant(c); this.state = "play"; this.ui.hide(); this.last = performance.now(); this.audio.tint(18000); this.inv = Math.max(this.inv, 1); this.after = 0.5; this.slow = 0.2; if (this.stageIdx + 1 === RUN_STAGES && !this.went) this.clear(); };
    if (this.autoPick) done(); else this.ui.summon(out, done);
  }
  clear() { this.state = "clear"; this.result = this.settle(true); this.audio.tint(1400); this.audio.burst(3); if (this.autoPick) { this.goOn(); return; } this.ui.result(true, this.result); }
  pause() { if (this.state === "play") { this.state = "pause"; this.audio.tint(400); this.ui.pause(); } else if (this.state === "pause") { this.state = "play"; this.last = performance.now(); this.slow = 0.2; this.audio.tint(18000); this.ui.hide(); } }
  toTitle() { this.state = "title"; this.audio.stop(); this.reset(); this.attract(); this.ui.title(); }

  /* ================= per frame ================= */
  kick(a) { this.shake = Math.min(1, Math.max(this.shake, reduced ? a * 0.2 : a)); }
  stop(s) { if (!reduced) this.hitStop = Math.max(this.hitStop, s); }
  flash(x, y, z, s, c, kind, life) { if (this.fx.length < 170) this.fx.push([x, y, z, s, c[0], c[1], c[2], kind || 0, life || 0.18, life || 0.18, Math.random() * 6]); }
  autoAim() {
    if (this.auto === "human") {   // looks at shiny things, reacts late, misses the obvious now and then
      const c = this.cam, h = this.hum || (this.hum = { t: 0, b: null }); if (this.time > h.t || !h.b || h.b.dead) {
        if (this.time < h.t + 0.18 && h.b && h.b.dead) return; h.t = this.time + rnd(0.35, 0.8); const r = Math.random(), L = []; for (const g of this.blocks.groups) for (const b of g.tiles) { const d = c.z - b.z; if (b.dead || b.type === T.STEEL || d < 3 || d > 38) continue; const path = Math.abs(b.x - c.x) < 0.9 && Math.abs(b.y - c.y) < 0.9; if (b.type === T.ORB ? r < 0.6 : r < 0.72 ? isGem(b.type) : r < 0.88 ? path && d < 18 : true) L.push([d + (b.type === T.ORB ? -40 : 0), b]); }
        L.sort((a, b) => a[0] - b[0]); h.b = L.length ? L[r > 0.88 ? Math.random() * L.length | 0 : 0][1] : null; }
      if (!h.b) return; this._v.set(h.b.x, h.b.y, h.b.z).project(this.camera); const p = this.input.lastPt; p.x += (this._v.x - p.x) * 0.13 + rnd(-1, 1) * 0.015; p.y += (this._v.y - p.y) * 0.13 + rnd(-1, 1) * 0.012; return;
    }
    const c = this.cam; let best = null, bd = 1e9; for (const g of this.blocks.groups) for (const b of g.tiles) { if (b.dead || b.type === T.STEEL) continue; const d = c.z - b.z; if (d < 3 || d > 40) continue; const path = Math.abs(b.x - c.x) < 0.9 && Math.abs(b.y - c.y) < 0.9, m = b.type === T.ORB ? (this.auto === "lazy" && d > 15 ? 99 : d - 30) : d < 12 && path ? d - 25 : isGem(b.type) ? d - 6 : d + 14; if (m < bd) { bd = m; best = b; } }
    if (!best) return; this._v.set(best.x, best.y, best.z).project(this.camera); const p = this.input.lastPt, e = this.auto === "lazy" ? 0.06 : 0.14; p.x += (this._v.x - p.x) * e + rnd(-1, 1) * 0.012; p.y += (this._v.y - p.y) * e + rnd(-1, 1) * 0.01;
  }
  aimNow() {
    const p = this.input.lastPt, c = this.camera; c.updateMatrixWorld(); this._d.set(p.x, p.y, 0.5).unproject(c).sub(c.position).normalize(); const d = this._d; if (d.z > -0.2) d.z = -0.2;
    const h = this.blocks.ray(c.position, d, 62, isTouch ? 1.3 : 0.8), A = this.weapons.aim; if (h && isGem(h.b.type)) { A.x = h.b.x; A.y = h.b.y; A.z = h.b.z; } else { const t = h ? h.t : 46; A.x = c.position.x + d.x * t; A.y = c.position.y + d.y * t; A.z = c.position.z + d.z * t; } this.locked = h && isGem(h.b.type) ? h.b : null;
  }
  frame(now) {
    this.raf = requestAnimationFrame((t) => this.frame(t)); const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000 || 0.016)); this.last = now;
    // quality ladder: resolution first, then the glow; climbs back when there is room
    this.fa = (this.fa || 0) + dt; this.fn = (this.fn || 0) + 1; if (this.fa > 1.5) { const a = this.fa / this.fn; this.fps = 1 / a; this.fa = this.fn = 0; if (a > 1 / 48 && this.pr > this.minPR) { this.pr = Math.max(this.minPR, this.pr - 0.25); this.resize(); this.okN = 0; } else if (a > 1 / 42 && !this.noPost) { if (++this.slowN >= 2) { this.noPost = true; this.pr = Math.min(this.maxPR, 1); this.resize(); } } else if (a < 1 / 57 && this.pr < this.maxPR && ++this.okN > 5) { this.okN = 0; this.pr = Math.min(this.maxPR, this.pr + 0.15); this.resize(); } }
    if (this.skip > 0) { const n = this.skip * 60; this.skip = 0; for (let i = 0; i < n; i++) this.tick(1 / 60); }
    this.tick(dt); this.draw();
  }
  draw() { if (this.noPost) this.renderer.render(this.scene, this.camera); else this.post.render(); }

  tick(dt) {
    this.t += dt; const play = this.state === "play", idle = this.state === "title", dying = this.state === "dying"; let sd = play || idle || dying ? dt : 0;
    if (play) {
      this.slow += (1 - this.slow) * Math.min(1, dt * 5); sd *= this.slow; if (this.slowMo > 0) { this.slowMo -= dt; sd *= 0.3; } if (this.hitStop > 0) { this.hitStop -= dt; sd *= 0.05; } if (this.evK > 0 && EVENTS[this.ev].time) sd *= 1 + (EVENTS[this.ev].time - 1) * this.evK;
    }
    if (dying) { this.deadT += dt; sd *= Math.max(0, 0.5 - this.deadT * 0.3); if (this.deadT > 1.5) { this.state = "dead"; this.ui.result(false, this.result); } }
    this.time += sd; this.shards.time = this.time; this.frameBreaks = 0; const c = this.cam;
    if (play) { if (this.auto) { this.autoAim(); this.input.held = true; } if (sd > 0) this.step(sd, dt); }
    else if (idle) { c.z -= 6 * sd; if (this.nextZ > c.z - 110) this.spawnNext(); this.camPrev.copy(c); for (const g of this.blocks.groups) if (g.z > c.z - 9 && g.core && !g.core.dead) this.destroy(g.core, 0, 0, 1, 3); this.runQueue(sd); this.combo = 0; this.score = 0; this.breaks = 0; this.fever = 0; this.xq.length = 0; this.inv = 9; this.camHits(); }
    // ---- camera: leans toward where you aim, breathes, shakes ----
    this.shake = Math.max(0, this.shake - dt * 2.2); const sh = this.shake * this.shake, p = this.input.lastPt, tx = play ? Math.max(-1, Math.min(1, p.x)) * 1.1 : Math.sin(this.t * 0.3) * 0.8; c.x += (tx - c.x) * Math.min(1, dt * 1.7); c.y = CAM_Y + Math.sin(this.t * 1.1) * 0.05 + (play ? p.y * 0.18 : 0);
    const K = this.camera; K.position.set(c.x + rnd(-1, 1) * sh * 0.22, c.y + rnd(-1, 1) * sh * 0.2, c.z); const ek = this.evK, zg = this.ev === "zero" ? ek : 0; K.rotation.set(0.02 + (play ? p.y * 0.03 : 0), -(c.x - tx) * -0.05 - c.x * 0.02, (c.x - tx) * 0.035 + Math.sin(this.t * 0.55) * 0.13 * zg + rnd(-1, 1) * sh * 0.018);
    const fov = this.fov0 + (play ? (this.speed - 10) * 0.55 + (this.feverT > 0 ? 9 : 0) + (this.slowMo > 0 ? -8 : 0) : 0); if (Math.abs(K.fov - fov) > 0.05) { K.fov += (fov - K.fov) * Math.min(1, dt * 4); K.updateProjectionMatrix(); }
    if (sd > 0) { this.world.update(sd, c.z, this.stageIdx, c); this.blocks.update(sd, c.z); }
    this.looks(dt); this.collect(dt);
    this.busy = (this.busy || 0) * 0.85 + (this.frameBreaks > 22 ? 0.3 : 0);
    // ---- draw lists ----
    this.fxK = 1 - 0.62 * U.uBright.value; this.blocks.draw(c.z); this.spr.begin(); this.beams.begin(); this.weapons.draw(this.spr, this.beams); this.effects(sd); this.spr.end(); this.beams.end(); this.shards.flush();
    this.post.speedTarget = play ? Math.min(1, (this.feverT > 0 ? 0.8 : 0) + (this.ev === "over" ? ek * 0.9 : 0)) : 0; this.post.odTarget = this.feverT > 0 ? 1 : 0; this.post.update(dt, this.t); this.ui.update(dt);
  }
  camHits() { const c = this.cam, L = this.blocks.sweep(this.camPrev.x, this.camPrev.y, this.camPrev.z, c.x, c.y, c.z, 0.32, this.near), M = L.slice(); for (const b of M) if (!b.dead && Math.abs(b.z - c.z) < 2.5) { this.crash(b); if (this.state !== "play") break; } this.camPrev.copy(c); }
  step(dt, real) {
    const c = this.cam, S = this.sd(); this.runT += dt; if (this.inv > 0) this.inv -= dt; if (this.after > 0) this.after -= real;
    const E = this.ev && EVENTS[this.ev]; const target = this.speedOf(this.stageIdx) * (this.feverT > 0 ? 1.35 : 1) * (E && E.speed ? 1 + (E.speed - 1) * this.evK : 1); this.speed += (target - this.speed) * Math.min(1, dt * 1.5); c.z -= this.speed * dt;
    // throw
    this.aimNow(); this.throwT -= dt * (this.feverT > 0 ? 1.8 : 1) * this.st.rate; if ((this.input.held || this.input.tapped) && this.throwT <= 0) { this.throwT = Math.max(this.throwT + 1 / BASE_RATE, 0); this.weapons.shoot(); this.audio.throw(); } this.input.tapped = false;
    this.weapons.auto(dt); this.weapons.update(dt); this.runQueue(dt); this.camHits(); if (this.state !== "play") return;
    // combo, FEVER, shield
    if (this.combo > 0 && (this.comboT -= dt) <= 0) { this.combo = 0; this.prIdx = 0; }
    if (this.feverT > 0) { this.feverT -= real; this.fever = Math.max(0, this.feverT / FEVER_SEC); if (this.feverT <= 0) this.feverOff(); } else if (this.fever >= 1) this.feverOn();
    if (!this.shieldOn && this.st.shield && (this.shieldT -= dt) <= 0) { this.shieldOn = true; this.audio.guard(); this.ui.hearts(); }
    // 巻き戻し: what fell stands up again, once
    for (const g of this.blocks.groups) if (g.rewT > 0 && (g.rewT -= dt) <= 0) { g.rew = true; if (c.z - g.z > 9) { for (const a of g.lost) { const b = this.blocks.add(g, a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7], a[8]); if (b) b.flash = 1; } this.flash(g.x, CY, g.z, 6, [0.4, 0.9, 1], 1, 0.5); this.audio.zap(); } g.lost = null; }
    // the road ahead: structures → boss → gate → next world
    let guard = 0; while (this.nextZ > c.z - 122 && this.nextZ > this.endZ && guard++ < 3) this.spawnNext();
    if (!this.boss && this.gateZ == null && !this.chestAt && c.z < this.endZ + 14) { if (this.warnT <= 0) { this.warnT = 2.1; this.audio.warn(); this.ui.warning(S); } else if ((this.warnT -= dt) <= 0.05) this.startBoss(); }
    if (this.boss) this.updateBoss(dt); this.sentries(dt);
    if (this.blend && this.gateZ != null && c.z < this.gateZ + 34) { this.blend = false; this.world.setStage(this.stageNext); const N = this.sd(this.stageNext); this.audio.set(N.theme, N.bpm); this.ui.skin(N); }
    if (this.gateZ != null && c.z < this.gateZ) this.passGate();
    // field event
    const inEv = this.gateZ == null && this.evZ && c.z < this.evZ[0] && c.z > this.evZ[1]; if (inEv && this.ev !== S.ev) { this.ev = S.ev; this.ui.event(EVENTS[S.ev]); this.audio.gate(); this.world.setMotes({ over: "boost", bubble: "lowg", zero: "lowg", sub: "lowg" }[S.ev] || null); } this.evK += ((inEv ? 1 : 0) - this.evK) * Math.min(1, dt * 1.6); if (!inEv && this.ev && this.evK < 0.04) { this.ev = null; this.evK = 0; } else if (!inEv && this.ev && !this.evOut) { this.evOut = true; this.ui.event(null); this.world.setMotes(null); } if (inEv) this.evOut = false;
    // music follows the hands
    this.audio.mood(this.feverT > 0 ? 3 : this.combo >= 60 ? 2 : this.combo >= 8 || this.boss ? 1 : 0, !!this.boss); this.audio.tint(this.ev === "sub" && this.evK > 0.3 ? 900 : this.ev === "dark" && this.evK > 0.3 ? 420 : 18000, 0.6);
    // screens that interrupt wait for a quiet moment
    if (this.chestAt > 0 && (this.chestAt -= real) <= 0) { this.chestAt = 0; this.openChest(); return; }
    if (this.pend > 0 && this.after <= 0 && !this.chestAt && !this.warnT && !(this.feverT > 0)) this.openCards();
  }
  /** shards that arrived: experience */
  collect() {
    const X = this.xq; let n = 0, w = 0; for (let i = 0; i < X.length; i += 2) { if (X[i] <= this.time) { n += X[i + 1]; } else { X[w++] = X[i]; X[w++] = X[i + 1]; } } X.length = w;
    if (n && this.state === "play") { this.xp += n; this.audio.xp(Math.min(1, this.xp / this.need)); while (this.xp >= this.need) { this.xp -= this.need; this.level++; this.pend++; this.need = Math.round(32 + (this.level - 1) * 30 + Math.pow(this.level - 1, 1.75) * 3.4); } }
  }
  /** colours of everything: palette, field event, fever */
  looks(dt) {
    const W = this.world, P = W.pal, k = this.evK, e = this.ev, G = GRADE.value; const base = BASE_GRADE[this.world.nowTheme || this.sd().theme] || 1; let r = 1, g = 1, b = 1; const p = 0.5 + 0.5 * Math.sin(this.t * 5);
    if (e === "dark") { const f = Math.random() < 0.03 ? 0.4 : 0.045; r = g = b = 1 + (f - 1) * k; } else if (e === "sub") { r = 1 - 0.68 * k; g = 1 - 0.2 * k; } else if (e === "melt") { r = 1 + 0.5 * k * p; g = b = 1 - 0.35 * k * p; } else if (e === "zero") { r = 1 - 0.32 * k; g = 1 - 0.38 * k; b = 1 - 0.08 * k; } else if (e === "over") { b = 1 + 0.4 * k; }
    if (this.feverT > 0) { const d = W.light * 0.6; r *= 0.62 + 0.38 * d; g *= 0.4 + 0.5 * d; b *= 0.72 + 0.28 * d; } if (this.boss || this.warnT > 0) { r *= 0.75; g *= 0.6; b *= 0.66; } const m = Math.min(1, dt * 5); G.r += (r * base - G.r) * m; G.g += (g * base - G.g) * m; G.b += (b * base - G.b) * m;
    U.uTime.value = this.time; U.uCam.value.copy(this.camera.position); U.uHor.value.copy(W.hz); U.uZen.value.copy(P.sky1).multiply(G); U.uAcc.value.copy(P.primary); U.uAcc2.value.copy(P.secondary); U.uFever.value += ((this.feverT > 0 ? 1 : 0) - U.uFever.value) * m; U.uBright.value = W.light * Math.min(1, (G.r + G.g + G.b) / 2.2); U.uFall.value += ((e === "zero" || e === "bubble" ? 1 - k : e === "sub" ? 1 - 0.8 * k : 1) - U.uFall.value) * m;
    this.post.crt.uniforms.uWater.value = e === "sub" ? k : 0; this.post.crt.uniforms.uVhs.value = e === "rewind" ? k : 0; this.post.bloom.threshold = 0.95 + 0.9 * U.uBright.value; this.post.bloom.strength = (reduced ? 0.25 : 0.42) * (1 - 0.6 * U.uBright.value) * (this.sd().theme === "vapor" ? 0.65 : 1);
  }
  effects(dt) {
    const s = this.spr, F = this.fx, k0 = this.fxK; let w = 0;
    for (const f of F) { f[8] -= dt; if (f[8] <= 0) continue; const k = f[8] / f[9], e = 1 - (1 - k) * (1 - k), sz = f[7] === 1 ? f[3] * (1.15 - k * k * 0.95) : f[3] * (0.55 + 0.45 * (1 - k)); s.add(f[0], f[1], f[2], sz, f[4], f[5], f[6], (f[7] === 1 ? k : e) * 1.5 * k0, f[7], f[10] * (f[7] === 2 ? 1 : 0)); F[w++] = f; } F.length = w;
    w = 0; const A = this.arcs; for (const a of A) { a[8] -= dt; if (a[8] <= 0) continue; const k = a[8] / a[9]; beam(this.beams, a, k * k0); A[w++] = a; } A.length = w;
    // cores breathe light, targets get brackets
    for (const g of this.blocks.groups) { const d = this.cam.z - g.z; if (d > 80) continue; const c = g.core; if (c && !c.dead && d > 0) { const p = 0.6 + 0.4 * Math.sin(this.t * 7 + g.ph), a = Math.min(1, (80 - d) / 25); const w = g.hot || 0; if (w > 0) s.add(c.x, c.y, c.z + 0.6, 3.4 - w * 2.2, 1, 0.15, 0.08, w, 1); s.add(c.x, c.y, c.z + 0.3, 1.5 + p * 0.3, 1, 0.35 - w * 0.3, 0.85 - w * 0.8, a * (0.5 + p * 0.4) * k0, 0); s.add(c.x, c.y, c.z + 0.5, 0.95 + p * 0.12, 1, 0.75, 1, a * 0.9, this.locked === c ? 3 : 1, this.locked === c ? this.t * 2.4 : 0); } if (g.loose) for (const b of g.tiles) { if (b.dead) continue; const q = Math.min(1, (this.cam.z - b.z) * 0.09); if (q <= 0) continue; s.add(b.x, b.y, b.z, 1.3 * q, 1, 0.22, 0.1, 0.9 * k0, 0); s.add(b.x, b.y, b.z + 0.2, 0.9 * q, 1, 0.5, 0.3, 1, 3, this.t * 4); } }
    if (this.boss) { const b = this.boss.big; s.add(b.x, b.y, b.z - 0.5, 4.2 + Math.sin(this.t * 6) * 0.3, 1, 0.25, 0.4, 0.55 * k0, 0); }
    if (this.speed > 13 || this.feverT > 0) for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 5 + (i % 4), z = this.cam.z - 60 + ((this.t * 60 + i * 37) % 60); this.beams.add(Math.cos(a) * r, 2.6 + Math.abs(Math.sin(a)) * r * 0.7, z, Math.cos(a) * r, 2.6 + Math.abs(Math.sin(a)) * r * 0.7, z - 5, 0.03, 0.4 * k0, 0.5 * k0, 0.7 * k0, 1); }
  }
}
function beam(B, a, k) { const c = a[7]; B.add(a[0], a[1], a[2], a[3], a[4], a[5], a[6] * (0.4 + 0.6 * k), c[0] * k * 1.6, c[1] * k * 1.6, c[2] * k * 1.6, 0); }
export { ACT, PAS, MISC, PERM };
