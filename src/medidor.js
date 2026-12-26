// How the game runs on this device: pictures per second, what each one costs
// and how long the server takes to answer. It only adds numbers, so it is
// always on. The panel and the owner's statistics read from here.
const RING = 240;
const BUCKETS = 251; // milliseconds between pictures, the last one is "or more"

/** The interval below which a given share of the pictures falls. */
export function quantile(buckets, share) {
  const total = buckets.reduce((s, n) => s + n, 0);
  if (!total) return 0;
  let seen = 0;
  for (let ms = 0; ms < buckets.length; ms++)
    if ((seen += buckets[ms]) >= total * share) return ms;
  return buckets.length - 1;
}

export class Meter {
  constructor() {
    this.gaps = new Float32Array(RING);
    this.works = new Float32Array(RING);
    this.beats = new Float32Array(61);
    this.pulses = 0;
    this.sim = this.art = 0;
    this.net = { asked: 0, failed: 0, last: 0, mean: 0, kb: 0, what: "" };
    this.faults = [];
    this.known = new Set();
    this.scenes = new Map();
    this.enter("");
  }
  enter(scene) {
    this.scene = scene;
    this.n = 0; // pictures of this scene
    this.at = 0;
    this.jumps = 0;
  }
  /** Every beat of the screen, whether or not something is drawn. */
  beat(t) {
    if (this.lastBeat)
      this.beats[this.pulses++ % this.beats.length] = t - this.lastBeat;
    this.lastBeat = t;
  }
  /** Pictures per second the screen can show, by its quickest beats. When the
   * page itself is struggling there is no way to tell, and it says nothing. */
  get hertz() {
    const known = this.beats.slice(0, Math.min(this.pulses, 61)).sort();
    const quick = Math.round(1000 / known[Math.floor(known.length / 4)]);
    return quick >= 45 ? quick : 0;
  }
  /** One picture: when, how long the processor took and the ceiling aimed at. */
  frame(scene, t, work, cap) {
    if (scene !== this.scene) this.enter(scene);
    const gap = t - this.at;
    const first = !this.at || gap > 1000; // just arrived, or back from another tab
    this.at = t;
    this.cap = cap;
    if (first) return;
    const i = this.n++ % RING;
    this.gaps[i] = gap;
    this.works[i] = work;
    if (gap > (2.2 * 1000) / cap) this.jumps++;
    let s = this.scenes.get(scene);
    if (!s)
      this.scenes.set(
        scene,
        (s = { buckets: new Uint32Array(BUCKETS), ms: 0, n: 0, work: 0 }),
      );
    s.buckets[Math.min(BUCKETS - 1, Math.round(gap))]++;
    s.ms += gap;
    s.n++;
    s.work += work;
    s.cap = cap;
  }
  /** Is anything moving on screen? The map only draws when it changes. */
  resting(t) {
    return !this.at || t - this.at > 1000;
  }
  /** The last pictures, oldest first. */
  recent(count = RING) {
    const many = Math.min(this.n, RING, count);
    return Array.from({ length: many }, (_, k) => {
      const i = (this.n - many + k) % RING;
      return [this.gaps[i], this.works[i]];
    });
  }
  read() {
    const list = this.recent();
    if (!list.length) return null;
    const mean = (k, from = list) =>
      from.reduce((s, v) => s + v[k], 0) / from.length;
    // About one second.
    const now = list.slice(-Math.max(5, Math.round(1000 / mean(0))));
    const worst = list.map(([gap]) => gap).sort((a, b) => b - a);
    return {
      now: 1000 / mean(0, now),
      mean: 1000 / mean(0),
      low: 1000 / worst[Math.floor(worst.length / 100)],
      work: mean(1, now),
      jumps: this.jumps,
      cap: this.cap,
    };
  }
  answered(what, ms, ok, bytes = 0) {
    const { net } = this;
    net.asked++;
    if (!ok) net.failed++;
    net.last = ms;
    net.what = what;
    net.mean = net.mean ? net.mean + (ms - net.mean) * 0.2 : ms;
    net.kb += bytes / 1024;
  }
  /** Keeps each different error once, without addresses. */
  fault(error) {
    const text = String(error?.message ?? error)
      .replace(/https?:\/\/\S+/g, "…")
      .slice(0, 160);
    if (!text || this.known.has(text) || this.known.size > 30) return;
    this.known.add(text);
    this.faults.push(text);
  }
  /** Empties what was gathered to send it. Nothing in it says who plays. */
  harvest(least = 5) {
    const scenes = [...this.scenes]
      .filter(([, s]) => s.ms >= least * 1000)
      .map(([scene, s]) => ({
        scene,
        seconds: Math.min(3600, Math.round(s.ms / 1000)),
        fps: round((1000 * s.n) / s.ms),
        low: round(1000 / Math.max(1, quantile(s.buckets, 0.95))),
        cap: s.cap,
        work: round(s.work / s.n),
        ping: Math.round(this.net.mean),
      }));
    const errors = this.faults.splice(0, 5);
    if (!scenes.length && !errors.length) return null;
    for (const s of scenes) this.scenes.delete(s.scene);
    return { scenes, errors, gpu: this.gpu ?? "" };
  }
}
const round = (n) => Math.round(n * 10) / 10;

/** "ANGLE (Intel, Mesa Intel(R) UHD (0x9b41), OpenGL 4.6)" says too much. */
export function cardName(text = "") {
  const inside = /^ANGLE \((.*)\)$/.exec(text)?.[1].split(", ") ?? [];
  return (inside[1] ?? text)
    .replace(/^ANGLE Metal Renderer: /, "")
    .replace(/\(R\)|\(TM\)|\(0x[0-9a-f]+\)/gi, "")
    .replace(/ (Direct3D|OpenGL|vs_\d).*$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export const meter = new Meter();
