import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game, maps, land, civs, unitName } from "../src/game.js";
import { model } from "../src/models.js";

const engine = new WebAssembly.Module(
  readFileSync(new URL("../src/engine.wasm", import.meta.url)),
);
test("Cada facción tiene sus especialidades y puede desplegar ambos caudillos en los cuatro mapas", () => {
  assert.equal(civs.length, 5);
  for (const [faction, civ] of civs.entries()) {
    assert.equal(unitName(civ[4], faction), civ[5]);
    assert.equal(unitName(civ[6], faction), civ[7]);
    for (const map of maps.keys()) {
      const g = new Game(engine, faction, map, (faction + 1) % 5, 1);
      const { w } = g;
      for (const team of [0, 1]) {
        const id = g.leader(team);
        assert.equal(w[id], 4);
        assert.equal(w[id + 1], team);
        assert(land(map, w[id + 2], w[id + 3], w[id + 6]));
      }
    }
    for (let k = 1; k <= 9; k++) {
      const actor = model(k, faction, 0, 0, 123);
      for (const attr of ["position", "color", "normal"])
        assert(actor.geometry.attributes[attr].array.every(Number.isFinite));
      actor.geometry.dispose();
    }
  }
});

test("Al cargar se identifican las dos comandancias con y sin líderes montados", () => {
  for (const skill of [0, 1, 2, 3]) {
    const before = new Game(engine, 4, 0, 1, skill);
    for (let i = 0; i < 140; i++) before.step();
    const { aiTime, raid, round } = before;
    const after = Game.restore(engine, {
      civ: 4,
      map: 0,
      enemy: 1,
      data: Array.from(before.w),
      ai: { aiTime, raid, round },
    });
    assert.deepEqual(after.bases, before.bases);
    assert.deepEqual(after.w, before.w);
    assert.equal(after.leader(), before.leader());
    for (let i = 0; i < 140; i++) {
      after.step();
      before.step();
    }
    assert.deepEqual(after.w, before.w);
  }
});
