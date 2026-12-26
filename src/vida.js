// The life of a settlement at peace: neighbours, animals, carts, soldiers and
// the crews of each work. It is all scenery. Nothing here changes the rules.
import atlas from "../art/atlas.json" with { type: "json" };
import extra from "../art/pueblo.json" with { type: "json" };
import { random } from "./game.js";
import {
  beside,
  face,
  FIELDS,
  paths,
  pieces,
  SITES,
  spot,
  stage,
} from "./plano.js";
import { land } from "./shore.js";

const WIDE = 38,
  DEEP = 62,
  X0 = -39,
  Z0 = -31;
const SKIN = [1, 1, 1];
// Cloth of the time: ponchos, shawls and skirts of wool, linen and indigo.
const CLOTH = [
  [0.78, 0.2, 0.15],
  [0.25, 0.33, 0.52],
  [0.62, 0.46, 0.28],
  [0.88, 0.8, 0.66],
  [0.34, 0.42, 0.26],
  [0.5, 0.24, 0.28],
  [0.38, 0.3, 0.25],
  [0.86, 0.6, 0.24],
  [0.3, 0.3, 0.33],
  [0.7, 0.66, 0.62],
];
const HIDES = {
  vaca: [
    [0.62, 0.3, 0.17],
    [0.86, 0.78, 0.68],
    [0.24, 0.19, 0.17],
    [0.7, 0.44, 0.25],
    [0.45, 0.25, 0.16],
  ],
  caballo: [
    [0.78, 0.42, 0.22],
    [0.46, 0.27, 0.17],
    [0.26, 0.21, 0.19],
    [1, 0.8, 0.5],
    [0.85, 0.82, 0.78],
  ],
  perro: [
    [0.72, 0.5, 0.3],
    [0.28, 0.23, 0.2],
    [0.9, 0.84, 0.74],
    [0.5, 0.36, 0.25],
  ],
  gallina: [
    [0.68, 0.32, 0.16],
    [1, 0.96, 0.9],
    [0.32, 0.26, 0.24],
    [0.8, 0.52, 0.28],
  ],
  nandu: [[0.62, 0.55, 0.48]],
  oveja: [SKIN],
};
// Ground covered by one whole walking cycle, and usual speed.
const STRIDE = {
  peon: 1.12,
  vecino: 1.12,
  paisano: 1.12,
  mujer: 1,
  cura: 1,
  vaca: 1.1,
  oveja: 0.6,
  perro: 0.7,
  gallina: 0.22,
  nandu: 1.2,
  caballo: 1.7,
  carro: 1.2,
  arado: 1.2,
  lancero: 1.12,
  fusilero: 1.12,
  jinete: 2.4,
};
const PACE = {
  vaca: 0.45,
  oveja: 0.4,
  perro: 1.5,
  gallina: 0.35,
  nandu: 1.1,
  caballo: 0.8,
  carro: 0.62,
  cura: 0.75,
  jinete: 1.7,
};
const TROOP = { idle: 0, walk: 1, act: 9 };

export class Life {
  constructor({ map, levels, troops, hero, civ, tint, solid, busy, id }) {
    this.map = map;
    this.levels = levels;
    this.stage = stage(levels);
    this.rand = random(id * 7919 + 13);
    this.tint = tint;
    this.civ = civ;
    this.clock = 0;
    this.agents = [];
    this.pieces = pieces(map, levels, id);
    this.sources = [];
    // Open ground without trees: free sites, the yard and where animals graze.
    this.clearings = SITES.map(([x, z]) => [x, z, 2.6]);
    this.clearings.push([...spot(-11.5, 4.6), 3.6]);
    this.path = paths(levels);
    this.solid = [...solid, ...this.pieces];
    this.pave();
    this.settle();
    this.works();
    this.garrison(troops, hero);
    for (const n of busy) this.scaffold(n);
    // The day is well under way when somebody looks.
    for (let n = 0; n < 160; n++) this.step(0.25);
  }
  pick(list) {
    return list[Math.floor(this.rand() * list.length)];
  }
  around([x, z], r) {
    const a = this.rand() * 6.283,
      d = Math.sqrt(this.rand()) * r;
    return [x + Math.sin(a) * d, z + Math.cos(a) * d];
  }

  // Where one can walk -------------------------------------------------------
  pave() {
    this.cost = new Float32Array(WIDE * DEEP);
    for (let j = 0; j < DEEP; j++)
      for (let i = 0; i < WIDE; i++) {
        const x = X0 + i + 0.5,
          z = Z0 + j + 0.5;
        if (!land(this.map, x, z, 0.9)) continue;
        if (this.solid.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.15))
          continue;
        this.cost[j * WIDE + i] = this.ground(x, z) ? 1 : 2.4;
      }
  }
  ground(x, z) {
    return this.path(x, z) < 0.35;
  }
  cell(x, z) {
    const i = Math.floor(x - X0),
      j = Math.floor(z - Z0);
    if (i < 0 || j < 0 || i >= WIDE || j >= DEEP) return -1;
    return j * WIDE + i;
  }
  /** The nearest free cell to a place somebody wants to reach. */
  free(x, z) {
    let best = -1,
      d = 1e9;
    for (let dz = -3; dz <= 3; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        const c = this.cell(x + dx, z + dz);
        if (c < 0 || !this.cost[c]) continue;
        const e = Math.hypot(
          X0 + (c % WIDE) + 0.5 - x,
          Z0 + Math.floor(c / WIDE) + 0.5 - z,
        );
        if (e < d) {
          d = e;
          best = c;
        }
      }
    return best;
  }
  route(from, to) {
    const a = this.free(...from),
      b = this.free(...to);
    if (a < 0 || b < 0) return [];
    const best = new Float32Array(WIDE * DEEP).fill(1e9),
      back = new Int32Array(WIDE * DEEP).fill(-1),
      open = [[0, a]],
      bx = b % WIDE,
      bz = Math.floor(b / WIDE);
    best[a] = 0;
    while (open.length) {
      let low = 0;
      for (let n = 1; n < open.length; n++)
        if (open[n][0] < open[low][0]) low = n;
      const [, c] = open[low];
      open[low] = open[open.length - 1];
      open.pop();
      if (c === b) break;
      const ci = c % WIDE,
        cj = Math.floor(c / WIDE);
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const i = ci + di,
            j = cj + dj;
          if ((!di && !dj) || i < 0 || j < 0 || i >= WIDE || j >= DEEP)
            continue;
          const n = j * WIDE + i,
            step = this.cost[n];
          if (!step) continue;
          if (
            di &&
            dj &&
            (!this.cost[cj * WIDE + i] || !this.cost[j * WIDE + ci])
          )
            continue;
          const g = best[c] + step * (di && dj ? 1.414 : 1);
          if (g < best[n]) {
            best[n] = g;
            back[n] = c;
            open.push([g + Math.hypot(i - bx, j - bz), n]);
          }
        }
    }
    if (back[b] < 0) return [];
    const path = [];
    for (let c = b; c >= 0; c = back[c])
      path.push([X0 + (c % WIDE) + 0.5, Z0 + Math.floor(c / WIDE) + 0.5]);
    path.reverse();
    // Straighten: look ahead as far as the way stays clear and as good.
    const out = [];
    let i = 0;
    while (i < path.length - 1) {
      let j = Math.min(path.length - 1, i + 9);
      while (j > i + 1 && !this.clear(path[i], path[j])) j--;
      out.push(path[j]);
      i = j;
    }
    return out;
  }
  clear(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2),
      worst = Math.max(
        this.cost[this.cell(...a)] || 9,
        this.cost[this.cell(...b)] || 9,
      );
    for (let k = 1; k < n; k++) {
      const c =
        this.cost[
          this.cell(
            a[0] + ((b[0] - a[0]) * k) / n,
            a[1] + ((b[1] - a[1]) * k) / n,
          )
        ];
      if (!c || c > worst) return false;
    }
    return true;
  }

  // Who lives here -----------------------------------------------------------
  add(kind, [x, z], o = {}) {
    const agent = {
      kind,
      x,
      z,
      angle: this.rand() * 6.283,
      step: this.rand(),
      state: "idle",
      wait: this.rand() * 5,
      way: [],
      speed: (PACE[kind] ?? 0.95) * (0.88 + this.rand() * 0.24),
      scale: 1,
      team: this.pick(CLOTH),
      coat: this.pick(HIDES[kind] ?? CLOTH),
      seed: this.rand(),
      ...o,
    };
    this.agents.push(agent);
    return agent;
  }
  settle() {
    const { stage: s, levels } = this,
      sum = levels.reduce((a, b) => a + b, 0);
    // Doors and corners people go to, some more than others.
    const homes = this.pieces.filter((p) =>
      ["casa", "teja", "azotea1", "azotea2", "altos", "toldo"].includes(p.name),
    );
    const plaza = (this.plaza = spot(-0.4, 4.6));
    this.yard = [SITES[7][0], SITES[7][1]];
    this.errands = [
      plaza,
      plaza,
      spot(1.6, 5.6),
      spot(-2.6, 3.4),
      spot(0.2, 2.6),
      ...homes.map((p) => [p.x + 0.5, p.z + 1.9]),
    ];
    for (const n of [5, 6, 7, 9])
      if (levels[n]) this.errands.push([SITES[n][0] + 0.6, SITES[n][1] + 2.3]);
    for (const p of this.pieces)
      if (/puesto|pozo|iglesia|capilla/.test(p.name)) {
        const at = [p.x + 0.4, p.z + (/ig|ca/.test(p.name) ? 3 : 1.5)];
        this.errands.push(at, at);
      }
    if (levels[9]) this.errands.push([SITES[9][0], SITES[9][1] + 2.6]);
    const people = Math.round(
      Math.min(
        64,
        [5, 9, 16, 26, 38][s] + sum * [0.4, 0.4, 0.35, 0.3, 0.26][s],
      ),
    );
    for (let n = 0; n < people; n++) {
      const q = this.rand(),
        child = q > 0.86,
        kind = child
          ? this.pick(["paisano", "vecino", "mujer"])
          : q < 0.4
            ? "mujer"
            : q < 0.6 || s < 1
              ? "paisano"
              : "vecino";
      this.add(kind, this.pick(this.errands), {
        go: "errand",
        scale: child ? 0.66 : 0.96 + this.rand() * 0.08,
        speed: child ? 1.5 : 0.75 + this.rand() * 0.35,
        restless: child ? 1.5 : 7,
      });
    }
    if (s > 1) {
      const church = this.pieces.find((p) => /iglesia|capilla/.test(p.name));
      if (church) this.church = [church.x, church.z];
      if (church)
        this.add("cura", [church.x + 1, church.z + 3], {
          go: "errand",
          restless: 12,
        });
    }
    // Animals: many at the beginning, then they move to the outskirts.
    const herd = (kind, n, centre, r, o) => {
      if (r > 2) this.clearings.push([...centre, r]);
      for (let k = 0; k < n; k++) {
        const at = Array.from({ length: 9 }, () => this.around(centre, r)).find(
          (p) => this.cost[this.cell(...p)],
        );
        if (at) this.add(kind, at, { go: "roam", centre, r, ...o });
      }
    };
    const yard = homes.length ? homes : [{ x: -16, z: 18 }];
    for (const p of yard.slice(0, 7))
      herd("gallina", s < 2 ? 3 : 2, [p.x + 1.4, p.z + 2.4], 1.7);
    herd("perro", 2 + s, plaza, 9, { restless: 4 });
    const [horses, cows, sheep, birds] = [
      [spot(-9.6, -6.6), spot(-12.6, 7.4), spot(5.4, -7.6), spot(-17, 0)],
      [spot(-15, -8), spot(-18.5, 7), spot(7.5, -9), [-31, 2]],
    ][s] ?? [spot(-20.5, -8.5), spot(-24.5, 3), [-33, 1]];
    herd("caballo", 3, horses, s ? 4.4 : 3);
    herd("vaca", s < 1 ? 5 : 3, cows, s ? 4.4 : 3.4);
    herd("oveja", s < 1 ? 6 : 7, sheep, 3);
    if (birds) herd("nandu", 4 - s, birds, 4);
    // Carts between the works and the store.
    const open = FIELDS.filter((n) => levels[n]);
    if (open.length)
      for (let n = 0; n < 1 + (sum > 14) + (sum > 40) + (sum > 70); n++)
        this.add("carro", spot(-3.6, -8 + n * 5), {
          go: "haul",
          leg: n,
          stops: open,
          team: SKIN,
          coat: HIDES.vaca[n % 5],
        });
  }
  works() {
    const crew = (n, u, v, angle, o) =>
      land(this.map, ...beside(n, u, v), 0.3) &&
      this.add("peon", beside(n, u, v), {
        go: "work",
        angle,
        state: "act",
        rate: 0.8 + this.rand() * 0.25,
        ...o,
      });
    const [, farm, mill, mine, quarry] = this.levels;
    const near = (n, kind, gain) => {
      if (this.levels[n])
        this.sources.push({
          kind,
          x: SITES[n][0],
          z: SITES[n][1],
          gain: gain * (0.5 + this.levels[n] / 20),
        });
    };
    near(1, "campo", 1);
    near(2, "sierra", 1);
    near(3, "pico", 1);
    near(4, "cincel", 1);
    if (farm) {
      crew(1, 0.3, 2.9, -2.4);
      if (farm > 1) crew(1, 3.2, 3.6, 2.8);
      if (farm > 4) crew(1, -4, 3, 2.2);
      if (farm > 6) crew(1, -5.2, 3, -2.6);
      if (farm > 2)
        this.add("arado", beside(1, -3, 5.4), {
          go: "plough",
          lane: 0,
          coat: HIDES.vaca[4],
          speed: 0.5,
        });
      this.add("mujer", beside(1, 2.2, -0.6), {
        go: "roam",
        centre: beside(1, 2.2, -0.2),
        r: 1.6,
      });
      const pen = beside(1, -2.4, -5);
      if (farm > 3)
        for (let n = 0; n < 2 + farm / 3; n++)
          this.add("vaca", this.around(pen, 1.5), {
            go: "roam",
            centre: pen,
            r: 1.5,
            free: true,
          });
      for (let n = 0; n < 4; n++)
        this.add("gallina", this.around(beside(1, 3.6, -0.2), 1.2), {
          go: "roam",
          centre: beside(1, 3.6, -0.2),
          r: 1.4,
          free: true,
        });
    }
    if (mill) {
      this.saws = [beside(2, 0, 0)];
      if (mill > 7) this.saws.push(beside(2, -0.6, 3.6));
      crew(2, -3.4, -3.2, 3.6);
      if (mill > 3) crew(2, 2.4, -3.7, 2.9);
      if (mill > 6) crew(2, -1, -4.3, 3.4);
    }
    if (mine) {
      crew(3, 2, 0.7, 2.6);
      if (mine > 1) crew(3, -2.1, 0.5, 3.6);
      if (mine > 5) crew(3, 3.2, 1.2, 2.9);
      if (mine > 7) crew(3, 6, 1, 3.1);
      if (mine > 2) {
        this.mill = beside(3, -1.4, 5);
        this.pieces.push({
          name: "tahona",
          x: this.mill[0],
          z: this.mill[1],
          scale: 1,
          r: 2.6,
        });
        this.mule = this.add("caballo", this.mill, {
          go: "tread",
          turn: 0,
          scale: 0.82,
          coat: [0.5, 0.36, 0.26],
        });
      }
      this.add("peon", beside(3, 0.6, 1.8), {
        go: "carry",
        a: beside(3, 0.7, 0.9),
        b: beside(3, -1.4, 2),
      });
    }
    if (quarry) {
      crew(4, -1.2, 0.9, 3.4);
      if (quarry > 1) crew(4, 0.5, 0.8, 2.8);
      if (quarry > 4) crew(4, 1.6, 0.6, 3.3);
      if (quarry > 6) crew(4, -4.8, 2, 3.2);
      this.add("peon", beside(4, -1.6, 1.8), {
        go: "carry",
        a: beside(4, -0.6, 1.4),
        b: beside(4, -2.4, 3.2),
      });
    }
  }
  /** Men at work on whatever is being built. */
  scaffold(n) {
    const [x, z] = SITES[n];
    if (!this.levels[n]) this.pieces.push({ name: "obra", x, z, scale: 0.9 });
    for (const [dx, dz, angle] of [
      [-1.9, 1.7, 2.4],
      [1.5, 2.2, 3.6],
      [-0.4, 2.7, 3.1],
    ])
      this.add("peon", [x + dx, z + dz], {
        go: "work",
        angle,
        state: "act",
        rate: 0.9 + this.rand() * 0.2,
      });
    this.sources.push({ kind: "obra", x, z, gain: 0.8 });
  }
  garrison(troops, hero) {
    const kinds = ["lancero", "fusilero", "jinete"],
      shown = troops.map((n, i) => Math.min(n, [10, 10, 5][i]));
    const barracks = this.levels[7] > 0;
    // The company drills up and down its yard.
    this.squad = { t: 0, x: 0 };
    let place = 0;
    for (const k of [0, 1])
      for (let n = 0; n < shown[k]; n++, place++)
        this.add(kinds[k], spot(-12.1, 5), {
          go: "drill",
          col: place % 5,
          row: Math.floor(place / 5),
          home: barracks ? [-12.1, 4.4] : [-9.4, 4.4],
          team: this.tint,
        });
    for (let n = 0; n < shown[2]; n++)
      this.add("jinete", spot(-14 - n, 2.5), {
        go: "patrol",
        team: this.tint,
        coat: this.pick(HIDES.caballo),
        restless: 9,
      });
    if (hero)
      this.add("jinete", spot(2.6, 3), {
        go: "roam",
        centre: spot(1.6, 3.6),
        r: 1.6,
        restless: 16,
        team: this.tint,
        coat: [1.22, 1.2, 1.16],
        scale: 1.1,
        angle: 0.4,
      });
  }

  /** Whoever was already here goes on from where they were. */
  welcome(before) {
    const left = [...before];
    for (const a of this.agents) {
      const n = left.findIndex(
        (b) =>
          b.kind === a.kind && b.go === a.go && b.scale < 0.8 === a.scale < 0.8,
      );
      if (n < 0) continue;
      const { x, z, angle, step, team, coat } = left.splice(n, 1)[0];
      if (this.cost[this.cell(x, z)])
        Object.assign(a, { x, z, angle, step, way: [] });
      Object.assign(a, { team, coat });
    }
  }

  // A moment of the day -------------------------------------------------------
  step(dt) {
    this.clock += dt;
    this.plans = 2;
    for (const a of this.agents) this[a.go](a, dt);
  }
  walk(a, dt, target) {
    const dx = target[0] - a.x,
      dz = target[1] - a.z,
      d = Math.hypot(dx, dz),
      stride = a.speed * dt;
    if (d < Math.max(0.08, stride)) return true;
    const want = Math.atan2(dx, dz),
      turn = Math.atan2(Math.sin(want - a.angle), Math.cos(want - a.angle));
    a.angle += turn * Math.min(1, dt * (a.kind === "carro" ? 1.6 : 7));
    // Carts swing round their corners. Everybody else goes straight there.
    const wide = a.kind === "carro" && d > 1.4;
    a.x += (wide ? Math.sin(a.angle) : dx / d) * stride;
    a.z += (wide ? Math.cos(a.angle) : dz / d) * stride;
    a.step = (a.step + stride / a.scale / STRIDE[a.kind]) % 1;
    a.state = "walk";
    return false;
  }
  follow(a, dt) {
    if (!a.way.length) return true;
    if (this.walk(a, dt, a.way[0])) a.way.shift();
    return !a.way.length;
  }
  rest(a, dt, how = "idle") {
    if (a.state === "walk") a.state = how;
    a.wait -= dt;
    return a.wait > 0;
  }
  head(a, to) {
    // A few new errands per moment, so that no frame does all the thinking.
    if (this.plans-- <= 0) return;
    a.way = this.route([a.x, a.z], to);
    a.wait = 1 + this.rand() * (a.restless ?? 7);
  }
  errand(a, dt) {
    if (a.way.length) return void this.follow(a, dt);
    if (this.rest(a, dt)) return;
    this.head(a, this.around(this.pick(this.errands), 1.1));
  }
  patrol(a, dt) {
    if (a.way.length) return void this.follow(a, dt);
    if (this.rest(a, dt)) return;
    const n = this.rand();
    this.head(
      a,
      n < 0.4
        ? spot(-20 + this.rand() * 22, 2.5)
        : n < 0.7
          ? [-21.4, -14 + this.rand() * 10]
          : spot(-3.6, -11 + this.rand() * 18),
    );
  }
  roam(a, dt) {
    if (a.way.length) return void this.follow(a, dt);
    if (this.rest(a, dt, a.next)) return;
    const to = this.around(a.centre, a.r),
      c = this.cell(...to);
    if (!a.free && (c < 0 || !this.cost[c])) return;
    // Big animals keep their distance.
    if (
      STRIDE[a.kind] > 1 &&
      this.agents.some(
        (b) =>
          b !== a &&
          b.kind === a.kind &&
          Math.hypot(
            (b.way[0]?.[0] ?? b.x) - to[0],
            (b.way[0]?.[1] ?? b.z) - to[1],
          ) < 1.5,
      )
    )
      return;
    if (!a.free && !this.clear([a.x, a.z], to)) {
      if (Math.hypot(to[0] - a.x, to[1] - a.z) > 2) return;
    }
    a.way = [to];
    const q = this.rand();
    a.next = extra.vida[a.kind]?.pasta
      ? a.kind === "vaca" && q > 0.7
        ? "echada"
        : q < 0.62
          ? "pasta"
          : "idle"
      : "idle";
    a.wait = (a.kind === "gallina" ? 0.6 : 3) + this.rand() * (a.restless ?? 9);
  }
  haul(a, dt) {
    if (a.way.length) return void this.follow(a, dt);
    if (this.rest(a, dt)) return;
    const field = a.stops[Math.floor(a.leg / 2) % a.stops.length];
    this.head(
      a,
      a.leg % 2
        ? spot(2.4 - (a.leg % 3), -2.7)
        : beside(field, field === 1 ? 2 : -1, field === 1 ? 4.4 : 5.6),
    );
    if (a.way.length) a.leg++;
    a.wait = 6 + this.rand() * 5;
  }
  carry(a, dt) {
    if (a.way.length) return void this.follow(a, dt);
    if (this.rest(a, dt)) return;
    a.way = [(a.there = !a.there) ? a.b : a.a];
    a.wait = 1.2 + this.rand() * 2;
  }
  tread(a, dt) {
    a.turn = (a.turn + dt * 0.36) % 6.2832;
    a.x = this.mill[0] + Math.cos(a.turn) * 2.05;
    a.z = this.mill[1] + Math.sin(a.turn) * 2.05;
    a.angle = Math.atan2(-Math.sin(a.turn), Math.cos(a.turn));
    a.step = (a.step + (dt * 0.74) / a.scale / STRIDE.caballo) % 1;
    a.state = "walk";
  }
  plough(a, dt) {
    const lane = 4.5 + (a.lane % 4) * 0.75,
      east = a.lane % 2 === 0;
    if (this.walk(a, dt, beside(1, east ? 0 : -4.4, lane))) a.lane++;
  }
  work(a, dt) {
    a.step = (a.step + dt * a.rate) % 1;
  }
  drill(a, dt) {
    // Fourteen seconds at rest, then across the yard and back.
    const t = (this.clock * 0.6) % 26,
      out = Math.max(0, Math.min(1, (t - 9) / 4)),
      home = Math.max(0, Math.min(1, (t - 21) / 4)),
      s = (out - home) * 2.4 - 1.2;
    const to = spot(
      a.home[0] + s + (a.row * 0.95 - 0.6) * -1,
      a.home[1] - 1.1 + a.col * 0.72,
    );
    a.speed = 1.1;
    if (this.walk(a, dt, to)) {
      a.state = "idle";
      const face = 0.3,
        turn = Math.atan2(Math.sin(face - a.angle), Math.cos(face - a.angle));
      a.angle += turn * Math.min(1, dt * 5);
    }
  }

  face(k) {
    return face(k, this.levels[6], this.stage);
  }
  /** Chimneys, the campfire and the dust of the carts. */
  smoke(world, dt) {
    this.puffs = (this.puffs ?? 0) - dt;
    if (this.puffs > 0 || !dt) return;
    this.puffs = 0.22;
    const homes = this.pieces.filter((p) =>
      /azotea1|casa|teja|fogon/.test(p.name),
    );
    const p = homes[Math.floor(this.rand() * homes.length)],
      fire = this.pieces.find((q) => q.name === "fogon");
    const rise = (x, y, z, size, alpha, life, color) =>
      world.puff(x, y, z, {
        vx: 0.22 + this.rand() * 0.14,
        vy: 0.42,
        size,
        grow: size * 2.4,
        life,
        color,
        alpha,
      });
    if (p)
      rise(
        p.x + 0.5,
        p.name === "fogon" ? 0.5 : 1.9,
        p.z - 0.3,
        0.1,
        0.2,
        2.8,
        [0.74, 0.73, 0.71],
      );
    if (fire) {
      rise(fire.x, 0.5, fire.z, 0.1, 0.26, 2.6, [0.6, 0.58, 0.56]);
      world.fx.push({
        type: "flash",
        x: fire.x + (this.rand() - 0.5) * 0.16,
        y: 0.2,
        z: fire.z,
        t: 0,
        life: 0.34,
      });
    }
    for (const a of this.agents)
      if (a.kind === "carro" && a.state === "walk")
        rise(
          a.x - Math.sin(a.angle) * 1.4,
          0.1,
          a.z - Math.cos(a.angle) * 1.4,
          0.16,
          0.16,
          1.3,
          [0.62, 0.53, 0.41],
        );
  }

  // What the eye sees ---------------------------------------------------------
  frame(a) {
    const dir =
      a.kind === "arado"
        ? Math.sin(a.angle) > 0
          ? 5
          : 13
        : ((Math.round((a.angle / Math.PI) * 8) % 16) + 16) % 16;
    const set = extra.vida[a.kind];
    if (!set) {
      const n =
        a.state === "walk"
          ? TROOP.walk + (Math.floor(a.step * 8) % 8)
          : a.state === "act"
            ? TROOP.act + (Math.floor(a.step * 6) % 6)
            : TROOP.idle;
      return atlas.tropa[a.kind][n][dir];
    }
    const list = set[a.state] ?? set.idle ?? set.walk;
    return list[
      a.state === "walk" ? Math.floor(a.step * list.length) % list.length : 0
    ][dir];
  }
  /** Calls back with every sprite, whether flat on the ground, and its depth. */
  show(put, flat, pole) {
    for (const p of this.pieces) {
      const f = extra.pueblo[p.name] ?? atlas.campo[p.name];
      if (p.name === "surcos") flat(f, p);
      else if (p.name === "corral") {
        put(extra.pueblo.corral_a, p.x, p.z, 1, p.z - 2.6);
        put(extra.pueblo.corral_b, p.x, p.z, 1, p.z + 1.4);
      } else {
        p.team ??= this.pick(CLOTH);
        p.coat ??= this.pick(CLOTH);
        const low = /granja|huerta|maiz/.test(p.name) ? 1.3 : 0;
        put(f, p.x, p.z, p.scale, p.z - low, p.team, p.coat);
      }
    }
    if (this.saws)
      for (const [n, [x, z]] of this.saws.entries())
        put(
          extra.pueblo["sierra" + (Math.floor(this.clock * 7 + n * 2) % 6)],
          x,
          z,
          1,
          z,
          CLOTH[n + 1],
        );
    if (this.mill) {
      const [x, z] = this.mill,
        { turn } = this.mule,
        [sx, sz] = [Math.cos(turn), Math.sin(turn)];
      put(
        extra.pueblo[
          "muela" + (((Math.round((-turn / Math.PI) * 8) % 16) + 16) % 16)
        ],
        x + sx * 0.55,
        z + sz * 0.55,
        1,
        z + 0.02 + sz * 0.5,
      );
      pole(
        z + 0.03 + Math.max(0, sz) * 1.6,
        [x, 1.2, z],
        [x + sx * 2.05, 0.98, z + sz * 2.05],
        0.055,
        [0.24, 0.16, 0.1],
      );
    }
    for (const a of this.agents)
      put(this.frame(a), a.x, a.z, a.scale, a.z, a.team, a.coat);
  }
}
