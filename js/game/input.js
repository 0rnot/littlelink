/* SHATTER RUN // input.js — press to take a ball, keep pressing to take more, let go to throw. */
export class Input {
  constructor(el) {
    this.el = el; this.enabled = false; this.downCb = this.upCb = this.pocketCb = this.pauseCb = this.muteCb = this.anyCb = null; this.lastPt = { x: 0, y: 0 }; this.id = null;
    const at = (e) => { const r = el.getBoundingClientRect(); this.lastPt = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) }; };
    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest && e.target.closest("button, a, .g-over")) return; if (this.anyCb) this.anyCb(); at(e); if (e.button === 2) { if (this.pocketCb) this.pocketCb(); return; }
      if (this.id != null && this.id !== e.pointerId) { if (this.pocketCb) this.pocketCb(); return; }   // a second finger = the pocket
      this.id = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) {} if (this.downCb) this.downCb();
    });
    el.addEventListener("pointermove", (e) => { if (this.id == null || this.id === e.pointerId) at(e); });
    const up = (e) => { if (e.pointerId !== this.id) return; this.id = null; if (this.upCb) this.upCb(); };
    el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("keydown", (e) => {
      if (!this.enabled || (e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) return; const c = e.code; if (/^(Space|Escape|KeyP|KeyM|KeyE|ShiftLeft)$/.test(c)) e.preventDefault(); if (e.repeat) return; if (this.anyCb) this.anyCb();
      if (c === "Space" && this.downCb) this.downCb(); if ((c === "KeyE" || c === "ShiftLeft") && this.pocketCb) this.pocketCb(); if ((c === "Escape" || c === "KeyP") && this.pauseCb) this.pauseCb(); if (c === "KeyM" && this.muteCb) this.muteCb();
    });
    window.addEventListener("keyup", (e) => { if (e.code === "Space" && this.upCb) this.upCb(); }); window.addEventListener("blur", () => { if (this.id != null || this.enabled) { this.id = null; if (this.upCb) this.upCb(); } });
  }
}
