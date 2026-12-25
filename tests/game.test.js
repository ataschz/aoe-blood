import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game, maps, land, civs } from "../src/game.js";

const engine = new WebAssembly.Module(
  readFileSync(new URL("../src/engine.wasm", import.meta.url)),
);
const advance = (game, seconds) => {
  for (let t = 0; t < seconds * 20 && !game.w[2]; t++) game.step();
};
test("El módulo Blood se ejecuta sin servicios externos", () => {
  assert.deepEqual(WebAssembly.Module.imports(engine), []);
});
test("Las cinco facciones aplican bonificaciones", () => {
  const games = civs.map((_, c) => new Game(engine, c));
  const [portenos, liga, bonaerenses, litoral, interior] = games;
  assert.equal(litoral.w[36], 2430);
  assert.equal(interior.prices(2)[0], 35);
  games.forEach((g) => advance(g, 5));
  assert(bonaerenses.w[4] > portenos.w[4]);
  assert(litoral.w[5] > portenos.w[5]);
  assert(interior.w[6] > portenos.w[6]);
  const strike = (g, kind) => {
    const enemy = g.cmd(0, 6, 1, -29, 22);
    const attacker = g.cmd(0, kind, 0, -29, 24);
    g.cmd(6, attacker, enemy);
    advance(g, 0.55);
    return g.w[enemy + 5] - g.w[enemy + 4];
  };
  assert(strike(portenos, 4) > strike(bonaerenses, 4));
  assert(strike(liga, 3) > strike(litoral, 3));
});
test("Un disparo tarda en impactar y puede fallar", () => {
  const g = new Game(engine);
  const shooter = g.cmd(0, 3, 0, -33, 23),
    enemy = g.cmd(0, 1, 1, -27, 23);
  g.cmd(6, shooter, enemy);
  g.step();
  assert.equal(g.w[enemy + 4], 55);
  g.cmd(6, enemy, 0, -27, 29);
  advance(g, 0.45);
  assert.equal(g.w[enemy + 4], 55);
});
test("La construcción requiere tiempo y aumenta la población disponible", () => {
  const g = new Game(engine),
    w = g.w;
  const worker = g.all(0).find((i) => w[i] === 1 && !w[i + 7]);
  assert(!g.valid(6, -13, 14));
  assert(!g.valid(6, 0, 14));
  assert(g.valid(6, -13, 22));
  assert.equal(g.cmd(2, worker, 6, -13, 22), 1);
  assert.equal(w[5], 290);
  assert.equal(w[11], 28);
  advance(g, 14);
  assert.equal(w[11], 36);
});
test("La edad desbloquea la caballería y no se puede comprar dos veces", () => {
  const g = new Game(engine),
    w = g.w,
    base = g.bases[0],
    hall = g.all(0).find((i) => w[i] === 7);
  assert.equal(g.cmd(2, hall, 4), -5);
  assert.equal(g.cmd(2, base, 14), 1);
  assert.equal(g.cmd(2, base, 14), -1);
  advance(g, 25);
  assert.equal(w[9], 2);
  assert.equal(g.cmd(2, base, 14), -5);
  assert.equal(g.cmd(2, hall, 4), 1);
  advance(g, 13);
  assert(g.all(0).some((i) => w[i] === 4));
});
for (const [m, [name]] of maps.entries()) {
  test(name + " · Inicio en tierra firme y derrota por inactividad", () => {
    const g = new Game(engine, 0, m, 1, (m % 3) + 1),
      w = g.w;
    for (const i of g.all()) assert(land(m, w[i + 2], w[i + 3], w[i + 6]));
    advance(g, 400);
    assert.equal(w[2], 2);
  });
  for (const talent of [0, 2])
    test(
      name +
        " · Victoria con cuartel adicional, avance y asalto · " +
        (talent ? "Veteranía" : "Alpha anterior"),
      () => {
        const g = new Game(engine, 0, m, 1, talent),
          w = g.w;
        const worker = g.all(0).find((i) => w[i] === 1 && !w[i + 7]);
        g.cmd(2, g.bases[0], 14);
        g.cmd(2, worker, 7, -13, 22);
        for (let second = 0; second < 400 && !w[2]; second++) {
          const army = g.all(0);
          if (second === 18)
            g.order(
              [worker],
              army.find((i) => w[i] === 9),
              0,
              0,
            );
          if (second < 153) {
            for (const hall of army.filter((i) => w[i] === 7 && !w[i + 12])) {
              if (g.cmd(2, hall, 4) < 0) g.cmd(2, hall, 3);
            }
          }
          if (second >= 155 && second % 5 === 0)
            g.order(
              army.filter((i) => w[i] >= 2 && w[i] < 5),
              g.bases[1],
              0,
              0,
            );
          advance(g, 1);
        }
        assert.equal(w[2], 1);
      },
    );
}

test("El cuartel reserva población, cobra una vez y respeta el orden de la cola", () => {
  const g = new Game(engine),
    w = g.w,
    hall = g.all(0).find((i) => w[i] === 7);
  for (const kind of [3, 2, 2, 3, 2]) assert.equal(g.cmd(2, hall, kind), 1);
  const balance = w[4];
  assert.equal(g.cmd(2, hall, 2), -1);
  assert.equal(w[4], balance);
  assert.equal(w[12], 5);
  advance(g, 9);
  assert.equal(w[hall + 12], 2);
  assert.equal(w[12], 4);
  assert.equal(g.all(0).filter((i) => w[i] === 3).length, 3);
  advance(g, 33);
  assert.equal(w[10], 15);
  assert.equal(w[12], 0);
});

test("Cancelar cualquier puesto devuelve el coste y libera población sin desordenar la cola", () => {
  const g = new Game(engine, 4),
    w = g.w,
    hall = g.all(0).find((i) => w[i] === 7);
  for (const k of [3, 2, 3, 2, 2]) g.cmd(2, hall, k);
  const food = w[4];
  advance(g, 0.5);
  const time = w[hall + 13],
    before = w[4],
    gold = w[6];
  assert.equal(g.cmd(8, hall, 1), 1);
  assert.equal(w[4], before + 35);
  assert.equal(w[6], gold + 15);
  assert.equal(w[hall + 13], time);
  assert.deepEqual([...w.slice(hall + 14, hall + 18)], [3, 2, 2, 0]);
  assert.equal(g.cmd(8, hall, 4), -1);
  assert.equal(g.cmd(8, hall, 0), 1);
  assert.equal(w[12], 3);
  assert.equal(w[hall + 13], 8);
  assert.equal(w[hall + 12], 3);
  assert(w[4] > food);
});
test("La comandancia envía la cola al recurso y deja de hacerlo cuando se agota", () => {
  const g = new Game(engine),
    w = g.w,
    base = g.bases[0],
    mine = g.all(2).find((i) => w[i] === 12);
  for (let n = 0; n < 3; n++) g.cmd(2, base, 1);
  g.cmd(6, base, mine);
  const id = w[3];
  advance(g, 16);
  const fresh = g.all(0).filter((i) => w[i + 19] > id);
  assert.equal(fresh.length, 2);
  assert(fresh.every((i) => w[i + 7] === mine && w[i + 18] === 2));
  assert.equal(w[base + 7], 0);
  w[mine + 4] = 0;
  advance(g, 0.1);
  assert.equal(w[base + 22], 0);
  g.cmd(0, 6, 1, -33, 25);
  advance(g, 3);
  assert.equal(w[g.all(0).at(-1) + 7], 0);
});
test("Los nuevos peones reparan casas y completan obras", () => {
  const g = new Game(engine),
    w = g.w,
    base = g.bases[0],
    house = g.all(0).find((i) => w[i] === 6);
  w[house + 4] -= 50;
  w[house + 11] = 2;
  g.cmd(6, base, house);
  g.cmd(2, base, 1);
  advance(g, 22);
  assert.equal(w[house + 11], 0);
  assert.equal(w[house + 4], w[house + 5]);
});
test("El cuartel rechaza recursos, ordena marchar y cambia a un objetivo enemigo", () => {
  const g = new Game(engine),
    w = g.w,
    hall = g.all(0).find((i) => w[i] === 7);
  assert.equal(g.cmd(6, hall, g.all(2)[0]), -1);
  g.cmd(6, hall, 0, -20, 22);
  g.cmd(2, hall, 2);
  g.cmd(2, hall, 3);
  advance(g, 14);
  const unit = g.all(0).at(-1);
  assert(Math.hypot(w[unit + 2] + 20, w[unit + 3] - 22) < 0.6);
  g.cmd(6, hall, g.bases[1]);
  advance(g, 3);
  assert.equal(w[g.all(0).at(-1) + 23], g.bases[1]);
  g.cmd(7, hall);
  assert.equal(w[hall + 22], 0);
});

test("Las habilidades y la identidad de la montura sobreviven a la carga", () => {
  const [original, logistics, veteran, scout] = [0, 1, 2, 3].map(
    (skill) => new Game(engine, 0, 1, 1, skill),
  );
  assert.equal(logistics.w[5], original.w[5] + 100);
  assert.equal(logistics.w[17], original.w[17]);
  assert.equal(original.leader(), 0);
  assert.equal(veteran.w[veteran.leader() + 5], 190 * 1.15);
  assert.equal(veteran.w[veteran.leader(1) + 5], 190);
  for (const game of [veteran, scout]) {
    game.order([game.leader()], 0, -13, 28);
    advance(game, 1);
  }
  assert(scout.w[scout.leader() + 3] > veteran.w[veteran.leader() + 3]);
  original.w.set(veteran.w);
  assert.equal(original.leader(), veteran.leader());
  const slot = original.leader();
  original.w[slot] = 0;
  assert.equal(original.cmd(0, 4, 0, -13, 20), slot);
  assert.equal(original.leader(), 0);
  assert.equal(original.w[slot + 5], 190 * 1.15);
});
