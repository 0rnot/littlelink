/* 創造的破壊 // palette.js — one mood per stage. Colors are hex; HDR multipliers are applied at use sites. */
export const STAGES = [
  { id: "SUBMERGED", jp: "深層",   bg: 0x03060f, fog: 0x061226, primary: 0x19f0ff, secondary: 0x2b6bff, glass: 0x8fe4ff, ball: 0xdfe8ff, floor: 0x0d3f5a, chord: [110, 130.8, 164.8, 196] },
  { id: "DUSK",      jp: "黄昏",   bg: 0x0d0508, fog: 0x2a0d12, primary: 0xffb84a, secondary: 0xff5c7a, glass: 0xffd9a8, ball: 0xffe9d0, floor: 0x4a2010, chord: [98, 123.5, 146.8, 185] },
  { id: "CRIMSON",   jp: "緋",     bg: 0x0a0102, fog: 0x2b0407, primary: 0xff2b3f, secondary: 0xff8a2b, glass: 0xffb3b3, ball: 0xffdede, floor: 0x4d0a12, chord: [87.3, 103.8, 130.8, 155.6] },
  { id: "VERDANT",   jp: "翠",     bg: 0x020a06, fog: 0x06231a, primary: 0x3dff9a, secondary: 0x19f0ff, glass: 0xbfffe3, ball: 0xe4fff2, floor: 0x0d4a2e, chord: [116.5, 138.6, 174.6, 207.7] },
  { id: "WHITE NIGHT", jp: "白夜", bg: 0x0a0a0d, fog: 0x1c1c26, primary: 0xffffff, secondary: 0x9aa4ff, glass: 0xffffff, ball: 0xffffff, floor: 0x3a3a48, chord: [130.8, 164.8, 196, 246.9] },
  { id: "VIOLET",    jp: "紫電",   bg: 0x07020d, fog: 0x1a0830, primary: 0xc04bff, secondary: 0xff2bd6, glass: 0xe6c2ff, ball: 0xf3e6ff, floor: 0x3a1460, chord: [92.5, 110, 138.6, 164.8] },
];

/* Legacy names still used by fx/post */
export const C = {
  bg: 0x050505, cyan: 0x19f0ff, magenta: 0xff2bd6, white: 0xffffff, amber: 0xffb84a, dim: 0x2a2a2a,
};
