import * as T from "three";
import { random } from "./game.js";

const pi = Math.PI,
  tau = 2 * pi;
const cube = new T.BoxGeometry(),
  stone = new T.DodecahedronGeometry(1, 0),
  rock = new T.IcosahedronGeometry(1, 0);
const shapes = new Map();
function tube(n, ratio) {
  const key = n + "-" + ratio;
  if (!shapes.has(key)) shapes.set(key, new T.CylinderGeometry(ratio, 1, 1, n));
  return shapes.get(key);
}
const matrix = new T.Matrix4(),
  v = new T.Vector3(),
  euler = new T.Euler(),
  tint = new T.Color();
const material = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.83,
  side: T.DoubleSide,
});
// Model parts are baked into a single draw call per object.
export class Batch {
  constructor(seed = 923) {
    this.p = [];
    this.c = [];
    this.rand = random(seed);
  }
  part(g, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
    matrix
      .makeRotationFromEuler(euler.set(rx, ry, rz, "YXZ"))
      .scale(v.set(sx, sy, sz))
      .setPosition(x, y, z);
    tint.set(color);
    const attr = g.attributes.position;
    for (let i = 0; i < (g.index?.count ?? attr.count); i++) {
      v.fromBufferAttribute(attr, g.index ? g.index.array[i] : i).applyMatrix4(
        matrix,
      );
      this.p.push(v.x, v.y, v.z);
      const f = 0.84 + 0.16 * Math.min(1, Math.max(0, v.y));
      this.c.push(tint.r * f, tint.g * f, tint.b * f);
    }
  }
  box(c, x, y, z, a, b, d, rx, ry, rz) {
    this.part(cube, c, x, y, z, a, b, d, rx, ry, rz);
  }
  cyl(c, x, y, z, r, h, ratio = 1, n = 10, rx, rz) {
    this.part(tube(n, ratio), c, x, y, z, r, h, r, rx, 0, rz);
  }
  oval(c, x, y, z, a, b, d, rx, ry, rz) {
    this.part(stone, c, x, y, z, a, b, d, rx, ry, rz);
  }
  beam(c, a, b, r) {
    const [x, y, z] = a,
      dx = b[0] - x,
      dy = b[1] - y,
      dz = b[2] - z;
    this.box(
      c,
      x + dx / 2,
      y + dy / 2,
      z + dz / 2,
      r,
      r,
      Math.hypot(dx, dy, dz),
      -Math.atan2(dy, Math.hypot(dx, dz)),
      Math.atan2(dx, dz),
    );
  }
  tri(c, a, b, d) {
    this.p.push(...a, ...b, ...d);
    tint.set(c);
    for (let i = 0; i < 3; i++) this.c.push(tint.r, tint.g, tint.b);
  }
  mesh() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    const mesh = new T.Mesh(g, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}
const ivory = 0xffe6b1,
  cream = 0xe7be82,
  trim = 0xffda7b,
  gold = 0xf5ab32,
  wood = 0x734227,
  oak = 0xad6836,
  dark = 0x372535,
  azure = 0x17537a,
  clay = 0xc76639;
export const banners = [0x009995, 0xc3362c];
function flag(b, x, y, z, team, scale = 1) {
  const s = scale,
    c = banners[team];
  b.cyl(wood, x, y + 0.77 * s, z, 0.035 * s, 1.65 * s);
  b.oval(gold, x, y + 1.62 * s, z, 0.085 * s, 0.15 * s, 0.085 * s);
  for (let i = 0; i < 5; i++) {
    const t = i * 0.21 * s;
    b.box(
      c,
      x + t + 0.105 * s,
      y + (1.15 + 0.09 * Math.sin(i * 1.35)) * s,
      z + 0.09 * Math.cos(i),
      0.226 * s,
      (0.64 - i * 0.045) * s,
      0.05 * s,
    );
  }
  b.box(
    trim,
    x + 0.35 * s,
    y + 1.24 * s,
    z + 0.1,
    0.22 * s,
    0.22 * s,
    0.035,
    0,
    0,
    0.785,
  );
}
function arch(b, x, y, z, r, depth = 0) {
  for (const [scale, c, offset] of [
    [1.24, trim, 0],
    [1.13, azure, 0.016],
    [0.94, dark, 0.032],
  ]) {
    const w = r * scale;
    b.box(c, x, y + 0.45 * r, z + offset, 2 * w, 1.35 * r, 0.05);
    for (let a = 0; a < 12; a++) {
      const f = (a * pi) / 12,
        g = ((a + 1) * pi) / 12;
      b.tri(
        c,
        [x, y + r, z + offset + 0.03],
        [x + w * Math.cos(f), y + r + w * Math.sin(f), z + offset + 0.03],
        [x + w * Math.cos(g), y + r + w * Math.sin(g), z + offset + 0.03],
      );
    }
  }
  b.box(oak, x, y + 0.53 * r, z + 0.068, r * 0.068, r * 1.4, 0.035);
}
const plaster = 0xffecc9;
const trims = [0x213f62, 0x356985, 0x952b24, 0xb44c30, 0x872830];

function roof(b, x, y, z, w, d, h, c) {
  for (const side of [-1, 1]) {
    const l = [x - w, y, z + side * d],
      r = [x + w, y, z + side * d],
      a = [x - w, y + h, z],
      m = [x + w, y + h, z];
    b.tri(c, a, l, r);
    b.tri(c, a, r, m);
    b.beam(wood, l, r, 0.11);
    b.tri(
      cream,
      [x + side * w, y, z - d],
      [x + side * w, y, z + d],
      [x + side * w, y + h, z],
    );
    const rows = Math.ceil(w * 11);
    for (let n = 0; n <= rows; n++) {
      const u = x + w * ((2 * n) / rows - 1);
      b.beam(n % 4 === 0 ? oak : c, [u, y, z + side * d], [u, y + h, z], 0.07);
    }
  }
  b.box(c, x, y + h, z, 2 * w + 0.12, 0.14, 0.14);
}
function commandPost(b, civ, team) {
  const trim = trims[civ];
  b.box(cream, 0, 0.14, 0, 5.25, 0.28, 3.98);
  b.box(plaster, 0, 1.08, -0.14, 4.94, 1.9, 3.16);
  b.box(trim, 0, 0.39, -0.14, 5, 0.22, 3.22);
  for (const side of [-1, 1]) {
    for (let j = -2; j <= 2; j++) {
      const x = j * 0.96;
      arch(b, x, 0.35, side === 1 ? 1.45 : -1.84, 0.39);
      b.box(plaster, x - 0.48, 1, side * 1.83, 0.14, 1.9, 0.18);
    }
    for (let z = -1; z <= 1; z++) {
      b.box(dark, side * 2.48, 1.16, z, 0.04, 0.81, 0.45);
      b.box(trim, side * 2.5, 1.55, z, 0.08, 0.13, 0.61);
    }
    b.box(plaster, 2.4, 1, side * 1.83, 0.14, 1.9, 0.18);
    b.box(cream, 0, 1.86, side * 1.83, 5.22, 0.21, 0.23);
    b.box(banners[team], side * 1.44, 1.43, 1.94, 0.39, 0.94, 0.045);
  }
  roof(b, 0, 2, 0, 2.75, 2.13, 0.91, clay);
  b.box(plaster, 0, 2.97, 0, 1.28, 1.75, 1.26);
  for (let i = 0; i < 4; i++) {
    const a = (i * pi) / 2;
    b.box(
      dark,
      0.64 * Math.sin(a),
      3.32,
      0.64 * Math.cos(a),
      0.58,
      0.74,
      0.06,
      0,
      a,
    );
  }
  for (let y of [2.91, 3.8]) b.box(cream, 0, y, 0, 1.49, 0.14, 1.49);
  b.cyl(clay, 0, 4.1, 0, 1.11, 0.59, 0.14, 4);
  b.cyl(gold, 0, 4.51, 0, 0.08, 0.37);
  flag(b, -1.7, 2.59, 0.18, team, 1.07);
}
function house(b, k, civ, team) {
  const big = k === 7,
    w = big ? 1.72 : 1.13,
    d = big ? 1.34 : 0.98;
  if (k === 8) {
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        b.beam(wood, [s * 0.73, 0, t * 0.73], [s * 0.55, 3.9, t * 0.55], 0.15);
        b.beam(
          oak,
          [s * 0.68, 0.48, t * 0.68],
          [-s * 0.59, 2.62, t * 0.59],
          0.093,
        );
        b.beam(
          wood,
          [s * 0.68, 0.48, t * 0.68],
          [s * 0.59, 2.62, -t * 0.59],
          0.093,
        );
      }
      b.box(oak, 0, 3.12, s * 0.64, 1.43, 0.28, 0.1);
      b.box(wood, s * 0.64, 3.12, 0, 0.1, 0.28, 1.43);
    }
    b.box(wood, 0, 2.72, 0, 1.72, 0.19, 1.72);
    roof(b, 0, 3.83, 0, 1, 1, 0.62, 0xc79955);
    flag(b, 0.55, 4, 0, team, 0.8);
    return;
  }
  const h = big ? 1.63 : 1.28;
  b.box(big ? plaster : cream, 0, h / 2, -0.12, w * 1.91, h, d * 1.56);
  b.box(trims[civ], 0, 0.16, -0.12, w * 1.93, 0.19, d * 1.58);
  for (let i = big ? -1 : 0; i <= (big ? 1 : 0); i++) {
    b.box(
      wood,
      i * 1.04,
      h * 0.39,
      d * 0.78 - 0.11,
      big ? 0.84 : 0.54,
      h * 0.78,
      0.065,
    );
    b.box(
      dark,
      i * 1.04,
      h * 0.42,
      d * 0.78 - 0.07,
      big ? 0.69 : 0.38,
      h * 0.61,
      0.02,
    );
  }
  for (let s of [-1, 1]) {
    b.cyl(wood, s * w * 0.86, h * 0.5, d, 0.074, h);
    b.box(dark, s * w * 0.963, 0.86, 0, 0.04, 0.46, 0.49);
    if (big) {
      b.box(oak, s * 1.31, 0.48, d + 0.25, 0.82, 0.08, 0.07);
      for (let x of [0.91, 1.65])
        b.cyl(wood, s * x, 0.32, d + 0.25, 0.06, 0.64);
    } else b.box(wood, s * 0.71, 0.76, d * 0.78 - 0.1, 0.32, 0.41, 0.09);
  }
  roof(
    b,
    0,
    h,
    0,
    w + 0.12,
    d + 0.19,
    0.73,
    !big || civ === 4 ? 0xbb853d : clay,
  );
  if (big) flag(b, 0.82, h + 0.47, 0, team, 0.87);
  else b.box(cream, -0.63, 1.63, -0.44, 0.32, 1.16, 0.33);
  for (let i = 0; i < 2; i++) {
    const x = -w + i * 0.3;
    b.cyl(oak, x, 0.21, d + 0.48, 0.16, 0.41, 0.92);
    b.cyl(dark, x, 0.35, d + 0.48, 0.16, 0.036);
  }
}
export function tree(b, x, y, z, s, kind = 1) {
  b.cyl(wood, x, y + s * 0.68, z, 0.14 * s, s * 1.37, 0.62, 6);
  if (kind === 0) {
    b.oval(0x2d5530, x, y + s * 1.57, z, 0.41 * s, s * 1.48, 0.46 * s);
    b.oval(0x44632b, x + 0.08, y + s * 2.15, z, 0.31 * s, s * 1.23, 0.33 * s);
  } else if (kind === 2) {
    for (let i = 0; i < 3; i++) {
      b.cyl(
        0x264944,
        x,
        y + (1.04 + i * 0.62) * s,
        z,
        (1 - i * 0.17) * s,
        s * 1.72,
        0,
        8,
      );
      b.cyl(
        0x54672c,
        x,
        y + (1.21 + i * 0.62) * s,
        z,
        (0.88 - i * 0.14) * s,
        s * 1.53,
        0,
        8,
      );
    }
  } else
    for (let i = 0; i < 8; i++) {
      const f = i * 2.39;
      b.part(
        rock,
        [0x47692d, 0x6a8b30, 0x859c38, 0x92ac45][i >> 1],
        x + Math.cos(f) * s * 0.57,
        y + s * (1.31 + i * 0.113),
        z + Math.sin(f) * s * 0.54,
        0.76 * s,
        0.72 * s,
        0.78 * s,
        f,
        f,
      );
    }
}
function resource(b, k, map) {
  if (k === 9) {
    b.box(0x825026, 0, 0.054, 0, 3.25, 0.12, 2.8);
    for (let j = 0; j < 9; j++)
      for (let i = 0; i < 27; i++) {
        let x = i * 0.115 - 1.49,
          z = j * 0.3 - 1.2,
          h = 0.29 + b.rand() * 0.32;
        b.box(
          i % 2 ? 0xe59a26 : 0xfbc244,
          x,
          h * 0.5,
          z,
          0.084,
          h,
          0.18,
          0,
          0,
          0.12,
        );
        b.oval(0xffda65, x - 0.04, h, z, 0.064, 0.125, 0.094);
      }
    for (const s of [-1, 1]) {
      for (let i = -2; i <= 2; i++)
        b.box(wood, i * 0.8, 0.25, s * 1.43, 0.074, 0.54, 0.083);
      b.box(oak, 0, 0.31, s * 1.43, 3.43, 0.09, 0.08);
    }
  } else if (k === 11) {
    for (let a = 0; a < 5; a++) {
      const x = Math.cos(a * 2.4) * 1.13,
        z = Math.sin(a * 2.4) * 1.14,
        s = 0.78 + b.rand() * 0.49;
      tree(b, x, 0, z, s, map === 0 && a < 3 ? 0 : 1);
    }
    for (let i = 0; i < 4; i++)
      b.cyl(oak, -0.37 + i * 0.28, 0.14, 1.42, 0.15, 1.05, 1, 8, pi / 2);
  } else if (k === 10) {
    for (let i = 0; i < 10; i++) {
      const x = Math.sin(i * 2.4) * 0.95,
        z = Math.cos(i * 2.4) * 0.94;
      b.oval(i % 2 ? 0x648326 : 0x426423, x, 0.48, z, 0.71, 0.64, 0.76);
      for (let j = 0; j < 5; j++)
        b.oval(
          0xed3914,
          x + Math.sin(j) * 0.42,
          0.91,
          z + Math.cos(j) * 0.43,
          0.12,
          0.12,
          0.12,
        );
    }
  } else
    for (let i = 0; i < 27; i++) {
      const f = i * 2.4,
        r = b.rand() * 1.34,
        s = 0.28 + b.rand() * 0.56;
      const c =
        k === 12
          ? [0xffbf22, 0xbb6a14, 0xffdb55, 0x765040]
          : [0x979594, 0xbfb8a9, 0x7d7772, 0x666569];
      b.part(
        rock,
        c[i % 4],
        Math.sin(f) * r,
        0.24 + (1.4 - r) * 0.44,
        Math.cos(f) * r,
        s,
        s * 0.97,
        s * 0.82,
        f,
        0.4,
      );
    }
}
function soldier(b, k, team, civ) {
  const c = banners[team],
    skin = 0xc58356,
    steel = 0x94a7ae,
    mount = k === 4,
    worker = k === 1,
    fusilier = k === 3;
  const y = mount ? 0.68 : 0;
  if (mount) {
    b.oval(oak, 0, 0.75, 0, 0.34, 0.39, 0.79);
    b.oval(wood, 0, 1, 0.51, 0.22, 0.5, 0.24, -0.4);
    b.oval(oak, 0, 1.3, 0.73, 0.19, 0.22, 0.37, 0.45);
    b.box(c, 0, 1.04, 0, 0.65, 0.16, 0.68);
    for (let s of [-1, 1])
      for (let f of [-1, 1])
        b.cyl(wood, s * 0.17, 0.36, f * 0.42, 0.084, 0.7, 0.8, 6);
  }
  for (let s of [-1, 1]) {
    b.cyl(dark, s * 0.106, y + 0.23, 0, 0.085, 0.45, 1, 7);
    b.cyl(wood, s * 0.11, y + 0.085, 0.04, 0.099, 0.15);
    b.beam(
      worker ? skin : c,
      [s * 0.22, y + 0.78, 0],
      [s * 0.31, y + 0.51, 0.16],
      0.136,
    );
  }
  const coat = worker ? ivory : trims[civ];
  b.cyl(coat, 0, y + 0.49, 0, 0.24, 0.39, 0.81, 9);
  b.cyl(c, 0, y + 0.73, 0, 0.246, 0.32, 0.97, 9);
  if (!worker && !fusilier) {
    b.cyl(coat, 0, y + 0.66, -0.02, 0.37, 0.45, 0.5, 9);
    b.cyl(c, 0, y + 0.51, -0.02, 0.35, 0.08, 0.94, 9);
  }
  b.cyl(wood, 0, y + 0.54, 0, 0.241, 0.077);
  b.oval(skin, 0, y + 0.98, 0, 0.176, 0.21, 0.176);
  b.oval(wood, 0, y + 0.932, 0.105, 0.147, 0.084, 0.093);
  b.cyl(coat, 0, y + 0.84, 0, 0.214, 0.08);
  const cap = worker ? 0xc19454 : dark;
  b.cyl(
    cap,
    0,
    y + 1.174,
    0,
    0.182,
    fusilier ? 0.36 : 0.225,
    fusilier ? 1.15 : 0.86,
    10,
  );
  b.cyl(cap, 0, y + 1.094, 0, fusilier ? 0.22 : 0.334, 0.047, 1, 12);
  b.cyl(c, 0, y + 1.14, 0, 0.194, 0.063);
  if (fusilier) {
    b.oval(gold, 0, y + 1.24, 0.194, 0.046, 0.069, 0.025);
    b.beam(wood, [-0.22, y + 0.56, 0.15], [0.39, y + 0.78, 0.72], 0.095);
    b.beam(steel, [0.34, y + 0.76, 0.67], [0.8, y + 0.93, 1.1], 0.058);
    b.beam(cream, [-0.18, y + 0.8, 0.21], [0.13, y + 0.55, 0.22], 0.049);
  } else if (mount) {
    b.beam(steel, [0.29, y + 0.56, 0.21], [0.47, y + 1.13, 0.72], 0.058);
    b.oval(gold, 0.31, y + 0.61, 0.26, 0.092, 0.084, 0.05);
  } else if (!worker) {
    b.cyl(wood, 0.326, y + 0.87, 0.21, 0.031, 1.62, 1, 6, 0.16);
    b.cyl(steel, 0.326, y + 1.74, 0.355, 0.072, 0.247, 0, 6, 0.16);
    b.box(c, 0.416, y + 1.5, 0.315, 0.24, 0.18, 0.04);
  } else {
    b.box(wood, 0.32, 0.73, 0.17, 0.047, 0.89, 0.047);
    b.box(steel, 0.37, 1.14, 0.17, 0.27, 0.146, 0.069);
  }
}
export function model(k, civ, team, map, seed) {
  const b = new Batch(seed);
  if (k <= 4) soldier(b, k, team, civ);
  else if (k === 5) commandPost(b, civ, team);
  else if (k < 9) house(b, k, civ, team);
  else resource(b, k, map);
  return b.mesh();
}
