// Ground tiles: photographic detail normalised to the palette of the pampa.
//   node tools/suelo.mjs <textures directory>
import sharp from "sharp";
const dir = process.argv[2],
  N = 512;
const layers = [
  ["leafy_grass", [98, 102, 56], 0.5],
  ["withered_grass", [146, 129, 82], 0.35],
  ["brown_mud_dry", [134, 107, 75], 0.6],
  ["rock_face_03", [140, 121, 98], 0.45],
];
const out = [];
for (const [i, [name, target, chroma]] of layers.entries()) {
  const { data, info } = await sharp(`${dir}/${name}/Diffuse.jpg`)
    .resize(N, N)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const mean = [0, 1, 2].map((k) => {
    let s = 0;
    for (let j = k; j < data.length; j += 3) s += data[j];
    return s / (N * N);
  });
  for (let j = 0; j < data.length; j += 3) {
    const r = [0, 1, 2].map((k) => data[j + k] / mean[k]),
      l = (r[0] + r[1] + r[2]) / 3;
    for (let k = 0; k < 3; k++)
      data[j + k] = Math.max(
        0,
        Math.min(255, target[k] * (l + (r[k] - l) * chroma)),
      );
  }
  out.push({
    input: await sharp(data, {
      raw: { width: N, height: N, channels: info.channels },
    })
      .png()
      .toBuffer(),
    left: i * N,
    top: 0,
  });
}
await sharp({
  create: { width: N * 4, height: N, channels: 3, background: "#000" },
})
  .composite(out)
  .webp({ quality: 80 })
  .toFile("art/suelo.webp");
