import { clamp, random } from "./game.js";
import { river, shore, bridge, land } from "./shore.js";

const samples = Float32Array.from({ length: 65536 }, random(442));
export const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => x * x * (3 - 2 * x);
export function noise(x, z) {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = smooth(x - a),
    v = smooth(z - b),
    i = (a + b * 256) & 65535;
  return mix(
    mix(samples[i], samples[(i + 1) & 65535], u),
    mix(samples[(i + 256) & 65535], samples[(i + 257) & 65535], u),
    v,
  );
}
export const ground = (map, x, z) =>
  map === 0 && bridge(z) && shore(map, x, z) < 1 ? 0.2 : 0;

// Worn tracks between the starting buildings, mirrored for the rival.
function pathDistance(x, z) {
  if (z < 0) {
    z = -z;
    x = -x;
  }
  const a = x + 13,
    b = z - 14;
  return Math.min(
    Math.hypot(a, b) - 2.7,
    Math.abs(b - 2.44 - 0.64 * Math.sin(a * 0.5) + a * 0.17) +
      Math.max(0, -a - 13),
    Math.abs(a + b * 0.78 + 3.1) + Math.max(0, b - 10, -b - 1),
    Math.abs(a + 0.59 * b - 1.6) + Math.max(0, b - 2, -b - 6),
    Math.abs(b - a * 0.43 - 1.82) + Math.max(0, a - 7, -a + 1),
    Math.abs(a + 0.66 * b + 6.9) + Math.max(0, b - 3, -b - 5),
  );
}

export const W = 512,
  H = 416,
  SPAN = [102.4, 83.2];
const dryness = [0.1, -0.12, 0.2, 0.0];

// Red: bare earth. Green: dry grass. Blue: rock. Alpha: signed distance to water.
export function splat(map, trodden = pathDistance) {
  const data = new Uint8Array(W * H * 4);
  const wet = map === 0 || map === 3;
  for (let row = 0; row < H; row++)
    for (let col = 0; col < W; col++) {
      const x = ((col + 0.5) / W - 0.5) * SPAN[0],
        z = ((row + 0.5) / H - 0.5) * SPAN[1],
        d = shore(map, x, z);
      const n =
        noise(x * 0.17, z * 0.17) * 0.5 +
        noise(x * 0.46 + 9, z * 0.46) * 0.3 +
        noise(x * 1.4, z * 1.4 + 5) * 0.2;
      const path =
        trodden(x, z) + (n - 0.5) * (trodden === pathDistance ? 2.1 : 1.1);
      const bald = clamp((noise(x * 0.31 + 40, z * 0.31) - 0.76) * 5, 0, 0.7);
      const bank = wet ? clamp(1.25 - d + (n - 0.5) * 1.6, 0, 1) : 0;
      const i = (row * W + col) * 4;
      data[i] = 255 * Math.max(clamp(0.95 - path * 0.9, 0, 0.92), bald, bank);
      data[i + 1] = 255 * clamp((n - 0.47 + dryness[map]) * 3.6 + 0.35, 0, 1);
      data[i + 2] =
        map === 2 ? 255 * clamp(0.75 - d * 0.55 + (n - 0.5) * 1.8, 0, 1) : 0;
      data[i + 3] = wet ? 255 * clamp((d + 4) / 8, 0, 1) : 255;
    }
  return data;
}

// Ground colours of the chart, taken from the same splat map as the field.
export function chartCanvas(map, data) {
  const canvas = document.createElement("canvas");
  canvas.width = 400;
  canvas.height = 320;
  const c = canvas.getContext("2d"),
    img = c.createImageData(400, 320);
  const grass = [94, 99, 56],
    dry = [139, 125, 80],
    dirt = [150, 124, 90],
    rock = [104, 97, 88],
    water = map === 0 ? [92, 83, 62] : [70, 88, 88];
  for (let y = 0; y < 320; y++)
    for (let x = 0; x < 400; x++) {
      const col = Math.floor(((x / 5 - 40) / SPAN[0] + 0.5) * W),
        row = Math.floor(((y / 5 - 32) / SPAN[1] + 0.5) * H),
        i = (row * W + col) * 4,
        o = (y * 400 + x) * 4;
      for (let k = 0; k < 3; k++) {
        let v = mix(grass[k], dry[k], data[i + 1] / 255);
        v = mix(v, dirt[k], data[i] / 255);
        v = mix(v, rock[k], data[i + 2] / 255);
        if (data[i + 3] < 127) v = water[k];
        img.data[o + k] = v * 0.86;
      }
      img.data[o + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  if (map === 0) {
    c.fillStyle = "#7a6449";
    for (const z of [-14, 14])
      c.fillRect(200 + river(z) * 5 - 21, 154 + z * 5, 42, 12);
  }
  return canvas;
}

// Scenery that never moves and never blocks. Sprites come from the baked atlas.
export function scenery(game) {
  const { map, w } = game,
    r = random(218),
    bases = game.bases.filter(Boolean),
    props = [];
  const add = (name, x, z, scale = 1, flat = false) =>
    props.push({ name, x, z, scale, flat, flip: false, hidden: false });
  const busy = game
    .all()
    .filter((i) => w[i] > 4)
    .map((i) => [w[i + 2], w[i + 3], w[i + 6]]);
  const trodden = game.plan?.path ?? pathDistance;
  for (const p of game.life?.pieces ?? []) busy.push([p.x, p.z, p.r ?? 1]);
  const near = (x, z, m) =>
    busy.some(([a, b, c]) => (a - x) ** 2 + (b - z) ** 2 < (c + m) ** 2);
  const trees = [
    ["arbol2", "arbol4", "arbol2", "arbol5"],
    ["arbol1", "arbol2", "arbol3", "arbol1", "arbol2", "arbol6"],
    ["arbol5", "arbol4", "arbol6", "arbol5"],
    ["arbol1", "arbol4", "arbol2", "arbol6"],
  ][map];
  const pick = (list) => list[Math.floor(r() * list.length)];
  // Dense country beyond the playable border.
  for (let i = 0; i < 900; i++) {
    const x = (r() - 0.5) * 100,
      z = (r() - 0.5) * 82,
      edge = Math.max(Math.abs(x) - 39.4, Math.abs(z) - 31.2);
    if (edge < 0 || shore(map, x, z) < 1) continue;
    if (props.some((p) => Math.hypot(p.x - x, p.z - z) < 2.1)) continue;
    if (map === 2 && r() < 0.45)
      add(pick(["cerro1", "cerro2", "cerro3"]), x, z, 0.8 + r() * 0.5);
    else add(pick(trees), x, z, 0.85 + r() * 0.45);
  }
  // Rock walls of the sierra follow the impassable cells.
  if (map === 2)
    for (let i = 0; i < 1100; i++) {
      const x = (r() - 0.5) * 16,
        z = (r() - 0.5) * 62,
        d = shore(map, x, z);
      if (d > -0.9) continue;
      if (props.some((p) => Math.hypot(p.x - x, p.z - z) < 1.75)) continue;
      add(
        pick(["cerro1", "cerro3", "cerro2", "cerro3"]),
        x,
        z,
        clamp(0.34 - d * 0.2, 0.42, 0.95),
      );
    }
  for (let i = 0; i < 5200; i++) {
    const x = (r() - 0.5) * 78,
      z = (r() - 0.5) * 62,
      d = shore(map, x, z);
    const fertile = noise(x * 0.22 + 60, z * 0.22),
      path = trodden(x, z),
      q = r();
    if (d < 0.15) continue;
    if (d < 1.5 && !(map === 0 && bridge(z))) {
      if (map !== 2 && q < 0.5)
        add(
          q < 0.13 ? "cortadera2" : pick(["pasto1", "pasto2", "seco1"]),
          x,
          z,
          0.75 + r() * 0.5,
        );
      else if (map === 2 && q < 0.3)
        add(pick(["roca1", "roca2", "roca3"]), x, z, 0.6 + r() * 0.7);
      continue;
    }
    if (path < 0.9 || near(x, z, 0.7)) continue;
    // In a settlement nothing tall may stand in front of a house or a street.
    const hides =
      game.plan &&
      (path < 2.2 ||
        near(x, z - 2.4, 1.7) ||
        near(x, z - 4, 1.2) ||
        game.life.clearings.some(
          ([a, b, c]) => Math.hypot(a - x, b - z + 1.6) < c + 1.8,
        ));
    const base = Math.min(
      99,
      ...bases.map((j) => Math.hypot(x - w[j + 2], z - w[j + 3])),
    );
    if (
      q < 0.012 * (fertile > 0.62 ? 4 : 0.6) &&
      base > (game.plan ? 5 : 11) &&
      !hides &&
      !near(x, z, 1.6)
    )
      add(pick(trees), x, z, 0.72 + r() * 0.4);
    else if (q < 0.03)
      add(pick(["mata1", "mata2", "mata3"]), x, z, 0.6 + r() * 0.5);
    else if (q < 0.042) add("cortadera" + (1 + (i & 1)), x, z, 0.7 + r() * 0.4);
    else if (q < 0.054)
      add(pick(["roca1", "roca2", "roca3"]), x, z, 0.4 + r() * 0.6);
    else if (q < 0.36 && fertile > 0.33)
      add(
        pick(
          fertile > 0.55
            ? ["pasto1", "pasto2", "pasto1", "seco1"]
            : ["seco1", "seco2", "pasto1"],
        ),
        x,
        z,
        0.5 + r() * 0.6,
      );
  }
  // Shade around each comandancia, clear of the working areas.
  for (const i of game.plan ? [] : bases) {
    const s = w[i + 1] ? -1 : 1;
    for (const [x, z, name, k] of [
      [-9.6, -5.4, "arbol1", 0.95],
      [8.4, -5.6, "arbol2", 0.95],
      [-9.4, 7.4, "arbol2", 0.9],
      [-1, -6.6, "arbol4", 0.75],
      [3.1, -7.6, "mata1", 1],
      [-4.6, -5.3, "mata2", 1],
    ]) {
      const a = w[i + 2] + x * s,
        b = w[i + 3] + z * s;
      if (!near(a, b, 0.5) && land(map, a, b, 0.4)) add(name, a, b, k);
    }
  }
  if (map === 0) for (const z of [-14, 14]) add("puente", river(z), z, 1, true);
  return props.sort((a, b) => a.z - b.z);
}
