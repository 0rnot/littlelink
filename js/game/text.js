/* SHATTER RUN // text.js — every word in the game. Names, sounds and labels are English; Japanese is only the one line that
   explains. Reviewed line by line by an outside reader (Gemini) before it went in; run new lines past one too. (2026-12-22) */
export const WORLDS = ["FLOODED MALL", "AERO", "DAYDREAM", "POOLROOMS", "SUNSET DRIVE", "LEVEL 0", "CURTAIN CALL"];

/** id: [name, one line]. {n} {m} are filled in from the level */
export const BALL_T = {
  marble: ["MARBLE", "ふつうのビー玉。安くて強化しやすい。"],
  pingpong: ["PING-PONG BALL", "ガラスを割らずに、コインだけ{n}枚まで抜いてくる。"],
  golf: ["GOLF BALL", "遠くから当てるほど強い。10mごとにPWR+{n}。"],
  bouncy: ["BOUNCY BALL", "近くのガラスへ{n}回跳ねる。"],
  tennis: ["TENNIS BALL", "1フレームに{n}回、手元に戻る。"],
  pinball: ["PINBALL", "{n}回跳ねる。跳ねるたびにPWR+1。"],
  cue: ["CUE BALL", "次に投げる玉のPWRを+{n}する。"],
  eight: ["8 BALL", "ラックの最後に置くとPWR {n}。ほかの場所では1。"],
  snow: ["SNOWBALL", "ラックの後ろにあるほど大きく、PWRも上がる。"],
  water: ["WATER BALLOON", "ガラスを濡らす。濡れると受けるPWRが2倍。"],
  plasma: ["PLASMA BALL", "近くの{n}枚に電気が走る。濡れたガラスには全部走る。"],
  disco: ["DISCO BALL", "当たった場所から{n}方向に光が走り、割る。"],
  matryoshka: ["MATRYOSHKA", "割れるたびに中から次が出る。PWR {n}。"],
  bowling: ["BOWLING BALL", "重い。PWRのぶんだけガラスを貫通する。"],
  cannon: ["CANNONBALL", "とても重く、すぐ落ちる。足元や近くを狙う用。"],
  wrecking: ["WRECKING BALL", "ラックを2枠使う。まわりごとまとめて壊す。"],
  cherry: ["CHERRY BOMB", "当たって少ししてから爆発する。"],
  egg: ["EGG", "ラックに入れてあと{n}フレーム進むと、珍しい玉に孵る。"],
  foil: ["FOIL BALL", "これで全部崩すたびに、PWRがずっと+{n}。"],
  crystal: ["CRYSTAL BALL", "次の玉とまったく同じ玉になる。"],
  pearl: ["PEARL", "ラックの先頭に置くと、そのフレームのコイン{n}倍。"],
  gold: ["SOLID GOLD BALL", "ワールドクリアごとにコイン+{n}。高く売れる。"],
  roulette: ["ROULETTE BALL", "PWRは0〜{n}。投げるまで分からない。"],
  dandelion: ["DANDELION", "飛びながら{n}つの綿毛に分かれる。"],
  globe: ["SNOW GLOBE", "割れると{n}秒間、周囲がゆっくりになる。"],
  magnet: ["MAGNET BALL", "ガラスを割らず、近くのコインを全部吸い寄せる。"],
};
export const STICKER_T = {
  heavy: ["HEAVY", "PWRが1.5倍。"],
  two: ["2 FOR 1", "2個飛ぶ。"],
  fragile: ["FRAGILE", "当たると破片が3つ飛ぶ。"],
  rts: ["RETURN TO SENDER", "1フレームに1回、手元に戻る。"],
  paint: ["WET PAINT", "当たったまわりを濡らす。"],
  volt: ["HIGH VOLTAGE", "隣のガラスにも電気が走る。"],
  up: ["THIS WAY UP", "当たった場所の真上も割る。"],
  first: ["FIRST CLASS", "ラックの先頭ならPWR+4。"],
  last: ["LAST ONE", "ラックの最後ならPWRが2倍。"],
  cash: ["CASHBACK", "投げると1フレームに1回、コイン+1。"],
};
export const TOY_T = {
  duck: ["RUBBER DUCK", "濡れたガラスが受けるPWRが3倍になる。"],
  cat: ["LUCKY CAT", "ワールドクリアごとにコイン+4。"],
  crown: ["TOY CROWN", "STRIKEのコインが+3。"],
  metro: ["METRONOME", "曲の拍に合わせて投げるとPWR+2。"],
  spring: ["SPRING", "ラックの積み直しが2倍速い。"],
  hourglass: ["HOURGLASS", "ガラスの目の前で、時間がゆっくりになる。"],
  ladder: ["STEPLADDER", "ラックが1枠増える。"],
  bandage: ["BANDAGE", "ワールドクリアごとにHEART+1。"],
  train: ["TOY TRAIN", "長押しで4個までまとめて投げられる。"],
  pinwheel: ["PINWHEEL", "PWR 2以下の玉は、PWR+1。"],
  dumbbell: ["DUMBBELL", "PWR 5以上の玉は、PWR+3。"],
  domino: ["DOMINO", "倒れたガラスが、離れた次も巻き込む。"],
  tape: ["TAPE MEASURE", "どの玉も、遠くから当てるほど強くなる。"],
  stool: ["WOBBLY STOOL", "支えが1本多く残っていても崩れる。"],
  socks: ["PAIR OF SOCKS", "隣が同じ玉なら、どちらもPWR+2。"],
  odd: ["ODD SOCK", "同じ玉がひとつもなければ、全部PWR+2。"],
  piggy: ["PIGGY BANK", "コイン5枚ごとに、先頭の玉のPWR+1。"],
  dice: ["LOADED DICE", "GOLDとSECRETが2倍出やすい。"],
};
export const EXTRA_T = { slot: ["RACK EXTENSION", "ラックの枠が1つ増える。"], heart: ["EXTRA BALL", "HEARTが1つ増える。"] };
export const RARITY = ["CLEAR", "BLUE", "GOLD", "SECRET"];
export const BAG_T = { marbles: "MARBLE BAG", pool: "POOL HALL", bowling: "BOWLING NIGHT", lost: "LOST AND FOUND" };
export const STREAK = ["", "STRIKE", "DOUBLE", "TURKEY", "FOUR-BAGGER", "FIVE-BAGGER"];
export const W = {
  spare: "SPARE", open: "OPEN FRAME", timber: "TIMBER", creak: "CREAK", foul: "FOUL", gutter: "GUTTER", free: "FREE FOR ALL", wt: "NET WT.", care: "HANDLE WITH CARE",
  bench: "WORKBENCH", sale: "FOR SALE", rack: "YOUR RACK", pocket: "POCKET", buy: "BUY", sell: "SELL", stock: "NEW STOCK", hold: "ON HOLD", sold: "SOLD", next: "NEXT LANE",
  caps: "CAPSULE TOYS", turn: "TURN", open2: "OPEN IT", ooo: "OUT OF ORDER", paused: "PAUSED", resume: "RESUME", over: "START OVER", quit: "QUIT",
  full: "FULL", reach: "REACH", max: "MAX", swap: "おもちゃは3つまで。どれを外す？", leave: "DISCARD", merge: "同じ玉は重ねて強化できる。", put: "どの玉に貼る？",
  sheet: "SCORE SHEET", total: "TOTAL", best: "BEST", again: "PLAY AGAIN", start: "BREAK THIS TO START", coll: "COLLECTION", bag: "PICK A BAG", thanks: "THANK YOU", strikes: "STRIKES", newbest: "HIGH GAME", encore: "ENCORE",
};
export const HINT = ["タップで1個投げる。", "長押しで玉を溜めて、離すとまとめて投げる。", "支えを半分折ると、全部崩れる。", "コインは崩れる前に当てて取る。"];
export const SHOP_HINT = "並べた順に投げる。ドラッグで入れ替え、同じ玉を重ねると強化（★）。";
/** what is playing in each world, and who made it. Links and licences: assets/game/CREDITS.md */
export const TUNES = ["Shopping Theme — Paranoid", "Hi-tech smile — Lovely_YT", "Forgotten Lullaby — Mega Pixel Music Lab", "Aquaria — cynicmusic", "Disco Lounge — Kevin MacLeod", "Elevator Muzak — benjobanjo, Space-age elevator jazz — Itsensäsyöjät", "Dances and Dames — Kevin MacLeod, Moil — Ruskerdax"];
