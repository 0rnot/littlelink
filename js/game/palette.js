/* SHATTER RUN // palette.js — one mood per stage. Colors are hex; HDR multipliers are applied at use sites.
   theme picks the whole look (floor, sky, architecture, HUD skin):
     cyber  — dark neon hall (the original)
     dream  — dreamcore: pastel sky, clouds, checker floor, doors and stairs to nowhere
     pool   — poolrooms: white tile, shallow water with caustics, tiled ceiling
     aero   — Frutiger Aero: glossy blue sky, sun, grass, bubbles, glassy towers
     vapor  — vaporwave: striped sunset sun, neon grid, marble colonnades
     back   — backrooms: yellow wallpaper, damp carpet, fluorescent ceiling panels
   sky1/sky2 = zenith/horizon, tileA/tileB = floor + architecture colours, clouds/sun/stripe = sky features.
   (2026-12-10)
   c = the glass colours of the structures, ev = the field event of the stage, bpm = its tempo. (2026-12-22) */
const S = (o) => Object.assign({ clouds: 0, sun: 0, sunSize: 0.03, stripe: 0, sunCol: 0xffffff }, o);
export const STAGES = [
  S({ id: "SUBMERGED", c: [0x25e0ff, 0x4a6bff, 0xd04bff], ev: "over", bpm: 126, jp: "深層", theme: "cyber", bg: 0x03060f, fog: 0x061226, primary: 0x19f0ff, secondary: 0x2b6bff, glass: 0x8fe4ff, ball: 0xdfe8ff, floor: 0x0d3f5a,
    sky1: 0x03060f, sky2: 0x03060f, tileA: 0x0d3f5a, tileB: 0x03060f, chord: [110, 130.8, 164.8, 196] }),
  S({ id: "AERO", c: [0x18c8ff, 0x30e070, 0xffd23a], ev: "bubble", bpm: 122, jp: "晴天", theme: "aero", bg: 0xbfe6ff, fog: 0xcdeeff, primary: 0x0a74d6, secondary: 0x29c46a, glass: 0xd8f4ff, ball: 0xffffff, floor: 0x5cc85a,
    sky1: 0x1f7fe0, sky2: 0xcdeeff, tileA: 0x9be86a, tileB: 0x3fae4a, clouds: 0.85, sun: 1, sunSize: 0.035, sunCol: 0xfffbe0, chord: [130.8, 164.8, 196, 261.6] }),
  S({ id: "DAYDREAM", c: [0xff5fb4, 0x7f8cff, 0xffd84a], ev: "zero", bpm: 112, jp: "白昼夢", theme: "dream", bg: 0xffd9ea, fog: 0xffe3ef, primary: 0xff3d9a, secondary: 0x4f7dff, glass: 0xc4e4ff, ball: 0xffffff, floor: 0xf6b3d3,
    sky1: 0x7fbfff, sky2: 0xffd9ea, tileA: 0xfff8fb, tileB: 0xf6a9cc, clouds: 1, sun: 0.4, sunCol: 0xfff4fa, chord: [130.8, 164.8, 196, 246.9] }),
  S({ id: "POOLROOMS", c: [0x00c8d8, 0x2f7dff, 0xff6f9a], ev: "sub", bpm: 116, jp: "浅瀬", theme: "pool", bg: 0x8fd3dd, fog: 0xa9e0e8, primary: 0x00718f, secondary: 0x1f5fe0, glass: 0xc8f6ff, ball: 0xffffff, floor: 0x5cc0d2,
    sky1: 0xdff6f8, sky2: 0xa9e0e8, tileA: 0xe6f6f6, tileB: 0x3fb4cc, chord: [116.5, 138.6, 174.6, 207.7] }),
  S({ id: "SUNSET DRIVE", c: [0xff4fd0, 0xffa04a, 0x38e8ff], ev: "rewind", bpm: 110, jp: "夕凪", theme: "vapor", bg: 0x2a0b3d, fog: 0x5a1a5e, primary: 0xff3fd2, secondary: 0x25e8ff, glass: 0xffc9f2, ball: 0xfff0fb, floor: 0x1a0630,
    sky1: 0x1b0638, sky2: 0xff7a59, tileA: 0xf4e6f2, tileB: 0x14052a, sun: 1, sunSize: 0.11, stripe: 1, sunCol: 0xffd25a, chord: [92.5, 116.5, 138.6, 185] }),
  S({ id: "LEVEL 0", c: [0xffd020, 0xff7a2a, 0x7ae05a], ev: "dark", bpm: 104, jp: "黄色い部屋", theme: "back", bg: 0xb3a66e, fog: 0xc4b987, primary: 0x6b5a1e, secondary: 0xfff6c8, glass: 0xfff3c4, ball: 0xfffbe8, floor: 0x9a8a4a,
    sky1: 0xd2c88f, sky2: 0xc4b987, tileA: 0xcdc49c, tileB: 0x7d7554, chord: [98, 103.8, 146.8, 155.6] }),
  S({ id: "CRIMSON", c: [0xff3a5c, 0xff9a3a, 0xff4be0], ev: "melt", bpm: 138, jp: "緋", theme: "cyber", bg: 0x0a0102, fog: 0x2b0407, primary: 0xff2b3f, secondary: 0xff8a2b, glass: 0xffb3b3, ball: 0xffdede, floor: 0x4d0a12,
    sky1: 0x0a0102, sky2: 0x0a0102, tileA: 0x4d0a12, tileB: 0x0a0102, chord: [87.3, 103.8, 130.8, 155.6] }),
  S({ id: "VIOLET", c: [0xc04bff, 0xff2bd6, 0x4fc8ff], ev: "over", bpm: 132, jp: "紫電", theme: "cyber", bg: 0x07020d, fog: 0x1a0830, primary: 0xc04bff, secondary: 0xff2bd6, glass: 0xe6c2ff, ball: 0xf3e6ff, floor: 0x3a1460,
    sky1: 0x07020d, sky2: 0x07020d, tileA: 0x3a1460, tileB: 0x07020d, chord: [92.5, 110, 138.6, 164.8] }),
  S({ id: "AFTERGLOW", c: [0xffe45c, 0xff7a9a, 0x9a7bff], ev: "zero", bpm: 116, jp: "薄明", theme: "dream", bg: 0xd99ab4, fog: 0xe9aab8, primary: 0xffe45c, secondary: 0x7b5cff, glass: 0xfff0d6, ball: 0xfff6e8, floor: 0x8a6bb0,
    sky1: 0x4b3f94, sky2: 0xffb09c, tileA: 0xffeef3, tileB: 0x9a7fc4, clouds: 0.8, sun: 0.7, sunSize: 0.05, sunCol: 0xffe2b8, chord: [98, 123.5, 146.8, 185] }),
];
export const THEMES = ["cyber", "dream", "pool", "aero", "vapor", "back"];
export const themeIndex = (name) => Math.max(0, THEMES.indexOf(name));

/** a run is won after this many stages: one of each world, then the red core. The rest wait beyond. */
export const RUN_STAGES = 7;
