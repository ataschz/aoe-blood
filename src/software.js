import * as T from "three";
import { model } from "./models.js";

const pitch = 38 / Math.hypot(38, 41);
const turns = 12,
  tile = 3.6,
  scale = 44;

// On software WebGL, render the actual 3D terrain and models once per map.
// Camera motion then only needs a cropped blit and depth-sorted actors.
function capture(renderer, scene, camera, width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  renderer.setSize(width, height, false);
  renderer.render(scene, camera);
  canvas
    .getContext("2d", { willReadFrequently: true })
    .drawImage(renderer.domElement, 0, 0);
  return canvas;
}
function cameraFor(span, height) {
  const camera = new T.OrthographicCamera(
    -span / 2,
    span / 2,
    height / 2,
    -height / 2,
    0.1,
    180,
  );
  camera.position.set(0, 38, 41);
  camera.lookAt(0, 0, 0);
  return camera;
}
function atlas(world) {
  const { game, renderer } = world;
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xfffaff, 0xe9c8b0, 1.66));
  const sun = new T.DirectionalLight(0xffedc8, 2.25);
  sun.position.set(-25, 35, 17);
  scene.add(sun);
  const frames = new Map();
  const width = 54,
    height = 8 * tile + 3 * 9;
  for (let team = 0; team <= 2; team++) {
    for (let k = team === 2 ? 10 : 1; k <= (team === 2 ? 13 : 9); k++) {
      const actor = model(k, game.civs[team], team, game.map, 93 + k);
      const n = team === 2 ? k : k - 5 + team * 5;
      const size = k <= 4 ? tile : 9;
      const y =
        k <= 4 ? (team * 4 + k - 1) * tile : 8 * tile + Math.floor(n / 6) * 9;
      const foot = size / 2 + (k <= 4 ? 0.65 : k === 5 ? 1.12 : 0.88);
      const sprites = [];
      for (let d = 0; d < (k <= 4 ? turns : 1); d++) {
        const x = k <= 4 ? d * tile : (n % 6) * size;
        const obj = actor.clone();
        obj.position.set(
          x + size / 2 - width / 2,
          0,
          (y + foot - height / 2) / pitch,
        );
        obj.rotation.y =
          k <= 4 ? (d * Math.PI * 2) / turns : world.heading(k, team);
        scene.add(obj);
        sprites.push({
          x: x * scale + 1,
          y: y * scale + 1,
          size: size * scale - 2,
          foot: foot * scale - 1,
        });
      }
      frames.set(team * 16 + k, sprites);
    }
  }
  const image = capture(
    renderer,
    scene,
    cameraFor(width, height),
    Math.round(width * scale),
    Math.round(height * scale),
  );
  scene.traverse((m) => m.geometry?.dispose());
  return { frames, image };
}
export class SoftwareView {
  constructor(field) {
    const canvas = document.createElement("canvas");
    Object.assign(canvas.style, {
      position: "fixed",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
    });
    field.before(canvas);
    field.style.opacity = 0;
    this.ctx = canvas.getContext("2d", {
      alpha: false,
      willReadFrequently: true,
    });
  }
  load(world) {
    const { renderer, scene, sun } = world;
    renderer.setPixelRatio(1);
    sun.position.set(-25, 35, 17);
    Object.assign(sun.shadow.camera, {
      left: -58,
      right: 58,
      top: 58,
      bottom: -58,
    });
    sun.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
    this.land = capture(
      renderer,
      scene,
      cameraFor(102.4, 83.2 * pitch),
      3072,
      Math.round(83.2 * pitch * 30),
    );
    this.atlas = atlas(world);
    renderer.setSize(1, 1, false);
  }
  resize() {
    this.ctx.canvas.width = innerWidth;
    this.ctx.canvas.height = innerHeight;
  }
  draw(world) {
    const c = this.ctx,
      { w } = world.game,
      unit = innerHeight / world.camera.top / 2;
    const { image, frames } = this.atlas;
    c.fillStyle = "#e9cd9f";
    c.fillRect(0, 0, innerWidth, innerHeight);
    c.drawImage(
      this.land,
      innerWidth / 2 - (world.x + 51.2) * unit,
      innerHeight / 2 - (world.z + 41.6) * unit * pitch,
      102.4 * unit,
      83.2 * unit * pitch,
    );
    const actors = [];
    const ellipse = (x, y, r, color, fill = false) => {
      c.beginPath();
      c.ellipse(x, y, r, r * pitch, 0, 0, 2 * Math.PI);
      if (fill) {
        c.fillStyle = color;
        c.fill();
      } else {
        c.lineWidth = 2;
        c.strokeStyle = color;
        c.stroke();
      }
    };
    for (const [i, o] of world.objects) {
      const m = o.mesh,
        pos = m.position;
      const [x, y] = world.screen(pos.x, pos.y, pos.z);
      if (
        x < -5 * unit ||
        x > innerWidth + 5 * unit ||
        y < -4 * unit ||
        y > innerHeight + 6 * unit
      )
        continue;
      const sprites = frames.get(w[i + 1] * 16 + w[i]);
      const dir = Math.round((m.rotation.y * turns) / (2 * Math.PI));
      const sprite = sprites[((dir % turns) + turns) % turns] ?? sprites[0];
      const factor = unit / scale;
      const size = sprite.size * factor;
      const sy = world.screen(pos.x, o.shadow.position.y, pos.z)[1];
      c.drawImage(
        world.shade.image,
        x - unit * o.shadow.scale.x,
        sy - unit * o.shadow.scale.x * pitch,
        unit * o.shadow.scale.x * 2,
        unit * o.shadow.scale.x * 2 * pitch,
      );
      if (o.ring.visible)
        ellipse(
          x,
          sy,
          unit * o.ring.scale.x,
          "#" + o.ring.material.color.getHexString(),
        );
      actors.push({ z: w[i] === 9 ? -100 : pos.z, x, y, size, sprite, m });
    }
    actors.sort((a, b) => a.z - b.z);
    for (const { x, y, size, sprite: s, m } of actors) {
      c.save();
      c.translate(x, y);
      c.rotate(m.rotation.z + m.rotation.x * 0.32);
      c.scale(1, m.scale.y);
      c.drawImage(
        image,
        s.x,
        s.y,
        s.size,
        s.size,
        -size / 2,
        (-s.foot * unit) / scale,
        size,
        size,
      );
      c.restore();
    }
    const overlay = (m) => {
      const v = m.position;
      const [x, y] = world.screen(v.x, v.y, v.z);
      c.globalAlpha = m.material.opacity;
      ellipse(
        x,
        y,
        m.scale.x * unit,
        "#" + m.material.color.getHexString(),
        m === world.ghost,
      );
      c.globalAlpha = 1;
    };
    if (world.ghost) overlay(world.ghost);
    for (const f of world.fx) {
      if (!f.v && f.tx === undefined) {
        overlay(f.m);
        continue;
      }
      const v = f.m.position;
      const [x, y] = world.screen(v.x, v.y, v.z);
      c.fillStyle = "#" + f.m.material.color.getHexString();
      c.save();
      c.translate(x, y);
      c.rotate(f.v ? f.t * 6 : Math.atan2((f.tz - f.z) * pitch, f.tx - f.x));
      c.fillRect(
        -unit * 0.16,
        -unit * 0.045,
        unit * (f.v ? 0.17 : 0.44),
        Math.max(2, unit * 0.09),
      );
      c.restore();
    }
  }
}
