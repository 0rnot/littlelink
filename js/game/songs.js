/* SHATTER RUN // songs.js — one tune per world, by people who make music (assets/game/CREDITS.md), cut into loops that the game
   mixes while you play. at: which loops sound in a mood, then low-pass Hz, loudness, echo. "a n1.4" = loop a, and loop n a bit louder;
   "c@4" = from its fifth bar. The first loop sets the time and the chords. n is the place itself, heard when the tune steps back.
   fire: the rhythm of rapid fire, eight places to a beat (six when the tune swings). arp: notes played live over the loud part.
   soft: a lid on the glass notes, Hz. lick: what a STRIKE plays. [voice, steps up the chord, starts at, last note lasts, speed], / = slides up into it. */
export const SONGS = [
  /* 0 — FLOODED MALL: the mall radio, slowed down and under water. Loud = the same record as a filter-house loop */
  { id: "mall", room: [4.2, 1900], fire: "x.xxx.xx", at: { calm: "a n1.4 | 1100 | 0.32 | 1.1", walk: "a n | 3600 | 0.5 | .6", free: "f | 15000 | 0.87 | .2", hush: "a.8 n2.2 | 340 | 0.26 | 1.4", land: "f@4 | 12000 | 0.86 | .3", after: "a n1.6 | 640 | 0.22 | 1.3", shop: "a | 2600 | .62 | .3" },
    lick: [["mal", "0 1 2 3 4 5", 0, 2, 1], ["stb", "1+2+3 . . 2+3+4", 6, 7, 1]] },
  /* 1 — AERO: the menu music of a console that never came out */
  { id: "aero", room: [1.5, 6500], fire: "x.x.xxx.", at: { calm: "a n1.6 | 1700 | 0.72 | .9", walk: "b n.6 | 14000 | 0.86 | .3", free: "c k | 20000 | 1.08 | .1", hush: "a n2 | 900 | 0.8 | 1.3", land: "c@4 k b.4 | 20000 | 1.06 | .15", after: "d n1.5 | 1500 | 0.45 | 1", shop: "d | 9000 | .5 | .2" },
    lick: [["mal", "0 1 2 3 4 5 6 7 8", 0, 3, 0.5], ["stb", "2+3+4 . 2+3+4 3+4+5", 4, 5, 1]] },
  /* 2 — DAYDREAM: a music box taped over too many times */
  { id: "dream", room: [3.2, 3600], fire: "x.x.xxx.", at: { calm: "a n1.6 | 6500 | 0.98 | .8", walk: "b n | 8000 | 0.81 | .5", free: "c k | 15000 | 0.94 | .2", hush: "a n2 | 700 | 0.82 | 1.4", land: "d k c.35 | 15000 | 0.9 | .25", after: "a n1.5 | 1900 | 0.98 | 1.2", shop: "b | 3400 | .6 | .3" },
    lick: [["mal", "0 2 1 3 2 4 6", 0, 5, 0.75], ["stb", "3+4 . 4+5", 5, 8, 1]] },
  /* 3 — POOLROOMS: bells in a tiled hall, and for the loud part the water itself keeps the sixteenths */
  { id: "pool", room: [5.6, 4200], fire: "x.x.xxx.", at: { calm: "a n1.6 | 1300 | 0.35 | 1.3", walk: "a n | 5200 | 0.57 | .8", free: "a k | 20000 | 0.91 | .4", hush: "a.7 n2.4 | 480 | 0.32 | 1.6", land: "a@8 k | 18000 | 0.89 | .45", after: "a n1.6 | 700 | 0.23 | 1.6", shop: "a | 2400 | .5 | .5" },
    arp: { free: "0 2 3 4 5 4 3 2 1 3 4 5 6 5 4 3", land: "0 3 2 4 1 4 3 5", v: 0.3 },
    lick: [["mal", "0 1 2 3 4 5 6 7", 0, 2, 0.75], ["stb", "0+1", 6, 14, 1]] },
  /* 4 — SUNSET DRIVE: a 1980s sort of record, played five semitones too slow. Loud = the same record with the windows down */
  { id: "vapor", room: [2.6, 3000], fire: "xxx.xxxx", at: { calm: "a n1.4 | 3400 | 0.42 | 0.8", walk: "b n.6 | 4200 | 0.53 | 0.4", free: "c | 18000 | 0.89 | 0.12", hush: "a.8 n2 | 700 | 0.31 | 1.3", land: "d | 17000 | 0.97 | 0.18", after: "a n1.6 | 2000 | 0.31 | 1.1", shop: "a | 2800 | .58 | .3" },
    lick: [["mal", "0 1 2 3 4", 0, 1, 1], ["stb", "1+2+3 . 2+3+4", 4, 3, 1], ["led", "4/", 7, 11, 1]] },
  /* 5 — LEVEL 0: office music through a wall, tuned to the hum of the lights. Loud = the wall is gone */
  { id: "back", soft: 3400, room: [1.4, 2000], fire: "x.xxx.xx", at: { calm: "a n1.5 | 9000 | 0.63 | .6", walk: "b n1.9 | 2400 | 0.58 | .5", free: "c n.4 | 13000 | 0.93 | .15", hush: "a.2 n2.6 | 9000 | 0.38 | .9", land: "d n.3 | 13000 | 1.07 | .25", after: "a.6 n1.9 | 6000 | 0.54 | .8", shop: "a | 9000 | .7 | .3" },
    lick: [["mal", "0 1 2 3 4 5", 0, 2, 0.8], ["stb", "1+2+3 2+3+4/", 5, 7, 2]] },
  /* 6 — CURTAIN CALL: a small jazz band behind red velvet, and somebody snapping their fingers */
  { id: "stage", soft: 4600, room: [2.8, 2600], swing: 1, fire: "xxx.xx", at: { calm: "a n1.4 | 1500 | 0.54 | .9", walk: "a n.8 | 7500 | 0.72 | .4", free: "c k | 16000 | 0.91 | .2", hush: "m n1.8 | 1500 | 0.34 | 1.2", land: "c@4 k | 15000 | 0.98 | .25", after: "m n1.6 | 950 | 0.43 | 1.3", shop: "a | 2900 | .56 | .3" },
    lick: [["mal", "0 1 2 3 4 5", 0, 2, 1], ["stb", "1+2+3 . 2+3+4", 5, 7, 1], ["led", "4/", 7, 11, 1]] },
];
