/* SHATTER RUN // palette.js — one mood per stage. Colors are hex; HDR multipliers are applied at use sites.
   theme picks the whole look (floor, sky, architecture, HUD skin):
     cyber  — dark neon hall (the original)
     dream  — dreamcore: pastel sky, clouds, checker floor, doors and stairs to nowhere
     pool   — poolrooms: white tile, shallow water with caustics, tiled ceiling
     aero   — Frutiger Aero: glossy blue sky, sun, grass, bubbles, glassy towers
     vapor  — vaporwave: striped sunset sun, neon grid, marble colonnades
     back   — backrooms: yellow wallpaper, damp carpet, fluorescent ceiling panels
   sky1/sky2 = zenith/horizon, tileA/tileB = floor + architecture colours, clouds/sun/stripe = sky features.
   (2026-12-10) */
const S = (o) => Object.assign({ clouds: 0, sun: 0, sunSize: 0.03, stripe: 0, sunCol: 0xffffff }, o);
export const STAGES = [
  S({ id: "SUBMERGED", jp: "深層", theme: "cyber", bg: 0x03060f, fog: 0x061226, primary: 0x19f0ff, secondary: 0x2b6bff, glass: 0x8fe4ff, ball: 0xdfe8ff, floor: 0x0d3f5a,
    sky1: 0x03060f, sky2: 0x03060f, tileA: 0x0d3f5a, tileB: 0x03060f, chord: [110, 130.8, 164.8, 196] }),
  S({ id: "AERO", jp: "晴天", theme: "aero", bg: 0xbfe6ff, fog: 0xcdeeff, primary: 0x0a74d6, secondary: 0x29c46a, glass: 0xd8f4ff, ball: 0xffffff, floor: 0x5cc85a,
    sky1: 0x1f7fe0, sky2: 0xcdeeff, tileA: 0x9be86a, tileB: 0x3fae4a, clouds: 0.85, sun: 1, sunSize: 0.035, sunCol: 0xfffbe0, chord: [130.8, 164.8, 196, 261.6] }),
  S({ id: "DAYDREAM", jp: "白昼夢", theme: "dream", bg: 0xffd9ea, fog: 0xffe3ef, primary: 0xff3d9a, secondary: 0x4f7dff, glass: 0xc4e4ff, ball: 0xffffff, floor: 0xf6b3d3,
    sky1: 0x7fbfff, sky2: 0xffd9ea, tileA: 0xfff8fb, tileB: 0xf6a9cc, clouds: 1, sun: 0.4, sunCol: 0xfff4fa, chord: [130.8, 164.8, 196, 246.9] }),
  S({ id: "POOLROOMS", jp: "浅瀬", theme: "pool", bg: 0x8fd3dd, fog: 0xa9e0e8, primary: 0x00718f, secondary: 0x1f5fe0, glass: 0xc8f6ff, ball: 0xffffff, floor: 0x5cc0d2,
    sky1: 0xdff6f8, sky2: 0xa9e0e8, tileA: 0xe6f6f6, tileB: 0x3fb4cc, chord: [116.5, 138.6, 174.6, 207.7] }),
  S({ id: "CRIMSON", jp: "緋", theme: "cyber", bg: 0x0a0102, fog: 0x2b0407, primary: 0xff2b3f, secondary: 0xff8a2b, glass: 0xffb3b3, ball: 0xffdede, floor: 0x4d0a12,
    sky1: 0x0a0102, sky2: 0x0a0102, tileA: 0x4d0a12, tileB: 0x0a0102, chord: [87.3, 103.8, 130.8, 155.6] }),
  S({ id: "SUNSET DRIVE", jp: "夕凪", theme: "vapor", bg: 0x2a0b3d, fog: 0x5a1a5e, primary: 0xff3fd2, secondary: 0x25e8ff, glass: 0xffc9f2, ball: 0xfff0fb, floor: 0x1a0630,
    sky1: 0x1b0638, sky2: 0xff7a59, tileA: 0xf4e6f2, tileB: 0x14052a, sun: 1, sunSize: 0.11, stripe: 1, sunCol: 0xffd25a, chord: [92.5, 116.5, 138.6, 185] }),
  S({ id: "LEVEL 0", jp: "黄色い部屋", theme: "back", bg: 0xb3a66e, fog: 0xc4b987, primary: 0x6b5a1e, secondary: 0xfff6c8, glass: 0xfff3c4, ball: 0xfffbe8, floor: 0x9a8a4a,
    sky1: 0xd2c88f, sky2: 0xc4b987, tileA: 0xcdc49c, tileB: 0x7d7554, chord: [98, 103.8, 146.8, 155.6] }),
  S({ id: "VIOLET", jp: "紫電", theme: "cyber", bg: 0x07020d, fog: 0x1a0830, primary: 0xc04bff, secondary: 0xff2bd6, glass: 0xe6c2ff, ball: 0xf3e6ff, floor: 0x3a1460,
    sky1: 0x07020d, sky2: 0x07020d, tileA: 0x3a1460, tileB: 0x07020d, chord: [92.5, 110, 138.6, 164.8] }),
  S({ id: "AFTERGLOW", jp: "薄明", theme: "dream", bg: 0xd99ab4, fog: 0xe9aab8, primary: 0xffe45c, secondary: 0x7b5cff, glass: 0xfff0d6, ball: 0xfff6e8, floor: 0x8a6bb0,
    sky1: 0x4b3f94, sky2: 0xffb09c, tileA: 0xffeef3, tileB: 0x9a7fc4, clouds: 0.8, sun: 0.7, sunSize: 0.05, sunCol: 0xffe2b8, chord: [98, 123.5, 146.8, 185] }),
];
export const THEMES = ["cyber", "dream", "pool", "aero", "vapor", "back"];
export const themeIndex = (name) => Math.max(0, THEMES.indexOf(name));

/* Legacy names still used by fx/post */
export const C = {
  bg: 0x050505, cyan: 0x19f0ff, magenta: 0xff2bd6, white: 0xffffff, amber: 0xffb84a, dim: 0x2a2a2a,
};
