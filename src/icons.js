import { livery } from "./world.js";
import iconSrc from "../art/iconos.webp";
import maskSrc from "../art/iconos-divisa.webp";
import portraitSrc from "../art/retratos.webp";
import { shore } from "./shore.js";
import { splat, chartCanvas } from "./terrain.js";

const NAMES = [
  "alimento",
  "madera",
  "oro",
  "piedra",
  "peon",
  "lancero",
  "fusilero",
  "jinete",
  "comandancia",
  "casa",
  "cuartel",
  "cuartel_b",
  "mangrullo",
  "granja",
  "frutales",
  "monte",
  "veta",
  "cantera",
  "galpon",
  "pulperia",
  "carreta",
];
export const COLS = 6,
  ROWS = 4;
const KINDS = [
  "",
  "peon",
  "lancero",
  "fusilero",
  "jinete",
  "comandancia",
  "casa",
  "cuartel",
  "mangrullo",
  "granja",
  "frutales",
  "monte",
  "veta",
  "cantera",
  "",
  "galpon",
  "pulperia",
];
const root = document.documentElement.style;
root.setProperty("--retratos", `url("${portraitSrc}")`);
root.setProperty("--iconos", `url("${iconSrc}")`);

// The same renders used on the field, dyed once per faction in play.
const ready = new Set();
// Dyed sheets for whoever paints with them outside the page styles.
export const sheets = [];
let images;
export async function dye(civ) {
  if (ready.has(civ)) return;
  ready.add(civ);
  images ??= Promise.all(
    [iconSrc, maskSrc].map(async (s) =>
      createImageBitmap(await (await fetch(s)).blob()),
    ),
  );
  const [art, mask] = await images;
  const layer = (img) => {
    const c = document.createElement("canvas");
    c.width = art.width;
    c.height = art.height;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0, c.width, c.height);
    return [c, x, x.getImageData(0, 0, c.width, c.height)];
  };
  const [canvas, ctx, data] = layer(art),
    [, , m] = layer(mask);
  const tint = livery[civ].tint,
    coat = [0.62, 0.36, 0.22],
    d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = m.data[i] / 255,
      b = m.data[i + 1] / 255;
    if (a + b < 0.01) continue;
    for (let k = 0; k < 3; k++) {
      d[i + k] *= 1 - a + a * tint[k];
      d[i + k] *= 1 - b + b * coat[k];
    }
  }
  ctx.putImageData(data, 0, 0);
  sheets[civ] = canvas;
  canvas.toBlob((blob) =>
    root.setProperty("--iconos-" + civ, `url("${URL.createObjectURL(blob)}")`),
  );
}
/** Where an icon sits in a sheet: column and row. */
export const spot = (name) => {
  const n = NAMES.indexOf(name);
  return [n % COLS, Math.floor(n / COLS)];
};
export function tile(name, civ = -1) {
  if (typeof name === "number")
    name = name === 7 && civ % 5 > 2 ? "cuartel_b" : KINDS[name];
  const n = NAMES.indexOf(name);
  if (civ >= 0) dye(civ);
  const image =
    civ >= 0 ? `var(--iconos-${civ}, var(--iconos))` : "var(--iconos)";
  return `<i class="tile" style="background-image:${image};background-position:${(100 * (n % COLS)) / (COLS - 1)}% ${(100 * Math.floor(n / COLS)) / (ROWS - 1)}%"></i>`;
}
export const portrait = (n) =>
  `<i class="tile retrato" style="background-position:${(100 * (n % 4)) / 3}% ${n > 3 ? 100 : 0}%"></i>`;

const plans = [];
// Real plan of each battlefield, drawn from the terrain the match will use.
export function plan(map) {
  if (!plans[map]) {
    const c = chartCanvas(map, splat(map)),
      x = c.getContext("2d");
    if (map === 2) {
      const img = x.getImageData(0, 0, 400, 320);
      for (let j = 0; j < 320; j++)
        for (let i = 0; i < 400; i++)
          if (shore(map, i / 5 - 40, j / 5 - 32) < 0)
            for (let k = 0; k < 3; k++) img.data[(j * 400 + i) * 4 + k] *= 0.62;
      x.putImageData(img, 0, 0);
    }
    for (const [a, b, own] of [
      [-13, 14, true],
      [13, -14, false],
    ]) {
      x.beginPath();
      x.arc(200 + a * 5, 160 + b * 5, 13, 0, 7);
      x.fillStyle = own ? "#ece4d2" : "#1c1916";
      x.fill();
      x.lineWidth = 4;
      x.strokeStyle = own ? "#1c1916" : "#ece4d2";
      x.stroke();
    }
    plans[map] = c.toDataURL("image/webp", 0.85);
  }
  return `<i class="plano" style="background-image:url('${plans[map]}')"></i>`;
}
