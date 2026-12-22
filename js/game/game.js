/* 創造的破壊 // game.js — first-person glide, throw, break. Loop, stages, collisions, HUD, persistence. */
import * as THREE from "three";
import { STAGES } from "./palette.js?v=41";
import { Post } from "./post.js?v=41";
import { World, HALL_H, HALL_W } from "./world.js?v=41";
import { Glass } from "./glass.js?v=41";
import { ShardClouds, buildShardGeometry } from "./shatter.js?v=41";
import { Balls, BALL_R } from "./balls.js?v=41";
import { FX } from "./fx.js?v=41";
import { Audio } from "./audio.js?v=41";
import { Input } from "./input.js";
import { MODS, TRAITS, RAR, TOP, PANEL_DT, SLOTS, PSLOTS, COST1, COST5, PITY, rollRarity, rollItem, itemCard, badgeHTML, typeOf, valsOf, valAt, synergy, RELICS, relicCard, playGacha } from "./build.js?v=41";
import { Path } from "./path.js";

const KEY = "sozoteki";
const STAGE_LEN = 360;           // metres per stage
const CAM_Y = 1.7;
const START_BALLS = 25;
const SHOP_PRICE = [3, 5, 9, 15, 24];
const SCRAP = [1, 2, 4, 7, 12];
/* v5 (2026-12-10): combo milestones — label, sub line, bonus balls, colour */
const MILESTONES = [
  [10, "NICE", 2, "#19f0ff"], [25, "GREAT", 3, "#3dff9a"], [50, "AMAZING", 5, "#ffb84a"],
  [100, "INSANE", 8, "#ff2bd6"], [150, "GODLIKE", 10, "#c04bff"], [200, "UNSTOPPABLE", 12, "#ffffff"],
];
const ZONE_WARN = 75;
const THEME_NAME = { cyber: "CYBERSPACE", aero: "FRUTIGER AERO", dream: "DREAMCORE", pool: "POOLROOMS", vapor: "VAPORWAVE", back: "BACKROOMS" };
const COMBO_WINDOW = 2.6;        // seconds without a break before the combo drops
const OD_TIME = 7;               // overdrive length
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = matchMedia("(hover: none)").matches;

/* v8: what each stage teaches (shown when you leave the supply screen) */
const NEW_MECH = {
  2: ["要塞板", "中心に当てても弾かれる。光る弱点だけが割れる"],
  3: ["錠前板", "板は割れない。角のピンクの鍵を撃つと開く"],
  4: ["動く要塞", "弱点ごと左右に動く。動きを読んで撃つ"],
  5: ["二重錠", "鍵が 2 つ。両方撃てば開く"],
  6: ["連続要塞", "要塞と錠前が続けて来る"],
};
const START_CHIPS = 6;
/* v10 meta: SHARD carried across runs, spent in ARCHIVE on starts, relics and ascension */
const META_KEY = "srun-meta-v1";
const STARTS = {
  std:    { name: "標準",   cost: 0,  d: "玉 25 ・ CHIP 6。何も持たずに出る" },
  branch: { name: "分岐型", cost: 40, d: "分裂 R を持って出る。玉 20", balls: 20, give: [["act", "split", 1]] },
  sniper: { name: "狙撃型", cost: 40, d: "照準 SR と 急所の報酬 N を持って出る。玉 18", balls: 18, give: [["act", "crit", 2], ["pas", "critballs", 0]] },
  rich:   { name: "富豪",   cost: 60, d: "CHIP 15 で出る。玉 15", balls: 15, chips: 15 },
};
const ASC = ["", "被弾 +2", "ショップ +1", "ボスの制限時間 −4 秒", "初期の玉 −5", "PERFECT で CHIP が入らない"];
function loadMeta() {
  const base = { shard: 0, total: 0, starts: ["std"], relics: [], asc: 0, ascSel: 0, start: "std", hist: [] };
  try { return Object.assign(base, JSON.parse(localStorage.getItem(META_KEY) || "{}")); } catch (e) { return base; }
}

function loadStats() {
  const base = { best: 0, runs: 0, kills: 0, wave: 0, bestScore: 0, bestCombo: 0 };
  try { return Object.assign(base, JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { return base; }
}
const NF = new Intl.NumberFormat("en-US"), fmt = (n) => NF.format(Math.round(n));
const pad2 = (n) => String(n).padStart(2, "0");

/** HUD text: an unchanged write still replaces the text node and dirties layout, every frame */
const setText = (el, v) => { v = String(v); if (el.textContent !== v) el.textContent = v; };

export class Game {
  constructor(stage) {
    this.stage = stage;
    this.canvas = stage.querySelector("#cd-canvas");
    this.hud = stage.querySelector(".cd-hud");
    const $ = (s) => stage.querySelector(s);
    this.el = {
      score: $("#cd-score"), best: $("#cd-best"), wave: $("#cd-wave"), balls: $("#cd-balls"), ballsBox: $("#cd-ballsbox"),
      streak: $("#cd-streak"), mult: $("#cd-mult"), glass: $("#cd-glass"),
      banner: $("#cd-banner"), overlay: $("#cd-overlay"), crack: $("#cd-crack"),
      muteBtn: $("#cd-mute"), pauseBtn: $("#cd-pause"), fps: $("#cd-fps"), perks: $("#cd-perks"),
      pts: $("#cd-pts"), bestd: $("#cd-bestd"), combo: $("#cd-combo"), comboN: $("#cd-combo-n"), comboX: $("#cd-combo-x"),
      comboBar: $("#cd-combo-bar"), praise: $("#cd-praise"), od: $("#cd-od"), odBar: $("#cd-od-bar"),
      zone: $("#cd-zone"),
    };
    this.stats = loadStats(); this.meta = loadMeta();
    this.renderBest();

    /* renderer */
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    this.renderer.debug.checkShaderErrors = /[?&]cd=/.test(location.search);   // reading the logs back blocks on the GPU: tests only
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.maxPR = Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.75);
    this.pr = this.maxPR; this.minPR = isTouch ? 0.65 : 1; this.slowN = 0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.08, 400);
    this.camPos = new THREE.Vector3(0, CAM_Y, 0);
    this.camPrev = new THREE.Vector3(0, CAM_Y, 0);
    this.camZ = 0;

    this.path = new Path();
    this.world = new World(this.scene, this.renderer, this.path);
    this.fx = new FX(this.scene, this.hud);
    this.shards = new ShardClouds(this.scene, 26);
    this.glass = new Glass(this.scene, this.shards, this.fx, this.path);
    // lite = phones (or ?lite): no post chain (bloom + CRT + output pass), single-pass standard glass, fewer sprites
    this.lite = (isTouch || /[?&]lite/.test(location.search)) && !/[?&]full/.test(location.search);
    this.glass.camTarget = this.camPos;
    this.glass.onFire = (t) => this.turretFire(t);
    this.balls = new Balls(this.scene);
    this.balls.onDead = (b) => this.ballDone(b);
    this.audio = new Audio();
    this.post = new Post(this.renderer, this.scene, this.camera, { bloomStrength: reduced ? 0.25 : 0.38, radius: 0.22, threshold: 0.9, reduced });
    if (this.lite) this.enterLite();
    this.post.crt.uniforms.uWarp.value = 0.02;
    this.input = new Input(stage);

    this.state = "title";
    this.active = false; this.raf = 0; this.last = 0; this.t = 0;
    this.frameAcc = 0; this.frameN = 0; this.shake = 0;
    this._solids = []; this._v = new THREE.Vector3(); this._d = new THREE.Vector3(); this._o = new THREE.Vector3(); this._fanD = new THREE.Vector3(); this._fanB = new THREE.Vector3();
    this._camV = new THREE.Vector3(); this._fwd = new THREE.Vector3(0, 0, -1); this._look = new THREE.Vector3();
    this.resetRun();

    /* wiring */
    this.input.tapCb = () => {
      if (this.state === "title" || this.state === "dead") { if (this.state === "dead" && this.deadT < 1.2) return true; this.start(); return true; }
      if (this.state === "pause") { this.togglePause(); return true; }
      if (this.state === "pick" || this.state === "supply") return true;
      return false;
    };
    window.addEventListener("keydown", (e) => { if (this.state === "pick" && /^Digit[123]$/.test(e.code)) this.pick(+e.code[5] - 1); });
    this.input.throwCb = (nx, ny) => this.throw(nx, ny);
    this.input.pauseCb = () => { if (this.state === "play" || this.state === "pause") this.togglePause(); };
    this.input.muteCb = () => this.toggleMute();
    this.input.anyCb = () => this.audio.resume();
    this.el.muteBtn.addEventListener("click", (e) => { e.stopPropagation(); this.toggleMute(); });
    this.el.pauseBtn.addEventListener("click", (e) => { e.stopPropagation(); if (this.state === "play" || this.state === "pause") this.togglePause(); });
    this.el.overlay.addEventListener("click", (e) => {
      this.audio.resume();
      if (this.state === "supply") { this.supplyClick(e); return; }
      if (this.state === "pause" && this.buildClick(e)) return;
      if (this.el.overlay.querySelector(".cd-sheet.archive") && this.archiveClick(e)) return;
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.act === "start") this.start(); else if (b.dataset.act === "resume") this.togglePause(); else if (b.dataset.act === "archive") this.showArchive(this.state === "dead" ? "dead" : "title");
    });
    document.addEventListener("mutechange", () => { this.renderMute(); this.audio.padMute(); this.audio.musicMute(); this.audio.humMute(); });
    this.renderMute();
    this.showTitle();
    this.skip = 0; this.noPost = this.lite || /[?&]nopost/.test(location.search); this.autoThrow = /[?&]auto=throw/.test(location.search); this.autoAim = /[?&]auto=aim/.test(location.search); this.autoT = 0; this.god = /[?&]god/.test(location.search); this.autoPick = /[?&]autopick/.test(location.search);
    if (/[?&]nobloom/.test(location.search)) this.post.bloom.enabled = false;
    if (/[?&]nocrt/.test(location.search)) this.post.crt.enabled = false;
    const m = /[?&]cd=(auto|skip:(\d+))/.exec(location.search);
    if (m) { this.start(); if (m[2]) this.skip = +m[2]; }

    this.onResize = () => this.resize();
    window.addEventListener("resize", this.onResize);
    this.resize();
    this.warmUp();
  }

  /** compile every material up front (in the background where the browser can), so the first gold pane,
      fortress or shard cloud doesn't stall the frame it appears in */
  warmUp() {
    const g = this.glass, box = g.items[0].mesh.geometry, hold = new THREE.Group(); hold.visible = false;
    for (const m of [g.glassMat, g.goldMat, g.bombMat, g.fortMat, g.bossMat, g.lockMat, g.keyMat]) hold.add(new THREE.Mesh(box, m));
    const cloud = buildShardGeometry(1, 1, 0.09, 0, 0, [0, 0, -1], 6);   // the pool starts with empty geometry, which compiles differently
    hold.add(new THREE.Mesh(cloud, this.shards.items[0].m.material));
    this.scene.add(hold);
    const R = this.renderer, was = R.getRenderTarget();
    R.setRenderTarget(this.noPost ? null : this.post.composer.readBuffer);   // programs depend on where they draw to
    R.compileAsync(this.scene, this.camera).catch((e) => console.warn("[SHATTER RUN] warm-up", e));
    R.setRenderTarget(was); this.scene.remove(hold); cloud.dispose();
  }

  /* ---------- lifecycle ---------- */
  setActive(on) {
    if (this.active === on) return;
    this.active = on;
    if (on) {
      this.input.enabled = true; this.last = performance.now(); this.resize();
      if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
      if (this.state === "play") { this.audio.padOn(STAGES[this.stageIdx % STAGES.length].chord); this.audio.musicOn(); this.audio.hum(this.stage.dataset.theme === "back"); }
    } else {
      this.input.enabled = false;
      if (this.state === "play") this.togglePause(true);
      this.audio.padOff(); this.audio.musicOff(); this.audio.hum(false);
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    }
  }
  resize() {
    const w = this.stage.clientWidth || innerWidth, h = this.stage.clientHeight || innerHeight;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.pr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.75 ? 82 : 70;     // portrait: see more of the hall
    this.camera.updateProjectionMatrix();
    this.post.setSize(w, h, this.pr);
  }

  /* ---------- run state ---------- */
  resetRun() {
    this.dist = 0; this.balls_ = START_BALLS; this.stageIdx = 0; this.glassCount = 0; this.crystals = 0;
    this.streak = 0; this.multi = 1; this.time = 0; this.speed = 8; this.invuln = 0; this.deadT = 0;
    this.nextGate = -STAGE_LEN; this.gatePlaced = false; this.throwT = 0;
    this.inv = []; this.slots = new Array(SLOTS).fill(null); this.pslots = new Array(PSLOTS).fill(null); this.pas = {}; this.charges = { shield: 1 }; this.shieldT = 0; this.uidN = 0; this.tab = "act"; this.flashSlot = null;
    this.relics = []; this.relicChoices = null; this.relicAt = 0; this.edgeUsed = false; this.bossN = 0; this.bossDone = -1; this.bossKills = 0; this.bossDeep = false; this.settled = null; this.asc = 0; this.endBossUI(); this.boss = null;
    this.chips = START_CHIPS; this.pity = 0; this.sel = null; this.prof = []; this.cloneQ = []; this.supplyAt = 0; this.bulletT = 0; this.bulletK = 1;
    this.flags = {};
    this.regenT = 0; this.timeScale = 1; this.pickChoices = null; this.collectN = 0; this.lastDeflect = 0; this.toldFort = false; this.toldLock = false;
    this.zone = null; this.zonePlan = null; this.nextZoneZ = -260; this.gMul = 1; this.zoneSpeed = 1;
    this.critSlow = 0; this.perfects = 0; this.rushDone = -1; this.rushZ = null; this.misses = 0; this.stageMiss = 0; this.stageThrows = 0; this.critChain = 0; this.crits = 0; this.bestCritChain = 0; this.missTold = false;
    this.score = 0; this.scoreShown = 0; this.combo = 0; this.comboT = 0; this.maxCombo = 0; this.msIdx = 0;
    this.od = 0; this.odT = 0; this.odMax = OD_TIME; this.hitStop = 0; this.prevBalls = START_BALLS; this.speed = 9;
    if (this.balls) this.balls.wind = 0; if (this.world) { this.world.setMotes(null); this.world.fogTarget = 210; this.world.setZoneMark(null); }
    if (this.el && this.el.zone) this.el.zone.className = "cd-zone";
    if (this.balls) { this.balls.scale = 1; this.balls.g = 10.5; this.balls.magnetK = 0; this.balls.magnetR = 4; this.balls.maxBounces = 3; }
    if (this.glass) { this.glass.crystalScale = 1; this.glass.crystalBias = 0; this.glass.lockScale = 1; this.glass.goldGap = 140; }
    if (this.input) this.input.repeat = 0.2;
  }
  start() {
    this.glass.clear(); this.shards.clear(); this.balls.clear(); this.fx.clearAll();
    this.resetRun(); this.applyStart();
    this.camZ = 0; this.camPos.set(0, CAM_Y, 0); this.camPrev.copy(this.camPos);
    this.path.reseed();
    this.world.reset(this.camZ);
    this.applyTheme(STAGES[0]);
    this.glass.nextZ = -22;
    this.glass.bombChance = 0.04;
    this.stage.classList.remove("od", "ending");
    if (this.el.combo) this.el.combo.className = "cd-combo";
    this.input.reset();
    this.state = "play";
    this.el.overlay.hidden = true;
    this.stage.classList.add("playing");
    if (this.el.pts) this.el.pts.textContent = "0";
    // test switches: ?odtest = gauge nearly full, ?specials = gold/bomb everywhere
    if (/[?&]odtest/.test(location.search)) this.od = 0.95;
    if (/[?&]specials/.test(location.search)) { this.glass.goldGap = 20; this.specialsTest = true; }
    // ?stage=N starts in stage N (look check), ?zone=wind forces the zone kind
    const stq = /[?&]stage=(\d+)/.exec(location.search);
    if (stq) { this.stageIdx = +stq[1]; this.world.setStage(this.stageIdx); this.world.snap(); this.applyTheme(STAGES[this.stageIdx % STAGES.length]); this.nextZoneZ = -120; }
    const zq = /[?&]zone=(\w+)/.exec(location.search); this.forceZone = zq ? zq[1] : null;
    // ?give=split:2,lowg:1 → start holding these panels (id:rarity); ?chips=N; ?kind=fort forces the obstacle
    const gq = /[?&]give=([\w:,]+)/.exec(location.search);
    if (gq) for (const t of gq[1].split(",")) { const [id, r] = t.split(":"); if (MODS[id]) this.addItem({ kind: "act", id, r: +r || 0 }); else if (TRAITS[id]) this.addItem({ kind: "pas", id, r: +r || 0 }); }
    const cq = /[?&]chips=(\d+)/.exec(location.search); if (cq) this.chips = +cq[1];
    this.synNew = null;   // synergies you start with are not news
    const kq = /[?&]kind=(\w+)/.exec(location.search); this.glass.forceKind = kq ? kq[1] : null;
    this.renderBuildHUD();
    this.stats.runs += 1; this.saveStats();
    this.audio.resume(); this.audio.start(); this.audio.padOn(STAGES[0].chord);
    this.audio.setMusic(0, STAGES[0].chord); this.audio.setStyle(STAGES[this.stageIdx % STAGES.length].theme); this.audio.musicOn();
    { const S0 = STAGES[this.stageIdx % STAGES.length]; this.banner(`STAGE ${pad2(this.stageIdx + 1)} // ${S0.jp} — ${THEME_NAME[S0.theme] || S0.id}`); this.el.wave.textContent = `STAGE ${pad2(this.stageIdx + 1)} // ${S0.jp}`; }
    this.renderHUD();
  }
  die() {
    this.state = "dead"; this.deadT = 0;
    this.boss = null; this.endBossUI();
    this.stage.classList.remove("playing");
    this.post.hit(1, true); this.shake = reduced ? 0.2 : 1;
    this.crack(3);
    this.audio.padOff(); this.audio.musicOff(); this.audio.hum(false); this.audio.dead();
    this.stage.classList.remove("od", "ending"); this.odT = 0; this.post.odTarget = 0; this.post.speedTarget = 0;
    this.endCombo(false);
    this.newBest = { score: this.score > this.stats.bestScore, dist: Math.round(this.dist) > this.stats.best, combo: this.maxCombo > this.stats.bestCombo };
    if (this.score > this.stats.bestScore) this.stats.bestScore = this.score;
    if (this.maxCombo > this.stats.bestCombo) this.stats.bestCombo = this.maxCombo;
    if (this.dist > this.stats.best) this.stats.best = Math.round(this.dist);
    if (this.stageIdx + 1 > this.stats.wave) this.stats.wave = this.stageIdx + 1;
    this.saveStats();
    this.settled = this.settleRun();
    this.renderBest();
  }
  renderBest() { this.el.best.textContent = fmt(this.stats.bestScore || 0); if (this.el.bestd) this.el.bestd.textContent = fmt(this.stats.best) + " m"; }
  togglePause(force) {
    if (this.state === "play") {
      this.state = "pause";
      this.audio.padOff(); this.audio.musicOff(); this.audio.hum(false);
      this.el.overlay.hidden = false;
      this.sel = null; this.tab = "act"; this.sheetFresh = true; this.renderPause();
    } else if (this.state === "pause" && !force) {
      this.state = "play";
      this.el.overlay.hidden = true;
      this.audio.padOn(STAGES[this.stageIdx % STAGES.length].chord); this.audio.musicOn(); this.audio.hum(this.stage.dataset.theme === "back");
      this.last = performance.now();
    }
  }
  toggleMute() {
    if (window.Casino) window.Casino.setMuted(!window.Casino.muted);
    this.renderMute(); this.audio.padMute(); this.audio.musicMute(); this.audio.humMute();
  }
  renderMute() { this.el.muteBtn.textContent = (window.Casino && window.Casino.muted) ? "MUTE" : "SND"; }
  saveMeta() { try { localStorage.setItem(META_KEY, JSON.stringify(this.meta)); } catch (e) {} }
  /** loadout + ascension, after resetRun */
  applyStart() {
    const M = this.meta, S = STARTS[M.start] && M.starts.includes(M.start) ? STARTS[M.start] : STARTS.std;
    this.asc = Math.min(M.asc, M.ascSel || 0);
    if (S.balls) this.balls_ = S.balls; if (S.chips) this.chips = S.chips;
    if (this.asc >= 4) this.balls_ = Math.max(5, this.balls_ - 5);
    for (const [kind, id, r] of S.give || []) this.addItem({ kind, id, r });
    this.prevBalls = this.balls_;
  }
  /** run over: SHARD, history, ascension unlock. Returns what was earned for the death screen. */
  settleRun() {
    const M = this.meta;
    const base = this.stageIdx + this.bossKills * 5 + Math.floor((this.perfects || 0) / 3);
    const got = Math.round(base * (1 + 0.2 * (this.asc || 0)));
    M.shard += got; M.total += got;
    let ascUp = false;
    if (this.bossDeep && (this.asc || 0) >= M.asc && M.asc < 5) { M.asc += 1; ascUp = true; }
    M.hist.unshift({ s: Math.round(this.score), st: this.stageIdx + 1, a: this.slotMods().map(m => m.id + ":" + m.r), r: this.relics.slice(), asc: this.asc || 0, k: this.bossKills });
    M.hist = M.hist.slice(0, 10);
    this.saveMeta();
    return { got, ascUp };
  }
  /** the cheapest thing still locked */
  nextUnlock() {
    const M = this.meta, c = [];
    for (const k in STARTS) if (!M.starts.includes(k)) c.push([STARTS[k].cost, STARTS[k].name]);
    for (const k in RELICS) if (RELICS[k].lock && !M.relics.includes(k)) c.push([RELICS[k].lock, RELICS[k].name]);
    c.sort((a, b) => a[0] - b[0]); return c[0] || null;
  }
  showArchive(back) {
    this.archiveBack = back || "title";
    const M = this.meta;
    const startHTML = Object.entries(STARTS).map(([k, S]) => {
      const own = M.starts.includes(k), on = M.start === k && own;
      return `<button type="button" class="ar-i${on ? " on" : ""}${own ? "" : " lock"}" data-ar="${own ? "start" : "buyStart"}" data-k="${k}"><b>${S.name}</b><small>${S.d}</small><span>${on ? "選択中" : own ? "選ぶ" : `解放 ◇${S.cost}`}</span></button>`;
    }).join("");
    const relicHTML = Object.entries(RELICS).map(([k, Rl]) => {
      const own = !Rl.lock || M.relics.includes(k);
      return `<button type="button" class="ar-r${own ? "" : " lock"}" ${own ? "disabled" : `data-ar="buyRelic" data-k="${k}"`}><span class="pb rel"><i>${Rl.icon}</i></span><span class="ar-rt"><b>${Rl.name}</b><small>${Rl.d}</small></span><span class="ar-c">${own ? "解放済" : `◇${Rl.lock}`}</span></button>`;
    }).join("");
    const ascHTML = M.asc > 0 ? `<div class="ar-asc">${Array.from({ length: M.asc + 1 }, (_, i) => `<button type="button" class="${(M.ascSel || 0) === i ? "on" : ""}" data-ar="asc" data-k="${i}">${i === 0 ? "通常" : "A" + i}</button>`).join("")}</div>
      <p class="ar-note">${(M.ascSel || 0) ? `A${M.ascSel}: ${ASC.slice(1, (M.ascSel || 0) + 1).join(" ／ ")} ・ SHARD ×${(1 + 0.2 * M.ascSel).toFixed(1)}` : "高難度を選ぶと SHARD が増える"}</p>`
      : `<p class="ar-note">ステージ 8 のボスを倒すと「昇格」（高難度）が開く</p>`;
    const hist = M.hist.length ? M.hist.map(h => `<li><b>${fmt(h.s)}</b><span>STAGE ${pad2(h.st)}${h.asc ? ` ・ A${h.asc}` : ""}${h.k ? ` ・ ボス ${h.k}` : ""}</span><span class="ar-hb">${h.a.map(x => { const [id, r] = x.split(":"); return MODS[id] ? badgeHTML({ kind: "act", id, r: +r }) : ""; }).join("")}${h.r.map(id => RELICS[id] ? `<span class="pb rel"><i>${RELICS[id].icon}</i></span>` : "").join("")}</span></li>`).join("") : `<li class="none">まだ記録がありません</li>`;
    this.el.overlay.hidden = false; this.state = this.state === "dead" ? "dead" : "title";
    this.el.overlay.innerHTML = `<div class="cd-sheet archive fresh"><div class="sh-hd"><div class="sp-top"><p class="sh-k">// ARCHIVE</p><span class="sp-chip ar-sh"><i>◇</i><b>${M.shard}</b><small>SHARD</small></span></div>
      <p class="ar-note">ランが終わると、進んだステージ・倒したボスに応じて SHARD が貯まる</p></div>
      <div class="sh-body"><div class="bd">
        <div class="bd-sec"><p class="bd-h"><b>初期装備</b><span>次のランをどれで始めるか</span></p><div class="ar-grid">${startHTML}</div></div>
        <div class="bd-sec"><p class="bd-h"><b>昇格</b></p>${ascHTML}</div>
        <div class="bd-sec"><p class="bd-h"><b>レリック</b><span>解放するとボスの報酬に出るようになる</span></p><div class="ar-rl">${relicHTML}</div></div>
        <div class="bd-sec"><p class="bd-h"><b>最近のラン</b></p><ul class="ar-h">${hist}</ul></div>
      </div></div>
      <div class="sh-ft"><button class="sh-go" data-ar="back" type="button">${this.archiveBack === "dead" ? "戻る" : "タイトルへ"}</button></div></div>`;
  }
  archiveClick(e) {
    const b = e.target.closest("[data-ar]"); if (!b) return false;
    const M = this.meta, k = b.dataset.k, act = b.dataset.ar;
    if (act === "back") { if (this.archiveBack === "dead") this.showDead(); else this.showTitle(); return true; }
    if (act === "start") M.start = k;
    else if (act === "buyStart" && M.shard >= STARTS[k].cost) { M.shard -= STARTS[k].cost; M.starts.push(k); M.start = k; this.audio.gachaUp(3); }
    else if (act === "buyRelic" && M.shard >= RELICS[k].lock) { M.shard -= RELICS[k].lock; M.relics.push(k); this.audio.gachaUp(4); }
    else if (act === "asc") M.ascSel = +k;
    else { this.audio.gachaTick(0); return true; }
    this.saveMeta(); this.audio.gachaTick(2); const y = this.el.overlay.querySelector(".sh-body").scrollTop; this.showArchive(this.archiveBack); this.el.overlay.querySelector(".sh-body").scrollTop = y; this.el.overlay.querySelector(".cd-sheet").classList.remove("fresh");
    return true;
  }
  saveStats() {
    try { localStorage.setItem(KEY, JSON.stringify(this.stats)); } catch (e) {}
    document.dispatchEvent(new CustomEvent("scorechange"));
  }

  showTitle() {
    this.el.overlay.hidden = false;
    const st = STARTS[this.meta.start] && this.meta.starts.includes(this.meta.start) ? STARTS[this.meta.start].name : "標準";
    this.el.overlay.innerHTML = `<div class="cd-card cd-title">
      <p class="cd-k">// AMUSEMENT UNIT 01</p>
      <h2 class="cd-h glitch" data-text="SHATTER RUN">SHATTER RUN</h2>
      <p class="cd-sub">BREAK THE GLASS. KEEP MOVING.</p>
      <ul class="tt-rules">
        <li><i>●</i><b>${isTouch ? "タップ" : "クリック"}した所へ玉を投げる</b><span>ガラスを割って進む。長押しで連投</span></li>
        <li><i>◇</i><b>玉は残機</b><span>結晶で増え、割り損ねた板に当たると減る。0 で終わり</span></li>
        <li><i>✛</i><b>光る弱点を狙う</b><span>CRITICAL で CHIP。ステージの合間にパネルを入手</span></li>
        <li><i>⋔</i><b>パネルは左から順に発動</b><span>並べ方で玉の動きが変わる。同じ系統で共鳴</span></li>
        <li class="boss"><i>☠</i><b>4 ステージごとにボス</b><span>倒すとレリック。SHARD は次のランに残る</span></li>
      </ul>
      <button class="cd-btn cd-start" data-act="start" type="button">${isTouch ? "TAP TO ENTER" : "CLICK TO ENTER"}</button>
      <button class="cd-btn cd-arch" data-act="archive" type="button">ARCHIVE <span>◇${this.meta.shard}</span></button>
      <p class="cd-fine">始め方: ${st}${this.meta.ascSel ? ` ・ 昇格 A${this.meta.ascSel}` : ""}${isTouch ? "" : " ／ Space: 正面へ ・ P: 一時停止 ・ M: 音"}</p>
      <p class="cd-fine">BEST ${fmt(this.stats.bestScore || 0)} pts — ${fmt(this.stats.best)} m — MAX COMBO ${this.stats.bestCombo || 0} — 出撃 ${this.stats.runs} 回</p>
    </div>`;
  }
  showDead() {
    this.el.overlay.hidden = false;
    const nb = this.newBest || {};
    const isBest = nb.score || nb.dist || nb.combo;
    const cell = (k, v, isNew) => `<div class="${isNew ? "new" : ""}"><span>${k}</span><b>${v}</b></div>`;
    const cellS = (k, v, isNew) => `<div class="${isNew ? "new" : ""}"><span>${k}</span><b>${v}</b></div>`;
    const syn = this.syn ? this.syn.list.filter(x => x.lv).map(x => `<span class="sy l${x.lv}"><b>${x.g}共鳴 Lv${x.lv}</b></span>`).join("") : "";
    const nu = this.nextUnlock();
    this.el.overlay.innerHTML = `<div class="cd-sheet dead fresh"><div class="sh-hd"><p class="sh-k">SIGNAL LOST <span>STAGE ${pad2(this.stageIdx + 1)}</span></p><p class="sh-t">${isBest ? "記録更新" : "衝突"}</p></div>
      <div class="sh-body">
        <p class="dd-score">${fmt(this.score)}<small> pts</small></p>${nb.score ? `<p class="dd-new">NEW BEST SCORE</p>` : ""}
        <div class="dd-res">${cellS("DISTANCE", fmt(this.dist) + " m", nb.dist)}${cellS("MAX COMBO", this.maxCombo, nb.combo)}${cellS("GLASS", this.glassCount, false)}${cellS("CRITICAL", this.crits + (this.bestCritChain > 1 ? ` <small>最大 ${this.bestCritChain} 連続</small>` : ""), false)}${cellS("MISS", this.misses, false)}${cellS("BOSS", this.bossKills || 0, false)}</div>
        <div class="dd-build"><p class="dd-h">最後の編成</p><div class="dd-row">${this.slotMods().map(m => badgeHTML(m)).join(`<i class="sp-pk-a">▶</i>`) || `<span class="dd-none">アクティブなし</span>`}${this.relics.map(id => `<span class="pb rel" title="${RELICS[id].name}"><i>${RELICS[id].icon}</i></span>`).join("")}</div>${syn ? `<div class="syn">${syn}</div>` : ""}</div>
        ${this.settled ? `<div class="dd-shard"><b>◇ +${this.settled.got}</b><span>SHARD を獲得 ・ 合計 ${this.meta.shard}</span>${this.settled.ascUp ? `<em>昇格 A${this.meta.asc} が開いた</em>` : ""}${nu ? `<small>次の解放「${nu[1]}」まで あと ◇${Math.max(0, nu[0] - this.meta.shard)}${nu[0] <= this.meta.shard ? " ・ ARCHIVE で解放できる" : ""}</small>` : ""}</div>` : ""}
        <p class="dd-best">BEST ${fmt(this.stats.bestScore)} pts — ${fmt(this.stats.best)} m — COMBO ${this.stats.bestCombo}</p>
      </div>
      <div class="sh-ft"><div class="dd-btns"><button class="sh-go" data-act="start" type="button">もう一度 ▶</button><button class="dd-arch" data-act="archive" type="button">ARCHIVE${nu && nu[0] <= this.meta.shard ? `<i class="sp-dot"></i>` : ""}</button></div></div></div>`;
  }
  /* ---------- v8/v9 build: inventory, 3 ordered actives, 5 passive slots, merge, gacha ---------- */
  pv(id) { const r = this.pas[id]; return r == null ? 0 : valAt(TRAITS[id], r); }
  hasR(id) { return this.relics.includes(id); }
  /** the list a throw actually runs: relics can repeat slot 1, cut to slot 1, or loop back once */
  fireMods() {
    let m = this.slotMods();
    if (this.hasR("focus1")) m = m.slice(0, 1);
    if (this.hasR("double") && m.length) m = [m[0]].concat(m);
    if (this.hasR("rewind") && m.length) m = m.concat([{ kind: "act", id: "loop", r: 0, b: 0, relic: true }]);
    return m;
  }
  /** an item's value with its synergy boost */
  val(it) { return valAt(MODS[it.id] || TRAITS[it.id], it.r + (it.b || 0)); }
  rk(id) { const r = this.pas[id]; return r == null ? -1 : r; }
  item(uid) { return this.inv.find(x => x.uid === uid) || null; }
  slotMods() { const out = []; for (const u of this.slots) { const it = u && this.item(u); if (it) out.push(it); } return out; }
  slotsOf(kind) { return kind === "act" ? this.slots : this.pslots; }
  equipped(uid) { return this.slots.includes(uid) || this.pslots.includes(uid); }
  addItem(it) {
    it.uid = ++this.uidN; this.inv.push(it);
    const S = this.slotsOf(it.kind);
    // a passive that is already equipped at a lower rarity gets replaced by the better copy
    if (it.kind === "pas") { const j = S.findIndex(u => { const o = u && this.item(u); return o && o.id === it.id; }); if (j >= 0) { if (this.item(S[j]).r < it.r) S[j] = it.uid; this.recalc(); return it; } }
    if (S.includes(null)) S[S.indexOf(null)] = it.uid;
    this.recalc();
    return it;
  }
  mergeable(it) { return it.r < TOP && this.inv.some(x => x !== it && x.kind === it.kind && x.id === it.id && x.r === it.r); }
  merge(uid) {
    const a = this.item(uid); if (!a || !this.mergeable(a)) return null;
    const S = this.slotsOf(a.kind);
    const others = this.inv.filter(x => x !== a && x.kind === a.kind && x.id === a.id && x.r === a.r);
    const b = others.find(x => !this.equipped(x.uid)) || others[0];
    const slotI = S.indexOf(a.uid) >= 0 ? S.indexOf(a.uid) : S.indexOf(b.uid);
    this.inv = this.inv.filter(x => x !== a && x !== b);
    for (let i = 0; i < S.length; i++) if (S[i] === a.uid || S[i] === b.uid) S[i] = null;
    const n = { kind: a.kind, id: a.id, r: Math.min(TOP, a.r + (this.hasR("arcana") && Math.random() < 0.2 ? 2 : 1)), uid: ++this.uidN };
    this.inv.push(n);
    if (slotI >= 0) S[slotI] = n.uid; else if (S.includes(null)) S[S.indexOf(null)] = n.uid;
    this.recalc();
    this.audio.gachaUp(n.r);
    return n;
  }
  /** only the equipped passives count. Also caches the actives' flight profile for aiming. */
  recalc() {
    this.pas = {};
    const eqA = this.slotMods(), eqP = this.pslots.map(u => u && this.item(u)).filter(Boolean);
    const prev = this.syn, syn = this.syn = synergy(eqA, eqP);
    for (const it of this.inv) it.b = 0;
    for (const it of eqA.concat(eqP)) { const lv = syn.boost[(MODS[it.id] || TRAITS[it.id]).g] || 0; it.b = lv + (lv && this.hasR("tuner") ? 1 : 0); }
    if (this.hasR("focus1") && eqA[0]) eqA[0].b += 3;
    for (const it of eqP) { const r = it.r + it.b; if (this.pas[it.id] == null || r > this.pas[it.id]) this.pas[it.id] = r; }
    // a synergy that just formed (or levelled up) gets announced
    if (prev) for (const x of syn.list) { const o = prev.list.find(y => y.g === x.g && y.kind === x.kind); if (x.lv > 0 && (!o || o.lv < x.lv)) { this.synNew = x; this.audio.gachaUp(2 + x.lv); } }
    if (prev && syn.mixed && !prev.mixed) this.synNew = { g: "混成", lv: 1, mixed: true };
    this.glass.lockScale = this.pv("lockpick") || 1;
    this.glass.goldGap = 140 / (1 + 0.25 * (this.rk("goldrush") + 1));
    const mods = this.fireMods();
    this.flags = { home: mods.some(m => m.id === "home"), pull: mods.some(m => m.id === "pull"), seek: mods.some(m => m.id === "seek"), vortex: mods.some(m => m.id === "vortex") };
    // flight profile: speed and gravity changes along the timeline, so a tap still lands where you tapped.
    // conditional panels stop the prediction (we cannot know when they will be met)
    const P = []; let t = 0, dt = PANEL_DT * (this.pv("quick") || 1), last = null, rush = 0;
    const eff = (m) => { const v = this.val(m);
      if (m.id === "accel" || m.id === "shrink") P.push({ t, k: v }); else if (m.id === "lowg" || m.id === "dive") P.push({ t, gm: v }); else if (m.id === "antig") P.push({ t, gm: -v }); else if (m.id === "hover") P.push({ t, hover: v });
      else if (m.id === "tempo") dt *= v; else if (m.id === "rush") rush += v; };
    for (const m of mods) {
      if (m.id === "loop") break;
      if (m.id === "echo") { if (last) for (let k = 0; k < this.val(m); k++) eff(last); }
      else { eff(m); last = m; }
      if (m.id === "hover") { t += this.val(m); continue; }
      if (MODS[m.id].c) break;
      if (m.id === "rush") continue;
      if (rush > 0) rush--; else t += dt;
    }
    this.prof = P;
    this.renderBuildHUD();
  }
  gainChip(n, x, y, z) {
    this.chips += n;
    if (x != null) this.fx.pop(x, y + 1.3, z, `◆+${n}`, "chip");
    this.audio.tone(2637, 0.08, 0.04, "sine", 0, 0, true); this.audio.tone(3520, 0.1, 0.03, "sine", 0, 0.05, true);
    this.renderBuildHUD();
  }
  renderBuildHUD() {
    const el = this.el.perks; if (!el) return;
    const mods = this.slots.map(u => u && this.item(u));
    el.innerHTML = mods.map((m, i) => m ? `<i class="bh r${m.r}${MODS[m.id].c ? " c" : ""}" data-i="${i}" title="${MODS[m.id].name}">${MODS[m.id].icon}</i>` : `<i class="bh e" data-i="${i}">·</i>`).join("<b>›</b>")
      + (this.syn ? this.syn.list.filter(x => x.lv).map(x => `<i class="bh syn l${x.lv}">${x.g}${x.lv === 2 ? "Ⅱ" : "Ⅰ"}</i>`).join("") : "")
      + (this.pv("shield") ? `<i class="bh sh${this.charges.shield > 0 ? " on" : ""}" title="シールド">⛉</i>` : "") + `<i class="bh chip">◆${this.chips}</i>`;
    this.hudIcons = el.querySelectorAll("i.bh[data-i]"); this.hudSi = -2;
  }
  /** HUD: which panel the newest throw is on (lit = fired, blinking = waiting for its condition) */
  hudProgress(b) {
    if (!this.hudIcons) return;
    const key = b ? b.si * 2 + (b.waitF ? 1 : 0) + (b.loopLeft + 1) * 64 : -1;
    if (key === this.hudSi) return; this.hudSi = key;
    const order = [], seen = new Set();   // the HUD shows slots; map the ball's position in its mod list back to slot index
    for (let i = 0; i < this.slots.length; i++) if (this.slots[i] && this.item(this.slots[i])) order.push(i);
    this.hudIcons.forEach((ic) => { ic.classList.remove("on", "wait"); });
    if (!b) return;
    for (let k = 0; k < Math.min(b.si, order.length); k++) { const ic = this.hudIcons[order[k]]; if (ic) { ic.classList.add(b.waitF && k === b.si - 1 ? "wait" : "on"); seen.add(k); } }
  }
  /* ---- the editor (supply + pause). Tiles are badges; details and buttons live in the footer. ---- */
  tileHTML(it, attr, cls) {
    if (!it) return `<button class="pt e ${cls || ""}" type="button" ${attr}>${badgeHTML(null)}<span class="pt-n">空き</span></button>`;
    const T = MODS[it.id] || TRAITS[it.id];
    const sel = this.sel && this.sel.uid === it.uid ? " sel" : "";
    return `<button class="pt ${it.kind} r${it.r}${sel} ${cls || ""}" type="button" ${attr}>${badgeHTML(it)}${it.b ? `<span class="pt-b">+${it.b}</span>` : ""}<span class="pt-n">${T.name}</span>${it.kind === "act" && MODS[it.id].c ? `<span class="pt-c">条件</span>` : ""}${this.mergeable(it) ? `<span class="pt-m">合成</span>` : ""}</button>`;
  }
  buildHTML() {
    const s = this.sel, sk = s ? s.kind : null;
    // what blinks: with a panel picked, the slots of its kind; with a slot picked, the other slots of that row + matching inventory
    const tgtSlot = (kind, i) => s && sk === kind && !(s.slot === i && s.kind === kind) ? " tgt" : "";
    const flash = (kind, i) => this.flashSlot && this.flashSlot.kind === kind && this.flashSlot.i === i ? " put" : "";
    const slotSel = (kind, i) => s && s.slot === i && s.kind === kind ? " sel" : "";
    const row = (kind) => this.slotsOf(kind).map((u, i) => {
      const it = u && this.item(u);
      return `<div class="bd-slot${slotSel(kind, i)}${tgtSlot(kind, i)}${flash(kind, i)}">${kind === "act" ? `<span class="bd-n">${i + 1}</span>` : ""}${this.tileHTML(it, `data-slot="${i}" data-k="${kind}"`, slotSel(kind, i) ? "sel" : "")}</div>`;
    }).join(kind === "act" ? `<span class="bd-arr">▶</span>` : "");
    this.flashSlot = null;
    const tab = this.tab || "act";
    const bench = this.inv.filter(x => x.kind === tab && !this.equipped(x.uid)).sort((a, b) => b.r - a.r || (MODS[a.id] || TRAITS[a.id]).g.localeCompare((MODS[b.id] || TRAITS[b.id]).g) || a.id.localeCompare(b.id));
    const nA = this.inv.filter(x => x.kind === "act" && !this.equipped(x.uid)).length, nP = this.inv.filter(x => x.kind === "pas" && !this.equipped(x.uid)).length;
    const invTgt = s && s.slot != null && s.kind === tab ? " tgt" : "";
    const rl = this.relics.length ? `<div class="rl-row"><span class="rl-h">RELIC</span>${this.relics.map(id => `<button type="button" class="rl${s && s.relic === id ? " sel" : ""}" data-rl="${id}"><i>${RELICS[id].icon}</i>${RELICS[id].name}</button>`).join("")}</div>` : "";
    return `<div class="bd">${rl}
      <div class="bd-sec act"><p class="bd-h"><b>アクティブ</b><span>左から順に発動 ・ <em>条件</em> は満たすまで次を待つ</span></p><div class="bd-slots act">${row("act")}</div>${this.synHTML("act")}</div>
      <div class="bd-sec pas"><p class="bd-h"><b>パッシブ</b><span>装着した 5 枚だけが効く</span></p><div class="bd-slots pas">${row("pas")}</div>${this.synHTML("pas")}</div>
      <div class="bd-tabs"><button type="button" data-tab="act" class="${tab === "act" ? "on" : ""}">アクティブ所持 <b>${nA}</b></button><button type="button" data-tab="pas" class="${tab === "pas" ? "on" : ""}">パッシブ所持 <b>${nP}</b></button></div>
      <div class="bd-inv${invTgt}">${bench.length ? bench.map(it => this.tileHTML(it, `data-uid="${it.uid}"`)).join("") : `<p class="bd-none">${tab === "act" ? "装着していないアクティブはありません" : "装着していないパッシブはありません"}</p>`}</div>
    </div>`;
  }
  /** synergy strip under a slot row: formed ones lit, the rest show how many more of that group are needed */
  synHTML(kind) {
    const S = this.syn; if (!S) return "";
    const items = S.list.filter(x => x.kind === kind).map(x => `<span class="sy l${x.lv}">${x.lv ? `<b>${x.g}共鳴 Lv${x.lv}</b>` : x.g}<small>${x.n}/${x.need}${x.lv === 2 ? " MAX" : ""}</small></span>`);
    if (kind === "act" && S.mixed) items.unshift(`<span class="sy l1 mx"><b>混成</b><small>クリアで CHIP+1</small></span>`);
    return `<div class="syn">${items.join("") || `<span class="sy-h">${kind === "act" ? "同じ系統を 2 枚で共鳴 Lv1、3 枚で Lv2 ・ 全部別なら 混成" : "同じ系統を 3 枚で共鳴 Lv1、5 枚で Lv2"}</span>`}</div>`;
  }
  /** footer: the picked panel in big text + what you can do with it */
  detailHTML() {
    const s = this.sel;
    if (s && s.relic) { const Rl = RELICS[s.relic]; return `<div class="dt r4"><span class="pb rel big"><i>${Rl.icon}</i></span><div class="dt-t"><p class="dt-n"><b>${Rl.name}</b><span class="dt-r">RELIC</span></p><p class="dt-d">${Rl.d}</p></div></div>`; }
    if (s && s.shop != null) {
      const o = this.shop[s.shop]; if (!o || o.sold) return `<div class="dt hint"><p>売り切れ</p></div>`;
      const T = MODS[o.id] || TRAITS[o.id], ok = this.chips >= o.price;
      const pair = this.inv.some(x => x.kind === o.kind && x.id === o.id && x.r === o.r && o.r < TOP);
      return `<div class="dt r${o.r}">${badgeHTML(o, "big")}<div class="dt-t">
        <p class="dt-n"><b>${T.name}</b><span class="dt-r">${RAR[o.r]}</span><span class="dt-g">${o.kind === "act" ? "アクティブ" : "パッシブ"} · ${T.g}${o.kind === "act" ? " · " + typeOf(o) : ""}</span></p>
        <p class="dt-d">${T.d(T.v[o.r], o.r)}</p>${pair ? `<p class="dt-s">買うと手持ちと合成できる</p>` : ""}
        <p class="dt-v">${valsOf(o).map((v, i) => `<span class="${i === o.r ? "on" : ""}">${RAR[i]} ${v}</span>`).join("")}</p>
      </div><div class="dt-bs"><button type="button" class="dt-b buy" data-do="buy" ${ok ? "" : "disabled"}>購入 ◆${o.price}</button></div></div>`;
    }
    const it = s && (s.uid != null ? this.item(s.uid) : s.slot != null ? this.item(this.slotsOf(s.kind)[s.slot]) : null);
    if (!s) return `<div class="dt hint"><p>${this.state === "supply" && this.spTab !== "build" ? "ショップのパネルをタップ → 効果を見て購入。手に入れたパネルは「編成」で並べる" : "パネルをタップすると効果が大きく出ます。光っている枠をタップで装着・入れ替え"}</p></div>`;
    if (!it) return `<div class="dt hint"><p>${s.kind === "act" ? "アクティブ" : "パッシブ"}枠 ${s.slot + 1} は空きです。下の所持から選んでください</p></div>`;
    const T = MODS[it.id] || TRAITS[it.id], vals = valsOf(it), on = this.equipped(it.uid);
    const ty = typeOf(it);
    const btns = [];
    if (!on) btns.push(`<button type="button" class="dt-b go" data-do="equip">装着</button>`);
    else btns.push(`<button type="button" class="dt-b" data-do="off">外す</button>`);
    if (this.mergeable(it)) btns.push(`<button type="button" class="dt-b mg" data-do="merge">合成 → ${RAR[it.r + 1]}</button>`);
    if (!on) btns.push(`<button type="button" class="dt-b sc" data-do="scrap">分解 +◆${SCRAP[it.r]}</button>`);
    return `<div class="dt r${it.r}">${badgeHTML(it, "big")}<div class="dt-t">
      <p class="dt-n"><b>${T.name}</b><span class="dt-r">${RAR[it.r]}</span><span class="dt-g">${T.g} · ${ty}</span></p>
      <p class="dt-d">${T.d(this.val(it), it.r)}</p>
      ${it.b ? `<p class="dt-s">${T.g}共鳴で値が ${it.b} 段上がっています</p>` : ""}
      ${ty === "条件" ? `<p class="dt-c">条件を満たすまで、右のパネルは発動しません</p>` : ""}
      <p class="dt-v">${vals.map((v, i) => `<span class="${i === it.r ? "on" : ""}">${RAR[i]} ${v}</span>`).join("")}</p>
      ${!on && s.uid != null ? `<p class="dt-c">光っている枠をタップでも装着できます</p>` : ""}
    </div><div class="dt-bs">${btns.join("")}</div></div>`;
  }
  /** put inventory panel uid into slot i of its row (the panel there goes back to the inventory) */
  place(uid, i) {
    const it = this.item(uid); if (!it) return;
    const S = this.slotsOf(it.kind);
    if (it.kind === "pas") { const dup = S.findIndex((u, j) => j !== i && u && this.item(u) && this.item(u).id === it.id); if (dup >= 0) S[dup] = null; }
    const j = S.indexOf(uid); if (j >= 0) S[j] = S[i]; S[i] = uid;
    this.flashSlot = { kind: it.kind, i };
    this.audio.gachaTick(2);
  }
  /** taps inside the build editor (supply + pause) */
  buildClick(e) {
    const s = this.sel;
    const tb = e.target.closest("[data-tab]");
    if (tb) { this.tab = tb.dataset.tab; if (s && s.uid != null) this.sel = null; this.audio.gachaTick(0); this.rerender(); return true; }
    const rlb = e.target.closest("[data-rl]");
    if (rlb) { const id = rlb.dataset.rl; this.sel = s && s.relic === id ? null : { relic: id }; this.audio.gachaTick(1); this.rerender(); return true; }
    const shp = e.target.closest("[data-shop]");
    if (shp) { const i = +shp.dataset.shop; this.sel = s && s.shop === i ? null : { shop: i }; this.audio.gachaTick(1); this.rerender(); return true; }
    if (e.target.closest("[data-reroll]")) { this.reroll(); return true; }
    const dob = e.target.closest("[data-do]");
    if (dob && s && s.shop != null) { if (dob.dataset.do === "buy") this.buy(s.shop); return true; }
    if (dob && s) {
      const it = s.uid != null ? this.item(s.uid) : this.item(this.slotsOf(s.kind)[s.slot]);
      if (!it) return true;
      const S = this.slotsOf(it.kind), act = dob.dataset.do;
      if (act === "equip") { let i = S.indexOf(null); if (it.kind === "pas") { const dup = S.findIndex(u => u && this.item(u) && this.item(u).id === it.id); if (dup >= 0) i = dup; } if (i < 0) { this.sel = { uid: it.uid, kind: it.kind }; this.banner("枠がいっぱい // 入れ替える枠をタップ"); this.rerender(); return true; } this.place(it.uid, i); this.sel = null; }
      else if (act === "off") { const j = S.indexOf(it.uid); if (j >= 0) S[j] = null; this.sel = null; this.tab = it.kind; this.audio.gachaTick(0); }
      else if (act === "scrap") { if (!this.equipped(it.uid)) { this.inv = this.inv.filter(x => x !== it); this.chips += SCRAP[it.r]; this.sel = null; this.audio.gachaTick(3); this.banner(`分解 // ${(MODS[it.id] || TRAITS[it.id]).name} → ◆+${SCRAP[it.r]}`); } }
      else if (act === "merge") { const n = this.merge(it.uid); this.sel = n ? { uid: n.uid, kind: n.kind } : null; if (n) { this.mergeFx = true; this.banner(`合成 // ${(MODS[n.id] || TRAITS[n.id]).name} → ${RAR[n.r]}`); } }
      this.recalc(); this.rerender(); return true;
    }
    const sl = e.target.closest("[data-slot]");
    if (sl) {
      const i = +sl.dataset.slot, kind = sl.dataset.k, S = this.slotsOf(kind);
      if (s && s.uid != null && s.kind === kind) { this.place(s.uid, i); this.sel = null; }
      else if (s && s.slot != null && s.kind === kind && s.slot !== i) { const t = S[i]; S[i] = S[s.slot]; S[s.slot] = t; this.flashSlot = { kind, i }; this.sel = null; this.audio.gachaTick(2); }
      else if (s && s.slot === i && s.kind === kind) this.sel = null;
      else { this.sel = { slot: i, kind }; this.tab = kind; this.audio.gachaTick(1); }
      this.recalc(); this.rerender(); return true;
    }
    const u = e.target.closest("[data-uid]");
    if (u) {
      const uid = +u.dataset.uid, it = this.item(uid);
      if (s && s.slot != null && it && it.kind === s.kind) { this.place(uid, s.slot); this.sel = null; this.recalc(); }
      else { this.sel = s && s.uid === uid ? null : it ? { uid, kind: it.kind } : null; this.audio.gachaTick(1); }
      this.rerender(); return true;
    }
    return false;
  }
  rerender() {
    const sc = this.el.overlay.querySelector(".sh-body"); const y = sc ? sc.scrollTop : 0;
    if (this.state === "supply") this.renderSupply(); else if (this.state === "pause") this.renderPause();
    const sc2 = this.el.overlay.querySelector(".sh-body"); if (sc2) sc2.scrollTop = y;
    if (this.mergeFx) { this.mergeFx = false; const d = this.el.overlay.querySelector(".dt"); if (d) d.classList.add("merged"); }
  }
  /** the sheet shared by supply and pause: header, scrolling body, fixed footer (details + the main button) */
  sheetHTML(kind, head, body, btn) {
    const fresh = this.sheetFresh ? " fresh" : ""; this.sheetFresh = false;
    const sn = this.synNew; this.synNew = null;
    const pop = sn ? `<div class="sy-pop${sn.lv === 2 ? " l2" : ""}"><b>${sn.mixed ? "混成" : sn.g + "共鳴 Lv" + sn.lv}</b><small>${sn.mixed ? "3 系統バラバラ ・ ステージクリアで CHIP +1" : `${sn.g}パネルの値が ${sn.lv} 段上がる`}</small></div>` : "";
    return `<div class="cd-sheet ${kind}${fresh}">${pop}<div class="sh-hd">${head}</div><div class="sh-body">${body}</div><div class="sh-ft">${this.detailHTML()}${btn}</div></div>`;
  }
  renderPause() {
    this.el.overlay.innerHTML = this.sheetHTML("pause",
      `<p class="sh-k">// PAUSED</p><p class="sh-t">一時停止 <small>${fmt(this.dist)} m — STAGE ${pad2(this.stageIdx + 1)} — 玉 ${this.balls_}</small></p>`,
      this.buildHTML(),
      `<button class="sh-go" data-act="resume" type="button">RESUME</button>`);
  }
  /* ---- SUPPLY: between stages. Gacha, merge, arrange. ---- */
  costs() { const k = 1 - this.pv("discount"); return [Math.max(1, Math.round(COST1 * k)), Math.max(1, Math.round(COST5 * k))]; }
  openSupply() {
    this.state = "supply"; this.sel = null; this.tab = "act"; this.sheetFresh = true;
    if (this.hasR("vault")) { const v = Math.min(5, Math.floor(this.chips / 10)); if (v) { this.chips += v; this.banner(`金庫 // 利息 ◆+${v}`); } }
    this.rerollN = 0; this.stockShop();
    this.spTab = this.chips >= Math.min(this.costs()[0], ...this.shop.map(o => o.price)) ? "get" : "build";
    this.audio.padChord(STAGES[this.stageIdx % STAGES.length].chord);
    this.el.overlay.hidden = false;
    this.renderSupply();
    if (this.autoPick) this.autoSupply();
  }
  renderSupply() {
    const [c1, c5] = this.costs();
    const gxOld = this.el.overlay.querySelector(".sp-gx");
    const keepGx = gxOld && !gxOld.hidden ? gxOld : null;
    const get = this.spTab !== "build";
    // 編成 tab gets a dot when something there wants attention: a merge, an empty slot with a spare panel
    const spare = (k) => this.inv.some(x => x.kind === k && !this.equipped(x.uid));
    const todo = this.inv.some(x => this.mergeable(x)) || (this.slots.includes(null) && spare("act")) || (this.pslots.includes(null) && spare("pas"));
    const gacha = `<div class="sp-gacha"><button type="button" class="sp-g" data-g="1" ${this.chips < c1 ? "disabled" : ""}><i class="sp-cap"></i><span>単発<b>◆${c1}</b></span></button><button type="button" class="sp-g x5" data-g="5" ${this.chips < c5 ? "disabled" : ""}><i class="sp-cap"></i><i class="sp-cap"></i><i class="sp-cap"></i><span>5 連<b>◆${c5}</b><small>SR 以上 1 枚確定</small></span></button></div>
       <p class="sp-pity">SSR 以上確定まで あと <b>${PITY - this.pity}</b> 回</p>`;
    this.el.overlay.innerHTML = this.sheetHTML("supply",
      `<div class="sp-top"><p class="sh-k">SUPPLY <span>STAGE ${pad2(this.stageIdx)} CLEAR</span></p><span class="sp-chip"><i>◆</i><b>${this.chips}</b><small>CHIP</small></span></div>
       <div class="sp-seg"><button type="button" data-sp-tab="get" class="${get ? "on" : ""}">入手<small>ガチャ・ショップ</small></button><button type="button" data-sp-tab="build" class="${get ? "" : "on"}">編成${todo ? `<i class="sp-dot"></i>` : ""}<small>装着・並べ替え・合成</small></button></div>`,
      get ? `<div class="sp-get"><div class="bd-sec gacha"><p class="bd-h"><b>ガチャ</b><span>ランダムに 1 枚 / 5 枚</span></p>${gacha}</div>${this.shopHTML()}${this.buildPeek()}</div>` : this.buildHTML(),
      `<button class="sh-go" data-sp="go" type="button">出発 ▶ STAGE ${pad2(this.stageIdx + 1)}</button>`) + `<div class="sp-gx" hidden></div>`;
    if (keepGx) { const nw = this.el.overlay.querySelector(".sp-gx"); nw.replaceWith(keepGx); }
  }
  /* ---- SHOP: 3 offers to buy outright (no UR), reroll gets dearer, scrap gives CHIP back ---- */
  shopPrice(r) { return Math.max(1, Math.round(SHOP_PRICE[r] * (1 - this.pv("discount")) * (this.hasR("vip") ? 0.7 : 1)) + (this.asc >= 2 ? 1 : 0)); }
  stockShop() {
    const luck = this.pv("luck") || 1, out = [];
    const eq = this.slotMods().concat(this.pslots.map(u => u && this.item(u)).filter(Boolean)).filter(x => x.r < 3);
    for (let k = 0; k < (this.hasR("oracle") ? 2 : 1) && eq.length; k++) { const b = eq.splice(Math.random() * eq.length | 0, 1)[0]; out.push({ kind: b.kind, id: b.id, r: b.r }); }   // merge bait
    while (out.length < 3) { const it = rollItem(Math.min(3, rollRarity(luck, false, false))); if (!out.some(o => o.kind === it.kind && o.id === it.id)) out.push(it); }
    this.shop = out.sort(() => Math.random() - 0.5).map(o => ({ ...o, price: this.shopPrice(o.r), sold: false }));
  }
  rerollCost() { return 2 + this.rerollN; }
  reroll() {
    const c = this.rerollCost(); if (this.chips < c) return;
    this.chips -= c; this.rerollN++; this.sel = null; this.stockShop(); this.audio.gachaRise(); this.shopFx = true; this.rerender();
  }
  buy(i) {
    const o = this.shop[i]; if (!o || o.sold || this.chips < o.price) return;
    this.chips -= o.price; o.sold = true;
    const it = this.addItem({ kind: o.kind, id: o.id, r: o.r });
    this.audio.gachaReveal(o.r);
    this.sel = { uid: it.uid, kind: it.kind }; this.tab = it.kind;
    this.banner(`購入 // ${RAR[o.r]} ${(MODS[o.id] || TRAITS[o.id]).name}${this.equipped(it.uid) ? " を装着" : " を所持に追加"}`);
    this.rerender();
  }
  /** 入手 tab: a one-line look at the current build, tap to go to 編成 */
  buildPeek() {
    const a = this.slots.map(u => u && this.item(u)), p = this.pslots.map(u => u && this.item(u));
    return `<button type="button" class="sp-peek" data-peek><span class="sp-pk-h">いまの編成</span><span class="sp-pk-b">${a.map(it => badgeHTML(it)).join(`<i class="sp-pk-a">▶</i>`)}<i class="sp-pk-s"></i>${p.map(it => badgeHTML(it)).join("")}</span><span class="sp-pk-go">編成へ ›</span></button>`;
  }
  shopHTML() {
    if (!this.shop) return "";
    const fx = this.shopFx ? " fx" : ""; this.shopFx = false;
    return `<div class="bd-sec shop${fx}"><p class="bd-h"><b>ショップ</b><span>タップで詳細 → 購入</span><button type="button" class="sh-rr" data-reroll ${this.chips < this.rerollCost() ? "disabled" : ""}>↻ 入れ替え ◆${this.rerollCost()}</button></p>
      <div class="shop-row">${this.shop.map((o, i) => o.sold ? `<div class="so sold"><span class="so-x">SOLD</span></div>`
        : `<button type="button" class="so r${o.r}${this.sel && this.sel.shop === i ? " sel" : ""}" data-shop="${i}">${badgeHTML(o)}<span class="so-t"><b>${(MODS[o.id] || TRAITS[o.id]).name}</b><small>${o.kind === "act" ? "アクティブ" : "パッシブ"} · ${(MODS[o.id] || TRAITS[o.id]).g}</small></span><span class="so-p${this.chips < o.price ? " no" : ""}">◆${o.price}</span>${this.inv.some(x => x.kind === o.kind && x.id === o.id && x.r === o.r && o.r < TOP) ? `<span class="pt-m">合成</span>` : ""}</button>`).join("")}</div></div>`;
  }
  pull(n) {
    const [c1, c5] = this.costs(), cost = n === 1 ? c1 : c5;
    if (this.chips < cost || this.state !== "supply" || this.pulling) return;
    this.chips -= cost; this.pulling = true; this.sel = null;
    const luck = this.pv("luck") || 1, res = [];
    for (let i = 0; i < n; i++) {
      this.pity++;
      let r = rollRarity(luck, this.pity >= PITY, n === 5 && i === n - 1 && !res.some(x => x.r >= 2));
      if (r >= 3) this.pity = 0;
      const it = rollItem(r);
      const had = this.inv.some(x => x.kind === it.kind && x.id === it.id);
      const pair = this.inv.some(x => x.kind === it.kind && x.id === it.id && x.r === it.r && it.r < TOP);
      it.note = pair ? "合成できる！" : had ? "" : "NEW";
      res.push(it); this.addItem(it);
    }
    const gx = this.el.overlay.querySelector(".sp-gx"); gx.hidden = false;
    const done = () => { this.pulling = false; gx.hidden = true; gx.innerHTML = ""; this.renderSupply(); };
    if (this.autoPick) { done(); return; }
    playGacha(gx, res, this.audio).then(done);
  }
  supplyClick(e) {
    if (this.pulling) return;
    const tb = e.target.closest("[data-sp-tab]");
    if (tb) { this.spTab = tb.dataset.spTab; this.sel = null; this.audio.gachaTick(0); this.renderSupply(); const b = this.el.overlay.querySelector(".sh-body"); if (b) b.scrollTop = 0; return; }
    if (e.target.closest("[data-peek]")) { this.spTab = "build"; this.sel = null; this.audio.gachaTick(0); this.renderSupply(); return; }
    const g = e.target.closest("[data-g]"); if (g) { this.pull(+g.dataset.g); return; }
    if (e.target.closest("[data-sp=go]")) { this.depart(); return; }
    this.buildClick(e);
  }
  depart() {
    if (this.state !== "supply") return;
    this.state = "play"; this.sel = null; this.synNew = null;
    this.charges.shield = 1; this.shieldT = 0;
    this.el.overlay.hidden = true; this.last = performance.now();
    const S = STAGES[this.stageIdx % STAGES.length], nm = NEW_MECH[this.stageIdx];
    if (nm) this.praise(`NEW // ${nm[0]}`, nm[1], "#ff2bd6", 3);
    else this.banner(`STAGE ${pad2(this.stageIdx + 1)} // ${S.jp} — ${THEME_NAME[S.theme] || S.id}`);
    this.renderBuildHUD(); this.renderHUD();
  }
  /** ?autopick: spend everything, merge everything, keep the rarest panels, go */
  autoSupply() {
    for (let k = 0; k < 30; k++) { const [c1, c5] = this.costs(); if (this.chips >= c5) this.pull(5); else if (this.chips >= c1) this.pull(1); else break; }
    for (let k = 0; k < 40; k++) { const m = this.inv.find(x => this.mergeable(x)); if (!m) break; this.merge(m.uid); }
    const acts = this.inv.filter(x => x.kind === "act").sort((a, b) => b.r - a.r);
    this.slots = this.slots.map((_, i) => acts[i] ? acts[i].uid : null);
    const best = {}; for (const x of this.inv) if (x.kind === "pas" && (!best[x.id] || best[x.id].r < x.r)) best[x.id] = x;
    const pas = Object.values(best).sort((a, b) => b.r - a.r);
    this.pslots = new Array(PSLOTS).fill(null).map((_, i) => pas[i] ? pas[i].uid : null);
    this.recalc();
    this.depart();
  }
  /** シールド / 保険: true if the hit was absorbed */
  guard() {
    if (this.pv("shield") && this.charges.shield > 0) {
      this.charges.shield = 0; this.shieldT = 0;
      this.banner(`シールドが防御 // ${Math.round(this.pv("shield"))} 秒で再充電`); this.renderBuildHUD(); this.renderHUD(); return true;
    }
    return false;
  }
  /** 紙一重 (once per stage), then 保険 */
  lastStand() {
    if (this.hasR("edge") && !this.edgeUsed) { this.edgeUsed = true; this.invuln = 1.5; this.banner("紙一重 // 致命の衝突を無効化"); this.audio.stage(); return true; }
    return this.revive();
  }
  revive() {
    const u = this.pslots.find(x => x && this.item(x) && this.item(x).id === "revive"); if (!u) return false;
    const n = this.pv("revive");
    this.inv = this.inv.filter(x => x.uid !== u); this.pslots = this.pslots.map(x => x === u ? null : x); this.recalc();
    this.balls_ = n; this.invuln = 2.0; this.banner(`保険発動 // 玉 ${n} で続行（保険パネルは消えた）`); this.audio.stage(); this.renderHUD();
    return true;
  }
  /* ---- BOSS: every 4th stage the run stops in front of an armoured structure. Hit its weak spots (they move
     after every hit) before the clock runs out. Beating it pays CHIP and a relic; running out of time rams you. ---- */
  startBoss() {
    const kind = this.bossN % 3, first = this.bossN === 0; this.bossN++;
    this.bossDone = this.stageIdx;
    // the arena is neutral ground: end any zone and keep the next one until after the gate
    if (this.zone || this.zonePlan) { this.zone = null; this.zonePlan = null; this.world.fogTarget = 210; this.gMul = 1; this.balls.g = 10.5; this.balls.wind = 0; this.zoneSpeed = 1; this.world.setMotes(null); this.world.setZoneMark(null); if (this.el.zone) this.el.zone.className = "cd-zone"; }
    this.nextZoneZ = Math.min(this.nextZoneZ, this.nextGate - 80);
    for (const o of this.glass.items) if (o.alive && o.g.position.z < this.camZ - 1) this.glass.kill(o);
    const z = this.camZ - 16, need = 2 + Math.floor(this.stageIdx / 4), tok = ++this.bossTok || (this.bossTok = 1);
    const parts = [], extra = [];
    const plate = (x, y, o) => {
      const p = this.glass.pane(x, y, z, o.w || 2.3, o.h || 2.1, Object.assign({ fort: true, crit: true, motion: "slide", amp: 0.8, freq: 0.6 }, o));
      if (!p) return; p.mesh.material = this.glass.bossMat; p.edges.material = this.glass.edgeBoss; p.follow = true; p.boss = true; p.bossTok = tok; p.bhp = need; p.bmax = need; this.glass.moveCrit(p);
      if (p.keys) for (const k of p.keys) { k.follow = true; extra.push(k); }
      parts.push(p);
    };
    const turret = (x, y) => { const t = this.glass.turret(x, y, z - 0.5, { rate: 2.8 }); if (t) { t.follow = true; extra.push(t); } };
    let name;
    if (kind === 0) { name = "要塞の壁"; plate(-3.3, CAM_Y + 0.8, { ph: 0 }); plate(0, CAM_Y + 2.2, { ph: 2.1 }); plate(3.3, CAM_Y + 0.8, { ph: 4.2 }); }
    else if (kind === 1) { name = "錠前の門"; plate(-2.9, CAM_Y + 0.6, { lock: 2, motion: "bobp", amp: 0.45, freq: 0.9, w: 1.9, h: 1.8 }); plate(2.9, CAM_Y + 0.6, { lock: 2, motion: "bobp", amp: 0.45, freq: 0.9, ph: 3, w: 1.9, h: 1.8 }); plate(0, CAM_Y + 3.0, { lock: 2, w: 1.9, h: 1.8, amp: 1.2, freq: 0.5 }); turret(-4.4, 5.6); }
    else { name = "砲台群"; plate(-2.0, CAM_Y + 0.9, { amp: 1.4, freq: 0.5 }); plate(2.0, CAM_Y + 2.6, { amp: 1.4, freq: 0.5, ph: 3.1 }); turret(-4.4, 1.2); turret(4.4, 1.2); turret(-4.4, 5.4); turret(4.4, 5.4); }
    const limit = (first ? 24 : 20) - (this.asc >= 3 ? 4 : 0);
    this.boss = { kind, name, tok, parts, extra, t: limit, max: limit, phase: 1, need };
    setTimeout(() => { if (this.boss) this.praise("弱点だけが効く", `当てると玉 +1・弱点が動く — 残り ${Math.ceil(this.boss.t)} 秒`, "#ff4b6e", 3); }, 1700);
    this.audio.boom(); this.shake = Math.max(this.shake, reduced ? 0.1 : 0.5);
    { const w = document.createElement("div"); w.className = "cd-warn"; w.innerHTML = `<i></i><b>WARNING</b><span>BOSS // ${name}</span><i></i>`; this.stage.querySelector(".cd-hud").appendChild(w); setTimeout(() => w.remove(), 2000); }
    this.bossUI();
  }
  bossAlive(p) { return p.alive && p.bossTok === this.boss.tok; }
  /** a weak-spot hit on a boss plate. Returns true while the plate still stands. */
  bossHit(it, hit) {
    it.bhp--;
    const p = it.g.position, x = p.x + (hit ? hit.lx : 0), y = p.y + (hit ? hit.ly : 0);
    this.balls_ += 1; this.fx.pop(x, y + 0.9, p.z, "+1", "big");   // accurate shots pay for themselves; spraying does not
    this.fx.flash(x, y, p.z, 0xffffff, 3, 0.12); this.fx.ring(x, y, p.z, 0xff4b6e, 0.2, 3, 0.35, 2);
    this.audio.clang(); this.audio.glass(0.6); this.post.hit(0.35); this.stopFor(0.05);
    this.addBreak(300, x, y, p.z, { pop: it.bhp > 0 ? `BREAK ${it.bmax - it.bhp}/${it.bmax}` : "", cls: "crit", od: 0.05, quiet: it.bhp <= 0 });
    if (it.bhp > 0) { this.glass.moveCrit(it); this.bossUI(); return true; }
    return false;
  }
  updateBoss(dt) {
    const B = this.boss;
    B.t -= dt;
    const alive = B.parts.filter(p => this.bossAlive(p));
    if (!alive.length) return this.endBoss(true);
    if (alive.length === 1 && B.phase === 1 && B.parts.length > 1) {   // last plate: faster, and two more turrets
      B.phase = 2; const p = alive[0]; p.freq *= 1.6; p.amp *= 1.35;
      for (const x of [-4.4, 4.4]) { const t = this.glass.turret(x, 3.2, p.z - 0.5, { rate: 3.2 }); if (t) { t.follow = true; B.extra.push(t); } }
      this.banner("PHASE 2 // 最後の 1 枚が暴れ出す"); this.audio.stage();
    }
    if (B.t <= 0) return this.endBoss(false);
    if ((this.bossUiT = (this.bossUiT || 0) - dt) <= 0) { this.bossUiT = 0.1; this.bossUI(); }
  }
  endBoss(win) {
    const B = this.boss; this.boss = null;
    for (const o of B.parts.concat(B.extra)) if (o.alive && (o.bossTok === B.tok || o.follow)) this.glass.kill(o);
    for (const o of this.glass.items) if (o.alive && o.kind === "orb") this.glass.kill(o);
    this.endBossUI();
    if (win) {
      const pts = 5000 * (this.stageIdx + 1); this.score += pts; this.chips += 10; this.bossKills++;
      if (this.stageIdx >= 7) this.bossDeep = true;
      this.praise("BOSS BREAK", `+${fmt(pts)} ◆+10 — レリックを 1 つ`, "#ffe08a", 5);
      this.audio.jackpot(); this.post.hit(0.9); this.shake = Math.max(this.shake, reduced ? 0.15 : 0.6);
      this.relicAt = this.time + 1.4;
    } else {
      this.post.hit(1, true); this.shake = reduced ? 0.25 : 1; this.crack(2); this.audio.hit();
      if (this.god) return;
      if (this.guard()) return;
      const dmg = this.hitDmg(2); this.balls_ = Math.max(0, this.balls_ - dmg); this.endCombo(true);
      this.banner(`時間切れ // ボスの体当たり −${dmg}`);
      if (this.balls_ <= 0 && !this.lastStand()) { this.die(); return; }
      this.renderHUD();
    }
  }
  bossUI() {
    const B = this.boss; if (!B) return;
    if (!this.bossEl) { this.bossEl = document.createElement("div"); this.bossEl.className = "cd-boss"; this.stage.querySelector(".cd-hud").appendChild(this.bossEl); }
    const pips = B.parts.map(p => { const on = this.bossAlive(p); return `<i class="${on ? "" : "x"}">${on ? Array.from({ length: p.bmax }, (_, k) => `<b class="${k < p.bhp ? "on" : ""}"></b>`).join("") : "✕"}</i>`; }).join("");
    const k = Math.max(0, B.t / B.max);
    this.bossEl.className = "cd-boss" + (B.t < 5 ? " hurry" : "") + (B.phase === 2 ? " p2" : "");
    this.bossEl.innerHTML = `<p class="cb-n">BOSS // ${B.name}<span>${Math.ceil(Math.max(0, B.t))}</span></p><div class="cb-t"><i style="width:${(k * 100).toFixed(1)}%"></i></div><div class="cb-p">${pips}</div>`;
  }
  endBossUI() { if (this.bossEl) { this.bossEl.remove(); this.bossEl = null; } }
  /* ---- RELIC pick after a boss ---- */
  relicOpen(id) { return !RELICS[id].lock || (this.meta && this.meta.relics && this.meta.relics.includes(id)); }
  offerRelics() {
    const pool = Object.keys(RELICS).filter(id => !this.hasR(id) && this.relicOpen(id));
    if (!pool.length) { this.chips += 10; this.banner("レリックは揃っている // ◆+10"); return; }
    const picks = []; while (picks.length < 3 && pool.length) picks.push(pool.splice(Math.random() * pool.length | 0, 1)[0]);
    this.relicChoices = picks; this.state = "pick";
    this.el.overlay.hidden = false;
    this.el.overlay.innerHTML = `<div class="cd-sheet pick relic fresh"><div class="sh-hd"><p class="sh-k">// BOSS BREAK — RELIC</p><p class="sh-t">レリックを 1 つ選ぶ</p></div>
      <div class="sh-body"><div class="pk-list">${picks.map((id, i) => `<button class="pk r4" type="button" data-relic="${i}"><span class="pk-n">${i + 1}</span>${relicCard(id)}</button>`).join("")}</div>
      <p class="pk-h">レリックは 1 ランに 1 種類ずつ。ずっと効く</p></div></div>`;
    this.el.overlay.querySelectorAll("[data-relic]").forEach(b => b.addEventListener("click", (e) => { e.stopPropagation(); this.pickRelic(+b.dataset.relic); }));
    this.audio.gachaReveal(3);
    if (this.autoPick) this.pickRelic(0);
  }
  pickRelic(i) {
    const id = this.relicChoices && this.relicChoices[i]; if (!id) return;
    this.relics.push(id); this.relicChoices = null;
    if (id === "fourth") this.slots.push(null);
    this.recalc();
    this.state = "play"; this.el.overlay.hidden = true; this.last = performance.now();
    this.banner(`RELIC // ${RELICS[id].name} — ${RELICS[id].d}`); this.audio.gachaUp(4);
    this.renderHUD();
  }
  /* ---- CORE: pick one of three panels (rarity R or better) ---- */
  offerPerks() {
    const luck = this.pv("luck") || 1;
    const picks = [0, 1, 2].map(() => rollItem(Math.max(1, rollRarity(luck, false, false))));
    this.pickChoices = picks;
    this.state = "pick";
    this.audio.padChord(STAGES[this.stageIdx % STAGES.length].chord);
    this.el.overlay.hidden = false;
    this.el.overlay.innerHTML = `<div class="cd-sheet pick fresh"><div class="sh-hd"><p class="sh-k">// CORE 取得</p><p class="sh-t">パネルを 1 枚選ぶ</p></div>
      <div class="sh-body"><div class="pk-list">${picks.map((p, i) => `<button class="pk r${p.r}" type="button" data-pick="${i}"><span class="pk-n">${i + 1}</span>${itemCard(p, this.inv.some(x => x.kind === p.kind && x.id === p.id && x.r === p.r) ? "合成できる！" : this.inv.some(x => x.kind === p.kind && x.id === p.id) ? "" : "NEW")}</button>`).join("")}</div>
      <p class="pk-h">${isTouch ? "タップで選択" : "クリック or 1 / 2 / 3 キー"}</p></div></div>`;
    this.el.overlay.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", (e) => { e.stopPropagation(); this.pick(+b.dataset.pick); }));
    if (this.autoPick) this.pick(Math.floor(Math.random() * picks.length));
  }
  pick(i) {
    if (this.relicChoices) return this.pickRelic(i);
    if (this.state !== "pick" || !this.pickChoices) return;
    const p = this.pickChoices[i]; if (!p) return;
    this.addItem(p);
    if (this.synNew) { const x = this.synNew; this.synNew = null; setTimeout(() => this.praise(x.mixed ? "混成" : `${x.g}共鳴 Lv${x.lv}`, x.mixed ? "ステージクリアで CHIP +1" : `${x.g}パネルの値が ${x.lv} 段上がる`, "#ffc63a", 2), 900); }
    this.pickChoices = null;
    this.state = "play";
    this.el.overlay.hidden = true;
    this.last = performance.now();
    this.audio.gachaReveal(p.r);
    const T = p.kind === "act" ? MODS[p.id] : TRAITS[p.id];
    this.banner(`${RAR[p.r]} ${T.name} // ${!this.equipped(p.uid) ? "所持に追加（一時停止で装着）" : T.d(T.v[p.r], p.r)}`);
    this.renderHUD();
  }
  banner(text) { const b = this.el.banner; b.textContent = text; this.pulse(b, "show"); }
  /** restart a CSS animation class. The reflow it needs is shared: one per frame (flushPulses), not one per call. */
  pulse(el, cls, ...drop) { el.classList.remove(cls, ...drop); (this._pulses || (this._pulses = new Map())).set(el, cls); }
  flushPulses() {
    const P = this._pulses; if (!P || !P.size) return;
    void this.stage.offsetWidth;
    for (const [el, cls] of P) el.classList.add(cls);
    P.clear();
  }
  renderHUD() {
    setText(this.el.score, fmt(this.dist));
    // score rolls up toward the real value (fast when far behind)
    if (this.scoreShown !== this.score) {
      const d = this.score - this.scoreShown;
      this.scoreShown = Math.abs(d) < 3 ? this.score : this.scoreShown + Math.ceil(d * 0.18);
      if (this.el.pts) setText(this.el.pts, fmt(this.scoreShown));
    }
    if (this.balls_ !== this.prevBalls) {
      // a throw costs 1 and should not look like damage: only gains and real losses (≥ 3) animate
      const d = this.balls_ - this.prevBalls;
      if (d > 0 || d <= -3) { const bx = this.el.ballsBox; this.pulse(bx, d > 0 ? "gain" : "loss", "gain", "loss"); }
      this.prevBalls = this.balls_;
    }
    const cb = this.el.combo;
    if (cb) {
      const on = this.combo >= 2;
      if (on) {
        cb.classList.remove("drop"); cb.classList.add("on");
        cb.classList.toggle("t2", this.combo >= 25 && this.combo < 50); cb.classList.toggle("t3", this.combo >= 50 && this.combo < 100); cb.classList.toggle("t4", this.combo >= 100);
        setText(this.el.comboN, this.combo);
        setText(this.el.comboX, "SCORE ×" + this.comboMult() * (this.odT > 0 ? 2 : 1));
        this.el.comboBar.style.transform = `scaleX(${Math.max(0, Math.min(1, this.comboT / COMBO_WINDOW)).toFixed(3)})`;
      } else if (cb.classList.contains("on")) cb.classList.remove("on");
    }
    if (this.el.odBar) { this.el.odBar.style.width = (this.od * 100).toFixed(1) + "%"; this.el.od.classList.toggle("full", this.od >= 0.999 && this.odT <= 0); }
    setText(this.el.balls, this.balls_);
    this.el.ballsBox.classList.toggle("low", this.balls_ <= 5);
    this.el.ballsBox.classList.toggle("zero", this.balls_ <= 0);
    const S = STAGES[this.stageIdx % STAGES.length];
    setText(this.el.wave, `STAGE ${pad2(this.stageIdx + 1)} // ${S.jp}`);
    setText(this.el.mult, "×" + this.multi);
    this.el.mult.classList.toggle("hot", this.multi > 1);
    const segs = this.el.streak.children;
    const inLevel = this.multi >= 3 ? 10 : this.streak % 10;
    for (let i = 0; i < segs.length; i++) segs[i].classList.toggle("on", i < inLevel);
    setText(this.el.glass, this.glassCount);
  }
  /** crack overlay: SVG polylines from a point near centre */
  crack(strength) {
    const c = this.el.crack; if (!c) return;
    const W = 100, H = 100, cx = 50 + (Math.random() - 0.5) * 20, cy = 50 + (Math.random() - 0.5) * 20;
    let paths = "";
    const n = 7 + Math.round(strength * 4);
    for (let i = 0; i < n; i++) {
      let a = (i / n) * Math.PI * 2 + Math.random() * 0.4, x = cx, y = cy, d = "M" + x.toFixed(1) + " " + y.toFixed(1);
      const len = 22 + Math.random() * 40 * strength;
      for (let s = 0; s < 5; s++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * len / 5; y += Math.sin(a) * len / 5; d += " L" + x.toFixed(1) + " " + y.toFixed(1); }
      paths += `<path d="${d}"/>`;
      if (Math.random() < 0.6) { // branch
        const bx = cx + Math.cos(a) * len * 0.4, by = cy + Math.sin(a) * len * 0.4;
        paths += `<path d="M${bx.toFixed(1)} ${by.toFixed(1)} l${(Math.cos(a + 1) * 9).toFixed(1)} ${(Math.sin(a + 1) * 9).toFixed(1)}"/>`;
      }
    }
    // rings
    paths += `<circle cx="${cx}" cy="${cy}" r="${(6 + strength * 3).toFixed(1)}"/><circle cx="${cx}" cy="${cy}" r="${(14 + strength * 6).toFixed(1)}" stroke-dasharray="4 7"/>`;
    c.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${paths}</svg>`;
    this.pulse(c, "show");
  }

  /* ---------- gameplay ---------- */
  throw(nx, ny) {
    if (this.state !== "play") return;
    if (this.throwT > 0) return;
    if (this.balls_ <= 0) { this.audio.tone(140, 0.08, 0.05, "square", 90); this.el.ballsBox.classList.remove("shake"); void this.el.ballsBox.offsetWidth; this.el.ballsBox.classList.add("shake"); return; }
    const od = this.odT > 0;
    this.throwT = od ? 0.045 : 0.09 * (this.pv("rapid") || 1);
    if (!od && !(Math.random() < this.pv("thrift"))) this.balls_ -= 1;
    // origin: low right of the camera (a hand); direction: through the tap point
    const cam = this.camera;
    this._o.set(0.32, -0.42, -0.5).applyQuaternion(cam.quaternion).add(cam.position);
    this._camV.copy(this._fwd).multiplyScalar(this.speed);
    const sp = 27;
    this.aimAt(nx, ny, sp);   // → this._d: the ball lands where you tapped (parallax + gravity + run speed solved)
    let n = this.multi;
    if (od) n = Math.max(n, 2) + 1;
    const mods = this.fireMods(), pdt = this.pv("quick") || 1;
    // one throw = one group: if none of its balls breaks anything, it's a MISS
    const grp = { left: 0, hit: false, od, cue: 0 };
    const add = (b) => { if (b) { if (!grp.left) this.leadBall = b; b.grp = grp; grp.left++; b.mods = mods.length ? mods : null; b.pdt = pdt; b.aimD = [this._d.x, this._d.y, this._d.z]; } };
    for (let i = 0; i < n; i++) {
      const d = this._v.copy(this._d);
      if (n > 1) { const a = (i - (n - 1) / 2) * 0.05; d.x += a; d.normalize(); }
      add(this.balls.throw(this._o, d, sp, this._camV));
    }
    this.stageThrows++;
    this.audio.throw();
    this.renderHUD();
  }
  enterLite() {
    this.lite = true; this.noPost = true;
    this.glass.useLite();
    if (this.world) this.world.lite = true;
    // hit flashes move to a DOM overlay (the CRT pass used to tint the frame)
    if (!this.flashEl) { this.flashEl = document.createElement("div"); this.flashEl.className = "cd-hitflash"; this.stage.querySelector(".cd-hud").prepend(this.flashEl); }
    const el = this.flashEl;
    this.post.hit = (strength, tint) => {
      if (reduced) strength *= 0.35;
      el.style.setProperty("--hf", Math.min(0.55, strength * 0.45).toFixed(2));
      el.classList.toggle("tint", !!tint);
      this.pulse(el, "go");
    };
  }
  /** Aim so the ball meets the thing under the tap: ray from the camera through the tap finds the target
      distance (first glass item hit, else 24 m); then solve the throw from the hand so that, with the run speed
      added and gravity pulling, the ball reaches that point. */
  aimAt(nx, ny, sp) {
    const cam = this.camera;
    if (!this._ray) { this._ray = new THREE.Raycaster(); this._ndc = new THREE.Vector2(); this._tgt = new THREE.Vector3(); this._vr = new THREE.Vector3(); this._aimList = []; }
    cam.updateMatrixWorld();
    this._ray.setFromCamera(this._ndc.set(nx, ny), cam);
    const L = this._aimList; L.length = 0;
    for (const it of this.glass.items) { if (it.alive && it.kind !== "metal" && it.kind !== "turret" && it.g.position.z < this.camZ - 1 && it.g.position.z > this.camZ - 60) L.push(it.mesh); }
    const hits = L.length ? this._ray.intersectObjects(L, false) : [];
    const D = hits.length ? Math.max(3, hits[0].distance) : 24;
    const T = this._tgt.copy(this._ray.ray.direction).multiplyScalar(D).add(this._ray.ray.origin);
    const g = this.balls.g, w = this.balls.wind || 0, P = this.prof;
    // integrate the panel timeline: K = ∫speed scale, Y = drop from gravity (both change when panels fire)
    const integ = (TT) => {
      let k = 1, gm = 1, u = 0, K = 0, Y = 0, tt = 0, pi = 0, hov = 0; const h = 0.01;
      TT = Math.min(TT, 6);   // never integrate past a ball's life (a hover/antigravity profile can push the estimate to infinity → frozen tab)
      while (tt < TT) {
        while (pi < P.length && P[pi].t <= tt) { const e = P[pi++]; if (e.k) { k *= e.k; u *= e.k; } if (e.gm != null) gm = e.gm; if (e.hover) hov = e.hover; }
        if (hov > 0) { hov -= h; if (hov <= 0) { k *= 1.3; u *= 1.3; } } else { u -= g * gm * h; Y += u * h; K += k * h; }
        tt += h;
      }
      return [Math.max(0.01, K), Y];
    };
    let t = D / (sp + this.speed);
    const v = this._vr;
    for (let k = 0; k < 5; k++) {
      const [K, Y] = integ(t);
      v.copy(T).sub(this._o); v.y -= Y; v.x -= 0.5 * w * t * t; v.divideScalar(K); v.sub(this._camV);
      t = Math.min(5, Math.max(0.05, t * v.length() / sp));
      if (!isFinite(t)) t = D / (sp + this.speed);
    }
    { const [K, Y] = integ(t); v.copy(T).sub(this._o); v.y -= Y; v.x -= 0.5 * w * t * t; v.divideScalar(K); v.sub(this._camV); }
    this._d.copy(v).normalize();
    if (!isFinite(this._d.x + this._d.y + this._d.z)) this._d.copy(this._ray.ray.direction);
  }
  /** test bot (?auto=aim): throw at the nearest worthwhile thing 6–28 m ahead */
  aimBot() {
    let best = null, bz = -1e9;
    for (const it of this.glass.items) {
      if (!it.alive || it.age < 0.3) continue;
      const ok = (it.kind === "pane" && (it.must || it.special) && !(it.locks > 0)) || (it.boss && !(it.locks > 0)) || it.kind === "crystal" || it.kind === "core";
      const dz = this.camZ - it.g.position.z;
      if (ok && dz > 6 && dz < 28 && it.g.position.z > bz) { bz = it.g.position.z; best = it; }
    }
    if (!best) return;
    this.camera.updateMatrixWorld();
    const v = (best.kind === "pane" && best.hasCrit ? (best.g.updateMatrixWorld(true), best.crit.getWorldPosition(this._v)) : this._v.copy(best.g.position)).project(this.camera);
    if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) this.throw(v.x, v.y);
  }
  /* ---------- v5: combo / score / overdrive / hit-stop (2026-12-10) ---------- */
  comboMult() { return Math.min(8, 1 + Math.floor(this.combo / 10)); }
  /** every break goes through here. base = points before multipliers; o.quiet skips the chime (chains chime once) */
  /** a ball expired; when its whole throw broke nothing, that's a MISS */
  ballDone(b) {
    const g = b.grp; if (!g) return; b.grp = null;
    g.left -= 1;
    if (g.left > 0 || g.hit || g.od || this.state !== "play") return;
    if (g.refund && Math.random() < g.refund) { this.balls_ += 1; this.fx.pop(b.p.x, b.p.y + 0.8, b.p.z, "保証 +1", ""); }
    this.misses++; this.stageMiss++; this.critChain = 0;
    this.fx.pop(b.p.x, b.p.y + 0.3, b.p.z, "MISS", "miss");
    this.audio.miss();
    if (this.combo >= 4) {
      const lost = Math.ceil(this.combo * (this.rk("calm") >= 0 ? this.pv("calm") : 0.5));
      this.combo -= lost;
      const c = this.el.combo; if (c) this.pulse(c, "halve");
      this.fx.pop(b.p.x, b.p.y - 0.2, b.p.z, `COMBO −${lost}`, "miss");
    }
    if (!this.missTold) { this.missTold = true; this.banner("MISS // 何も割れない一投はコンボ半減"); }
  }
  /** weak-spot hit: armour ignored, neighbours go too, balls back, a beat of slow motion */
  critHit(it, hit) {
    this.critChain++; this.crits++; if (this.critChain > this.bestCritChain) this.bestCritChain = this.critChain;
    const p = it.g.position, ch = this.critChain;
    this.addBreak(140, p.x, p.y, p.z, { x: (2 + Math.min(4, ch) * 0.5) * (this.pv("critscore") || 1), n: 3, pop: ch > 1 ? `CRITICAL ×${ch}` : "CRITICAL", cls: "crit", od: 0.07, quiet: true });
    const give = 1 + Math.min(3, Math.floor(ch / 3)) + this.pv("critballs");
    this.gainChip(1 + (Math.random() < this.pv("critchip") ? 1 : 0), p.x, p.y, p.z);
    this.balls_ += give; this.fx.pop(p.x, p.y + 1.0, p.z, `+${give}`, "big");
    this.audio.crit(ch); this.audio.ballAdd();
    this.stopFor(0.11); this.post.hit(0.45, true); this.shake = Math.max(this.shake || 0, reduced ? 0.05 : 0.25);
    this.critSlow = 0.35 * (this.pv("critslow") || 1); this.critSlow0 = this.critSlow;
    this.fx.ring(p.x, p.y, p.z, 0xff2bd6, 0.3, 5, 0.5, 2); this.fx.ring(p.x, p.y, p.z, 0xffffff, 0.2, 3, 0.35, 2);
    const pal = this.world.pal;
    for (const o of this.glass.items) {   // shatter wave: neighbours within 2.8 m
      if (!o.alive || o === it || (o.kind !== "pane" && o.kind !== "cube" && o.kind !== "crystal") || o.fort || o.locks > 0) continue;
      const dx = o.g.position.x - p.x, dy = o.g.position.y - p.y, dz = o.g.position.z - p.z;
      if (dx * dx + dy * dy + dz * dz < 7.8 * Math.pow(this.pv("critwave") || 1, 2)) this.sweep(o);
    }
    const every = this.pv("critchain") || 5;
    if (ch > 0 && ch % every === 0) { this.balls_ += 5; this.praise(ch >= 15 ? "DEADEYE" : ch >= 10 ? "MARKSMAN" : "SNIPER", `ノーミスで CRITICAL ${ch} 回 — 玉 +5`, "#ff2bd6", Math.min(5, 2 + ch / 5)); }
  }
  addBreak(base, x, y, z, o) {
    o = o || {};
    this.combo += o.n != null ? o.n : 1;
    this.comboT = COMBO_WINDOW + this.pv("afterglow") + (this.odT > 0 ? 0.6 : 0);
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const pts = Math.round(base * this.comboMult() * (this.odT > 0 ? 2 : 1) * (o.x || 1));
    this.score += pts;
    if (o.pop) this.fx.pop(x, y + 0.4, z, o.pop === true ? "+" + fmt(pts) : o.pop, o.cls || "");
    if (this.odT <= 0) {
      this.od = Math.min(1, this.od + (o.od != null ? o.od : 0.028) * (1 + Math.min(1.5, this.combo * 0.012)) * (this.pv("overcharge") || 1));
      if (this.od >= 1) this.startOD();
    }
    if (!o.quiet) this.audio.chime(this.combo, this.odT > 0);
    const n = this.el.comboN; if (n) this.pulse(n, "kick");
    // milestones: NICE → GREAT → … then every +100 past the table
    const ms = MILESTONES[Math.min(this.msIdx, MILESTONES.length - 1)];
    const need = this.msIdx < MILESTONES.length ? ms[0] : MILESTONES[MILESTONES.length - 1][0] + 100 * (this.msIdx - MILESTONES.length + 1);
    if (this.combo >= need) {
      this.msIdx += 1;
      this.balls_ += ms[2]; this.audio.ballAdd();
      this.praise(ms[1], `${need} COMBO — 玉 +${ms[2]}`, ms[3], Math.min(5, this.msIdx));
      this.stopFor(0.07);
    }
  }
  endCombo(hit) {
    if (this.combo <= 0) return;
    if (hit) this.audio.comboLost(this.combo);
    const c = this.el.combo; if (c && this.combo >= 3) { c.classList.add("drop"); }
    this.combo = 0; this.comboT = 0; this.msIdx = 0;
  }
  praise(text, sub, color, level) {
    const el = this.el.praise; if (!el) return;
    el.innerHTML = `<b>${text}</b><small>${sub}</small>`; el.style.setProperty("--pc", color);
    this.pulse(el, "show");
    this.audio.praise(level || 1);
    this.post.hit(0.35);
  }
  /** freeze the sim for a beat (capped so chains don't stall the run) */
  stopFor(sec) { if (reduced) return; this.hitStop = Math.min(0.12, Math.max(this.hitStop, sec)); }
  startOD() {
    this.odMax = OD_TIME + (this.rk("overcharge") + 1);
    this.odT = this.odMax; this.od = 1;
    this.stage.classList.add("od"); this.stage.classList.remove("ending");
    this.audio.odStart(); this.audio.setMusic(3);
    this.praise("OVERDRIVE", "玉が減らない・全弾貫通・スコア ×2", "#ff2bd6", 5);
    this.post.hit(1); this.stopFor(0.12); this.shake = Math.max(this.shake, reduced ? 0.1 : 0.4);
    this.fx.ring(this.camPos.x, this.camPos.y, this.camZ - 3, 0xff2bd6, 0.5, 9, 0.7, 2);
  }
  endOD() {
    this.odT = 0; this.od = 0;
    this.stage.classList.remove("od", "ending");
    this.audio.odEnd(); this.banner("OVERDRIVE 終了");
  }
  /** credit one item swept up by a chain (bomb, shock, shards, resonance): rewards + combo, no per-item chime */
  chainReward(o) {
    const p = o.g.position, x = p.x, y = p.y, z = p.z;
    if (o.kind === "pane") { this.glassCount++; this.stats.kills++; this.tallyGlass(); if (o.special === "gold") this.jackpot(o); if (o.special === "key") this.keyBroken(o); this.addBreak(80, x, y, z, { quiet: true }); }
    else if (o.kind === "crystal") { const cg = 3 + this.pv("crystal"); this.crystals++; this.streak++; this.balls_ += cg; this.fx.pop(x, y + 0.8, z, "+" + cg, "big"); this.addBreak(150, x, y, z, { quiet: true, od: 0.05 }); }
    else if (o.kind === "cube") { this.glassCount++; this.stats.kills++; this.balls_ += 1; this.addBreak(60, x, y, z, { quiet: true }); }
    else if (o.kind === "orb") { this.addBreak(40, x, y, z, { quiet: true }); }
  }
  /** red pane: everything breakable within 5.5 m goes, other bombs go off in turn */
  detonate(it) {
    const p = it.g.position, px = p.x, py = p.y, pz = p.z, pal = this.world.pal;
    this.fx.explode(px, py, pz, 0xff4a2a, 1.6, true);
    this.fx.ring(px, py, pz, 0xffb84a, 0.4, 11, 0.6, 2);
    this.fx.flash(px, py, pz, 0xffffff, 6, 0.18);
    this.audio.boom(); this.post.hit(0.9); this.shake = Math.max(this.shake, reduced ? 0.15 : 0.55); this.stopFor(0.09);
    const caught = [];
    for (const o of this.glass.items) {
      if (!o.alive || o === it || !(o.kind === "pane" || o.kind === "crystal" || o.kind === "cube" || o.kind === "orb")) continue;
      const dx = o.g.position.x - px, dy = o.g.position.y - py, dz = o.g.position.z - pz;
      if (dx * dx + dy * dy + dz * dz < (this.hasR("chain") ? 77 : 30)) caught.push(o);
    }
    let n = 0;
    for (const o of caught) {
      if (!o.alive) continue;
      const bomb = o.kind === "pane" && o.special === "bomb";
      this.glass.shatter(o, null, pal, this.world); this.chainReward(o); n++;
      if (bomb) n += this.detonate(o);
    }
    if (n) { this.fx.pop(px, py + 1, pz, `BOOM ×${n + 1}`, "boom"); this.audio.chime(this.combo, this.odT > 0); }
    return n;
  }
  jackpot(it) {
    const p = it.g.position;
    const jb = 8 + this.pv("goldrush"); this.balls_ += jb; this.audio.jackpot(); this.audio.ballAdd(); this.gainChip(1);
    this.fx.explode(p.x, p.y, p.z, 0xffd36a, 1.3, true);
    this.fx.ring(p.x, p.y, p.z, 0xffe08a, 0.3, 7, 0.6, 2);
    this.fx.pop(p.x, p.y + 1.1, p.z, `JACKPOT +${jb}`, "jack");
    this.score += 1000 * this.comboMult();
    this.stopFor(0.08); this.post.hit(0.5);
  }

  coreHit(it) {
    const p = it.g.position;
    this.fx.explode(p.x, p.y, p.z, 0xffb84a, 0.8, true);
    this.fx.ring(p.x, p.y, p.z, 0xffe2a8, 0.3, 6, 0.6, 2);
    this.fx.pop(p.x, p.y + 0.8, p.z, "CORE", "big");
    this.glass.kill(it);
    this.addBreak(500, p.x, p.y, p.z, { od: 0.12 }); this.stopFor(0.1);
    this.audio.multi(3); this.audio.stage();
    this.post.hit(0.5);
    this.offerPerks();
  }
  turretFire(t) {
    if (this.state !== "play") return;
    // lead the camera: where will it be when the orb arrives?
    const sp = 15 + this.stageIdx * 0.8;
    const dz = this.camPos.z - t.g.position.z; const dist = Math.hypot(this.camPos.x - t.g.position.x, this.camPos.y - t.g.position.y, dz);
    const tt = dist / (sp + this.speed * 0.4);
    const tz = this.camZ - this.speed * tt * 0.9, tx = this.path.x(tz) + (Math.random() - 0.5) * 0.6, ty = CAM_Y + (Math.random() - 0.5) * 0.4;
    const dx = tx - t.g.position.x, dy = ty - t.g.position.y, dzz = tz - t.g.position.z; const L = Math.hypot(dx, dy, dzz) || 1;
    this.glass.orb(t.g.position.x, t.g.position.y, t.g.position.z, dx / L * sp, dy / L * sp, dzz / L * sp);
    this.audio.throw();
    this.fx.flash(t.g.position.x, t.g.position.y, t.g.position.z, this.world.pal.primary.getHex(), 1.2, 0.1);
  }
  /* zones: fog / dark / low-g / high-g / wind / boost stretches from stage 2.
     Each is planned ZONE_WARN m ahead: the floor gets marked, the HUD chip counts down, and wind
     shows its direction + speed before it starts and the whole time it blows. */
  zoneInfo(kind) {
    return {
      fog: ["視界不良", "見えてから投げるしかない"], dark: ["暗黒", "光る辺だけが頼り"],
      lowg: ["低重力", "玉が落ちない"], highg: ["高重力", "玉がすぐ落ちる。上を狙え"],
      wind: ["横風", "玉が横に流される"], boost: ["加速", "反応で撃て"],
    }[kind];
  }
  updateZones() {
    const Z = this.el.zone;
    if (this.zone) {
      if (this.camZ < this.zone.z1) { // leave
        this.zone = null; this.world.fogTarget = 210; this.gMul = 1; this.balls.g = 10.5 * 1; this.balls.wind = 0; this.zoneSpeed = 1; this.world.setMotes(null); this.world.setZoneMark(null);
        this.banner("区画を抜けた");
      } else this.renderZone(this.zone, false);
      if (!this.zone && Z) Z.className = "cd-zone";
      return;
    }
    // plan the next zone ahead of time
    if (!this.zonePlan && this.stageIdx >= 1 && this.camZ < this.nextZoneZ + ZONE_WARN) {
      const kinds = ["fog", "lowg", "highg", "wind", "boost", "dark", "wind"]; const kind = this.forceZone || kinds[Math.floor(Math.random() * kinds.length)];
      const len = 80 + Math.random() * 60;
      const z0 = Math.min(this.nextZoneZ, this.camZ - ZONE_WARN);
      const wind = kind === "wind" ? (Math.random() < 0.5 ? -1 : 1) * Math.min(11, 5 + this.stageIdx * 0.6 + Math.random() * 1.5) : 0;
      this.zonePlan = { kind, z0, z1: z0 - len, wind };
      this.world.setZoneMark(this.zonePlan);
      const [name] = this.zoneInfo(kind);
      this.banner(kind === "wind" ? `${wind < 0 ? "◀◀" : "▶▶"} 横風接近 // ${Math.abs(wind).toFixed(1)} m/s` : `${name}区画 接近`);
      this.audio.warn(kind === "wind");
    }
    const P = this.zonePlan;
    if (!P) return;
    if (this.camZ > P.z0) { this.renderZone(P, true); return; }
    // enter
    this.zone = P; this.zonePlan = null;
    this.nextZoneZ = P.z1 - 130 - Math.random() * 120;
    const kind = P.kind, [name, sub] = this.zoneInfo(kind);
    if (kind === "fog") this.world.fogTarget = 58;
    if (kind === "dark") this.world.fogTarget = 34;
    if (kind === "lowg") { this.gMul = 0.3; this.balls.g = 10.5 * 0.3 * 1; this.world.setMotes("lowg"); }
    if (kind === "highg") { this.gMul = 2.1; this.balls.g = 10.5 * 2.1 * 1; this.world.setMotes("highg"); }
    if (kind === "wind") { this.balls.wind = P.wind; this.world.setMotes("wind", P.wind * 1.1); }
    if (kind === "boost") { this.zoneSpeed = 1.35; this.world.setMotes("boost"); }
    this.banner(kind === "wind" ? `横風 // ${P.wind < 0 ? "◀◀ 左へ" : "右へ ▶▶"} ${Math.abs(P.wind).toFixed(1)} m/s` : `${name}区画 // ${sub}`);
    this.audio.stage();
    this.renderZone(P, false);
  }
  /** HUD chip: name, arrow + m/s + strength bar for wind, and metres to go (warning) or left (active) */
  renderZone(P, warn) {
    const Z = this.el.zone; if (!Z) return;
    const [name] = this.zoneInfo(P.kind);
    const m = Math.max(0, Math.round(warn ? this.camZ - P.z0 : this.camZ - P.z1));
    const key = `${P.kind}|${warn}|${m}`;
    if (Z._key === key) return; Z._key = key;
    const cls = `cd-zone on k-${P.kind}${warn ? " warn" : ""}${warn && m < 25 ? " soon" : ""}${P.wind < 0 ? " left" : ""}`;
    if (Z.className !== cls) Z.className = cls;
    if (!Z._built) { Z.innerHTML = `<span class="zk"></span><span class="zw"><i class="za"></i><b class="zv"></b><i class="zbar"><i></i></i></span><span class="zm"></span>`; Z._built = true; }
    Z.querySelector(".zk").textContent = warn ? `${name}区画まで` : `${name}区画`;
    const isWind = P.kind === "wind";
    Z.querySelector(".zw").hidden = !isWind;
    if (isWind) {
      Z.querySelector(".za").textContent = P.wind < 0 ? "◀◀◀" : "▶▶▶";
      Z.querySelector(".zv").innerHTML = `${Math.abs(P.wind).toFixed(1)}<small>m/s</small>`;
      Z.querySelector(".zbar i").style.width = `${Math.min(100, Math.abs(P.wind) / 11 * 100)}%`;
    }
    Z.querySelector(".zm").textContent = warn ? `${m} m` : `残り ${m} m`;
  }
  /** per-stage look for the DOM UI: accent + theme skin */
  applyTheme(S) {
    this.stage.style.setProperty("--cd-accent", "#" + new THREE.Color(S.primary).getHexString());
    this.stage.dataset.theme = S.theme || "cyber";
    if (this.audio) this.audio.hum(S.theme === "back" && this.state === "play");
  }
  tallyGlass() {
    const need = this.pv("collector"); if (!need) return;
    this.collectN += 1;
    if (this.collectN >= need) { this.collectN = 0; this.balls_ += 1; this.audio.ballAdd(); }
  }
  orbHit() {
    if (this.odT > 0) { this.audio.cube(); this.post.hit(0.3); return; }   // overdrive shrugs orbs off
    this.audio.hit(); this.post.hit(0.7, true); this.shake = reduced ? 0.15 : 0.5; this.crack(0.8);
    if (this.god) return;
    if (this.guard()) return;
    if (this.balls_ <= 0) { if (this.lastStand()) return; this.die(); return; }
    const od = Math.max(1, Math.round((5 + Math.min(8, this.stageIdx) - Math.floor(this.pv("cushion") / 2)) * (this.hasR("glassh") ? 0.5 : 1)));
    this.balls_ = Math.max(0, this.balls_ - od); this.streak = 0; this.multi = 1; this.endCombo(true);
    this.banner(`被弾 −${od} // 残り ${this.balls_}`);
    this.renderHUD();
  }
  /** balls lost when an unbroken pane reaches you: grows with the stage */
  hitDmg(mul) { return Math.max(1, Math.round((Math.round(8 + Math.min(12, this.stageIdx * 1.5) + (this.asc >= 1 ? 2 : 0)) * (mul || 1) - this.pv("cushion")) * (this.hasR("glassh") ? 0.5 : 1))); }
  hitCamera(it, hit) {
    // passing through unbroken glass
    const bomb = it.special === "bomb", gold = it.special === "gold";
    this.glass.shatter(it, hit, this.world.pal, this.world);
    this.glassCount++; this.stats.kills++;
    if (this.odT > 0) {   // overdrive: you are the ball
      this.audio.glass(1); this.post.hit(0.5); this.shake = Math.max(this.shake, reduced ? 0.1 : 0.35);
      this.addBreak(120, this.camPos.x, this.camPos.y + 0.3, this.camZ - 2, { pop: "BREAKTHROUGH", cls: "close" });
      if (bomb) this.detonate(it); if (gold) this.jackpot(it);
      return;
    }
    this.audio.glass(1); this.audio.hit();
    this.post.hit(1, true); this.shake = reduced ? 0.25 : 0.9;
    this.crack(1 + Math.random());
    if (this.god) { this.renderHUD(); return; }
    if (this.guard()) return;
    if (this.balls_ <= 0) { if (this.lastStand()) return; this.die(); return; }
    const dmg = this.hitDmg();
    this.balls_ = Math.max(0, this.balls_ - dmg);
    this.streak = 0; this.multi = 1; this.endCombo(true);
    if (bomb) this.detonate(it);
    this.banner(`−${dmg} // 残り ${this.balls_}`);
    this.renderHUD();
  }
  breakGlass(it, hit, b) {
    const pal = this.world.pal;
    if (it.kind === "pane") {
      const crit = this.glass.isCrit(it, hit, (b ? b.critMul : 1) * (this.pv("critsize") || 1));
      // BOSS plate: keys first, then weak-spot hits (drill and OVERDRIVE count too)
      if (it.boss) {
        if (it.locks > 0) { this.deflect(it, hit, b); return; }
        const dmg = crit || this.odT > 0 || (b && b.drill > 0 && b.drill-- > 0);
        if (!dmg) { this.deflect(it, hit, b); return; }
        if (b && b.grp) b.grp.hit = true;
        if (this.bossHit(it, hit)) { if (b) { this.onBallBreak(b, it, it.g.position.x, it.g.position.y, it.g.position.z); b.v.z = -b.v.z * 0.3; b.p.copy(b.pp); } return; }
      }
      // FORTRESS (weak spot only) and LOCK (keys first): anything else bounces off and counts for nothing
      else if ((it.fort && !crit) || it.locks > 0) {
        const drill = b && b.drill > 0;
        if (this.odT > 0) {}
        else if (drill) b.drill--;
        else if (it.fort && this.pv("armor") && ++it.fh >= this.pv("armor")) {}
        else { this.deflect(it, hit, b); return; }
      }
      if (b && b.grp) b.grp.hit = true;
      const bp = b && b.pierce > 0;
      const pierce = bp || this.odT > 0 || crit;
      if (bp && !crit && this.odT <= 0) b.pierce--;
      if (!pierce && this.glass.crackLayer(it, hit, pal)) { this.audio.crack(); if (b) b.v.multiplyScalar(0.55); this.addBreak(20, 0, 0, 0, { quiet: true, n: 0 }); return; }
      const special = it.special;
      this.glass.shatter(it, hit, pal, this.world);
      this.glassCount++; this.stats.kills++;
      const area = it.w * it.h;
      this.audio.glass(Math.min(1, area / 10));
      this.post.hit(0.18 + (it.must ? 0.12 : 0));
      if (b) { b.broke += 1; b.v.multiplyScalar(pierce ? 0.98 : 0.82); }
      const px = it.g.position.x, py = it.g.position.y, pz = it.g.position.z;
      // CLOSE!: a must pane taken at the last moment pays double
      const close = it.must && this.camZ - pz < 4.5;
      const bm = b ? b.smul : 1;
      this.addBreak(Math.round(60 + area * 12) * (it.armor || it.fort ? 2 : 1), px, py, pz, close ? { x: 2 * bm, n: 2, pop: "CLOSE!", cls: "close" } : { x: bm, pop: this.combo >= 9 });
      if (close && this.pv("closecall")) this.balls_ += this.pv("closecall");
      if (it.must || area > 6) this.stopFor(close ? 0.075 : 0.045);
      if (special === "gold") this.jackpot(it);
      if (special === "bomb") this.detonate(it);
      if (special === "key") this.keyBroken(it);
      if (it.fort && crit) this.fx.pop(px, py - 0.4, pz, "BREACH", "crit");
      if (crit) this.critHit(it, hit);
      this.tallyGlass();
      this.onBallBreak(b, it, px, py, pz);
    } else if (it.kind === "crystal") {
      if (b && b.grp) b.grp.hit = true;
      this.glass.shatter(it, null, pal, this.world);
      this.crystals++; this.streak++;
      const cg = 3 + this.pv("crystal");
      this.balls_ += cg;
      this.addBreak(150, it.g.position.x, it.g.position.y, it.g.position.z, { od: 0.05, x: b ? b.smul : 1 });
      const before = this.multi;
      this.multi = this.streak >= 20 ? 3 : (this.streak >= 10 ? 2 : 1);
      if (this.pv("resonance")) {   // neighbours ring too
        const px = it.g.position.x, py = it.g.position.y, pz = it.g.position.z, R = this.pv("resonance");
        for (const o of this.glass.items) {
          if (!o.alive || o.kind !== "crystal" || o === it) continue;
          const dx = o.g.position.x - px, dy = o.g.position.y - py, dz = o.g.position.z - pz;
          if (dx * dx + dy * dy + dz * dz < R * R) this.sweep(o);
        }
      }
      this.audio.crystal(this.streak);
      this.fx.pop(it.g.position.x, it.g.position.y + 0.8, it.g.position.z, "+" + cg, "big");
      if (this.multi > before) { this.audio.multi(this.multi); this.banner(`MULTI ×${this.multi} // 玉が ${this.multi} 個ずつ飛ぶ`); }
      if (b) b.v.multiplyScalar(0.7);
      this.onBallBreak(b, it, it.g.position.x, it.g.position.y, it.g.position.z);
    } else if (it.kind === "orb") {
      if (b && b.grp) b.grp.hit = true;
      this.glass.shatter(it, null, pal, this.world);
      this.audio.cube(); this.fx.pop(it.g.position.x, it.g.position.y + 0.5, it.g.position.z, "迎撃", "");
      this.addBreak(40, 0, 0, 0, {});
      if (b) b.v.multiplyScalar(0.7);
    } else {
      if (b && b.grp) b.grp.hit = true;
      this.glass.shatter(it, null, pal, this.world);
      this.glassCount++; this.stats.kills++;
      this.balls_ += 1;
      this.audio.cube();
      this.fx.pop(it.g.position.x, it.g.position.y + 0.6, it.g.position.z, "+1", "");
      this.addBreak(60, 0, 0, 0, { x: b ? b.smul : 1 });
      if (b) b.v.multiplyScalar(0.75);
      this.onBallBreak(b, it, it.g.position.x, it.g.position.y, it.g.position.z);
    }
    this.renderHUD();
  }
  /** a ball bounced off a fortress / locked pane: no break, no credit */
  deflect(it, hit, b) {
    if (b) { b.v.z = -b.v.z * 0.3; b.v.x *= 0.5; b.p.copy(b.pp); }
    this.audio.clang();
    const p = it.g.position;
    this.fx.glints(p.x + (hit ? hit.lx : 0), p.y + (hit ? hit.ly : 0), p.z, 0xffffff, 6);
    if (this.time - this.lastDeflect > 0.5) { this.lastDeflect = this.time; this.fx.pop(p.x + (hit ? hit.lx : 0), p.y + (hit ? hit.ly : 0) + 0.4, p.z, it.locks > 0 ? "LOCKED" : "ARMOR", "miss"); }
    if (it.fort && !this.toldFort) { this.toldFort = true; this.banner("要塞板 // 中心は効かない。光る弱点を狙う"); }
    if (it.locks > 0 && !this.toldLock) { this.toldLock = true; this.banner("錠前板 // 角のピンクの鍵を撃つと開く"); }
  }
  keyBroken(k) {
    const P = k.lockOf; k.lockOf = null; if (!P || !P.alive) return;
    P.locks = Math.max(0, P.locks - 1);
    const p = P.g.position;
    if (P.locks > 0) { this.fx.pop(p.x, p.y + 0.5, p.z, `あと ${P.locks}`, "crit"); this.audio.crit(1); return; }
    this.glass.shatter(P, null, this.world.pal, this.world); this.glassCount++; this.stats.kills++;
    this.addBreak(300, p.x, p.y, p.z, { x: 2, n: 3, pop: "UNLOCK!", cls: "crit", od: 0.1 });
    this.audio.crit(2); this.stopFor(0.08); this.post.hit(0.4, true);
    this.fx.ring(p.x, p.y, p.z, 0xff2bd6, 0.3, 6, 0.5, 2);
    this.gainChip(1, p.x, p.y, p.z);
  }
  /** swept up by an effect (blast, shock, zap, crit wave …): breaks + rewards, no ball credit */
  sweep(o) {
    if (!o.alive) return;
    if (o.kind === "pane" && (o.fort || o.locks > 0)) return;
    const bomb = o.kind === "pane" && o.special === "bomb";
    this.glass.shatter(o, null, this.world.pal, this.world); this.chainReward(o);
    if (bomb) this.detonate(o);
  }
  near(x, y, z, R, fn, kinds) {
    const R2 = R * R, out = [];
    for (const o of this.glass.items) {
      if (!o.alive || !kinds.includes(o.kind)) continue;
      const dx = o.g.position.x - x, dy = o.g.position.y - y, dz = o.g.position.z - z;
      if (dx * dx + dy * dy + dz * dz < R2) out.push(o);
    }
    for (const o of out) fn(o);
    return out.length;
  }
  /* ---------- ACTIVE panels ---------- */
  runPanels() {
    for (const b of this.balls.items) {
      if (!b.alive || !b.mods) continue;
      // a conditional panel holds the chain; once its condition is met the next one fires at once
      if (b.waitF) { if (b[b.waitF] > 0) continue; b.waitF = null; b.nt = b.t; }
      let guard = 0;
      while (b.alive && b.si < b.mods.length && b.t >= b.nt && guard++ < 10) {
        const m = b.mods[b.si++];
        this.firePanel(b, m);
        this.panelCue(b, m);
        const cm = m.id === "echo" ? b.last : m, c = cm && MODS[cm.id].c;
        if (c && b[c] > 0) { b.waitF = c; break; }
        if (m.id === "rush") b.nt = b.t;
        else if (b.rushN > 0) { b.rushN--; b.nt = b.t; }
        else b.nt = b.t + PANEL_DT * b.pdt;
      }
    }
    const L = this.leadBall;
    this.hudProgress(L && L.alive && L.mods ? L : null);
  }
  /** show each panel firing once per throw: its icon + name pops at the ball */
  panelCue(b, m) {
    const g = b.grp; if (!g) return;
    const bit = 1 << Math.min(30, b.si - 1 + (b.loopLeft >= 0 ? 8 : 0));
    if (g.cue & bit) return; g.cue |= bit;
    const T = MODS[m.id];
    this.fx.pop(b.p.x, b.p.y + 0.45, b.p.z, `${T.icon} ${T.name}`, "panel r" + m.r);
  }
  /** split b into n directions; offsets(i) → [dx, dy] added to the unit direction. b itself becomes the first. */
  fanOut(b, n, offsets, scMul) {
    const sp = b.v.length(); if (sp < 0.01) return;
    // pool full: leave the ball alone (otherwise looping chains keep resizing / turning the same balls)
    const room = this.balls.free(); if (room <= 0) return;
    n = Math.min(n, room + 1);
    const base = this._fanB || (this._fanB = new THREE.Vector3()); base.copy(b.v).divideScalar(sp);
    const d = this._fanD || (this._fanD = new THREE.Vector3());
    for (let i = n - 1; i >= 0; i--) {
      const [ox, oy] = offsets(i);
      d.set(base.x + ox, base.y + oy, base.z).normalize();
      if (i === 0) { b.v.copy(d).multiplyScalar(sp); if (scMul) b.sc = Math.max(0.3, Math.min(3.5, b.sc * scMul)); }
      else { const c = this.balls.spawnFrom(b, d); if (c && scMul) c.sc = Math.max(0.3, Math.min(3.5, c.sc * scMul)); }
    }
  }
  firePanel(b, m) {
    const v = this.val(m);
    if (m.id !== "echo" && m.id !== "loop") b.last = m;
    const lin = (n, ax, ay) => (i) => { const k = i - (n - 1) / 2; return [k * ax, k * ay]; };
    const rnd = (ax, ay) => () => [(Math.random() - 0.5) * 2 * ax, (Math.random() - 0.5) * 2 * ay];
    switch (m.id) {
      case "accel": b.v.multiplyScalar(v); if (b.v.lengthSq() > 140 * 140) b.v.setLength(140); break;   // 輪廻/回帰 would compound it
      case "big": b.sc = Math.min(3.5, b.sc * v); break;
      case "shrink": b.sc = Math.max(0.3, b.sc * 0.65); b.v.multiplyScalar(v); if (b.v.lengthSq() > 140 * 140) b.v.setLength(140); b.smul = Math.min(6, b.smul * v); break;
      case "home": b.home = Math.max(b.home, v); break;
      case "rebound": b.bmax += v; b.rest = Math.max(b.rest, 0.72); break;
      case "crit": b.critMul = Math.max(b.critMul, v); break;
      case "heavy": b.heavy = Math.max(b.heavy, v); break;
      case "grow": b.grow = Math.max(b.grow, v); break;
      case "phase": b.phaseT = Math.max(b.phaseT, b.t + v); break;
      case "shardb": b.shardN = Math.max(b.shardN, v); break;
      case "split": this.fanOut(b, v, lin(v, 0.035, 0)); break;
      case "spread": { const a = m.r >= 1 ? 0.09 : 0.065; this.fanOut(b, v, lin(v, a, 0)); break; }
      case "vsplit": this.fanOut(b, v, lin(v, 0, 0.035)); break;
      case "ring": this.fanOut(b, v, (i) => [Math.cos(i / v * 6.283) * 0.06, Math.sin(i / v * 6.283) * 0.06]); break;
      case "swarm": this.fanOut(b, v, rnd(0.06, 0.04), 0.55); break;
      case "scatter": this.fanOut(b, v, rnd(0.12, 0.08)); break;
      case "cross": this.fanOut(b, 4, (i) => [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]][i], v); break;
      case "twin": {   // once per ball line, and kept inside the hall
        if (b.twinned || this.balls.free() <= 0) break;
        b.twinned = true;
        const c = this.balls.spawnFrom(b, this._fanD.copy(b.v).normalize()); if (!c) break;
        const cx = this.path.x(b.p.z), lim = HALL_W / 2 - 0.4, h = Math.min(v, 1.8) / 2;
        const put = (o, dx) => { const nx = Math.max(cx - lim, Math.min(cx + lim, o.p.x + dx)); o.pp.x += nx - o.p.x; o.p.x = nx; };
        put(b, -h); put(c, h); break;
      }
      case "fork": b.fork = Math.max(b.fork, v); break;
      case "mito": b.mito = Math.max(b.mito, v); break;
      case "pierce": b.pierce += v; b.hold = 1; break;
      case "blast": b.blast = Math.max(b.blast, v); break;
      case "shock": b.shock = Math.max(b.shock, v); break;
      case "zap": b.zap = Math.max(b.zap, v); break;
      case "drill": b.drill += v; b.hold = 1; break;
      case "freeze": b.freeze = Math.max(b.freeze, v); break;
      case "ric": b.ric += v; break;
      case "score": b.smul *= v; break;
      case "recover": b.recov = Math.max(b.recov, v); break;
      case "alchem": b.alch = Math.max(b.alch, v); break;
      case "lowg": case "dive": b.gm = v; break;
      case "antig": b.gm = -v; break;
      case "well": b.well = Math.max(b.well, v); break;
      case "helix": b.helix = v; b.helixT0 = b.t; break;
      case "hover": b.hoverT = v; break;
      case "seek": b.mag = Math.max(b.mag, v); break;
      case "pull": b.pull = Math.max(b.pull, v); break;
      case "tramp": b.rest = v; b.bmax += 2; break;
      case "vortex": b.vortex = Math.max(b.vortex, v); break;
      case "echo": if (b.last) for (let k = 0; k < v; k++) this.firePanel(b, b.last); break;
      case "loop": if (b.loopLeft < 0) b.loopLeft = v; if (b.loopLeft > 0) { b.loopLeft--; b.si = 0; } break;
      case "clone": if (b.cloned) break;   // a clone that loops back must not clone again (that grew without end)
        for (let k = 1; k <= v && this.cloneQ.length < 24; k++) this.cloneQ.push({ at: this.time + 0.09 * k, d: b.aimD, mods: b.mods, si: b.si, grp: b.grp, pdt: b.pdt }); break;
      case "rush": b.rushN += v; break;
      case "tempo": b.pdt *= v; break;
      case "stopw": this.near(b.p.x, b.p.y, b.p.z - 10, 20, (o) => { o.frozenT = Math.max(o.frozenT || 0, v); }, ["pane", "metal"]); this.fx.ring(b.p.x, b.p.y, b.p.z, 0x9fe8ff, 0.3, 8, 0.5, 2); break;
      case "bullet": this.bulletT = 0.5; this.bulletK = Math.min(this.bulletK, v); break;
      case "life": b.life += v; break;
      case "refund": if (b.grp) b.grp.refund = Math.max(b.grp.refund || 0, v); break;
      case "combo": b.comboAdd = Math.max(b.comboAdd, v); break;
    }
  }
  /** what a ball's panels do when it breaks something; then the next panel fires at once */
  onBallBreak(b, it, x, y, z) {
    if (!b || !b.alive) return;
    b.hold = 0;
    if (b.comboAdd) { this.combo += b.comboAdd; if (this.combo > this.maxCombo) this.maxCombo = this.combo; }
    if (b.recov && Math.random() < b.recov) { this.balls_ += 1; this.fx.pop(x, y + 0.6, z, "+1", ""); }
    if (b.alch && Math.random() < b.alch) this.gainChip(1, x, y, z);
    const ALL = ["pane", "crystal", "cube", "orb"];
    if (b.blast) { const R = b.blast; b.blast = 0; this.fx.explode(x, y, z, 0xffb84a, R * 0.5, true); this.fx.ring(x, y, z, 0xffb84a, 0.3, R * 2, 0.45, 2); this.audio.boom(); this.near(x, y, z, R, (o) => this.sweep(o), ALL); }
    if (b.shock) this.near(x, y, z, b.shock, (o) => this.sweep(o), ["pane", "cube"]);
    if (b.heavy) for (const o of this.glass.items) { if (!o.alive || o.kind !== "pane" || o === it) continue; const dz = z - o.g.position.z; if (dz > 0 && dz < b.heavy && Math.abs(o.g.position.x - x) < 1.8 && Math.abs(o.g.position.y - y) < 1.8) this.sweep(o); }
    if (b.zap) {
      const c = [];
      for (const o of this.glass.items) { if (!o.alive || o.kind !== "pane" || o === it || o.fort || o.locks > 0) continue; const dx = o.g.position.x - x, dy = o.g.position.y - y, dz = o.g.position.z - z; const d2 = dx * dx + dy * dy + dz * dz; if (d2 < 36) c.push([d2, o]); }
      c.sort((a, b2) => a[0] - b2[0]);
      for (let k = 0; k < Math.min(b.zap, c.length); k++) { const o = c[k][1]; this.fx.flash(o.g.position.x, o.g.position.y, o.g.position.z, 0xbfe6ff, 2.2, 0.15); this.fx.pop(o.g.position.x, o.g.position.y + 0.4, o.g.position.z, "ϟ", "crit"); this.sweep(o); }
    }
    if (b.freeze) this.near(x, y, z, 6, (o) => { o.frozenT = Math.max(o.frozenT || 0, b.freeze); }, ["pane", "metal"]);
    if (b.well) { const R = b.well; b.well = 0; this.fx.ring(x, y, z, 0xb48bff, R * 2, 0.3, 0.5, 2); this.near(x, y, z, R, (o) => this.sweep(o), ["crystal", "cube"]); }
    if (b.shardN) for (let k = 0; k < b.shardN; k++) { const d = this._fanD || (this._fanD = new THREE.Vector3()); d.copy(b.v).normalize(); d.x += (Math.random() - 0.5) * 0.08; d.y += (Math.random() - 0.5) * 0.06; d.normalize(); const c = this.balls.spawnFrom(b, d); if (c) { c.sc = Math.max(0.3, c.sc * 0.5); c.shardN = 0; c.mito = 0; c.fork = 0; c.mods = null; } }
    if (b.mito && b.gen < b.mito) { const d = this._fanD || (this._fanD = new THREE.Vector3()); d.copy(b.v).normalize(); d.x += (Math.random() - 0.5) * 0.12; d.y += (Math.random() - 0.5) * 0.06; d.normalize(); this.balls.spawnFrom(b, d); }
    if (b.fork) { const n = b.fork; b.fork = 0; this.fanOut(b, n, (i) => [(i - (n - 1) / 2) * 0.09, 0]); }
    if (b.ric > 0) {
      let best = null, bd = 225;
      for (const o of this.glass.items) { if (!o.alive || o.kind !== "pane" || o === it) continue; const dz = b.p.z - o.g.position.z; if (dz < 0.5) continue; const dx = o.g.position.x - b.p.x, dy = o.g.position.y - b.p.y; const d2 = dx * dx + dy * dy + dz * dz; if (d2 < bd) { bd = d2; best = o; } }
      b.ric--;
      if (best) { const sp = Math.max(18, b.v.length()); b.v.set(best.g.position.x - b.p.x, best.g.position.y - b.p.y, best.g.position.z - b.p.z).normalize().multiplyScalar(sp); }
    }
  }
  /** 残像: extra throws from the hand that start partway down the panel list */
  runClones() {
    if (!this.cloneQ.length) return;
    const cam = this.camera;
    for (let i = this.cloneQ.length - 1; i >= 0; i--) {
      const q = this.cloneQ[i]; if (this.time < q.at) continue;
      this.cloneQ.splice(i, 1);
      this._o.set(0.32, -0.42, -0.5).applyQuaternion(cam.quaternion).add(cam.position);
      this._camV.copy(this._fwd).multiplyScalar(this.speed);
      const c = this.balls.throw(this._o, this._v.set(q.d[0], q.d[1], q.d[2]), 27, this._camV);
      if (!c) continue;
      c.mods = q.mods; c.si = q.si; c.pdt = q.pdt; c.aimD = q.d; c.grp = q.grp; c.cloned = true; if (q.grp) q.grp.left++;
    }
  }
  collide() {
    const items = this.glass.items;
    // balls vs glass
    for (const b of this.balls.items) {
      if (!b.alive) continue;
      const R = BALL_R * b.sc;
      for (const it of items) {
        if (!it.alive || it.age < 0.26 || !b.alive) continue;
        const gz = it.g.position.z;
        if (Math.abs(gz - b.p.z) > 6) continue;
        if (b.vortex && (it.kind === "crystal" || it.kind === "cube")) { const dx = it.g.position.x - b.p.x, dy = it.g.position.y - b.p.y, dz = gz - b.p.z; if (dx * dx + dy * dy + dz * dz < b.vortex * b.vortex) { this.breakGlass(it, null, b); continue; } }
        if (it.kind === "pane") { const h = this.glass.hitPane(it, b.pp, b.p, R); if (h) { this.breakGlass(it, h, b); } }
        else if (it.kind === "metal") { if (b.t < b.phaseT) continue; if (this.glass.bounceMetal(it, b, R)) { this.audio.clang(); this.fx.glints(b.p.x, b.p.y, b.p.z, this.world.pal.primary.getHex(), 6); } }
        else if (it.kind === "core") { if (this.glass.hitSolid(it, b.pp, b.p, R)) { if (b.grp) b.grp.hit = true; this.coreHit(it); } }
        else if (it.kind === "turret") { if (this.glass.hitSolid(it, b.pp, b.p, BALL_R)) { b.v.multiplyScalar(-0.4); this.audio.clang(); } }
        else if (this.glass.hitSolid(it, b.pp, b.p, R)) this.breakGlass(it, null, b);
      }
    }
    // orbs vs camera
    for (const it of items) {
      if (!it.alive || it.kind !== "orb") continue;
      const p = it.g.position;
      if (Math.abs(p.z - this.camPos.z) < 0.9 && Math.abs(p.x - this.camPos.x) < 0.9 && Math.abs(p.y - this.camPos.y) < 0.9) {
        this.glass.shatter(it, null, this.world.pal, this.world);
        this.orbHit();
      }
    }
    // camera vs panes
    if (this.invuln <= 0) {
      for (const it of items) {
        if (!it.alive || it.kind !== "pane" || it.age < 0.26) continue;
        if (Math.abs(it.g.position.z - this.camPos.z) > 3) continue;
        const h = this.glass.hitPane(it, this.camPrev, this.camPos, 0.55);
        if (h) { this.invuln = 0.6; this.hitCamera(it, h); break; }
      }
    }
  }
  attractCollide() {
    // title / dead: camera drifts and glass breaks in front of it, for spectacle
    for (const it of this.glass.items) {
      if (!it.alive || it.kind !== "pane") continue;
      if (Math.abs(it.g.position.z - this.camPos.z) > 3) continue;
      const h = this.glass.hitPane(it, this.camPrev, this.camPos, 0.7);
      if (h) { this.glass.shatter(it, h, this.world.pal, this.world); this.post.hit(0.2); }
    }
  }

  step(dt) {
    this.time += dt;
    this.throwT -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    // speed ramps with stage, eases within the stage
    const mod = 1 + 0.1 * Math.sin(this.dist * 0.021 + 1.2) + 0.04 * Math.sin(this.dist * 0.061);
    const target = this.boss ? 0.5 : Math.min(30, 9.5 + this.stageIdx * 1.8) * mod * this.zoneSpeed * (this.odT > 0 ? 1.25 : 1);
    this.glass.critR = Math.max(0.3, 0.44 - this.stageIdx * 0.012);
    if (this.supplyAt && this.time >= this.supplyAt) { this.supplyAt = 0; this.openSupply(); return; }
    if (this.relicAt && this.time >= this.relicAt) { this.relicAt = 0; this.offerRelics(); return; }
    if (this.boss) this.updateBoss(dt);
    else if (this.stageIdx % 4 === 3 && this.bossDone !== this.stageIdx && this.camZ < this.nextGate + 150) this.startBoss();
    if (this.state !== "play") return;
    this.speed += (target - this.speed) * Math.min(1, dt * 0.6);
    this.path.gain = 1 + Math.min(0.6, this.stageIdx * 0.1);
    // combo window + overdrive clock
    if (this.combo > 0) { this.comboT -= dt; if (this.comboT <= 0) this.endCombo(false); }
    if (this.odT > 0) {
      this.odT -= dt; this.od = Math.max(0, this.odT / this.odMax);
      if (this.odT < 1.5) this.stage.classList.add("ending");
      if (this.odT <= 0) this.endOD();
    }
    this.audio.setMusic(this.odT > 0 ? 3 : this.combo >= 25 ? 2 : this.combo >= 8 ? 1 : 0);
    this.glass.bombChance = this.specialsTest ? 0.35 : (this.stageIdx >= 1 ? 0.1 : 0.04);
    if (this.pv("shield") && this.charges.shield <= 0) { this.shieldT += dt; if (this.shieldT >= this.pv("shield")) { this.charges.shield = 1; this.shieldT = 0; this.banner("シールド再充電"); this.renderBuildHUD(); } }
    if (this.pv("regen")) { this.regenT += dt; if (this.regenT > this.pv("regen")) { this.regenT = 0; this.balls_ += 1; this.audio.ballAdd(); } }
    // 予知: slow time when a must-break pane is close and still standing
    let slow = 1;
    if (this.pv("slowmo")) for (const it of this.glass.items) { if (it.alive && it.kind === "pane" && it.must && it.z < this.camZ && it.z > this.camZ - 12) { slow = this.pv("slowmo"); break; } }
    this.timeScale += (slow - this.timeScale) * Math.min(1, dt * 6);
    // stage boundaries
    if (!this.gatePlaced && this.camZ - 220 < this.nextGate) { this.world.placeGate(this.nextGate + 7, this.stageIdx + 1); this.gatePlaced = true; }
    if (this.camZ <= this.nextGate) {
      // PERFECT: a whole stage without a single MISS
      if (this.stageMiss === 0 && this.stageThrows >= 8) {
        const pb = 8 + this.pv("perfect"), pc = this.asc >= 5 ? 0 : 3 + (this.rk("perfect") + 1);
        const bonus = 3000 * (this.stageIdx + 1); this.score += bonus; this.balls_ += pb; this.perfects = (this.perfects || 0) + 1; this.chips += pc;
        this.praise("PERFECT", `ノーミス通過 +${fmt(bonus)} — 玉 +${pb} ◆+${pc}`, "#ffe08a", 5);
      }
      this.stageMiss = 0; this.stageThrows = 0;
      this.stageIdx += 1; this.gatePlaced = false; this.nextGate -= STAGE_LEN;
      const S = STAGES[this.stageIdx % STAGES.length];
      this.world.setStage(this.stageIdx); this.world.gatePulse(this.camZ);
      this.applyTheme(S);
      this.audio.stage(); this.audio.padChord(S.chord); this.audio.setMusic(this.audio.level, S.chord); this.audio.setStyle(S.theme);
      this.score += 2000 * (this.stageIdx);
      this.banner(`STAGE ${pad2(this.stageIdx + 1)} // ${S.jp} — ${THEME_NAME[S.theme] || S.id}`);
      this.post.hit(0.5);
      this.fx.ring(0, HALL_H / 2, this.camZ - 2, S.primary, 1, 14, 0.9, 2);
      if (this.stageIdx + 1 > this.stats.wave) { this.stats.wave = this.stageIdx + 1; this.saveStats(); }
      if (this.pv("interest")) this.balls_ += Math.min(20, Math.round(this.balls_ * (this.pv("interest") - 1)));
      this.chips += Math.max(0, 4 + this.pv("chipper") + (this.syn && this.syn.mixed ? 1 : 0) - (this.hasR("glassh") ? 2 : 0));
      this.edgeUsed = false;
      this.supplyAt = this.time + 1.1;   // the stage banner first, then the supply screen
    }
    if (this.boss) return;   // the arena: nothing else spawns
    this.glass.populate(this.camZ, this.stageIdx, CAM_Y, 200);
    // BONUS RUSH: once per stage from stage 2, injected at the spawn front around mid-stage
    if (this.stageIdx >= 1 && this.rushDone !== this.stageIdx && this.camZ < this.nextGate + STAGE_LEN * 0.5 + 200) {
      this.rushDone = this.stageIdx; this.rushZ = this.glass.rush(CAM_Y);
    }
    if (this.rushZ != null && this.camZ < this.rushZ + 18) {
      this.rushZ = null;
      this.praise("BONUS RUSH", "全部割れ — 金とクリスタルの雨", "#ffe08a", 4);
      this.audio.jackpot();
    }
    this.updateZones();
  }

  frame(now) {
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000 || 0.016));   // rAF timestamps can precede performance.now()
    this.last = now;
    this.frameAcc += dt; this.frameN++;
    if (this.frameAcc > 2.5) {
      const avg = this.frameAcc / this.frameN;
      // quality ladder: resolution first, then bloom; climbs back slowly when there is headroom
      if (avg > 1 / 34 && this.pr > this.minPR) { this.pr = Math.max(this.minPR, this.pr - 0.2); this.resize(); }
      else if (avg > 1 / 34 && !this.lite) { if (++this.slowN >= 2) { this.enterLite(); this.slowN = 0; } }
      else if (avg < 1 / 58 && this.pr < this.maxPR) { this.pr = Math.min(this.maxPR, this.pr + 0.1); this.resize(); }
      if (this.el.fps) this.el.fps.textContent = Math.round(1 / avg) + "fps";
      this.frameAcc = 0; this.frameN = 0;
    }
    if (this.skip > 0) { const n = Math.round(this.skip * 60); this.skip = 0; for (let i = 0; i < n; i++) this.tick(1 / 60); }
    this.tick(dt);
    if (this.noPost) this.renderer.render(this.scene, this.camera); else this.post.render();
  }

  tick(dt) {
    this.t += dt;
    const playing = this.state === "play", paused = this.state === "pause" || this.state === "pick" || this.state === "supply";
    let simDt = paused ? 0 : dt * (playing ? this.timeScale : 1);
    if (this.hitStop > 0 && playing) { this.hitStop -= dt; simDt *= 0.04; }
    else if (this.critSlow > 0 && playing && !reduced) { this.critSlow -= dt; simDt *= 0.4 + 0.6 * (1 - this.critSlow / (this.critSlow0 || 0.35)); }
    if (this.bulletT > 0 && playing) { this.bulletT -= dt; simDt *= this.bulletK; if (this.bulletT <= 0) this.bulletK = 1; }
    if (playing) { this.input.update(dt); this.step(simDt); if (this.autoThrow) { this.autoT += dt; if (this.autoT > 0.45) { this.autoT = 0; this.throw((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3); } }
      if (this.autoAim) { this.autoT += dt; if (this.autoT > 0.4) { this.autoT = 0; this.aimBot(); } } }
    if (this.state === "dead") { this.deadT += dt; if (this.deadT > 1.3 && this.el.overlay.hidden) this.showDead(); }

    // camera advance
    this.camPrev.copy(this.camPos);
    let v = playing ? this.speed : (this.state === "dead" ? Math.max(0, this.speed * (1 - this.deadT * 1.5)) : 4.5);
    if (paused) v = 0;
    this.camZ -= v * simDt;
    // steering targets for the panels that need them (追尾: weak spots, 引力弾: pane centres, 結晶引力: crystals)
    if (playing) {
      const F = this.flags, B = this.balls;
      if (!this._tg) { this._tg = []; for (let i = 0; i < 48; i++) this._tg.push(new THREE.Vector3()); }
      const hm = [], pl = [], mg = []; let ti = 0;
      if (F.home || F.pull || F.seek) for (const it of this.glass.items) {
        if (!it.alive || it.g.position.z > this.camZ) continue;
        if (it.kind === "pane") {
          if (F.pull && !it.fort && !(it.locks > 0)) pl.push(it.g.position);
          if (F.home && it.hasCrit && ti < 48) { const v = this._tg[ti++]; v.set(it.g.position.x + it.cu, it.g.position.y + it.cv + it.mesh.position.y, it.g.position.z); hm.push(v); }
          if (F.home && it.special === "key") hm.push(it.g.position);
        } else if (it.kind === "crystal") { if (F.seek) mg.push(it.g.position); if (F.home) hm.push(it.g.position); }
      }
      B.homeTargets = hm; B.paneTargets = pl; B.magnets = mg;
    }
    if (this.state !== "play" && this.state !== "pause") { this.glass.populate(this.camZ, Math.min(this.stageIdx, 2), CAM_Y, 160); }
    // sway + shake
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const sh = reduced ? 0 : this.shake * this.shake;
    const swx = Math.sin(this.t * 0.7) * 0.12 + Math.sin(this.t * 1.9) * 0.04;
    const swy = Math.sin(this.t * 1.3) * 0.05;
    const px = this.path.x(this.camZ);
    this.path.dir(this.camZ, this._fwd);
    this.camPos.set(px + swx + (Math.random() - 0.5) * sh * 0.5, CAM_Y + swy + (Math.random() - 0.5) * sh * 0.4, this.camZ);
    this.camera.position.copy(this.camPos);
    this._look.copy(this.camPos).addScaledVector(this._fwd, 10); this._look.y += Math.sin(this.t * 0.9) * 0.06;
    this.camera.lookAt(this._look);
    // bank into the bend, plus hand-held sway and hit shake
    this.camera.rotateZ(-this._fwd.x * 0.1 + Math.sin(this.t * 0.5) * 0.004 + (Math.random() - 0.5) * sh * 0.02);
    this.camera.rotateY(-swx * 0.02);
    // fov breathes with speed
    const fovBase = this.w / this.h < 0.75 ? 82 : 70;
    const fov = fovBase + (v - 8) * 0.6;
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3); this.camera.updateProjectionMatrix(); }

    if (!paused) {
      this.world.update(simDt, this.camZ, this.stageIdx, this.camPos);
      // bright themes would bloom into white: raise the threshold with them
      this.post.bloom.threshold = 0.9 + this.world.light * 0.6 + (this.world.bright - this.world.light) * 0.2;
      this.fx.dim = 1 - this.world.light * 0.6;
      const passed = this.glass.update(simDt, this.t, this.camZ, this.world.pal, this.pv("focus") || 1);
      if (playing) for (const it of passed) if (it.kind === "core") this.banner("CORE を逃した");
      this.world.solidsNear(this.camZ - 20, 60, this._solids);
      this.balls.update(simDt, this._solids, (p, vel) => { this.audio.bounce(vel); this.fx.glints(p.x, p.y, p.z, this.world.pal.primary.getHex(), 3); });
      if (playing) { this.runPanels(); this.runClones(); }
      this.balls.trailColor.copy(this.world.pal.primary);
      this.balls.mat.color.copy(this.world.pal.ball);
      this.shards.update(simDt, this.camPos);
      this.fx.update(simDt, 0, this.camera, this.w, this.h);
      if (playing) this.collide(); else if (this.state !== "pause") this.attractCollide();
      this.post.speedTarget = playing ? Math.min(1, Math.max(0, (this.speed - 11) / 14) + (this.odT > 0 ? 0.7 : 0)) : 0;
      this.post.odTarget = this.odT > 0 ? 1 : 0;
      this.post.update(dt, this.t);
      // vignette tint follows the palette a little
    }
    if (playing) { this.dist = -this.camZ; this.renderHUD(); }
    this.flushPulses();
  }

  dispose() { this.setActive(false); window.removeEventListener("resize", this.onResize); this.renderer.dispose(); }
}
