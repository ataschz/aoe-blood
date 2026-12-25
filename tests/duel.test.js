import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Game, random } from "../src/game.js";
import { Duel } from "../src/duel.js";

const engine = new WebAssembly.Module(
  readFileSync(new URL("../src/engine.wasm", import.meta.url)),
);
const field = (me) => new Game(engine, 2, 0, 2, 1, { me, foe: 2 });
// A server without network: collects orders and returns them in turns.
function player(me, server) {
  const link = Object.create(Duel.prototype);
  Object.assign(link, { queue: [], have: 0, played: 0, step: 0 });
  link.send = ({ t, c, n, h }) => {
    if (t === "o") server.pending.push([me, JSON.parse(JSON.stringify(c))]);
    if (t === "h") server.hashes[me].set(n, h);
  };
  const game = field(me);
  game.link = link;
  return { game, link };
}

test("Dos navegadores que reciben las mismas órdenes juegan la misma partida", () => {
  const server = { pending: [], hashes: [new Map(), new Map()] },
    log = [],
    rand = random(7),
    pick = (list) => list[Math.floor(rand() * list.length)],
    pair = [player(0, server), player(1, server)];
  const run = ({ game, link }) => {
    // The spare turn kept for poor connections is not needed here.
    do link.buffering = false;
    while (link.advance(game));
  };
  let accepted = 0;
  for (let n = 1; n <= 3000 && !pair[0].game.w[2]; n++) {
    for (const { game } of pair) {
      const { w, me } = game;
      if (rand() > 0.2) continue;
      const own = game.all(me),
        any = game.all();
      const [x, z] = [rand() * 78 - 39, rand() * 62 - 31];
      const halls = own.filter((i) => w[i] === 5 || w[i] === 7);
      const command = pick([
        [1, [pick(own)], 0, pick([1, 2, 3, 4, 6, 7, 8, 14]), x, z],
        [1, [pick(halls)], 0, pick([1, 2, 3])],
        [2, own.filter(() => rand() < 0.4), pick(any), 0, x, z],
        [2, own.filter((i) => w[i] > 1 && w[i] < 5), 0, 0, x, z],
        [2, own.filter((i) => w[i] === 1), pick(any), 0, x, z],
        [3, [pick(own)]],
        [4, [pick(halls)], rand() < 0.5 ? pick(any) : 0, 0, x, z],
        [6, [pick(halls)], 0, 1],
      ]);
      accepted += game.act([command])[0] > 0;
    }
    log.push(server.pending);
    server.pending = [];
    // The second player receives turns in bursts, like a poor connection.
    for (const { link } of pair) link.queue.push(log[n - 1]);
    run(pair[0]);
    if (n % 7 === 0) run(pair[1]);
  }
  run(pair[1]);
  assert(accepted > 300);
  assert.deepEqual(pair[0].game.w, pair[1].game.w);
  assert(server.hashes[0].size > 5);
  assert.deepEqual(server.hashes[0], server.hashes[1]);
  // Reloading the page replays the log from the first turn.
  const late = player(0, server);
  late.link.queue.push(...log);
  run(late);
  assert.equal(late.game.fingerprint(), pair[0].game.fingerprint());
});

test("Probar una orden no cambia la partida hasta que vuelve en un turno", () => {
  const server = { pending: [], hashes: [new Map(), new Map()] },
    { game } = player(1, server),
    before = game.fingerprint(),
    base = game.bases[1];
  assert.deepEqual(
    game.act(Array(7).fill([1, [base], 0, 1])).map((r) => r > 0),
    [true, true, true, true, true, false, false],
  );
  assert.equal(game.fingerprint(), before);
  assert.equal(server.pending.length, 5);
  // What reaches the server is complete, even for orders without a place.
  assert.deepEqual(server.pending[0], [1, [1, [base], 0, 1, 0, 0]]);
  assert.equal(game.act([[1, [game.bases[0]], 0, 1]])[0], -1);
});

test("En un duelo no juega la máquina y los dos caudillos tienen su habilidad", () => {
  const g = field(1);
  for (let t = 0; t < 4800; t++) g.step();
  assert.equal(g.w[2], 0);
  assert.equal(g.all(1).filter((i) => g.w[i] <= 4).length, 11);
  assert.equal(g.w[g.leader(0) + 5], 190);
  assert.equal(g.w[g.leader(1) + 5], 190 * 1.15);
  assert.notEqual(g.skins[0], g.skins[1]);
});
