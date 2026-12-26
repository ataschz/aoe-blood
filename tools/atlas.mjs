// Packs the ray-traced renders (see art/blender) into the atlases the game loads.
//   node tools/atlas.mjs <renders directory>          troops and battlefield
//   node tools/atlas.mjs <renders directory> pueblo   people, animals and towns
import sharp from "sharp";
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
const dir = process.argv[2],
  W = 4096,
  H = 2048,
  PAD = 3;
const ANIMS = [
  ["idle", 1],
  ["walk", 8],
  ["act", 6],
  ["die", 3],
];
async function read(file) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
function trim({ data, w }, x0, y0, cw, ch) {
  let l = cw,
    t = ch,
    r = -1,
    b = -1;
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++)
      if (data[((y0 + y) * w + x0 + x) * 4 + 3] > 9) {
        if (x < l) l = x;
        if (x > r) r = x;
        if (y < t) t = y;
        if (y > b) b = y;
      }
  return r < 0
    ? { l: 0, t: 0, w: 1, h: 1 }
    : { l, t, w: r - l + 1, h: b - t + 1 };
}
// Shelf packing by height; a full sheet continues on the next layer.
function pack(list, scale, first, layers) {
  list.sort((a, b) => b.box.h - a.box.h);
  let x = PAD,
    y = PAD,
    row = 0,
    layer = first;
  for (const s of list) {
    const w = Math.ceil(s.box.w * scale),
      h = Math.ceil(s.box.h * scale);
    if (x + w + PAD > W) {
      x = PAD;
      y += row + PAD;
      row = 0;
    }
    if (y + h + PAD > H) {
      if (++layer >= first + layers) return false;
      x = y = PAD;
      row = 0;
    }
    Object.assign(s, { x, y, w, h, layer });
    x += w + PAD;
    row = Math.max(row, h);
  }
  return true;
}
async function paint(list, scale, file, layer, masks) {
  const fine = layer > 1;
  list = list.filter((s) => s.layer === layer);
  const buf = Buffer.alloc(W * H * 4),
    mbuf = masks;
  for (const s of list) {
    const cut = async (img) => {
      const { data, w } = img,
        raw = Buffer.alloc(s.box.w * s.box.h * 4);
      for (let y = 0; y < s.box.h; y++)
        data.copy(
          raw,
          y * s.box.w * 4,
          ((s.oy + s.box.t + y) * w + s.ox + s.box.l) * 4,
          ((s.oy + s.box.t + y) * w + s.ox + s.box.l + s.box.w) * 4,
        );
      const im = sharp(raw, {
        raw: { width: s.box.w, height: s.box.h, channels: 4 },
      });
      return scale === 1
        ? raw
        : im
            .resize(s.w, s.h, { fit: "fill", kernel: "lanczos3" })
            .raw()
            .toBuffer();
    };
    const c = await cut(s.img);
    for (let y = 0; y < s.h; y++)
      c.copy(buf, ((s.y + y) * W + s.x) * 4, y * s.w * 4, (y + 1) * s.w * 4);
    if (s.mask) {
      // Share of cloth and coat within each covered pixel, spread two pixels
      // outwards so filtering never brings undyed white to the silhouette.
      const m = await cut(s.mask),
        n = s.w * s.h;
      let team = new Float32Array(n),
        coat = new Float32Array(n),
        known = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        const alpha = c[i * 4 + 3];
        if (alpha < 90) continue;
        known[i] = 1;
        team[i] = Math.min(255, (m[i * 4] * m[i * 4 + 3]) / alpha);
        coat[i] = Math.min(255, (m[i * 4 + 1] * m[i * 4 + 3]) / alpha);
      }
      for (let pass = 0; pass < 3; pass++) {
        const next = known.slice();
        for (let i = 0; i < n; i++) {
          if (known[i]) continue;
          const x = i % s.w;
          let a = 0,
            b = 0,
            count = 0;
          for (const k of [x && i - 1, x < s.w - 1 && i + 1, i - s.w, i + s.w])
            if (k !== false && k >= 0 && k < n && known[k] && (x || k)) {
              a += team[k];
              b += coat[k];
              count++;
            }
          if (!count) continue;
          team[i] = a / count;
          coat[i] = b / count;
          next[i] = 1;
        }
        known = next;
      }
      for (let i = 0; i < n; i++) {
        const o =
          ((s.y + Math.floor(i / s.w) + layer * H) * W + s.x + (i % s.w)) * 3;
        mbuf[o] = team[i];
        mbuf[o + 1] = coat[i];
      }
    }
  }
  await sharp(buf, { raw: { width: W, height: H, channels: 4 } })
    .webp({
      quality: fine ? 76 : 66,
      alphaQuality: fine ? 72 : 55,
      effort: 6,
    })
    .toFile(file);
}
const fit = (list, first, layers, scale = 1) => {
  while (!pack(list, scale, first, layers)) scale -= 0.01;
  return scale;
};
const rec = (s, scale) => [
  s.layer,
  s.x,
  s.y,
  s.w,
  s.h,
  +((s.ax - s.box.l) * scale).toFixed(1),
  +((s.ay - s.box.t) * scale).toFixed(1),
];
async function masked(masks, layers, file) {
  await sharp(masks, { raw: { width: W, height: H * layers, channels: 3 } })
    .resize(W / 2, (H * layers) / 2)
    .webp({ quality: 62, effort: 6 })
    .toFile(file);
}
async function battlefield() {
  const units = [],
    field = [];
  for (const kind of ["peon", "lancero", "fusilero", "jinete"]) {
    const [ax, ay, , cw, ch] = JSON.parse(
      readFileSync(`${dir}/s/${kind}.json`),
    );
    let frame = 0;
    for (const [a, n] of ANIMS)
      for (let i = 0; i < n; i++, frame++) {
        const img = await read(`${dir}/s/${kind}_${a}${i}.png`),
          mask = await read(`${dir}/s/${kind}_${a}${i}_m.png`);
        for (let d = 0; d < 16; d++) {
          const ox = (d % 4) * cw,
            oy = Math.floor(d / 4) * ch;
          units.push({
            kind,
            frame,
            d,
            img,
            mask,
            ox,
            oy,
            ax,
            ay,
            box: trim(img, ox, oy, cw, ch),
          });
        }
      }
  }
  const names =
    "comandancia casa cuartel cuartel_b mangrullo granja frutales monte veta cantera obra ruina puente " +
    "arbol1 arbol2 arbol3 arbol4 arbol5 arbol6 mata1 mata2 mata3 pasto1 pasto2 seco1 seco2 " +
    "cortadera1 cortadera2 roca1 roca2 roca3 cerro1 cerro2 cerro3 " +
    "galpon pulperia carreta";
  for (const name of names.split(" ")) {
    const img = await read(`${dir}/w/${name}.png`),
      m = `${dir}/w/${name}_m.png`;
    const [ax, ay] = JSON.parse(readFileSync(`${dir}/w/${name}.json`));
    field.push({
      name,
      img,
      mask: existsSync(m) ? await read(m) : null,
      ox: 0,
      oy: 0,
      ax,
      ay,
      box: trim(img, 0, 0, img.w, img.h),
    });
  }
  const small = fit(units, 0, 2),
    large = fit(field, 2, 1);
  const masks = Buffer.alloc(W * H * 3 * 3);
  await Promise.all([
    paint(units, small, "art/tropa1.webp", 0, masks),
    paint(units, small, "art/tropa2.webp", 1, masks),
    paint(field, large, "art/campo.webp", 2, masks),
  ]);
  await masked(masks, 3, "art/divisas.webp");
  const tropa = {},
    campo = {};
  for (const s of units)
    ((tropa[s.kind] ??= [])[s.frame] ??= [])[s.d] = rec(s, small);
  for (const s of field) campo[s.name] = rec(s, large);
  const ppu = [small, small, large].map((s) => +(60 * s).toFixed(2));
  writeFileSync(
    "art/atlas.json",
    JSON.stringify({
      ppu,
      size: [W, H],
      chimney: [1.39, 2.85, -1.42],
      tropa,
      campo,
    }),
  );
  console.log("pixels per unit", ppu);
}
// Kinds with their animations, and the houses of a growing town. These load
// apart from the game, the first time somebody looks at a settlement.
async function town() {
  const kinds =
      "vecino paisano mujer cura vaca oveja perro gallina nandu caballo carro arado",
    houses =
      "capilla iglesia cabildo azotea1 azotea2 altos teja toldo fogon pozo puesto1 puesto2 palenque " +
      "corral_a corral_b parva farol piramide surcos huerta maiz bocamina mineral tahona frente bloques " +
      "cabria troncos tablas cobertizo ropa " +
      [0, 1, 2, 3, 4, 5].map((n) => "sierra" + n).join(" ") +
      Array.from({ length: 16 }, (_, n) => " muela" + n).join("");
  const people = [],
    built = [];
  for (const kind of kinds.split(" ")) {
    const [ax, ay, , cw, ch, anims] = JSON.parse(
      readFileSync(`${dir}/v/${kind}.json`),
    );
    for (const [anim, n] of anims)
      for (let i = 0; i < n; i++) {
        const file = `${dir}/v/${kind}_${anim}${i}`;
        const img = await read(file + ".png"),
          mask = await read(file + "_m.png");
        for (let d = 0; d < 16; d++) {
          // The plough only goes up and down its field.
          if (kind === "arado" && d % 8 !== 5) continue;
          const ox = (d % 4) * cw,
            oy = Math.floor(d / 4) * ch;
          const box = trim(img, ox, oy, cw, ch);
          people.push({ kind, anim, i, d, img, mask, ox, oy, ax, ay, box });
        }
      }
  }
  for (const name of houses.split(" ")) {
    const img = await read(`${dir}/w/${name}.png`),
      mask = await read(`${dir}/w/${name}_m.png`),
      [ax, ay] = JSON.parse(readFileSync(`${dir}/w/${name}.json`)),
      box = trim(img, 0, 0, img.w, img.h);
    built.push({ name, img, mask, ox: 0, oy: 0, ax, ay, box });
  }
  const small = fit(people, 0, 2, 0.86),
    large = fit(built, 2, 1),
    masks = Buffer.alloc(W * H * 3 * 3),
    out = "public/caudillos";
  mkdirSync(out, { recursive: true });
  await Promise.all([
    paint(people, small, `${out}/gente1.webp`, 0, masks),
    paint(people, small, `${out}/gente2.webp`, 1, masks),
    paint(built, large, `${out}/caserio.webp`, 2, masks),
  ]);
  await masked(masks, 3, `${out}/ropas.webp`);
  const vida = {},
    pueblo = {};
  // The game counts these layers after the three of the battlefield.
  const later = ([layer, ...rest]) => [layer + 3, ...rest];
  for (const s of people)
    (((vida[s.kind] ??= {})[s.anim] ??= [])[s.i] ??= [])[s.d] = later(
      rec(s, small),
    );
  for (const s of built) pueblo[s.name] = later(rec(s, large));
  const ppu = [small, small, large].map((s) => +(60 * s).toFixed(2));
  writeFileSync("art/pueblo.json", JSON.stringify({ ppu, vida, pueblo }));
  console.log("pixels per unit", ppu);
}
await (process.argv[3] === "pueblo" ? town() : battlefield());
