/* SHATTER RUN // palette.js — one mood per world. theme picks the whole look (floor, sky, buildings, print):
     mall   — FLOODED MALL: a shopping centre under forty feet of green water, half the signs still on
     aero   — Frutiger Aero: glossy blue sky, grass, bubbles, clean white frames
     dream  — dreamcore: pastel sky, checkerboard, doors to nowhere
     pool   — poolrooms: white tile, shallow warm water
     vapor  — vaporwave: striped sun, marble, palms
     back   — backrooms: yellow wallpaper, damp carpet, humming panels
     stage  — CURTAIN CALL: red velvet, a zigzag floor, one very large chandelier
   c = the colours of the glass, fr/fr2 = frames, lamp/lamp2 = bulbs, brass = fittings, bpm = its tempo. (2026-12-22) */
const S = (o) => Object.assign({ clouds: 0, sun: 0, sunSize: 0.03, stripe: 0, sunCol: 0xffffff, brass: 0xd9a441 }, o);
export const STAGES = [
  S({ id: "FLOODED MALL", theme: "mall", c: [0x9fd8d2, 0x4fa3b8, 0xd8e6c8], fr: 0x2b3a3f, fr2: 0x8a4b2f, lamp: 0xffc987, lamp2: 0xff5a4a, bg: 0x0c2f33, fog: 0x1c5a58, primary: 0xffc987, secondary: 0x4fa3b8,
    sky1: 0x2f8f86, sky2: 0x123f42, tileA: 0xb9c4ae, tileB: 0x5f7f78, sunCol: 0xbdf5de }),
  S({ id: "AERO", theme: "aero", c: [0x4cc3ff, 0x7be04f, 0xffffff], fr: 0xf4f8fb, fr2: 0xc9dbe6, lamp: 0xfff2a8, lamp2: 0x7be04f, bg: 0xbfe6ff, fog: 0xcdeeff, primary: 0x0a74d6, secondary: 0x29c46a,
    sky1: 0x1f7fe0, sky2: 0xcdeeff, tileA: 0x9be86a, tileB: 0x3fae4a, clouds: 0.85, sun: 1, sunSize: 0.035, sunCol: 0xfffbe0 }),
  S({ id: "DAYDREAM", theme: "dream", c: [0xffb8d2, 0xbcd7ff, 0xfff0a8], fr: 0xfffaf2, fr2: 0xe9c9b0, lamp: 0xffe9b0, lamp2: 0xffb8d2, bg: 0xffd9ea, fog: 0xffe3ef, primary: 0xf07fb0, secondary: 0x7f9fff,
    sky1: 0x7fbfff, sky2: 0xffd9ea, tileA: 0xfff8fb, tileB: 0xf6a9cc, clouds: 1, sun: 0.4, sunCol: 0xfff4fa }),
  S({ id: "POOLROOMS", theme: "pool", c: [0xbfeee8, 0x7fd0e0, 0xe9fbf6], fr: 0xe8f1ee, fr2: 0xb9d4d2, lamp: 0xff5c4d, lamp2: 0xfff6d8, bg: 0x8fd3dd, fog: 0xbfe4e2, primary: 0x1f8f9f, secondary: 0xff5c4d,
    sky1: 0xdff6f8, sky2: 0xbfe4e2, tileA: 0xeef7f3, tileB: 0x5cb8c4 }),
  S({ id: "SUNSET DRIVE", theme: "vapor", c: [0xff8fb1, 0xffc27a, 0x7fd8e8], fr: 0xf3e3ea, fr2: 0xb98fb0, lamp: 0xff5fa2, lamp2: 0x7fd8e8, bg: 0x4a2350, fog: 0xc9708c, primary: 0xff7fae, secondary: 0x7fd8e8,
    sky1: 0x3b3a78, sky2: 0xffa27a, tileA: 0xf4e6f2, tileB: 0x4a2a5c, sun: 1, sunSize: 0.11, stripe: 1, sunCol: 0xffd98a }),
  S({ id: "LEVEL 0", theme: "back", c: [0xe8e2b0, 0xbfd8c8, 0x9fb8c8], fr: 0xb8ad7a, fr2: 0x8a7d4a, lamp: 0xfffbe0, lamp2: 0xe6f0d0, bg: 0xb3a66e, fog: 0xc4b987, primary: 0x6b5a1e, secondary: 0xfff6c8,
    sky1: 0xd2c88f, sky2: 0xc4b987, tileA: 0xcdc49c, tileB: 0x7d7554 }),
  S({ id: "CURTAIN CALL", theme: "stage", c: [0xffe9c0, 0xff5a5a, 0xffffff], fr: 0xc9a24a, fr2: 0x5a1a1a, lamp: 0xffd79a, lamp2: 0xff6a4a, bg: 0x1a0406, fog: 0x4a0d10, primary: 0xc9a24a, secondary: 0xff6a4a,
    sky1: 0x2a0508, sky2: 0x5a1014, tileA: 0xf0e6d2, tileB: 0x1c1012, sunCol: 0xffe2b0 }),
];
export const THEMES = ["mall", "dream", "pool", "aero", "vapor", "back", "stage"];
export const themeIndex = (name) => Math.max(0, THEMES.indexOf(name));
