import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game, maps } from "../src/game.js";
import { shore, land } from "../src/shore.js";

const engine = new WebAssembly.Module(
  readFileSync(new URL("../src/engine.wasm", import.meta.url)),
);
test("La orilla dibujada coincide con la que usa el motor", () => {
  for (let map = 0; map < maps.length; map++) {
    const g = new Game(engine, 0, map);
    for (let x = -40; x <= 40; x += 0.5)
      for (let z = -32; z <= 32; z += 0.5) {
        assert(Math.abs(shore(map, x, z) - g.cmd(11, map, x, z)) < 1e-9);
        assert.equal(land(map, x, z, 0.21), g.land(x, z, 0.21));
      }
  }
});
test("El motor rechaza construir sobre agua aunque la interfaz no lo haya filtrado", () => {
  const g = new Game(engine),
    worker = g.all(0).find((i) => g.w[i] === 1);
  assert.equal(g.cmd(2, worker, 6, 0, 0), -4);
});
test("Una partida guardada continúa exactamente igual, incluido el rival", () => {
  const a = new Game(engine, 1, 2, 3, 1);
  for (let t = 0; t < 2400; t++) a.step();
  const data = [...a.w];
  // Older saves only carry the rival's state in the ai field.
  const old = data.slice();
  old.fill(0, 28, 32);
  const ai = { aiTime: a.aiTime, raid: a.raid, round: a.round };
  const saved = { civ: 1, map: 2, enemy: 3, ai };
  const b = Game.restore(engine, { ...saved, data }),
    c = Game.restore(engine, { ...saved, data: old });
  for (let t = 0; t < 2400; t++) for (const g of [a, b, c]) g.step();
  assert.deepEqual(b.w, a.w);
  assert.deepEqual(c.w, a.w);
});
