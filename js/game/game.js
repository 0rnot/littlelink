/* 創造的破壊 // game.js — first-person glide, throw, break. Loop, stages, collisions, HUD, persistence. */
import * as THREE from "three";
import { STAGES } from "./palette.js?v=29";
import { Post } from "./post.js?v=29";
import { World, HALL_H } from "./world.js?v=29";
import { Glass } from "./glass.js?v=29";
import { ShardClouds } from "./shatter.js?v=29";
import { Balls, BALL_R } from "./balls.js?v=29";
import { FX } from "./fx.js?v=29";
import { Audio } from "./audio.js?v=29";
import { Input } from "./input.js";
import { Path } from "./path.js";

const KEY = "sozoteki";
const STAGE_LEN = 360;           // metres per stage
const CAM_Y = 1.7;
const START_BALLS = 25;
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

/* roguelike picks: one of three after every stage.
   Families are the intended builds — 弾道 (marksman), 破壊 (breaker), 結晶 (harvester),
   経済 (economy), 時間 (tempo / risk). `syn` lists ids that combo well; the card marks them. */
const PERKS = [
  // 弾道
  { id: "multi",    fam: "弾道", name: "多重投射",   desc: "1 投で飛ぶ玉 +1（消費は 1 のまま）",            max: 2, syn: ["spread", "fastball"], apply: (g) => { g.perk.multi += 1; } },
  { id: "spread",   fam: "弾道", name: "散弾",       desc: "投げるたび左右にも 1 発ずつ、広めに飛ぶ",        max: 1, syn: ["multi", "bigball"], apply: (g) => { g.perk.spread = 1; } },
  { id: "fastball", fam: "弾道", name: "速球",       desc: "投げる速度 +30%。放物線が伸びる",              max: 2, syn: ["lowg"], apply: (g) => { g.perk.fast += 1; } },
  { id: "lowg",     fam: "弾道", name: "低重力",     desc: "重力 −30%。玉がまっすぐ飛ぶ",                  max: 2, syn: ["fastball"], apply: (g) => { g.perk.lowg += 1; g.balls.g = 10.5 * (g.gMul || 1) * Math.pow(0.7, g.perk.lowg); } },
  { id: "bouncy",   fam: "弾道", name: "跳弾",       desc: "玉が壁や床で 6 回まで跳ねる",                  max: 1, syn: ["pierce"], apply: (g) => { g.perk.bouncy = 1; g.balls.maxBounces = 6; } },
  { id: "rapid",    fam: "弾道", name: "連射",       desc: "投げの間隔 −45%。長押しの連投が速い",           max: 1, syn: ["thrift", "regen"], apply: (g) => { g.perk.rapid = 1; g.input.repeat = 0.11; } },
  { id: "homing",   fam: "弾道", name: "誘導",       desc: "玉が近くの「必須の板」の中心へ少し曲がる",      max: 1, syn: ["slowmo", "pierce"], apply: (g) => { g.perk.homing = 1; } },
  // 破壊
  { id: "pierce",   fam: "破壊", name: "貫通弾",     desc: "板を抜けても失速しない・装甲を一撃で抜く",      max: 1, syn: ["shock", "bouncy"], apply: (g) => { g.perk.pierce = 1; } },
  { id: "bigball",  fam: "破壊", name: "大玉",       desc: "玉が 1.6 倍。当てやすい",                      max: 1, syn: ["spread", "shock"], apply: (g) => { g.perk.big = 1; g.balls.scale = 1.6; } },
  { id: "shock",    fam: "破壊", name: "連鎖破砕",   desc: "割った板から 3 m 以内の板も割れる",            max: 1, syn: ["shock2", "collector"], apply: (g) => { g.perk.shock = 1; } },
  { id: "shock2",   fam: "破壊", name: "破砕拡大",   desc: "連鎖破砕の範囲 3 m → 6 m",                     max: 1, req: "shock", syn: ["shock"], apply: (g) => { g.perk.shock2 = 1; } },
  { id: "shards",   fam: "破壊", name: "破片弾",     desc: "板を割ると 35% で、前方 9 m 以内の板も割れる",  max: 1, syn: ["shock", "collector"], apply: (g) => { g.perk.shards = 1; } },
  { id: "collector", fam: "破壊", name: "収集家",    desc: "板を 8 枚割るごとに玉 +1（重ねると 4 枚）",     max: 2, syn: ["shock", "shards"], apply: (g) => { g.perk.collector += 1; } },
  // 結晶
  { id: "magnet",   fam: "結晶", name: "結晶磁石",   desc: "玉が近くの結晶へ吸い寄せられる",              max: 1, syn: ["magnet2", "crystal5"], apply: (g) => { g.perk.magnet = 1; g.balls.magnetK = 26; } },
  { id: "magnet2",  fam: "結晶", name: "磁力強化",   desc: "吸引の範囲と力が 2 倍",                        max: 1, req: "magnet", syn: ["magnet"], apply: (g) => { g.perk.magnet2 = 1; g.balls.magnetK = 44; g.balls.magnetR = 8; } },
  { id: "crystal5", fam: "結晶", name: "結晶精錬",   desc: "結晶で得る玉 +2",                              max: 2, syn: ["magnet", "resonance"], apply: (g) => { g.perk.crystal += 2; } },
  { id: "resonance", fam: "結晶", name: "結晶共鳴",  desc: "結晶を割ると 4 m 以内の結晶も割れる",           max: 1, syn: ["crystal5", "streaker"], apply: (g) => { g.perk.resonance = 1; } },
  { id: "streaker", fam: "結晶", name: "共振回路",   desc: "マルチ到達が 10 / 20 個 → 6 / 12 個",           max: 1, syn: ["resonance", "radar"], apply: (g) => { g.perk.streaker = 1; } },
  { id: "radar",    fam: "結晶", name: "結晶レーダー", desc: "結晶が 1.4 倍の大きさになり、当てやすい",     max: 1, syn: ["magnet", "streaker"], apply: (g) => { g.perk.radar = 1; g.glass.crystalScale = 1.4; } },
  { id: "bounty",   fam: "結晶", name: "結晶豊穣",   desc: "結晶の出現が増える",                            max: 1, syn: ["crystal5", "resonance"], apply: (g) => { g.perk.bounty = 1; g.glass.crystalBias = 1; } },
  // 経済
  { id: "refill",   fam: "経済", name: "補給",       desc: "玉 +15",                                       max: 99, syn: [], apply: (g) => { g.balls_ += 15; } },
  { id: "regen",    fam: "経済", name: "自己修復",   desc: "5 秒ごとに玉 +1",                              max: 2, syn: ["rapid", "thrift"], apply: (g) => { g.perk.regen += 1; } },
  { id: "thrift",   fam: "経済", name: "倹約",       desc: "25% の確率で投げても消費しない",               max: 2, syn: ["rapid", "multi"], apply: (g) => { g.perk.thrift += 1; } },
  { id: "interest", fam: "経済", name: "利子",       desc: "ステージクリアごとに玉 ×1.25",                 max: 2, syn: ["refill", "cushion"], apply: (g) => { g.perk.interest += 1; } },
  { id: "cushion",  fam: "経済", name: "緩衝材",     desc: "衝突の損失 −10 → −6（重ねると −3）",           max: 2, syn: ["shield", "interest"], apply: (g) => { g.perk.cushion += 1; } },
  { id: "shield",   fam: "経済", name: "予備シールド", desc: "次の衝突 1 回を無効化（重ねがけ可）",         max: 99, syn: ["cushion"], apply: (g) => { g.perk.shield += 1; } },
  { id: "revive",   fam: "経済", name: "保険",       desc: "玉 0 で衝突しても一度だけ玉 10 で続行",         max: 99, syn: ["laststand"], apply: (g) => { g.perk.revive += 1; } },
  // 時間・リスク
  { id: "slowmo",   fam: "時間", name: "予知",       desc: "必須の板が 12 m 以内に来ると時間が 55% に",     max: 1, syn: ["homing", "hurry"], apply: (g) => { g.perk.slow = 1; } },
  { id: "brake",    fam: "時間", name: "減速",       desc: "進む速度 −15%。記録は伸びにくい",              max: 2, syn: ["slowmo"], apply: (g) => { g.perk.brake += 1; } },
  { id: "hurry",    fam: "時間", name: "加速",       desc: "進む速度 +20%。クリアごとに玉 +8",              max: 2, syn: ["slowmo", "shield"], apply: (g) => { g.perk.hurry += 1; } },
  { id: "gamble",   fam: "時間", name: "賭け",       desc: "今の玉を半分にする。以後、結晶で得る玉 +3",     max: 1, syn: ["crystal5", "magnet"], apply: (g) => { g.balls_ = Math.floor(g.balls_ / 2); g.perk.crystal += 3; } },
  { id: "laststand", fam: "時間", name: "背水",      desc: "玉が 5 個以下のあいだ、1 投で 3 個飛ぶ（消費 1）", max: 1, syn: ["revive", "regen"], apply: (g) => { g.perk.laststand = 1; } },
  { id: "overcharge", fam: "時間", name: "過給",     desc: "OVERDRIVE が貯まる速さ +50%・持続 +3 秒",       max: 1, syn: ["rapid", "multi"], apply: (g) => { g.perk.overcharge = 1; } },
  { id: "afterglow", fam: "時間", name: "残光",      desc: "COMBO が切れるまでの猶予 +1.2 秒",              max: 1, syn: ["overcharge", "streaker"], apply: (g) => { g.perk.afterglow = 1; } },
];
const PERK_KEYS = ["multi", "spread", "fast", "lowg", "bouncy", "rapid", "homing", "pierce", "big", "shock", "shock2", "shards", "collector", "magnet", "magnet2", "crystal", "resonance", "streaker", "radar", "bounty", "regen", "thrift", "interest", "cushion", "shield", "revive", "slow", "brake", "hurry", "laststand", "overcharge", "afterglow"];

function loadStats() {
  const base = { best: 0, runs: 0, kills: 0, wave: 0, bestScore: 0, bestCombo: 0 };
  try { return Object.assign(base, JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { return base; }
}
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const pad2 = (n) => String(n).padStart(2, "0");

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
    this.stats = loadStats();
    this.renderBest();

    /* renderer */
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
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
    this._solids = []; this._v = new THREE.Vector3(); this._d = new THREE.Vector3(); this._o = new THREE.Vector3();
    this._camV = new THREE.Vector3(); this._fwd = new THREE.Vector3(0, 0, -1); this._look = new THREE.Vector3();
    this.resetRun();

    /* wiring */
    this.input.tapCb = () => {
      if (this.state === "title" || this.state === "dead") { if (this.state === "dead" && this.deadT < 1.2) return true; this.start(); return true; }
      if (this.state === "pause") { this.togglePause(); return true; }
      if (this.state === "pick") return true;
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
      const b = e.target.closest("button"); if (!b) return;
      this.audio.resume();
      if (b.dataset.act === "start") this.start(); else if (b.dataset.act === "resume") this.togglePause();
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
  }

  /* ---------- lifecycle ---------- */
  setActive(on) {
    if (this.active === on) return;
    this.active = on;
    if (on) {
      this.input.enabled = true; this.last = performance.now(); this.resize();
      if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
      if (this.state === "play") { this.audio.padOn(STAGES[this.stageIdx % STAGES.length].chord); this.audio.musicOn(124); this.audio.hum(this.stage.dataset.theme === "back"); }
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
    this.perk = {}; for (const k of PERK_KEYS) this.perk[k] = 0;
    this.taken = {}; this.regenT = 0; this.timeScale = 1; this.pickChoices = null; this.collectN = 0;
    this.zone = null; this.zonePlan = null; this.nextZoneZ = -260; this.gMul = 1; this.zoneSpeed = 1;
    this.critSlow = 0; this.perfects = 0; this.rushDone = -1; this.rushZ = null; this.misses = 0; this.stageMiss = 0; this.stageThrows = 0; this.critChain = 0; this.crits = 0; this.bestCritChain = 0; this.missTold = false;
    this.score = 0; this.scoreShown = 0; this.combo = 0; this.comboT = 0; this.maxCombo = 0; this.msIdx = 0;
    this.od = 0; this.odT = 0; this.odMax = OD_TIME; this.hitStop = 0; this.prevBalls = START_BALLS; this.speed = 9;
    if (this.balls) this.balls.wind = 0; if (this.world) { this.world.setMotes(null); this.world.fogTarget = 210; this.world.setZoneMark(null); }
    if (this.el && this.el.zone) this.el.zone.className = "cd-zone";
    if (this.balls) { this.balls.scale = 1; this.balls.g = 10.5; this.balls.magnetK = 0; this.balls.magnetR = 4; this.balls.maxBounces = 3; }
    if (this.glass) { this.glass.crystalScale = 1; this.glass.crystalBias = 0; }
    if (this.input) this.input.repeat = 0.2;
  }
  start() {
    this.glass.clear(); this.shards.clear(); this.balls.clear(); this.fx.clearAll();
    this.resetRun();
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
    this.renderPerks();
    if (this.el.pts) this.el.pts.textContent = "0";
    // test switches: ?odtest = gauge nearly full, ?specials = gold/bomb everywhere
    if (/[?&]odtest/.test(location.search)) this.od = 0.95;
    if (/[?&]specials/.test(location.search)) { this.glass.goldGap = 20; this.specialsTest = true; }
    // ?stage=N starts in stage N (look check), ?zone=wind forces the zone kind
    const stq = /[?&]stage=(\d+)/.exec(location.search);
    if (stq) { this.stageIdx = +stq[1]; this.world.setStage(this.stageIdx); this.world.snap(); this.applyTheme(STAGES[this.stageIdx % STAGES.length]); this.nextZoneZ = -120; }
    const zq = /[?&]zone=(\w+)/.exec(location.search); this.forceZone = zq ? zq[1] : null;
    this.stats.runs += 1; this.saveStats();
    this.audio.resume(); this.audio.start(); this.audio.padOn(STAGES[0].chord);
    this.audio.setMusic(0, STAGES[0].chord); this.audio.musicOn(124);
    { const S0 = STAGES[this.stageIdx % STAGES.length]; this.banner(`STAGE ${pad2(this.stageIdx + 1)} // ${S0.jp} — ${THEME_NAME[S0.theme] || S0.id}`); this.el.wave.textContent = `STAGE ${pad2(this.stageIdx + 1)} // ${S0.jp}`; }
    this.renderHUD();
  }
  die() {
    this.state = "dead"; this.deadT = 0;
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
    this.renderBest();
  }
  renderBest() { this.el.best.textContent = fmt(this.stats.bestScore || 0); if (this.el.bestd) this.el.bestd.textContent = fmt(this.stats.best) + " m"; }
  togglePause(force) {
    if (this.state === "play") {
      this.state = "pause";
      this.audio.padOff(); this.audio.musicOff(); this.audio.hum(false);
      this.el.overlay.hidden = false;
      this.el.overlay.innerHTML = `<div class="cd-card"><p class="cd-k">// PAUSED</p><h2 class="cd-h">一時停止</h2>
        <p class="cd-sub">${fmt(this.dist)} m — STAGE ${pad2(this.stageIdx + 1)} — 玉 ${this.balls_}</p>
        <button class="cd-btn cd-start" data-act="resume" type="button">RESUME</button>
        <p class="cd-hint">${isTouch ? "タップで再開" : "Space / P / クリックで再開"}</p></div>`;
    } else if (this.state === "pause" && !force) {
      this.state = "play";
      this.el.overlay.hidden = true;
      this.audio.padOn(STAGES[this.stageIdx % STAGES.length].chord); this.audio.musicOn(124); this.audio.hum(this.stage.dataset.theme === "back");
      this.last = performance.now();
    }
  }
  toggleMute() {
    if (window.Casino) window.Casino.setMuted(!window.Casino.muted);
    this.renderMute(); this.audio.padMute(); this.audio.musicMute(); this.audio.humMute();
  }
  renderMute() { this.el.muteBtn.textContent = (window.Casino && window.Casino.muted) ? "MUTE" : "SND"; }
  saveStats() {
    try { localStorage.setItem(KEY, JSON.stringify(this.stats)); } catch (e) {}
    document.dispatchEvent(new CustomEvent("scorechange"));
  }

  showTitle() {
    this.el.overlay.hidden = false;
    this.el.overlay.innerHTML = `<div class="cd-card">
      <p class="cd-k">// AMUSEMENT UNIT 01</p>
      <h2 class="cd-h glitch" data-text="SHATTER RUN">SHATTER RUN</h2>
      <p class="cd-sub">BREAK THE GLASS. KEEP MOVING.</p>
      <p class="cd-body">止まらない廊下を進む。ガラスは玉で割る。<br>結晶を割ると玉が増え、割り損ねた板にぶつかると 8 個失う。<br>割り続けると COMBO と OVERDRIVE が貯まる。赤い板は周りごと吹き飛び、金の板は大当たり。<br>玉が 0 のときにぶつかったら、そこまで。金色の CORE を撃ち抜くと強化を 1 つ選べる。</p>
      <button class="cd-btn cd-start" data-act="start" type="button">${isTouch ? "TAP TO ENTER" : "CLICK TO ENTER"}</button>
      <p class="cd-hint">${isTouch ? "タップした場所へ投げる ／ 長押しで連投" : "クリックした場所へ投げる ／ 長押しで連投 ／ Space: 正面へ ／ P: 一時停止 ／ M: 音"}</p>
      <p class="cd-fine">BEST ${fmt(this.stats.bestScore || 0)} pts — ${fmt(this.stats.best)} m — MAX COMBO ${this.stats.bestCombo || 0} — 出撃 ${this.stats.runs} 回</p>
    </div>`;
  }
  showDead() {
    this.el.overlay.hidden = false;
    const nb = this.newBest || {};
    const isBest = nb.score || nb.dist || nb.combo;
    const cell = (k, v, isNew) => `<div class="${isNew ? "new" : ""}"><span>${k}</span><b>${v}</b></div>`;
    this.el.overlay.innerHTML = `<div class="cd-card">
      <p class="cd-k">// SIGNAL LOST</p>
      <h2 class="cd-h">${isBest ? "記録更新" : "衝突"}</h2>
      <p class="cd-big">${fmt(this.score)}<small> pts</small></p>${nb.score ? `<p class="cd-newbest">NEW BEST SCORE</p>` : ""}
      <div class="cd-res">${cell("DISTANCE", fmt(this.dist) + " m", nb.dist)}${cell("MAX COMBO", this.maxCombo, nb.combo)}${cell("STAGE", pad2(this.stageIdx + 1), false)}${cell("GLASS", this.glassCount, false)}${cell("CRITICAL", this.crits + (this.bestCritChain > 1 ? ` <small>(最大 ${this.bestCritChain} 連続)</small>` : ""), false)}${cell("MISS", this.misses, false)}</div>
      <p class="cd-sub">BEST ${fmt(this.stats.bestScore)} pts — ${fmt(this.stats.best)} m — COMBO ${this.stats.bestCombo}</p>
      <button class="cd-btn cd-start" data-act="start" type="button">${isTouch ? "TAP TO RE-ENTER" : "CLICK TO RE-ENTER"}</button>
      <p class="cd-hint">割った分は、記録に残ります。</p>
    </div>`;
  }
  /* ---------- roguelike picks ---------- */
  offerPerks() {
    const pool = PERKS.filter(p => (this.taken[p.id] || 0) < p.max && (!p.req || this.taken[p.req]));
    // weight: perks that combo with what you already hold show up a bit more often (builds, not noise)
    const weighted = [];
    for (const p of pool) { let w = 1; if (p.syn.some(id => this.taken[id])) w = 2; if (p.id === "refill" && this.balls_ > 30) w = 0.5; weighted.push([p, w]); }
    const picks = [];
    while (picks.length < 3 && weighted.length) {
      const total = weighted.reduce((a, [, w]) => a + w, 0); let r = Math.random() * total, idx = 0;
      for (; idx < weighted.length; idx++) { r -= weighted[idx][1]; if (r <= 0) break; }
      picks.push(weighted.splice(Math.min(idx, weighted.length - 1), 1)[0][0]);
    }
    if (!picks.length) return;
    this.pickChoices = picks;
    this.state = "pick";
    this.audio.padChord(STAGES[this.stageIdx % STAGES.length].chord);
    this.el.overlay.hidden = false;
    this.el.overlay.innerHTML = `<div class="cd-card cd-pickcard">
      <p class="cd-k">// CORE 取得 — 強化を 1 つ</p>
      <div class="cd-picks">${picks.map((p, i) => { const syn = p.syn.filter(id => this.taken[id]).map(id => PERKS.find(q => q.id === id).name); return `<button class="cd-pick" type="button" data-pick="${i}"><span class="n">${i + 1}</span><span class="fam">${p.fam}</span><b>${p.name}</b><small>${p.desc}</small>${syn.length ? `<em class="syn">◆ 相性: ${syn.join("・")}</em>` : ""}${this.taken[p.id] ? `<em>取得済 ×${this.taken[p.id]}</em>` : ""}</button>`; }).join("")}</div>
      <p class="cd-hint">${isTouch ? "タップで選択" : "クリック or 1 / 2 / 3 キー"}</p></div>`;
    this.el.overlay.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", (e) => { e.stopPropagation(); this.pick(+b.dataset.pick); }));
    if (this.autoPick) this.pick(Math.floor(Math.random() * picks.length));
  }
  pick(i) {
    if (this.state !== "pick" || !this.pickChoices) return;
    const p = this.pickChoices[i]; if (!p) return;
    this.taken[p.id] = (this.taken[p.id] || 0) + 1;
    p.apply(this);
    this.pickChoices = null;
    this.state = "play";
    this.el.overlay.hidden = true;
    this.last = performance.now();
    this.audio.multi(3);
    this.banner(`${p.name} // ${p.desc}`);
    this.renderPerks();
    this.renderHUD();
  }
  renderPerks() {
    const el = this.el.perks; if (!el) return;
    const tags = Object.keys(this.taken).map(id => { const p = PERKS.find(q => q.id === id); return p && p.id !== "refill" ? `<i>${p.name}${this.taken[id] > 1 ? "×" + this.taken[id] : ""}</i>` : ""; }).join("");
    el.innerHTML = tags;
  }
  banner(text) { const b = this.el.banner; b.textContent = text; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show"); }
  renderHUD() {
    this.el.score.textContent = fmt(this.dist);
    // score rolls up toward the real value (fast when far behind)
    if (this.scoreShown !== this.score) {
      const d = this.score - this.scoreShown;
      this.scoreShown = Math.abs(d) < 3 ? this.score : this.scoreShown + Math.ceil(d * 0.18);
      if (this.el.pts) this.el.pts.textContent = fmt(this.scoreShown);
    }
    if (this.balls_ !== this.prevBalls) {
      // a throw costs 1 and should not look like damage: only gains and real losses (≥ 3) animate
      const d = this.balls_ - this.prevBalls;
      if (d > 0 || d <= -3) { const bx = this.el.ballsBox; bx.classList.remove("gain", "loss"); void bx.offsetWidth; bx.classList.add(d > 0 ? "gain" : "loss"); }
      this.prevBalls = this.balls_;
    }
    const cb = this.el.combo;
    if (cb) {
      const on = this.combo >= 2;
      if (on) {
        cb.classList.remove("drop"); cb.classList.add("on");
        cb.classList.toggle("t2", this.combo >= 25 && this.combo < 50); cb.classList.toggle("t3", this.combo >= 50 && this.combo < 100); cb.classList.toggle("t4", this.combo >= 100);
        this.el.comboN.textContent = this.combo;
        this.el.comboX.textContent = "SCORE ×" + this.comboMult() * (this.odT > 0 ? 2 : 1);
        this.el.comboBar.style.transform = `scaleX(${Math.max(0, Math.min(1, this.comboT / COMBO_WINDOW)).toFixed(3)})`;
      } else if (cb.classList.contains("on")) cb.classList.remove("on");
    }
    if (this.el.odBar) { this.el.odBar.style.width = (this.od * 100).toFixed(1) + "%"; this.el.od.classList.toggle("full", this.od >= 0.999 && this.odT <= 0); }
    this.el.balls.textContent = this.balls_;
    this.el.ballsBox.classList.toggle("low", this.balls_ <= 5);
    this.el.ballsBox.classList.toggle("zero", this.balls_ <= 0);
    const S = STAGES[this.stageIdx % STAGES.length];
    this.el.wave.textContent = `STAGE ${pad2(this.stageIdx + 1)} // ${S.jp}`;
    this.el.mult.textContent = "×" + this.multi;
    this.el.mult.classList.toggle("hot", this.multi > 1);
    const segs = this.el.streak.children;
    const inLevel = this.multi >= 3 ? 10 : this.streak % 10;
    for (let i = 0; i < segs.length; i++) segs[i].classList.toggle("on", i < inLevel);
    this.el.glass.textContent = this.glassCount;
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
    c.classList.remove("show"); void c.offsetWidth; c.classList.add("show");
  }

  /* ---------- gameplay ---------- */
  throw(nx, ny) {
    if (this.state !== "play") return;
    if (this.throwT > 0) return;
    if (this.balls_ <= 0) { this.audio.tone(140, 0.08, 0.05, "square", 90); this.el.ballsBox.classList.remove("shake"); void this.el.ballsBox.offsetWidth; this.el.ballsBox.classList.add("shake"); return; }
    const od = this.odT > 0;
    this.throwT = od ? 0.045 : (this.perk.rapid ? 0.05 : 0.09);
    if (!od && !(this.perk.thrift && Math.random() < 0.25 * this.perk.thrift)) this.balls_ -= 1;
    // origin: low right of the camera (a hand); direction: through the tap point
    const cam = this.camera;
    this._o.set(0.32, -0.42, -0.5).applyQuaternion(cam.quaternion).add(cam.position);
    this._camV.copy(this._fwd).multiplyScalar(this.speed);
    const sp = 27 * (1 + 0.3 * this.perk.fast);
    this.aimAt(nx, ny, sp);   // → this._d: the ball lands where you tapped (parallax + gravity + run speed solved)
    let n = this.multi + this.perk.multi;
    if (this.perk.laststand && this.balls_ <= 5) n = Math.max(n, 3);
    if (od) n = Math.max(n, 2) + 1;
    // one throw = one group: if none of its balls breaks anything, it's a MISS
    const grp = { left: 0, hit: false, od };
    const add = (b) => { if (b) { b.grp = grp; grp.left++; } };
    for (let i = 0; i < n; i++) {
      const d = this._v.copy(this._d);
      if (n > 1) { const a = (i - (n - 1) / 2) * 0.05; d.x += a; d.normalize(); }
      add(this.balls.throw(this._o, d, sp, this._camV));
    }
    if (this.perk.spread) for (const a of [-0.16, 0.16]) { const d = this._v.copy(this._d); d.x += a; d.y += 0.02; d.normalize(); add(this.balls.throw(this._o, d, sp * 0.95, this._camV)); }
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
      el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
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
    const g = this.balls.g, w = this.balls.wind || 0;
    let t = D / (sp + this.speed);
    const v = this._vr;
    for (let k = 0; k < 4; k++) {
      v.copy(T).sub(this._o).divideScalar(t);
      v.y += 0.5 * g * t; v.x -= 0.5 * w * t;   // cancel gravity and (most of) the crosswind
      v.sub(this._camV);
      t = Math.max(0.05, t * v.length() / sp);
    }
    v.copy(T).sub(this._o).divideScalar(t); v.y += 0.5 * g * t; v.x -= 0.5 * w * t; v.sub(this._camV);
    this._d.copy(v).normalize();
  }
  /** test bot (?auto=aim): throw at the nearest worthwhile thing 6–28 m ahead */
  aimBot() {
    let best = null, bz = -1e9;
    for (const it of this.glass.items) {
      if (!it.alive || it.age < 0.3) continue;
      const ok = (it.kind === "pane" && (it.must || it.special)) || it.kind === "crystal" || it.kind === "core";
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
    this.misses++; this.stageMiss++; this.critChain = 0;
    this.fx.pop(b.p.x, b.p.y + 0.3, b.p.z, "MISS", "miss");
    this.audio.miss();
    if (this.combo >= 4) {
      const lost = Math.ceil(this.combo / 2);
      this.combo -= lost;
      const c = this.el.combo; if (c) { c.classList.remove("halve"); void c.offsetWidth; c.classList.add("halve"); }
      this.fx.pop(b.p.x, b.p.y - 0.2, b.p.z, `COMBO −${lost}`, "miss");
    }
    if (!this.missTold) { this.missTold = true; this.banner("MISS // 何も割れない一投はコンボ半減"); }
  }
  /** weak-spot hit: armour ignored, neighbours go too, balls back, a beat of slow motion */
  critHit(it, hit) {
    this.critChain++; this.crits++; if (this.critChain > this.bestCritChain) this.bestCritChain = this.critChain;
    const p = it.g.position, ch = this.critChain;
    this.addBreak(140, p.x, p.y, p.z, { x: 2 + Math.min(4, ch) * 0.5, n: 3, pop: ch > 1 ? `CRITICAL ×${ch}` : "CRITICAL", cls: "crit", od: 0.07, quiet: true });
    const give = 1 + Math.min(3, Math.floor(ch / 3));
    this.balls_ += give; this.fx.pop(p.x, p.y + 1.0, p.z, `+${give}`, "big");
    this.audio.crit(ch); this.audio.ballAdd();
    this.stopFor(0.11); this.post.hit(0.45, true); this.shake = Math.max(this.shake || 0, reduced ? 0.05 : 0.25);
    this.critSlow = 0.35;
    this.fx.ring(p.x, p.y, p.z, 0xff2bd6, 0.3, 5, 0.5, 2); this.fx.ring(p.x, p.y, p.z, 0xffffff, 0.2, 3, 0.35, 2);
    const pal = this.world.pal;
    for (const o of this.glass.items) {   // shatter wave: neighbours within 2.8 m
      if (!o.alive || o === it || (o.kind !== "pane" && o.kind !== "cube" && o.kind !== "crystal")) continue;
      const dx = o.g.position.x - p.x, dy = o.g.position.y - p.y, dz = o.g.position.z - p.z;
      if (dx * dx + dy * dy + dz * dz < 7.8) { this.glass.shatter(o, null, pal, this.world); this.chainReward(o); }
    }
    if (ch > 0 && ch % 5 === 0) { this.balls_ += 5; this.praise(ch >= 15 ? "DEADEYE" : ch >= 10 ? "MARKSMAN" : "SNIPER", `ノーミスで CRITICAL ${ch} 回 — 玉 +5`, "#ff2bd6", Math.min(5, 2 + ch / 5)); }
  }
  addBreak(base, x, y, z, o) {
    o = o || {};
    this.combo += o.n != null ? o.n : 1;
    this.comboT = COMBO_WINDOW + (this.perk.afterglow ? 1.2 : 0) + (this.odT > 0 ? 0.6 : 0);
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    const pts = Math.round(base * this.comboMult() * (this.odT > 0 ? 2 : 1) * (o.x || 1));
    this.score += pts;
    if (o.pop) this.fx.pop(x, y + 0.4, z, o.pop === true ? "+" + fmt(pts) : o.pop, o.cls || "");
    if (this.odT <= 0) {
      this.od = Math.min(1, this.od + (o.od != null ? o.od : 0.028) * (1 + Math.min(1.5, this.combo * 0.012)) * (this.perk.overcharge ? 1.5 : 1));
      if (this.od >= 1) this.startOD();
    }
    if (!o.quiet) this.audio.chime(this.combo, this.odT > 0);
    const n = this.el.comboN; if (n) { n.classList.remove("kick"); void n.offsetWidth; n.classList.add("kick"); }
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
    el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
    this.audio.praise(level || 1);
    this.post.hit(0.35);
  }
  /** freeze the sim for a beat (capped so chains don't stall the run) */
  stopFor(sec) { if (reduced) return; this.hitStop = Math.min(0.12, Math.max(this.hitStop, sec)); }
  startOD() {
    this.odMax = OD_TIME + (this.perk.overcharge ? 3 : 0);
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
    if (o.kind === "pane") { this.glassCount++; this.stats.kills++; this.tallyGlass(); if (o.special === "gold") this.jackpot(o); this.addBreak(80, x, y, z, { quiet: true }); }
    else if (o.kind === "crystal") { this.crystals++; this.streak++; this.balls_ += 3 + this.perk.crystal; this.fx.pop(x, y + 0.8, z, "+" + (3 + this.perk.crystal), "big"); this.addBreak(150, x, y, z, { quiet: true, od: 0.05 }); }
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
      if (dx * dx + dy * dy + dz * dz < 30) caught.push(o);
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
    this.balls_ += 8; this.audio.jackpot(); this.audio.ballAdd();
    this.fx.explode(p.x, p.y, p.z, 0xffd36a, 1.3, true);
    this.fx.ring(p.x, p.y, p.z, 0xffe08a, 0.3, 7, 0.6, 2);
    this.fx.pop(p.x, p.y + 1.1, p.z, "JACKPOT +8", "jack");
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
        this.zone = null; this.world.fogTarget = 210; this.gMul = 1; this.balls.g = 10.5 * Math.pow(0.7, this.perk.lowg); this.balls.wind = 0; this.zoneSpeed = 1; this.world.setMotes(null); this.world.setZoneMark(null);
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
    if (kind === "lowg") { this.gMul = 0.3; this.balls.g = 10.5 * 0.3 * Math.pow(0.7, this.perk.lowg); this.world.setMotes("lowg"); }
    if (kind === "highg") { this.gMul = 2.1; this.balls.g = 10.5 * 2.1 * Math.pow(0.7, this.perk.lowg); this.world.setMotes("highg"); }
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
    if (!this.perk.collector) return;
    this.collectN += 1;
    const need = this.perk.collector >= 2 ? 4 : 8;
    if (this.collectN >= need) { this.collectN = 0; this.balls_ += 1; this.audio.ballAdd(); }
  }
  orbHit() {
    if (this.odT > 0) { this.audio.cube(); this.post.hit(0.3); return; }   // overdrive shrugs orbs off
    this.audio.hit(); this.post.hit(0.7, true); this.shake = reduced ? 0.15 : 0.5; this.crack(0.8);
    if (this.god) return;
    if (this.perk.shield > 0) { this.perk.shield -= 1; this.banner("シールドが吸収 // 残り " + this.perk.shield); this.renderHUD(); return; }
    if (this.balls_ <= 0) { if (this.perk.revive > 0) { this.perk.revive -= 1; this.balls_ = 10; this.invuln = 2; this.banner("保険発動 // 玉 10 で続行"); this.renderHUD(); return; } this.die(); return; }
    this.balls_ = Math.max(0, this.balls_ - 5); this.streak = 0; this.multi = 1; this.endCombo(true);
    this.banner(`被弾 −5 // 残り ${this.balls_}`);
    this.renderHUD();
  }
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
    if (this.perk.shield > 0) { this.perk.shield -= 1; this.banner("シールドが吸収 // 残り " + this.perk.shield); this.renderHUD(); return; }
    if (this.balls_ <= 0) {
      if (this.perk.revive > 0) { this.perk.revive -= 1; this.balls_ = 10; this.invuln = 2.0; this.banner("保険発動 // 玉 10 で続行"); this.audio.stage(); this.renderHUD(); return; }
      this.die(); return;
    }
    const dmg = this.perk.cushion >= 2 ? 3 : (this.perk.cushion === 1 ? 5 : 8);
    this.balls_ = Math.max(0, this.balls_ - dmg);
    this.streak = 0; this.multi = 1; this.endCombo(true);
    if (bomb) this.detonate(it);
    this.banner(`−${dmg} // 残り ${this.balls_}`);
    this.renderHUD();
  }
  breakGlass(it, hit, b) {
    const pal = this.world.pal;
    if (b && b.grp) b.grp.hit = true;
    if (it.kind === "pane") {
      const crit = this.glass.isCrit(it, hit);
      const pierce = this.perk.pierce || this.odT > 0 || crit;
      if (!pierce && this.glass.crackLayer(it, hit, pal)) { this.audio.crack(); b.v.multiplyScalar(0.55); this.addBreak(20, 0, 0, 0, { quiet: true, n: 0 }); return; }
      const special = it.special;
      this.glass.shatter(it, hit, pal, this.world);
      this.glassCount++; this.stats.kills++;
      const area = it.w * it.h;
      this.audio.glass(Math.min(1, area / 10));
      this.post.hit(0.18 + (it.must ? 0.12 : 0));
      b.broke += 1;
      b.v.multiplyScalar(pierce ? 0.98 : 0.82);
      const px = it.g.position.x, py = it.g.position.y, pz = it.g.position.z;
      // CLOSE!: a must pane taken at the last moment pays double
      const close = it.must && this.camZ - pz < 4.5;
      this.addBreak(Math.round(60 + area * 12) * (it.armor ? 2 : 1), px, py, pz, close ? { x: 2, n: 2, pop: "CLOSE!", cls: "close" } : { pop: this.combo >= 9 });
      if (it.must || area > 6) this.stopFor(close ? 0.075 : 0.045);
      if (special === "gold") this.jackpot(it);
      if (special === "bomb") this.detonate(it);
      if (crit) this.critHit(it, hit);
      if (this.perk.shock) {   // chain: neighbours within 3 m (6 m with 破砕拡大) go too
        const R2 = this.perk.shock2 ? 36 : 9;
        for (const o of this.glass.items) {
          if (!o.alive || o.kind !== "pane" || o === it) continue;
          const dx = o.g.position.x - px, dy = o.g.position.y - py, dz = o.g.position.z - pz;
          if (dx * dx + dy * dy + dz * dz < R2) { this.glass.shatter(o, null, pal, this.world); this.chainReward(o); }
        }
      }
      if (this.perk.shards && Math.random() < 0.35) {   // a shard flies on and takes the next pane
        let best = null, bd = 9;
        for (const o of this.glass.items) { if (!o.alive || o.kind !== "pane" || o === it) continue; const dz = pz - o.g.position.z; if (dz > 0 && dz < bd) { bd = dz; best = o; } }
        if (best) { this.glass.shatter(best, null, pal, this.world); this.chainReward(best); this.fx.pop(best.g.position.x, best.g.position.y + 0.5, best.g.position.z, "破片", ""); }
      }
      this.tallyGlass();
    } else if (it.kind === "crystal") {
      this.glass.shatter(it, null, pal, this.world);
      this.crystals++; this.streak++;
      this.balls_ += 3 + this.perk.crystal;
      this.addBreak(150, it.g.position.x, it.g.position.y, it.g.position.z, { od: 0.05 });
      const before = this.multi;
      const t2 = this.perk.streaker ? 6 : 10, t3 = this.perk.streaker ? 12 : 20;
      this.multi = this.streak >= t3 ? 3 : (this.streak >= t2 ? 2 : 1);
      if (this.perk.resonance) {   // neighbours within 4 m ring too
        const px = it.g.position.x, py = it.g.position.y, pz = it.g.position.z;
        for (const o of this.glass.items) {
          if (!o.alive || o.kind !== "crystal" || o === it) continue;
          const dx = o.g.position.x - px, dy = o.g.position.y - py, dz = o.g.position.z - pz;
          if (dx * dx + dy * dy + dz * dz < 16) { this.glass.shatter(o, null, pal, this.world); this.chainReward(o); }
        }
      }
      this.audio.crystal(this.streak);
      this.fx.pop(it.g.position.x, it.g.position.y + 0.8, it.g.position.z, "+" + (3 + this.perk.crystal), "big");
      if (this.multi > before) { this.audio.multi(this.multi); this.banner(`MULTI ×${this.multi} // 玉が ${this.multi} 個ずつ飛ぶ`); }
      b.v.multiplyScalar(0.7);
    } else if (it.kind === "orb") {
      this.glass.shatter(it, null, pal, this.world);
      this.audio.cube(); this.fx.pop(it.g.position.x, it.g.position.y + 0.5, it.g.position.z, "迎撃", "");
      this.addBreak(40, 0, 0, 0, {});
      b.v.multiplyScalar(0.7);
    } else {
      this.glass.shatter(it, null, pal, this.world);
      this.glassCount++; this.stats.kills++;
      this.balls_ += 1;
      this.audio.cube();
      this.fx.pop(it.g.position.x, it.g.position.y + 0.6, it.g.position.z, "+1", "");
      this.addBreak(60, 0, 0, 0, {});
      b.v.multiplyScalar(0.75);
    }
    this.renderHUD();
  }

  collide() {
    const items = this.glass.items;
    // balls vs glass
    for (const b of this.balls.items) {
      if (!b.alive) continue;
      for (const it of items) {
        if (!it.alive || it.age < 0.26) continue;
        const gz = it.g.position.z;
        if (Math.abs(gz - b.p.z) > 6) continue;
        if (it.kind === "pane") { const h = this.glass.hitPane(it, b.pp, b.p, BALL_R); if (h) { this.breakGlass(it, h, b); } }
        else if (it.kind === "metal") { if (this.glass.bounceMetal(it, b, BALL_R * this.balls.scale)) { this.audio.clang(); this.fx.glints(b.p.x, b.p.y, b.p.z, this.world.pal.primary.getHex(), 6); } }
        else if (it.kind === "core") { if (this.glass.hitSolid(it, b.pp, b.p, BALL_R * this.balls.scale)) { if (b.grp) b.grp.hit = true; this.coreHit(it); } }
        else if (it.kind === "turret") { if (this.glass.hitSolid(it, b.pp, b.p, BALL_R)) { b.v.multiplyScalar(-0.4); this.audio.clang(); } }
        else if (this.glass.hitSolid(it, b.pp, b.p, BALL_R * this.balls.scale)) this.breakGlass(it, null, b);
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
    const mod = 1 + 0.22 * Math.sin(this.dist * 0.021 + 1.2) + 0.08 * Math.sin(this.dist * 0.061);
    const target = Math.min(30, 9.5 + this.stageIdx * 1.8) * mod * this.zoneSpeed * Math.pow(0.85, this.perk.brake) * Math.pow(1.2, this.perk.hurry) * (this.odT > 0 ? 1.25 : 1);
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
    if (this.perk.regen) { this.regenT += dt; if (this.regenT > 5 / this.perk.regen) { this.regenT = 0; this.balls_ += 1; this.audio.ballAdd(); } }
    // 予知: slow time when a must-break pane is close and still standing
    let slow = 1;
    if (this.perk.slow) for (const it of this.glass.items) { if (it.alive && it.kind === "pane" && it.must && it.z < this.camZ && it.z > this.camZ - 12) { slow = 0.55; break; } }
    this.timeScale += (slow - this.timeScale) * Math.min(1, dt * 6);
    // stage boundaries
    if (!this.gatePlaced && this.camZ - 220 < this.nextGate) { this.world.placeGate(this.nextGate + 7, this.stageIdx + 1); this.gatePlaced = true; }
    if (this.camZ <= this.nextGate) {
      // PERFECT: a whole stage without a single MISS
      if (this.stageMiss === 0 && this.stageThrows >= 8) {
        const bonus = 3000 * (this.stageIdx + 1); this.score += bonus; this.balls_ += 8; this.perfects = (this.perfects || 0) + 1;
        setTimeout(() => { if (this.state === "play") this.praise("PERFECT", `ノーミス通過 +${fmt(bonus)} — 玉 +8`, "#ffe08a", 5); }, 700);
      }
      this.stageMiss = 0; this.stageThrows = 0;
      this.stageIdx += 1; this.gatePlaced = false; this.nextGate -= STAGE_LEN;
      const S = STAGES[this.stageIdx % STAGES.length];
      this.world.setStage(this.stageIdx); this.world.gatePulse(this.camZ);
      this.applyTheme(S);
      this.audio.stage(); this.audio.padChord(S.chord); this.audio.setMusic(this.audio.level, S.chord);
      this.score += 2000 * (this.stageIdx);
      this.banner(`STAGE ${pad2(this.stageIdx + 1)} // ${S.jp} — ${THEME_NAME[S.theme] || S.id}`);
      this.post.hit(0.5);
      this.fx.ring(0, HALL_H / 2, this.camZ - 2, S.primary, 1, 14, 0.9, 2);
      if (this.stageIdx + 1 > this.stats.wave) { this.stats.wave = this.stageIdx + 1; this.saveStats(); }
      if (this.perk.interest) this.balls_ = Math.round(this.balls_ * Math.pow(1.25, this.perk.interest));
      if (this.perk.hurry) this.balls_ += 8 * this.perk.hurry;
    }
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
    const playing = this.state === "play", paused = this.state === "pause" || this.state === "pick";
    let simDt = paused ? 0 : dt * (playing ? this.timeScale : 1);
    if (this.hitStop > 0 && playing) { this.hitStop -= dt; simDt *= 0.04; }
    else if (this.critSlow > 0 && playing && !reduced) { this.critSlow -= dt; simDt *= 0.4 + 0.6 * (1 - this.critSlow / 0.35); }
    if (playing) { this.input.update(dt); this.step(simDt); if (this.autoThrow) { this.autoT += dt; if (this.autoT > 0.45) { this.autoT = 0; this.throw((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3); } }
      if (this.autoAim) { this.autoT += dt; if (this.autoT > 0.4) { this.autoT = 0; this.aimBot(); } } }
    if (this.state === "dead") { this.deadT += dt; if (this.deadT > 1.3 && this.el.overlay.hidden) this.showDead(); }

    // camera advance
    this.camPrev.copy(this.camPos);
    let v = playing ? this.speed : (this.state === "dead" ? Math.max(0, this.speed * (1 - this.deadT * 1.5)) : 4.5);
    if (paused) v = 0;
    this.camZ -= v * simDt;
    // magnet targets: live crystals near the camera
    if (this.perk.magnet || this.perk.homing) {
      const m = [];
      for (const it of this.glass.items) {
        if (!it.alive) continue;
        if (this.perk.magnet && it.kind === "crystal") m.push(it.g.position);
        else if (this.perk.homing && it.kind === "pane" && it.must) m.push(it.g.position);
      }
      this.balls.magnets = m; if (!this.perk.magnet) { this.balls.magnetK = 18; }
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
      const passed = this.glass.update(simDt, this.t, this.camZ, this.world.pal);
      if (playing) for (const it of passed) if (it.kind === "core") this.banner("CORE を逃した");
      this.world.solidsNear(this.camZ - 20, 60, this._solids);
      this.balls.update(simDt, this._solids, (p, vel) => { this.audio.bounce(vel); this.fx.glints(p.x, p.y, p.z, this.world.pal.primary.getHex(), 3); });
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
  }

  dispose() { this.setActive(false); window.removeEventListener("resize", this.onResize); this.renderer.dispose(); }
}
