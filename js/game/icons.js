/* SHATTER RUN // icons.js — line icons on a 24 grid (fonts can't be trusted with exotic symbols on phones) */
const C = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const I = {
  multi: C(12, 5, 2.4) + C(5.5, 16, 2.4) + C(18.5, 16, 2.4) + "M12 10v9M8 11l-1 2M16 11l1 2", split: "M12 21v-7M12 14L5 5M12 14l7-9M5 10V5h5M14 5h5v5",
  blast: "M12 2l2.3 6L20 5l-3 5.7 5 1.3-5 2.3L20 20l-5.7-3L12 22l-2.3-5L4 20l3-5.7L2 12l5-1.3L4 5l5.7 3z", zap: "M13 2L5 13h6l-1 9 9-12h-6z",
  bounce: "M3 5l6 13 5-10 4 8M21 11l-3 5-5-1", pierce: "M2 12h19M16 7l5 5-5 5M7 5v4M7 15v4M12 5v4M12 15v4", home: C(12, 12, 7) + "M12 2v5M12 17v5M2 12h5M17 12h5",
  orbit: C(12, 12, 3) + "M3 15c3 5 16 1 18-6M3 15C1 10 14 4 21 9", wave: "M5 5c5 4 5 10 0 14M10 4c6 5 6 11 0 16M15 3c7 6 7 12 0 18", meteor: C(8, 16, 4.5) + "M12 12l8-9M8 9l5-6M15 16l6-6",
  laser: "M2 14L20 4M4 18L22 8M2 20h6", hole: C(12, 12, 4) + "M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M17 5l-1 3 3 .5M7 19l1-3-3-.5", boomer: "M4 4c9 0 16 7 16 16l-5-3C14 13 11 10 7 9z",
  drone: "M8 9h8l2 4-2 4H8l-2-4zM3 6h6M15 6h6M6 6v3M18 6v3M12 12v2", infect: C(12, 12, 4) + "M12 2v6M12 16v6M3.5 7l5 3M15.5 14l5 3M3.5 17l5-3M15.5 10l5-3", gale: "M3 5h18M5 9h13M8 13h9M9 17h5M11 21h2",
  saw: C(12, 12, 3) + "M12 3l3 3 4-1 0 4 3 3-3 3 0 4-4-1-3 3-3-3-4 1 0-4-3-3 3-3 0-4 4 1z", flak: C(12, 9, 1.5) + "M12 5V2M12 13v9M8 9H4M16 9h4M9 6L7 4M15 6l2-2M9 12l-2 2M15 12l2 2", mirror: "M12 2v20M9 6L3 18h6zM15 6l6 12h-6z", cross: "M9 2h6v7h7v6h-7v7H9v-7H2V9h7z",
  rate: "M4 5l6 7-6 7M12 5l6 7-6 7", power: "M12 3l8 9h-5v9H9v-9H4z", big: C(12, 12, 8) + C(12, 12, 3), cool: C(12, 12, 9) + "M12 6v6l4 3", crit: "M12 2v7M12 15v7M2 12h7M15 12h7M12 11v2M11 12h2", xp: "M12 2l5 8-5 12-5-12zM7 10h10",
  fever: "M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-3 1-6 1-10z", luck: C(12, 7, 3.5) + C(7, 13, 3.5) + C(17, 13, 3.5) + "M12 12l-1 9", gold: "M3 7l4 5 5-8 5 8 4-5-2 12H5z", chain: "M10 14a4 4 0 0 1 0-6l3-3a4 4 0 0 1 6 6l-2 2M14 10a4 4 0 0 1 0 6l-3 3a4 4 0 0 1-6-6l2-2",
  core: "M12 2l9 10-9 10L3 12zM12 8l4 4-4 4-4-4z", combo: "M2 9c4-5 6 5 10 0s6 5 10 0M2 16c4-5 6 5 10 0s6 5 10 0", dur: "M6 2h12M6 22h12M7 2c0 6 10 14 10 20M17 2c0 6-10 14-10 20", echo: "M4 12a8 8 0 1 1 3 6M4 6v6h6", shield: "M12 2l8 3v6c0 6-4 9-8 11-4-2-8-5-8-11V5z",
  heart: "M12 21C4 15 2 11 3 7.500c1.500-4.500 7-4.500 9-.5 2-4 7.500-4 9 .5 1 3.500-1 7.500-9 13.500z", bonus: "M12 2l3 7 7 .6-5.400 4.700L18.300 22 12 17.800 5.700 22l1.700-7.700L2 9.600 9 9z",
};
I.heal = I.heart; I.charge = I.fever; I.hp = I.heart; I.head = I.rate; I.roll = I.echo; I.shard = "M12 2l7 7-7 13L5 9zM5 9h14M12 2v20";
I.pause = "M8 4v16M16 4v16"; I.snd = "M4 9h4l5-4v14l-5-4H4zM16 9c2 2 2 4 0 6M19 6c4 4 4 8 0 12"; I.mute = "M4 9h4l5-4v14l-5-4H4zM16 9l5 6M21 9l-5 6";
export const icon = (id) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[id] || I.core}"/></svg>`;
