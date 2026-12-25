import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

// Only the standalone distribution uses WebP. Preserve the full PNG originals
// for artists and development builds.
let html = await readFile("dist/index.html", "utf8");
const originals = [
  ...html.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g),
];
for (const [url, encoded] of originals) {
  const bytes = await sharp(Buffer.from(encoded, "base64"))
    .webp({ quality: 90 })
    .toBuffer();
  html = html.replace(
    url,
    "data:image/webp;base64," + bytes.toString("base64"),
  );
}
const credits = await readFile("THIRD_PARTY_NOTICES.txt", "utf8");
html = html.replace(
  "</body>",
  '<template id="third-party-notices">' +
    credits.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
    "</template></body>",
);
await writeFile("dist/index.html", html);
console.log(
  "Caudillos · " + (Buffer.byteLength(html) / 1e6).toFixed(2) + " MB",
);
