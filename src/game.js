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
  "Monte",
  "Veta de oro",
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
export const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
// Every rule of the match lives in the Blood engine. This class only shares its
// memory with the interface and turns numbers into friendlier calls.
const WORLD = 8192,
  AUX = 9600,
  GRID = 160 * 128 * 27 + 64,
  EVENTS = 6000,
  IDS = 9001;
export class Game {
  static restore(module, { civ, map, enemy, data, ai }) {
    if (
      !Array.isArray(data) ||
      data.length !== WORLD ||
      !Number.isInteger(data[0]) ||
      data[0] > 6000 ||
      !skills[data[13]]
    )
      throw new Error("Partida incompatible");
    const game = new Game(module, civ, map, enemy);
    game.w.set(data);
    // Saves from before the rival moved to Blood keep these outside the buffer.
    game.w.set([map + 1, ai.aiTime, ai.raid, ai.round], 28);
    // Initial rosters can differ between releases. Resolve entity IDs from the save.
    game.bases = game.findBases();
    if (!game.bases.every(Boolean)) throw new Error("Falta una comandancia");
    return game;
  }
  constructor(module, civ = 0, map = 0, enemy = (civ + 1) % 5, skill = 0) {
    const engine = new WebAssembly.Instance(module).exports;
    const bytes = (WORLD + AUX) * 8 + GRID * 2;
    const ptr = engine.memory.grow(Math.ceil(bytes / 65536)) * 65536,
      aux = ptr + WORLD * 8,
      grid = aux + AUX * 8;
    const { buffer } = engine.memory;
    this.w = new Float64Array(buffer, ptr, WORLD);
    this.aux = new Float64Array(buffer, aux, AUX);
    // Positions before the last step, for the renderer to interpolate.
    this.previous = this.aux.subarray(0, 6000);
    this.cmd = (op, a = 0, b = 0, c = 0, d = 0) =>
      engine.command(ptr, WORLD, op, a, b, c, d);
    this.advance = (dt) => engine.advance(ptr, WORLD, aux, AUX, grid, GRID, dt);
    this.march = (count, target, x, z) =>
      engine.order(ptr, WORLD, aux, AUX, count, target, x, z);
    this.map = map;
    this.civs = [civ, enemy];
    this.events = [];
    engine.start(ptr, WORLD, civ, map, enemy, skill);
    this.bases = this.findBases();
  }
  get aiTime() {
    return this.w[29];
  }
  get raid() {
    return this.w[30];
  }
  get round() {
    return this.w[31];
  }
  findBases() {
    return [0, 1].map((team) => this.all(team).find((i) => this.w[i] === 5));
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
  order(ids, j = 0, x = 0, z = 0) {
    this.aux.set(ids, IDS);
    this.march(ids.length, j, x, z);
  }
  valid(k, x, z) {
    return this.cmd(9, k, x, z) === 1;
  }
  land(x, z, margin = 0) {
    return this.cmd(10, x, z, margin) === 1;
  }
  step(dt = 0.05) {
    if (this.w[2]) return;
    this.advance(dt);
    const { aux } = this;
    for (let n = 0, e = EVENTS + 1; n < aux[EVENTS]; n++, e += 10) {
      const [what, x, z, k, tx, tz, flight, i, j] = aux.subarray(e, e + 9);
      if (what === 1) this.events.push({ raid: true });
      else if (what === 2) this.events.push({ x, z, k, tx, tz, flight });
      else if (what === 3) this.events.push({ death: true, x, z, k });
      else this.events.push({ x, z, k, tx, tz, i, j });
    }
  }
}
