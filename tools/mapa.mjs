// Draws the campaign map and its table of cells from Natural Earth (public domain).
//   node tools/mapa.mjs <directory with the geojson files and the two rasters>
import sharp from "sharp";
import { readFileSync, writeFileSync } from "node:fs";
const dir = process.argv[2],
  COLS = 228,
  ROWS = 248,
  WEST = -74.6,
  NORTH = -14.2,
  DLON = 0.125,
  DLAT = 0.11,
  PX = 9,
  BRUSH = 36, // the painting blends woods over four cells
  W = COLS * PX,
  H = ROWS * PX;
const json = (name) => JSON.parse(readFileSync(`${dir}/${name}.json`)).features;
const X = (lon) => ((lon - WEST) / DLON) * PX,
  Y = (lat) => ((NORTH - lat) / DLAT) * PX;
const rings = ({ type, coordinates: c }) =>
  type === "Polygon" ? [c] : type === "MultiPolygon" ? c : [];
const boxes = new WeakMap();
const box = (polygon) => {
  if (!boxes.has(polygon)) {
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of polygon[0]) {
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
    boxes.set(polygon, b);
  }
  return boxes.get(polygon);
};
const inside = (polygons, x, y) =>
  polygons.some((polygon) => {
    const [west, south, east, north] = box(polygon);
    if (x < west || x > east || y < south || y > north) return false;
    let hit = false;
    for (const ring of polygon)
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [a, b] = ring[i],
          [c, d] = ring[j];
        if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a)
          hit = !hit;
      }
    return hit;
  });
const path = (points) =>
  points
    .map(
      ([a, b], i) => (i ? "L" : "M") + X(a).toFixed(1) + " " + Y(b).toFixed(1),
    )
    .join("");
// The old viceroyalty, Chile and the Empire of Brazil, by modern division.
const PROVINCE = {
  Argentina: {
    "Buenos Aires": 1,
    "Ciudad de Buenos Aires": 1,
    "Santa Fe": 2,
    "Entre Ríos": 3,
    Corrientes: 4,
    Misiones: 4,
    Córdoba: 5,
    "Santiago del Estero": 6,
    Tucumán: 7,
    Salta: 8,
    Jujuy: 8,
    Catamarca: 9,
    "La Rioja": 10,
    "San Juan": 11,
    Mendoza: 12,
    "San Luis": 13,
    Chaco: 30,
    Formosa: 30,
    "La Pampa": 31,
    Neuquén: 31,
    "Río Negro": 31,
    Chubut: 31,
  },
  Uruguay: 14,
  Paraguay: {
    "Alto Paraguay": 30,
    Boquerón: 30,
    "Presidente Hayes": 30,
    other: 15,
  },
  Bolivia: {
    "La Paz": 16,
    Oruro: 16,
    Pando: 16,
    Cochabamba: 17,
    Chuquisaca: 18,
    Tarija: 18,
    Potosí: 19,
    other: 20,
  },
  Chile: (lat) => (lat > -32 ? 21 : lat > -35.4 ? 22 : lat > -37.6 ? 23 : 31),
  Brazil: {
    "Rio Grande do Sul": 24,
    "Santa Catarina": 25,
    Paraná: 25,
    "São Paulo": 25,
    "Mato Grosso": 26,
    "Mato Grosso do Sul": 26,
    other: 0,
  },
};
const states = json("ne_10m_admin_1_states_provinces")
  .filter((f) => PROVINCE[f.properties.admin])
  .map((f) => {
    const rule = PROVINCE[f.properties.admin];
    return [
      typeof rule === "object"
        ? (rule[f.properties.name] ?? rule.other ?? 0)
        : rule,
      rings(f.geometry),
      f.properties.name,
      f.properties.admin,
    ];
  });
const missing = states
  .filter(([p, , , admin]) => !p && admin === "Argentina")
  .map((s) => s[2]);
const land = json("ne_10m_land").flatMap((f) => rings(f.geometry));
const near = (points) =>
  points.some(
    ([a, b]) =>
      a > WEST - 1 && a < WEST + 30 && b < NORTH + 1 && b > NORTH - 29,
  );
const rivers = json("ne_10m_rivers_lake_centerlines")
  .filter((f) => f.geometry)
  .flatMap((f) =>
    (f.geometry.type === "LineString"
      ? [f.geometry.coordinates]
      : f.geometry.coordinates
    ).map((line) => ({ line, rank: f.properties.scalerank })),
  )
  .filter((r) => near(r.line));
const lakes = json("ne_10m_lakes")
  .filter((f) => f.geometry && f.properties.featurecla !== "Reservoir")
  .flatMap((f) => rings(f.geometry))
  .filter((p) => near(p[0]));

// Relief of every cell, from the shaded raster: 60 pixels per degree.
const crop = (file, ppd) =>
  sharp(file, { limitInputPixels: false }).extract({
    left: Math.round((WEST + 180) * ppd),
    top: Math.round((90 - NORTH) * ppd),
    width: Math.round(COLS * DLON * ppd),
    height: Math.round(ROWS * DLAT * ppd),
  });
const relief = await crop(`${dir}/sr/SR_HR.tif`, 60)
  .greyscale()
  .resize(W, H, { kernel: "cubic", fit: "fill" })
  .raw()
  .toBuffer();
const natural = await crop(`${dir}/ne1/NE1_50M_SR_W/NE1_50M_SR_W.tif`, 30)
  .removeAlpha()
  .resize(W, H, { kernel: "cubic", fit: "fill" })
  .blur(9)
  .raw()
  .toBuffer();
const hash = (n) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y),
    s = (t) => t * t * (3 - 2 * t),
    u = s(x - i),
    v = s(y - j),
    n = (a, b) => hash(a * 57 + b * 113);
  return (
    (n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) +
    (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v
  );
};
const rough = (c, r) => {
  let sum = 0,
    sq = 0,
    n = 0;
  for (let y = r * PX; y < (r + 1) * PX; y++)
    for (let x = c * PX; x < (c + 1) * PX; x++) {
      const v = relief[y * W + x];
      sum += v;
      sq += v * v;
      n++;
    }
  return Math.sqrt(sq / n - (sum / n) ** 2);
};
const wet = new Set();
for (const { line, rank } of rivers)
  if (rank <= 6)
    for (let i = 1; i < line.length; i++)
      for (let t = 0; t <= 1; t += 0.1) {
        const a = line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t,
          b = line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t;
        wet.add(
          Math.floor((a - WEST) / DLON) + "," + Math.floor((NORTH - b) / DLAT),
        );
      }
// Woodland share by province, for cells that are neither rough nor on a river.
const WOODS = [
  0, 0.04, 0.2, 0.5, 0.5, 0.2, 0.75, 0.6, 0.55, 0.3, 0.25, 0.08, 0.08, 0.25,
  0.12, 0.8, 0.1, 0.4, 0.5, 0.05, 0.85, 0, 0.15, 0.6, 0.35, 0.85, 0.7, 0, 0, 0,
  0.85, 0.15,
];
// Lines of 1829. Beyond them the land belongs to indigenous nations.
function frontier(p, lon, lat) {
  if (typeof p === "function") p = p(lat);
  if (p === 1 && (lat < -37.6 || (lon < -61.6 && lat < -35.2))) return 31;
  if (p === 13 && lat < -34.6) return 31;
  if (p === 5 && lat < -34.4) return 31;
  if (p === 12 && lat < -35.6) return 31;
  if (p === 2 && lat > -29.6) return 30;
  if (p === 8 && lon > -63.4) return 30;
  if ((p === 18 || p === 20) && lat < -18.6 && lon > -63) return 30;
  return p;
}
const cells = [];
for (let r = 0; r < ROWS; r++)
  for (let c = 0; c < COLS; c++) {
    const lon = WEST + (c + 0.5) * DLON,
      lat = NORTH - (r + 0.5) * DLAT;
    const p = frontier(
      states.find(([, polygons]) => inside(polygons, lon, lat))?.[0] ?? 0,
      lon,
      lat,
    );
    let terrain = 0;
    if (p) {
      if (rough(c, r) > 11) terrain = 2;
      else if (wet.has(c + "," + r)) terrain = 3;
      else if (noise(c * 0.0775 + 5, r * 0.0775 + 9) < WOODS[p] * 0.75 + 0.1)
        terrain = 1;
    }
    cells.push(p + terrain * 32);
  }
// The historic city of each province always stands on a cell of its own.
const CITY = [
  [1, "Buenos Aires", -58.45, -34.62],
  [2, "Santa Fe", -60.75, -31.62],
  [3, "Paraná", -60.3, -31.78],
  [4, "Corrientes", -58.75, -27.55],
  [5, "Córdoba", -64.18, -31.42],
  [6, "Santiago del Estero", -64.26, -27.79],
  [7, "Tucumán", -65.21, -26.82],
  [8, "Salta", -65.41, -24.79],
  [9, "Catamarca", -65.78, -28.47],
  [10, "La Rioja", -66.85, -29.41],
  [11, "San Juan", -68.53, -31.54],
  [12, "Mendoza", -68.84, -32.89],
  [13, "San Luis", -66.33, -33.3],
  [14, "Montevideo", -56.17, -34.7],
  [15, "Asunción", -57.4, -25.35],
  [16, "La Paz", -68.13, -16.5],
  [17, "Cochabamba", -66.16, -17.39],
  [18, "Chuquisaca", -65.26, -19.04],
  [19, "Potosí", -65.95, -19.7],
  [20, "Santa Cruz", -63.18, -17.78],
  [21, "La Serena", -71.05, -29.9],
  [22, "Santiago de Chile", -70.65, -33.45],
  [23, "Concepción", -72.75, -36.8],
  [24, "Porto Alegre", -51.2, -30.03],
  [25, "São Paulo", -46.85, -23.55],
  [26, "Cuiabá", -56.1, -15.6],
  // Other cities, past the one that heads each province.
  [8, "Jujuy", -65.3, -24.19],
  [18, "Tarija", -64.73, -21.53],
  [16, "Oruro", -67.1, -17.97],
  [14, "Colonia del Sacramento", -57.85, -34.35],
  [22, "Valparaíso", -71.45, -33.05],
  [3, "Concepción del Uruguay", -58.24, -32.48],
  [5, "Río Cuarto", -64.35, -33.13],
  [15, "Villa Rica", -56.45, -25.75],
  [21, "Copiapó", -70.35, -27.37],
  [24, "Rio Grande", -52.2, -32.0],
];
const cities = CITY.map(([p, name, lon, lat]) => {
  const c = Math.floor((lon - WEST) / DLON),
    r = Math.floor((NORTH - lat) / DLAT),
    i = r * COLS + c;
  if (cells[i] % 32 !== p) {
    console.log("moved to its province:", name, cells[i] % 32);
    cells[i] = p + 32 * (cells[i] >> 5);
  }
  return [c, r];
});
writeFileSync(
  "simulation/country.blood",
  `/// The lands of the old viceroyalty around 1829, one byte per cell of about 12 km.
/// Low five bits: province 1..23, Empire of Brazil 24..26, 30 Gran Chaco,
/// 31 Tierra Adentro, 0 elsewhere.
/// High bits: 0 pampa, 1 woodland, 2 sierra, 3 river bank.
/// Written by tools/mapa.mjs from Natural Earth data. Do not edit by hand.
namespace dominios

const COLS: u64 = ${COLS}
const ROWS: u64 = ${ROWS}
const COUNTRY: [u8; ${cells.length}] = [
${Array.from(
  { length: ROWS },
  (_, r) =>
    "    " +
    cells
      .slice(r * COLS, r * COLS + COLS)
      .map((v) => v + "u8")
      .join(","),
).join(",\n")}
]
/// Column and row of each city. The first 26 head the province of their number.
const CITY_X: [u8; ${CITY.length}] = [${cities.map((c) => c[0] + "u8").join(",")}]
const CITY_Y: [u8; ${CITY.length}] = [${cities.map((c) => c[1] + "u8").join(",")}]
`,
);
const counts = {};
for (const v of cells) counts[v % 32] = (counts[v % 32] ?? 0) + 1;
console.log("unassigned", missing, "cells", counts, "cities", cities.join(" "));

// Painting: natural colour, shaded relief, woods, water and faint borders.
const mask = async (body, blur = 0.3) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/>${body}</svg>`,
    ),
  )
    .blur(blur)
    .greyscale()
    .raw()
    .toBuffer();
const shape = (polygons, fill = "#fff") =>
  polygons
    .filter((p) => near(p[0]) || p[0].length > 5000)
    .map(
      (p) =>
        `<path fill="${fill}" fill-rule="evenodd" d="${p
          .map(
            (ring) =>
              path(
                ring.filter(
                  ([a, b], i) =>
                    i %
                      (a > WEST - 2 && a < WEST + 31 && b > NORTH - 30
                        ? 1
                        : 40) ===
                    0,
                ),
              ) + "Z",
          )
          .join("")}"/>`,
    )
    .join("");
const [ground, shore, water, home, owner] = await Promise.all([
  mask(shape(land) + shape(lakes, "#000")),
  mask(shape(land) + shape(lakes, "#000"), 14),
  mask(
    rivers
      .map(
        ({ line, rank }) =>
          `<path fill="none" stroke="#fff" stroke-linejoin="round" stroke-linecap="round" stroke-opacity="${rank <= 4 ? 1 : 0.8}" stroke-width="${rank <= 3 ? 7 : rank <= 5 ? 4 : rank <= 7 ? 2.4 : 1.5}" d="${path(line)}"/>`,
      )
      .join(""),
    0.6,
  ),
  mask(
    states
      .filter(([p]) => p)
      .map(([, p]) => shape(p))
      .join(""),
    5,
  ),
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" width="${W}" height="${H}"><rect width="100%" height="100%"/>${states
        .map(([, polygons], i) =>
          shape(polygons, `rgb(${i + 1},${i + 1},${i + 1})`),
        )
        .join("")}</svg>`,
    ),
  )
    .removeAlpha()
    .extractChannel(0)
    .raw()
    .toBuffer(),
]);
// Dashed line wherever two provinces of the game meet.
const region = new Uint8Array(W * H),
  edge = Buffer.alloc(W * H);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const state = states[owner[y * W + x] - 1];
    if (state)
      region[y * W + x] = frontier(
        state[0],
        WEST + (x / PX) * DLON,
        NORTH - (y / PX) * DLAT,
      );
  }
for (let y = 1; y < H - 1; y++)
  for (let x = 1; x < W - 1; x++) {
    const i = y * W + x,
      a = region[i];
    if (a && [1, W].some((d) => region[i + d] && region[i + d] !== a))
      if ((x + y) % 16 < 10 || (x - y + W) % 16 < 3)
        for (const d of [0, 1, W, W + 1]) edge[i + d] = 255;
  }
const border = await sharp(edge, { raw: { width: W, height: H, channels: 1 } })
  .blur(0.7)
  .extractChannel(0)
  .raw()
  .toBuffer();
const out = Buffer.alloc(W * H * 3),
  lerp = (a, b, t) => a + (b - a) * t,
  unit = (v) => Math.max(0, Math.min(1, v));
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const i = y * W + x,
      c = Math.floor(x / BRUSH),
      r = Math.floor(y / BRUSH);
    const grain =
      noise(x * 0.21, y * 0.21) * 0.5 +
      noise(x * 0.06 + 9, y * 0.06) * 0.8 +
      noise(x * 0.6, y * 0.6 + 7) * 0.35;
    const shade = unit((relief[i] - 90) / 130);
    let col = [natural[i * 3], natural[i * 3 + 1], natural[i * 3 + 2]];
    // Greener east and drier west than the source, with a little grain.
    const grey = (col[0] + col[1] + col[2]) / 3;
    col = [
      lerp(grey, col[0], 1.05) * 0.5,
      lerp(grey, col[1], 0.95) * 0.485,
      lerp(grey, col[2], 1.05) * 0.4,
    ];
    let wood = 0,
      total = 0;
    const wx = x / BRUSH + (noise(x * 0.02, y * 0.02) - 0.5) * 2.2,
      wy = y / BRUSH + (noise(x * 0.02 + 30, y * 0.02) - 0.5) * 2.2;
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const a = c + dx,
          b = r + dy;
        if (a < 0 || b < 0 || a >= COLS / 4 || b >= ROWS / 4) continue;
        const k = Math.max(0, 2 - Math.hypot(wx - a - 0.5, wy - b - 0.5));
        total += k;
        if (cells[(b * 4 + 2) * COLS + a * 4 + 2] >> 5 === 1) wood += k;
      }
    wood = unit((wood / total - 0.42 + (grain - 0.8) * 0.85) * 2.1);
    const canopy = 0.72 + noise(x * 0.38, y * 0.44) * 0.62;
    col = [
      lerp(col[0], 54 * canopy, wood * 0.8),
      lerp(col[1], 66 * canopy, wood * 0.8),
      lerp(col[2], 34 * canopy, wood * 0.8),
    ];
    const light = lerp(0.42, 1.32, shade) * (0.86 + grain * 0.18);
    col = col.map((v) => v * light);
    const river = water[i] / 255;
    col = [
      lerp(col[0], 74, river),
      lerp(col[1], 82, river),
      lerp(col[2], 74, river),
    ];
    const dry = ground[i] / 255,
      deep = unit(1 - shore[i] / 200);
    const sea = [
      lerp(96, 38, deep) + grain * 5,
      lerp(92, 52, deep) + grain * 5,
      lerp(74, 58, deep) + grain * 5,
    ];
    const own = home[i] / 255,
      line = (border[i] / 255) * 0.75;
    for (let k = 0; k < 3; k++) {
      let v = lerp(sea[k], col[k], dry);
      const m = (sea[0] + sea[1] + sea[2]) / 3;
      // Neighbouring countries fall back into shadow.
      v = lerp(lerp(v, m, 0.45) * lerp(1, 0.5, dry), v, Math.max(own, 1 - dry));
      out[i * 3 + k] = Math.max(
        0,
        Math.min(255, lerp(v, [30, 22, 16][k], line * dry)),
      );
    }
  }
await sharp(out, { raw: { width: W, height: H, channels: 3 } })
  .webp({ quality: 74, effort: 6 })
  .toFile("art/mapa.webp");
