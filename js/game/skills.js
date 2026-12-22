/* SHATTER RUN // skills.js — what a level-up can give. 20 ACTIVES (each one is something you can see happen) and
   16 PASSIVES (numbers that feed them). Six slots each, five levels each. An active at Lv5 whose partner passive
   is held can EVOLVE. No stats sheet: one short line says what the next level does. */
export const MAX_LV = 5, SLOTS = 6;
export const ACT = {
  multi:  { n: "多重弾", i: "⁙", c: "#4fe3ff", p: "rate",  d: (l) => `一度に ${1 + l} 発投げる`, evo: ["弾幕", "弾数 2 倍。画面が弾で埋まる"] },
  split:  { n: "分裂弾", i: "⋔", c: "#7dffb0", p: "big",   d: (l) => `割ると ${1 + l} 個に分かれて飛ぶ`, evo: ["万華鏡", "分かれた玉が、もう一度分かれる"] },
  blast:  { n: "爆裂弾", i: "✸", c: "#ff8a3a", p: "big",   d: (l) => `割ると ${18 + l * 9}% で爆発する`, evo: ["超新星", "必ず大爆発。爆発が爆発を呼ぶ"] },
  zap:    { n: "雷撃",   i: "ϟ", c: "#fff06a", p: "chain", d: (l) => `割ると稲妻が ${1 + l} 枚へ走る`, evo: ["雷帝", "稲妻が 14 枚を貫いて走る"] },
  bounce: { n: "跳弾",   i: "⤳", c: "#b0a0ff", p: "power", d: (l) => `次のガラスへ ${l} 回跳ね返る`, evo: ["無限反射", "16 回跳ね、跳ねるたび強くなる"] },
  pierce: { n: "貫通弾", i: "⇥", c: "#ff6ad8", p: "crit",  d: (l) => `${l} 枚貫いて奥まで飛ぶ`, evo: ["神槍", "何枚でも貫く。軌跡まで切り裂く"] },
  home:   { n: "誘導弾", i: "◎", c: "#ff5a7a", p: "cool",  d: (l) => `核を狙うミサイルを ${l} 発ずつ自動発射`, evo: ["ミサイル嵐", "3 倍の数が、途切れず飛ぶ"] },
  orbit:  { n: "衛星",   i: "◌", c: "#8ad0ff", p: "big",   d: (l) => `${l + 1} 個の刃が前で回り続ける`, evo: ["土星", "二重の輪になり、触れた物を全部砕く"] },
  wave:   { n: "衝撃波", i: "◈", c: "#9dfff0", p: "shield", d: (l) => `幅 ${(1.4 + l * 0.5).toFixed(1)} m の波を定期的に放つ`, evo: ["天蓋", "道幅いっぱいの波。敵弾も消す"] },
  meteor: { n: "流星",   i: "☄", c: "#ffb84a", p: "gold",  d: (l) => `空から ${l} 個の隕石が降る`, evo: ["黄金流星", "倍降る。砕けた物が金になる"] },
  laser:  { n: "光線",   i: "━", c: "#ff4bd8", p: "fever", d: (l) => `狙った先を ${(0.5 + l * 0.15).toFixed(2)} 秒焼き払う光線`, evo: ["天光", "光線がほぼ途切れなくなる"] },
  hole:   { n: "重力球", i: "●", c: "#a060ff", p: "xp",    d: (l) => `周り ${(1.8 + l * 0.35).toFixed(1)} m を飲み込む黒い球を放つ`, evo: ["特異点", "倍の大きさ。最後に弾けて全部砕く"] },
  boomer: { n: "回帰刃",   i: "⟲", c: "#6affd8", p: "dur",   d: (l) => `奥まで行って戻る刃を ${1 + (l >> 1)} 枚投げる`, evo: ["輪廻の刃", "刃が手元で弾んで、また飛んでいく"] },
  drone:  { n: "随伴機",   i: "⌬", c: "#a0c8ff", p: "rate",  d: (l) => `${1 + (l >> 1)} 機が自分で狙って撃つ`, evo: ["編隊", "5 機編隊が休まず撃ち続ける"] },
  infect: { n: "起爆感染", i: "☣", c: "#c8ff4a", p: "luck", d: (l) => `割ると ${l * 9}% で隣が爆弾に変わる`, evo: ["大流行", "爆弾が爆弾を生み、広がり続ける"] },
  gale:   { n: "竜巻",     i: "§", c: "#b8fff4", p: "cool",  d: (l) => `幅 ${(1.6 + l * 0.35).toFixed(1)} m の竜巻が道を蛇行する`, evo: ["双竜", "2 本の大竜巻が絡み合って進む"] },
  saw:    { n: "回転鋸",   i: "✹", c: "#ffd0a0", p: "power", d: (l) => `床を走る丸鋸を ${1 + (l >> 1)} 枚放つ`, evo: ["断罪輪", "巨大な鋸が道を縦に真っ二つにする"] },
  flak:   { n: "花火弾",   i: "❉", c: "#ff9ad0", p: "echo",  d: (l) => `空中で ${6 + l * 3} 方向に弾ける玉を打ち上げる`, evo: ["大輪", "弾けた火花が、もう一度花開く"] },
  mirror: { n: "鏡写し",   i: "⇋", c: "#d8d8ff", p: "combo", d: (l) => `割ると ${l * 18}% で左右反対側も割れる`, evo: ["万鏡", "左右と上下、4 か所が同時に割れる"] },
  cross:  { n: "十字断ち", i: "✚", c: "#ffe9a0", p: "core",  d: (l) => `割ると ${l * 7}% で縦横一列がまとめて割れる`, evo: ["裁きの十字", "確率が倍。核にも大きく効く"] },
};
export const PAS = {
  rate:  { n: "連射",     i: "⋙", c: "#4fe3ff", d: (l) => `投げる速さ +${l * 18}%` },
  power: { n: "威力",     i: "▲", c: "#ff7a5a", d: (l) => `すべての威力 +${l * 35}%` },
  big:   { n: "巨大化",   i: "⬤", c: "#8ad0ff", d: (l) => `玉と範囲の大きさ +${l * 16}%` },
  cool:  { n: "高速詠唱", i: "⏩", c: "#b0a0ff", d: (l) => `自動で出る技の間隔 −${l * 11}%` },
  crit:  { n: "会心",     i: "✛", c: "#fff06a", d: (l) => `${l * 9}% で威力 4 倍、周りも割れる` },
  xp:    { n: "吸収",     i: "◉", c: "#7dffb0", d: (l) => `経験値 +${l * 14}%` },
  fever: { n: "熱狂",     i: "♨", c: "#ff4bd8", d: (l) => `FEVER が ${l * 20}% 早く貯まる` },
  luck:  { n: "幸運",     i: "♣", c: "#6affc0", d: (l) => `SR・SSR が ×${(1 + l * 0.35).toFixed(2)} 出やすい` },
  gold:  { n: "黄金",     i: "♛", c: "#ffc63a", d: (l) => `金のガラスが ${1 + l} 倍` },
  chain: { n: "連鎖",     i: "⛓", c: "#9affea", d: (l) => `崩壊が ${l * 14}% で次の建物へ飛び火する` },
  core:  { n: "核心",     i: "◆", c: "#ff8ae0", d: (l) => `核とボスへの威力 +${l * 40}%` },
  combo: { n: "余韻",     i: "≈", c: "#d8d8ff", d: (l) => `COMBO の猶予 +${(l * 0.5).toFixed(1)} 秒` },
  dur:   { n: "延長",     i: "⧖", c: "#6affd8", d: (l) => `技の持続と射程 +${l * 18}%` },
  echo:  { n: "反響",     i: "↺", c: "#ff9ad0", d: (l) => `自動の技が ${l * 12}% で 2 回出る` },
  shield:{ n: "防壁",     i: "⛨", c: "#9dfff0", d: (l) => `衝突を 1 回防ぐ。${44 - l * 6} 秒で張り直す` },
  heart: { n: "生命",     i: "♥", c: "#ff5a8a", d: (l) => `最大ハート +${l}・取るたび全回復` },
};
export const defOf = (id) => ACT[id] || PAS[id];
const BASE = [0.7, 0.235, 0.065];                 // N +1, SR +2, SSR +3 levels
export const RAR = ["N", "SR", "SSR", "EVO"];

/** three cards. S = { lv: {id: level}, evo: {id: 1} }, luck multiplies SR/SSR */
export function rollCards(S, luck, n) {
  const own = (o) => Object.keys(o).filter(k => S.lv[k]), out = [], used = new Set();
  // an evolution that is ready always shows up first
  for (const k in ACT) if (S.lv[k] >= MAX_LV && !S.evo[k] && S.lv[ACT[k].p] && out.length < 1) { out.push({ id: k, r: 3, evo: true }); used.add(k); }
  const pool = [];
  for (const [o, w] of [[ACT, 1.15], [PAS, 1]]) {
    const mine = own(o), full = mine.length >= SLOTS;
    for (const k in o) { const l = S.lv[k] || 0; if (l >= MAX_LV || (!l && full)) continue; let v = w * (l ? 1.7 : 1); if (o === PAS && !l) for (const a in ACT) if (ACT[a].p === k && S.lv[a] >= 2) v *= 1.8; pool.push([k, v]); }
  }
  while (out.length < n && pool.length) {
    let t = 0; for (const p of pool) t += p[1]; let r = Math.random() * t, i = 0; for (; i < pool.length - 1; i++) { r -= pool[i][1]; if (r <= 0) break; }
    const [k] = pool.splice(i, 1)[0]; const q = Math.random() / luck, l = S.lv[k] || 0;
    let ra = q < BASE[2] ? 2 : q < BASE[2] + BASE[1] ? 1 : 0; ra = Math.min(ra, MAX_LV - l - 1);
    out.push({ id: k, r: ra });
  }
  while (out.length < n) out.push({ id: ["heal", "bonus", "charge"][out.length % 3], r: 0, misc: true });
  return out;
}
export const MISC = { heal: { n: "回復", i: "♥", c: "#ff5a8a", d: () => "ハートを 2 つ回復" }, bonus: { n: "ボーナス", i: "★", c: "#ffc63a", d: () => "スコア +10%" }, charge: { n: "充填", i: "♨", c: "#ff4bd8", d: () => "いますぐ FEVER" } };
/* permanent upgrades, bought with SHARD on the title screen */
export const PERM = {
  hp:    { n: "体力",     i: "♥", d: "最大ハート +1", cost: [30, 120] },
  head:  { n: "先行強化", i: "≫", d: "開始時に強化を 1 回多く選ぶ", cost: [40, 100, 220] },
  power: { n: "基礎威力", i: "▲", d: "威力 +10%", cost: [20, 45, 80, 130, 200] },
  luck:  { n: "幸運",     i: "♣", d: "SR・SSR が 8% 出やすい", cost: [20, 45, 80, 130, 200] },
  roll:  { n: "引き直し", i: "↻", d: "3 択を引き直せる回数 +1", cost: [25, 60, 120] },
};
