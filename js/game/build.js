/* SHATTER RUN // build.js — build panels (ordered ball modules), trait panels (passives), gacha.
   v8 (2026-12-11).

   ACTIVE: 5 groups × 10. Three slots, fired left → right while a ball is in flight (one every PANEL_DT seconds;
   breaking something fires the next one at once). Order changes what happens, e.g.
   大玉 → 分裂 gives three big balls early; 分裂 → 大玉 fans out small and swells later;
   貫通 → 分裂 punches through the first pane, then bursts behind it.
   PASSIVE: 3 groups × 10, always on; the best copy of each counts.
   Every panel has a value per rarity (N / R / SR / SSR / UR). Two equal copies (same panel, same rarity)
   merge into one of the next rarity. Everything you get is kept (inventory); you choose the 3 actives.
*/
export const RAR = ["N", "R", "SR", "SSR", "UR"];
export const RAR_COL = ["#9aa3b5", "#3aa0ff", "#ffc63a", "#ff4bd8", "#ffffff"];
export const PANEL_DT = 0.14;
export const SLOTS = 3;
export const TOP = RAR.length - 1;

const pct = (v) => Math.round(v * 100) + "%";
const all = (v) => v >= 99;
/* ---- ACTIVE: 5 groups × 10, fired in slot order. fire() lives in game.js (needs the world). ---- */
export const MODS = {
  /* 弾体 — the ball itself */
  accel:  { g: "弾体", name: "加速",   icon: "»", v: [1.2, 1.3, 1.45, 1.65, 2.0],   d: (v) => `玉の速さ ×${v}` },
  big:    { g: "弾体", name: "大玉",   icon: "●", v: [1.3, 1.55, 1.8, 2.2, 3.0],    d: (v) => `玉の大きさ ×${v}` },
  shrink: { g: "弾体", name: "縮小",   icon: "·", v: [1.15, 1.25, 1.35, 1.5, 1.7],  d: (v) => `玉が小さくなり、速さ ×${v}・得点 ×${v}` },
  home:   { g: "弾体", name: "追尾",   icon: "◎", v: [3, 5, 8, 12, 20],             d: (v) => `以後、前方の弱点へ曲がる（強さ ${v}）` },
  rebound:{ g: "弾体", name: "跳弾",   icon: "↯", v: [1, 2, 4, 6, 10],              d: (v) => `跳ねられる回数 +${v}・跳ねても減速しにくい` },
  crit:   { g: "弾体", name: "照準",   icon: "✛", v: [1.2, 1.4, 1.65, 2.0, 2.6],    d: (v) => `以後、この玉の弱点判定 ×${v}` },
  heavy:  { g: "弾体", name: "重量弾", icon: "▼", v: [2, 3, 4, 5, 7],               d: (v) => `以後、割った板の奥 ${v} m 以内の板も割る` },
  grow:   { g: "弾体", name: "膨張",   icon: "◉", v: [1.4, 1.8, 2.3, 2.9, 4.0],    d: (v) => `以後、毎秒 ×${v} で膨らむ（最大 3.5 倍）` },
  phase:  { g: "弾体", name: "透過",   icon: "◌", v: [0.3, 0.5, 0.8, 1.2, 2.0],    d: (v) => `${v} 秒間、鉄板・鉄格子をすり抜ける` },
  shardb: { g: "弾体", name: "硝子弾", icon: "◆", v: [1, 1, 2, 2, 3],               d: (v) => `以後、割るたび小さな玉を ${v} 個まっすぐ前へ撃ち出す` },
  /* 分岐 — more balls */
  split:  { g: "分岐", name: "分裂",   icon: "⋔", v: [2, 3, 4, 5, 7],               d: (v) => `玉が ${v} 個に分かれる（狭い扇）` },
  spread: { g: "分岐", name: "拡散",   icon: "⁂", v: [3, 3, 5, 5, 7],               d: (v, r) => `玉が ${v} 個に分かれ、左右に${r >= 1 ? "大きく" : ""}広がる` },
  vsplit: { g: "分岐", name: "縦分裂", icon: "⋮", v: [2, 3, 3, 4, 5],               d: (v) => `玉が上下 ${v} 個に分かれる` },
  ring:   { g: "分岐", name: "輪舞",   icon: "✺", v: [4, 5, 6, 8, 10],              d: (v) => `玉が輪になって ${v} 個に散る` },
  swarm:  { g: "分岐", name: "群体",   icon: "∴", v: [4, 6, 8, 10, 14],             d: (v) => `小さな玉 ${v} 個に砕ける（大きさ ×0.55）` },
  fork:   { g: "分岐", name: "分岐弾", icon: "⑂", v: [2, 3, 3, 4, 5],               d: (v) => `次に割った所で ${v} 個に分かれる` },
  mito:   { g: "分岐", name: "増殖",   icon: "❋", v: [1, 1, 2, 2, 3],               d: (v) => `以後、割るたび玉が 1 個増える（${v} 世代まで）` },
  twin:   { g: "分岐", name: "平行弾", icon: "‖", v: [0.5, 0.7, 0.9, 1.2, 1.6],    d: (v) => `横に ${v} m 離れた平行な 2 発になる` },
  cross:  { g: "分岐", name: "十字",   icon: "✚", v: [0.7, 0.8, 0.9, 1.0, 1.2],    d: (v) => `上下左右 4 発に分かれる（大きさ ×${v}）` },
  scatter:{ g: "分岐", name: "乱れ撃ち", icon: "⁘", v: [3, 4, 5, 7, 9],             d: (v) => `ばらばらの向きに ${v} 個へ分かれる` },
  /* 破壊 — what happens when it lands */
  pierce: { g: "破壊", name: "貫通",   icon: "⇥", v: [1, 2, 3, 5, 99],              d: (v) => `次の${all(v) ? "全部の" : ` ${v} 枚の`}板を減速せず抜ける（二重板も一撃）` },
  blast:  { g: "破壊", name: "爆裂",   icon: "✸", v: [1.8, 2.3, 2.8, 3.5, 4.5],    d: (v) => `次に割った所で半径 ${v} m の爆発` },
  shock:  { g: "破壊", name: "衝撃",   icon: "◈", v: [0.8, 1.1, 1.4, 1.8, 2.4],    d: (v) => `以後、割るたび半径 ${v} m の板も割れる` },
  zap:    { g: "破壊", name: "雷撃",   icon: "ϟ", v: [1, 1, 2, 3, 4],               d: (v) => `以後、割るたび近くの ${v} 枚に雷が飛ぶ` },
  drill:  { g: "破壊", name: "穿孔",   icon: "⌖", v: [1, 1, 2, 3, 99],              d: (v) => `次の${all(v) ? "全部の" : ` ${v} 枚の`}要塞板・錠前板を、どこに当てても割る` },
  freeze: { g: "破壊", name: "凍結",   icon: "❄", v: [1, 1.5, 2, 3, 4],             d: (v) => `以後、割った所から 6 m の動く板が ${v} 秒止まる` },
  ric:    { g: "破壊", name: "連鎖弾", icon: "⤳", v: [1, 1, 2, 2, 3],               d: (v) => `次の ${v} 回、割ったあと一番近い板へ向きを変える` },
  score:  { g: "破壊", name: "連爆",   icon: "★", v: [1.2, 1.4, 1.6, 2.0, 3.0],    d: (v) => `以後、この玉の得点 ×${v}` },
  recover:{ g: "破壊", name: "回収",   icon: "⟲", v: [0.08, 0.14, 0.2, 0.28, 0.4], d: (v) => `以後、割るたび ${pct(v)} で玉 +1` },
  alchem: { g: "破壊", name: "錬金",   icon: "¤", v: [0.04, 0.07, 0.1, 0.15, 0.25], d: (v) => `以後、割るたび ${pct(v)} で CHIP +1` },
  /* 重力 — bending the flight */
  lowg:   { g: "重力", name: "低重力", icon: "↟", v: [0.7, 0.5, 0.3, 0.1, 0],      d: (v) => `以後の重力 ×${v}。まっすぐ奥まで飛ぶ` },
  dive:   { g: "重力", name: "急降下", icon: "↡", v: [2, 2.5, 3, 3.5, 4.5],        d: (v) => `以後の重力 ×${v}。下の物と床を狙う` },
  antig:  { g: "重力", name: "反重力", icon: "⇡", v: [0.2, 0.35, 0.5, 0.7, 1.0],   d: (v) => `以後、上へ ${v}G で落ちていく` },
  well:   { g: "重力", name: "重力井戸", icon: "⊛", v: [2, 3, 4, 5, 7],             d: (v) => `次に割った所から ${v} m の結晶・小箱を引き込んで割る` },
  helix:  { g: "重力", name: "螺旋",   icon: "∿", v: [0.3, 0.45, 0.6, 0.8, 1.1],   d: (v) => `以後、半径 ${v} m の螺旋を描いて飛ぶ` },
  hover:  { g: "重力", name: "滞空",   icon: "⏸", v: [0.25, 0.35, 0.45, 0.6, 0.8], d: (v) => `空中で ${v} 秒止まり、速くなって再発進` },
  seek:   { g: "重力", name: "結晶引力", icon: "◇", v: [6, 10, 16, 24, 40],         d: (v) => `以後、近くの結晶へ吸い寄せられる（強さ ${v}）` },
  pull:   { g: "重力", name: "引力弾", icon: "⊕", v: [3, 5, 8, 12, 18],             d: (v) => `以後、近くの板の中心へ曲がる（強さ ${v}）` },
  tramp:  { g: "重力", name: "跳躍",   icon: "⤒", v: [0.75, 0.9, 1.05, 1.2, 1.4],  d: (v) => `以後、床で ×${v} の高さまで跳ね返る（+2 回）` },
  vortex: { g: "重力", name: "渦",     icon: "@", v: [0.8, 1.1, 1.4, 1.8, 2.4],    d: (v) => `以後、周り ${v} m の結晶・小箱を巻き込んで割る` },
  /* 特殊 — bending the panel order and the rules */
  echo:   { g: "特殊", name: "反響",   icon: "↺", v: [1, 1, 2, 2, 3],               d: (v) => `直前のパネルをもう ${v} 回発動` },
  loop:   { g: "特殊", name: "輪廻",   icon: "∞", v: [1, 1, 2, 2, 3],               d: (v) => `ここまで来たら先頭のパネルに戻る（${v} 回）` },
  clone:  { g: "特殊", name: "残像",   icon: "⧉", v: [1, 1, 2, 2, 3],               d: (v) => `手元から同じ狙いでもう ${v} 発（玉は減らない。この次のパネルから始まる）` },
  rush:   { g: "特殊", name: "即時",   icon: "⇶", v: [1, 1, 2, 2, 3],               d: (v) => `この後の ${v} 枚を間を置かずに発動` },
  tempo:  { g: "特殊", name: "加速詠唱", icon: "⏩", v: [0.8, 0.65, 0.5, 0.35, 0.2], d: (v) => `この玉のパネル間隔 ×${v}` },
  stopw:  { g: "特殊", name: "時止め", icon: "⏱", v: [0.3, 0.5, 0.8, 1.1, 1.6],    d: (v) => `周り 20 m の動く板が ${v} 秒止まる` },
  bullet: { g: "特殊", name: "鈍化",   icon: "⌛", v: [0.85, 0.75, 0.65, 0.55, 0.45], d: (v) => `0.5 秒間、時間 ×${v}` },
  life:   { g: "特殊", name: "持続",   icon: "⧖", v: [0.5, 1, 1.5, 2, 3],           d: (v) => `玉の寿命 +${v} 秒` },
  refund: { g: "特殊", name: "保証",   icon: "⎌", v: [0.25, 0.4, 0.6, 0.8, 1],     d: (v) => `この投げが何も割れなければ ${pct(v)} で玉を返す` },
  combo:  { g: "特殊", name: "連打",   icon: "⁺", v: [1, 2, 3, 4, 6],               d: (v) => `この投げが割るたび COMBO +${v} 追加` },
};
/* ---- PASSIVE: 3 groups × 10, always on. Read with game.pv(id). ---- */
export const TRAITS = {
  /* 急所 */
  critsize:  { g: "急所", name: "照準補正",   v: [1.08, 1.15, 1.25, 1.4, 1.65],  d: (v) => `すべての弱点判定 ×${v}` },
  critballs: { g: "急所", name: "急所の報酬", v: [1, 1, 2, 3, 4],                d: (v) => `CRITICAL で玉 +${v} 追加` },
  critchip:  { g: "急所", name: "急所の褒賞", v: [0.15, 0.25, 0.4, 0.6, 1],      d: (v) => `CRITICAL の ${pct(v)} で CHIP +1` },
  critwave:  { g: "急所", name: "衝撃波",     v: [1.15, 1.35, 1.6, 2.0, 2.6],    d: (v) => `CRITICAL の周囲割れ ×${v} の広さ` },
  armor:     { g: "急所", name: "砕甲",       v: [6, 5, 4, 3, 2],                d: (v) => `要塞板は弱点以外でも ${v} 発で割れる` },
  critslow:  { g: "急所", name: "集中",       v: [1.3, 1.6, 2.0, 2.5, 3.2],      d: (v) => `CRITICAL のスロー ×${v} の長さ` },
  critchain: { g: "急所", name: "狙撃手",     v: [5, 4, 4, 3, 2],                d: (v) => `連続 CRITICAL の褒美（玉 +5）が ${v} 回ごと` },
  critscore: { g: "急所", name: "急所の名誉", v: [1.5, 2, 2.5, 3, 5],            d: (v) => `CRITICAL の得点 ×${v}` },
  lockpick:  { g: "急所", name: "解錠",       v: [1.15, 1.3, 1.45, 1.6, 1.9],    d: (v) => `錠前の鍵が ×${v} の大きさ` },
  focus:     { g: "急所", name: "見切り",     v: [0.95, 0.9, 0.84, 0.76, 0.62],  d: (v) => `動く板の速さ ×${v}` },
  /* 経済 */
  regen:     { g: "経済", name: "自己修復",   v: [6, 5, 4, 3, 2],                d: (v) => `${v} 秒ごとに玉 +1` },
  thrift:    { g: "経済", name: "倹約",       v: [0.08, 0.15, 0.22, 0.32, 0.5],  d: (v) => `${pct(v)} で投げても玉が減らない` },
  interest:  { g: "経済", name: "利子",       v: [1.08, 1.15, 1.22, 1.32, 1.5],  d: (v) => `ステージクリアで玉 ×${v}` },
  chipper:   { g: "経済", name: "両替",       v: [1, 2, 3, 4, 6],                d: (v) => `ステージクリアで CHIP +${v}` },
  discount:  { g: "経済", name: "値切り",     v: [0.08, 0.15, 0.22, 0.32, 0.5],  d: (v) => `ガチャが ${pct(v)} 安い` },
  luck:      { g: "経済", name: "幸運",       v: [1.1, 1.25, 1.4, 1.65, 2.2],    d: (v) => `SR 以上が ×${v} 出やすい` },
  collector: { g: "経済", name: "収集家",     v: [12, 10, 8, 6, 4],              d: (v) => `板を ${v} 枚割るごとに玉 +1` },
  crystal:   { g: "経済", name: "結晶精錬",   v: [1, 2, 3, 4, 6],                d: (v) => `結晶で得る玉 +${v}` },
  resonance: { g: "経済", name: "結晶共鳴",   v: [2, 2.5, 3.5, 4.5, 6],          d: (v) => `結晶を割ると半径 ${v} m の結晶も割れる` },
  goldrush:  { g: "経済", name: "黄金狂",     v: [2, 3, 5, 7, 12],               d: (v) => `JACKPOT で玉 +${v}・金の板が増える` },
  /* 生存 */
  cushion:   { g: "生存", name: "緩衝材",     v: [1, 2, 3, 4, 6],                d: (v) => `衝突で失う玉 −${v}（基本 8）` },
  shield:    { g: "生存", name: "予備シールド", v: [1, 1, 2, 2, 3], stack: true, d: (v) => `衝突を ${v} 回無効化（取るたび加算）` },
  revive:    { g: "生存", name: "保険",       v: [8, 12, 18, 25, 40], stack: true, d: (v) => `玉 0 で衝突しても一度だけ玉 ${v} で続行` },
  afterglow: { g: "生存", name: "残光",       v: [0.3, 0.6, 1.0, 1.5, 2.5],      d: (v) => `COMBO の猶予 +${v} 秒` },
  overcharge:{ g: "生存", name: "過給",       v: [1.1, 1.2, 1.35, 1.5, 1.8],     d: (v, r) => `OVERDRIVE が ×${v} で貯まり、${r + 1} 秒長い` },
  slowmo:    { g: "生存", name: "予知",       v: [0.88, 0.8, 0.7, 0.6, 0.5],     d: (v) => `進路の板が 12 m 以内に来ると時間 ×${v}` },
  rapid:     { g: "生存", name: "連射",       v: [0.9, 0.8, 0.7, 0.55, 0.4],     d: (v) => `投げの間隔 ×${v}` },
  quick:     { g: "生存", name: "早撃ち",     v: [0.9, 0.8, 0.7, 0.55, 0.4],     d: (v) => `パネルの発動間隔 ×${v}` },
  calm:      { g: "生存", name: "平常心",     v: [0.42, 0.35, 0.25, 0.15, 0],    d: (v) => `MISS で失う COMBO が ${pct(v)}（基本 50%）` },
  perfect:   { g: "生存", name: "完璧主義",   v: [3, 5, 8, 12, 20],              d: (v, r) => `PERFECT で玉 +${v}・CHIP +${r + 1}` },
};
export const GROUPS = ["弾体", "分岐", "破壊", "重力", "特殊", "急所", "経済", "生存"];
export const descOf = (kind, id, r) => { const T = kind === "act" ? MODS[id] : TRAITS[id]; return T.d(T.v[r], r); };

/* ---- gacha ---- */
export const COST1 = 5, COST5 = 20, PITY = 40;
const BASE_RATE = [0.5, 0.3, 0.14, 0.045, 0.015];
export function rollRarity(luck, pityHit, floorSR) {
  const w = BASE_RATE.slice(); w[2] *= luck; w[3] *= luck; w[4] *= luck;
  if (pityHit) { w[0] = w[1] = w[2] = 0; }
  else if (floorSR) { w[0] = 0; w[1] = 0; }
  const tot = w.reduce((a, b) => a + b, 0); let r = Math.random() * tot;
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
  return 0;
}
export function rollItem(r) {
  if (Math.random() < 0.6) { const ids = Object.keys(MODS); return { kind: "act", id: ids[Math.random() * ids.length | 0], r }; }
  const ids = Object.keys(TRAITS); return { kind: "pas", id: ids[Math.random() * ids.length | 0], r };
}

/* ---- markup helpers ---- */
export function panelHTML(m, extra) {
  if (!m) return `<div class="bp empty"${extra || ""}><span class="bp-i">＋</span><small>空き</small></div>`;
  const T = MODS[m.id];
  return `<div class="bp r${m.r}"${extra || ""}><span class="bp-r">${RAR[m.r]}</span><span class="bp-i">${T.icon}</span><b>${T.name}</b><small>${T.d(T.v[m.r], m.r)}</small></div>`;
}
export function itemCard(it, note) {
  const T = it.kind === "act" ? MODS[it.id] : TRAITS[it.id];
  return `<div class="gc r${it.r}"><span class="gc-r">${RAR[it.r]}</span><span class="gc-k">${it.kind === "act" ? "アクティブ // " + T.g : "パッシブ // " + T.g}</span>${it.kind === "act" ? `<span class="gc-i">${T.icon}</span>` : ""}<b>${T.name}</b><small>${T.d(T.v[it.r], it.r)}</small>${note ? `<em>${note}</em>` : ""}</div>`;
}

/** capsule animation. results: [{kind,id,r,note}]. Resolves when the player taps through. */
export function playGacha(root, results, audio) {
  return new Promise((resolve) => {
    const top = Math.max(...results.map(r => r.r));
    // 昇格演出: sometimes the machine glows one tier (or two) low and then jumps
    const tease = top >= 2 && Math.random() < 0.45 ? Math.max(1, top - 1 - (top === 4 && Math.random() < 0.5 ? 1 : 0)) : top;
    root.innerHTML = `<div class="gx"><div class="gx-rays r${top}"></div><div class="gx-cap r${tease}"><i></i></div><p class="gx-tap">TAP</p><div class="gx-row"></div></div>`;
    const gx = root.firstChild, cap = gx.querySelector(".gx-cap"), row = gx.querySelector(".gx-row");
    let phase = 0, timer = 0, skip = false;
    const finish = () => {
      clearTimeout(timer); phase = 9;
      row.innerHTML = results.map(it => itemCard(it, it.note)).join("");
      row.querySelectorAll(".gc").forEach(c => c.classList.add("in"));
      gx.classList.add("done"); cap.classList.add("gone");
      gx.querySelector(".gx-tap").textContent = "TAP で続ける";
      gx.onclick = (e) => { e.stopPropagation(); resolve(); };
    };
    const revealOne = (i) => {
      if (skip) return finish();
      if (i >= results.length) { timer = setTimeout(finish, 450); return; }
      const it = results[i];
      row.insertAdjacentHTML("beforeend", itemCard(it, it.note));
      const card = row.lastChild; requestAnimationFrame(() => card.classList.add("in"));
      audio.gachaReveal(it.r);
      if (it.r >= 3) { gx.classList.remove("ssr", "ur"); void gx.offsetWidth; gx.classList.add(it.r === 4 ? "ur" : "ssr"); }
      timer = setTimeout(() => revealOne(i + 1), it.r >= 3 ? 1400 : it.r === 2 ? 700 : 380);
    };
    const open = () => {
      phase = 2; cap.classList.add("open"); audio.gachaReveal(Math.min(top, 1));
      if (top >= 3) { gx.classList.add("flash"); }
      timer = setTimeout(() => { cap.classList.add("gone"); revealOne(0); }, top >= 3 ? 900 : 500);
    };
    // phase 0: shake; phase 1: (maybe) promote; phase 2: open
    cap.classList.add("shake"); audio.gachaRise();
    timer = setTimeout(() => {
      if (tease !== top) { phase = 1; cap.className = "gx-cap shake promote r" + top; audio.gachaReveal(top - 1); timer = setTimeout(open, 900); }
      else open();
    }, 1000);
    gx.onclick = (e) => { e.stopPropagation(); if (phase < 9) { skip = true; finish(); } };
  });
}
