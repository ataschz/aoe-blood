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
test("Las cinco civilizaciones aplican bonificaciones", () => {
  const games = civs.map((_, c) => new Game(engine, c));
  const [persia, turkey, china, byzantium, goths] = games;
  assert.equal(byzantium.w[36], 2430);
  assert.equal(goths.prices(2)[0], 35);
  games.forEach((g) => advance(g, 5));
  assert(china.w[4] > persia.w[4]);
  const strike = (g, kind) => {
    const enemy = g.cmd(0, 6, 1, -29, 22);
    const attacker = g.cmd(0, kind, 0, -29, 24);
    g.cmd(6, attacker, enemy);
    advance(g, 0.55);
    return g.w[enemy + 5] - g.w[enemy + 4];
  };
  assert(strike(persia, 4) > strike(china, 4));
  assert(strike(turkey, 3) > strike(byzantium, 3));
});
test("Una flecha tarda en impactar y puede fallar", () => {
  const g = new Game(engine);
  const archer = g.cmd(0, 3, 0, -33, 23),
    enemy = g.cmd(0, 1, 1, -27, 23);
  g.cmd(6, archer, enemy);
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
    const g = new Game(engine, 0, m),
      w = g.w;
    for (const i of g.all()) assert(land(m, w[i + 2], w[i + 3], w[i + 6]));
    advance(g, 400);
    assert.equal(w[2], 2);
  });
  test(name + " · Victoria con cuartel adicional, avance y asalto", () => {
    const g = new Game(engine, 0, m),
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
  });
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
