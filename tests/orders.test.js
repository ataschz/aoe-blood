import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game } from "../src/game.js";
import { intent, producer } from "../src/orders.js";

const engine = new WebAssembly.Module(
  readFileSync(new URL("../src/engine.wasm", import.meta.url)),
);
test("El clic derecho distingue trabajo, combate, reunión y objetivos inválidos", () => {
  const game = new Game(engine),
    {
      w,
      bases: [base, rival],
    } = game;
  const find = (k) => game.all().find((i) => w[i] === k);
  const hall = find(7),
    worker = find(1),
    food = find(10),
    fighter = find(3),
    house = find(6);
  assert(producer(w, base));
  assert(producer(w, hall));
  assert(!producer(w, rival));
  assert(intent(game, [hall], food).error);
  assert(intent(game, [fighter], house).error);
  assert(intent(game, [base], worker).error);
  assert(intent(game, [base], 0, 0, 0).error);
  assert(intent(game, [], rival).error);
  assert.equal(intent(game, [hall], rival).label, "Atacar · Comandancia");
  assert.equal(intent(game, [base], food).label, "Recolectar · Frutales");
  assert.equal(intent(game, [worker, fighter], food).rally, false);
  assert.equal(intent(game, [base], 0, -18, 22).rally, true);
  w[house + 4]--;
  assert.equal(intent(game, [worker], house).label, "Reparar · Casa");
  w[house + 11] = 4;
  assert.equal(intent(game, [base], house).label, "Construir · Casa");
});

test("Una partida restaurada conserva destino y producción independientes en cada edificio", () => {
  const group = new Game(engine),
    base = group.bases[0],
    hall = group.all(0).find((i) => group.w[i] === 7),
    tree = group.all(2).find((i) => group.w[i] === 11);
  group.cmd(6, base, tree);
  group.cmd(6, hall, 0, -20, 22);
  group.cmd(2, base, 1);
  group.cmd(2, hall, 2);
  const restored = new Game(engine);
  restored.w.set(JSON.parse(JSON.stringify([...group.w])));
  for (let t = 0; t < 280; t++) restored.step();
  const [worker, lancer] = restored.all(0).slice(-2);
  const { w } = restored;
  assert.equal(w[worker + 7], tree);
  assert.equal(w[lancer + 8], -20);
  assert.equal(w[lancer + 9], 22);
});
