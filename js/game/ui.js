export class UI { constructor() { return new Proxy(this, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } }); } }
