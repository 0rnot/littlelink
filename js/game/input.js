/* 創造的破壊 // input.js — pointer (mouse absolute / touch relative) + keyboard, one target vector */
export class Input {
  constructor(el, bounds) {
    this.el = el;
    this.bounds = bounds;              // { x, yMin, yMax }
    this.target = { x: 0, y: 1.6 };
    this.keys = new Set();
    this.pointerType = "mouse";
    this.dragging = false;
    this.last = null;
    this.tapCb = null; this.burstCb = null; this.anyCb = null;
    this.enabled = false;
    this._down = null;

    el.addEventListener("pointerdown", (e) => {
      if (e.target.closest && e.target.closest("button, a")) return;   // let HUD buttons work
      this.pointerType = e.pointerType;
      this.dragging = true;
      this.last = { x: e.clientX, y: e.clientY };
      this._down = { x: e.clientX, y: e.clientY, t: performance.now() };
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      if (this.anyCb) this.anyCb();
      if (e.pointerType === "mouse") this.absolute(e);
    });
    el.addEventListener("pointermove", (e) => {
      this.pointerType = e.pointerType;
      if (e.pointerType === "mouse") { if (this.enabled) this.absolute(e); return; }
      if (!this.dragging || !this.last) return;
      // touch: relative drag, amplified so a thumb-length covers the lane
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - this.last.x) / r.width * this.bounds.x * 2 * 2.2;
      const dy = (e.clientY - this.last.y) / r.height * (this.bounds.yMax - this.bounds.yMin) * 2.6;
      this.target.x = clamp(this.target.x + dx, -this.bounds.x, this.bounds.x);
      this.target.y = clamp(this.target.y - dy, this.bounds.yMin, this.bounds.yMax);
      this.last = { x: e.clientX, y: e.clientY };
    });
    const up = (e) => {
      if (this._down && this.tapCb) {
        const dt = performance.now() - this._down.t;
        const moved = Math.hypot(e.clientX - this._down.x, e.clientY - this._down.y);
        if (dt < 260 && moved < 12) this.tapCb(e);
      }
      this.dragging = false; this.last = null; this._down = null;
    };
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("contextmenu", (e) => e.preventDefault());

    // double-tap on touch = burst
    let lastTap = 0;
    this.tapCb = (e) => {
      const now = performance.now();
      if (e.pointerType !== "mouse" && now - lastTap < 320) { lastTap = 0; if (this.burstCb) this.burstCb(); return; }
      lastTap = now;
      if (this.tapOnce) this.tapOnce(e);
    };

    window.addEventListener("keydown", (e) => {
      if (!this.enabled) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      const c = e.code;
      if (/^(Arrow(Left|Right|Up|Down)|Key[WASD]|Space|ShiftLeft|ShiftRight|KeyB|Escape|KeyM|KeyP)$/.test(c)) e.preventDefault();
      if (this.keys.has(c)) return;
      this.keys.add(c);
      if (this.anyCb) this.anyCb();
      if (c === "Space" || c === "ShiftLeft" || c === "ShiftRight" || c === "KeyB") { if (this.burstCb) this.burstCb(); }
      if (c === "Enter" && this.tapOnce) this.tapOnce({ pointerType: "key" });
      if (c === "Escape" || c === "KeyP") { if (this.pauseCb) this.pauseCb(); }
      if (c === "KeyM" && this.muteCb) this.muteCb();
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => this.keys.clear());
  }

  absolute(e) {
    const r = this.el.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height);
    this.target.x = clamp(nx * this.bounds.x * 1.15, -this.bounds.x, this.bounds.x);
    // top of screen = high, bottom = low; leave headroom for the header
    this.target.y = clamp(this.bounds.yMax - (ny - 0.12) / 0.8 * (this.bounds.yMax - this.bounds.yMin), this.bounds.yMin, this.bounds.yMax);
  }

  /** keyboard steering; dt seconds */
  update(dt) {
    let kx = 0, ky = 0;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) kx -= 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) kx += 1;
    if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) ky += 1;
    if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) ky -= 1;
    if (kx || ky) {
      this.target.x = clamp(this.target.x + kx * 16 * dt, -this.bounds.x, this.bounds.x);
      this.target.y = clamp(this.target.y + ky * 11 * dt, this.bounds.yMin, this.bounds.yMax);
    }
  }
  reset() { this.target.x = 0; this.target.y = 1.6; this.keys.clear(); }
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
