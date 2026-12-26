import { test } from "node:test";
import assert from "node:assert/strict";
import { Meter, cardName, quantile } from "../src/medidor.js";

test("El medidor cuenta cuadros, tirones y descansos", () => {
  const m = new Meter();
  let t = 1000;
  for (let i = 0; i < 300; i++) m.frame("batalla", (t += 16), 4, 60);
  let r = m.read();
  assert.ok(Math.abs(r.now - 62.5) < 0.1 && Math.abs(r.work - 4) < 0.01);
  assert.equal(r.jumps, 0);
  for (let i = 0; i < 4; i++) m.frame("batalla", (t += 80), 30, 60);
  r = m.read();
  assert.equal(r.jumps, 4);
  assert.ok(Math.abs(r.low - 12.5) < 0.1, "el 1 % más lento");
  assert.ok(r.mean > r.low && r.mean < 62.5);
  // Coming back from another tab is not a slow picture.
  m.frame("batalla", (t += 60_000), 4, 60);
  assert.equal(m.read().jumps, 4);
  assert.equal(m.resting(t + 500), false);
  assert.equal(m.resting(t + 1500), true);
  m.frame("pueblo", (t += 16), 2, 30);
  assert.equal(m.read(), null);
});

test("La muestra que se envía es corta, se vacía y no dice quién juega", () => {
  const m = new Meter();
  assert.equal(m.harvest(), null);
  for (let i = 1; i <= 400; i++) m.frame("pueblo", i * 33, 5, 30);
  for (let i = 1; i <= 20; i++) m.frame("batalla", 14_000 + i * 16, 5, 60);
  m.answered("estado", 90, true, 2048);
  m.fault(new Error("Falló https://ataschz.me/dominios?sala=AAAAA algo"));
  m.fault("Falló … algo");
  const { scenes, errors, gpu } = m.harvest();
  assert.deepEqual(errors, ["Falló … algo"]);
  assert.equal(gpu, "");
  assert.equal(scenes.length, 1);
  assert.deepEqual(Object.keys(scenes[0]).sort(), [
    "cap",
    "fps",
    "low",
    "ping",
    "scene",
    "seconds",
    "work",
  ]);
  assert.equal(scenes[0].fps, 30.3);
  assert.equal(m.harvest(), null);
});

test("La frecuencia de la pantalla sale de sus propios latidos", () => {
  const m = new Meter();
  for (let i = 0; i < 90; i++) m.beat(1000 + (i * 1000) / 144);
  assert.equal(m.hertz, 144);
  const slow = new Meter();
  for (let i = 0; i < 90; i++) slow.beat(1000 + i * 200);
  assert.equal(slow.hertz, 0);
  assert.equal(quantile([0, 5, 5], 0.5), 1);
});

test("El nombre de la placa queda legible", () => {
  assert.equal(
    cardName(
      "ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (0x5917), OpenGL 4.6)",
    ),
    "Mesa Intel UHD Graphics 620",
  );
  assert.equal(
    cardName(
      "ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 (0x00001F82) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    ),
    "NVIDIA GeForce GTX 1650",
  );
  assert.equal(cardName("Apple GPU"), "Apple GPU");
});
