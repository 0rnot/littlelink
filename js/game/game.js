/* 創造的破壊 // game.js — first-person glide, throw, break. Loop, stages, collisions, HUD, persistence. */
import * as THREE from "three";
import { STAGES } from "./palette.js";
import { Post } from "./post.js";
import { World, HALL_H } from "./world.js";
import { Glass } from "./glass.js";
import { ShardClouds } from "./shatter.js";
import { Balls, BALL_R } from "./balls.js";
import { FX } from "./fx.js";
import { Audio } from "./audio.js";
import { Input } from "./input.js";
import { Path } from "./path.js";

const KEY = "sozoteki";
const STAGE_LEN = 360;           // metres per stage
const CAM_Y = 1.7;
const START_BALLS = 25;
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
];
const PERK_KEYS = ["multi", "spread", "fast", "lowg", "bouncy", "rapid", "homing", "pierce", "big", "shock", "shock2", "shards", "collector", "magnet", "magnet2", "crystal", "resonance", "streaker", "radar", "bounty", "regen", "thrift", "interest", "cushion", "shield", "revive", "slow", "brake", "hurry", "laststand"];

function loadStats() {
  try { return Object.assign({ best: 0, runs: 0, kills: 0, wave: 0 }, JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { return { best: 0, runs: 0, kills: 0, wave: 0 }; }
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
    };
    this.stats = loadStats();
    this.el.best.textContent = fmt(this.stats.best);

    /* renderer */
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;
    this.maxPR = Math.min(window.devicePixelRatio || 1, isTouch ? 1.4 : 1.75);
    this.pr = this.maxPR;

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
    this.glass.camTarget = this.camPos;
    this.glass.onFire = (t) => this.turretFire(t);
    this.balls = new Balls(this.scene);
    this.audio = new Audio();
    this.post = new Post(this.renderer, this.scene, this.camera, { bloomStrength: reduced ? 0.25 : 0.38, radius: 0.22, threshold: 0.9, reduced });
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
    document.addEventListener("mutechange", () => { this.renderMute(); this.audio.padMute(); });
    this.renderMute();
    this.showTitle();
    this.skip = 0; this.noPost = /[?&]nopost/.test(location.search); this.autoThrow = /[?&]auto=throw/.test(location.search); this.autoT = 0; this.god = /[?&]god/.test(location.search); this.autoPick = /[?&]autopick/.test(location.search);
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
      if (this.state === "play") this.audio.padOn(STAGES[this.stageIdx % STAGES.length].chord);
    } else {
      this.input.enabled = false;
      if (this.state === "play") this.togglePause(true);
      this.audio.padOff();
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
    this.zone = null; this.nextZoneZ = -260; this.gMul = 1; this.zoneSpeed = 1;
    if (this.balls) this.balls.wind = 0; if (this.world) { this.world.setMotes(null); this.world.fogTarget = 210; }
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
    this.stage.style.setProperty("--cd-accent", "#" + new THREE.Color(STAGES[0].primary).getHexString());
    this.glass.nextZ = -40;
    this.input.reset();
    this.state = "play";
    this.el.overlay.hidden = true;
    this.stage.classList.add("playing");
    this.renderPerks();
    this.stats.runs += 1; this.saveStats();
    this.audio.resume(); this.audio.start(); this.audio.padOn(STAGES[0].chord);
    this.banner(`STAGE 01 // ${STAGES[0].jp} ${STAGES[0].id}`);
    this.renderHUD();
  }
  die() {
    this.state = "dead"; this.deadT = 0;
    this.stage.classList.remove("playing");
    this.post.hit(1, true); this.shake = reduced ? 0.2 : 1;
    this.crack(3);
    this.audio.padOff(); this.audio.dead();
    if (this.dist > this.stats.best) this.stats.best = Math.round(this.dist);
    if (this.stageIdx + 1 > this.stats.wave) this.stats.wave = this.stageIdx + 1;
    this.saveStats();
    this.el.best.textContent = fmt(this.stats.best);
  }
  togglePause(force) {
    if (this.state === "play") {
      this.state = "pause";
      this.audio.padOff();
      this.el.overlay.hidden = false;
      this.el.overlay.innerHTML = `<div class="cd-card"><p class="cd-k">// PAUSED</p><h2 class="cd-h">一時停止</h2>
        <p class="cd-sub">${fmt(this.dist)} m — STAGE ${pad2(this.stageIdx + 1)} — 玉 ${this.balls_}</p>
        <button class="cd-btn cd-start" data-act="resume" type="button">RESUME</button>
        <p class="cd-hint">${isTouch ? "タップで再開" : "Space / P / クリックで再開"}</p></div>`;
    } else if (this.state === "pause" && !force) {
      this.state = "play";
      this.el.overlay.hidden = true;
      this.audio.padOn(STAGES[this.stageIdx % STAGES.length].chord);
      this.last = performance.now();
    }
  }
  toggleMute() {
    if (window.Casino) window.Casino.setMuted(!window.Casino.muted);
    this.renderMute(); this.audio.padMute();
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
      <p class="cd-body">止まらない廊下を進む。ガラスは玉で割る。<br>結晶を割ると玉が増え、割り損ねた板にぶつかると 10 個失う。<br>玉が 0 のときにぶつかったら、そこまで。<br>360 m ごとに景色が変わる。金色の CORE を撃ち抜くと強化を 1 つ選べる。</p>
      <button class="cd-btn cd-start" data-act="start" type="button">${isTouch ? "TAP TO ENTER" : "CLICK TO ENTER"}</button>
      <p class="cd-hint">${isTouch ? "タップした場所へ投げる ／ 長押しで連投" : "クリックした場所へ投げる ／ 長押しで連投 ／ Space: 正面へ ／ P: 一時停止 ／ M: 音"}</p>
      <p class="cd-fine">BEST ${fmt(this.stats.best)} m — 出撃 ${this.stats.runs} 回 — 割ったガラス ${fmt(this.stats.kills)}</p>
    </div>`;
  }
  showDead() {
    this.el.overlay.hidden = false;
    const isBest = Math.round(this.dist) >= this.stats.best && this.dist > 0;
    this.el.overlay.innerHTML = `<div class="cd-card">
      <p class="cd-k">// SIGNAL LOST</p>
      <h2 class="cd-h">${isBest ? "記録更新" : "衝突"}</h2>
      <p class="cd-big">${fmt(this.dist)}<small> m</small></p>
      <p class="cd-sub">STAGE ${pad2(this.stageIdx + 1)} — 割ったガラス ${this.glassCount} — BEST ${fmt(this.stats.best)} m</p>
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
    this.throwT = this.perk.rapid ? 0.05 : 0.09;
    if (!(this.perk.thrift && Math.random() < 0.25 * this.perk.thrift)) this.balls_ -= 1;
    // origin: low right of the camera (a hand); direction: through the tap point
    const cam = this.camera;
    this._o.set(0.32, -0.42, -0.5).applyQuaternion(cam.quaternion).add(cam.position);
    this._d.set(nx, ny, 1).unproject(cam).sub(this._o).normalize();   // far-plane point → true ray
    // slight upward bias so long throws arc rather than dive
    this._d.y += 0.045; this._d.normalize();
    this._camV.copy(this._fwd).multiplyScalar(this.speed);
    let n = this.multi + this.perk.multi;
    if (this.perk.laststand && this.balls_ <= 5) n = Math.max(n, 3);
    const sp = 27 * (1 + 0.3 * this.perk.fast);
    for (let i = 0; i < n; i++) {
      const d = this._v.copy(this._d);
      if (n > 1) { const a = (i - (n - 1) / 2) * 0.05; d.x += a; d.normalize(); }
      this.balls.throw(this._o, d, sp, this._camV);
    }
    if (this.perk.spread) for (const a of [-0.16, 0.16]) { const d = this._v.copy(this._d); d.x += a; d.y += 0.02; d.normalize(); this.balls.throw(this._o, d, sp * 0.95, this._camV); }
    this.audio.throw();
    this.renderHUD();
  }
  coreHit(it) {
    const p = it.g.position;
    this.fx.explode(p.x, p.y, p.z, 0xffb84a, 0.8, true);
    this.fx.ring(p.x, p.y, p.z, 0xffe2a8, 0.3, 6, 0.6, 2);
    this.fx.pop(p.x, p.y + 0.8, p.z, "CORE", "big");
    this.glass.kill(it);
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
  /* zones: fog (visibility) / low-g / high-g stretches, 1–2 per stage from stage 2 */
  updateZones() {
    if (this.zone) {
      if (this.camZ < this.zone.z1) { // leave
        this.zone = null; this.world.fogTarget = 210; this.gMul = 1; this.balls.g = 10.5 * Math.pow(0.7, this.perk.lowg); this.balls.wind = 0; this.zoneSpeed = 1; this.world.setMotes(null); this.banner("区画を抜けた");
      }
      return;
    }
    if (this.stageIdx >= 1 && this.camZ < this.nextZoneZ) {
      const kinds = ["fog", "lowg", "highg", "wind", "boost", "dark"]; const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const len = 80 + Math.random() * 60;
      this.zone = { kind, z0: this.camZ, z1: this.camZ - len };
      this.nextZoneZ = this.camZ - len - 130 - Math.random() * 120;
      if (kind === "fog") { this.world.fogTarget = 58; this.banner("視界不良区画 // 見えてから投げるしかない"); }
      if (kind === "dark") { this.world.fogTarget = 34; this.banner("暗黒区画 // 光る辺だけが頼り"); }
      if (kind === "lowg") { this.gMul = 0.3; this.balls.g = 10.5 * 0.3 * Math.pow(0.7, this.perk.lowg); this.world.setMotes("lowg"); this.banner("低重力区画 // 玉が落ちない"); }
      if (kind === "highg") { this.gMul = 2.1; this.balls.g = 10.5 * 2.1 * Math.pow(0.7, this.perk.lowg); this.world.setMotes("highg"); this.banner("高重力区画 // 玉がすぐ落ちる。上を狙え"); }
      if (kind === "wind") { const w = (Math.random() < 0.5 ? -1 : 1) * (5 + this.stageIdx * 0.6); this.balls.wind = w; this.world.setMotes("wind", w * 0.8); this.banner(`横風区画 // ${w < 0 ? "左" : "右"}へ流される`); }
      if (kind === "boost") { this.zoneSpeed = 1.35; this.world.setMotes("boost"); this.banner("加速区画 // 反応で撃て"); }
      this.audio.stage();
    }
  }
  tallyGlass() {
    if (!this.perk.collector) return;
    this.collectN += 1;
    const need = this.perk.collector >= 2 ? 4 : 8;
    if (this.collectN >= need) { this.collectN = 0; this.balls_ += 1; this.audio.ballAdd(); }
  }
  orbHit() {
    this.audio.hit(); this.post.hit(0.7, true); this.shake = reduced ? 0.15 : 0.5; this.crack(0.8);
    if (this.god) return;
    if (this.perk.shield > 0) { this.perk.shield -= 1; this.banner("シールドが吸収 // 残り " + this.perk.shield); this.renderHUD(); return; }
    if (this.balls_ <= 0) { if (this.perk.revive > 0) { this.perk.revive -= 1; this.balls_ = 10; this.invuln = 2; this.banner("保険発動 // 玉 10 で続行"); this.renderHUD(); return; } this.die(); return; }
    this.balls_ = Math.max(0, this.balls_ - 5); this.streak = 0; this.multi = 1;
    this.banner(`被弾 −5 // 残り ${this.balls_}`);
    this.renderHUD();
  }
  hitCamera(it, hit) {
    // passing through unbroken glass
    this.glass.shatter(it, hit, this.world.pal, this.world);
    this.glassCount++; this.stats.kills++;
    this.audio.glass(1); this.audio.hit();
    this.post.hit(1, true); this.shake = reduced ? 0.25 : 0.9;
    this.crack(1 + Math.random());
    if (this.god) { this.renderHUD(); return; }
    if (this.perk.shield > 0) { this.perk.shield -= 1; this.banner("シールドが吸収 // 残り " + this.perk.shield); this.renderHUD(); return; }
    if (this.balls_ <= 0) {
      if (this.perk.revive > 0) { this.perk.revive -= 1; this.balls_ = 10; this.invuln = 2.0; this.banner("保険発動 // 玉 10 で続行"); this.audio.stage(); this.renderHUD(); return; }
      this.die(); return;
    }
    const dmg = this.perk.cushion >= 2 ? 3 : (this.perk.cushion === 1 ? 6 : 10);
    this.balls_ = Math.max(0, this.balls_ - dmg);
    this.streak = 0; this.multi = 1;
    this.banner(`−${dmg} // 残り ${this.balls_}`);
    this.renderHUD();
  }
  breakGlass(it, hit, b) {
    const pal = this.world.pal;
    if (it.kind === "pane") {
      if (!this.perk.pierce && this.glass.crackLayer(it, hit, pal)) { this.audio.crack(); b.v.multiplyScalar(0.55); return; }
      this.glass.shatter(it, hit, pal, this.world);
      this.glassCount++; this.stats.kills++;
      this.audio.glass(Math.min(1, it.w * it.h / 10));
      this.post.hit(0.18);
      b.broke += 1;
      b.v.multiplyScalar(this.perk.pierce ? 0.98 : 0.82);
      const px = it.g.position.x, py = it.g.position.y, pz = it.g.position.z;
      if (this.perk.shock) {   // chain: neighbours within 3 m (6 m with 破砕拡大) go too
        const R2 = this.perk.shock2 ? 36 : 9;
        for (const o of this.glass.items) {
          if (!o.alive || o.kind !== "pane" || o === it) continue;
          const dx = o.g.position.x - px, dy = o.g.position.y - py, dz = o.g.position.z - pz;
          if (dx * dx + dy * dy + dz * dz < R2) { this.glass.shatter(o, null, pal, this.world); this.glassCount++; this.stats.kills++; this.tallyGlass(); }
        }
      }
      if (this.perk.shards && Math.random() < 0.35) {   // a shard flies on and takes the next pane
        let best = null, bd = 9;
        for (const o of this.glass.items) { if (!o.alive || o.kind !== "pane" || o === it) continue; const dz = pz - o.g.position.z; if (dz > 0 && dz < bd) { bd = dz; best = o; } }
        if (best) { this.glass.shatter(best, null, pal, this.world); this.glassCount++; this.stats.kills++; this.tallyGlass(); this.fx.pop(best.g.position.x, best.g.position.y + 0.5, best.g.position.z, "破片", ""); }
      }
      this.tallyGlass();
    } else if (it.kind === "crystal") {
      this.glass.shatter(it, null, pal, this.world);
      this.crystals++; this.streak++;
      this.balls_ += 3 + this.perk.crystal;
      const before = this.multi;
      const t2 = this.perk.streaker ? 6 : 10, t3 = this.perk.streaker ? 12 : 20;
      this.multi = this.streak >= t3 ? 3 : (this.streak >= t2 ? 2 : 1);
      if (this.perk.resonance) {   // neighbours within 4 m ring too
        const px = it.g.position.x, py = it.g.position.y, pz = it.g.position.z;
        for (const o of this.glass.items) {
          if (!o.alive || o.kind !== "crystal" || o === it) continue;
          const dx = o.g.position.x - px, dy = o.g.position.y - py, dz = o.g.position.z - pz;
          if (dx * dx + dy * dy + dz * dz < 16) { this.glass.shatter(o, null, pal, this.world); this.crystals++; this.streak++; this.balls_ += 3 + this.perk.crystal; this.fx.pop(o.g.position.x, o.g.position.y + 0.8, o.g.position.z, "+" + (3 + this.perk.crystal), "big"); }
        }
      }
      this.audio.crystal(this.streak);
      this.fx.pop(it.g.position.x, it.g.position.y + 0.8, it.g.position.z, "+" + (3 + this.perk.crystal), "big");
      if (this.multi > before) { this.audio.multi(this.multi); this.banner(`MULTI ×${this.multi} // 玉が ${this.multi} 個ずつ飛ぶ`); }
      b.v.multiplyScalar(0.7);
    } else if (it.kind === "orb") {
      this.glass.shatter(it, null, pal, this.world);
      this.audio.cube(); this.fx.pop(it.g.position.x, it.g.position.y + 0.5, it.g.position.z, "迎撃", "");
      b.v.multiplyScalar(0.7);
    } else {
      this.glass.shatter(it, null, pal, this.world);
      this.glassCount++; this.stats.kills++;
      this.balls_ += 1;
      this.audio.cube();
      this.fx.pop(it.g.position.x, it.g.position.y + 0.6, it.g.position.z, "+1", "");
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
        else if (it.kind === "core") { if (this.glass.hitSolid(it, b.pp, b.p, BALL_R * this.balls.scale)) { this.coreHit(it); } }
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
    const target = Math.min(30, 8.5 + this.stageIdx * 1.8) * mod * this.zoneSpeed * Math.pow(0.85, this.perk.brake) * Math.pow(1.2, this.perk.hurry);
    this.speed += (target - this.speed) * Math.min(1, dt * 0.6);
    this.path.gain = 1 + Math.min(0.6, this.stageIdx * 0.1);
    if (this.perk.regen) { this.regenT += dt; if (this.regenT > 5 / this.perk.regen) { this.regenT = 0; this.balls_ += 1; this.audio.ballAdd(); } }
    // 予知: slow time when a must-break pane is close and still standing
    let slow = 1;
    if (this.perk.slow) for (const it of this.glass.items) { if (it.alive && it.kind === "pane" && it.must && it.z < this.camZ && it.z > this.camZ - 12) { slow = 0.55; break; } }
    this.timeScale += (slow - this.timeScale) * Math.min(1, dt * 6);
    // stage boundaries
    if (!this.gatePlaced && this.camZ - 220 < this.nextGate) { this.world.placeGate(this.nextGate + 7); this.gatePlaced = true; }
    if (this.camZ <= this.nextGate) {
      this.stageIdx += 1; this.gatePlaced = false; this.nextGate -= STAGE_LEN;
      const S = STAGES[this.stageIdx % STAGES.length];
      this.world.setStage(this.stageIdx); this.world.gatePulse(this.camZ);
      this.stage.style.setProperty("--cd-accent", "#" + new THREE.Color(S.primary).getHexString());
      this.audio.stage(); this.audio.padChord(S.chord);
      this.banner(`STAGE ${pad2(this.stageIdx + 1)} // ${S.jp} ${S.id}`);
      this.post.hit(0.5);
      this.fx.ring(0, HALL_H / 2, this.camZ - 2, S.primary, 1, 14, 0.9, 2);
      if (this.stageIdx + 1 > this.stats.wave) { this.stats.wave = this.stageIdx + 1; this.saveStats(); }
      if (this.perk.interest) this.balls_ = Math.round(this.balls_ * Math.pow(1.25, this.perk.interest));
      if (this.perk.hurry) this.balls_ += 8 * this.perk.hurry;
    }
    this.glass.populate(this.camZ, this.stageIdx, CAM_Y, 200);
    this.updateZones();
  }

  frame(now) {
    this.raf = requestAnimationFrame((t) => this.frame(t));
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000 || 0.016));   // rAF timestamps can precede performance.now()
    this.last = now;
    this.frameAcc += dt; this.frameN++;
    if (this.frameAcc > 2.5) {
      const avg = this.frameAcc / this.frameN;
      if (avg > 1 / 34 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.25); this.resize(); }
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
    const simDt = paused ? 0 : dt * (playing ? this.timeScale : 1);
    if (playing) { this.input.update(dt); this.step(simDt); if (this.autoThrow) { this.autoT += dt; if (this.autoT > 0.45) { this.autoT = 0; this.throw((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3); } } }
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
      this.world.update(simDt, this.camZ, this.stageIdx);
      const passed = this.glass.update(simDt, this.t, this.camZ, this.world.pal);
      if (playing) for (const it of passed) if (it.kind === "core") this.banner("CORE を逃した");
      this.world.solidsNear(this.camZ - 20, 60, this._solids);
      this.balls.update(simDt, this._solids, (p, vel) => { this.audio.bounce(vel); this.fx.glints(p.x, p.y, p.z, this.world.pal.primary.getHex(), 3); });
      this.balls.trailColor.copy(this.world.pal.primary);
      this.balls.mat.color.copy(this.world.pal.ball);
      this.shards.update(simDt, this.camPos);
      this.fx.update(simDt, 0, this.camera, this.w, this.h);
      if (playing) this.collide(); else if (this.state !== "pause") this.attractCollide();
      this.post.update(dt, this.t);
      // vignette tint follows the palette a little
    }
    if (playing) { this.dist = -this.camZ; this.renderHUD(); }
  }

  dispose() { this.setActive(false); window.removeEventListener("resize", this.onResize); this.renderer.dispose(); }
}
