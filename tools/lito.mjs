// Turns the painted likenesses into hand-tinted lithographs, in the manner of
// the prints that circulated in Buenos Aires around 1830.
import sharp from "sharp";
const [src, out] = process.argv.slice(2);
const N = 384;
const meta = await sharp(src).metadata(),
  cell = meta.width / 4;
const sheet = [];
const st = (a, b, x) => (
  (x = Math.min(1, Math.max(0, (x - a) / (b - a)))),
  x * x * (3 - 2 * x)
);
for (let n = 0; n < 8; n++) {
  const crop = sharp(src)
    .extract({
      left: Math.round((n % 4) * cell) + 4,
      top: Math.round(Math.floor(n / 4) * cell) + 4,
      width: Math.floor(cell) - 8,
      height: Math.floor(cell) - 8,
    })
    .resize(N, N);
  const raw = await crop.clone().removeAlpha().raw().toBuffer();
  const grey = await crop
    .clone()
    .greyscale()
    .clahe({ width: 96, height: 96, maxSlope: 2 })
    .sharpen({ sigma: 1.4 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const soft = await crop
    .clone()
    .greyscale()
    .blur(2.2)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const gc = grey.info.channels,
    sc = soft.info.channels;
  const px = Buffer.alloc(N * N * 3);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x,
        L = grey.data[i * gc] / 255,
        S = soft.data[i * sc] / 255;
      const u = x / N - 0.5,
        v = y / N - 0.5;
      // Paper background: the sitter is vignetted instead of sitting in a brown void.
      const bg = st(0.34, 0.6, Math.hypot(u * 0.95, (v - 0.12) * 0.86));
      const tone = Math.min(
        1,
        st(0.03, 0.8, L * 0.72 + S * 0.28) * 1.06 + bg * 0.62,
      );
      const w1 =
          0.5 + 0.5 * Math.sin((y + 5 * Math.sin(x * 0.02 + S * 4)) * 1.72),
        w2 = 0.5 + 0.5 * Math.sin((x * 0.72 + y * 0.72) * 1.8);
      const line =
        st(-0.12, 0.12, tone - 0.1 - w1 * 0.62) * 0.55 +
        st(-0.14, 0.14, tone + 0.18 - w2 * 0.6) * 0.45;
      const ink = Math.min(1, (0.42 * line + 0.58 * tone) * 1.04);
      const r = raw[i * 3],
        g = raw[i * 3 + 1],
        b = raw[i * 3 + 2],
        m = (r + g + b) / 3 + 1;
      const paper = [218, 207, 184],
        dark = [34, 29, 26],
        wash = (1 - bg) * 0.36;
      [r, g, b].forEach((c, k) => {
        const tint = 1 + (c / m - 1) * wash;
        px[i * 3 + k] = Math.max(
          0,
          Math.min(255, (dark[k] + (paper[k] - dark[k]) * ink) * tint),
        );
      });
    }
  sheet.push({
    input: await sharp(px, { raw: { width: N, height: N, channels: 3 } })
      .png()
      .toBuffer(),
    left: (n % 4) * N,
    top: Math.floor(n / 4) * N,
  });
}
await sharp({
  create: { width: N * 4, height: N * 2, channels: 3, background: "#000" },
})
  .composite(sheet)
  .webp({ quality: 66 })
  .toFile(out);
