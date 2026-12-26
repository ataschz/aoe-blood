// The plan of a settlement: streets, plaza, lots and the works out in the
// country. Only for looks. simulation/batalla.blood holds the places of the ten
// buildings and tests/plano.test.js checks that both agree.
import { land } from "./shore.js";

const COS = Math.cos(0.3),
  SIN = Math.sin(0.3);
/** From the askew grid of streets to the field. The comandancia is (0, 0). */
export const spot = (u, v) => [COS * u + SIN * v - 13, -SIN * u + COS * v + 14];
const grid = (x, z) => [
  COS * (x + 13) - SIN * (z - 14),
  SIN * (x + 13) + COS * (z - 14),
];

// Where each of the ten buildings stands, in the order of the world.
export const SITES = [
  [-13, 14],
  [-28, -20],
  [-15.5, -21],
  [-14.5, -9],
  [-28, -8.5],
  [-8.88, 8.02],
  [-20.41, 11.69],
  [-24.71, 17.1],
  [-7.52, 15.13],
  [-9.06, 24.71],
];
export const FIELDS = [1, 2, 3, 4]; // the ones out in the country

export const stages = [
  "Asentamiento",
  "Pueblo",
  "Villa",
  "Ciudad",
  "Metrópoli",
];
const total = (levels) => levels.reduce((a, b) => a + b, 0);
export const stage = (levels) => {
  const n = total(levels);
  return n < 10 ? 0 : n < 25 ? 1 : n < 45 ? 2 : n < 70 ? 3 : 4;
};
export const souls = (levels) =>
  Math.round(16 + levels.reduce((a, l) => a + 9 * l ** 2.4, 0));

// Free lots, from the plaza outwards, taken as the settlement grows.
const LOTS = [
  [-12.2, -4.8],
  [6.4, 5.2],
  [-0.9, -9.4],
  [-17.7, 5.2],
  [5.6, -9.2],
  [-17.7, 0.2],
  [-12.2, -9.6],
  [-17.7, -4.6],
  [-3.6, -13.6],
  [-17.8, -9.4],
  [2.4, -13.8],
  [-9.4, -13.8],
  [-23, 0.6],
  [-17.8, 10.6],
  [-23, 5.4],
  [-15.2, -13.8],
  [-23, -4.4],
];
const COUNT = [0, 3, 7, 12, 17];

const noise = (n) => {
  const x = Math.sin(n * 91.7) * 43758.5453;
  return x - Math.floor(x);
};
// Streets as [u1, v1, u2, v2, half width, first stage].
const STREETS = [
  [-9.4, 2.5, 4.6, 2.5, 0.75, 0],
  [-3.6, -11.6, -3.6, 8.6, 0.65, 0],
  [-15, 2.5, -9.4, 2.5, 0.65, 1],
  [-9.4, 8.6, 4.4, 8.6, 0.7, 1],
  [-9.4, -11.6, -9.4, 13, 0.6, 1],
  [-9.4, -2.6, 3.4, -2.6, 0.55, 1],
  [-9.4, -7, 7.4, -7, 0.6, 2],
  [-15, -2.6, -9.4, -2.6, 0.55, 2],
  [-15, -11.6, -15, 13, 0.6, 2],
  [-20.4, 2.5, -15, 2.5, 0.6, 2],
  [-15, 8.6, -9.4, 8.6, 0.6, 2],
  [-9.4, 13.4, 3.4, 13.4, 0.6, 2],
  [-20.4, -7, -9.4, -7, 0.6, 3],
  [-20.4, -11.8, 7, -11.8, 0.6, 3],
  [-25.6, 2.5, -20.4, 2.5, 0.55, 3],
  [-20.4, -11.6, -20.4, 9, 0.6, 3],
  [-20.4, 8.2, -15, 8.2, 0.55, 3],
  [-25.4, 7.8, -20.4, 7.8, 0.5, 4],
];
// The road to the country and its branches, on the field.
const CROSS = [-21.4, -14.4];
const GATE = spot(-3.6, -11.6);
export const ROADS = [
  [GATE, [-20.6, -4.6], 0.8],
  [[-20.6, -4.6], CROSS, 0.8],
  [CROSS, [-25.4, -17.6], 0.6],
  [CROSS, [-18, -18.8], 0.6],
  [CROSS, [-17.6, -8.4], 0.6],
  [CROSS, [-26, -10.2], 0.6],
];
const segment = (x, y, a, b, c, d) => {
  const dx = c - a,
    dy = d - b,
    t = Math.max(
      0,
      Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy || 1)),
    );
  return Math.hypot(x - a - dx * t, y - b - dy * t);
};
const box = (x, y, w, h) =>
  Math.hypot(Math.max(Math.abs(x) - w, 0), Math.max(Math.abs(y) - h, 0)) +
  Math.min(Math.max(Math.abs(x) - w, Math.abs(y) - h), 0);

/** Distance to trodden ground: below zero inside a street, a yard or a work. */
export function paths(levels, side = 1) {
  const s = stage(levels),
    streets = STREETS.filter((l) => l[5] <= s),
    fields = FIELDS.filter((n) => levels[n]);
  return (x, z) => {
    x *= side;
    z *= side;
    const [u, v] = grid(x, z);
    let d = Math.hypot(u, v) - 2.4;
    d = Math.min(d, box(u - 0.3, v - 5.5, 3.6, 2.4));
    if (levels[7]) d = Math.min(d, box(u + 12.1, v - 5, 2.6, 1.6));
    for (const [a, b, c, e, w] of streets)
      d = Math.min(d, segment(u, v, a, b, c, e) - w);
    if (fields.length)
      for (const [a, b, w] of ROADS)
        d = Math.min(d, segment(x, z, a[0], a[1], b[0], b[1]) - w);
    for (const n of fields)
      d = Math.min(
        d,
        Math.hypot(x - SITES[n][0], z - SITES[n][1]) - (n === 1 ? 1.2 : 3.4),
      );
    return d * 1.05;
  };
}

// Fields grow with their level: name, place around the centre, first level.
const WORKSHOPS = {
  1: [
    ["granja", -1.8, 1, 1],
    ["casa", 3.6, -2.4, 1],
    ["huerta", 3.4, 2, 2],
    ["surcos", -2.2, 5.6, 3],
    ["corral", -2.4, -5, 4],
    ["parva", 0.9, -1.9, 5, 0.8],
    ["maiz", -7, 1.2, 6],
    ["cobertizo", 3.6, -5.8, 7],
    ["frutales", 4, 5.8, 8, 0.75],
    ["huerta", -7.2, -2.6, 9],
    ["parva", 1.6, -4.4, 10, 0.75],
  ],
  2: [
    ["arbol2", -4.6, -4.6, 1, 0.9],
    ["arbol1", -1.6, -5.6, 1, 0.85],
    ["arbol4", 1.8, -5.2, 1, 0.9],
    ["arbol2", 4.4, -3.4, 1, 0.8],
    ["troncos", -3.2, -1.4, 1, 0.8],
    ["tablas", 3.2, 1.1, 3, 0.85],
    ["cobertizo", 0.5, -3.2, 5, 0.85],
    ["troncos", -3.6, 1.6, 6],
    ["tablas", 3.4, -1.4, 9, 0.85],
  ],
  3: [
    ["bocamina", 0, -1, 1],
    ["mineral", -2.4, 1.6, 2],
    ["cobertizo", -4.4, -0.4, 5, 0.8],
    ["mineral", 1.7, 3.4, 6],
    ["bocamina", 4.7, -0.6, 8, 0.85],
    ["mineral", 3.4, 2, 9],
  ],
  4: [
    ["frente", 0, -0.8, 1],
    ["bloques", -2.4, 2.2, 2],
    ["cabria", 2.3, 2.6, 3],
    ["bloques", 0.3, 3.9, 5],
    ["cobertizo", 4.8, -0.6, 6, 0.8],
    ["frente", -5, 0.4, 7, 0.85],
    ["bloques", -4.6, 3.2, 9],
  ],
};
// How far each piece keeps people and grass away.
const GIRTH = {
  iglesia: 2.6,
  capilla: 1.7,
  bocamina: 1.9,
  frente: 2,
  huerta: 1.9,
  surcos: 0,
  granja: 1.7,
  maiz: 1.8,
  corral: 2.9,
  farol: 0.2,
  ropa: 0.6,
  palenque: 0.9,
  fogon: 0.8,
  puesto1: 1,
  puesto2: 1,
  pozo: 0.8,
  piramide: 1.2,
  mineral: 0.6,
  bloques: 0.9,
  cabria: 0.8,
  troncos: 1,
  tablas: 1,
  parva: 1,
};

/** Everything that stands in the settlement besides the ten buildings. */
export function pieces(map, levels, seed = 1) {
  const s = stage(levels),
    list = [];
  const add = (name, [x, z], scale = 1, girth = GIRTH[name] ?? 1.3) => {
    if (land(map, x, z, girth * 0.8))
      list.push({ name, x, z, scale, r: girth * scale });
  };
  const at = (u, v) => spot(u, v);
  if (s === 0) {
    add("fogon", at(-0.4, 5.4));
    for (const [n, lot] of [
      [-6.8, 5.6],
      [5, 5.4],
      [-6.2, -4.2],
      [-0.4, -5],
    ].entries())
      if (n < 2 + Math.floor(total(levels) / 3) && (n < 2 || !levels[6]))
        add("toldo", at(...lot), 1, 1.2);
    add("palenque", at(3.7, 1.4), 0.9);
  } else {
    add("pozo", at(3.2, 6.6), 0.9);
    add("palenque", at(3.4, 9.6), 0.9);
    add("puesto1", at(-1.8, 6.9), 0.9);
    if (s > 1) add("puesto2", at(0.5, 7.3), 0.9);
    if (s > 2) add("piramide", at(0.3, 4.6), 0.85);
    if (s > 1) add(s > 2 ? "iglesia" : "capilla", at(-6.6, s > 2 ? 6 : 5.6));
    else add("toldo", at(-6.8, 5.6), 1, 1.2);
  }
  // Houses get better with the place: huts, tiled roofs, flat roofs, storeys.
  const kinds = [
    [],
    ["casa", "casa", "teja"],
    ["teja", "casa", "azotea1", "teja"],
    ["azotea1", "teja", "azotea2", "altos", "azotea1"],
    ["altos", "azotea2", "azotea1", "altos", "teja"],
  ][s];
  LOTS.slice(0, COUNT[s]).forEach(([u, v], n) => {
    // The oldest houses stand closer to the plaza and are the finest.
    const luck = Math.floor(noise(seed + n * 3.1) * kinds.length);
    const kind =
      n > COUNT[s] * 0.7 && s > 1 ? ["casa", "teja"][n % 2] : kinds[luck];
    add(kind, at(u, v), 1, 1.35);
    if (n % 3 === 1) add("ropa", at(u + 1.9, v - 1.6), 0.8);
  });
  if (s > 2)
    for (const [u, v] of [
      [-4.4, 1.7],
      [4.2, 3.6],
      [-4.4, 7.9],
      [4, 8],
      [-10.2, 1.7],
      [-10.2, 7.9],
      [-2.8, -1.9],
      [-15.7, 1.7],
      [-2.8, -6.3],
    ])
      add("farol", at(u, v), 0.95);
  for (const n of FIELDS)
    for (const [name, u, v, first, scale = 1] of WORKSHOPS[n])
      if (levels[n] >= first) {
        const [x, z] = SITES[n];
        add(
          name,
          [x + COS * u + SIN * v, z - SIN * u + COS * v],
          scale,
          name.startsWith("arbol") ? 0.8 : undefined,
        );
      }
  return list;
}
/** A point near the centre of a work, in the grid of the streets. */
export const beside = (n, u, v) => [
  SITES[n][0] + COS * u + SIN * v,
  SITES[n][1] - SIN * u + COS * v,
];
/** How a building looks at a given level. */
export function face(k, level, s) {
  if (k === 6)
    return s < 2 || level < 3
      ? "casa"
      : s < 3 || level < 6
        ? "teja"
        : "azotea1";
  if (k === 5 && s > 2) return "cabildo";
  if (k === 7 && s > 2) return "cuartel"; // tiles instead of straw
}
