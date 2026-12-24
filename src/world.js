import * as T from "three";
import { Batch, tree, palm, model } from "./models.js";
import { clamp, river, shore, bridge, random } from "./game.js";

const rand = random(442);
const samples = Float32Array.from({ length: 65536 }, rand);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (x) => x * x * (3 - 2 * x);
function noise(x, z) {
  const a = Math.floor(x),
    b = Math.floor(z),
    u = smooth(x - a),
    v = smooth(z - b),
    i = (a + b * 256) & 65535;
  return mix(
    mix(samples[i], samples[(i + 1) & 65535], u),
    mix(samples[(i + 256) & 65535], samples[(i + 257) & 65535], u),
    v,
  );
}
export function height(map, x, z) {
  const d = shore(map, x, z);
  if (map === 2 && d < 0) return -d * (0.8 + 1.4 * noise(x * 0.51, z * 0.51));
  const slope = Math.min(
    1,
    Math.hypot(Math.abs(x) - 13, Math.abs(z) - 14) / 17,
  );
  const bump =
    (noise(x * 0.24, z * 0.24) - 0.5) * 0.49 * slope +
    0.049 * noise(x * 1.67, z * 1.67);
  const outer = Math.max(0, Math.abs(x) - 38, Math.abs(z) - 30);
  return (
    bump +
    clamp(d * 0.35, -1.2, 0) +
    outer * (0.42 + 0.5 * noise(x * 0.25, z * 0.25))
  );
}
export const ground = (m, x, z) =>
  m === 0 && bridge(z) && shore(m, x, z) < 1 ? 0.18 : height(m, x, z);
function pathDistance(x, z) {
  if (z < 0) {
    z = -z;
    x = -x;
  }
  const a = x + 13,
    b = z - 14;
  return Math.min(
    Math.hypot(a, b) - 2.54,
    Math.abs(b - 2.44 - 0.64 * Math.sin(a * 0.5) + a * 0.17) +
      Math.max(0, -a - 13),
    Math.abs(a + b * 0.78 + 3.1) + Math.max(0, b - 10, -b - 1),
    Math.abs(a + 0.59 * b - 1.6) + Math.max(0, b - 2, -b - 6),
    Math.abs(b - a * 0.43 - 1.82) + Math.max(0, a - 7, -a + 1),
    Math.abs(a + 0.66 * b + 6.9) + Math.max(0, b - 3, -b - 5),
  );
}
function texture(map) {
  const canvas = document.createElement("canvas"),
    W = 2048,
    H = 1664;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d"),
    img = ctx.createImageData(W, H);
  const palettes = [
    [
      [92, 117, 43],
      [172, 171, 69],
      [211, 162, 94],
      [234, 191, 126],
    ],
    [
      [58, 99, 41],
      [144, 175, 69],
      [183, 152, 79],
      [216, 184, 121],
    ],
    [
      [110, 132, 142],
      [197, 216, 218],
      [230, 235, 239],
      [162, 152, 136],
    ],
    [
      [48, 102, 61],
      [139, 157, 49],
      [203, 175, 89],
      [214, 178, 115],
    ],
  ];
  const [base, grass, dirt, sand] = palettes[map];
  const r = random(71);
  for (let row = 0; row < H; row++)
    for (let col = 0; col < W; col++) {
      const x = (col - W / 2) / 20,
        z = (row - H / 2) / 20,
        idx = (row * W + col) * 4;
      const d = shore(map, x, z);
      const n =
        noise(x * 0.24, z * 0.24) * 0.46 +
        noise(x * 0.63, z * 0.63) * 0.26 +
        noise(x * 2.7, z * 2.7) * 0.18 +
        noise(x * 7, z * 7) * 0.1;
      const a = clamp(n * 2.8 - 0.67, 0, 1),
        b = clamp((n - 0.51) * 5 + (map === 0 ? 0.34 : -0.29), 0, 1);
      const path = pathDistance(x, z) + n * 1.23 - 0.63 + (r() - 0.5) * 0.27;
      const p = clamp(1.44 - path * 1.43, 0, 1);
      const beach = map === 2 ? 0 : clamp(1.64 - d + n - 0.5, 0, 1);
      const speckle =
        (r() - 0.5) * 21 +
        (noise(x * 4.6, z * 4.6) - 0.5) * 20 +
        (n - 0.5) * 31;
      for (let k = 0; k < 3; k++) {
        let c = mix(mix(base[k], grass[k], a), dirt[k], b);
        c = mix(c, sand[k], Math.max(p, beach));
        img.data[idx + k] = c + speckle;
      }
      img.data[idx + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
function landscape(scene, game) {
  const map = game.map,
    geo = new T.PlaneGeometry(102.4, 83.2, 410, 332).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setY(i, height(map, p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const tex = texture(map);
  const land = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({ map: tex, roughness: 1 }),
  );
  land.receiveShadow = true;
  scene.add(land);
  let water;
  if (map === 0 || map === 3) {
    water = new T.Mesh(
      new T.PlaneGeometry(84, 78, 1, 1).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        uniforms: { clock: { value: 0 }, mode: { value: map } },
        vertexShader: `varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec3 pos;uniform float clock;uniform float mode;
   float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.545);}
   float value(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
   void main(){
    float x=pos.x,z=pos.z;
    float d=2.75+.32*sin(z*.7)-abs(x-2.25*sin((z-14.)*.185)-1.15*sin((z-14.)*.27));
    if(mode>2.)d=7.2-min(length((pos.xz-vec2(2.,15.))*vec2(1.12,.71)),length((pos.xz+vec2(3.,15.))*vec2(1.12,.71)));
    if(d<.05)discard;
    vec2 p=pos.xz*vec2(2.85,13.2);
    float n=value(p+vec2(clock*.36,clock*.83))*.5+value(p*1.3-clock*.53)*.5;
    float waves=sin(28.*n+clock*.61);
    vec3 col=mix(vec3(.32,.81,.76),vec3(.025,.44,.51),smoothstep(.0,2.7,d+value(pos.xz)*.55));
    col+=.019*waves+.05*value(pos.xz*5.);
    col+=smoothstep(.76,.9,n)*.65+(.36+.24*waves)*(1.-smoothstep(.38,.72,d+n*.19));
    gl_FragColor=vec4(col,1.);
   }`,
      }),
    );
    water.position.y = -0.146;
    scene.add(water);
  }
  const r = random(218),
    w = game.w;
  const nearby = game.all().filter((i) => w[i] > 4);
  for (let xx = -48; xx < 48; xx += 12)
    for (let zz = -36; zz < 36; zz += 12) {
      const b = new Batch(33 + xx * 414 + zz);
      for (let i = 0; i < 460; i++) {
        const x = xx + r() * 12,
          z = zz + r() * 12,
          d = shore(map, x, z),
          y = height(map, x, z);
        const busy = nearby.some(
          (j) =>
            (w[j + 2] - x) ** 2 + (w[j + 3] - z) ** 2 < (w[j + 6] + 0.85) ** 2,
        );
        if (busy || d < -0.69) continue;
        const path = pathDistance(x, z);
        const edge = Math.max(Math.abs(x) - 37, Math.abs(z) - 29);
        if ((d < 0.92 || edge > 0 || r() < 0.032) && r() < 0.57) {
          const s =
            edge > 0
              ? r() * 2 + 0.4
              : d < 0.92
                ? 0.14 + r() * 0.45
                : r() * 0.15 + 0.05;
          b.oval(
            [0x998267, 0xb69576, 0xe6c79a, 0x897a68][i % 4],
            x,
            y - 0.025,
            z,
            s,
            s * (0.42 + r() * 0.45),
            s * 0.82,
            r(),
            r(),
            r(),
          );
          continue;
        }
        if (d < 0 || path < 0.75) continue;
        const density = noise(x * 0.3, z * 0.3);
        const center = Math.min(
          ...game.bases.map((j) => Math.hypot(x - w[j + 2], z - w[j + 3])),
        );
        if (
          (center > 10 || d < 1.6) &&
          r() < (density > 0.65 ? 0.068 : 0.011) &&
          d > 0.61 &&
          d < 1000 &&
          !(map === 0 && bridge(z) && d < 3)
        ) {
          const s = 0.62 + r() * 0.73;
          if (map === 0 && r() < 0.57) palm(b, x, y - 0.08, z, s);
          else
            tree(
              b,
              x,
              y - 0.07,
              z,
              s,
              map === 2 ? 2 : map === 0 && r() < 0.47 ? 0 : 1,
            );
        } else if (density < 0.54 && map !== 2) {
          const color = [0x8c9a35, 0xcac052, 0xe8c666, 0x77922d, 0x617f2b][
            i % 5
          ];
          for (let n = 0; n < 6; n++) {
            const a = x + r() * 0.33,
              h = 0.06 + r() * 0.22,
              t = z + r() * 0.33;
            b.tri(
              color,
              [a - 0.046, y - 0.024, t],
              [a + 0.044, y - 0.024, t],
              [a + r() * 0.24 - 0.1, y + h, t + r() * 0.14],
            );
          }
          if (i % 13 === 1)
            b.oval(0xffda49, x, y + 0.17, z, 0.068, 0.075, 0.078);
        }
      }
      if (b.p.length) {
        const mesh = b.mesh();
        mesh.castShadow = b.p.length > 4200;
        scene.add(mesh);
      }
    }
  if (map === 0)
    for (const z of [-14, 14]) {
      const b = new Batch(),
        x = river(z);
      for (let i = -16; i <= 16; i++) {
        const a = x + i * 0.255;
        b.box(i % 3 ? 0xb4804c : 0xc79558, a, 0.086, z, 0.246, 0.21, 3.55);
        for (const s of [-1, 1]) {
          if (i % 4 === 0) b.cyl(0x71442b, a, 0.14, z + s * 1.7, 0.106, 1.63);
          b.box(0x70442c, a, 0.64, z + s * 1.7, 0.26, 0.115, 0.115);
        }
      }
      scene.add(b.mesh());
    }
  for (const i of game.bases) {
    const b = new Batch(),
      s = w[i + 1] ? -1 : 1;
    for (const [x, z, k] of [
      [-4, -2, 0],
      [-4.5, -1, 0],
      [-9, -5, 1],
      [3.3, -4.4, 0],
      [6.9, -3, 1],
      [7.8, -4.8, 1],
      [-1, -5.7, 0],
      [-8.9, 6.1, 1],
      [-6.3, 6.3, 0],
      [-3.4, 1.2, 0],
    ]) {
      const a = w[i + 2] + x * s,
        d = w[i + 3] + z * s,
        y = height(map, a, d);
      if (map === 0 && k) palm(b, a, y, d, 1.07);
      else tree(b, a, y, d, 0.93, map === 2 ? 2 : k);
    }
    scene.add(b.mesh());
  }
  return { water, tex };
}
const ring = new T.RingGeometry(0.977, 1, 96).rotateX(-Math.PI / 2);
const circle = new T.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
function disc(radius, color, opacity, filled = false) {
  const m = new T.Mesh(
    filled ? circle : ring,
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  m.scale.setScalar(radius);
  return m;
}
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d"),
    g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, "#1c1027bb");
  g.addColorStop(0.52, "#2c171a80");
  g.addColorStop(1, "#36221300");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
export class World {
  constructor(canvas) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 180);
    this.shade = shadowTexture();
    const gl = renderer.getContext();
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    this.software =
      debug &&
      /SwiftShader|llvmpipe|Software Renderer/i.test(
        gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
      );
    if (this.software) {
      renderer.shadowMap.autoUpdate = false;
      this.cache = new T.WebGLRenderTarget(1, 1, {
        samples: 4,
        depthTexture: new T.DepthTexture(1, 1),
        colorSpace: T.SRGBColorSpace,
      });
    }
  }
  load(game) {
    if (this.scene) {
      this.sun.shadow.dispose();
      this.scene.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
      this.tex.dispose();
    }
    const scene = (this.scene = new T.Scene());
    this.game = game;
    this.objects = new Map();
    this.fx = [];
    this.ghost = null;
    this.x = -11.65;
    this.z = 14.65;
    this.zoom = 1;
    scene.background = new T.Color(0xe9cd9f);
    const sun = (this.sun = new T.DirectionalLight(0xffedc8, 2.25));
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -27,
      right: 27,
      top: 27,
      bottom: -27,
      near: 1,
      far: 110,
    });
    sun.shadow.bias = -0.00032;
    sun.shadow.normalBias = 0.023;
    sun.shadow.radius = 2;
    scene.add(sun, sun.target, new T.HemisphereLight(0xfffaff, 0xe9c8b0, 1.66));
    Object.assign(this, landscape(scene, game));
    if (this.software) {
      // Keep terrain and architecture in a depth-aware background pass. Units
      // still go behind buildings, and the river shader remains animated.
      const surface = new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          uniforms: {
            colorTex: { value: this.cache.texture },
            depthTex: { value: this.cache.depthTexture },
          },
          vertexShader: `varying vec2 coord;
         void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
          fragmentShader: `varying vec2 coord;
         uniform sampler2D colorTex,depthTex;
         void main(){
          gl_FragDepth=texture2D(depthTex,coord).x;
          gl_FragColor=texture2D(colorTex,coord);
          #include <colorspace_fragment>
         }`,
        }),
      );
      surface.layers.set(1);
      surface.frustumCulled = false;
      surface.renderOrder = -100;
      scene.add(surface);
      scene.children
        .filter((m) => m.isLight)
        .forEach((m) => m.layers.enableAll());
      this.water?.layers.set(1);
      this.cacheKey = null;
    }
    this.resize();
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight, false);
    const size = this.renderer.getDrawingBufferSize(new T.Vector2());
    this.cache?.setSize(size.x, size.y);
    this.cacheKey = null;
    this.focus();
  }
  focus() {
    const c = this.camera;
    this.x = clamp(this.x, -37, 37);
    this.z = clamp(this.z, -29, 29);
    const h = Math.max(21.3, (29 * innerHeight) / innerWidth) / this.zoom;
    c.top = h / 2;
    c.bottom = -h / 2;
    c.right = ((h / 2) * innerWidth) / innerHeight;
    c.left = -c.right;
    c.position.set(this.x, 38, this.z + 41);
    c.lookAt(this.x, 0, this.z);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    const x = Math.round(this.x),
      z = Math.round(this.z);
    this.sun.position.set(x - 25, 35, z + 17);
    this.sun.target.position.set(x, 0, z);
  }
  screen(x, y, z) {
    const p = new T.Vector3(x, y, z).project(this.camera);
    return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
  }
  point(x, z) {
    const c = this.camera;
    return [
      this.x + ((x / innerWidth) * 2 - 1) * c.right,
      this.z + (((z / innerHeight) * 2 - 1) * c.top * Math.hypot(38, 41)) / 38,
    ];
  }
  hit(x, y) {
    const w = this.game.w;
    let best = 0,
      score = Infinity;
    for (const [i, { mesh, h }] of this.objects) {
      const [sx, sy] = this.screen(
        mesh.position.x,
        mesh.position.y + h * 0.4,
        mesh.position.z,
      );
      const size = innerHeight / this.camera.top / 2;
      const dx = (sx - x) / Math.max(14, size * (w[i + 6] + 0.17)),
        dz = (sy - y) / Math.max(17, size * (w[i + 6] * 0.54 + h * 0.41));
      const d = dx * dx + dz * dz;
      if (d < 1 && d < score) {
        score = d;
        best = i;
      }
    }
    return best;
  }
  pulse(x, z, color) {
    const m = disc(0.7, color, 1);
    m.position.set(x, ground(this.game.map, x, z) + 0.2, z);
    this.scene.add(m);
    this.fx.push({ m, t: 0, life: 0.64 });
  }
  effect(e) {
    if (e.raid) return;
    const { x, z, k, tx, tz } = e;
    if (e.death) {
      for (let i = 0; i < (k < 5 ? 6 : 23); i++) {
        const m = new T.Mesh(
          new T.DodecahedronGeometry(0.07 + Math.random() * 0.15),
          new T.MeshStandardMaterial({ color: i % 2 ? 0xb18a51 : 0x72594c }),
        );
        m.position.set(x, 0.85, z);
        this.scene.add(m);
        this.fx.push({
          m,
          t: 0,
          life: 1.04,
          v: new T.Vector3(
            Math.random() * 5 - 2.5,
            Math.random() * 5,
            Math.random() * 5 - 2.5,
          ),
        });
      }
    } else if ([3, 5, 8].includes(k)) {
      const m = new T.Mesh(
        new T.ConeGeometry(0.055, 0.65, 6),
        new T.MeshBasicMaterial({ color: 0x4c2614 }),
      );
      this.scene.add(m);
      this.fx.push({
        m,
        t: 0,
        life: e.flight,
        x,
        z,
        tx,
        tz,
        y: k === 3 ? 1 : 3.3,
      });
    }
  }
  preview(k, x, z, ok) {
    if (!k) {
      if (this.ghost) {
        this.scene.remove(this.ghost);
        this.ghost.material.dispose();
        this.ghost = null;
      }
      return;
    }
    if (!this.ghost) {
      this.ghost = disc(this.game.cmd(5, k), 0xffffff, 0.53, true);
      this.scene.add(this.ghost);
    }
    this.ghost.position.set(x, ground(this.game.map, x, z) + 0.18, z);
    this.ghost.material.color.set(ok ? 0x4dffbf : 0xff4630);
  }
  draw(selection, hover, dt) {
    const { w, map, civs } = this.game,
      time = w[1];
    if (this.water) this.water.material.uniforms.clock.value = time;
    for (const [i, obj] of this.objects) {
      if (!w[i] || obj.id !== w[i + 19]) {
        this.scene.remove(obj.mesh, obj.ring, obj.shadow);
        obj.mesh.geometry.dispose();
        obj.ring.material.dispose();
        obj.shadow.material.dispose();
        this.objects.delete(i);
      }
    }
    for (const i of this.game.all()) {
      const k = w[i],
        team = w[i + 1],
        x = w[i + 2],
        z = w[i + 3],
        y = ground(map, x, z);
      if (!this.objects.has(i)) {
        const mesh = model(k, civs[team], team, map, i);
        mesh.geometry.computeBoundingBox();
        const h = mesh.geometry.boundingBox.max.y;
        const ring = disc(k <= 4 ? 0.67 : w[i + 6] * 1.18, 0xffe691, 1);
        const shadow = disc(
          k <= 4 ? 0.63 : w[i + 6] * 1.71,
          0xffffff,
          0.87,
          true,
        );
        shadow.material.map = this.shade;
        this.scene.add(mesh, ring, shadow);
        this.objects.set(i, { mesh, ring, shadow, h, id: w[i + 19] });
      }
      const o = this.objects.get(i),
        m = o.mesh;
      const walking = w[i + 18] === 1,
        working = w[i + 18] === 2;
      const bob = walking ? Math.abs(Math.sin(time * 10 + i)) * 0.105 : 0;
      m.position.set(x, y + bob - 0.025, z);
      m.rotation.y =
        k <= 4
          ? Math.atan2(w[i + 16], w[i + 17])
          : k === 5
            ? 0.42 + team * Math.PI
            : k === 7
              ? -0.37 + team * Math.PI
              : k === 6
                ? 0.54 + team * Math.PI
                : k === 9
                  ? -0.37
                  : 0;
      if (k <= 4) {
        m.rotation.x = working ? 0.24 * Math.sin(time * 5 + i) + 0.22 : 0;
        m.rotation.z = walking ? Math.sin(time * 10 + i) * 0.075 : 0;
      }
      if (k >= 5) m.scale.y = w[i + 11] > 0 ? 1 - w[i + 11] / 10 : 1;
      o.shadow.position.set(x, y + 0.045, z);
      o.ring.visible = selection.includes(i) || hover === i;
      o.ring.material.color.set(
        team === 1 ? 0xff7350 : selection.includes(i) ? 0xffe599 : 0xffffff,
      );
      o.ring.position.set(x, y + 0.125, z);
    }
    for (const f of [...this.fx]) {
      f.t += dt;
      const u = f.t / f.life,
        m = f.m;
      if (u >= 1) {
        this.scene.remove(m);
        m.material.dispose();
        if (m.geometry !== ring) m.geometry.dispose();
        this.fx.splice(this.fx.indexOf(f), 1);
      } else if (f.v) {
        f.v.y -= 12 * dt;
        m.position.addScaledVector(f.v, dt);
        if (m.position.y < 0.08) {
          m.position.y = 0.08;
          f.v.y *= -0.39;
        }
        m.rotation.z += dt * 6;
      } else if (f.tx !== undefined) {
        m.position.set(
          mix(f.x, f.tx, u),
          mix(f.y, 0.69, u) + 4.905 * f.life * f.life * u * (1 - u),
          mix(f.z, f.tz, u),
        );
        m.quaternion.setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          new T.Vector3(
            f.tx - f.x,
            0.69 - f.y + 4.905 * f.life * f.life * (1 - 2 * u),
            f.tz - f.z,
          ).normalize(),
        );
      } else {
        m.scale.setScalar(0.23 + u * 0.88);
        m.material.opacity = 1 - u;
      }
    }
    if (this.software) {
      const ids = [];
      for (const [i, o] of this.objects) {
        const dynamic = w[i] <= 4 || w[i + 11] > 0;
        o.mesh.layers.set(dynamic ? 1 : 0);
        o.shadow.layers.set(dynamic ? 1 : 0);
        o.ring.layers.set(1);
        if (!dynamic) ids.push(o.id);
      }
      this.ghost?.layers.set(1);
      for (const f of this.fx) f.m.layers.set(1);
      const key = [this.x, this.z, this.zoom, ...ids].join(",");
      if (key !== this.cacheKey) {
        this.camera.layers.set(0);
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.setRenderTarget(this.cache);
        this.renderer.render(this.scene, this.camera);
        this.renderer.setRenderTarget(null);
        this.cacheKey = key;
      }
      this.camera.layers.set(1);
    }
    this.renderer.render(this.scene, this.camera);
  }
}
