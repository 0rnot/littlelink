/* 創造的破壊 // game.js — loop, spawner, collisions, HUD, persistence */
import * as THREE from "three";
import { C } from "./palette.js";
import { Post } from "./post.js";
import { World } from "./world.js";
import { Ship } from "./ship.js";
import { Enemies, TYPES } from "./enemies.js";
import { FX } from "./fx.js";
import { Audio } from "./audio.js";
import { Input } from "./input.js";

const KEY = "sozoteki";
const SPAWN_Z = -150;
const WAVE_SEC = 26;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = matchMedia("(hover: none)").matches;

function loadStats() {
  try { return Object.assign({ best: 0, runs: 0, kills: 0, wave: 0 }, JSON.parse(localStorage.getItem(KEY) || "{}")); }
  catch (e) { return { best: 0, runs: 0, kills: 0, wave: 0 }; }
}
function fmt(n) { return Math.round(n).toLocaleString("en-US"); }
function pad2(n) { return String(n).padStart(2, "0"); }

export class Game {
  constructor(stage) {
    this.stage = stage;
    this.canvas = stage.querySelector("#cd-canvas");
    this.hud = stage.querySelector(".cd-hud");
    this.$ = (s) => stage.querySelector(s);
    this.el = {
      score: this.$("#cd-score"), best: this.$("#cd-best"), wave: this.$("#cd-wave"),
      shield: this.$("#cd-shield"), mult: this.$("#cd-mult"), burst: this.$("#cd-burst"),
      banner: this.$("#cd-banner"), overlay: this.$("#cd-overlay"),
      burstBtn: this.$("#cd-burstbtn"), muteBtn: this.$("#cd-mute"), pauseBtn: this.$("#cd-pause"),
      fps: this.$("#cd-fps"),
    };
    this.stats = loadStats();
    this.el.best.textContent = fmt(this.stats.best);

    /* renderer */
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false });
    this.renderer.setClearColor(C.bg, 1);
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.maxPR = Math.min(window.devicePixelRatio || 1, isTouch ? 1.35 : 1.6);
    this.pr = this.maxPR;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(C.bg, 90, 300);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 700);
    this.camera.position.set(0, 3.2, 9);
    this.camBase = new THREE.Vector3(0, 3.2, 9);
    this.look = new THREE.Vector3(0, 1.8, -30);

    this.world = new World(this.scene);
    this.ship = new Ship(this.scene);
    this.enemies = new Enemies(this.scene);
    this.fx = new FX(this.scene, this.hud);
    this.audio = new Audio();
    this.post = new Post(this.renderer, this.scene, this.camera, { bloomStrength: reduced ? 0.6 : 0.85, reduced });
    this.input = new Input(stage, this.ship.bounds);

    this.state = "title";
    this.active = false;
    this.raf = 0;
    this.last = 0;
    this.t = 0;
    this.frameAcc = 0; this.frameN = 0; this.fpsT = 0;
    this.shake = 0;
    this.resetRun();

    /* wiring */
    this.input.tapOnce = () => { if (this.state === "title" || this.state === "dead") this.start(); else if (this.state === "pause") this.togglePause(); };
    this.input.burstCb = () => this.burst();
    this.input.pauseCb = () => { if (this.state === "play" || this.state === "pause") this.togglePause(); };
    this.input.muteCb = () => this.toggleMute();
    this.input.anyCb = () => this.audio.resume();
    this.el.burstBtn.addEventListener("click", (e) => { e.stopPropagation(); this.audio.resume(); this.burst(); });
    this.el.muteBtn.addEventListener("click", (e) => { e.stopPropagation(); this.toggleMute(); });
    this.el.pauseBtn.addEventListener("click", (e) => { e.stopPropagation(); if (this.state === "play" || this.state === "pause") this.togglePause(); });
    this.el.overlay.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b && b.dataset.act === "start") { this.audio.resume(); this.start(); } });
    document.addEventListener("mutechange", () => this.renderMute());
    this.renderMute();
    this.showTitle();
    // ?cd=auto — start immediately (used for screenshots / smoke tests)
    this.skip = 0;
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
      this.input.enabled = true;
      this.last = performance.now();
      this.resize();
      if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
    } else {
      this.input.enabled = false;
      if (this.state === "play") this.togglePause(true);
      this.audio.hum(false, 1);
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    }
  }
  resize() {
    const w = this.stage.clientWidth || innerWidth, h = this.stage.clientHeight || innerHeight;
    this.w = w; this.h = h;
    this.renderer.setPixelRatio(this.pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.post.setSize(w, h, this.pr);
    // narrow screens: pull the camera back a touch so the lane fits
    this.camBase.z = w / h < 0.7 ? 11.5 : (w / h < 1 ? 10.2 : 9);
    this.camBase.y = w / h < 0.7 ? 3.8 : 3.2;
  }

  /* ---------- run state ---------- */
  resetRun() {
    this.score = 0; this.mult = 1; this.multT = 0; this.streak = 0;
    this.shield = 3; this.bursts = 2; this.wave = 1; this.waveT = 0; this.runKills = 0;
    this.time = 0; this.difficulty = 1; this.speedMul = 1; this.invuln = 0;
    this.spawnT = 1.2; this.fireT = 0; this.podSide = 0; this.deadT = 0; this.boost = 0;
    this.burstCharge = 0;
  }
  start() {
    this.enemies.clearAll(); this.fx.clearAll();
    this.resetRun();
    this.ship.reset(); this.ship.setVisible(true);
    this.input.reset();
    this.state = "play";
    this.el.overlay.hidden = true;
    this.stage.classList.add("playing");
    this.stats.runs += 1; this.saveStats();
    this.audio.resume(); this.audio.start(); this.audio.hum(true, 1);
    this.banner(`WAVE 01 // ${TYPES.tetra.name} ${TYPES.tetra.role} 出現`);
    this.renderHUD();
  }
  die() {
    this.state = "dead"; this.deadT = 0;
    this.stage.classList.remove("playing");
    this.fx.explode(this.ship.pos.x, this.ship.pos.y, 0, C.white, 2.2, true);
    this.fx.explode(this.ship.pos.x, this.ship.pos.y, 0, C.cyan, 1.6, true);
    this.ship.setVisible(false);
    this.post.hit(1, true); this.shake = reduced ? 0.2 : 1;
    this.audio.hum(false, 1); this.audio.dead();
    if (this.score > this.stats.best) this.stats.best = this.score;
    if (this.wave > this.stats.wave) this.stats.wave = this.wave;
    this.saveStats();
    this.el.best.textContent = fmt(this.stats.best);
  }
  togglePause(force) {
    if (this.state === "play" || force) {
      if (this.state !== "play") return;
      this.state = "pause";
      this.audio.hum(false, 1);
      this.el.overlay.hidden = false;
      this.el.overlay.innerHTML = `<div class="cd-card"><p class="cd-k">// PAUSED</p><h2 class="cd-h">一時停止</h2>
        <p class="cd-sub">SCORE ${fmt(this.score)} — WAVE ${pad2(this.wave)}</p>
        <button class="cd-btn cd-start" data-act="start" type="button">RESUME</button>
        <p class="cd-hint">${isTouch ? "タップで再開" : "Enter / P / クリックで再開"}</p></div>`;
      // "start" button on the pause card resumes rather than restarts
      const b = this.el.overlay.querySelector("[data-act=start]");
      b.dataset.act = "resume";
      b.addEventListener("click", (e) => { e.stopPropagation(); this.togglePause(); });
    } else if (this.state === "pause") {
      this.state = "play";
      this.el.overlay.hidden = true;
      this.audio.hum(true, this.speedMul);
      this.last = performance.now();
    }
  }
  toggleMute() {
    if (window.Casino) window.Casino.setMuted(!window.Casino.muted);
    this.renderMute();
    if (this.state === "play") this.audio.hum(true, this.speedMul);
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
      <h2 class="cd-h glitch" data-text="創造的破壊">創造的破壊</h2>
      <p class="cd-sub">CREATIVE DESTRUCTION</p>
      <p class="cd-body">多面体を撃つ。壊れた分だけ、次の幾何学が来る。<br>シールド 3。バーストで画面を掃除。連続撃破で倍率が上がる。</p>
      <button class="cd-btn cd-start" data-act="start" type="button">${isTouch ? "TAP TO ENGAGE" : "CLICK TO ENGAGE"}</button>
      <p class="cd-hint">${isTouch
        ? "指でドラッグ: 移動 ／ BURST ボタン or ダブルタップ: バースト"
        : "マウス or WASD / 矢印: 移動 ／ Space: バースト ／ P: 一時停止 ／ M: 音"}</p>
      <p class="cd-fine">BEST ${fmt(this.stats.best)} — 出撃 ${this.stats.runs} 回 — 撃破 ${fmt(this.stats.kills)}</p>
    </div>`;
  }
  showDead() {
    this.el.overlay.hidden = false;
    const isBest = this.score >= this.stats.best && this.score > 0;
    this.el.overlay.innerHTML = `<div class="cd-card">
      <p class="cd-k">// SIGNAL LOST</p>
      <h2 class="cd-h">${isBest ? "記録更新" : "機体消失"}</h2>
      <p class="cd-big">${fmt(this.score)}</p>
      <p class="cd-sub">WAVE ${pad2(this.wave)} — 撃破 ${this.runKills} — BEST ${fmt(this.stats.best)}</p>
      <button class="cd-btn cd-start" data-act="start" type="button">${isTouch ? "TAP TO RE-ENTER" : "CLICK TO RE-ENTER"}</button>
      <p class="cd-hint">壊した分は、記録に残ります。</p>
    </div>`;
  }
  banner(text) {
    const b = this.el.banner;
    b.textContent = text; b.classList.remove("show"); void b.offsetWidth; b.classList.add("show");
  }
  renderHUD() {
    this.el.score.textContent = fmt(this.score);
    this.el.wave.textContent = "WAVE " + pad2(this.wave);
    this.el.mult.textContent = "×" + this.mult;
    this.el.mult.classList.toggle("hot", this.mult >= 4);
    const sh = this.el.shield.children;
    for (let i = 0; i < sh.length; i++) sh[i].classList.toggle("on", i < this.shield);
    const bu = this.el.burst.children;
    for (let i = 0; i < bu.length; i++) bu[i].classList.toggle("on", i < this.bursts);
    this.el.burstBtn.disabled = this.bursts <= 0 || this.state !== "play";
  }

  /* ---------- gameplay ---------- */
  burst() {
    if (this.state !== "play" || this.bursts <= 0) return;
    this.bursts -= 1;
    this.world.burstPulse();
    this.fx.ring(this.ship.pos.x, this.ship.pos.y, 0, C.cyan, 1, 60, 0.9, 2);
    this.fx.ring(this.ship.pos.x, this.ship.pos.y, 0, C.white, 1, 40, 0.7, 1);
    this.fx.flash(this.ship.pos.x, this.ship.pos.y, 0, C.white, 8, 0.3);
    let n = 0;
    for (const e of [...this.enemies.active]) {
      if (e.z > -80) { this.killEnemy(e, 0.5, false); n++; }
    }
    for (const b of this.enemies.bullets) b.alive = false;
    this.post.hit(0.7); this.shake = reduced ? 0.15 : 0.7;
    this.audio.burst();
    this.boost = 1;
    this.banner(`BURST // ${n} 体を再構成`);
    this.renderHUD();
  }
  killEnemy(e, scoreMul, countStreak) {
    const T = e.T;
    const big = T === TYPES.dodeca || T === TYPES.icosa;
    const gain = Math.round(T.score * scoreMul * this.mult);
    this.score += gain;
    this.runKills += 1; this.stats.kills += 1;
    this.fx.explode(e.x, e.y, e.z, T.color, T.r, big);
    this.fx.pop(e.x, e.y + T.r, e.z, "+" + fmt(gain), big ? "big" : "");
    this.post.hit(big ? 0.35 : 0.08);
    if (big) this.shake = Math.max(this.shake, reduced ? 0.1 : 0.45);
    this.audio.explode(big);
    this.enemies.kill(e);
    if (countStreak) {
      this.streak += 1; this.multT = 3.2;
      if (this.streak % 5 === 0 && this.mult < 8) { this.mult += 1; this.audio.mult(); this.fx.pop(this.ship.pos.x, this.ship.pos.y + 1.4, 0, "×" + this.mult, "mult"); }
      this.burstCharge += 1;
      if (this.burstCharge >= 22 && this.bursts < 3) { this.burstCharge = 0; this.bursts += 1; this.audio.pickup(); this.banner("BURST +1"); }
    }
    if (T === TYPES.dodeca) {
      // a monolith cracks into scouts
      for (let k = 0; k < 4; k++) this.enemies.spawn("tetra", e.x + Math.cos(k * 1.57) * 2.5, Math.max(0.6, e.y + Math.sin(k * 1.57) * 2), e.z, { pattern: "homing" });
    }
  }
  hitPlayer() {
    if (this.invuln > 0 || this.state !== "play") return;
    this.shield -= 1;
    this.invuln = 2.2;
    this.mult = 1; this.streak = 0; this.multT = 0;
    this.post.hit(1, true); this.shake = reduced ? 0.2 : 1;
    this.fx.explode(this.ship.pos.x, this.ship.pos.y, 0, C.magenta, 1.2, false);
    this.audio.playerHit();
    if (this.shield < 0) { this.die(); return; }
    this.banner(this.shield === 0 ? "SHIELD 0 // 次で終わります" : `SHIELD ${this.shield}`);
    this.renderHUD();
  }

  spawnFormation() {
    const w = this.wave, d = this.difficulty;
    const hp = { hpMul: 1 + (w - 1) * 0.12 };
    const rx = () => (Math.random() * 2 - 1) * 5.5;
    const ry = () => 0.8 + Math.random() * 4.5;
    const choices = [];
    // pools per wave; weights by repetition
    choices.push("tetraLine", "tetraLine", "tetraSine");
    if (w >= 2) choices.push("octaPair", "cubeBounce", "tetraRing");
    if (w >= 3) choices.push("icosaHoming", "octaTrio", "tetraSine");
    if (w >= 4) choices.push("dodeca", "cubeWall");
    if (w >= 5) choices.push("icosaPair", "octaRing", "dodeca");
    if (w >= 7) choices.push("dodecaEscort", "mixedStorm");
    const pick = choices[Math.floor(Math.random() * choices.length)];
    const E = this.enemies;
    switch (pick) {
      case "tetraLine": { const n = 3 + Math.min(4, w); const cx = rx() * 0.5, cy = ry(); for (let i = 0; i < n; i++) E.spawn("tetra", cx + (i - (n - 1) / 2) * 2.4, cy, SPAWN_Z - i * 1.5, hp); break; }
      case "tetraSine": { const n = 5 + Math.min(4, w); const cy = ry(), ph = Math.random() * 6; for (let i = 0; i < n; i++) E.spawn("tetra", 0, cy, SPAWN_Z - i * 6, { ...hp, pattern: "sine", amp: 5.5, freq: 2.2, phase: ph + i * 0.55 }); break; }
      case "tetraRing": { const cx = rx() * 0.6, cy = 3.2; for (let i = 0; i < 7; i++) E.spawn("tetra", cx, cy, SPAWN_Z, { ...hp, pattern: "orbit", amp: 3.4, freq: 1.6, phase: i * Math.PI * 2 / 7 }); break; }
      case "octaPair": { const cy = ry(); E.spawn("octa", -3.5, cy, SPAWN_Z, hp); E.spawn("octa", 3.5, cy, SPAWN_Z, hp); break; }
      case "octaTrio": { const cy = ry(); for (let i = -1; i <= 1; i++) E.spawn("octa", i * 4, cy, SPAWN_Z - Math.abs(i) * 8, { ...hp, pattern: "sine", amp: 1.4, freq: 1.4, phase: i }); break; }
      case "octaRing": { for (let i = 0; i < 6; i++) E.spawn("octa", 0, 3, SPAWN_Z, { ...hp, pattern: "orbit", amp: 4.6, freq: 1.1, phase: i * Math.PI / 3 }); break; }
      case "cubeBounce": { const n = 2 + Math.min(3, w >> 1); for (let i = 0; i < n; i++) E.spawn("cube", (Math.random() < 0.5 ? -6 : 6), ry(), SPAWN_Z - i * 10, { ...hp, pattern: "bounce", amp: (Math.random() < 0.5 ? -1 : 1) * (5 + d) }); break; }
      case "cubeWall": { const gap = Math.floor(Math.random() * 5); for (let i = 0; i < 5; i++) { if (i === gap) continue; E.spawn("cube", (i - 2) * 3.2, 1.2, SPAWN_Z, hp); E.spawn("cube", (i - 2) * 3.2, 4.4, SPAWN_Z, hp); } break; }
      case "icosaHoming": E.spawn("icosa", rx(), ry(), SPAWN_Z, { ...hp, pattern: "homing" }); break;
      case "icosaPair": E.spawn("icosa", -4, 2, SPAWN_Z, { ...hp, pattern: "homing" }); E.spawn("icosa", 4, 4, SPAWN_Z - 15, { ...hp, pattern: "homing" }); break;
      case "dodeca": E.spawn("dodeca", rx() * 0.4, 3, SPAWN_Z, { ...hp, pattern: "vsine", amp: 1.4, freq: 0.8 }); break;
      case "dodecaEscort": { E.spawn("dodeca", 0, 3, SPAWN_Z, hp); for (let i = 0; i < 4; i++) E.spawn("octa", 0, 3, SPAWN_Z, { ...hp, pattern: "orbit", amp: 4.5, freq: 1.3, phase: i * Math.PI / 2 }); break; }
      case "mixedStorm": { for (let i = 0; i < 6; i++) E.spawn(["tetra", "cube", "octa"][i % 3], rx(), ry(), SPAWN_Z - i * 5, { ...hp, pattern: i % 2 ? "sine" : "homing", amp: 3, freq: 2, phase: i }); break; }
    }
  }

  step(dt) {
    this.time += dt;
    this.difficulty = 1 + this.time / 45 + (this.wave - 1) * 0.15;
    this.boost = Math.max(0, this.boost - dt * 0.6);
    this.speedMul = 1 + Math.min(1.1, this.time / 100) + this.boost * 0.8;
    // wave clock
    this.waveT += dt;
    if (this.waveT >= WAVE_SEC) {
      this.waveT = 0; this.wave += 1;
      const intro = { 2: "octa", 3: "icosa", 4: "dodeca", 5: "cube" }[this.wave];
      const T = intro ? TYPES[intro] : null;
      this.banner(`WAVE ${pad2(this.wave)}` + (T ? ` // ${T.name} ${T.role} 出現` : " // 密度上昇"));
      this.audio.wave();
      this.fx.ring(this.ship.pos.x, this.ship.pos.y, 0, C.white, 1, 30, 0.8, 2);
    }
    // spawner
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnFormation();
      this.spawnT = Math.max(0.7, 2.6 - this.difficulty * 0.32) * (0.8 + Math.random() * 0.5);
    }
    // multiplier decay
    if (this.multT > 0) { this.multT -= dt; if (this.multT <= 0 && this.mult > 1) { this.mult -= 1; this.multT = 2.0; this.streak = 0; } }
    if (this.invuln > 0) this.invuln -= dt;

    // fire
    this.fireT -= dt;
    const rate = this.mult >= 6 ? 0.085 : 0.11;
    if (this.fireT <= 0) {
      this.fireT = rate;
      const pod = this.podSide ? this.ship.podR : this.ship.podL; this.podSide ^= 1;
      const p = new THREE.Vector3(); pod.getWorldPosition(p);
      const vz = -125;
      this.fx.shoot(p.x, p.y, p.z, 0, vz, 1);
      if (this.mult >= 4) this.fx.shoot(p.x, p.y, p.z, this.podSide ? 9 : -9, vz, 1);
      if (this.mult >= 7) this.fx.shoot(p.x, p.y, p.z, this.podSide ? -9 : 9, vz, 1);
      this.fx.flash(p.x, p.y, p.z - 0.6, C.cyan, 0.5, 0.06);
      this.audio.laser();
    }
  }

  collide() {
    const E = this.enemies.active, B = this.fx.bullets;
    // bullets vs enemies
    for (const b of B) {
      if (!b.alive) continue;
      for (let i = E.length - 1; i >= 0; i--) {
        const e = E[i]; if (!e.alive || e.t < 0.15) continue;
        const rr = e.T.r + 0.35;
        if (Math.abs(b.z - e.z) > rr + 1.2) continue;
        if (Math.abs(b.x - e.x) > rr || Math.abs(b.y - e.y) > rr) continue;
        b.alive = false;
        e.hp -= b.dmg; e.hit = 1;
        this.fx.flash(b.x, b.y, e.z + rr, e.T.color, 0.9, 0.09);
        if (e.hp <= 0) this.killEnemy(e, 1, true); else this.audio.hitEnemy();
        break;
      }
    }
    // enemies vs ship / enemy bullets vs ship
    const px = this.ship.pos.x, py = this.ship.pos.y;
    if (this.invuln <= 0) {
      for (const e of [...E]) {
        const rr = e.T.r + 1.0;
        if (Math.abs(e.z) < rr && Math.abs(e.x - px) < rr && Math.abs(e.y - py) < rr * 0.8) {
          this.killEnemy(e, 0.25, false); this.hitPlayer(); break;
        }
      }
      for (const b of this.enemies.bullets) {
        if (!b.alive) continue;
        if (Math.abs(b.z) < 1.4 && Math.abs(b.x - px) < 1.1 && Math.abs(b.y - py) < 0.9) { b.alive = false; this.hitPlayer(); break; }
      }
    }
  }

  frame(now) {
    this.raf = requestAnimationFrame((t) => this.frame(t));
    let dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now;

    // adaptive resolution: if we're dragging, drop pixel ratio once
    this.frameAcc += dt; this.frameN++;
    if (this.frameAcc > 2.5) {
      const avg = this.frameAcc / this.frameN;
      if (avg > 1 / 34 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.25); this.resize(); }
      else if (avg < 1 / 58 && this.pr < this.maxPR) { this.pr = Math.min(this.maxPR, this.pr + 0.1); this.resize(); }
      if (this.el.fps) this.el.fps.textContent = Math.round(1 / avg) + "fps";
      this.frameAcc = 0; this.frameN = 0;
    }
    // ?cd=skip:N — fast-forward N seconds of simulation on the first frame (screenshots)
    if (this.skip > 0) { const n = Math.round(this.skip * 60); this.skip = 0; for (let i = 0; i < n; i++) this.tick(1 / 60); }

    this.tick(dt);
    this.post.render();
  }

  tick(dt) {
    this.t += dt;
    const playing = this.state === "play";
    const paused = this.state === "pause";
    const simDt = paused ? 0 : dt;
    const worldV = this.world.speed * this.speedMul;

    if (playing) { this.input.update(dt); this.step(dt); }
    if (this.state === "dead") { this.deadT += dt; if (this.deadT > 1.3 && this.el.overlay.hidden) this.showDead(); }
    if (this.state === "title" || this.state === "dead") {
      // idle drift on the title
      const tt = this.t;
      this.input.target.x = Math.sin(tt * 0.6) * 2.2; this.input.target.y = 1.8 + Math.sin(tt * 0.9) * 0.6;
      this.speedMul = 1;
    }
    if (!paused) {
      this.world.update(simDt, this.speedMul);
      if (this.state !== "dead") this.ship.update(simDt, this.input.target, this.invuln > 0);
      const passed = this.enemies.update(simDt, worldV, this.ship.pos, this.difficulty, playing);
      if (playing && passed.length) { this.streak = 0; }
      this.fx.update(simDt, worldV, this.camera, this.w, this.h);
      if (playing) this.collide();
      this.post.update(dt, this.t);
      this.audio.hum(playing, this.speedMul);
    }
    if (playing) this.renderHUD();

    // camera: chase + bank + shake + fov kick
    const s = this.ship.pos;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const sh = reduced ? 0 : this.shake * this.shake;
    const cam = this.camera;
    const tx = this.camBase.x + s.x * 0.42 + (Math.random() - 0.5) * sh * 0.9;
    const ty = this.camBase.y + (s.y - 1.6) * 0.3 + (Math.random() - 0.5) * sh * 0.7;
    cam.position.x += (tx - cam.position.x) * Math.min(1, dt * 6);
    cam.position.y += (ty - cam.position.y) * Math.min(1, dt * 6);
    cam.position.z = this.camBase.z;
    this.look.set(s.x * 0.55, 1.6 + (s.y - 1.6) * 0.35, -30);
    cam.lookAt(this.look);
    cam.rotation.z += -this.ship.bank * 0.22;
    const fov = 62 + (this.speedMul - 1) * 8 + this.boost * 6;
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix(); }
  }

  dispose() {
    this.setActive(false);
    window.removeEventListener("resize", this.onResize);
    this.renderer.dispose();
  }
}
