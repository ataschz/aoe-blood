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
  teal = 0x038e96,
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
function dome(b, x, y, z, r, c, flat = false) {
  const h = flat ? 0.72 : 1.12;
  const rings = [
    [0.88, 0],
    [1, 0.23],
    [0.98, 0.49],
    [0.84, 0.71],
    [0.52, 0.93],
    [0.25, 1.04],
    [0.04, 1.19],
  ];
  for (let i = 1; i < rings.length; i++) {
    const [a, u] = rings[i - 1],
      [d, v] = rings[i];
    b.cyl(
      c,
      x,
      y + ((u + v) * r * h) / 2,
      z,
      r * a,
      (v - u) * r * h,
      d / a,
      24,
    );
    for (let n = 0; n < 12; n++) {
      const f = (n * pi) / 6,
        dx = Math.sin(f) * r,
        dz = Math.cos(f) * r;
      b.beam(
        i === 1 ? gold : trim,
        [x + a * dx, y + u * r * h, z + a * dz],
        [x + d * dx, y + v * r * h, z + d * dz],
        0.018 * r,
      );
    }
  }
  b.cyl(gold, x, y + 1.2 * r * h, z, 0.115 * r, 0.27 * r, 0.28);
  b.oval(gold, x, y + 1.37 * r * h, z, 0.084 * r, 0.095 * r, 0.084 * r);
  b.cyl(trim, x, y + 1.52 * r * h, z, 0.048 * r, 0.25 * r, 0);
}
function tower(b, x, z, h, c) {
  b.cyl(cream, x, h * 0.45, z, 0.34, h * 0.9, 0.71, 12);
  for (const [f, r, d, color] of [
    [0.08, 0.38, 0.38, ivory],
    [0.47, 0.31, 0.16, c],
    [0.52, 0.31, 0.06, trim],
    [0.74, 0.34, 0.12, azure],
    [0.79, 0.44, 0.17, cream],
    [0.81, 0.46, 0.075, trim],
    [0.91, 0.22, 0.85, ivory],
    [1, 0.29, 0.12, c],
  ])
    b.cyl(color, x, f * h, z, r, d, 1, 12);
  for (let i = 0; i < 8; i++)
    b.cyl(
      dark,
      x + 0.21 * Math.sin((i * pi) / 4),
      h * 0.91,
      z + 0.21 * Math.cos((i * pi) / 4),
      0.043,
      0.39,
    );
  dome(b, x, h * 1.02, z, 0.29, c);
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
function roof(b, x, y, z, w, d, h, c, style) {
  const asian = style === 2;
  for (let side of [-1, 1]) {
    const l = [x - w, y, z + side * d],
      r = [x + w, y, z + side * d],
      a = [x - w * (asian ? 0.65 : 1), y + h, z],
      m = [x + w * (asian ? 0.65 : 1), y + h, z];
    b.tri(c, a, l, r);
    b.tri(c, a, r, m);
    b.beam(asian ? gold : wood, l, r, 0.115);
    if (asian) {
      b.tri(
        c,
        [x + side * w, y, z - d],
        [x + side * w, y, z + d],
        [x + side * w * 0.65, y + h, z],
      );
      for (const f of [-1, 1])
        b.beam(
          gold,
          [x + f * w, y, z + side * d],
          [x + f * (w + 0.18), y + 0.24, z + side * (d + 0.1)],
          0.1,
        );
    } else
      b.tri(
        oak,
        [x + side * w, y, z - d],
        [x + side * w, y, z + d],
        [x + side * w, y + h, z],
      );
    for (let n = 0; n <= 12; n++) {
      const t = n / 6 - 1;
      b.beam(
        n % 3 === 0 ? wood : c,
        [x + t * w, y, z + side * d],
        [x + t * w * (asian ? 0.65 : 1), y + h, z],
        0.05,
      );
    }
  }
  b.box(
    asian ? gold : wood,
    x,
    y + h,
    z,
    2 * w * (asian ? 0.7 : 1),
    0.115,
    0.125,
  );
}
function palace(b, civ, team) {
  const c = [teal, 0x446685, 0xba3a21, 0x96432f, wood][civ],
    wall = [ivory, 0xe6d6b8, 0xa83124, 0xcc7651, oak][civ];
  for (let i = 0; i < 3; i++)
    b.box(
      i === 2 ? ivory : cream,
      0,
      0.1 + i * 0.14,
      0,
      5.25 - 0.23 * i,
      0.21,
      4.42 - 0.23 * i,
    );
  for (let i = 0; i < 4; i++)
    b.box(
      ivory,
      0,
      0.06 + i * 0.098,
      2.52 - i * 0.18,
      2.2 - i * 0.09,
      0.13,
      0.24,
    );
  b.box(wall, 0, 1.13, 0, 4.6, 1.48, 3.8);
  for (const y of [0.51, 1.68, 1.88])
    b.box(y === 1.68 ? c : cream, 0, y, 0, 4.75, 0.14, 3.92);
  for (let i = -3; i <= 3; i++) arch(b, i * 0.65, 0.75, 1.926, 0.205);
  for (const s of [-1, 1]) {
    for (let n = -2; n <= 2; n++) {
      b.box(dark, s * 2.31, 1.11, n * 0.69, 0.065, 0.63, 0.32);
      b.box(cream, s * 2.35, 0.76, n * 0.69, 0.1, 0.11, 0.44);
    }
    for (const z of [-1.64, 1.64]) {
      const x = s * 2.03;
      if ((civ < 2 && z < 0) || civ === 1) {
        tower(b, x, z, civ === 1 ? 4.05 : 4.78, c);
        continue;
      }
      b.box(wall, x, 1.42, z, 0.88, 2.04, 0.89);
      b.box(c, x, 2.26, z, 0.96, 0.2, 0.96);
      b.box(cream, x, 2.44, z, 1, 0.14, 1);
      arch(b, x, 1.42, z + 0.45, 0.235);
      if (civ === 2 || civ === 4)
        roof(b, x, 2.5, z, 0.66, 0.68, 0.62, civ === 2 ? gold : dark, civ);
      else dome(b, x, 2.5, z, 0.45, c, civ === 3);
    }
    b.box(banners[team], s * 1.29, 1.56, 2.006, 0.4, 1.12, 0.038);
    b.box(trim, s * 1.29, 1.57, 2.04, 0.19, 0.19, 0.04, 0, 0, 0.785);
  }
  if (civ === 2 || civ === 4) {
    const tiles = civ === 2 ? 0xe29222 : 0x493733;
    roof(b, 0, 2, 0, 2.59, 2.25, civ === 4 ? 2.36 : 1.14, tiles, civ);
    if (civ === 2) {
      b.box(c, 0, 3.21, 0, 2.78, 1.23, 1.88);
      for (let i = -2; i <= 2; i++)
        b.box(trim, i * 0.53, 3.39, 0.96, 0.11, 0.67, 0.09);
      roof(b, 0, 3.8, 0, 1.96, 1.44, 0.95, tiles, civ);
    }
  } else {
    b.box(wall, 0, 2.32, -0.23, 3.01, 0.94, 2.83);
    b.box(c, 0, 2.79, -0.23, 3.1, 0.19, 2.93);
    b.cyl(cream, 0, 3.07, -0.23, 1.42, 0.51, 1, 24);
    for (let i = 0; i < 24; i++) {
      const f = (i * pi) / 12;
      b.box(
        i % 2 ? azure : c,
        1.41 * Math.sin(f),
        3.08,
        -0.23 + 1.41 * Math.cos(f),
        0.17,
        0.33,
        0.06,
        0,
        f,
      );
    }
    b.cyl(gold, 0, 3.34, -0.23, 1.52, 0.12, 1, 24);
    dome(b, 0, 3.37, -0.23, 1.5, civ === 3 ? 0x725e54 : c, civ !== 0);
  }
  b.box(cream, 0, 1.62, 1.93, 1.95, 2.44, 0.58);
  b.box(c, 0, 1.61, 2.235, 1.77, 2.35, 0.05);
  b.box(trim, 0, 2.85, 1.96, 2.11, 0.12, 0.74);
  arch(b, 0, 0.56, 2.28, 0.65);
  for (let i = -3; i <= 3; i++)
    b.box(trim, i * 0.22, 2.63, 2.28, 0.11, 0.11, 0.06, 0, 0, 0.785);
  flag(b, -2.14, 2.37, 1.65, team, 1.22);
}
function house(b, k, civ, team) {
  const tall = k === 8,
    big = k === 7,
    r = tall ? 0.76 : big ? 1.56 : 1.08,
    h = tall ? 3.5 : big ? 1.92 : 1.43;
  const wall = [0xedc892, 0xe9d4b5, 0xd39871, 0xce7f59, 0xab724c][civ];
  b.box(cream, 0, 0.12, 0, 2 * r + 0.14, 0.26, r * 1.72 + 0.18);
  b.box(wall, 0, h / 2, 0, 2 * r, h, r * 1.72);
  for (let s of [-1, 1]) {
    b.box(wood, s * r * 0.91, h * 0.5, r * 0.86, 0.11, h, 0.12);
    b.box(dark, s * r, h * 0.58, 0, 0.07, 0.45, 0.32);
    if (!tall) b.box(dark, s * r * 0.66, h * 0.56, r * 0.861, 0.32, 0.41, 0.05);
  }
  b.box(wood, 0, h - 0.06, 0, r * 2 + 0.16, 0.17, r * 1.72 + 0.15);
  if (!tall) arch(b, 0, 0.21, r * 0.86, big ? 0.54 : 0.36);
  if (civ === 2 || civ === 3 || civ === 4 || (!tall && !big && civ === 1)) {
    roof(
      b,
      0,
      h,
      0,
      r + 0.23,
      r * 0.86 + 0.22,
      civ === 4 ? 1.32 : 0.76,
      civ === 4 ? 0x57433b : clay,
      civ,
    );
  } else {
    b.box(cream, 0, h + 0.1, 0, 2 * r + 0.21, 0.16, r * 1.72 + 0.22);
    for (let s of [-1, 1])
      for (let i = -2; i <= 2; i++) {
        b.box(wall, i * r * 0.45, h + 0.29, s * r * 0.84, r * 0.26, 0.27, 0.21);
        b.box(wall, s * r, h + 0.29, i * r * 0.38, 0.21, 0.27, r * 0.23);
      }
    if (!tall) b.box(wall, -0.33, h + 0.37, -0.13, r * 0.93, 0.64, r);
  }
  if (tall) {
    b.box(cream, 0, h - 0.52, 0, r * 2 + 0.26, 0.12, 1.54);
    for (const s of [-1, 1])
      b.box(dark, s * 0.32, h - 1, 0.66, 0.14, 0.53, 0.06);
  } else if (big) {
    for (let s of [-1, 1]) {
      b.box(banners[team], s * r * 0.69, 1.29, r * 0.9, 0.41, 0.99, 0.08);
      b.box(trim, s * r * 0.69, 1.32, r * 0.94, 0.22, 0.22, 0.06, 0, 0, 0.785);
      for (let i = 0; i < 4; i++)
        b.beam(
          wood,
          [s * (r + 0.18), 0, 0.22 + i * 0.25],
          [s * (r + 0.42), 2, 0.33 + i * 0.25],
          0.055,
        );
    }
  } else {
    for (let i = 0; i < 7; i++)
      b.box(
        i % 2 ? ivory : banners[team],
        (i - 3) * 0.255,
        1.12,
        r * 0.86 + 0.4,
        0.258,
        0.066,
        0.95,
        0.32,
      );
    for (const s of [-1, 1])
      b.cyl(wood, s * 0.83, 0.52, r * 0.86 + 0.81, 0.04, 1.04);
  }
  if (big || tall) flag(b, 0.55 * r, h + 0.22, 0.25, team, 1.11);
  for (let i = 0; i < 3; i++) {
    const x = -r + i * 0.24;
    b.cyl(i === 1 ? clay : oak, x, 0.21, r + 0.36, 0.15, 0.41, 0.92);
    b.cyl(dark, x, 0.35, r + 0.36, 0.154, 0.038);
  }
}
export function palm(b, x, y, z, s) {
  const h = s * 2.55,
    lean = 0.44 * s;
  for (let i = 0; i < 10; i++)
    b.cyl(
      i % 2 ? oak : wood,
      x + (lean * i) / 10,
      y + (h * (i + 0.48)) / 10,
      z,
      0.135 * s,
      h * 0.115,
      0.79,
      7,
      0,
      -0.17,
    );
  for (let i = 0; i < 13; i++) {
    const f = i * 2.4,
      dx = Math.cos(f) * s,
      dz = Math.sin(f) * s,
      L = 0.9 + b.rand() * 0.69,
      drop = i % 2 ? 0.24 : 0.91;
    const p = (u, w) => [
      x + lean + dx * u * L - dz * w,
      y +
        h +
        s * (Math.sin(u * 2.9) * 0.54 - drop * u * u - Math.abs(w) * 0.55),
      z + dz * u * L + dx * w,
    ];
    const c = [0x799439, 0x507830, 0x9ca634, 0x416932, 0x69862c][i % 5];
    for (let j = 0; j < 7; j++) {
      const u = j / 7,
        t = u + 1 / 7,
        w = 0.195 * Math.sin(0.31 + u * 2.6);
      for (let side of [-1, 1]) {
        b.tri(c, p(u, 0), p(t, 0), p(t + 0.06, w * side));
        b.tri(c, p(u, 0), p(t + 0.06, w * side), p(u + 0.07, w * side));
      }
    }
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
        0xe4eef4,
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
      if (map === 0 && a < 3) palm(b, x, 0, z, s);
      else tree(b, x, 0, z, s, map === 2 ? 2 : 1);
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
    archer = k === 3;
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
      worker ? skin : steel,
      [s * 0.22, y + 0.78, 0],
      [s * 0.31, y + 0.51, 0.16],
      0.136,
    );
  }
  b.cyl(c, 0, y + 0.49, 0, 0.26, 0.38, 0.72, 9);
  b.cyl(worker ? ivory : steel, 0, y + 0.72, 0, 0.191, 0.31, 1.22, 8);
  b.cyl(wood, 0, y + 0.58, 0, 0.22, 0.073);
  b.oval(skin, 0, y + 0.98, 0, 0.176, 0.21, 0.176);
  b.oval(wood, 0, y + 0.933, 0.105, 0.15, 0.14, 0.11);
  b.cyl(
    worker ? ivory : archer ? c : steel,
    0,
    y + 1.116,
    0,
    0.208,
    0.22,
    worker ? 0.75 : 0.22,
    9,
  );
  b.cyl(worker ? c : gold, 0, y + 1.026, 0, 0.219, 0.061);
  if (civ === 2) b.cyl(oak, 0, y + 1.16, 0, 0.32, 0.21, 0, 10);
  if (!worker) {
    b.box(c, 0, y + 0.58, -0.2, 0.43, 0.69, 0.085, -0.26);
    if (!archer) {
      b.cyl(c, -0.29, y + 0.56, 0.22, 0.291, 0.09, 1, 12, pi * 0.49);
      b.cyl(trim, -0.29, y + 0.56, 0.275, 0.123, 0.039, 1, 10, pi * 0.49);
      b.cyl(wood, 0.326, y + 0.87, 0.21, 0.031, 1.62, 1, 6, 0.16);
      b.cyl(steel, 0.326, y + 1.74, 0.355, 0.072, 0.247, 0, 6, 0.16);
      b.box(c, 0.416, y + 1.5, 0.315, 0.24, 0.18, 0.04);
    } else {
      b.beam(wood, [-0.3, y + 0.21, 0.26], [-0.3, y + 0.68, 0.49], 0.05);
      b.beam(wood, [-0.3, y + 0.68, 0.49], [-0.3, y + 1.16, 0.26], 0.05);
    }
  } else {
    b.box(wood, 0.32, 0.73, 0.17, 0.047, 0.89, 0.047);
    b.box(steel, 0.37, 1.14, 0.17, 0.27, 0.146, 0.069);
  }
}
export function model(k, civ, team, map, seed) {
  const b = new Batch(seed);
  if (k <= 4) soldier(b, k, team, civ);
  else if (k === 5) palace(b, civ, team);
  else if (k < 9) house(b, k, civ, team);
  else resource(b, k, map);
  return b.mesh();
}
