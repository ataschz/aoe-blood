import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game, maps, land, civs, unitName } from "../src/game.js";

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

test("El atlas tiene cada pose, dirección y construcción dentro de sus hojas", () => {
  const { ppu, size, tropa, campo } = JSON.parse(
    readFileSync(new URL("../art/atlas.json", import.meta.url)),
  );
  const check = ([layer, x, y, w, h]) => {
    assert(ppu[layer] > 30);
    assert(x >= 0 && y >= 0 && w > 0 && h > 0);
    assert(x + w <= size[0] && y + h <= size[1]);
  };
  for (const unit of ["peon", "lancero", "fusilero", "jinete"]) {
    assert.equal(tropa[unit].length, 18);
    for (const frame of tropa[unit]) {
      assert.equal(frame.length, 16);
      frame.forEach(check);
    }
  }
  for (const name of [
    "comandancia",
    "casa",
    "cuartel",
    "cuartel_b",
    "mangrullo",
    "granja",
    "frutales",
    "monte",
    "veta",
    "cantera",
    "obra",
    "ruina",
    "puente",
  ])
    check(campo[name]);
  Object.values(campo).forEach(check);
});
