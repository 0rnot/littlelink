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

const KEY = "sozoteki";
const STAGE_LEN = 360;           // metres per stage
const CAM_Y = 1.7;
const START_BALLS = 25;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTouch = matchMedia("(hover: none)").matches;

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
      muteBtn: $("#cd-mute"), pauseBtn: $("#cd-pause"), fps: $("#cd-fps"),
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

    this.world = new World(this.scene, this.renderer);
    this.fx = new FX(this.scene, this.hud);
    this.shards = new ShardClouds(this.scene, 26);
    this.glass = new Glass(this.scene, this.shards, this.fx);
    this.balls = new Balls(this.scene);
    this.audio = new Audio();
    this.post = new Post(this.renderer, this.scene, this.camera, { bloomStrength: reduced ? 0.25 : 0.38, radius: 0.22, threshold: 0.9, reduced });
    this.post.crt.uniforms.uWarp.value = 0.02;
    this.input = new Input(stage);

    this.state = "title";
    this.active = false; this.raf = 0; this.last = 0; this.t = 0;
    this.frameAcc = 0; this.frameN = 0; this.shake = 0;
    this._solids = []; this._v = new THREE.Vector3(); this._d = new THREE.Vector3(); this._o = new THREE.Vector3();
    this._camV = new THREE.Vector3();
    this.resetRun();

    /* wiring */
    this.input.tapCb = () => {
      if (this.state === "title" || this.state === "dead") { if (this.state === "dead" && this.deadT < 1.2) return true; this.start(); return true; }
      if (this.state === "pause") { this.togglePause(); return true; }
      return false;
    };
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
    this.skip = 0; this.noPost = /[?&]nopost/.test(location.search); this.autoThrow = /[?&]auto=throw/.test(location.search); this.autoT = 0; this.god = /[?&]god/.test(location.search);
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
  }
  start() {
    this.glass.clear(); this.shards.clear(); this.balls.clear(); this.fx.clearAll();
    this.resetRun();
    this.camZ = 0; this.camPos.set(0, CAM_Y, 0); this.camPrev.copy(this.camPos);
    this.world.reset(this.camZ);
    this.stage.style.setProperty("--cd-accent", "#" + new THREE.Color(STAGES[0].primary).getHexString());
    this.glass.nextZ = -40;
    this.input.reset();
    this.state = "play";
    this.el.overlay.hidden = true;
    this.stage.classList.add("playing");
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
      <h2 class="cd-h glitch" data-text="創造的破壊">創造的破壊</h2>
      <p class="cd-sub">CREATIVE DESTRUCTION</p>
      <p class="cd-body">止まらない廊下を進む。ガラスは玉で割る。<br>結晶を割ると玉が増え、割り損ねた板にぶつかると 10 個失う。<br>玉が 0 のときにぶつかったら、そこまで。</p>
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
    this.throwT = 0.09;
    this.balls_ -= 1;
    // origin: low right of the camera (a hand); direction: through the tap point
    const cam = this.camera;
    this._o.set(0.32, -0.42, -0.5).applyQuaternion(cam.quaternion).add(cam.position);
    this._d.set(nx, ny, 1).unproject(cam).sub(this._o).normalize();   // far-plane point → true ray
    // slight upward bias so long throws arc rather than dive
    this._d.y += 0.045; this._d.normalize();
    this._camV.set(0, 0, -this.speed);
    const n = this.multi;
    for (let i = 0; i < n; i++) {
      const d = this._v.copy(this._d);
      if (n > 1) { const a = (i - (n - 1) / 2) * 0.05; d.x += a; d.normalize(); }
      this.balls.throw(this._o, d, 27, this._camV);
    }
    this.audio.throw();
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
    if (this.balls_ <= 0) { this.die(); return; }
    this.balls_ = Math.max(0, this.balls_ - 10);
    this.streak = 0; this.multi = 1;
    this.banner(`−10 // 残り ${this.balls_}`);
    this.renderHUD();
  }
  breakGlass(it, hit, b) {
    const pal = this.world.pal;
    if (it.kind === "pane") {
      this.glass.shatter(it, hit, pal, this.world);
      this.glassCount++; this.stats.kills++;
      this.audio.glass(Math.min(1, it.w * it.h / 10));
      this.post.hit(0.18);
      b.v.multiplyScalar(0.82);
    } else if (it.kind === "crystal") {
      this.glass.shatter(it, null, pal, this.world);
      this.crystals++; this.streak++;
      this.balls_ += 3;
      const before = this.multi;
      this.multi = this.streak >= 20 ? 3 : (this.streak >= 10 ? 2 : 1);
      this.audio.crystal(this.streak);
      this.fx.pop(it.g.position.x, it.g.position.y + 0.8, it.g.position.z, "+3", "big");
      if (this.multi > before) { this.audio.multi(this.multi); this.banner(`MULTI ×${this.multi} // 玉が ${this.multi} 個ずつ飛ぶ`); }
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
        else if (this.glass.hitSolid(it, b.pp, b.p, BALL_R)) this.breakGlass(it, null, b);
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
    const target = Math.min(17, 8 + this.stageIdx * 1.15);
    this.speed += (target - this.speed) * Math.min(1, dt * 0.5);
    // stage boundaries
    if (!this.gatePlaced && this.camZ - 220 < this.nextGate) { this.world.placeGate(this.nextGate); this.gatePlaced = true; }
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
    }
    this.glass.populate(this.camZ, this.stageIdx, CAM_Y, 200);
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
    const playing = this.state === "play", paused = this.state === "pause";
    const simDt = paused ? 0 : dt;
    if (playing) { this.input.update(dt); this.step(dt); if (this.autoThrow) { this.autoT += dt; if (this.autoT > 0.45) { this.autoT = 0; this.throw((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3); } } }
    if (this.state === "dead") { this.deadT += dt; if (this.deadT > 1.3 && this.el.overlay.hidden) this.showDead(); }

    // camera advance
    this.camPrev.copy(this.camPos);
    let v = playing ? this.speed : (this.state === "dead" ? Math.max(0, this.speed * (1 - this.deadT * 1.5)) : 4.5);
    if (paused) v = 0;
    this.camZ -= v * simDt;
    if (this.state !== "play" && this.state !== "pause") { this.glass.populate(this.camZ, Math.min(this.stageIdx, 2), CAM_Y, 160); }
    // sway + shake
    this.shake = Math.max(0, this.shake - dt * 2.4);
    const sh = reduced ? 0 : this.shake * this.shake;
    const swx = Math.sin(this.t * 0.7) * 0.12 + Math.sin(this.t * 1.9) * 0.04;
    const swy = Math.sin(this.t * 1.3) * 0.05;
    this.camPos.set(swx + (Math.random() - 0.5) * sh * 0.5, CAM_Y + swy + (Math.random() - 0.5) * sh * 0.4, this.camZ);
    this.camera.position.copy(this.camPos);
    this.camera.rotation.set(Math.sin(this.t * 0.9) * 0.006, -swx * 0.02, Math.sin(this.t * 0.5) * 0.008 + (Math.random() - 0.5) * sh * 0.02);
    // fov breathes with speed
    const fovBase = this.w / this.h < 0.75 ? 82 : 70;
    const fov = fovBase + (v - 8) * 0.6;
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 3); this.camera.updateProjectionMatrix(); }

    if (!paused) {
      this.world.update(simDt, this.camZ, this.stageIdx);
      const passed = this.glass.update(simDt, this.t, this.camZ, this.world.pal);
      if (playing) for (const it of passed) if (it.kind === "crystal") { /* missed crystals just pass */ }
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
