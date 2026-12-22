/* SHATTER RUN // game.js — a rack of balls, a row of glass things on legs. One thing = one frame, as in bowling.
   Loud only means something next to quiet: every world is quiet → frames → free for all → quiet → the big one → the bench. (2026-12-22) */
import * as THREE from "three";
import { STAGES } from "./palette.js?v=58";
import { Post } from "./post.js?v=58";
import { World, GRADE } from "./world.js?v=58";
import { U, Beams } from "./gpu.js?v=58";
import { Blocks, T, SH, SHOW } from "./blocks.js?v=58";
import { KINDS, LANDMARKS, SETS, LAND, placeCoins, rushRow, trinket } from "./structures.js?v=58";
import { Shards } from "./shards.js?v=58";
import { BALLS, Spheres, Portraits } from "./balls.js?v=58";
import { Rack, ball, BAGS, pick, MULT } from "./rack.js?v=58";
import { Throws } from "./throws.js?v=58";
import { Rail } from "./rail.js?v=58";
import { Audio } from "./audio.js?v=58";
import { Input } from "./input.js?v=58";
import { UI } from "./ui.js?v=58";
import { Bot } from "./bot.js?v=58";
import { STREAK, TIP, W as WORD } from "./text.js?v=58";

const Q = location.search, has = (k) => new RegExp("[?&]" + k).test(Q), arg = (k, d) => { const m = new RegExp("[?&]" + k + "=([^&]+)").exec(Q); return m ? m[1] : d; };
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches, isTouch = matchMedia("(hover: none)").matches;
const CAM_Y = 2.3, HP0 = 4, RELOAD = 1.5, LOAD = 0.3, FOOT_HP = [2, 3, 4, 5, 7, 9, 12];
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (a, b, k) => a + (b - a) * Math.min(1, k);
const NONE = [];
const load = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || "{}")); } catch (e) { return d; } };
const rgb = (h) => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

/** how things come apart: [0 clear splinters / 1 solid bits, how many, how fast, how big, dust] */
const STUFF = { glass: [0, 24, 5, 0.09, 0], crystal: [0, 34, 5, 0.06, 0], lamp: [0, 14, 5, 0.06, 0], gum: [0, 16, 5, 0.07, 0], tower: [0, 26, 6, 0.09, 1.5], car: [0, 22, 5, 0.08, 0.5], metal: [1, 7, 5, 0.05, 0], tile: [1, 15, 5, 0.075, 0.5], stone: [1, 13, 4, 0.09, 0.8], pot: [1, 14, 4, 0.07, 0.4], wood: [1, 14, 5, 0.07, 0.25], plastic: [1, 8, 4, 0.06, 0], leaf: [1, 24, 4, 0.07, 0], turf: [1, 12, 4, 0.07, 0.5], pop: [1, 12, 5, 0.05, 0], puff: [1, 0, 2, 0.06, 0.6], duck: [1, 6, 4, 0.06, 0], plaster: [1, 14, 4, 0.09, 0.9], panel: [1, 12, 3, 0.08, 0.6], cabinet: [1, 6, 4, 0.06, 0.3], cloth: [1, 0, 0, 0, 0], carpet: [1, 8, 3, 0.05, 0.4], water: [0, 14, 4, 0.06, 0] };
const GLASS_TINT = { mall: [0.55, 0.86, 0.8], aero: [0.7, 0.92, 1], dream: [0.95, 0.85, 0.98], pool: [0.66, 0.94, 0.95], vapor: [1, 0.72, 0.85], back: [0.9, 0.9, 0.7], stage: [1, 0.82, 0.6] };
/** the things a loud enough noise is enough for */
const THIN = ["glass", "crystal", "lamp", "gum", "pop"];

export class Game {
  constructor(stage) {
    this.stage = stage; this.canvas = stage.querySelector("#cd-canvas");
    this.stats = load("sozoteki", { best: 0, runs: 0, kills: 0, wave: 0, bestScore: 0, bestCombo: 0 });   // the site's other tab reads this
    this.rec = load("srun-v3", { kg: 0, world: 0, clears: 0, strikes: 0, streak: 0, seen: {}, runs: 0, tip: {} });
    const R = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    R.debug.checkShaderErrors = has("cd="); R.toneMapping = THREE.NeutralToneMapping; R.toneMappingExposure = 1; R.setClearColor(0, 1);
    this.lite = (isTouch || has("lite")) && !has("full"); const dp = Math.min(window.devicePixelRatio || 1, this.lite ? 1.5 : 1.75); this.QL = dp > 1.55 ? [[dp, 0], [1.5, 0], [1.25, 0], [1, 0], [0.8, 0]] : this.lite ? [[dp, 0], [dp * 0.85, 0], [dp * 0.7, 0]] : [[dp, 4], [dp * 0.86, 4], [dp * 0.78, 4], [dp * 0.7, 2], [dp * 0.6, 0]]; this.ql = arg("q", "") ? +arg("q", "0") : clamp(this.rec.q | 0, 0, this.QL.length - 1); this.okN = this.badN = 0;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 420); this.cam = new THREE.Vector3(0, CAM_Y, 0); this._v = new THREE.Vector3(); this._d = new THREE.Vector3();
    this.world = new World(this.scene, R); this.world.lite = this.lite; this.blocks = new Blocks(this.scene, 1100); this.shards = new Shards(this.scene, this.lite ? 2600 : 5200); this.chips = new Shards(this.scene, this.lite ? 500 : 1000, true); this.fillN = 0;
    this.balls = new Spheres(this.scene, 110, 7, 1); this.beams = new Beams(this.scene, 260); this.beams.m.layers.set(1); this.rail = new Rail(); this.portraits = new Portraits(R);
    this.post = new Post(R, this.scene, this.camera, { reduced }); this.world.rt = () => this.post.rt; this.rack = new Rack(); this.throws = new Throws(this); this.audio = new Audio(); this.input = new Input(stage); this.ui = new UI(this, stage); this.rail.el = this.ui.e.rail;
    this.noPost = has("nopost"); this.state = "title"; this.active = false; this.raf = 0; this.last = 0; this.time = 0; this.t = 0; this.god = has("god"); this.bot = arg("auto", "") ? new Bot(this, arg("auto", ""), arg("build", "smart")) : null; this.queue = []; this.loaded = []; this.ret = new Map();
    this.blocks.onSmash = (b) => this.smash(b); this.blocks.onCreak = (g, comp, kg) => this.creak(g, kg); this.blocks.onDrop = (g, comp, tip, kg, n) => this.dropping(g, tip, kg, n); this.blocks.onKnock = (g) => { if (this.state === "play" && g !== this.titleG && !g.rush && !this.ui.telling) this.tip("domino"); };
    const I = this.input; I.downCb = () => this.down(); I.upCb = () => this.release(); I.pocketCb = () => this.usePocket(); I.pauseCb = () => { if (this.state === "play" || this.state === "pause") this.pause(); }; I.muteCb = () => this.mute(); I.anyCb = () => this.audio.resume();
    document.addEventListener("mutechange", () => { this.audio.applyMute(); this.ui.mute(); }); window.addEventListener("resize", this.onResize = () => this.resize()); this.resize(); this.reset(); this.toTitle();
    if (has("cd=") && !has("cd=title")) { this.begin(arg("bag", "marbles")); const k = /skip:(\d+)/.exec(Q); if (k) this.skip = +k[1]; }
    this.world.cam = this.camera; this.world.rest = () => { const f = this.cur, z = this.cam.z; return this.state !== "play" ? 3 : this.inFree || (f && !f.done && z - (f.front || f.z) < (f.land ? 104 : 32)) ? 0 : this.after || z - this.gateZ < 420 ? 2 : 1; }; const all = (S) => { const L = []; S.traverse(o => { if (o.isMesh) L.push(o); }); return L; }; this.world.brew(all(this.rail.S), true, true); setTimeout(() => { const L = all(this.scene), far = (o) => o.material.defines && o.material.defines.TH != null; this.world.brew(L.filter(o => !far(o)), true); this.world.brew(L.filter(far)); this.world.prep(this.wi); }, 300); if (this.state === "title") this.ready(1, 3000);
  }
  /** build a world to come while nothing much is going on: making its shaders can stop the picture for a moment */
  ready(i, ms) { clearTimeout(this.rdT); this.rdT = setTimeout(() => this.world.prep(i % 7), ms); }
  save() { try { localStorage.setItem("srun-v3", JSON.stringify(this.rec)); localStorage.setItem("sozoteki", JSON.stringify(this.stats)); } catch (e) {} document.dispatchEvent(new CustomEvent("scorechange")); }
  mute() { if (window.Casino) window.Casino.setMuted(!window.Casino.muted); this.audio.applyMute(); this.ui.mute(); }
  setActive(on) {
    if (this.active === on) return; this.active = on; this.input.enabled = on;
    if (on) { this.last = performance.now(); this.resize(); if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t)); this.audio.wake(); }
    else { if (this.state === "play") this.pause(); this.audio.stop(); if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; } }
  }
  resize() {
    const w = this.stage.clientWidth || innerWidth, h = this.stage.clientHeight || innerHeight; this.w = w; this.h = h; const [pr, aa] = this.QL[this.ql]; this.pr = pr; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.fov0 = w / h < 0.75 ? 72 : 58; this.camera.fov = this.fov0; this.camera.updateProjectionMatrix(); this.blocks.numK = (h > w ? 19 : clamp(h * 0.026, 17, 25)) / (h / 2 / Math.tan(this.fov0 * Math.PI / 360)); this.post.setSize(w, h, pr, aa); this.rail.resize(w, h, w / h < 0.75 ? 14 : 0); this.railDirty = true;
  }

  /* ================= a run ================= */
  reset() {
    this.w0 = 0; this.wi = 0; this.kg = 0; this.coins = 0; this.maxHp = HP0; this.hp = HP0; this.tokens = 0; this.card = []; this.streak = 0; this.bestStreak = 0; this.strikes = 0; this.frames = []; this.frees = []; this.trin = []; this.cur = null; this.speed = 7; this.slowT = 0; this.slowK = 1; this.shake = 0; this.stopT = 0; this.wrecks = 0; this.hushT = 0; this.reloadT = 0; this.inv = 0; this.drops = []; this.freeN = 0; this.chargeT = 0; this.held = false; this.queue.length = 0; this.loaded.length = 0; this.gateZ = null; this.after = 0; this.runT = 0; this.stay = 0; this.lastHit = null; this.thrownIn = 0; this.shop = null; this.aimed = this.inHand = null; this.teach = false; this.blocks.aim = this.blocks.point = null;
    this.throws.clear(); this.blocks.clear(); this.shards.clear(); this.chips.clear(); this.rack = new Rack();
  }
  toTitle() { this.state = "title"; this.reset(); this.world.title = true; this.world.setStage(0); this.world.reset(0); this.world.snap(); this.cam.set(0, CAM_Y, 0); this.ui.title(); this.audio.play(0, "calm"); this.titleGlass(); }
  /** the title is a shop sign: bent glass tubes on two steel racks, lit from inside */
  titleGlass() {
    const arc = (x, y, rx, ry, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; }), P = Math.PI, I = Math.PI / 2;
    const F = { S: [[...arc(0.5, 1.12, 0.42, 0.38, 0.35, I + P, 7), ...arc(0.5, 0.38, 0.44, 0.38, I, -P + 0.35, 7).slice(1)]], H: [[[0.04, 0], [0.04, 1.5]], [[0.92, 0], [0.92, 1.5]], [[0.04, 0.76], [0.92, 0.76]]], A: [[[0, 0], [0.5, 1.5]], [[0.5, 1.5], [1, 0]], [[0.2, 0.46], [0.8, 0.46]]], T: [[[0, 1.5], [0.96, 1.5]], [[0.48, 1.5], [0.48, 0]]], E: [[[0.06, 0], [0.06, 1.5]], [[0.06, 1.5], [0.82, 1.5]], [[0.06, 0.77], [0.72, 0.77]], [[0.06, 0], [0.82, 0]]], R: [[[0.06, 0], [0.06, 1.5]], [[0.06, 1.5], [0.46, 1.5], ...arc(0.46, 1.11, 0.4, 0.39, I, -I, 5).slice(1), [0.06, 0.72]], [[0.44, 0.72], [0.9, 0]]], U: [[[0.04, 1.5], [0.04, 0.46], ...arc(0.48, 0.46, 0.44, 0.46, P, 2 * P, 6).slice(1), [0.92, 1.5]]], N: [[[0.05, 0], [0.05, 1.5]], [[0.05, 1.5], [0.93, 0]], [[0.93, 0], [0.93, 1.5]]] };
    const S = this.ctx(0, 0), B = this.blocks, tall = this.w / this.h < 0.75, k = tall ? 0.66 : 1.02, z = tall ? -10.2 : -10.6, g = B.group(0, 0, z, { shade: 0.3, keep: 0.34 }), st = rgb(0x2c3a3c); this.titleG = g;
    const word = (s, y, k, c, step) => { const w = (s.length - 1) * step + 0.96; [...s].forEach((ch, n) => { for (const L of F[ch]) for (let i = 1; i < L.length; i++) { const X = (p) => (n * step + p[0] - w / 2) * k, a = L[i - 1], b = L[i], dx = X(b) - X(a), dy = (b[1] - a[1]) * k; B.add(g, (X(a) + X(b)) / 2, y + (a[1] + b[1]) / 2 * k, 0.1, 0.135 * k, Math.hypot(dx, dy) + 0.05 * k, 0.135 * k, { c, t: T.LAMP, s: SH.TUBE, roll: Math.atan2(-dx, dy), snd: 2 }); } }); return w * k; };
    const y1 = tall ? 0.95 : 0.62, k2 = k * 1.32, w2 = word("RUN", y1, k2, rgb(0xff6a4e), 1.24), y2 = y1 + 1.5 * k2 + 0.34 * k, w1 = word("SHATTER", y2, k, rgb(0xffe0ae), 1.17);
    for (const [y, w] of [[y1 - 0.1 * k, w2], [y1 + 1.5 * k2 + 0.12 * k, w1]]) for (const o of [0, 0.75 * (w === w1 ? k : k2)]) B.add(g, 0, y + o, -0.12, w * 1.03, 0.05, 0.05, { c: st, t: T.FRAME, snd: 1 });
    for (const s of [-1, 1]) for (const x of [w2 * 0.5, w1 * 0.36]) B.add(g, s * x, (y2 + 0.8 * k) / 2, -0.2, 0.07, y2 + 0.8 * k, 0.07, { c: st, t: T.FRAME, snd: 1, anc: 1, hp: 1 });
    B.link(g, 0.16);
  }
  begin(bag) {
    const B = BAGS[bag] || BAGS.marbles; this.reset(); this.bag = bag; const ids = B.slots || Array.from({ length: 5 }, () => pick(Object.keys(BALLS).filter(k => BALLS[k].rar < 2 && k !== "egg"))); this.rack.slots = ids.map(i => ball(i)); this.coins = B.coins; this.rec.runs++; this.stats.runs++;
    const w = +arg("world", 0), give = arg("give", ""), toys = arg("toys", ""); if (give) this.rack.slots = give.split(",").map(s => { const [id, lv, st] = s.split(":"); return ball(id, +lv || 0, st); }); if (toys) this.rack.toys = toys.split(","); if (give) this.rack.cap = Math.max(5, this.rack.used); if (has("coins=")) this.coins = +arg("coins", 0);
    for (const b of this.rack.slots) this.rec.seen[b.id] = 1; this.world.title = false; this.world.setStage(w % 7); this.world.reset(0); this.world.snap(); this.cam.set(0, CAM_Y, 0); this.state = "play"; this.ready(w + 1, 30); this.ui.run(); this.enter(w, 4); this.teach = !this.rec.tip.num; this.tip("aim"); this.refill(true); if (has("bench")) { this.gateZ = this.cam.z - 14; this.openBench(); }
  }
  /** numbers a builder needs for world n */
  ctx(n, z) {
    const wi = n % 7, S = STAGES[wi], c = S.c.map(rgb), over = n >= 7 ? 1.6 + (n - 7) * 0.35 : 1; return { B: this.blocks, z, hp: Math.round(FOOT_HP[wi] * over * (n >= 7 ? 3 : 1)), fh: wi > 3 ? 3 : 2, col: (t) => { t = clamp(t, 0, 0.999) * (c.length - 1); const i = t | 0, k = t - i, a = c[i], b = c[i + 1]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }, fr: rgb(S.fr), fr2: rgb(S.fr2 || S.fr), lamp: rgb(S.lamp), lamp2: rgb(S.lamp2), brass: rgb(S.brass || 0xd9a441) };
  }
  /** lay out one world from z0 on */
  enter(n, z0) {
    this.w0 = n; this.wi = n % 7; const wi = this.wi, K = SETS[wi], F = []; this.card.push({ w: n, m: [] }); this.world.setStage(wi); this.ui.world(wi, n); this.audio.play(wi, "calm", Math.floor(n / 7)); this.calmZ = z0 - 34; this.freeN = 0;
    let z = z0 - 62; const kinds = [K[0], K[1], K[2], K[3], pick(K.slice(1))], kind = arg("kind", ""), add = (k, gap) => { F.push({ i: F.length, z, name: k, n, throws: 0, coins: 2 + (F.length > 1), mark: "", built: false }); z -= gap; };
    if (kind) kinds.fill(kind); add(kinds[0], 58); add(kinds[1], 60); add(kinds[2], 46); this.free = { z0: z, z1: z - 172, n: 0, rows: 0 }; for (let k = 0; k < 24; k++) this.frees.push({ z: z - 8 - k * 6.8, k, n }); z -= 172 + 92; add(kinds[3], 62); add(kinds[4], 108); F.push({ i: 5, z, name: LAND[wi], n, land: true, throws: 0, coins: 5, mark: "", built: false }); if (has("land")) { for (let i = 0; i < 5; i++) F[i].done = true; this.cam.z = z + 84; this.free = null; this.frees.length = 0; }
    this.frames = F; this.gateZ = z - 30; this.world.placeGate(this.gateZ, (wi + 1) % 7); for (let k = 0; k < 6; k++) this.trin.push({ z: z0 - 10 - k * 8, n }); for (let k = 0; k < 3; k++) this.trin.push({ z: F[3].z + 74 - k * 9, n });
    this.cur = F.find(f => !f.done); this.ui.card();
  }
  build(f) {
    f.built = true; const S = this.ctx(f.n, f.z); S.first = !f.n && !f.i; f.g = (f.land ? LANDMARKS : KINDS)[f.name](S); for (const g of f.g) { this.blocks.link(g); if (this.rack.has("stool")) g.keep = 0.75; if (this.rack.has("domino")) g.reach = 2; } placeCoins(f.g, f.coins, f.land); f.kg = f.g.reduce((a, g) => a + g.kg0, 0); let d1 = -1e9; for (const g of f.g) d1 = Math.max(d1, g.z + g.dz1); f.front = d1;
  }

  /* ================= the hand ================= */
  max() { return this.rack.has("train") ? 4 : 3; }
  refill(now) { this.fillN++; this.queue = this.rack.eval(this.coins).filter(e => e.id !== "egg"); this.reloadT = 0; if (this.rack.pocket && now) this.pocketUsed = false; if (this.queue.length) this.audio.sfx("roll", { n: this.queue.length }); this.railDirty = true; }
  down() {
    if (this.state === "title") { this.titleHit(); return; } if (this.state !== "play") return;
    this.held = true; this.chargeT = 0; if (this.inFree) return; if (this.queue.length && !this.loaded.length) this.lift();
  }
  lift() { const e = this.queue.shift(); this.loaded.push(e); this.audio.sfx("lift", { n: this.loaded.length }); this.railDirty = true; }
  release() {
    if (this.state === "title") return; const was = this.held; this.held = false; if (this.state !== "play") { this.queue.unshift(...this.loaded); this.loaded.length = 0; return; } if (this.inFree) return; if (was && this.loaded.length) this.fire(this.loaded.splice(0));
  }
  usePocket() { if (this.state !== "play" || this.pocketUsed || !this.rack.pocket || this.rack.pocket.id === "egg") return; const e = this.rack.evalPocket(this.coins); this.pocketUsed = true; if (this.loaded.length && this.loaded.length < this.max()) this.loaded.push(e); else this.queue.unshift(e); this.audio.sfx("lift", { n: 2 }); this.railDirty = true; }
  aimNow() {
    const p = this.input.lastPt, c = this.camera; c.updateMatrixWorld(); const d = this._d.set(p.x, p.y, 0.5).unproject(c).sub(c.position).normalize(); if (d.z > -0.15) d.z = -0.15; const P = c.position, F = 330; let h = this.blocks.ray(P, d, 92, isTouch ? 1.4 : 0.8); const s = this.state === "play" ? this.world.trace(P.x, P.y, P.z, P.x + d.x * F, P.y + d.y * F, P.z + d.z * F, isTouch ? 0.3 : 0.12) : null, ts = s ? Math.max(3, s.t * F) : 1e9, fl = d.y < -0.02 ? (P.y - 0.2) / -d.y : 1e9; if (h && h.t > Math.min(ts, fl) + 1.5) h = null; const t = h ? h.t : Math.min(ts, fl) < F ? Math.min(ts, fl) : 46, A = this.throws.aim; A.set(c.position.x + d.x * t, c.position.y + d.y * t, c.position.z + d.z * t); this.aimed = h ? h.b : null; return A;
  }
  /** which leg you point at, and whether what you hold is enough for it (pointing at none: for any leg of this frame) */
  look(play) {
    const B = this.blocks, f = this.cur; if (!play || this.inFree) { B.aim = null; this.ui.hand(null); return; } if (!isTouch || this.held) this.aimNow(); else this.aimed = null; const a = this.aimed; B.aim = a && a.sup && !a.free && !a.dead ? a : null; let ok = false;
    if (B.point && (B.point.dead || B.point.free)) B.point = null; if (!B.point && this.teach && f && f.built && !f.done && this.cam.z - f.z < 48) { let bd = 1e9; for (const g of f.g) for (const b of g.tiles) { const d = Math.abs(b.x - this.cam.x); if (b.sup && !b.dead && !b.free && d < bd) { bd = d; B.point = b; } } }
    if (B.aim || (a && a.pop && !a.dead)) ok = B.hand >= B.need(a); else if (f && f.g && !f.done) for (const g of f.g) for (const b of g.tiles) if ((b.sup || b.pop) && !b.dead && !b.free && this.cam.z - b.z < 64 && B.hand >= B.need(b)) { ok = true; break; } this.ui.hand(this.inHand, ok);
  }
  hand(front) { const [x, y] = front, v = this._v.set(x / this.w * 2 - 1, y / this.h * 2 - 1, 0.5).unproject(this.camera).sub(this.camera.position).normalize(), k = 2.5 / -v.z; return { x: this.camera.position.x + v.x * k, y: this.camera.position.y + v.y * k, z: this.camera.position.z - 2.5 }; }
  fire(ents) {
    const beat = this.rack.has("metro") && this.audio.onBeat(), at = this.aimNow(), f = this.cur; this.throws.launch(ents, this.hand(this.rail.front(ents.length > 1)), at, { beat }); if (f && f.g && this.aimed && f.g.includes(this.aimed.g)) f.began = true; this.audio.sfx("throw", { n: ents.length, id: ents[0].id, x: at.x }); if (ents.length > 1) { this.shake = Math.max(this.shake, 0.1 * ents.length); this.kickZ = 0.05 * ents.length; } if (beat) this.ui.tick();
    this.railDirty = true; if (!this.inFree) for (const e of ents) if (e.st === "cash" && f && !f["c" + e.b.uid]) { f["c" + e.b.uid] = 1; this.gain(1); }
    if (!this.queue.length) this.reloadT = this.inFree ? 0.02 : RELOAD * (this.rack.has("spring") ? 0.5 : 1);
  }
  /** it touched glass, or nothing at all: that was one throw of this frame */
  /** a ball belongs to the frame it was thrown at, not to the one that is up when it lands */
  counted(ents, at) { const f = this.cur; if (this.inFree || !f || f !== at || !f.built || f.done) return; f.throws++; f.began = true; this.lastEnts = ents; }
  /** it only hit the place around you. That costs nothing: the same balls are back in front */
  giveBack(h) { if (this.state !== "play" || this.inFree || h.fill !== this.fillN) return; this.homing(h.ents, h.at); this.queue.unshift(...h.ents); this.reloadT = 0; this.audio.sfx("catch"); this.railDirty = true; }
  /** the ones that come back fly to the hand from where they hit */
  homing(ents, at) { let x = this.w / 2, y = this.h * 0.55; if (at) { const v = this._v.set(at.x, at.y, Math.min(at.z, this.cam.z - 3)).project(this.camera); x = clamp((v.x + 1) / 2, 0.05, 0.95) * this.w; y = clamp((v.y + 1) / 2, 0.3, 0.95) * this.h; } this.rail.home(ents, x, y); }
  /** a thrown ball has finished: some of them come back */
  landed(e, at) {
    if (this.inFree || this.state !== "play") return; const max = (e.id === "tennis" ? BALLS.tennis.n[e.lv] : 0) + (e.st === "rts" ? 1 : 0); if (!max) return; const n = this.ret.get(e.b.uid) || 0; if (n >= max) return; this.ret.set(e.b.uid, n + 1);
    this.throws.later(0.3, () => { if (this.state !== "play") return; this.homing([e], at); this.queue.unshift(e); this.reloadT = 0; this.audio.sfx("catch"); this.railDirty = true; });
  }
  rolled(n) { this.ui.pop("PWR " + n, null, "roll"); }
  missed(at) { if (this.inFree || !this.cur || this.cur !== at || !this.cur.built) return; this.ui.pop(WORD.gutter, null, "dim"); }

  /* ================= glass breaks ================= */
  weigh(b) { this.kg += b.kg; if (this.inFree) { this.freeN++; this.ui.free(this.freeN); } }
  breakTile(b, ix, iy, pw, x) {
    if (b.dead) return; const near = this.cam.z - b.z; this.shards.tile(b, ix, iy, pw, near < 9 ? 0.35 : 0.7); if (b.coin) this.coin(b); this.spill(b); this.weigh(b); this.audio.glass(b, pw, this.cam.x); if (pw > 1.4) this.shake = Math.max(this.shake, Math.min(0.32, pw * 0.1)); this.blocks.kill(b, x == null ? b.x : x); this.stats.kills++; if (b.g === this.titleG) this.titleHit(true);
    if (b.pop) for (const n of this.blocks.near(b.x, b.y, b.z, 1.4, [])) if (n.pop && Math.random() < b.pop) this.throws.later(0.05 + Math.random() * 0.05, () => this.breakTile(n, 0, 0, pw));   // balloons set each other off
  }
  /** what was in it goes everywhere */
  spill(b) { const w = b.type === T.WATER; if (!w && (b.skin || (b.shp !== SH.GOBLET && b.shp !== SH.BOTTLE))) return; const k = w ? 1.6 : 1; this.shards.burst(b.x, b.y, b.z + 0.2, w ? 20 : 9, 4.4 * k, 0.055 * k, b.r * 0.8 + 0.2, b.gr * 0.8 + 0.2, b.b * 0.8 + 0.2); this.audio.sfx("plip", { x: b.x }); }
  crackTile(b, d) { if (b.sup && !this.inFree && this.state === "play") this.tip("num"); this.audio.sfx("crack", { x: b.x, n: d }); this.shards.burst(b.x, b.y, b.z + b.ez, 5, 3, 0.05, b.r, b.gr, b.b); }
  /** a piece of the place itself has been hit. o: what world.wreck says about it */
  wrecked(o, x, y, z, p, ev) {
    const S = STUFF[o.st] || STUFF.stone, W = this.world, zn = o.e.zone, far = this.cam.z - z, near = clamp(1.3 - far / 80, 0.3, 1.1), grow = clamp(o.big / 4, 1, 7), c = o.core, bits = S[0] ? this.chips : this.shards, full = o.broke || o.again, u = full ? 1 : 0.35; if (far < 60) W.scare(x, y, z, full ? 4 : 1.5);
    this.audio.wreck(o.st, full ? Math.max(1, o.kg) : 0, x, this.cam.x, far); if (S[1]) bits.burst(x, y, z, Math.ceil(S[1] * u * near), S[2] * (full ? 1 : 0.7) * Math.sqrt(grow), S[3] * Math.min(3, grow), c[0], c[1], c[2]); if (S[4] && far < 200) W.dust.add(x, y, z, S[4] * (full ? 1 : 0.5) * Math.sqrt(grow), c, zn, full ? 0.55 : 0.35, full ? 1.4 : 0.8);
    if (o.broke) { const T = GLASS_TINT[W.theme(o.e.w)], pc = o.e.o.q.pane || 0.55; for (const q of W.panes(o.e)) this.shards.sheet(q[0], q[1], q[2], x, y, z, 2 + p * 0.22, pc * (near < 0.6 ? 1.5 : 1), T[0], T[1], T[2]); }
    if (!full) { this.shake = Math.max(this.shake, 0.05 * near); return; } const wt = Math.max(1, Math.round(o.kg / 4)); this.kg += wt; if (ev) ev.kg += wt; this.wrecks++; this.shake = Math.max(this.shake, clamp(o.kg / 900, 0.04, 0.35) * near);
    if (o.again) { this.shards.burst(x, y, z, 22 * near, 5, 0.08, 0.9, 0.6, 0.35); this.chips.burst(x, y, z, 14 * near, 4, 0.08, 0.5, 0.35, 0.6); return; }
    if (o.te > 0.12 && far < 220) this.throws.later(o.te + (o.slow || 0), () => { const d = o.dir ? o.big * 0.55 : 0, X = o.e.x + (o.dir ? o.dir[0] * d : 0), Z = o.e.z + (o.dir ? o.dir[1] * d : 0), n = o.kg > 60 ? 3 : 1; this.audio.thud(o.st, o.kg, X, this.cam.x, far); if (S[4]) for (let i = 0; i < n; i++) W.dust.add(X + rnd(-0.3, 0.3) * o.big, 0.3 + S[4] * 0.4, Z + rnd(-0.3, 0.3) * o.big, S[4] * Math.sqrt(grow) * 1.2, c, zn, 0.6, 1.6); this.shake = Math.max(this.shake, clamp(o.kg / 700, 0.03, 0.45) * near); });
    if (wt >= 60 && !ev && !this.slowT) this.ui.weight(wt);
  }
  /** one of world.near's things, brought down from outside */
  ruin(n, p, ev) { const o = this.world.wreck(n.e, n.x, n.y, n.z, null, null, p, true); if (o) this.wrecked(o, n.x, n.y, n.z, p, ev); }
  /** everything around (x, y, z) goes, the near things first. v metres a second */
  quake(x, y, z, R, v, o) { let k = 0; for (const n of this.world.near(x, y, z, R)) { if (n.e.o.q.id === "gate" || (o.only && !o.only.includes(n.e.o.q.st))) continue; if (++k > o.max) break; this.throws.later((o.t || 0.02) + n.d / v + (o.t ? Math.random() * 0.08 : 0), () => this.ruin(n, o.p || 4, o.ev)); } return k; }
  /** a ball comes down on the floor */
  grounded(q) { const o = this.world.land(q.x, q.z, q.p || 1), S = STUFF[o.st], g = this.world.groundCol(q.x, q.z); if (!S) return; if (o.st === "water") { this.shards.burst(q.x, 0.1, q.z, 10, 3.4, 0.05, 0.7, 0.95, 1); this.audio.sfx("plip", { x: q.x }); return; } this.audio.wreck(o.st, 0, q.x, this.cam.x, this.cam.z - q.z); this.chips.burst(q.x, 0.12, q.z, 6, 3, 0.05, g[0], g[1], g[2]); }
  /** a falling pane reaches the floor */
  smash(b) { this.shards.tile(b, 0, -b.h / 2, 0.9, 0.3); this.spill(b); this.weigh(b); this.audio.floor(b, this.cam.x); const d = b.g.ev; if (d) { d.n--; d.kg += b.kg; } if (b.coin) this.ui.lost(b); this.shake = Math.max(this.shake, Math.min(0.5, b.kg * 0.006)); if (b.g.hits && !b.g.hitDone) { b.g.hitDone = true; const g = b.g.hits, L = g.tiles.filter(t => !t.free && !t.dead); if (L.length) this.blocks.drop(g, L, 0, 0); } }
  creak(g, kg) { this.audio.sfx("creak", { kg }); this.creakT = 0.95; if (this.cur && this.cur.g && this.cur.g.includes(g)) this.creakK = Math.min(1, kg / 500); }
  dropping(g, tip, kg, n) {
    if (g === this.titleG) return; const f = this.cur, big = n >= 10, land = f && f.land && f.g && f.g.includes(g), ev = g.ev = land ? f.ev = f.ev || { n: 0, kg: 0 } : { n, kg: 0 }; if (n < 5) return; this.creakT = 0;
    this.audio.collapse(kg, n, land); if (big) { this.slowFor(land ? 1.5 : 0.45, land ? 0.24 : 0.38); this.post.hit(land ? 1 : Math.min(0.6, n / 60)); this.shake = Math.max(this.shake, land ? 1 : Math.min(0.75, n / 60)); }
    if (f && f.done) return; if (land) { if (big) this.wave(f, g.z); } else if (big) this.quake(g.x, 2.4, g.z, clamp(4 + n / 7, 5.5, 11), 20, { max: 9, p: 9, t: 0.45, only: THIN, ev });
    if (tip && !land && n >= 8) this.ui.pop(WORD.timber, g, "side"); if (!land) this.drops.push({ g, ev, t: 0.95, f });
  }
  /** the big one is down: the whole place goes with it, from there outwards, and one label for the lot (its wait runs on the slowed clock, like the falling) */
  wave(f, z) { const ev = f.ev = f.ev || { n: 0, kg: 0 }; if (ev.wave) return; ev.wave = true; this.quake(0, 2.4, z, 64, 34, { max: 60, p: 9, t: 0.9, ev }); for (const n of this.world.panels(z, 26)) this.throws.later(0.9 + n.d / 34 + Math.random() * 0.5, () => this.ruin(n, 5, ev)); this.drops.push({ g: f.g[0], ev, t: 2.7, f }); }
  slowFor(t, k) { this.slowT = Math.max(this.slowT, t); this.slowK = k || 0.35; this.slowSoft = !k; }
  blast(x, y, z, R) { this.audio.sfx("boom", { x }); this.shake = Math.max(this.shake, 0.6); this.post.hit(0.4); this.shards.burst(x, y, z, 26, 11, 0.09, 1, 0.62, 0.25); this.shards.burst(x, y, z, 16, 6, 0.16, 0.25, 0.22, 0.2); }
  splash(x, y, z, R) { this.audio.sfx("splash", { x }); this.shards.burst(x, y, z, 34, 6, 0.09, 0.45, 0.75, 0.95); }
  coin(b) { const n = this.frameCoin(); if (b.coin === 2) { this.tokens++; this.audio.sfx("token"); this.ui.token(b); } else { this.gain(n); this.audio.sfx("coin", { x: b.x }); this.ui.coin(b, n); } b.coin = 0; if (this.cur) this.cur.got = (this.cur.got || 0) + 1; }
  frameCoin() { const e = this.rack.slots.length ? this.rack.eval(this.coins).find(q => q.first) : null; return e && e.id === "pearl" ? BALLS.pearl.n[e.lv] : 1; }
  pull(x, y, z, R) { let k = 0; for (const b of this.blocks.near(x, y, z, R, [])) if (b.coin) this.throws.later(0.05 * k++, () => { if (b.coin && !b.dead) this.coin(b); }); }
  gain(n) { this.coins += n; this.railDirty = true; }

  /* ================= frames ================= */
  clearFrame(f) {
    f.done = true; const s = f.throws <= 1, sp = f.throws === 2; for (const e of this.lastEnts || []) if (e.id === "foil") e.b.grow = (e.b.grow || 0) + BALLS.foil.n[e.b.lv];
    if (s) { this.streak++; this.strikes++; this.bestStreak = Math.max(this.bestStreak, this.streak); this.gain(3 + (this.rack.has("crown") ? 3 : 0)); f.mark = "X"; this.ui.pop(STREAK[Math.min(5, this.streak)], null, "strike", this.streak); this.audio.sfx("strike", { n: this.streak }); } else { this.streak = this.audio.heat = 0; if (sp) { this.gain(1); f.mark = "/"; this.ui.pop(WORD.spare, null, "spare"); this.audio.sfx("spare"); } else f.mark = String(Math.min(9, f.throws)); }
    if (f.land) { this.wave(f, f.z); this.landT = 0; this.after = 1; this.audio.mood("after"); this.post.bars = 0; } this.endFrame(f);
  }
  endFrame(f) {
    this.teach = false; this.blocks.point = null; this.card[this.card.length - 1].m[f.i] = f.mark; this.ret.clear(); this.cur = this.frames.find(q => !q.done) || null; const H = this.rack.tickEggs(); if (H.length) { this.audio.sfx("hatch"); for (const b of H) this.rec.seen[b.id] = 1; }
    if (!this.loaded.length) this.refill(true); this.ui.card(); if (!this.ui.telling) for (const k of ["num", "hold", "strike", "coin", "all"]) if (this.tip(k)) break;
  }
  foul(f) {
    f.done = true; f.mark = "F"; this.streak = this.audio.heat = 0; for (const g of f.g) { const L = g.tiles.filter(b => !b.dead && !b.free && !b.stat); for (const b of L) if (Math.abs(b.z - this.cam.z) < 3 && Math.hypot(b.x - this.cam.x, b.y - CAM_Y) < 2.4) this.breakTile(b, 0, 0, 1.6); g.linked = false; this.blocks.drop(g, L.filter(b => !b.dead), 0, 0); g.ev = null; }
    this.audio.sfx("foul"); this.tip("foul"); this.shake = 1; this.post.hit(1); this.post.hurt(); this.speed = 2; this.slowFor(0.5, 0.4); if (!this.god) this.hp--; this.ui.pop(WORD.foul, null, "foul"); this.ui.hp(); if (f.land) { this.after = 1; this.audio.mood("after"); this.post.bars = 0; } if (this.hp <= 0) { this.die(); return; } this.endFrame(f);
  }
  openFrame(f) { f.done = true; f.mark = "-"; this.streak = this.audio.heat = 0; this.ui.pop(WORD.open, null, "dim"); if (f.land) { this.after = 1; this.post.bars = 0; } this.endFrame(f); }
  /** explain something, the first time only */
  tip(k) { const T = this.rec.tip; if (T[k] || !TIP[k]) return false; T[k] = 1; this.ui.hint(Array.isArray(TIP[k]) ? TIP[k][isTouch ? 1 : 0] : TIP[k], /num|free|foul|pocket/.test(k)); this.save(); return true; }
  die() { this.state = "dying"; this.deadT = 0; this.audio.mood("dead"); this.finish(false); }
  finish(clear) { const r = this.rec, best = this.kg > r.kg; this.result = { kg: this.kg, best, clear, world: this.w0, prev: r.kg }; r.kg = Math.max(r.kg, this.kg); r.world = Math.max(r.world, this.w0 + (clear ? 1 : 0)); r.strikes += this.strikes; r.streak = Math.max(r.streak, this.bestStreak); if (clear) r.clears++; this.stats.best = Math.max(this.stats.best, Math.round(-this.cam.z)); this.stats.wave = Math.max(this.stats.wave || 0, this.w0 + 1); this.stats.bestScore = Math.max(this.stats.bestScore || 0, Math.round(this.kg)); this.save(); }
  /* the bench: between worlds */
  openBench() { this.ready(this.wi + 2, 700); this.state = "bench"; this.speed = 0; this.release(); this.after = 0; let c = 0; for (const b of [...this.rack.slots, this.rack.pocket]) if (b && b.id === "gold") c += BALLS.gold.n[b.lv]; if (this.rack.has("cat")) c += 4; if (c) this.gain(c); if (this.rack.has("bandage") && this.hp < this.maxHp) { this.hp++; this.ui.hp(); } this.queue.length = 0; this.loaded.length = 0; this.audio.mood("shop"); this.ui.bench(); this.railDirty = true; }
  closeBench() { this.state = "play"; this.speed = 5; this.audio.door((this.wi + 1) % 7, Math.floor((this.w0 + 1) / 7)); this.refill(true); this.ui.run(true); if (this.rack.pocket) this.tip("pocket"); }
  cleared() { this.state = "clear"; this.finish(true); this.audio.mood("shop"); this.ui.result(true, this.result); }
  encore() { this.state = "bench"; this.openBench(); }
  pause() { if (this.state === "play") { this.release(); this.state = "pause"; this.audio.pause(true); this.ui.pause(true); } else if (this.state === "pause") { this.state = "play"; this.audio.pause(false); this.ui.pause(false); this.last = performance.now(); } }
  titleHit(done) { if (this.state !== "title" || this.going) return; if (!done) { const at = this.aimNow(), h = this.aimed; if (!h) at.set(rnd(-1.5, 1.5), 1.6, -12); this.throws.launch([{ b: { seed: Math.random(), uid: -1 }, id: "bowling", lv: 2, p: 40 }], this.hand([this.w / 2, 40]), at, { child: true }); this.audio.sfx("throw", { n: 2, id: "bowling" }); return; } this.going = true; this.audio.sfx("strike", { n: 1 }); const L = this.titleG.tiles.filter(b => !b.dead && !b.free); this.throws.later(0.16, () => { this.audio.collapse(400, 60, false); this.blocks.drop(this.titleG, L.filter(b => !b.dead), 0, 0); this.slowFor(0.6, 0.4); this.shake = 0.6; }); this.throws.later(1.5, () => { this.going = false; this.ui.bags(); }); }

  /* ================= every frame ================= */
  frame(now) {
    this.raf = requestAnimationFrame((t) => this.frame(t)); const dt = clamp((now - this.last) / 1000 || 0.016, 0, 0.05); this.last = now;
    if (!(this.gacha && this.gacha.on)) this.quality(dt);
    if (this.skip > 0) { const n = this.skip * 60; this.skip = 0; for (let i = 0; i < n; i++) this.tick(1 / 60); }
    try { this.tick(dt); } catch (e) { this.oops(e); } this.draw();
  }
  /** one step went wrong: say so once, and keep the picture moving */
  oops(e) { if (this.oopsd === e.message) return; this.oopsd = e.message; (window.reportError || console.error)(e); }
  /** a sharp picture, as long as it stays smooth. The graphics chip's own clock decides; without one, the frame rate does. (The browser needs three to four milliseconds a frame for itself, and a tower coming down is over sooner than a change of size pays off) */
  quality(dt) {
    this.fa = (this.fa || 0) + dt; this.fn = (this.fn || 0) + 1; if (this.fa < 1.2) return; const a = this.fa / this.fn * 1000, G = this.post.gauge, ms = G.ms; this.fps = 1000 / a; this.fa = this.fn = 0; if (this.lockQ) return;
    const q = this.QL[0][1] ? this.ql : 0, slow = ms != null ? ms > [11.4, 12.2, 14.5, 18, 18][q] : a > 20.5, fast = ms != null ? ms < [8, 8, 8.8, 9.6, 10.5][q] : a < 17.3; if (slow) { this.okN = 0; if (++this.badN >= (ms > 19 ? 2 : 4)) { this.badN = 0; if (this.ql < this.QL.length - 1) this.setQ(this.ql + 1); else if (!this.noPost && a > 24) this.noPost = true; } } else { this.badN = 0; if (fast && this.ql > 0 && ++this.okN > (this.failQ === this.ql - 1 ? 60 : 8)) { this.okN = 0; this.setQ(this.ql - 1); } }
  }
  setQ(i) { if (i > this.ql) this.failQ = this.ql; this.ql = i; this.rec.q = i; this.resize(); }
  draw() { const due = this.world.due; if (due) { this.world.due = null; due(); } if (this.gacha && this.gacha.on) { this.gacha.draw(this.renderer); return; } if (this.noPost) { U.uRefr.value = 0; this.camera.layers.enableAll(); this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera); } else { const G = this.post.gauge; G.begin(); this.post.render(); G.end(); } this.rail.draw(this.renderer, this.state === "play" || this.state === "dying" ? 1 : 0); }
  tick(dt) {
    this.t += dt; const play = this.state === "play", still = this.state === "pause"; let sd = still ? 0 : dt;
    if (this.creakT > 0) { this.creakT -= dt; if (this.creakT < 0.14 && this.creakT + dt >= 0.14) this.audio.duck(0.2); }
    if (this.slowT > 0) { this.slowT -= dt; if (!this.slowSoft) sd *= this.slowK; } if (this.state === "dying") { this.deadT += dt; sd *= Math.max(0.05, 0.5 - this.deadT * 0.25); if (this.deadT > 1.9) { this.state = "dead"; this.ui.result(false, this.result); } }
    this.time += sd; this.shards.time = this.chips.time = this.time; if (this.bot && !still) this.bot.update(dt); const c = this.cam; if (play) this.step(sd, dt); else if (this.state === "title") c.z = Math.sin(this.t * 0.25) * 0.3;
    if (sd > 0) { this.world.update(sd, c.z, this.wi, c); this.throws.update(sd); this.blocks.update(sd, c.z); }
    /* camera: leans to where you look, drops back a little while you load */
    this.shake = Math.max(0, this.shake - dt * 1.9); this.kickZ = Math.max(0, (this.kickZ || 0) - dt * 0.6); const sh = this.shake * this.shake * (reduced ? 0.2 : 1), p = this.input.lastPt, tx = play ? clamp(p.x, -1, 1) * 0.95 : 0; c.x = ease(c.x, tx, dt * 1.8); c.y = CAM_Y + Math.sin(c.z * 1.35) * 0.028 + (play ? p.y * 0.12 : 0);
    const K = this.camera; K.position.set(c.x + rnd(-1, 1) * sh * 0.17, c.y + rnd(-1, 1) * sh * 0.17, c.z + this.kickZ); K.rotation.set(0.035 + (play ? p.y * 0.025 : 0), -c.x * 0.018, (c.x - tx) * 0.022 + rnd(-1, 1) * sh * 0.014); const fov = this.fov0 + (play ? (this.inFree ? 13 : (this.speed - 8) * 0.35) - this.loaded.length * 1.6 - (this.quiet ? 5 : 0) : 0); if (Math.abs(K.fov - fov) > 0.05) { K.fov = ease(K.fov, fov, dt * 3.5); K.updateProjectionMatrix(); }
    this.looks(dt); if (this.railDirty) { this.railDirty = false; const pk = this.rack.pocket && !this.pocketUsed ? this.rack.evalPocket(this.coins) : null; this.rail.sync(this.queue, this.loaded, pk); this.ui.rail(this.queue, this.loaded, pk); const L = this.loaded.length ? this.loaded : this.queue.slice(0, 1); let p = 0, q = false; for (const e of L) { p += e.p; if (e.roll) q = true; } this.blocks.hand = Math.ceil(p * MULT[Math.min(4, L.length)] - 1e-6); this.inHand = L.length ? { p: this.blocks.hand, n: L.length, q } : null; this.lookT = 0; this.blocks.wetK = this.rack.has("duck") ? 3 : 2; } if ((this.lookT = (this.lookT || 0) - dt) <= 0) { this.lookT = 0.07; this.look(play); } this.blocks.only = this.state === "title" ? null : (this.cur && this.cur.g) || NONE; const cl = this.rail.update(dt, this.loaded.length > 1 ? this.loaded.length * 0.5 : 0); if (cl && play) this.audio.sfx("clack", { n: cl });
    if (this.gacha && this.gacha.on) this.gacha.update(dt); if (this.shards.wet !== this.world.mirror) { this.shards.wet = this.chips.wet = this.world.mirror; for (const m of this.blocks.mirs) m.visible = this.world.mirror; } this.blocks.draw(c.z, this.t, this.blocks.only ? c : null); this.balls.begin(); this.beams.begin(); this.throws.draw(this.balls, this.beams); this.balls.end(); this.beams.end(); this.shards.flush(); this.chips.flush(); this.post.update(dt, this.t); this.ui.update(dt);
  }
  step(sd, dt) {
    this.runT += dt; const c = this.cam, z = c.z, f = this.cur, far = SHOW + 26;
    for (const q of this.frames) if (!q.built && !q.done && z - q.z < far) this.build(q);
    for (let i = this.trin.length - 1; i >= 0; i--) if (z - this.trin[i].z < far) { trinket(this.ctx(this.trin[i].n, this.trin[i].z), this.wi); this.trin.splice(i, 1); } for (let i = this.frees.length - 1; i >= 0; i--) if (z - this.frees[i].z < far) { const r = this.frees[i]; const g = rushRow(this.ctx(r.n, r.z), r.n % 7, r.k); if (r.k % 6 === 3) for (const b of g.tiles.slice(0, 1)) b.coin = 1; this.frees.splice(i, 1); }
    /* which part of the wave are we in */
    const F = this.free; if (F && !F.sw && this.frames[2] && this.frames[2].done && (z - F.z0 - 14) < this.speed * 2.3) { F.sw = 1; this.audio.sfx("swell", { d: (z - F.z0 - 14) / Math.max(5, this.speed) }); }
    const inFree = !!F && z < F.z0 + 14 && z > F.z1; if (inFree !== !!this.inFree) { this.inFree = inFree; if (inFree) { this.loaded.length = 0; this.freeN = 0; this.refill(); this.ui.pop(WORD.free, null, "free"); this.tip("free"); this.audio.mood("free"); this.post.hit(0.5); this.fireT = 0; } else { const n = Math.floor(this.freeN / 14); if (n) this.gain(n); this.ui.freeEnd(this.freeN, n); this.refill(true); this.audio.mood("calm"); } }
    const d = f ? z - (f.front || f.z) : 99; this.quiet = !!(f && f.land && !f.done && d < 100 && !f.began); const near = f && !f.done && d < 72; let v;
    if (this.inFree) v = 19; else if (this.after) v = this.gateZ != null ? clamp((z - this.gateZ - 15) * 0.55, 0.6, 7) : 6; else if (f && f.land) { v = d > 74 ? 11 : d > 13 ? 5.4 : 2.7; if (d < 104) { if (!f.hush) { f.hush = true; this.audio.mood("hush"); this.post.bars = 1; this.post.dark = 0.5; } } if (f.began && this.post.dark) { this.post.dark = 0; this.audio.mood("land"); } } else if (near) v = d > 46 ? 11 : d > 10 ? 8.2 - (d < 24 ? 1 : 0) : 6; else v = z > this.calmZ ? 6.4 : 14.5; v *= 1 + 0.035 * Math.min(8, this.w0); if (f && d < 13 && d > 0 && this.rack.has("hourglass")) v *= 0.5; if (this.slowT > 0 && this.slowSoft) v *= 0.4;
    this.speed = ease(this.speed, v, sd * (this.inFree ? 2.4 : 1.7)); if (!(this.stay > 0)) c.z -= this.speed * sd; const md = this.inFree ? "free" : this.after ? "after" : f && f.land && d < 104 ? (f.began ? "land" : "hush") : near ? "walk" : z > this.calmZ ? "calm" : null; if (md && md !== this.md) { this.md = md; this.audio.mood(md); }
    /* the hand */
    if (this.reloadT > 0 && !this.queue.length) { this.reloadT -= dt; if (this.reloadT <= 0) this.refill(); } else if (!this.queue.length && !this.loaded.length && !(this.reloadT > 0)) this.refill();
    if (this.inFree) { this.fireT -= dt; if (this.held && this.fireT <= 0) { if (!this.queue.length) this.refill(); if (this.queue.length) { this.fireT = this.audio.slot(0.065) || 0.1; this.fire([this.queue.shift()]); } } } else if (this.held && this.loaded.length) { this.chargeT += dt; if (this.chargeT > LOAD && this.loaded.length < this.max() && this.queue.length) { this.chargeT = 0; this.lift(); } }
    /* has it come down, did we walk into it */
    if (f && f.built && !f.done) { let st = 0; for (const g of f.g) st += this.blocks.standing(g); if (st === 0) this.clearFrame(f); else if (d < 2.5) { let hit = null, back = 1e9; for (const g of f.g) { back = Math.min(back, g.z + g.dz0); for (const b of g.tiles) { if (b.dead || b.free || b.stat) continue; if (b.z + b.ez > z - 0.9 && b.z - b.ez < z + 0.2 && Math.abs(b.x - c.x) < b.ex + 0.35 && b.y - b.ey < 2.7 && b.y + b.ey > 0.35) { hit = b; break; } } if (hit) break; } if (hit) this.foul(f); else if (z < back - 0.6) this.openFrame(f); } }
    if (this.inFree) for (const g of this.blocks.groups) if (g.rush && g.z > z - 1.4 && g.z < z + 1.5) for (const b of g.tiles) if (!b.dead && Math.abs(b.x - c.x) < b.ex + 0.5 && Math.abs(b.y - 2) < b.ey + 1.6) this.breakTile(b, 0, 0, 1.2);
    for (let i = this.drops.length - 1; i >= 0; i--) { const q = this.drops[i]; if ((q.t -= q.f && q.f.land ? sd : dt) <= 0) { this.drops.splice(i, 1); if (q.ev.kg > 20) this.ui.weight(q.ev.kg, q.f && q.f.land); if (q.g.ev === q.ev) q.g.ev = null; } }
    if (this.gateZ != null && this.after && z < this.gateZ + 16.5) { if (this.wi === 6 && this.w0 === 6) { this.after = 0; this.cleared(); } else this.openBench(); } if (this.gateZ != null && !this.after && z < this.gateZ) { this.world.gatePulse(z); this.audio.sfx("gate"); this.enter(this.w0 + 1, this.gateZ); }
  }
  /** colours the glass and the balls borrow from the world */
  looks(dt) {
    const W = this.world, E = W.env, G = GRADE.value, q = this.quiet ? 0.78 : 1; G.r = ease(G.r, q, dt * 2); G.g = ease(G.g, q, dt * 2); G.b = ease(G.b, q * (this.quiet ? 1.05 : 1), dt * 2); U.uTime.value = this.time; U.uTheme.value = this.wi; U.uCam.value.copy(this.camera.position);
    U.uHor.value.copy(E.hor).multiply(G); U.uZen.value.copy(E.zen).multiply(G); U.uGround.value.copy(E.gnd).multiply(G); U.uBright.value = E.bright; U.uKey.value.setRGB(1, 1, 1).lerp(E.key, 0.4).multiplyScalar(0.4 + 0.6 * E.bright); this.blocks.shadeK = 0.4 + 0.6 * E.bright;
    this.post.u.uWater.value = E.wet; this.post.u.uTape.value = E.tape; this.post.sat = (this.quiet ? 0.72 : 1) * E.sat; this.post.u.uGlow.value = E.bloom * 0.6;
  }
}
