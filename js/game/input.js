/* 創造的破壊 // input.js — tap / click / Space to throw. No steering: the hall carries you. */
export class Input {
  constructor(el) {
    this.el = el;
    this.enabled = false;
    this.throwCb = null;    // (nx, ny) normalized device coords -1..1
    this.tapCb = null;      // generic tap (title / dead / pause)
    this.pauseCb = null; this.muteCb = null; this.anyCb = null;
    this.held = false; this.heldT = 0; this.lastPt = { x: 0, y: 0 }; this.repeat = 0.2;
    this.pointerType = "mouse";

    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest && e.target.closest("button, a, .cd-sheet")) return;
      this.pointerType = e.pointerType;
      if (this.anyCb) this.anyCb();
      const r = el.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
      this.lastPt = { x: nx, y: ny };
      if (this.tapCb && this.tapCb(e)) return;      // consumed by a screen (title etc.)
      this.held = true; this.heldT = 0;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      if (this.enabled && this.throwCb) this.throwCb(nx, ny);
    });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      this.lastPt = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) };
    });
    const up = () => { this.held = false; };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    el.addEventListener("contextmenu", (e) => e.preventDefault());

    window.addEventListener("keydown", (e) => {
      if (!this.enabled) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      const c = e.code;
      if (/^(Space|Enter|Escape|KeyP|KeyM)$/.test(c)) e.preventDefault();
      if (e.repeat) return;
      if (this.anyCb) this.anyCb();
      if (c === "Space" || c === "Enter") {
        if (this.tapCb && this.tapCb({ pointerType: "key" })) return;
        if (this.throwCb) this.throwCb(0, -0.1);
      }
      if ((c === "Escape" || c === "KeyP") && this.pauseCb) this.pauseCb();
      if (c === "KeyM" && this.muteCb) this.muteCb();
    });
    window.addEventListener("blur", () => { this.held = false; });
  }
  /** hold-to-repeat throws (desktop and thumbs alike) */
  update(dt) {
    if (!this.held || !this.enabled) return;
    this.heldT += dt;
    if (this.heldT > 0.3) { this.heldT = 0.3 - this.repeat; if (this.throwCb) this.throwCb(this.lastPt.x, this.lastPt.y); }
  }
  reset() { this.held = false; }
}
