// Keep the five numeric slots stable for saves from Dominios.
export const civs = [
  [
    "Unitarios porteños",
    "Caballería con un 35 % más de ataque.",
    "Buenos Aires",
    "Juan Lavalle",
    4,
    "Coracero de Lavalle",
    7,
    "Academia militar",
  ],
  [
    "Liga del Interior",
    "Fusileros con un 35 % más de ataque.",
    "Córdoba",
    "José María Paz",
    3,
    "Fusilero veterano",
    7,
    "Maestranza",
  ],
  [
    "Federales bonaerenses",
    "Producción de alimentos un 50 % más rápida.",
    "Buenos Aires",
    "Juan Manuel de Rosas",
    4,
    "Colorado del Monte",
    9,
    "Saladero",
  ],
  [
    "Federales del Litoral",
    "Marcha +15 %, madera +20 % y edificios defensivos, cuarteles y casas con un 35 % más de vida.",
    "Santa Fe",
    "Estanislao López",
    2,
    "Lancero del Litoral",
    7,
    "Astillero fluvial",
  ],
  [
    "Federales del Interior",
    "Los lanceros cuestan 20 alimentos menos. Extracción de oro +20 %.",
    "La Rioja",
    "Facundo Quiroga",
    2,
    "Montonero",
    7,
    "Campamento montonero",
  ],
];
export const skills = [
  ["Sin habilidad", "Partida de la primera Alpha"],
  ["Logística", "Empezás con 100 de madera extra."],
  ["Veteranía", "Tus soldados tienen un 15 % más de vida."],
  ["Baqueano", "Todas tus unidades se mueven un 10 % más rápido."],
];
export const maps = [
  ["Paso del Salado", "Dos puentes cruzan el río. Protegé los accesos."],
  ["Llanura del Litoral", "Praderas abiertas y abundantes bosques."],
  ["Sierras de Córdoba", "Dos pasos estrechos entre las sierras."],
  ["Lagunas del Sur", "Dos lagunas dejan un corredor central rico en oro."],
];
export const names = [
  "",
  "Peón",
  "Lancero",
  "Fusilero",
  "Jinete",
  "Comandancia",
  "Casa",
  "Cuartel",
  "Mangrullo",
  "Granja",
  "Frutales",
  "Bosque",
  "Mina de oro",
  "Cantera",
  "Movilización",
];
export function unitName(kind, faction) {
  const c = civs[faction];
  if (c && kind === c[4]) return c[5];
  if (c && kind === c[6]) return c[7];
  return names[kind];
}
export const resources = ["Alimento", "Madera", "Oro", "Piedra"];
export const icons = [0, 28, 29, 30, 31, 32, 33, 34, 35, 11, 12, 13, 14, 15];
export const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export const river = (z) =>
  2.25 * Math.sin((z - 14) * 0.185) + 1.15 * Math.sin((z - 14) * 0.27);
export const bridge = (z) => Math.abs(Math.abs(z) - 14) < 1.65;
// Negative values are impassable terrain, excluding the two bridges.
export function shore(map, x, z) {
  if (map === 0)
    return Math.abs(x - river(z)) - 2.75 - 0.32 * Math.sin(z * 0.7);
  if (map === 2)
    return Math.max(
      Math.abs(x + Math.sin(z * 0.33) * 1.8) - 4.5,
      2.7 - Math.abs(z - 6),
      3.2 - Math.abs(z + 17),
    );
  if (map === 3)
    return Math.min(
      Math.hypot((x - 2) * 1.12, (z - 15) * 0.71) - 7.2,
      Math.hypot((x + 3) * 1.12, (z + 15) * 0.71) - 7.2,
    );
  return 100;
}
export function land(map, x, z, margin = 0) {
  return (
    Math.abs(x) < 39 - margin &&
    Math.abs(z) < 31 - margin &&
    (shore(map, x, z) > margin || (map === 0 && bridge(z) && margin < 0.6))
  );
}

const width = 160,
  cells = width * 128;
const point = (x, z) =>
  clamp(Math.round(x * 2 + 80), 0, 159) +
  width * clamp(Math.round(z * 2 + 64), 0, 127);
const px = (n) => ((n % width) - 80) / 2,
  pz = (n) => (Math.floor(n / width) - 64) / 2;
// A reverse breadth-first flow field can be shared by a whole squad.
class Routes {
  constructor(game) {
    this.game = game;
    this.static = Uint8Array.from({ length: cells }, (_, n) =>
      land(game.map, px(n), pz(n), 0.22) ? 0 : 1,
    );
    this.cache = new Map();
  }
  refresh() {
    const { w } = this.game;
    const blocks = this.game.all().filter((i) => w[i] >= 5);
    const key = blocks.map((i) => w[i + 19]).join();
    if (key === this.key) return;
    this.key = key;
    this.cache.clear();
    this.solid = this.static.slice();
    for (const i of blocks) {
      const x = w[i + 2],
        z = w[i + 3],
        r = w[i + 6] + 0.3;
      for (let a = -7; a <= 7; a++)
        for (let b = -7; b <= 7; b++) {
          const n = point(x + a * 0.5, z + b * 0.5);
          if (Math.hypot(px(n) - x, pz(n) - z) < r) this.solid[n] = 1;
        }
    }
  }
  field(goal) {
    if (this.cache.has(goal)) return this.cache.get(goal);
    const field = new Uint16Array(cells),
      queue = new Uint16Array(cells);
    let head = 0,
      tail = 1;
    queue[0] = goal;
    field[goal] = 1;
    let open = !this.solid[goal],
      depth = 0;
    while (head < tail) {
      const n = queue[head++];
      if (!this.solid[n] && !open) {
        open = true;
        depth = field[n];
      }
      for (const offset of [
        1,
        -1,
        width,
        -width,
        width + 1,
        width - 1,
        1 - width,
        -width - 1,
      ]) {
        const j = n + offset;
        if (field[j] === 0 && (!this.solid[j] || !open || field[n] < depth)) {
          field[j] = field[n] + 1;
          queue[tail++] = j;
        }
      }
    }
    if (this.cache.size > 48) this.cache.clear();
    this.cache.set(goal, field);
    return field;
  }
  steer(i) {
    const w = this.game.w,
      j = w[i + 7];
    if (!j && !w[i + 22]) return;
    const x = w[i + 2],
      z = w[i + 3],
      tx = j ? w[j + 2] : w[i + 8],
      tz = j ? w[j + 3] : w[i + 9];
    const n = point(x, z),
      g = point(tx, tz);
    let clear = true;
    const steps = Math.ceil(Math.hypot(x - tx, z - tz) * 3);
    for (let t = 1; t <= steps; t++) {
      const k = point(x + ((tx - x) * t) / steps, z + ((tz - z) * t) / steps);
      if (
        this.solid[k] &&
        (!j || Math.hypot(px(k) - tx, pz(k) - tz) > w[j + 6] + 0.45)
      ) {
        clear = false;
        break;
      }
    }
    if (clear) {
      w[i + 20] = tx;
      w[i + 21] = tz;
      return;
    }
    const field = this.field(g);
    let best = n,
      score = Infinity;
    for (const d of [
      1,
      -1,
      width,
      -width,
      width + 1,
      width - 1,
      1 - width,
      -width - 1,
    ]) {
      const k = n + d;
      if (this.solid[k] || !field[k]) continue;
      const value =
        field[k] +
        0.22 * Math.hypot(px(k) - tx, pz(k) - tz) +
        0.15 * Math.hypot(px(k) - x, pz(k) - z);
      if (value < score) {
        score = value;
        best = k;
      }
    }
    if (best === n && !j) {
      w[i + 22] = 0;
    }
    w[i + 20] = px(best);
    w[i + 21] = pz(best);
  }
}
export class Game {
  static restore(module, { civ, map, enemy, data, ai }) {
    if (
      !Array.isArray(data) ||
      data.length !== 8192 ||
      !Number.isInteger(data[0]) ||
      data[0] > 6000 ||
      !skills[data[13]]
    )
      throw new Error("Partida incompatible");
    const game = new Game(module, civ, map, enemy);
    game.w.set(data);
    // Initial rosters can differ between releases. Resolve entity IDs from the save.
    game.bases = [0, 1].map((team) =>
      game.all(team).find((i) => game.w[i] === 5),
    );
    if (!game.bases.every(Boolean)) throw new Error("Falta una comandancia");
    const { aiTime, raid, round } = ai;
    Object.assign(game, { aiTime, raid, round });
    return game;
  }
  constructor(module, civ = 0, map = 0, enemy = (civ + 1) % 5, skill = 0) {
    const engine = new WebAssembly.Instance(module).exports;
    const ptr = engine.memory.grow(1) * 65536;
    const w = (this.w = new Float64Array(engine.memory.buffer, ptr, 8192));
    this.cmd = (op, a = 0, b = 0, c = 0, d = 0) =>
      engine.command(ptr, w.length, op, a, b, c, d);
    this.previous = new Float64Array(6000);
    this.map = map;
    this.civs = [civ, enemy];
    this.routes = new Routes(this);
    this.bases = [];
    this.aiTime = 5;
    this.raid = 165;
    this.round = 0;
    this.events = [];
    w[0] = 32;
    const rand = random(713 + map);
    for (let team = 0; team <= 1; team++) {
      const h = 4 + 12 * team,
        s = 1 - 2 * team;
      w.set([480, 365, 245, 180, this.civs[team], 1], h);
      if (!team) {
        w[h + 9] = skill;
        if (skill === 1) w[h + 1] += 100;
      }
      const spawn = (k, x, z, f = team) =>
        this.cmd(0, k, f, s * (x - 13), s * (z + 14));
      this.bases.push(spawn(5, 0, 0));
      spawn(7, -7.2, -2.8);
      spawn(6, 5, -4.75);
      spawn(6, -3.3, -7.5);
      const farm = spawn(9, -7.6, 4);
      const forest = spawn(11, -12, 0.2, 2);
      const gold = spawn(12, 6.6, 5.25, 2);
      const stone = spawn(13, 1.3, -10.7, 2);
      spawn(10, -12, -6.8, 2);
      for (const [x, z, id] of [
        [-5.3, 4, farm],
        [-10, 1, forest],
        [5, 4, gold],
        [1, -8.7, stone],
      ])
        this.cmd(6, spawn(1, x, z), id);
      spawn(1, -2.4, 3.8);
      for (const [x, z, k] of [
        [3.5, 1.4, 2],
        [4.4, 1.8, 2],
        [5.3, 2.2, 2],
        [3, 2.6, 3],
        [3.9, 3, 3],
      ])
        spawn(k, x, z);
      if (skill) {
        const leader = spawn(4, 0, 4.35);
        w[h + 10] = w[leader + 19];
      }
    }
    for (let t = 0; t < 60; t++) {
      const x = rand() * 70 - 35,
        z = rand() * 54 - 27;
      if (
        !land(map, x, z, 2.2) ||
        this.bases.some((i) => Math.hypot(w[i + 2] - x, w[i + 3] - z) < 15)
      )
        continue;
      if (this.all().some((i) => Math.hypot(w[i + 2] - x, w[i + 3] - z) < 4.4))
        continue;
      this.cmd(0, [10, 11, 11, 12, 13][t % 5], 2, x, z);
    }
    if (map === 3) this.cmd(0, 12, 2, 0, 0);
    this.cmd(1, 0);
  }
  all(team) {
    const a = [];
    for (let i = 32; i < this.w[0]; i += 24)
      if (this.w[i] && (team === undefined || this.w[i + 1] === team))
        a.push(i);
    return a;
  }
  leader(team = 0) {
    const generation = this.w[14 + 12 * team];
    return (
      (generation &&
        this.all(team).find(
          (i) => this.w[i] === 4 && this.w[i + 19] === generation,
        )) ||
      0
    );
  }
  prices(k, team = 0) {
    return resources.map((_, r) => this.cmd(3, k, r, this.civs[team]));
  }
  order(ids, j, x, z) {
    const w = this.w;
    const movers = ids.filter((i) => w[i] > 0 && w[i] <= 4);
    const cols = Math.ceil(Math.sqrt(movers.length));
    movers.forEach((i, n) => {
      if (j && (w[j + 1] === 2 || w[j + 1] === w[i + 1]) && w[i] !== 1) return;
      if (j && w[j + 1] === w[i + 1] && w[j] < 5) return;
      let dx = x + ((n % cols) - (cols - 1) / 2) * 0.94,
        dz =
          z +
          (Math.floor(n / cols) - (Math.ceil(movers.length / cols) - 1) / 2) *
            0.94;
      if (!land(this.map, dx, dz, 0.2)) {
        dx = x;
        dz = z;
      }
      this.cmd(6, i, j, dx, dz);
    });
  }
  valid(k, x, z) {
    const r = this.cmd(5, k);
    return (
      land(this.map, x, z, r + 0.6) &&
      this.all().every(
        (i) =>
          this.w[i] < 5 ||
          Math.hypot(this.w[i + 2] - x, this.w[i + 3] - z) >
            this.w[i + 6] + r + 0.42,
      )
    );
  }
  ai() {
    const w = this.w,
      army = this.all(1),
      base = this.bases[1];
    const fighters = army.filter((i) => w[i] > 1 && w[i] < 5);
    const hall = army.find((i) => w[i] === 7),
      worker = army.find(
        (i) => w[i] === 1 && (!w[i + 7] || w[w[i + 7] + 11] <= 0),
      );
    if (w[1] > 75 && w[21] === 1 && w[base] === 5) this.cmd(2, base, 14);
    if (worker && (!hall || w[22] + 1 >= w[23])) {
      const k = hall ? 6 : 7;
      for (let n = 0; n < 16; n++) {
        const x = 13 + 7 * Math.cos(n * 2.4),
          z = -14 + 7 * Math.sin(n * 2.4);
        if (this.valid(k, x, z)) {
          this.cmd(2, worker, k, x, z);
          break;
        }
      }
    }
    if (hall && !w[hall + 12] && fighters.length < 13) {
      const choice = [2, 3, 2, 4, 3][this.round++ % 5];
      if (this.cmd(2, hall, choice) < 0) this.cmd(2, hall, 2);
    }
    for (const i of army.filter((i) => w[i] === 1 && !w[i + 7])) {
      const targets = this.all().filter(
        (j) => (w[j] === 9 && w[j + 1] === 1) || w[j] >= 10,
      );
      const score = (j) =>
        w[16 + Math.max(0, w[j] - 10)] +
        4 * Math.hypot(w[j + 2] - w[i + 2], w[j + 3] - w[i + 3]);
      targets.sort((a, b) => score(a) - score(b));
      if (targets.length) this.cmd(6, i, targets[0]);
    }
    if (w[1] >= this.raid) {
      this.raid = w[1] + 75;
      this.order(fighters, this.bases[0], -13, 14);
      this.events.push({ raid: true });
    }
  }
  step(dt = 0.05) {
    const w = this.w;
    if (w[2]) return;
    if (w[1] >= this.aiTime) {
      this.aiTime = w[1] + 6;
      this.ai();
    }
    this.routes.refresh();
    const previous = this.previous;
    previous.set(w.subarray(0, 6000));
    for (const i of this.all()) {
      if (w[i] <= 4) this.routes.steer(i);
    }
    this.cmd(1, dt);
    for (let p = 6000; p + 8 <= w.length; p += 8) {
      if (w[p] > 0 && w[p + 7] === w[1]) {
        const i = w[p + 6];
        this.events.push({
          x: w[i + 2],
          z: w[i + 3],
          k: w[i],
          tx: w[p + 3],
          tz: w[p + 4],
          flight: w[p],
        });
      }
    }
    for (let i = 32; i < previous[0]; i += 24) {
      const k = previous[i],
        x = previous[i + 2],
        z = previous[i + 3];
      if (!k) continue;
      if (!w[i]) this.events.push({ death: true, x, z, k });
      else if (w[i + 18] === 3 && ![3, 5, 8].includes(k)) {
        const j = w[i + 7];
        this.events.push({ x, z, k, tx: w[j + 2], tz: w[j + 3], i, j });
      }
      if (k <= 4 && !land(this.map, w[i + 2], w[i + 3], 0.03)) {
        w[i + 2] = x;
        w[i + 3] = z;
      }
    }
  }
}
