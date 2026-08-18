/* 創造的破壊 // path.js — the hall bends. x offset of the centreline as a function of world z
   (z decreases as you go forward). Curvature ramps in after the first ~120 m and per stage. */
export class Path {
  constructor() { this.reseed(); }
  reseed() { this.p1 = Math.random() * 6.28; this.p2 = Math.random() * 6.28; this.p3 = Math.random() * 6.28; this.gain = 1; }
  amp(z) { return Math.min(10, Math.max(0, (-z - 120) / 60)) * this.gain; }
  x(z) { return this.amp(z) * (0.62 * Math.sin(z * 0.0105 + this.p1) + 0.28 * Math.sin(z * 0.0231 + this.p2) + 0.1 * Math.sin(z * 0.047 + this.p3)); }
  /** dx/dz (numerical) */
  dx(z) { const h = 0.5; return (this.x(z + h) - this.x(z - h)) / (2 * h); }
  /** unit forward direction at z (moving toward -z) */
  dir(z, out) { const d = this.dx(z); const L = Math.hypot(d, 1); out.set(-d / L, 0, -1 / L); return out; }
}
