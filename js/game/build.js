/* SHATTER RUN // build.js — build panels (ordered ball modules), trait panels (passives), gacha.
   v8 (2026-12-11), v9 (2026-12-11): conditional panels hold the chain, 5 passive slots, new gacha show.

   ACTIVE: 5 groups × 10. Three slots, fired left → right while a ball is in flight, one every PANEL_DT seconds.
   A conditional panel (c: field) holds the chain until its condition is met, then the next fires at once, e.g.
   分岐弾 → 分裂: the ball splits where it breaks something, and each half splits again right after.
   貫通 → 分裂: punches through the panes first, then bursts behind them.
   PASSIVE: 3 groups × 10. Only the 5 equipped in the passive slots work.
   Every panel has a value per rarity (N / R / SR / SSR / UR). Two equal copies (same panel, same rarity)
   merge into one of the next rarity. Everything you get is kept (inventory); you choose the 3 actives.
*/
export const RAR = ["N", "R", "SR", "SSR", "UR"];
export const RAR_COL = ["#9aa3b5", "#3aa0ff", "#ffc63a", "#ff4bd8", "#ffffff"];
export const PANEL_DT = 0.2;
export const SLOTS = 3;
export const PSLOTS = 5;
export const TOP = RAR.length - 1;

const pct = (v) => Math.round(v * 100) + "%";
/* ---- ACTIVE: 5 groups × 10, fired in slot order. fire() lives in game.js (needs the world). ---- */
export const MODS = {
  /* 弾体 — the ball itself */
  accel:  { g: "弾体", name: "加速",   icon: "»", v: [1.2, 1.3, 1.45, 1.65, 2.0], max: 2.8,  d: (v) => `玉の速さ ×${v}` },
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
  fork:   { g: "分岐", name: "分岐弾", icon: "⑂", v: [2, 3, 3, 4, 5],  c: "fork",   d: (v) => `何かを割ったら、そこで ${v} 個に分かれる` },
  mito:   { g: "分岐", name: "増殖",   icon: "❋", v: [1, 1, 2, 2, 3],               d: (v) => `以後、割るたび玉が 1 個増える（${v} 世代まで）` },
  twin:   { g: "分岐", name: "平行弾", icon: "‖", v: [0.5, 0.7, 0.9, 1.2, 1.6], max: 1.8,   d: (v) => `横に ${v} m 離れた平行な 2 発になる` },
  cross:  { g: "分岐", name: "十字",   icon: "✚", v: [0.7, 0.8, 0.9, 1.0, 1.2],    d: (v) => `上下左右 4 発に分かれる（大きさ ×${v}）` },
  scatter:{ g: "分岐", name: "乱れ撃ち", icon: "⁘", v: [3, 4, 5, 7, 9],             d: (v) => `ばらばらの向きに ${v} 個へ分かれる` },
  /* 破壊 — what happens when it lands */
  pierce: { g: "破壊", name: "貫通",   icon: "⇥", v: [1, 2, 3, 4, 6],   c: "hold",   d: (v) => `板 ${v} 枚を減速せず抜ける（二重板も一撃）。1 枚抜けたら次へ` },
  blast:  { g: "破壊", name: "爆裂",   icon: "✸", v: [1.8, 2.3, 2.8, 3.5, 4.5], c: "blast", d: (v) => `何かを割ったら、そこで半径 ${v} m の爆発` },
  shock:  { g: "破壊", name: "衝撃",   icon: "◈", v: [0.8, 1.1, 1.4, 1.8, 2.4],    d: (v) => `以後、割るたび半径 ${v} m の板も割れる` },
  zap:    { g: "破壊", name: "雷撃",   icon: "ϟ", v: [1, 1, 2, 3, 4],               d: (v) => `以後、割るたび近くの ${v} 枚に雷が飛ぶ` },
  drill:  { g: "破壊", name: "穿孔",   icon: "⌖", v: [1, 1, 2, 3, 5],   c: "hold",   d: (v) => `要塞板・錠前板を、どこに当てても割る（${v} 枚）。何か割ったら次へ` },
  freeze: { g: "破壊", name: "凍結",   icon: "❄", v: [1, 1.5, 2, 3, 4],             d: (v) => `以後、割った所から 6 m の動く板が ${v} 秒止まる` },
  ric:    { g: "破壊", name: "連鎖弾", icon: "⤳", v: [1, 1, 2, 2, 3],   c: "ric",    d: (v) => `割るたび一番近い板へ向きを変える（${v} 回）。終わったら次へ` },
  score:  { g: "破壊", name: "連爆",   icon: "★", v: [1.2, 1.4, 1.6, 2.0, 3.0],    d: (v) => `以後、この玉の得点 ×${v}` },
  recover:{ g: "破壊", name: "回収",   icon: "⟲", v: [0.08, 0.14, 0.2, 0.28, 0.4], d: (v) => `以後、割るたび ${pct(v)} で玉 +1` },
  alchem: { g: "破壊", name: "錬金",   icon: "¤", v: [0.04, 0.07, 0.1, 0.15, 0.25], d: (v) => `以後、割るたび ${pct(v)} で CHIP +1` },
  /* 重力 — bending the flight */
  lowg:   { g: "重力", name: "低重力", icon: "↟", v: [0.7, 0.5, 0.3, 0.1, 0],      d: (v) => `以後の重力 ×${v}。まっすぐ奥まで飛ぶ` },
  dive:   { g: "重力", name: "急降下", icon: "↡", v: [2, 2.5, 3, 3.5, 4.5],        d: (v) => `以後の重力 ×${v}。下の物と床を狙う` },
  antig:  { g: "重力", name: "反重力", icon: "⇡", v: [0.2, 0.35, 0.5, 0.7, 1.0],   d: (v) => `以後、上へ ${v}G で落ちていく` },
  well:   { g: "重力", name: "重力井戸", icon: "⊛", v: [2, 3, 4, 5, 7],  c: "well",   d: (v) => `何かを割ったら、そこから ${v} m の結晶・小箱を引き込んで割る` },
  helix:  { g: "重力", name: "螺旋",   icon: "∿", v: [0.3, 0.45, 0.6, 0.8, 1.1],   d: (v) => `以後、半径 ${v} m の螺旋を描いて飛ぶ` },
  hover:  { g: "重力", name: "滞空",   icon: "⏸", v: [0.25, 0.35, 0.45, 0.6, 0.8], c: "hoverT", d: (v) => `空中で ${v} 秒止まり、速くなって再発進。止まっている間は次を待つ` },
  seek:   { g: "重力", name: "結晶引力", icon: "◇", v: [6, 10, 16, 24, 40],         d: (v) => `以後、近くの結晶へ吸い寄せられる（強さ ${v}）` },
  pull:   { g: "重力", name: "引力弾", icon: "⊕", v: [3, 5, 8, 12, 18],             d: (v) => `以後、近くの板の中心へ曲がる（強さ ${v}）` },
  tramp:  { g: "重力", name: "跳躍",   icon: "⤒", v: [0.75, 0.9, 1.05, 1.2, 1.4],  d: (v) => `以後、床で ×${v} の高さまで跳ね返る（+2 回）` },
  vortex: { g: "重力", name: "渦",     icon: "@", v: [0.8, 1.1, 1.4, 1.8, 2.4],    d: (v) => `以後、周り ${v} m の結晶・小箱を巻き込んで割る` },
  /* 特殊 — bending the panel order and the rules */
  echo:   { g: "特殊", name: "反響",   icon: "↺", v: [1, 1, 2, 2, 3],               d: (v) => `直前のパネルをもう ${v} 回発動` },
  loop:   { g: "特殊", name: "輪廻",   icon: "∞", v: [1, 1, 2, 2, 3],               d: (v) => `ここまで来たら先頭のパネルに戻る（${v} 回）` },
  clone:  { g: "特殊", name: "残像",   icon: "⧉", v: [1, 1, 2, 2, 3],               d: (v) => `手元から同じ狙いでもう ${v} 発（玉は減らない。この次のパネルから始まる）` },
  rush:   { g: "特殊", name: "即時",   icon: "⇶", v: [1, 1, 2, 2, 3],               d: (v) => `この後の ${v} 枚を間を置かずに発動` },
  tempo:  { g: "特殊", name: "加速詠唱", icon: "⏩", v: [0.8, 0.65, 0.5, 0.35, 0.2], min: 0.12, d: (v) => `この玉のパネル間隔 ×${v}` },
  stopw:  { g: "特殊", name: "時止め", icon: "⏱", v: [0.3, 0.5, 0.8, 1.1, 1.6],    d: (v) => `周り 20 m の動く板が ${v} 秒止まる` },
  bullet: { g: "特殊", name: "鈍化",   icon: "⌛", v: [0.85, 0.75, 0.65, 0.55, 0.45], d: (v) => `0.5 秒間、時間 ×${v}` },
  life:   { g: "特殊", name: "持続",   icon: "⧖", v: [0.5, 1, 1.5, 2, 3],           d: (v) => `玉の寿命 +${v} 秒` },
  refund: { g: "特殊", name: "保証",   icon: "⎌", v: [0.25, 0.4, 0.6, 0.8, 1],     d: (v) => `この投げが何も割れなければ ${pct(v)} で玉を返す` },
  combo:  { g: "特殊", name: "連打",   icon: "⁺", v: [1, 2, 3, 4, 6],               d: (v) => `この投げが割るたび COMBO +${v} 追加` },
};
/* ---- PASSIVE: 3 groups × 10, always on. Read with game.pv(id). ---- */
export const TRAITS = {
  /* 急所 */
  critsize:  { g: "急所", name: "照準補正",   icon: "⊙", v: [1.08, 1.15, 1.25, 1.4, 1.65],  d: (v) => `すべての弱点判定 ×${v}` },
  critballs: { g: "急所", name: "急所の報酬", icon: "✚", v: [1, 1, 2, 2, 3],                d: (v) => `CRITICAL で玉 +${v} 追加` },
  critchip:  { g: "急所", name: "急所の褒賞", icon: "◆", v: [0.15, 0.25, 0.4, 0.6, 1],      d: (v) => `CRITICAL の ${pct(v)} で CHIP +1` },
  critwave:  { g: "急所", name: "衝撃波",     icon: "◎", v: [1.15, 1.35, 1.6, 2.0, 2.6],    d: (v) => `CRITICAL の周囲割れ ×${v} の広さ` },
  armor:     { g: "急所", name: "砕甲",       icon: "⛨", v: [6, 5, 4, 3, 2],                d: (v) => `要塞板は弱点以外でも ${v} 発で割れる` },
  critslow:  { g: "急所", name: "集中",       icon: "◐", v: [1.3, 1.6, 2.0, 2.5, 3.2],      d: (v) => `CRITICAL のスロー ×${v} の長さ` },
  critchain: { g: "急所", name: "狙撃手",     icon: "⌖", v: [5, 4, 4, 3, 2], min: 2,              d: (v) => `連続 CRITICAL の褒美（玉 +5）が ${v} 回ごと` },
  critscore: { g: "急所", name: "急所の名誉", icon: "★", v: [1.5, 2, 2.5, 3, 5],            d: (v) => `CRITICAL の得点 ×${v}` },
  lockpick:  { g: "急所", name: "解錠",       icon: "⚿", v: [1.15, 1.3, 1.45, 1.6, 1.9],    d: (v) => `錠前の鍵が ×${v} の大きさ` },
  focus:     { g: "急所", name: "見切り",     icon: "◑", v: [0.95, 0.9, 0.85, 0.8, 0.72], min: 0.6,  d: (v) => `動く板の速さ ×${v}` },
  /* 経済 */
  regen:     { g: "経済", name: "自己修復",   icon: "♻", v: [12, 10, 8, 7, 6],              d: (v) => `${v} 秒ごとに玉 +1` },
  thrift:    { g: "経済", name: "倹約",       icon: "¢", v: [0.05, 0.1, 0.15, 0.2, 0.28],   d: (v) => `${pct(v)} で投げても玉が減らない` },
  interest:  { g: "経済", name: "利子",       icon: "%", v: [1.05, 1.08, 1.12, 1.16, 1.22], d: (v) => `ステージクリアで玉 ×${v}（最大 +20）` },
  chipper:   { g: "経済", name: "両替",       icon: "⇄", v: [1, 2, 3, 4, 6],                d: (v) => `ステージクリアで CHIP +${v}` },
  discount:  { g: "経済", name: "値切り",     icon: "✂", v: [0.08, 0.15, 0.22, 0.32, 0.5], max: 0.6, d: (v) => `ガチャが ${pct(v)} 安い` },
  luck:      { g: "経済", name: "幸運",       icon: "♣", v: [1.1, 1.25, 1.4, 1.65, 2.2],    d: (v) => `SR 以上が ×${v} 出やすい` },
  collector: { g: "経済", name: "収集家",     icon: "▦", v: [18, 15, 13, 11, 9],            d: (v) => `板を ${v} 枚割るごとに玉 +1` },
  crystal:   { g: "経済", name: "結晶精錬",   icon: "◇", v: [1, 1, 2, 3, 4],                d: (v) => `結晶で得る玉 +${v}` },
  resonance: { g: "経済", name: "結晶共鳴",   icon: "≋", v: [2, 2.5, 3.5, 4.5, 6],          d: (v) => `結晶を割ると半径 ${v} m の結晶も割れる` },
  goldrush:  { g: "経済", name: "黄金狂",     icon: "♛", v: [2, 3, 4, 6, 9],                d: (v) => `JACKPOT で玉 +${v}・金の板が増える` },
  /* 生存 */
  cushion:   { g: "生存", name: "緩衝材",     icon: "▤", v: [1, 1, 2, 2, 3],                d: (v) => `衝突で失う玉 −${v}（基本 8、ステージが進むほど増える）` },
  shield:    { g: "生存", name: "予備シールド", icon: "⛉", v: [75, 62, 50, 40, 30],          d: (v) => `衝突を 1 回だけ防ぐ。使うと ${v} 秒で再充電（ステージ開始時は満タン）` },
  revive:    { g: "生存", name: "保険",       icon: "✙", v: [4, 6, 9, 12, 18],              d: (v) => `玉 0 で衝突しても玉 ${v} で続行。使うとこのパネルは消える` },
  afterglow: { g: "生存", name: "残光",       icon: "☄", v: [0.3, 0.6, 1.0, 1.5, 2.5],      d: (v) => `COMBO の猶予 +${v} 秒` },
  overcharge:{ g: "生存", name: "過給",       icon: "⚡", v: [1.1, 1.2, 1.35, 1.5, 1.8],     d: (v, r) => `OVERDRIVE が ×${v} で貯まり、${r + 1} 秒長い` },
  slowmo:    { g: "生存", name: "予知",       icon: "◔", v: [0.9, 0.85, 0.78, 0.7, 0.6],    d: (v) => `進路の板が 12 m 以内に来ると時間 ×${v}` },
  rapid:     { g: "生存", name: "連射",       icon: "⋙", v: [0.9, 0.8, 0.7, 0.6, 0.5],      d: (v) => `投げの間隔 ×${v}` },
  quick:     { g: "生存", name: "早撃ち",     icon: "⏩", v: [0.9, 0.82, 0.74, 0.65, 0.55],  d: (v) => `パネルの発動間隔 ×${v}` },
  calm:      { g: "生存", name: "平常心",     icon: "≈", v: [0.42, 0.35, 0.28, 0.2, 0.1],   d: (v) => `MISS で失う COMBO が ${pct(v)}（基本 50%）` },
  perfect:   { g: "生存", name: "完璧主義",   icon: "✓", v: [2, 3, 5, 7, 10],               d: (v, r) => `PERFECT で玉 +${v}・CHIP +${r + 1}` },
};
export const GROUPS = ["弾体", "分岐", "破壊", "重力", "特殊", "急所", "経済", "生存"];
export const defOf = (it) => it.kind === "act" ? MODS[it.id] : TRAITS[it.id];
/** value at rarity r; past UR (synergy boosts) it keeps the last step, clamped */
export function valAt(T, r) {
  const v = T.v; if (r <= TOP) return v[Math.max(0, r)];
  const a = v[TOP], d = v[TOP] - v[TOP - 1];
  let x = a + d * (r - TOP);
  if (d >= 0) x = Math.min(x, T.max != null ? T.max : a * 1.6); else x = Math.max(x, T.min != null ? T.min : a * 0.6);
  return v.every(n => Number.isInteger(n)) ? Math.round(x) : Math.round(x * 100) / 100;
}
/** synergy: equipped panels of one group. actives 2 → Lv1, 3 → Lv2; passives 3 → Lv1, 5 → Lv2.
   A synergy reads that group's values Lv rarity steps higher. 3 different active groups = 混成 (+1 CHIP per stage). */
export const SYN_NEED = { act: [2, 3], pas: [3, 5] };
export function synergy(acts, pas) {
  const cnt = (arr) => { const c = {}; for (const it of arr) { const g = defOf(it).g; c[g] = (c[g] || 0) + 1; } return c; };
  const ca = cnt(acts), cp = cnt(pas), list = [], boost = {};
  for (const [c, need, kind] of [[ca, SYN_NEED.act, "act"], [cp, SYN_NEED.pas, "pas"]])
    for (const g in c) { const lv = c[g] >= need[1] ? 2 : c[g] >= need[0] ? 1 : 0; list.push({ g, kind, n: c[g], lv, need: lv >= 1 ? need[1] : need[0] }); if (lv) boost[g] = lv; }
  list.sort((a, b) => b.lv - a.lv || b.n - a.n);
  return { list, boost, mixed: acts.length >= 3 && Object.keys(ca).length === acts.length, ca, cp };
}
export const descOf = (kind, id, r) => { const T = kind === "act" ? MODS[id] : TRAITS[id]; return T.d(T.v[r], r); };
/** 条件 = holds the chain until met; 以後 = lasts for the rest of the flight; 即時 = happens once, now */
export const typeOf = (it) => it.kind !== "act" ? "パッシブ" : MODS[it.id].c ? "条件" : /^以後/.test(MODS[it.id].d(MODS[it.id].v[0], 0)) ? "以後" : "即時";
const fmtV = (v) => typeof v === "number" ? (v >= 99 ? "∞" : (Math.round(v * 100) / 100).toString()) : v;
export const valsOf = (it) => defOf(it).v.map(fmtV);

/* ---- RELICS: one of each, from bosses. The first six are open from the start, the rest are unlocked in ARCHIVE. ---- */
export const RELICS = {
  double:  { name: "二重詠唱", icon: "Ⅱ", d: "アクティブ 1 枠目が 2 回続けて発動する" },
  rewind:  { name: "回帰",     icon: "⟲", d: "最後の枠まで発動したら、1 回だけ 1 枠目からやり直す" },
  fourth:  { name: "第四の枠", icon: "④", d: "アクティブ枠が 4 つになる" },
  tuner:   { name: "共鳴器",   icon: "♫", d: "成立しているシナジーがさらに 1 段上がる" },
  vault:   { name: "金庫",     icon: "▣", d: "補給に入るとき、残っている CHIP 10 ごとに +1（最大 +5）" },
  edge:    { name: "紙一重",   icon: "☍", d: "ステージごとに 1 回、玉 0 で受けた致命の衝突を無効にする" },
  arcana:  { name: "秘術",     icon: "✶", d: "合成の 20% でレアリティが 2 段上がる", lock: 15 },
  chain:   { name: "起爆",     icon: "✹", d: "爆弾板の爆発範囲が 1.6 倍", lock: 15 },
  vip:     { name: "顔パス",   icon: "♔", d: "ショップの値段 −30%", lock: 15 },
  oracle:  { name: "千里眼",   icon: "◉", d: "ショップの 2 枠が、装着中のパネルと同じ物になる", lock: 15 },
  focus1:  { name: "一点集中", icon: "①", d: "アクティブは 1 枠目しか発動しないが、その値が 3 段上がる", lock: 15 },
  glassh:  { name: "硝子の心臓", icon: "♡", d: "衝突で失う玉が半分。ただしステージクリアの CHIP −2", lock: 15 },
};
export const relicCard = (id, note) => { const R = RELICS[id]; return `<div class="ic r4 rl"><span class="pb rel"><i>${R.icon}</i></span><div class="ic-t"><p class="ic-n"><span class="ic-r">RELIC</span><b>${R.name}</b></p><p class="ic-d">${R.d}</p>${note ? `<em>${note}</em>` : ""}</div></div>`; };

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
/** the panel's badge: actives are hexagons, passives are round */
export function badgeHTML(it, cls) {
  if (!it) return `<span class="pb e ${cls || ""}"><i>＋</i></span>`;
  const T = defOf(it);
  return `<span class="pb ${it.kind} r${it.r} ${cls || ""}"><i>${T.icon}</i><u>${RAR[it.r]}</u></span>`;
}
/** a readable card: badge, rarity, name, group/type, the full effect */
export function itemCard(it, note) {
  const T = defOf(it);
  return `<div class="ic r${it.r}">${badgeHTML(it)}<div class="ic-t"><p class="ic-n"><span class="ic-r">${RAR[it.r]}</span><b>${T.name}</b><span class="ic-g">${it.kind === "act" ? "アクティブ" : "パッシブ"} · ${T.g}${it.kind === "act" ? " · " + typeOf(it) : ""}</span></p><p class="ic-d">${T.d(T.v[it.r], it.r)}</p>${note ? `<em>${note}</em>` : ""}</div></div>`;
}
const RCOL = ["#b8c0d0", "#3aa0ff", "#ffc63a", "#ff4bd8", "#ffffff"];
const flipCard = (it) => {
  const T = defOf(it);
  return `<div class="gk r${it.r}"><div class="gk-in"><div class="gk-b"><span>?</span></div><div class="gk-f">${badgeHTML(it)}<span class="gk-r">${RAR[it.r]}</span><b>${T.name}</b><small>${T.d(T.v[it.r], it.r)}</small>${it.note ? `<em>${it.note}</em>` : ""}</div></div></div>`;
};

/** the summon show. results: [{kind,id,r,note}]. Resolves when the player taps through the result list.
   beam → crystal charges (particles pour in) → RARITY UP steps → burst → face-down cards flip one by one
   (SSR/UR shake first and slam their letters) → a readable list. A tap skips straight to the list. */
export function playGacha(root, results, audio) {
  return new Promise((resolve) => {
    const top = Math.max(...results.map(r => r.r));
    // where the crystal starts glowing: usually lower than the result, so it can climb (RARITY UP)
    let s0 = top <= 1 ? top : Math.random() < 0.25 ? top : Math.max(1, top - 1 - (Math.random() * (top - 1) | 0));
    const parts = Array.from({ length: 22 }, (_, i) => `<i style="--a:${(i * 360 / 22 + Math.random() * 12) | 0}deg;--d:${(Math.random() * 0.9).toFixed(2)}s;--r:${(34 + Math.random() * 20) | 0}vmin"></i>`).join("");
    root.innerHTML = `<div class="gx t${s0}" style="--rc:${RCOL[s0]}">
      <div class="gx-grid"></div><div class="gx-rays"></div><div class="gx-beam"></div>
      <div class="gx-parts">${parts}</div>
      <div class="gx-core"><i class="gx-gem"></i><i class="gx-crack"></i></div>
      <div class="gx-fx"></div>
      <p class="gx-msg">SUMMON${results.length > 1 ? " ×" + results.length : ""}</p>
      <div class="gx-row n${results.length}"></div>
      <div class="gx-list" hidden></div>
      <p class="gx-tap">TAP でスキップ</p></div>`;
    const gx = root.firstElementChild, core = gx.querySelector(".gx-core"), msg = gx.querySelector(".gx-msg"),
      row = gx.querySelector(".gx-row"), list = gx.querySelector(".gx-list"), fx = gx.querySelector(".gx-fx"), tap = gx.querySelector(".gx-tap");
    const timers = []; let done = false;
    const at = (ms, fn) => timers.push(setTimeout(() => { if (!done) fn(); }, ms));
    const tier = (r) => { gx.className = gx.className.replace(/\bt\d\b/, "t" + r); gx.style.setProperty("--rc", RCOL[r]); };
    const ring = (big) => { fx.insertAdjacentHTML("beforeend", `<i class="gx-ring${big ? " big" : ""}"></i>`); const el = fx.lastChild; setTimeout(() => el.remove(), 900); };
    const say = (t, cls) => { msg.textContent = t; msg.className = "gx-msg " + (cls || ""); void msg.offsetWidth; msg.classList.add("go"); };
    const confetti = (n) => {
      let h = ""; for (let i = 0; i < n; i++) h += `<b class="gx-cf" style="--x:${(Math.random() * 2 - 1) * 48 | 0}vw;--y:${-(20 + Math.random() * 50) | 0}vh;--c:${RCOL[1 + (Math.random() * 4 | 0)]};--s:${(0.6 + Math.random() * 0.8).toFixed(2)};--d:${(Math.random() * 0.25).toFixed(2)}s"></b>`;
      fx.insertAdjacentHTML("beforeend", h); setTimeout(() => fx.querySelectorAll(".gx-cf").forEach(e => e.remove()), 1800);
    };
    const showList = () => {
      done = true; timers.forEach(clearTimeout);
      gx.classList.add("end"); row.hidden = true; core.hidden = true;
      list.hidden = false; list.innerHTML = `<p class="gx-lh">RESULT</p>` + results.map(it => itemCard(it, it.note)).join("");
      tap.textContent = "TAP で戻る";
      gx.onclick = (e) => { e.stopPropagation(); resolve(); };
    };
    gx.onclick = (e) => { e.stopPropagation(); showList(); };
    // 0: beam + title
    audio.gachaRise();
    gx.classList.add("go");
    // 1: the crystal charges
    at(450, () => { gx.classList.add("charge"); audio.gachaCharge(); });
    // 2: RARITY UP — one step per tier
    let t = 1500;
    for (let r = s0 + 1; r <= top; r++) {
      const rr = r;
      at(t, () => { tier(rr); ring(); gx.classList.remove("up"); void gx.offsetWidth; gx.classList.add("up"); say(rr >= 3 ? "RARITY UP!!" : "RARITY UP!", "up r" + rr); audio.gachaUp(rr); });
      t += 650;
    }
    // 3: burst
    at(t, () => { core.classList.add("crack"); audio.gachaTick(3); });
    at(t + 380, () => { gx.classList.add("burst"); ring(true); ring(); if (top >= 3) confetti(30); audio.gachaBurst(top); say(""); });
    // 4: face-down cards, then flip one by one
    at(t + 900, () => {
      core.hidden = true; gx.classList.add("cards");
      row.innerHTML = results.map(flipCard).join("");
      row.querySelectorAll(".gk").forEach((c, i) => setTimeout(() => c.classList.add("in"), i * 70));
    });
    let ft = t + 900 + 300 + results.length * 70;
    results.forEach((it, i) => {
      const big = it.r >= 3;
      if (big) at(ft, () => { const c = row.children[i]; if (c) c.classList.add("tease"); audio.gachaRise(); });
      at(ft + (big ? 650 : 0), () => {
        const c = row.children[i]; if (!c) return;
        c.classList.add("flip"); audio.gachaReveal(it.r);
        if (big) { gx.classList.remove("ssr", "ur"); void gx.offsetWidth; gx.classList.add(it.r === 4 ? "ur" : "ssr", "flash"); setTimeout(() => gx.classList.remove("flash"), 500); confetti(it.r === 4 ? 40 : 24); ring(true); }
      });
      ft += big ? 1700 : it.r === 2 ? 520 : 300;
    });
    at(ft + 500, showList);
  });
}
