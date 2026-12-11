/* 創造的破壊 // index.js — boot only when the GAME tab is opened; park when it isn't */
const stage = document.getElementById("cd-stage");
const fallback = document.getElementById("game-fallback");
let game = null, loading = false, failed = false;

function panelIsGame() { return !!document.querySelector("#panel-game.active"); }

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (e) { return false; }
}

async function boot() {
  if (game || loading || failed) return;
  loading = true;
  if (!webglOK()) {
    failed = true;
    if (fallback) fallback.textContent = "この端末では WebGL が使えないため、SHATTER RUN は起動できません。別のブラウザでどうぞ。";
    loading = false; return;
  }
  try {
    const { Game } = await import("./game.js?v=36");
    game = new Game(stage);
    if (/[?&]cd=/.test(location.search)) window.__srun = game;   // test hook
    if (fallback) fallback.hidden = true;
  } catch (err) {
    failed = true;
    console.error("[SHATTER RUN] boot failed", err);
    if (fallback) fallback.textContent = "起動に失敗しました: " + (err && err.message ? err.message : err);
  } finally { loading = false; }
  sync();
}

function sync() {
  const on = panelIsGame();
  stage.classList.toggle("on", on);
  document.body.classList.toggle("game-on", on);
  if (on && !game) boot();
  if (game) game.setActive(on && !document.hidden);
}

document.addEventListener("panelchange", sync);
document.addEventListener("visibilitychange", sync);
sync();
