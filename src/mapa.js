import mapSrc from "../art/mapa.webp";
import iconSrc from "../art/iconos.webp";
import { clamp } from "./game.js";
import { livery, EMPIRE, NOBODY } from "./world.js";
import { dye, sheets, spot, COLS as SHEET } from "./icons.js";

export const provinces = [
  "",
  "Buenos Aires",
  "Santa Fe",
  "Entre Ríos",
  "Corrientes",
  "Córdoba",
  "Santiago del Estero",
  "Tucumán",
  "Salta",
  "Catamarca",
  "La Rioja",
  "San Juan",
  "Mendoza",
  "San Luis",
  "Banda Oriental",
  "Paraguay",
  "La Paz",
  "Cochabamba",
  "Chuquisaca",
  "Potosí",
  "Santa Cruz",
  "Coquimbo",
  "Santiago de Chile",
  "Concepción",
  "Rio Grande do Sul",
  "São Paulo",
  "Mato Grosso",
];
provinces[30] = "Gran Chaco";
provinces[31] = "Tierra Adentro";
export const terrains = ["Pampa", "Monte", "Sierra", "Costa de río"];

/** The viceroyalty, painted once and drawn again only when something moves. */
export class Chart {
  constructor(canvas, rule, pick) {
    Object.assign(this, { canvas, rule, pick });
    this.c = canvas.getContext("2d");
    [this.cols, this.rows] = [rule(23, 0), rule(23, 1)];
    this.land = [];
    this.bands = [];
    const sums = [];
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++) {
        const code = rule(13, x, y),
          p = code % 32,
          level = rule(15, x, y);
        this.land.push(p);
        if (level) this.bands.push([x, y, level]);
        const s = (sums[p] ??= [0, 0, 0]);
        s[0] += x + 0.5;
        s[1] += y + 0.5;
        s[2]++;
      }
    this.centres = sums.map(([x, y, n]) => [x / n, y / n]);
    this.x = this.cols / 2;
    this.y = this.rows / 2;
    this.scale = 0;
    this.inset = { right: 0, bottom: 0, top: 44 };
    this.towns = [];
    this.marches = [];
    this.deals = [];
    this.dry = new Set();
    this.cleared = new Set();
    this.pointers = new Map();
    this.tint = document.createElement("canvas");
    this.tint.width = this.cols;
    this.tint.height = this.rows;
    this.load();
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, [e.clientX, e.clientY]);
      this.moved = this.pointers.size > 1 ? 99 : 0;
    };
    canvas.onpointermove = (e) => this.move(e);
    canvas.onpointerup = canvas.onpointercancel = (e) => {
      if (!this.pointers.delete(e.pointerId) || e.type !== "pointerup") return;
      if (this.moved < 7 && e.button === 0) {
        const cell = this.near(e.clientX, e.clientY);
        if (cell) this.pick(...cell);
      }
    };
    canvas.onwheel = (e) => {
      e.preventDefault();
      this.zoom(Math.exp(-e.deltaY * 0.0014), e.clientX, e.clientY);
    };
  }
  async load() {
    const get = async (src) =>
      createImageBitmap(await (await fetch(src)).blob());
    const [map, icons] = await Promise.all([get(mapSrc), get(iconSrc)]);
    // The painting is only half opaque in weight: keep one copy, no mipmaps.
    this.map = map;
    this.icons = icons;
    this.redraw();
  }
  move(e) {
    const from = this.pointers.get(e.pointerId);
    if (!from) return;
    const to = [e.clientX, e.clientY];
    const other = [...this.pointers].find(([id]) => id !== e.pointerId)?.[1];
    this.pointers.set(e.pointerId, to);
    this.moved += Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (other) {
      const far = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1;
      this.zoom(
        far(to) / far(from),
        (to[0] + other[0]) / 2,
        (to[1] + other[1]) / 2,
      );
    } else if (this.moved >= 7) {
      this.x -= (to[0] - from[0]) / this.scale;
      this.y -= (to[1] - from[1]) / this.scale;
      this.redraw();
    }
  }
  zoom(by, px, py) {
    const [x, y] = this.at(px, py);
    this.scale = clamp(this.scale * by, this.least, 40);
    const [a, b] = this.at(px, py);
    this.x += x - a;
    this.y += y - b;
    this.redraw();
  }
  /** Free part of the screen, between the bars and the board. */
  get box() {
    const { right, bottom, top } = this.inset;
    return [innerWidth - right, innerHeight - bottom - top, top];
  }
  get least() {
    const [w, h] = this.box;
    return Math.min(w / this.cols, h / this.rows);
  }
  at(px, py) {
    const [w, h, top] = this.box;
    return [
      this.x + (px - w / 2) / this.scale,
      this.y + (py - top - h / 2) / this.scale,
    ];
  }
  screen(x, y) {
    const [w, h, top] = this.box;
    return [
      w / 2 + (x - this.x) * this.scale,
      top + h / 2 + (y - this.y) * this.scale,
    ];
  }
  go(x, y, scale) {
    this.x = x + 0.5;
    this.y = y + 0.5;
    if (scale) this.scale = clamp(Math.max(scale, this.scale), this.least, 40);
    this.redraw();
  }
  /** The place somebody meant: a landmark close to the finger, or the cell. */
  near(px, py) {
    const [x, y] = this.at(px, py);
    let best = [Math.floor(x), Math.floor(y)],
      reach = Math.max(0.75, 19 / this.scale);
    const marks = [
      ...this.towns.map((t) => [t.x, t.y, t.city ? 0.7 : 0.85]),
      ...this.deals.map((d) => [d.x, d.y, 0.8]),
      ...(this.scale > 9 ? this.bands : []).map(([a, b]) => [a, b, 1.3]),
    ];
    for (const [a, b, weight] of marks) {
      const d = Math.hypot(a + 0.5 - x, b + 0.5 - y) * weight;
      if (d < reach) {
        reach = d;
        best = [a, b];
      }
    }
    const inside =
      best[0] >= 0 &&
      best[1] >= 0 &&
      best[0] < this.cols &&
      best[1] < this.rows;
    return inside ? best : null;
  }
  update({ towns, cleared, marches, me, province = 0, deals = [], dry = [] }) {
    this.deals = deals;
    this.dry = new Set(dry.map(([p]) => p));
    this.towns = towns;
    this.marches = marches;
    this.me = me;
    this.province = province;
    this.cleared = new Set(cleared.map(([x, y]) => x + y * this.cols));
    // Each province wears the colour of the faction that rules its city.
    const rulers = [];
    for (const t of towns) if (t.city) rulers[t.city] = t.faction;
    const c = this.tint.getContext("2d"),
      img = c.createImageData(this.cols, this.rows);
    this.land.forEach((p, i) => {
      const f = p && p < 27 ? (rulers[p] ?? -1) : -1;
      const chosen = province && p === province;
      // Dry land shows in stripes, over the colour of whoever rules it.
      const stripe =
        this.dry.has(p) &&
        ((i % this.cols) + Math.floor(i / this.cols)) % 6 < 3;
      if (f < 0 && !chosen && !stripe) return;
      const css = chosen ? "#ece4d2" : stripe ? "#e0a13c" : livery[f].css;
      for (let k = 0; k < 3; k++)
        img.data[i * 4 + k] = parseInt(css.slice(1 + k * 2, 3 + k * 2), 16);
      img.data[i * 4 + 3] = chosen ? 105 : stripe ? 150 : 92;
    });
    c.putImageData(img, 0, 0);
    this.redraw();
  }
  select(cell) {
    this.chosen = cell;
    this.redraw();
  }
  redraw() {
    if (this.waiting) return;
    this.waiting = true;
    requestAnimationFrame(() => {
      this.waiting = false;
      if (this.canvas.hidden) return;
      const began = performance.now();
      this.draw();
      this.cost = performance.now() - began;
    });
  }
  sheet(skin) {
    if (sheets[skin]) return sheets[skin];
    dye(skin).then(() => this.redraw());
    return this.icons;
  }
  icon(name, skin, x, y, size) {
    const sheet = this.sheet(skin),
      [u, v] = spot(name),
      n = sheet.width / SHEET;
    this.c.drawImage(
      sheet,
      u * n,
      v * n,
      n,
      n,
      x - size / 2,
      y - size * 0.62,
      size,
      size,
    );
  }
  plate(text, x, y, { bar, bold, alpha = 1 }) {
    const { c } = this;
    c.font = `${bold ? 700 : 500} ${bold ? 13 : 12}px Archivo, sans-serif`;
    c.textAlign = "left";
    c.textBaseline = "middle";
    const w = c.measureText(text).width + 12,
      left = Math.round(x - w / 2),
      top = Math.round(y);
    c.globalAlpha = 0.86 * alpha;
    c.fillStyle = "#171411";
    c.fillRect(left, top, w, 18);
    c.globalAlpha = alpha;
    if (bar) {
      c.fillStyle = bar;
      c.fillRect(left, top + 16, w, 3);
    }
    c.fillStyle = bold ? "#fff8e8" : "#ece4d2";
    c.fillText(text, left + 6, top + 9);
    c.globalAlpha = 1;
  }
  draw() {
    const { c, canvas, map } = this;
    if (!map) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const [W, H] = [innerWidth, innerHeight];
    if (canvas.width !== Math.round(W * ratio)) canvas.width = W * ratio;
    if (canvas.height !== Math.round(H * ratio)) canvas.height = H * ratio;
    this.scale ||= this.least;
    this.scale = Math.max(this.scale, this.least);
    this.x = clamp(this.x, 0, this.cols);
    this.y = clamp(this.y, 0, this.rows);
    const s = this.scale,
      [ox, oy] = this.screen(0, 0);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.fillStyle = "#263740";
    c.fillRect(0, 0, W, H);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    const size = [this.cols * s, this.rows * s];
    c.drawImage(map, ox, oy, ...size);
    c.globalCompositeOperation = "multiply";
    c.drawImage(this.tint, ox, oy, ...size);
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 0.5;
    c.drawImage(this.tint, ox, oy, ...size);
    c.globalAlpha = 1;
    // The painting melts into the sea around it.
    const fade = Math.min(60, 7 * s);
    for (const [x, y, w, h, dx, dy] of [
      [ox, oy, fade, size[1], 1, 0],
      [ox + size[0], oy, -fade, size[1], -1, 0],
      [ox, oy, size[0], fade, 0, 1],
      [ox, oy + size[1], size[0], -fade, 0, -1],
    ]) {
      const g = c.createLinearGradient(x, y, x + dx * fade, y + dy * fade);
      g.addColorStop(0, "#263740");
      g.addColorStop(1, "#26374000");
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
    }
    this.names(s);
    if (s > 9) this.outlaws(s);
    if (this.chosen) {
      const [x, y] = this.screen(...this.chosen);
      c.strokeStyle = "#ece4d2";
      c.lineWidth = 2;
      c.strokeRect(x + 1, y + 1, s - 2, s - 2);
    }
    for (const d of this.deals) {
      const [x, y] = this.screen(d.x + 0.5, d.y + 0.5);
      this.icon("carreta", NOBODY, x, y, clamp(s * 2, 24, 46));
      if (s > 9) this.plate("Contrabandistas", x, y + clamp(s, 12, 22), {});
    }
    this.roads(s);
    this.labels = [];
    for (const p of this.dry) {
      const [x, y] = this.screen(...this.centres[p]);
      this.labels.push({
        text: "Sequía",
        x,
        below: y + s * 2.4,
        above: y - s * 2.4 - 18,
        rank: 50,
        look: { bar: "#e0a13c" },
      });
    }
    for (const t of [...this.towns].sort(
      (a, b) => a.y - b.y || a.city - b.city,
    ))
      this.settlement(t, s);
    this.plates();
  }
  /** Names give way to more important ones instead of piling up. */
  plates() {
    const taken = [];
    this.c.font = "700 13px Archivo, sans-serif";
    const wide = this.labels.map((l) => this.c.measureText(l.text).width + 14);
    this.labels
      .map((l, i) => ({ ...l, w: wide[i] }))
      .sort((a, b) => b.rank - a.rank)
      .forEach(({ text, x, below, above, look, w }) => {
        const free = (top) =>
          !taken.some(
            ([a, b, n]) =>
              Math.abs(a - x) < (n + w) / 2 && Math.abs(b - top) < 21,
          );
        const top = [below, above].find(free);
        if (top === undefined) return;
        taken.push([x, top, w]);
        this.plate(text, x, top, look);
      });
  }
  names(s) {
    const { c } = this;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = `700 ${clamp(s * 3.4, 13, 34)}px Unna, serif`;
    c.fillStyle = "#1b1712";
    c.globalAlpha = 0.4;
    if (s > 3.4)
      this.centres.forEach(([x, y], p) => {
        if (!provinces[p]) return;
        c.fillText(provinces[p], ...this.screen(x, y));
      });
    c.globalAlpha = 1;
  }
  outlaws(s) {
    const { c } = this,
      size = clamp(s * 2, 20, 46);
    for (const [x, y, level] of this.bands) {
      if (this.cleared.has(x + y * this.cols)) continue;
      const [a, b] = this.screen(x + 0.5, y + 0.5);
      if (a < -20 || b < -20 || a > innerWidth + 20 || b > innerHeight + 20)
        continue;
      if (s < 20) {
        c.fillStyle = "#3a1c15b0";
        c.beginPath();
        c.arc(a, b, 1.6 + level * 0.55, 0, 7);
        c.fill();
        continue;
      }
      const empire = this.land[x + y * this.cols] >= 24;
      this.icon(
        level > 3 ? "jinete" : "lancero",
        empire ? EMPIRE : NOBODY,
        a,
        b,
        size,
      );
      if (s > 23)
        this.plate(String(level), a + size * 0.34, b + size * 0.1, {});
    }
  }
  roads(s) {
    const { c } = this,
      now = this.clock();
    for (const m of this.marches) {
      const [x, y] = this.screen(m.fx + 0.5, m.fy + 0.5),
        [a, b] = this.screen(m.x + 0.5, m.y + 0.5);
      const u = clamp((now - m.depart) / (m.arrive - m.depart || 1), 0, 1);
      const css = m.hostile ? "#e0432c" : "#fff3d6";
      c.lineCap = "round";
      for (const [color, width] of [
        ["#140f0daa", 5],
        [css, 2],
      ]) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.setLineDash([2, 8]);
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(a, b);
        c.stroke();
      }
      c.setLineDash([]);
      const kind = { comercio: "carreta", fundar: "carreta" }[m.kind];
      this.icon(
        kind ?? "jinete",
        m.hostile ? 2 : this.me,
        x + (a - x) * u,
        y + (b - y) * u,
        clamp(s * 2.2, 26, 48),
      );
    }
  }
  settlement(t, s) {
    const [x, y] = this.screen(t.x + 0.5, t.y + 0.5);
    if (x < -80 || y < -80 || x > innerWidth + 80 || y > innerHeight + 80)
      return;
    const weight = t.city ? this.rule(28, t.city) : 0;
    const empire = this.land[t.x + t.y * this.cols] >= 24;
    const skin = t.faction >= 0 ? t.faction : empire ? EMPIRE : NOBODY;
    const size = t.city
      ? clamp(s * (2 + weight * 0.35), 16 + weight * 2.4, 74)
      : clamp(s * 1.9, 9, 48);
    this.icon(t.city ? "comandancia" : "casa", skin, x, y, size);
    const label = t.city
      ? s > 6 || (s > 4 && weight > 1) || weight > 3
      : t.mine || s > 17;
    if (label)
      this.labels.push({
        text: t.name,
        x,
        below: y + size * 0.33,
        above: y - size * 0.55 - 14,
        rank: t.mine ? 99 : weight,
        look: {
          bar: t.faction >= 0 ? livery[t.faction].css : "",
          bold: t.mine,
          alpha: t.city || t.mine ? 1 : 0.85,
        },
      });
  }
}
