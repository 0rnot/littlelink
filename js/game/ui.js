/* SHATTER RUN // ui.js — everything printed. In play the print belongs to the world you are in (a mall directory, enamel plates,
   a car radio…); the workbench is always the same green cutting mat. Words are English, one explaining line is Japanese. */
import { WORLDS, BALL_T, STICKER_T, TOY_T, EXTRA_T, BOX_T, TIP, RARITY, BAG_T, W, SHOP_HINT, TUNES } from "./text.js?v=56";
import { BALLS } from "./balls.js?v=56";
import { STICKERS, STICKER_COL, TOYS, BAGS, MULT, ball, slotsOf, describe, stockOne, capsule, pick } from "./rack.js?v=56";
import { ToyPics, Gacha } from "./toys.js?v=56";
import { STAGES } from "./palette.js?v=56";

const $ = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }, num = (n) => Math.round(n).toLocaleString("en-US");
const ICON = { pause: '<svg viewBox="0 0 24 24"><path d="M7 4h4v16H7zM13 4h4v16h-4z"/></svg>', snd: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-5v16l-5-5H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-5v16l-5-5H4z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2"/></svg>', right: '<svg viewBox="0 0 20 26"><rect x="1.2" y="1.2" width="17.6" height="23.6" rx="8.8"/><path d="M10 1.2v9.6h8.8V10A8.800 8.800 0 0 0 10 1.200z"/></svg>', again: '<svg viewBox="0 0 24 24"><path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400" fill="none" stroke="currentColor" stroke-width="2.600"/><path d="M20.500 2.500v6h-6z" fill="currentColor"/></svg>' };
const STARS = (l) => (l ? `<em class="st">${"★".repeat(l)}</em>` : ""), COIN = '<i class="cn"></i>', PRICE = (n) => `<span class="pt">${COIN}${n}</span>`, UP = '<em class="tw">★UP</em>', NTH = ["1ST", "2ND", "3RD", "4TH", "5TH", "6TH", "7TH", "8TH", "9TH"], CAPC = ["#e3ecee", "#2a6fe0", "#f2b32c", "#1b1b1f"];
const BG = ["#d98c3a", "#2f9fd8", "#e58fb2", "#3fa7a0", "#e0705a", "#c9ae4a", "#8f1d22"];

const HEART = '<svg class="hh" viewBox="0 0 17 15"><path d="M8.500 15C3 10.600 0 8 0 4.600 0 2 2 0 4.500 0 6.200 0 7.700.9 8.500 2.200 9.300.9 10.800 0 12.500 0 15 0 17 2 17 4.600 17 8 14 10.600 8.500 15z"/></svg>', touch = matchMedia("(hover: none)").matches;
/** the marks text.js uses */
const say = (t) => t.replace(/\[(.+?)(!?)\]/g, (_, n, y) => `<i class="pw${y ? " y" : ""}">${n}</i>`).replace(/\{c\}/g, COIN).replace(/\{h\}/g, HEART).replace(/\{tap\}/g, touch ? "タップ" : "クリック");
/** a quick swell, without asking the page for a new layout */
const bump = (e, k, base) => e.animate([{ transform: `${base || ""} scale(${k})` }, { transform: `${base || ""} scale(1)` }], { duration: 170, easing: "ease-out" });

export class UI {
  constructor(game, stage) {
    this.g = game; this.R = this.root = $("div", "g"); stage.appendChild(this.R); this.toys = new ToyPics(game.renderer); this.fx = []; this.lb = new Map();
    const H = this.H = $("div", "g-hud", `<div class="g-row"><div class="g-l"><div class="g-tp"><div class="g-wt"><span>${W.wt}</span><b>0</b><i>kg</i></div><div class="g-wt g-coin">${COIN}<b>0</b></div></div><div class="g-hp"></div></div><div class="g-strip"><span class="nm"></span><ol></ol></div><div class="g-btns"><button data-a="mute" aria-label="sound"></button><button data-a="pause" aria-label="pause">${ICON.pause}</button></div></div><div class="g-pops"></div><div class="g-free"><b></b></div><p class="g-hint"></p><div class="g-rail"><div class="g-pwr"></div><button class="g-pk" aria-label="pocket">${ICON.right}</button><div class="g-hand"><span><b class="pw"></b><i></i></span></div></div><div class="g-fly"></div>`);
    this.O = $("div", "g-over"); this.O.hidden = true; this.R.append(H, this.O); const q = (s) => H.querySelector(s); this.e = { wt: q(".g-wt b"), hp: q(".g-hp"), nm: q(".g-strip .nm"), ol: q(".g-strip ol"), pops: q(".g-pops"), free: q(".g-free"), hint: q(".g-hint"), coin: q(".g-coin b"), coinBox: q(".g-coin"), rail: q(".g-rail"), pwr: q(".g-pwr"), pk: q(".g-pk"), hand: q(".g-hand"), fly: q(".g-fly"), mute: q('[data-a="mute"]') };
    this.R.addEventListener("click", (ev) => { const b = ev.target.closest("[data-a]"); if (b) { this.g.audio.resume(); this.act(b.dataset.a, b); } });
    this.O.addEventListener("pointerdown", (ev) => this.pd(ev)); window.addEventListener("pointermove", (ev) => this.pm(ev)); window.addEventListener("pointerup", (ev) => this.pu(ev)); window.addEventListener("pointercancel", (ev) => this.pu(ev)); this.e.pk.addEventListener("pointerdown", () => { this.g.audio.resume(); this.g.usePocket(); }); window.addEventListener("resize", () => { this.cAt = null; }); this.held = {}; this.shownKg = 0; this.shownCoin = 0; this.mute();
  }
  theme(i) { this.R.dataset.th = STAGES[i % 7].theme; this.cAt = null; }
  over(cls, html) { this.O.className = "g-over " + cls; this.O.innerHTML = html; this.O.hidden = false; this.mode = cls.split(" ")[0]; this.R.classList.toggle("play", this.mode === "none"); }
  shut() { this.O.hidden = true; this.O.innerHTML = ""; this.mode = null; }
  mute() { const m = window.Casino && window.Casino.muted; this.e.mute.innerHTML = m ? ICON.off : ICON.snd; }
  pic(b) { return b.kind === "toy" ? this.toys.get(b.id) : this.g.portraits.get(BALLS[b.id].k, b.st ? STICKER_COL[b.st] : 0, 0.31); }

  /* ================= title, bags ================= */
  title() { this.hush(); this.theme(0); this.R.classList.remove("play"); const r = this.g.rec; this.over("title", `<p class="go">${W.start}</p><div class="ft">${r.kg ? `<span>${W.best} <b>${num(r.kg)}</b> kg</span>` : ""}<button data-a="coll">${W.coll}</button></div>`); this.e.pops.innerHTML = ""; }
  bags() {
    const r = this.g.rec, L = Object.keys(BAGS).map(k => { const B = BAGS[k], ok = !B.need || r.world >= B.need, ids = B.slots || ["dandelion", "water", "cue", "tennis", "disco"]; return `<button class="bag${ok ? "" : " no"}" ${ok ? `data-a="bag" data-k="${k}"` : "disabled"}><span class="tape">${BAG_T[k]}</span><span class="in">${ids.map((id, i) => `<img src="${this.pic({ id })}" style="--i:${i}" alt="">`).join("")}</span>${ok ? `<span class="tag">${COIN}${B.coins}</span>` : `<span class="lk">${W.reach} ${WORLDS[B.need]}</span>`}</button>`; }).join("");
    this.over("mat bags", `<div class="mt"><h2><span class="tape big">${W.bag}</span></h2><div class="bl">${L}</div></div>`);
  }
  coll() {
    const s = this.g.rec.seen, cell = (k, img, t) => `<li class="${s[k] ? "" : "un"}"><img src="${img}" alt=""><b>${s[k] ? t[0] : "?"}</b>${s[k] ? `<p>${say(t[1])}</p>` : ""}</li>`;
    this.over("mat coll", `<div class="mt"><h2><span class="tape big">${W.coll}</span><button class="x" data-a="back">×</button></h2><ul>${Object.keys(BALLS).map(k => cell(k, this.pic({ id: k }), [BALL_T[k][0], describe(k, 0)])).join("")}${Object.keys(TOYS).map(k => cell("t_" + k, this.toys.get(k), TOY_T[k])).join("")}</ul></div>`);
  }

  /* ================= in play ================= */
  run() { this.shut(); this.R.classList.add("play"); this.hp(); this.shownKg = this.g.kg; this.card(); }
  world(wi, n) { this.theme(wi); this.e.nm.textContent = WORLDS[wi]; this.pop(WORLDS[wi], null, "place"); }
  card() { const c = this.g.card[this.g.card.length - 1]; if (!c) return; const f = this.g.cur; this.e.ol.innerHTML = Array.from({ length: 6 }, (_, i) => `<li class="${f && f.i === i ? "now" : ""}${i === 5 ? " big" : ""}${c.m[i] ? " d" : ""}" data-m="${c.m[i] || ""}">${this.mark(c.m[i])}</li>`).join(""); }
  mark(m) { return m === "X" ? '<svg viewBox="0 0 20 20"><path d="M3 3l14 14M17 3L3 17"/></svg>' : m === "/" ? '<svg viewBox="0 0 20 20"><path d="M17 3L3 17"/></svg>' : m === "-" ? "–" : m || ""; }
  hp() { const g = this.g; this.e.hp.innerHTML = Array.from({ length: g.maxHp }, (_, i) => `<i class="${i < g.hp ? "on" : ""}"></i>`).join("") + (g.hp === 1 ? `<em>${W.care}</em>` : ""); this.R.classList.toggle("last", g.hp === 1); }
  /** the print around the balls: a number under every one that waits, and a button over the one in the pocket */
  rail(queue, loaded, pocket) {
    const R = this.g.rail, k = R.k, P = this.e.pwr, seen = new Set(), o = loaded.length ? 1 : 0, n = Math.max(5, queue.length + loaded.length), lab = (e, x) => { const id = "b" + e.b.uid, t = e.roll ? "?" : String(e.p || "–"), to = `translateX(${x.toFixed(1)}px) translateX(-50%)`; seen.add(id); let d = this.lb.get(id); if (!d) { d = $("i", "pw"); P.appendChild(d); this.lb.set(id, d); const it = R.items.get(e.b.uid); d.animate([{ transform: `translateX(${(it ? Math.min(it.x, this.g.w + 40) : x).toFixed(1)}px) translateX(-50%)` }, { transform: to }], { duration: 240, easing: "ease-out" }); } if (d.x !== to) d.style.transform = d.x = to; if (d.t !== t) d.textContent = d.t = t; };
    queue.forEach((e, i) => { if (i + o) lab(e, R.slot(i + o - 1, n)); }); if (pocket) lab(pocket, R.px); for (const [id, d] of this.lb) if (!seen.has(id)) { d.remove(); this.lb.delete(id); }
    const S = this.e.rail.style, p = this.e.pk; if (this.rk !== R.base + k * 1000) { this.rk = R.base + k * 1000; S.setProperty("--k", k); S.setProperty("--low", R.base - 18 * k + "px"); } p.hidden = !pocket; if (pocket) { p.style.left = R.px + "px"; p.style.bottom = R.foot + "px"; }
  }
  /** what you would throw now: h = { p, n balls, q nobody knows yet }. ok: it is enough for the leg you point at (the same yellow as on the leg) */
  hand(h, ok) {
    const e = this.e.hand, [B, X] = e.firstChild.children, w = this.held, key = h ? h.p + "|" + h.n + (h.q ? "?" : "") : "", R = this.g.rail; if (w.key === key && w.ok === ok && w.top === R.top) return; const more = h && w.n && h.n > w.n; e.classList.toggle("on", !!h); if (h) { if (w.key !== key) { B.textContent = h.q ? (h.n > 1 ? h.p + "?" : "?") : h.p || "–"; X.textContent = h.n > 1 ? "×" + MULT[h.n] : ""; } B.className = "pw" + (ok ? " y" : ""); e.style.transform = `translate(${R.cx}px, ${-(R.top + 5 * R.k).toFixed(1)}px)`; e.dataset.n = h.n; if (more || (ok && !w.ok)) bump(B, more ? 1.3 : 1.18); if (ok && !w.ok && h.n > 1) this.g.audio.sfx("ready"); } Object.assign(w, { key, ok, n: h ? h.n : 0, top: R.top });
  }
  /** cls: strike spare foul free place side dim roll */
  pop(text, g, cls, n) {
    const d = $("div", "pop " + cls + (n > 1 ? " s" + Math.min(5, n) : ""), `<b>${text}</b>`), big = !/side|dim|roll/.test(cls); for (const q of this.e.pops.querySelectorAll(big ? ".big" : ".sm")) q.remove(); d.classList.add(big ? "big" : "sm"); this.e.pops.appendChild(d); if (cls === "place" && this.hnow) this.hush(true); setTimeout(() => d.remove(), cls === "place" ? 2600 : cls === "strike" ? 1500 : 1100);
  }
  /** the scale's printed label */
  weight(kg, land) { const d = $("div", "lb" + (land ? " land" : ""), `<span>${W.wt}</span><b>${num(kg)}<i>kg</i></b><u></u>`); d.style.setProperty("--r", (Math.random() * 7 - 3.5).toFixed(1) + "deg"); d.style.left = 50 + (Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 6) + "%";   // never in front of the way ahead
    for (const q of this.e.pops.querySelectorAll(".lb")) q.remove(); this.e.pops.appendChild(d); this.g.audio.sfx("label"); setTimeout(() => d.remove(), land ? 2600 : 1500); }
  at(b) { const v = this.g._v.set(b.x, b.y, b.z).project(this.g.camera); return [Math.max(20, Math.min(this.g.w - 20, (v.x + 1) / 2 * this.g.w)), Math.max(60, Math.min(this.g.h - 60, (1 - v.y) / 2 * this.g.h))]; }
  /** where the coins are counted, in the corner */
  purse() { if (!this.cAt) { const r = this.e.coinBox.firstChild.getBoundingClientRect(), q = this.R.getBoundingClientRect(); this.cAt = [r.left + r.width / 2 - q.left, r.top + r.height / 2 - q.top]; } return this.cAt; }
  flyTo(b, cls, n) { const [x, y] = this.at(b), [X, Y] = this.purse(); for (let i = 0; i < Math.min(5, n); i++) { const d = $("i", cls); d.style.cssText = `left:${x}px;top:${y}px`; this.e.fly.appendChild(d); d.animate([{ transform: "none" }, { transform: `translate(${X - x}px, ${Y - y}px) scale(.7)` }], { duration: 520, delay: i * 50, easing: "cubic-bezier(.5,-.25,.7,.7)", fill: "both" }).onfinish = () => { d.remove(); bump(this.e.coinBox, 1.16); }; } }
  coin(b, n) { this.flyTo(b, "cn", n); }
  /** a coin nobody reached in time */
  lost(b) { const [x, y] = this.at(b), d = $("i", "cn off"); d.style.cssText = `left:${x}px;top:${y}px`; this.e.fly.appendChild(d); setTimeout(() => d.remove(), 700); this.g.audio.sfx("lost", { x: b.x }); }
  token(b) { this.flyTo(b, "tk", 1); this.pop(W.caps, null, "side"); }
  free(n) { this.freeN = n; }
  freeEnd(n, c) { this.freeN = 0; const f = this.e.free; f.firstChild.innerHTML = `${n}<small>${COIN}+${c}</small>`; setTimeout(() => f.classList.remove("on"), 1900); }
  tick() { bump(this.e.hand.firstChild.firstChild, 1.3); }
  /** the explaining line. It waits for the big words to go, and for the line before it */
  hint(t, now) { const Q = this.hq = (this.hq || []).filter(q => q !== t); if (!now) Q.push(t); else { clearTimeout(this.ht); this.hnow = null; this.e.hint.classList.remove("on"); Q.unshift(t); } this.tell(); }
  get telling() { return !!(this.hnow || (this.hq && this.hq.length)); }
  tell() {
    const h = this.e.hint; clearTimeout(this.hw); if (!this.hq || !this.hq.length) return; if (this.hnow || this.e.pops.querySelector(".big") || this.g.state !== "play") { this.hw = setTimeout(() => this.tell(), 400); return; }
    const q = this.hnow = this.hq.shift(); h.innerHTML = say(q); h.classList.add("on"); clearTimeout(this.ht); this.ht = setTimeout(() => { h.classList.remove("on"); this.hnow = null; this.tell(); }, 2400 + q.length * 115);
  }
  /** make room. back: it is said again when there is some */
  hush(back) { clearTimeout(this.hw); clearTimeout(this.ht); this.e.hint.classList.remove("on"); if (!back) this.hq = []; else if (this.hnow) this.hq.unshift(this.hnow); this.hnow = null; if (back) this.tell(); }
  pause(on) { if (!on) { this.shut(); this.tell(); return; } this.hush(true); this.over("paused", `<div class="bx"><h2>${W.paused}</h2><button data-a="pause">${W.resume}</button><button data-a="again">${W.over}</button><button data-a="quit">${W.quit}</button></div><div class="how">${[TIP.aim, TIP.num, TIP.hold, this.g.rack.pocket ? TIP.pocket[touch ? 1 : 0] : ""].filter(Boolean).map(t => `<p>${say(t)}</p>`).join("")}</div><a class="tune" href="assets/game/CREDITS.md" target="_blank" rel="noopener">♪ ${TUNES[this.g.wi % 7]}</a>`); this.R.classList.add("play"); }

  /* ================= the score sheet ================= */
  result(clear, r) {
    const g = this.g, L = g.card.map(c => `<tr><th>${WORLDS[c.w % 7]}</th>${Array.from({ length: 6 }, (_, i) => `<td class="${i === 5 ? "big" : ""}" data-m="${c.m[i] || ""}">${this.mark(c.m[i])}</td>`).join("")}</tr>`).join(""); this.R.classList.remove("play");
    this.over("sheet", `<div class="pp"><h2>${W.sheet}</h2><div class="sc"><table>${L}</table></div><div class="tt"><div><span>${W.strikes}</span><b>${g.strikes}</b></div><div><span>${W.best}</span><b>${num(Math.max(r.prev, r.kg))}<i>kg</i></b></div><div class="to"><span>${W.total} ${W.wt}</span><b>${num(r.kg)}<i>kg</i></b>${r.best && r.prev ? `<em class="stamp">${W.newbest}</em>` : ""}</div></div><div class="ba">${clear ? `<button data-a="encore">${W.encore}</button>` : ""}<button class="pr" data-a="bagsel">${W.again}</button><button data-a="quit">${W.quit}</button></div><p class="ty">${W.thanks}</p></div>`);
  }

  /* ================= the workbench ================= */
  bench() {
    const g = this.g; g.shopN = (g.shopN || 0) + 1; this.roll = 0; this.sel = null; this.fresh = true; const held = (this.stock || []).filter(s => s && s.hold && !s.sold); this.fill(held); this.R.classList.remove("play"); this.renderBench();
  }
  fill(held) {
    const g = this.g, own = [...g.rack.slots, g.rack.pocket].filter(Boolean), w = Math.min(6, g.w0), S = []; let k = held.filter(h => h.kind === "ball"), t = held.filter(h => h.kind === "sticker"); for (let i = 0; i < 3; i++) { let o = k[i]; if (!o) for (let j = 0; j < 8; j++) { o = stockOne(w, "ball", own); if (!S.some(q => q.id === o.id)) break; } S.push(o); } S.push(t[0] || stockOne(w, "sticker")); this.stock = S; this.xs = this.xs && this.roll ? this.xs : { slot: false, heart: false };
  }
  xp(k) { const R = this.g.rack; return k === "slot" ? [6, 8, 10][R.cap - 5] : 5; }
  reroll() { return 1 + this.roll; }
  tilt(i) { return ((i * 37 % 11) - 5) * 0.5; }
  renderBench() {
    const g = this.g, R = g.rack, E = R.eval(g.coins), P = R.evalPocket(g.coins), was = this.last || {}, now = {}; const val = (e) => e.id === "egg" || e.b.id === "egg" ? "" : e.roll ? `${e.lo}–${e.max}` : e.p || "–", pw = (e) => { now[e.b.uid] = e.p; const o = was[e.b.uid]; return `<s class="pw ${o != null && o !== e.p ? (e.p > o ? "up" : "dn") : ""}">${val(e)}</s>`; }, twin = this.sel && this.sel.k === "shop" ? this.twin(this.stock[this.sel.i]) : null;
    const fresh = (o) => { const b = o.b = o.b || ball(o.id); R.slots.push(b); const e = R.eval(g.coins).pop(); R.slots.pop(); return e.p || e.roll ? `<s class="pw">${e.roll ? "?" : e.p}</s>` : ""; };
    const it = (o, i) => o.sold ? `<div class="it sold"><span>${W.sold}</span></div>` : `<div class="it ${o.kind}${this.is("shop", i) ? " sel" : ""}${o.price > g.coins ? " poor" : ""}" data-d="shop" data-i="${i}" style="--t:${this.tilt(i + g.shopN)}deg">${o.kind === "ball" ? `<span class="bl1"><img src="${this.pic(o)}" alt="" draggable="false">${fresh(o)}</span>` : this.sticker(o.id)}<b class="n">${o.kind === "ball" ? BALL_T[o.id][0] : STICKER_T[o.id][0]}</b>${PRICE(o.price)}${o.hold ? `<em class="hold">${W.hold}</em>` : ""}${this.twin(o) ? UP : ""}</div>`;
    const xt = ["slot", "heart"].map(k => { const p = this.xp(k), off = this.xs[k] || (k === "slot" && R.cap >= 8) || (k === "heart" && g.hp >= 6); return off ? `<div class="it sold"><span>${k === "slot" && R.cap >= 8 ? W.max : W.sold}</span></div>` : `<div class="it x x-${k}${this.is("x", k) ? " sel" : ""}${p > g.coins ? " poor" : ""}" data-d="x" data-i="${k}"><i class="${k === "slot" ? "well" : "hrt"}"></i><b class="n">${EXTRA_T[k][0]}</b>${PRICE(p)}</div>`; }).join("");
    let used = 0; const slots = E.map((e, i) => { const n = slotsOf(e.b); used += n; return `<div class="wl${n > 1 ? " w2" : ""}${this.is("rack", i) ? " sel" : ""}${e.b === twin ? " fit" : ""}" data-d="rack" data-drop="rack" data-i="${i}"><img src="${this.pic(e.b)}" alt="" draggable="false">${STARS(e.b.lv)}${pw(e)}${e.pos >= 0 ? `<u>${NTH[e.pos]}</u>` : ""}${e.b === twin ? UP : ""}</div>`; }).join("") + Array.from({ length: Math.max(0, R.size - used) }, () => '<div class="wl em" data-drop="rack" data-i="99"></div>').join("") + Array.from({ length: Math.max(0, 8 - R.size) }, () => '<div class="wl lk"></div>').join("");
    const toys = Array.from({ length: 3 }, (_, i) => { const t = R.toys[i]; return t ? `<div class="ty${this.is("toy", i) ? " sel" : ""}" data-d="toy" data-i="${i}"><img src="${this.toys.get(t)}" alt="" draggable="false"></div>` : `<div class="ty em${this.is("toy", i) ? " sel" : ""}" data-d="toy" data-i="${i}"></div>`; }).join("");
    this.last = now; const i = this.info(), nx = STAGES[(g.w0 + 1) % 7], html = `<div class="mt${this.sel && this.sel.put ? " put" : ""}"><div class="hd"><span class="tape big">${W.bench}</span><span class="purse">${COIN}<b>${g.coins}</b></span></div>
      <section class="sale"><h3><span class="tape">${W.sale}</span><button class="nw" data-a="reroll" ${g.coins < this.reroll() ? "disabled" : ""}>${ICON.again}${W.stock}${PRICE(this.reroll())}</button></h3><div class="its">${this.stock.map(it).join("")}${xt}</div></section>
      <section class="say${i ? " on" : ""}">${i || `<p>${SHOP_HINT}</p>`}</section>
      <section class="mine"><h3><span class="tape">${W.rack}</span></h3><div class="rk"><div class="tray">${slots}</div><div class="pk" data-drop="pocket"><span class="tape s">${W.pocket}</span>${P ? `<div class="wl${this.is("pocket", 0) ? " sel" : ""}${R.pocket === twin ? " fit" : ""}" data-d="pocket" data-drop="pocket" data-i="0"><img src="${this.pic(R.pocket)}" alt="" draggable="false">${STARS(R.pocket.lv)}${pw(P)}${R.pocket === twin ? UP : ""}</div>` : `<div class="wl em${this.is("pocket", 0) ? " sel" : ""}" data-d="pocket" data-i="0" data-drop="pocket"></div>`}</div></div></section>
      <div class="fo"><div class="tys"><span class="tape s">${W.toys}</span>${toys}</div><button class="cap" data-a="gacha" ${g.tokens || g.coins >= 5 ? "" : "disabled"}><i class="cp"></i><span>${W.caps}</span>${g.tokens ? `<b>×${g.tokens}</b>` : PRICE(5)}</button><button class="nx" data-a="next">${W.next}<small>${WORLDS[(g.w0 + 1) % 7]}</small></button></div></div>`;
    if (this.mode === "mat" && this.O.classList.contains("bench")) this.O.innerHTML = html; else this.over("mat bench", html); if (this.fresh) { this.fresh = false; this.O.classList.add("in"); setTimeout(() => this.O.classList.remove("in"), 500); } this.point();
  }
  /** the strip of paper points at the thing it is about */
  point() { const S = this.O.querySelector(".say"), e = this.O.querySelector(".sel"); if (!S || !e) return; const a = S.getBoundingClientRect(), b = e.getBoundingClientRect(), under = b.top > a.top, side = under ? b.top - a.bottom > 90 || b.left > a.right : b.right < a.left || b.left > a.right; if (side) return; S.style.setProperty("--x", Math.max(3, Math.min(97, (b.left + b.width / 2 - a.left) / a.width * 100)).toFixed(1) + "%"); S.classList.add(under ? "dn" : "up"); }
  is(k, i) { return this.sel && this.sel.k === k && String(this.sel.i) === String(i); }
  /** the ball you own that this one would go into */
  twin(o) { const R = this.g.rack; return o && o.kind === "ball" && !o.sold && o.id !== "egg" ? [...R.slots, R.pocket].find(b => b && b.id === o.id && b.lv === 0) || null : null; }
  sticker(id) { return `<span class="stk s-${id}"><b>${STICKER_T[id][0]}</b></span>`; }
  /** the strip that explains what you are pointing at */
  info() {
    const s = this.sel, g = this.g, R = g.rack; if (!s) return ""; const line = (n, t, b, x) => `<div><b>${n}</b>${x || ""}<p>${say(t)}</p></div><div class="bt">${b}</div>`, buy = (p, ok) => `<button class="pr" data-a="buy" ${p > g.coins || ok === false ? "disabled" : ""}>${W.buy}${PRICE(p)}</button>`;
    if (s.put) return `<div><b>${STICKER_T[s.put][0]}</b><p>${W.put}</p></div>`;
    if (s.k === "shop") { const o = this.stock[s.i]; if (!o || o.sold) return ""; const hold = `<button data-a="hold"${o.hold ? ' class="hd"' : ""}>${W.hold}</button>`, kept = o.hold ? `<br>${W.kept}` : ""; if (o.kind === "ball") { const full = !this.twin(o) && !R.fits(ball(o.id)); return line(BALL_T[o.id][0], describe(o.id, 0) + (o.hold ? kept : this.twin(o) ? `<br>${W.merge}` : ""), (full ? `<em class="fl">${W.full}</em>` : "") + buy(o.price, !full) + hold); } return line(STICKER_T[o.id][0], STICKER_T[o.id][1] + kept, buy(o.price) + hold); }
    if (s.k === "x") return line(EXTRA_T[s.i][0], EXTRA_T[s.i][1], buy(this.xp(s.i)));
    if (s.k === "toy") { const t = R.toys[s.i]; return t ? line(TOY_T[t][0], TOY_T[t][1], `<button data-a="sell">${W.sell}${PRICE(2)}</button>`) : line(W.toys, BOX_T.toys, ""); }
    const b = s.k === "pocket" ? R.pocket : R.slots[s.i]; if (!b) return s.k === "pocket" ? line(W.pocket, BOX_T.pocket, "") : ""; return line(BALL_T[b.id][0], describe(b.id, b.lv, b) + (b.st ? `<br><i class="mini">${STICKER_T[b.st][0]}</i>${STICKER_T[b.st][1]}` : ""), `<button data-a="sell">${W.sell}${PRICE(R.sellPrice(b))}</button>`, STARS(b.lv));
  }
  sfx(n, o) { this.g.audio.sfx(n, o); }
  pay(p) { if (this.g.coins < p) { this.sfx("deny"); this.shake(); return false; } this.g.coins -= p; return true; }
  shake() { const p = this.O.querySelector(".purse"); if (p) p.animate([{ transform: "none" }, { transform: "translateX(-7px)" }, { transform: "translateX(7px)" }, { transform: "none" }], 300); }
  /** buy stock i and put it at (where, j) */
  take(i, where, j) {
    const g = this.g, R = g.rack, o = this.stock[i]; if (!o || o.sold) return false;
    if (o.kind === "sticker") { const b = where === "pocket" ? R.pocket : R.slots[j]; if (!b || b.id === "egg") return false; if (!this.pay(o.price)) return false; b.st = o.id; o.sold = true; g.rec.seen["s_" + o.id] = 1; this.sfx("stick"); this.sel = { k: where, i: j }; return true; }
    const n = ball(o.id), L = R.slots, T = where === "pocket" ? R.pocket : L[j]; let m = R.canMerge(n, T) ? T : null; if (!m && where == null) m = L.find(b => R.canMerge(n, b)) || (R.canMerge(n, R.pocket) ? R.pocket : null);
    if (m) { if (!this.pay(o.price)) return false; R.merge(n, m); this.sfx("merge", { n: m.lv }); this.sel = m === R.pocket ? { k: "pocket", i: 0 } : { k: "rack", i: L.indexOf(m) }; }
    else if (where === "pocket" && !R.pocket) { if (!this.pay(o.price)) return false; R.pocket = n; this.sfx("place"); this.sel = { k: "pocket", i: 0 }; }
    else { if (!R.fits(n)) { this.sfx("deny"); return false; } if (!this.pay(o.price)) return false; const at = j == null || j > L.length ? L.length : j; L.splice(at, 0, n); this.sfx("place"); this.sel = { k: "rack", i: at }; }
    o.sold = true; g.rec.seen[o.id] = 1; return true;
  }
  /** move a ball you own */
  move(k, i, where, j) {
    const R = this.g.rack, L = R.slots, b = k === "pocket" ? R.pocket : L[i], T = where === "pocket" ? R.pocket : L[j]; if (!b || (k === where && (k === "pocket" || i === j))) return false;
    if (R.canMerge(b, T)) { if (k === "pocket") R.pocket = null; else L.splice(i, 1); R.merge(b, T); this.sfx("merge", { n: T.lv }); this.sel = T === R.pocket ? { k: "pocket", i: 0 } : { k: "rack", i: L.indexOf(T) }; return true; }
    if (where === "pocket") { L.splice(i, 1); const o = R.pocket; R.pocket = b; if (o) L.splice(i, 0, o); this.sel = { k: "pocket", i: 0 }; } else if (k === "pocket") { if (!R.fits(b)) { this.sfx("deny"); return false; } R.pocket = null; const at = Math.min(j, L.length); L.splice(at, 0, b); this.sel = { k: "rack", i: at }; } else { L.splice(i, 1); const at = Math.min(j, L.length); L.splice(at, 0, b); this.sel = { k: "rack", i: at }; } this.sfx("place"); return true;
  }
  act(a, el) {
    const g = this.g, R = g.rack, s = this.sel; if (a === "mute") return g.mute(); if (a === "pause") return g.pause();
    if (a === "coll") { this.from = this.mode; this.sfx("tick"); return this.coll(); } if (a === "back") { this.sfx("tick"); return this.title(); } if (a === "bag") { this.sfx("place"); return g.begin(el.dataset.k); } if (a === "bagsel") { g.toTitle(); return this.bags(); } if (a === "again") { return g.begin(g.bag); } if (a === "quit") { return g.toTitle(); } if (a === "encore") { return g.encore(); }
    if (a === "next") { this.stockSeen = true; this.sfx("gate"); this.shut(); return g.closeBench(); }
    if (a === "gacha") return this.gacha(); if (a === "gopen") { g.gacha.tap(); return; } if (a === "keep") return this.gachaKeep(el.dataset.i); if (a === "leave") return this.gachaKeep(null);
    if (a === "reroll") { if (!this.pay(this.reroll())) return; this.roll++; this.fill(this.stock.filter(q => q.hold && !q.sold)); this.sel = null; this.sfx("reroll"); }
    else if (a === "hold" && s && s.k === "shop") { const o = this.stock[s.i]; o.hold = !o.hold; this.sfx("tick"); }
    else if (a === "buy" && s) { if (s.k === "x") { if (this.pay(this.xp(s.i))) { this.xs[s.i] = true; if (s.i === "slot") R.cap++; else { g.hp++; g.maxHp = Math.max(g.maxHp, g.hp); this.hp(); } this.sfx("buy"); this.sel = null; } } else { const o = this.stock[s.i]; if (o.kind === "sticker") { if (g.coins < o.price) this.pay(o.price); else this.sel = { k: "shop", i: s.i, put: o.id }; } else this.take(s.i, null); } }
    else if (a === "sell" && s) { if (s.k === "toy") { R.toys.splice(s.i, 1); g.coins += 2; } else { const b = s.k === "pocket" ? R.pocket : R.slots[s.i]; if (!b || (s.k === "rack" && R.slots.length <= 1)) { this.sfx("deny"); return; } g.coins += R.sellPrice(b); if (s.k === "pocket") R.pocket = null; else R.slots.splice(s.i, 1); } this.sel = null; this.sfx("sell"); }
    this.renderBench();
  }
  /* drag: pick up, carry, drop. A tap only selects */
  pd(ev) { if (ev.button) return; if (this.mode === "gacha") { this.gd = true; const [x, y] = this.nd(ev); this.g.gacha.drag(x, y, true); this.gt = performance.now(); return; } const d = ev.target.closest("[data-d]"); if (!d || ev.target.closest("button")) return; this.dg = { el: d, k: d.dataset.d, i: d.dataset.i, x: ev.clientX, y: ev.clientY, on: false }; this.g.audio.resume(); }
  nd(ev) { const r = this.R.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2]; }
  pm(ev) {
    if (this.mode === "gacha") { if (this.gd) { const [x, y] = this.nd(ev); this.g.gacha.drag(x, y); } return; } const D = this.dg; if (!D || D.k === "x" || D.k === "toy") return; if (!D.on) { if (Math.hypot(ev.clientX - D.x, ev.clientY - D.y) < 7) return; const o = D.k === "shop" ? this.stock[D.i] : null; if (o && o.sold) { this.dg = null; return; } D.on = true; const im = D.el.querySelector("img, .stk"); if (!im) { this.dg = null; return; } D.gh = $("div", "ghost"); D.gh.appendChild(im.cloneNode(true)); this.R.appendChild(D.gh); D.el.classList.add("lift"); this.sfx("pick"); }
    const r = this.R.getBoundingClientRect(); D.gh.style.transform = `translate(${ev.clientX - r.left}px, ${ev.clientY - r.top}px)`; const T = this.dropAt(ev), key = T ? T.where + T.j : ""; if (key !== D.key) { D.key = key; for (const q of this.O.querySelectorAll(".hov")) q.classList.remove("hov"); if (T) T.el.classList.add("hov"); }
  }
  dropAt(ev) { const e = document.elementFromPoint(ev.clientX, ev.clientY), d = e && e.closest && e.closest("[data-drop]"); return d ? { el: d, where: d.dataset.drop, j: +(d.dataset.i || 0) } : null; }
  pu(ev) {
    if (this.mode === "gacha") { this.gd = false; return; } const D = this.dg; this.dg = null; if (!D) return;
    if (!D.on) { const s = this.sel; if (s && s.put && (D.k === "rack" || D.k === "pocket")) { this.take(s.i, D.k, +D.i); this.renderBench(); return; } this.sel = this.is(D.k, D.i) ? null : { k: D.k, i: D.k === "x" ? D.i : +D.i }; this.sfx("tick"); this.renderBench(); return; }
    D.gh.remove(); const T = this.dropAt(ev); if (T) { if (D.k === "shop") this.take(+D.i, T.where, T.j); else this.move(D.k, +D.i, T.where, T.j); } this.renderBench();
  }

  /* ================= capsule machine ================= */
  gacha() {
    const g = this.g; if (g.tokens) g.tokens--; else if (!this.pay(5)) return; if (!g.gacha) g.gacha = new Gacha(g); const have = g.rack.toys, p = capsule(have, g.rack.has("dice"), g.w0); this.sfx("insert"); this.over("gacha", `<p class="gt"><span>${W.turn}</span><i></i></p><div class="gr"></div>`); g.gacha.open(p, BG[g.wi]); g.renderer.setPixelRatio(Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)) * (g.lite ? 0.8 : 1)); g.renderer.setSize(g.w, g.h, false); this.prize = p;
  }
  gachaRarity(n) { const r = this.O.querySelector(".gr"); if (r) { r.className = "gr on r" + n; r.innerHTML = `<b>${RARITY[n]}</b>`; } const t = this.O.querySelector(".gt"); if (t) t.remove(); }
  gachaWait() { this.O.insertAdjacentHTML("beforeend", `<button class="go2" data-a="gopen">${W.open2}</button>`); }
  gachaShow(p) {
    const t = p.kind === "toy" ? TOY_T[p.id] : [BALL_T[p.id][0] + " ★".repeat(p.lv), describe(p.id, p.lv)], R = this.g.rack, full = p.kind === "toy" && R.toys.length >= 3, b = this.O.querySelector(".go2"); if (b) b.remove(); this.g.rec.seen[p.kind === "toy" ? "t_" + p.id : p.id] = 1;
    this.O.insertAdjacentHTML("beforeend", `<div class="gc r${p.rar}"><h2>${t[0]}</h2><p>${say(t[1])}</p>${full ? `<p class="sw">${W.swap}</p><div class="sws">${R.toys.map((q, i) => `<button data-a="keep" data-i="${i}"><img src="${this.toys.get(q)}" alt=""><span>${TOY_T[q][0]}</span></button>`).join("")}</div><button data-a="leave">${W.leave}</button>` : `<button class="pr" data-a="keep">OK</button>`}</div>`);
  }
  gachaKeep(i) {
    const p = this.prize, g = this.g, R = g.rack; if (i !== null) { if (p.kind === "toy") { if (i != null && i !== "undefined" && R.toys.length >= 3) R.toys.splice(+i, 1, p.id); else R.toys.push(p.id); } else { const b = ball(p.id, p.lv), m = R.slots.find(q => R.canMerge(b, q)); if (m) R.merge(b, m); else if (R.fits(b)) R.slots.push(b); else if (!R.pocket) R.pocket = b; else g.coins += R.sellPrice(b); } this.sfx("place"); }
    g.gacha.close(); g.resize(); g.save(); this.over("mat bench", ""); this.renderBench();
  }

  update(dt) {
    const g = this.g; if (this.freeN) { const f = this.e.free; f.classList.add("on"); f.firstChild.textContent = this.freeN; this.freeN = 0; bump(f.firstChild, 1.16); } if (this.mode === "gacha" && g.gacha) { if (this.gd && performance.now() - this.gt > 350 && g.gacha.v < 0.06) g.gacha.hold(dt); const t = this.O.querySelector(".gt i"); if (t) t.style.transform = `scaleX(${(g.gacha.a / 6.2832).toFixed(3)})`; }
    if (Math.abs(g.kg - this.shownKg) > 0.5) { this.shownKg += (g.kg - this.shownKg) * Math.min(1, dt * 7); if (g.kg - this.shownKg < 1) this.shownKg = g.kg; const t = num(this.shownKg); if (t !== this.tk) { this.tk = t; this.e.wt.textContent = t; } } else if (g.kg === 0 && this.tk !== "0") { this.tk = "0"; this.shownKg = 0; this.e.wt.textContent = "0"; }
    if (g.coins !== this.shownCoin) { this.shownCoin = g.coins; this.e.coin.textContent = g.coins; }
  }
  /** for the test bots: one purchase per call. returns false when done */
  autoShop(build) {
    const g = this.g, R = g.rack, buy = (i) => this.take(i, null); if (build === "none") return false; if (!this.stock) return false;
    if (g.tokens) { g.tokens--; const p = capsule(R.toys, R.has("dice"), g.w0); this.prize = p; if (p.kind === "toy") { if (R.toys.length < 3) R.toys.push(p.id); } else { const b = ball(p.id, p.lv); if (R.fits(b)) R.slots.push(b); } return true; }
    const S = this.stock.map((o, i) => [o, i]).filter(([o]) => !o.sold && o.price <= g.coins); if (build === "random") { if (R.cap < 8 && !this.xs.slot && g.coins >= this.xp("slot") && Math.random() < 0.4) { g.coins -= this.xp("slot"); this.xs.slot = true; R.cap++; return true; } const c = S.filter(([o]) => o.kind === "sticker" || this.twin(o) || R.fits(ball(o.id))); if (!c.length) return false; const [o, i] = pick(c); return o.kind === "sticker" ? this.take(i, "rack", Math.random() * R.slots.length | 0) : buy(i); }
    /* smart: total PWR of the rack per coin */
    const val = () => { const E = R.eval(g.coins).filter(e => e.id !== "egg").map(e => e.p); let t = 0; for (let i = 0; i < E.length; i++) t += E[i] * (1.3 - i * 0.08); return t; }; const base = val(); let best = null, bv = 0.35;
    for (const [o, i] of S) { if (o.kind === "ball" && o.id !== "egg") { const n = ball(o.id), m = R.slots.find(b => R.canMerge(n, b)); if (m) { m.lv++; const v = (val() - base) / o.price; m.lv--; if (v > bv) { bv = v; best = () => buy(i); } } else if (R.fits(n)) for (let j = 0; j <= R.slots.length; j++) { R.slots.splice(j, 0, n); const v = (val() - base) / o.price; R.slots.splice(j, 1); if (v > bv) { bv = v; best = () => this.take(i, "rack", j) || buy(i); } } else for (let j = 0; j < R.slots.length; j++) { const old = R.slots[j]; R.slots[j] = n; const v = (val() - base) / o.price; R.slots[j] = old; if (v > bv + 0.2) { bv = v; best = () => { g.coins += R.sellPrice(old); R.slots.splice(j, 1); return this.take(i, "rack", j); }; } } } else if (o.kind === "sticker") for (let j = 0; j < R.slots.length; j++) { const b = R.slots[j], k = b.st; b.st = o.id; const v = (val() - base) / o.price; b.st = k; if (v > bv) { bv = v; best = () => this.take(i, "rack", j); } } }
    if (R.cap < 8 && !this.xs.slot && g.coins >= this.xp("slot") + 3) { g.coins -= this.xp("slot"); this.xs.slot = true; R.cap++; return true; } if (best && best()) return true; if (g.hp < 3 && !this.xs.heart && g.coins >= 5) { g.coins -= 5; this.xs.heart = true; g.hp++; return true; } if (g.coins >= 6 + this.reroll()) { g.coins -= this.reroll(); this.roll++; this.fill([]); return true; } return false;
  }
}
