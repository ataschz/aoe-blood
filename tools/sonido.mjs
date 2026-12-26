// Packs the sound: node tools/sonido.mjs <noises dir> <voices dir> <music dir>
// All the short sounds of a kind travel in one file. art/sonido.json says where
// each one starts. The sources are made by art/sonido/*.py.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const [noises, voices, music] = process.argv.slice(2);
const RATE = 32000,
  GUARD = 0.12,
  OUT = "public/caudillos/",
  // These repeat: they get their own end before them and their start after.
  LOOPS = ["viento", "gente", "fuego", "sierra"],
  SKIP = ["grillos"];
const samples = (file) => {
  const raw = execFileSync(
    "ffmpeg",
    // prettier-ignore
    ["-v", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"],
    { maxBuffer: 1 << 28 },
  );
  return new Float32Array(
    raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
  );
};
const round = (n) => Math.round(n * 1e4) / 1e4;
function pack(dir, name, rate) {
  const index = {},
    parts = [],
    guard = Math.round(GUARD * RATE);
  let at = 0;
  const push = (x) => {
    parts.push(x);
    at += x.length;
  };
  for (const f of readdirSync(dir)
    .filter((f) => f.endsWith(".wav"))
    .sort()) {
    const key = f.slice(0, -4);
    if (SKIP.includes(key)) continue;
    const x = samples(dir + "/" + f),
      loop = LOOPS.includes(key);
    push(loop ? x.slice(-guard) : new Float32Array(guard));
    index[key] = [round(at / RATE), round(x.length / RATE)];
    push(x);
    push(loop ? x.slice(0, guard) : new Float32Array(guard));
  }
  const all = new Float32Array(at);
  let n = 0;
  for (const p of parts) {
    all.set(p, n);
    n += p.length;
  }
  execFileSync(
    "ffmpeg",
    // prettier-ignore
    ["-v", "error", "-y", "-f", "f32le", "-ar", String(RATE), "-ac", "1", "-i", "-", "-b:a", rate, OUT + name + ".mp3"],
    { input: Buffer.from(all.buffer) },
  );
  console.log(
    name,
    round(at / RATE),
    "s,",
    readFileSync(OUT + name + ".mp3").length >> 10,
    "KB",
  );
  return index;
}
const index = {
  ruidos: pack(noises, "ruidos", "72k"),
  voces: pack(voices, "voces", "64k"),
};
writeFileSync("art/sonido.json", JSON.stringify(index) + "\n");
for (const f of readdirSync(music).filter((f) => f.endsWith(".wav"))) {
  const out = OUT + f.replace(".wav", ".mp3");
  // prettier-ignore
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", music + "/" + f, "-af", "loudnorm=I=-18:TP=-2:LRA=9", "-ar", "44100", "-b:a", "96k", out]);
  console.log(f, readFileSync(out).length >> 10, "KB");
}
