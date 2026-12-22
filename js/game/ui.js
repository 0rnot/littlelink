/* SHATTER RUN // ui.js — HUD, cards, the summon, result. DOM only; the skin (data-theme) follows the world. */
import { STAGES, RUN_STAGES } from "./palette.js?v=51";
import { ACT, PAS, MISC, PERM, MAX_LV, RAR, defOf } from "./skills.js?v=51";
import { icon } from "./icons.js?v=51";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fmt = (n) => Math.round(n).toLocaleString("en-US");
const short = (n) => n >= 1e8 ? (n / 1e8).toFixed(2) + "億" : n >= 1e6 ? (n / 1e4).toFixed(0) + "万" : fmt(n);
const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const el = (cls, html, tag) => { const e = document.createElement(tag || "div"); e.className = cls; if (html != null) e.innerHTML = html; return e; };
const RC = ["#6ac8ff", "#c46bff", "#ffc83a", "#ff5ad0"];     // N SR SSR EVO

export class UI {
  constructor(game, stage) {
    this.g = game; this.stage = stage;
    const h = this.hud = el("g-hud", `
      <div class="g-xp"><i></i><b class="g-lv">Lv 1</b></div>
      <div class="g-top"><div class="g-hp g-pan" aria-label="体力"></div><div class="g-score g-pan"><b>0</b></div>
        <div class="g-btns"><button type="button" class="g-mini" data-a="mute" aria-label="サウンド切替"></button><button type="button" class="g-mini" data-a="pause" aria-label="一時停止">${icon("pause")}</button></div></div>
      <div class="g-boss g-pan" hidden><span></span><i><u></u><s></s></i></div>
      <div class="g-chip g-pan" hidden></div>
      <div class="g-combo"><b>0</b><span>COMBO</span><em></em><i><u></u></i></div>
      <div class="g-chain"></div><div class="g-praise"></div><div class="g-card0"></div><div class="g-warn" hidden></div>
      <div class="g-vig"></div><div class="g-cam"><span>● REC</span><span class="t">00:00:00</span></div>
      <div class="g-bot"><div class="g-build"></div><div class="g-fever"><i></i><span>FEVER</span></div></div>
      <div class="g-pops"></div>`);
    this.over = el("g-over"); this.over.hidden = true; stage.append(h, this.over);
    const q = (s) => h.querySelector(s);
    this.e = { xp: q(".g-xp i"), lv: q(".g-lv"), hp: q(".g-hp"), score: q(".g-score b"), boss: q(".g-boss"), bossN: q(".g-boss span"), bossU: q(".g-boss u"), bossS: q(".g-boss s"), chip: q(".g-chip"), combo: q(".g-combo"), comboN: q(".g-combo b"), comboX: q(".g-combo em"), comboU: q(".g-combo u"), chain: q(".g-chain"), praise: q(".g-praise"), card: q(".g-card0"), warn: q(".g-warn"), bot: q(".g-bot"), build: q(".g-build"), fever: q(".g-fever"), feverI: q(".g-fever i"), pops: q(".g-pops"), cam: q(".g-cam .t"), mute: q('[data-a="mute"]') };
    this.c = {}; this.shown = 0; this.tm = {}; this.popN = 0;
    h.addEventListener("click", (ev) => { const b = ev.target.closest("[data-a]"); if (!b) return; if (b.dataset.a === "mute") game.mute(); else game.pause(); b.blur(); });
    this.over.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (b) { const f = this.on && this.on[b.dataset.a]; if (f) f(b); } else if (this.tapAll) this.tapAll(); });
    addEventListener("keydown", (ev) => {
      if (!game.active || this.over.hidden || ev.repeat) return; const o = this.on || {}, f = document.activeElement;
      if (/^(Digit|Numpad)[1-3]$/.test(ev.code) && o["c" + (+ev.code.slice(-1) - 1)]) o["c" + (+ev.code.slice(-1) - 1)]();
      else if (ev.code === "KeyR" && o.roll) o.roll();
      else if (ev.code === "Space" || ev.code === "Enter") { if (f && f.tagName === "BUTTON" && this.over.contains(f)) f.click(); else if (this.tapAll) this.tapAll(); else if (o.main) o.main(); }
    });
    this.mute(); this.skin(STAGES[0], true);
  }
  /* ---- small helpers ---- */
  set(k, v) { if (this.c[k] === v) return false; this.c[k] = v; return true; }
  replay(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
  open(cls, html, on) { this.over.className = "g-over " + cls; this.over.innerHTML = html; this.over.hidden = false; this.on = on || {}; this.tapAll = null; this.tok = (this.tok || 0) + 1; this.stage.classList.toggle("dim", true); return this.tok; }
  hide() { this.over.hidden = true; this.over.innerHTML = ""; this.on = null; this.tapAll = null; this.tok = (this.tok || 0) + 1; this.stage.classList.remove("dim"); this.stage.classList.add("run"); }
  mute() { this.e.mute.innerHTML = icon(this.g.audio && this.g.audio.muted ? "mute" : "snd"); }

  /** the HUD belongs to the world it is in: it dissolves, changes material, and comes back */
  skin(S, now) {
    const st = this.stage, apply = () => { st.dataset.theme = S.theme; };
    st.style.setProperty("--a1", hex(S.theme === "back" ? 0xfff6c8 : S.primary)); st.style.setProperty("--a2", hex(S.secondary));
    if (now || st.dataset.theme === S.theme) { apply(); return; }
    this.hud.classList.add("morph"); setTimeout(() => { apply(); this.hud.classList.remove("morph"); }, 420);
  }

  /* ---- HUD ---- */
  update(dt) {
    const G = this.g, e = this.e, c = this.c; if (G.state === "title") return;
    this.shown += (G.score - this.shown) * Math.min(1, dt * 9); if (G.score - this.shown < 2) this.shown = G.score;
    const s = short(this.shown); if (this.set("score", s)) e.score.textContent = s;
    const x = Math.min(1, G.pend ? 1 : G.xp / G.need).toFixed(3); if (this.set("xp", x)) e.xp.style.transform = `scaleX(${x})`; if (this.set("lv", G.level)) { e.lv.textContent = "Lv " + G.level; this.replay(e.lv, "bump"); }
    const f = G.fever.toFixed(3); if (this.set("fev", f)) e.feverI.style.transform = `scaleX(${f})`;
    const on = G.combo >= 5; if (this.set("con", on)) e.combo.classList.toggle("on", on);
    if (on) {
      const n = G.combo; if (n !== c.cn && (this.comT = (this.comT || 0) - dt) <= 0) { this.comT = 0.06; c.cn = n; e.comboN.textContent = n; if (!reduced) this.replay(e.comboN, "bump"); const m = "×" + G.mult(); if (this.set("mul", m)) e.comboX.textContent = m; const t = n >= 500 ? 4 : n >= 300 ? 3 : n >= 160 ? 2 : n >= 80 ? 1 : 0; if (this.set("tier", t)) e.combo.dataset.t = t; }
      const k = Math.max(0, G.comboT / G.st.combo).toFixed(2); if (this.set("ck", k)) e.comboU.style.transform = `scaleX(${k})`;
    }
    if (this.stage.dataset.theme === "back") { const t = G.runT, z = (v) => String(Math.floor(v)).padStart(2, "0"), v = `00:${z(t / 60)}:${z(t % 60)}`; if (this.set("cam", v)) e.cam.textContent = v; }
    const low = G.hp === 1 && G.state === "play"; if (this.set("low", low)) this.stage.classList.toggle("low", low);
  }
  hearts() { const G = this.g; let h = ""; for (let i = 0; i < G.maxHp; i++) h += `<i class="${i < G.hp ? "on" : ""}">${icon("heart")}</i>`; if (G.st.shield) h += `<i class="sh ${G.shieldOn ? "on" : ""}">${icon("shield")}</i>`; this.e.hp.innerHTML = h; }
  build() {
    const S = this.g.S, row = (o) => Object.keys(o).filter(k => S.lv[k]).map(k => `<span class="g-sk${S.evo[k] ? " evo" : ""}" style="--c:${o[k].c}">${icon(k)}<b>${S.evo[k] ? "★" : S.lv[k]}</b></span>`).join("");
    const a = row(ACT), p = row(PAS); this.e.build.innerHTML = (a ? `<div>${a}</div>` : "") + (p ? `<div class="p">${p}</div>` : ""); if (this.g.state === "play") this.hearts();
  }
  pop(text, b, cls) {
    if (this.popN > 8) return; const v = this.g._v; v.set(b.x, b.y, b.z).project(this.g.camera); if (v.z > 1) return; const p = el("g-pop " + (cls || ""), text); p.style.left = ((v.x + 1) * 50).toFixed(1) + "%"; p.style.top = ((1 - v.y) * 50).toFixed(1) + "%"; this.e.pops.append(p); this.popN++; setTimeout(() => { p.remove(); this.popN--; }, 900);
  }
  /** collapses close together add up into one number */
  chain(n, pts) { const t = performance.now(); if (t - (this.chT || 0) < 1100) { this.chN += n; this.chP += pts; } else { this.chN = n; this.chP = pts; } this.chT = t; const e = this.e.chain, L = this.chN; e.dataset.t = L > 150 ? 3 : L > 70 ? 2 : L > 30 ? 1 : 0; e.innerHTML = `<b>CHAIN ${L}</b><span>+${short(this.chP)}</span>`; this.replay(e, "go"); }
  praise(a, b, lv) { const e = this.e.praise; if (lv < 9 && performance.now() < (this.prT || 0)) return; if (lv >= 9) this.e.card.classList.remove("go"); this.prT = performance.now() + (lv >= 9 ? 1400 : 500); e.dataset.t = lv; e.innerHTML = `<b data-t="${a}">${a}</b><span>${b}</span>`; this.replay(e, "go"); }
  fever(on) { this.stage.classList.toggle("fev", on); }
  hurt() { this.replay(this.stage, "ouch"); }
  boss(on, S) { const e = this.e; e.boss.hidden = !on; if (on) e.bossN.textContent = `${S.jp}の番人`; }
  bossHp(k) { k = Math.max(0, k).toFixed(3); this.e.bossU.style.transform = this.e.bossS.style.transform = `scaleX(${k})`; }
  warning(S) { const w = this.e.warn; w.hidden = false; w.innerHTML = `<i></i><b>WARNING</b><span>${S.jp}の番人</span><i></i>`; clearTimeout(this.wT); this.wT = setTimeout(() => { w.hidden = true; }, 2100); }
  event(E) { const c = this.e.chip; if (!E) { c.classList.remove("on"); setTimeout(() => { if (!c.classList.contains("on")) c.hidden = true; }, 500); return; } c.innerHTML = `<b>${E.n}</b><span>${E.d}</span>`; c.hidden = false; void c.offsetWidth; c.classList.add("on"); }
  stageCard(i, S) { this.skin(S); const e = this.e.card; e.innerHTML = `<span>STAGE ${i + 1}</span><b>${S.id}</b><em>${S.jp}</em>`; this.replay(e, "go"); this.prT = performance.now() + 2300; }

  /* ---- level-up ---- */
  face(c, S) {
    if (c.misc) { const m = MISC[c.id]; return { col: m.c, h: `<div class="ico">${icon(c.id)}</div><b class="nm">${m.n}</b><p>${m.d()}</p>` }; }
    const o = defOf(c.id), act = !!ACT[c.id], l = S.lv[c.id] || 0, nl = Math.min(MAX_LV, l + c.r + 1);
    if (c.evo) return { col: o.c, h: `<div class="ico">${icon(c.id)}</div><small>${o.n} の進化</small><b class="nm">${o.evo[0]}</b><p>${o.evo[1]}</p>` };
    const pips = Array.from({ length: MAX_LV }, (_, i) => `<i class="${i < l ? "had" : i < nl ? "new" : ""}"></i>`).join("");
    let pair = ""; if (act) { const p = PAS[o.p]; pair = `<div class="pair${S.lv[o.p] ? " ok" : ""}">${icon(o.p)}<span>${p.n}で進化</span></div>`; }
    else { const w = Object.keys(ACT).filter(a => ACT[a].p === c.id && S.lv[a]); if (w.length) pair = `<div class="pair ok">${icon(w[0])}<span>${ACT[w[0]].n}が進化へ</span></div>`; }
    return { col: o.c, h: `<div class="ico">${icon(c.id)}</div><small>${act ? "アクティブ" : "パッシブ"}${l ? "" : "・NEW"}</small><b class="nm">${o.n}</b><div class="pips">${pips}</div><p>${o.d(nl)}</p>${pair}` };
  }
  cardHTML(c, i, S, tag) { const f = this.face(c, S); return `<${tag} class="g-c r${c.r}" ${tag === "button" ? `type="button" data-a="c${i}"` : ""} style="--c:${f.col};--r:${RC[c.r]};--i:${i}"><span class="in"><span class="bk">${icon("shard")}</span><span class="ft"><span class="rar">${RAR[c.r]}</span>${f.h}</span></span></${tag}>`; }
  cards(list) {
    const G = this.g, on = {}, A = G.audio; let ready = false;
    list.forEach((c, i) => { on["c" + i] = () => { if (!ready) return; ready = false; const e = this.over.querySelectorAll(".g-c"); e.forEach((x, j) => x.classList.add(j === i ? "won" : "lost")); setTimeout(() => G.take(c), reduced ? 60 : 210); }; });
    on.roll = () => { if (ready) { ready = false; G.reroll(); } };
    const tok = this.open("lvup", `<div class="g-lt"><b>LEVEL ${G.level - G.pend}</b></div><div class="g-cs">${list.map((c, i) => this.cardHTML(c, i, G.S, "button")).join("")}</div>${G.rolls > 0 ? `<button type="button" class="g-b sm" data-a="roll">引き直す <small>あと ${G.rolls}</small></button>` : ""}`, on);
    const E = this.over.querySelectorAll(".g-c"); let t = 120;
    list.forEach((c, i) => { const big = c.r >= 2; if (big) { setTimeout(() => { if (tok === this.tok) { E[i].classList.add("tease"); A.tease(); } }, t); t += reduced ? 0 : 520; } setTimeout(() => { if (tok !== this.tok) return; E[i].classList.remove("tease"); E[i].classList.add("up"); A.card(c.r); if (big) { this.replay(this.over, "shk"); this.sparks(E[i], RC[c.r]); } }, t); t += 95; });
    setTimeout(() => { if (tok === this.tok) ready = true; }, Math.max(380, t + 40));
  }
  sparks(e, col) { if (reduced) return; for (let i = 0; i < 18; i++) { const s = el("g-spk"), a = Math.random() * 6.28, d = 70 + Math.random() * 120; s.style.cssText = `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;background:${col}`; e.append(s); setTimeout(() => s.remove(), 800); } }

  /* ---- the summon: a crystal you break yourself ----
     beam → tap ×3 (the colour may climb with every blow, and once more when it seems over) → burst → cards one by one;
     SSR and evolutions stop the show. Every step can be hurried by tapping; "スキップ" goes straight to the list. */
  async summon(list, done) {
    const G = this.g, A = G.audio, best = Math.max(...list.map(c => c.r)), sim = { lv: Object.assign({}, G.S.lv), evo: Object.assign({}, G.S.evo) };
    let skip = false, wake = null; const finish = () => { cancelAnimationFrame(raf); this.hide(); done(); };
    const tok = this.open("summon", `<canvas></canvas><div class="beam"></div><div class="gem"><svg viewBox="-60 -90 120 180"><g class="b"><path class="f0" d="M0-84L46-34 0-20-46-34z"/><path class="f1" d="M-46-34L0-20 0 84z"/><path class="f2" d="M46-34L0-20 0 84z"/><path class="f3" d="M0-84L-46-34 0-20z"/></g><g class="ck"><path d="M4-60L-8-30 10-6-6 20"/><path d="M-30-30L-12-4-22 16-4 44M30-28L14 0 24 18"/><path d="M-40-34L40 4M34-34L-20 40M0-84L0 84"/></g></svg></div><div class="msg"></div><div class="out"></div><div class="cut"></div><button type="button" class="g-b sm skip" data-a="skip">スキップ</button>`, { skip: () => { skip = true; if (wake) wake(); } });
    const q = (s) => this.over.querySelector(s), cv = q("canvas"), gem = q(".gem"), msg = q(".msg"), out = q(".out"), cut = q(".cut");
    this.tapAll = () => { if (wake) wake(); }; const alive = () => tok === this.tok;
    const wait = (ms) => new Promise(r => { if (skip) return r(false); const t = setTimeout(() => { wake = null; r(false); }, ms); wake = () => { clearTimeout(t); wake = null; r(true); }; });
    // particles: drawn into the crystal while charging, thrown out when it breaks
    const x = cv.getContext("2d"), P = []; let W, H, raf = 0, mode = 0, col = RC[0], last = performance.now(), ray = 0; const size = () => { W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight; }; size();
    const boom = (n, sp) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (0.2 + Math.random()); P.push([W / 2, H * 0.42, Math.cos(a) * v, Math.sin(a) * v, 0.6 + Math.random() * 0.9, 2 + Math.random() * 5, best === 3 ? `hsl(${Math.random() * 360},100%,70%)` : col]); } };
    const loop = (now) => {
      if (!alive()) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; x.clearRect(0, 0, W, H); x.globalCompositeOperation = "lighter"; const cx = W / 2, cy = H * 0.42;
      if (ray > 0) { const n = 14; x.globalAlpha = Math.min(0.32, ray); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + now * 0.00025, w = 0.1; x.fillStyle = best === 3 ? `hsl(${i / n * 360},100%,60%)` : col; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a - w) * H, cy + Math.sin(a - w) * H); x.lineTo(cx + Math.cos(a + w) * H, cy + Math.sin(a + w) * H); x.fill(); } }
      if (mode === 1 && P.length < 90) for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = 160 + Math.random() * 160; P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, -Math.cos(a) * r * 1.4, -Math.sin(a) * r * 1.4, 0.65, 2, col]); }
      let w = 0; for (const p of P) { p[4] -= dt; if (p[4] <= 0) continue; p[0] += p[2] * dt; p[1] += p[3] * dt; if (mode === 2) { p[2] *= 0.985; p[3] = p[3] * 0.985 + 160 * dt; } x.globalAlpha = Math.min(1, p[4] * 1.6); x.fillStyle = p[6]; const s = p[5]; x.beginPath(); x.moveTo(p[0], p[1] - s); x.lineTo(p[0] + s * 0.7, p[1]); x.lineTo(p[0], p[1] + s); x.lineTo(p[0] - s * 0.7, p[1]); x.fill(); P[w++] = p; } P.length = w; x.globalAlpha = 1;
    }; raf = requestAnimationFrame(loop);
    const paint = (r) => { col = RC[r]; this.over.style.setProperty("--g", col); gem.dataset.r = r; };
    paint(0); mode = 1; gem.classList.add("in"); A.charge(0); await wait(reduced ? 200 : 750); if (!alive()) return;
    msg.textContent = "タップで割る"; msg.classList.add("on");
    // which blow lifts the colour: spread out, and often the last one
    const blows = 3 + (best >= 2 ? 1 : 0), ups = []; for (let i = 0; i < best; i++) ups.push(blows - 1 - (Math.random() < 0.6 ? i : Math.min(blows - 1, i + 1))); let r = 0;
    for (let k = 0; k < blows && !skip; k++) {
      await wait(1500); if (!alive()) return; if (skip) break; const up = Math.min(best, r + ups.filter(u => u === k).length), to = k === blows - 1 ? best : up, lift = to > r; r = to;
      gem.dataset.k = Math.min(3, k + 1); this.replay(gem, lift ? "lift" : "hit"); boom(lift ? 46 : 16, lift ? 520 : 300); A.gem(k, lift); if (lift) { paint(r); msg.textContent = ["", "昇格！", "金色…！", "虹色！！"][r]; this.replay(msg, "pop"); this.replay(this.over, "shk"); }
      else msg.textContent = k === blows - 2 ? "あと一撃" : "もっと"; await wait(lift && !reduced ? 420 : 90); if (!alive()) return;
    }
    paint(best); msg.classList.remove("on"); mode = 2; if (!skip) { gem.classList.add("ch"); A.charge(3); await wait(reduced ? 60 : 480); if (!alive()) return; } gem.classList.add("gone"); q(".beam").classList.add("off"); boom(skip ? 30 : 130, 760); A.burst(best); this.replay(this.over, "wh"); ray = 0.32;
    await wait(reduced ? 100 : 420); if (!alive()) return;
    // the prizes
    out.className = "out n" + list.length; const hs = []; for (const c of list) { const h = el("w", this.cardHTML(c, 0, sim, "div")); hs.push(h.firstChild); out.append(h); if (c.evo) sim.evo[c.id] = 1; else if (!c.misc) sim.lv[c.id] = Math.min(MAX_LV, (sim.lv[c.id] || 0) + c.r + 1); }
    const order = list.map((c, i) => i).sort((a, b) => list[a].r - list[b].r);     // best one last
    for (const i of order) {
      const c = list[i], E = hs[i]; if (!skip) { E.classList.add("tease"); await wait(c.r > 1 ? 650 : 330); if (!alive()) return; E.classList.remove("tease"); }
      if (c.r >= 2 && !skip) { const o = c.misc ? MISC[c.id] : defOf(c.id); A.tease(); cut.style.setProperty("--c", o.c); cut.style.setProperty("--r", RC[c.r]); cut.innerHTML = `<div class="ln"></div><div class="big">${icon(c.id)}</div><span>${c.evo ? "EVOLUTION" : "SSR"}</span><b>${c.evo ? o.evo[0] : o.n}</b>`; cut.className = "cut on sil"; await wait(reduced ? 150 : 760); if (!alive()) return; cut.className = "cut on"; this.replay(this.over, "wh"); A.card(c.r); boom(90, 700); await wait(1250); if (!alive()) return; cut.className = "cut"; }
      E.classList.add("up"); if (!skip) { if (c.r < 2) A.card(c.r); if (c.r) this.sparks(E, RC[c.r]); }
    }
    if (skip) A.card(best); q(".skip").remove(); msg.textContent = "タップで続ける"; msg.className = "msg on low"; skip = false; await wait(400); wake = null; if (!alive()) return; this.tapAll = finish;
  }

  /* ---- screens ---- */
  perm(id) { const R = this.g.rec, P = PERM[id], l = R.perm[id] || 0, cost = P.cost[l]; return { l, cost, max: l >= P.cost.length, can: cost != null && R.shard >= cost }; }
  title() {
    const G = this.g, R = G.rec, can = Object.keys(PERM).some(k => this.perm(k).can); this.stage.classList.remove("run", "low", "fev"); this.shown = 0; this.c = {}; this.boss(false); this.e.chip.hidden = true; this.skin(STAGES[0], true);
    this.open("title", `<div class="g-t"><h2 data-t="SHATTER RUN">SHATTER<br>RUN</h2><p>長押しで投げ続ける。光る核を撃てば、まるごと崩れる。</p><button type="button" class="g-b go" data-a="main">START</button><button type="button" class="g-b${can ? " hot" : ""}" data-a="shop">強化${icon("shard")}<b>${fmt(R.shard)}</b></button>${R.score ? `<dl><div><dt>BEST</dt><dd>${short(R.score)}</dd></div><div><dt>COMBO</dt><dd>${fmt(R.combo)}</dd></div><div><dt>STAGE</dt><dd>${R.stage}</dd></div></dl>` : ""}</div>`, { main: () => G.start(), shop: () => this.shop(() => this.title()) });
  }
  shop(back) {
    const R = this.g.rec, G = this.g; const cell = (k, o) => { const s = R.seen[k], e = R.evo[k]; return `<span class="${s ? "s" : ""}${e ? " e" : ""}" style="--c:${o[k].c}">${icon(s ? k : "shard")}<small>${e ? ACT[k].evo[0] : s ? o[k].n : "？"}</small></span>`; };
    const on = { main: back }; for (const id in PERM) on["p" + id] = () => { const p = this.perm(id); if (!p.can) return; R.shard -= p.cost; R.perm[id] = p.l + 1; G.saveRec(); G.audio.resume(); G.audio.ensure(); G.audio.pick(1); const y = this.over.scrollTop; this.shop(back); this.over.scrollTop = y; };
    const nS = Object.keys(R.seen).length, nE = Object.keys(R.evo).length;
    this.open("shop", `<div class="g-sheet"><header><h3>強化</h3><b class="sh">${icon("shard")}${fmt(R.shard)}</b></header><div class="g-pl">${Object.keys(PERM).map(id => { const P = PERM[id], p = this.perm(id); return `<button type="button" data-a="p${id}" class="${p.max ? "max" : p.can ? "can" : ""}"><i>${icon(P.i && id)}</i><span><b>${P.n}</b><small>${P.d}</small><em>${P.cost.map((_, i) => `<u class="${i < p.l ? "on" : ""}"></u>`).join("")}</em></span><strong>${p.max ? "MAX" : icon("shard") + p.cost}</strong></button>`; }).join("")}</div><header><h3>図鑑</h3><b>${nS}/36　進化 ${nE}/20</b></header><div class="g-bk">${Object.keys(ACT).map(k => cell(k, ACT)).join("")}${Object.keys(PAS).map(k => cell(k, PAS)).join("")}</div><button type="button" class="g-b" data-a="main">もどる</button></div>`, on);
  }
  pause() { const G = this.g; this.open("pause", `<div class="g-sheet"><h3>PAUSE</h3>${this.buildList()}<button type="button" class="g-b go" data-a="main">再開</button><button type="button" class="g-b" data-a="quit">ここで終える</button></div>`, { main: () => G.pause(), quit: () => { const r = G.settle(false); G.state = "dead"; G.audio.stop(); this.result(false, r); } }); }
  buildList() { const S = this.g.S, L = Object.keys(S.lv); if (!L.length) return ""; return `<ul class="g-bl">${L.map(k => { const o = defOf(k); return `<li style="--c:${o.c}">${icon(k)}<b>${S.evo[k] ? o.evo[0] : o.n}</b><span>${S.evo[k] ? o.evo[1] : o.d(S.lv[k])}</span></li>`; }).join("")}</ul>`; }
  result(clear, r) {
    const G = this.g, nb = r.nb, R = G.rec; this.fever(false); this.boss(false); this.stage.classList.remove("low");
    const row = (n, v, b) => `<div${b ? ' class="nb"' : ""}><dt>${n}</dt><dd>${v}</dd></div>`; const next = Object.keys(PERM).map(k => this.perm(k)).filter(p => !p.max).sort((a, b) => a.cost - b.cost)[0];
    const gap = !nb.score && r.prev ? `自己ベストまで ${short(r.prev - G.score)}` : "";
    const tok = this.open("result" + (clear ? " clear" : ""), `<div class="g-sheet"><h3>${clear ? "COMPLETE" : `STAGE ${G.stageIdx + 1} ${G.sd().id}`}</h3><div class="g-sc${nb.score ? " nb" : ""}"><b>0</b><span>${nb.score ? "NEW BEST" : gap}</span></div><dl>${row("最大 COMBO", fmt(G.maxCombo), nb.combo)}${row("最大 CHAIN", fmt(G.bestChain), nb.chain)}${row("割った枚数", fmt(G.breaks))}${row("LEVEL", G.level)}</dl><div class="g-got">${icon("shard")}<b>+${r.got}</b>${next ? `<i><u style="transform:scaleX(${Math.min(1, R.shard / next.cost).toFixed(2)})"></u></i><small>${R.shard >= next.cost ? "強化できます" : `あと ${next.cost - R.shard}`}</small>` : ""}</div>${clear ? `<button type="button" class="g-b go" data-a="main">さらに奥へ</button><button type="button" class="g-b" data-a="home">帰還</button>` : `<button type="button" class="g-b go" data-a="main">もう一度</button><button type="button" class="g-b${next && R.shard >= next.cost ? " hot" : ""}" data-a="shop">強化</button><button type="button" class="g-b" data-a="home">タイトル</button>`}</div>`, { main: () => { if (performance.now() - t0 < 500) return; clear ? G.goOn() : G.start(); }, home: () => G.toTitle(), shop: () => this.shop(() => this.result(clear, r)) });
    const t0 = performance.now(), b = this.over.querySelector(".g-sc b"), dur = this.counted === r || reduced ? 1 : 1100; this.counted = r;
    const f = () => { if (tok !== this.tok) return; const k = Math.min(1, (performance.now() - t0) / dur), v = 1 - Math.pow(1 - k, 3); b.textContent = fmt(G.score * v); if (k < 1) { G.audio.xp(k); requestAnimationFrame(f); } else if (nb.score && dur > 1) { this.replay(this.over, "wh"); if (G.audio.ac) G.audio.praise(4); } }; f();
  }
}
export { RUN_STAGES };
