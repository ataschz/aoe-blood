import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game } from "../src/game.js";
import { FIELDS, paths, pieces, SITES, souls, stage } from "../src/plano.js";
import { land } from "../src/shore.js";
import { Life } from "../src/vida.js";

const engine = new WebAssembly.Module(
  readFileSync(new URL("../src/engine.wasm", import.meta.url)),
);
const levels = (n) => new Array(10).fill(n);
const village = (map, l, troops = [12, 8, 3]) =>
  Game.village(engine, { map, civ: 3, hero: true, troops, levels: l });
const life = (map, l, o = {}) =>
  new Life({
    id: 7,
    map,
    levels: l,
    troops: [12, 8, 3],
    hero: true,
    tint: [1, 1, 1],
    busy: [],
    solid: [],
    ...o,
  });

test("Los edificios están donde dice el plano, en los cuatro terrenos", () => {
  for (const map of [0, 1, 2, 3]) {
    const game = village(map, levels(1), [0, 0, 0]),
      { w } = game,
      places = game.all(0).map((i) => [w[i + 2], w[i + 3]]);
    for (const [n, [x, z]] of SITES.entries()) {
      assert(land(map, x, z, 0.5), `obra ${n} en el mapa ${map}`);
      if (FIELDS.includes(n) || n === 8) continue;
      assert(
        places.some(([a, b]) => Math.hypot(a - x, b - z) < 0.6),
        `obra ${n} en el mapa ${map}: ${JSON.stringify(places)}`,
      );
    }
  }
});
test("Un asentamiento crece hasta metrópoli, y con él su gente", () => {
  const seen = [1, 2, 4, 6, 8].map((n) => stage(levels(n)));
  assert.deepEqual(seen, [1, 1, 2, 3, 4]);
  assert.equal(stage([1, 1, 0, 0, 0, 1, 0, 0, 0, 0]), 0);
  let before = 0,
    people = 0;
  for (let n = 1; n <= 10; n++) {
    assert(souls(levels(n)) > before);
    before = souls(levels(n));
    const crowd = life(1, levels(n)).agents.filter(
      (a) => a.go === "errand",
    ).length;
    assert(crowd >= people, `nivel ${n}`);
    people = crowd;
  }
});
test("Nadie camina sobre el agua ni se pierde", () => {
  for (const map of [0, 1, 2, 3])
    for (const l of [[1, 1, 0, 0, 0, 1, 0, 0, 0, 0], levels(4), levels(10)]) {
      const place = life(map, l);
      for (let t = 0; t < 1200; t++) {
        place.step(0.1);
        for (const a of place.agents) {
          assert(Number.isFinite(a.x + a.z + a.angle + a.step), a.kind);
          if (t % 40 === 0 && a.go !== "drill")
            assert(
              land(map, a.x, a.z, 0.05),
              `${a.kind} ${a.go} en ${a.x.toFixed(1)}, ${a.z.toFixed(1)} mapa ${map}`,
            );
        }
      }
      for (const a of place.agents) assert(place.frame(a), a.kind);
    }
});
test("Cada recurso tiene su lugar en el campo y crece con el nivel", () => {
  for (const n of FIELDS) {
    const only = (k) => levels(0).map((_, i) => (i === n ? k : 0)),
      count = (k) => pieces(1, only(k)).length - pieces(1, levels(0)).length;
    assert(count(1) > 0);
    assert(count(10) > count(1));
    // Out of town, with trodden ground and people at work.
    assert(SITES[n][1] < 0);
    assert(paths(only(1))(...SITES[n]) < 0);
    const place = life(1, only(3));
    assert(place.agents.some((a) => a.kind === "peon"));
    assert(place.sources.length === 1);
  }
});
