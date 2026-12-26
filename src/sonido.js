// Music, the noises of the place and its voices. Nothing downloads before the
// first tap, and every group can be silenced on its own.
import index from "../art/sonido.json" with { type: "json" };
import clickSrc from "../art/sound/select.wav";
import buildSrc from "../art/sound/build.wav";
import battleSrc from "../art/sound/battle.wav";

const FOLDER = "caudillos/",
  KEY = "caudillos-sonido",
  LEVEL = { musica: 0.34, ambiente: 0.8, voces: 0.85 };
// What plays where. Pieces alternate, with a while of silence between them.
const SCORE = {
  campo: ["milonga", "estilo"],
  pueblo: ["zamba", "milonga", "estilo"],
  batalla: ["malambo"],
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export const wanted = { musica: true, ambiente: true, voces: true };
try {
  Object.assign(wanted, JSON.parse(localStorage.getItem(KEY)));
} catch {}

let ctx,
  bus = {},
  mood = null,
  player, // one <audio> for all the music: iPhones unlock each one by touch
  volume,
  tune = null, // name of the piece on the player
  url = "",
  tuneTimer,
  lastTune = "",
  beds = {},
  live = 0,
  spoke = 0,
  due = {};
const bank = {}; // decoded files, on demand

/** Browsers allow sound only after a tap or a key. */
function wake() {
  if (!ctx) {
    if (location.protocol === "file:" || !window.AudioContext) return;
    try {
      ctx = new AudioContext({ sampleRate: 32000, latencyHint: "balanced" });
    } catch {
      return;
    }
    for (const k of Object.keys(LEVEL)) {
      bus[k] = ctx.createGain();
      bus[k].gain.value = wanted[k] ? LEVEL[k] : 0;
      bus[k].connect(ctx.destination);
    }
    // Leaves alone whatever the person is already listening to.
    if (navigator.audioSession) navigator.audioSession.type = "ambient";
    player = new Audio(clickSrc);
    volume = ctx.createGain();
    volume.gain.value = 0;
    ctx.createMediaElementSource(player).connect(volume).connect(bus.musica);
    player.play().catch(() => {});
    begin();
  }
  if (ctx.state === "suspended" && !document.hidden)
    ctx.resume().catch(() => {});
}
for (const e of ["pointerup", "keydown"])
  addEventListener(e, wake, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (document.hidden) {
    player.pause();
    ctx.suspend().catch(() => {});
  } else {
    ctx.resume().catch(() => {});
    if (tune && wanted.musica) player.play().catch(() => {});
  }
});

export function toggle(k) {
  wanted[k] = !wanted[k];
  try {
    localStorage.setItem(KEY, JSON.stringify(wanted));
  } catch {}
  if (!ctx) return;
  bus[k].gain.setTargetAtTime(wanted[k] ? LEVEL[k] : 0, ctx.currentTime, 0.12);
  if (k === "musica") wanted[k] ? begin() : hush(0.4);
  if (k === "ambiente" && !wanted[k]) quiet();
}

// Short sounds ----------------------------------------------------------------
function load(file) {
  bank[file] ??= fetch(FOLDER + file + ".mp3")
    .then((r) => {
      if (!r.ok) throw Error(r.status);
      return r.arrayBuffer();
    })
    .then((data) => ctx.decodeAudioData(data))
    .then((buffer) => (bank[file].buffer = buffer))
    .catch(() => {
      // Tries again in a while. A silent village is still a village.
      setTimeout(() => delete bank[file], 60_000);
    });
  return bank[file].buffer;
}
function sound(group, name, gain, pan = 0, pitch = 1) {
  const file = group === "voces" ? "voces" : "ruidos",
    clip = index[file][name];
  if (!clip || !ctx || ctx.state !== "running" || !wanted[group]) return;
  const buffer = load(file);
  if (!buffer || live > 11 || gain < 0.015) return;
  const source = ctx.createBufferSource(),
    volume = ctx.createGain(),
    side = ctx.createStereoPanner();
  source.buffer = buffer;
  source.playbackRate.value = pitch;
  volume.gain.value = gain;
  side.pan.value = clamp(pan, -0.8, 0.8);
  source.connect(volume).connect(side).connect(bus[group]);
  source.start(0, clip[0], clip[1]);
  live++;
  source.onended = () => {
    live--;
    side.disconnect();
  };
  return true;
}
/** A noise that goes on and on, at the given volume. Zero stops it. */
function bed(name, gain) {
  const on = beds[name];
  if (gain < 0.01) {
    if (!on) return;
    on.volume.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
    on.source.stop(ctx.currentTime + 1.6);
    delete beds[name];
    return;
  }
  if (on)
    return void on.volume.gain.setTargetAtTime(gain, ctx.currentTime, 0.4);
  const buffer = load("ruidos"),
    clip = index.ruidos[name];
  if (!buffer || !clip) return;
  const source = ctx.createBufferSource(),
    volume = ctx.createGain();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = clip[0];
  source.loopEnd = clip[0] + clip[1];
  volume.gain.value = 0;
  volume.gain.setTargetAtTime(gain, ctx.currentTime, 0.7);
  source.connect(volume).connect(bus.ambiente);
  source.start(0, clip[0] + Math.random() * clip[1]);
  beds[name] = { source, volume };
}
function quiet() {
  if (ctx) for (const name of Object.keys(beds)) bed(name, 0);
}
const effects = [clickSrc, buildSrc, battleSrc].map((src) => new Audio(src));
let lastShot = 0;
/** Buttons, works and clashes. */
export function play(i = 0) {
  if (!wanted.ambiente) return;
  const a = effects[i];
  if (i === 2 && performance.now() - lastShot < 420) return;
  if (i === 2) lastShot = performance.now();
  a.volume = [0.26, 0.42, 0.18][i];
  a.currentTime = 0;
  a.play().catch(() => {});
}
/** Somebody says something, unless another is still talking. */
export function say(what, gain = 0.8, pan = 0, wait = 1500) {
  const t = performance.now();
  if (t - spoke < wait) return;
  const takes = Object.keys(index.voces).filter(
    (k) => k.replace(/\d$/, "") === what || k === what,
  );
  if (takes.length && sound("voces", pick(takes), gain, pan)) spoke = t;
}

// Music -------------------------------------------------------------------------
/** "campo", "pueblo", "batalla", or nothing. */
export function setMood(to) {
  if (to === mood) return;
  // From village to city the piece that is playing may finish.
  const sudden = to === "batalla" || mood === "batalla" || !to || !mood;
  mood = to;
  if (to !== "pueblo" && to !== "campo") quiet();
  if (ctx && to && wanted.voces) load("voces");
  if (!ctx || !sudden) return;
  hush(1.4);
  begin();
}
function hush(s) {
  clearTimeout(tuneTimer);
  if (!tune) return;
  tune = null;
  volume.gain.setTargetAtTime(0, ctx.currentTime, s / 4);
  setTimeout(() => tune || player.pause(), s * 1000);
}
function begin() {
  clearTimeout(tuneTimer);
  if (!ctx || !mood || !wanted.musica || tune) return;
  tuneTimer = setTimeout(next, mood === "batalla" ? 1500 : 2500);
}
async function next() {
  if (!mood || !wanted.musica || tune) return;
  const list = SCORE[mood],
    name = pick(list.length > 1 ? list.filter((n) => n !== lastTune) : list),
    wait = (s) => {
      tune = null;
      clearTimeout(tuneTimer);
      tuneTimer = setTimeout(next, s * 1000);
    };
  tune = lastTune = name;
  try {
    // Whole, because Safari only streams from servers that send pieces.
    const r = await fetch(FOLDER + name + ".mp3");
    if (!r.ok) throw Error(r.status);
    const piece = await r.blob();
    if (tune !== name) return;
    URL.revokeObjectURL(url);
    player.src = url = URL.createObjectURL(piece);
  } catch {
    if (tune === name) wait(120);
    return;
  }
  player.loop = mood === "batalla";
  player.onended = () => tune === name && wait(25 + Math.random() * 35);
  volume.gain.cancelScheduledValues(ctx.currentTime);
  volume.gain.setTargetAtTime(1, ctx.currentTime, 0.05);
  if (!document.hidden) player.play().catch(() => {});
}

// The settlement ------------------------------------------------------------------
const CALLS = {
  // kind: sounds, mean seconds between two of them for each one in sight, gain
  vaca: [["vaca"], 45, 0.5],
  oveja: [["oveja1", "oveja2", "oveja3"], 40, 0.4],
  gallina: [["gallina1", "gallina2", "gallina3"], 60, 0.34],
  caballo: [["caballo"], 80, 0.4],
  perro: [["perro"], 75, 0.42],
  carro: [["carro"], 16, 0.4],
  jinete: [["galope"], 28, 0.34],
};
const BIRDS = ["chingolo1", "chingolo2", "tero", "hornero", "benteveo"];
const CRIES = ["pregon1", "pregon2", "pregon3", "pregon4", "pregon5"];
const HITS = { pico: 0.62, cincel: 0.42, obra: 0.5 };
const chance = (seconds, dt) => Math.random() < dt / seconds;
/**
 * What is heard from where one is looking. Call it a few times a second.
 * `eye` is { x, z, reach }: the middle of the screen and half its width.
 */
export function ambience(life, eye, dt) {
  if (!ctx || ctx.state !== "running") return;
  const near = (x, z) =>
      clamp(1.15 - Math.hypot(x - eye.x, (z - eye.z) * 1.2) / eye.reach, 0, 1),
    side = (x) => ((x - eye.x) / eye.reach) * 0.8,
    { stage, plaza } = life;
  if (wanted.ambiente) {
    const centre = near(...plaza),
      out = 1 - centre;
    bed("viento", 0.3 + out * 0.3 - stage * 0.03);
    bed("gente", [0, 0.1, 0.22, 0.4, 0.55][stage] * centre);
    const fire = life.pieces.find((p) => p.name === "fogon");
    bed("fuego", fire ? 0.7 * near(fire.x, fire.z) : 0);
    let saw = 0;
    for (const s of life.sources) {
      const g = near(s.x, s.z) * s.gain;
      if (s.kind === "sierra") saw = Math.max(saw, g * 0.42);
      const every = HITS[s.kind];
      if (!every || g < 0.05) continue;
      const key = s.kind + s.x;
      due[key] = (due[key] ?? Math.random()) - dt;
      if (due[key] > 0) continue;
      // Tools fall in rhythm, with a rest every few strokes.
      due[key] =
        every * (0.85 + Math.random() * 0.3) + (Math.random() < 0.14) * 2.5;
      sound(
        "ambiente",
        (s.kind === "obra" ? "martillo" : s.kind) + pick([1, 2, 3]),
        g * 0.4,
        side(s.x),
        0.94 + Math.random() * 0.12,
      );
    }
    bed("sierra", saw);
    for (const a of life.agents) {
      const call = CALLS[a.kind];
      if (!call || !chance(call[1], dt)) continue;
      if ((a.kind === "carro" || a.kind === "jinete") && a.state !== "walk")
        continue;
      sound(
        "ambiente",
        pick(call[0]),
        call[2] * near(a.x, a.z),
        side(a.x),
        0.93 + Math.random() * 0.14,
      );
    }
    if (chance(7 + stage * 5, dt))
      sound(
        "ambiente",
        pick(BIRDS),
        (0.1 + Math.random() * 0.16) * (1 - stage * 0.12),
        Math.random() * 1.6 - 0.8,
        0.95 + Math.random() * 0.1,
      );
    if (stage < 4 && chance(75, dt))
      sound("ambiente", pick(["gallo1", "gallo2"]), 0.22, Math.random() - 0.5);
    if (life.church && chance(200, dt))
      sound("ambiente", "campana", 0.15 + 0.3 * near(...life.church));
    if (life.levels[7] > 2 && chance(70, dt))
      sound(
        "ambiente",
        "yunque",
        0.16 * near(...life.yard),
        side(life.yard[0]),
      );
  }
  if (!wanted.voces) return;
  load("voces");
  // Vendors, greetings and children, from wherever they are walking.
  const talk = (seconds, list, who, gain) => {
    if (!chance(seconds, dt) || performance.now() - spoke < 7000) return;
    const a = pick(life.agents.filter(who));
    if (!a) return;
    const g = gain * near(a.x, a.z);
    if (g > 0.08 && sound("voces", pick(list), g, side(a.x)))
      spoke = performance.now();
  };
  const walks = (a) => a.go === "errand" && a.scale > 0.8;
  if (stage) talk([0, 42, 30, 22, 17][stage], CRIES, walks, 0.5);
  talk(34, ["saludo1", "saludo2", "saludo3"], walks, 0.36);
  talk(40, ["chicos"], (a) => a.go === "errand" && a.scale < 0.8, 0.34);
  talk(26, ["obra1", "obra2"], (a) => a.kind === "peon", 0.4);
}
