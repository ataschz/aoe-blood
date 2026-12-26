// The persistent world on screen: your settlements, the map of the viceroyalty
// and the news. The server keeps the truth and Blood sets every price. Nothing
// here has to stay open for the world to go on.
import {
  Castle,
  ChevronDown,
  Flag,
  Hammer,
  Map as MapIcon,
  Menu,
  ScrollText,
  Shield,
  Sun,
  Swords,
  Users,
  X,
} from "lucide";
import { shield } from "./caudillo.js";
import {
  civs,
  clamp,
  Game,
  resources,
  safe,
  skills,
  unitName,
} from "./game.js";
import { Chart, provinces, terrains } from "./mapa.js";
import {
  FIELDS,
  paths,
  SITES,
  souls,
  stage as growth,
  stages,
} from "./plano.js";
import { meter } from "./medidor.js";
import { ambience, say, setMood } from "./sonido.js";
import { Life } from "./vida.js";
import { livery } from "./world.js";

const $ = (q) => document.querySelector(q);
const HOME = 0,
  STORE = 5,
  HOUSES = 6,
  BARRACKS = 7,
  TOWER = 8,
  SHOP = 9,
  CART = 5;
const NOBODY = 11;
const GOODS = ["alimento", "madera", "oro", "piedra"];
// Name, icon and what it is for. src/plano.js says where each one stands.
const WORKS = [
  ["Comandancia", "comandancia", "Acelera las obras y abre edificios."],
  ["Chacra", "granja", "Da alimento."],
  ["Aserradero", "monte", "Da madera."],
  ["Mina", "veta", "Da oro."],
  ["Cantera", "cantera", "Da piedra."],
  ["Galpón", "galpon", "Guarda más recursos y esconde una parte."],
  ["Casas", "casa", "Dan lugar para más tropa."],
  ["Cuartel", "cuartel", "Entrena tu tropa."],
  ["Mangrullo", "mangrullo", "Vigila y dispara cuando te atacan."],
  ["Pulpería", "pulperia", "Cambia recursos y manda carretas."],
];
const inCountry = (n) => FIELDS.includes(n);
const TALL = [3.6, 1.8, 3.4, 2.4, 2.6, 2.1, 1.9, 2.3, 4.6, 2];
const TROOPS = [
  "",
  "",
  "Lanceros",
  "Fusileros",
  "Jinetes",
  "Carretas de colonos",
];
const FACES = ["", "", "lancero", "fusilero", "jinete", "carreta"];
const GIFTS = [
  "de alimento",
  "de madera",
  "de oro",
  "de piedra",
  "de velocidad de entrenamiento",
  "de velocidad de marcha",
];
const FOUNDED = [
  0, 1580, 1573, 1730, 1588, 1573, 1553, 1565, 1582, 1683, 1591, 1562, 1561,
  1594, 1724, 1537, 1548, 1571, 1538, 1545, 1561, 1544, 1541, 1550, 1772, 1554,
  1719, 1593, 1574, 1606, 1680, 1536, 1783, 1786, 1570, 1744, 1737,
];
const number = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const fmt = (n) => number.format(Math.floor(n));
const sum = (list) => list.reduce((a, b) => a + b, 0);
export function span(seconds) {
  const s = Math.max(0, Math.ceil(seconds)),
    [d, h, m] = [
      Math.floor(s / 86400),
      Math.floor(s / 3600) % 24,
      Math.floor(s / 60) % 60,
    ];
  const two = (n) => String(n).padStart(2, "0");
  return d
    ? `${d} d ${h} h`
    : h
      ? `${h}:${two(m)}:${two(s % 60)}`
      : `${m}:${two(s % 60)}`;
}
const hour = (t) =>
  new Date(t).toLocaleTimeString("es-AR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
const day = (t) => {
  const date = new Date(t);
  return date.toDateString() === new Date().toDateString()
    ? hour(t)
    : date.toLocaleDateString("es-AR", { day: "numeric", month: "short" }) +
        ", " +
        hour(t);
};
const plural = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;

export function realm({
  accounts,
  icon,
  tile,
  portrait,
  notice,
  play,
  stage,
  engine,
  fight,
  menu,
  saving,
}) {
  let rule,
    module,
    chart,
    state,
    offset = 0,
    here = 0, // settlement on screen
    tab = "pueblo",
    focus = null,
    draft = {},
    country = { towns: [], cleared: [], dry: [] },
    countryAt = 0,
    timer,
    busy = false,
    village,
    villageKey = "",
    world,
    drag = null,
    area = 0, // the town or its country
    flight = null,
    lag = 0,
    last = 0,
    heard = 0,
    second = 0;
  const root = document.createElement("div");
  root.id = "realm";
  root.hidden = true;
  root.innerHTML = `
    <canvas id="pais" hidden></canvas>
    <div id="plots"></div>
    <div id="places" role="group" aria-label="Qué mirar"><button data-area="0">Pueblo</button><button data-area="1">Campo</button><span></span></div>
    <header id="crown">
      <button id="r-leader" data-tip="Tu caudillo"><span class="pennant"></span></button>
      <label id="r-town"><select aria-label="Asentamiento"></select>${icon(ChevronDown, 15)}</label>
      <div id="r-stock">${GOODS.map((g) => `<div>${tile(g)}<span><b></b><small></small></span><i></i></div>`).join("")}<div>${icon(Users, 18)}<span><b></b><small>tropa</small></span></div></div>
      <button id="r-menu" aria-label="Menú">${icon(Menu, 20)}</button>
    </header>
    <nav id="tabs">${[
      ["pueblo", "Pueblo", Castle],
      ["mapa", "Mapa", MapIcon],
      ["partes", "Partes", ScrollText],
    ]
      .map(
        ([id, label, i]) =>
          `<button data-tab="${id}">${icon(i, 21)}<span>${label}</span><b hidden></b></button>`,
      )
      .join("")}</nav>
    <section id="news" hidden></section>
    <aside id="board"></aside>`;
  $("#interface").after(root);
  const board = root.querySelector("#board"),
    plots = root.querySelector("#plots"),
    pais = root.querySelector("#pais"),
    news = root.querySelector("#news"),
    field = $("#field");
  plots.innerHTML = WORKS.map(
    ([name], n) => `<button data-site="${n}" aria-label="${name}"></button>`,
  ).join("");

  // Time and numbers --------------------------------------------------------
  const now = () => Date.now() + offset;
  const town = () => state?.towns.find((t) => t.id === here) ?? state?.towns[0];
  const me = () => accounts.player.caudillo;
  const pace = () => state.prisa || 1;
  const left = (t) => (t - now()) / 1000;
  const cap = (t) => rule(4, t.levels[STORE]);
  const has = (t, r) => {
    const v = t.res[r] + (t.rates[r] * pace() * (now() - t.at)) / 3.6e6;
    return clamp(v, 0, Math.max(cap(t), t.res[r]));
  };
  const land = (x, y) => rule(13, x, y) % 32;
  const terrain = (x, y) => terrains[Math.floor(rule(13, x, y) / 32)];
  const jobs = (t, kind) => t.jobs.filter((j) => j.kind === kind);
  /** Level a building will have once its queued works finish. */
  const planned = (t, what) =>
    t.levels[what] + jobs(t, "obra").filter((j) => j.what === what).length;
  const free = (t) => rule(6, t.levels[HOUSES], t.levels[HOME]) - t.mouths;
  const yields = (t, r, level) => {
    const rules = state.towns.some((o) => o.city && o.city === land(t.x, t.y));
    const share = r === 0 && t.dry ? rule(37, t.wells ? 1 : 0) : 1;
    const full = rule(
      3,
      r,
      level,
      me().faction,
      me().skill,
      state.boosts[r] + (rules ? rule(30) : 0),
    );
    return Math.floor(full * share);
  };
  const travel = (kinds, x, y, hero) => {
    const t = town(),
      guide = hero ? me().skill : 0;
    const slow = Math.max(
      ...kinds.map((k) => rule(12, k, me().faction, guide)),
    );
    const roads = kinds[0] === 0 ? 1 : 1 - state.boosts[5];
    return (Math.hypot(x - t.x, y - t.y) * slow * roads) / pace();
  };
  /** What stops somebody from paying, in words, or nothing. */
  function short(t, price) {
    const lack = price
      .map((v, r) => [r, v - has(t, r)])
      .filter(([, v]) => v > 0);
    if (!lack.length) return "";
    if (price.some((v) => v > cap(t)))
      return "No entra en tu galpón. Ampliálo.";
    const wait = Math.max(
      ...lack.map(([r, v]) =>
        t.rates[r] > 0 ? (v / t.rates[r] / pace()) * 3600 : Infinity,
      ),
    );
    return wait === Infinity
      ? "Te falta " +
          resources[lack.find(([r]) => t.rates[r] <= 0)[0]].toLowerCase() +
          " y no estás produciendo."
      : "Te alcanza en " + span(wait) + ".";
  }
  const priceTag = (t, price) =>
    `<div class="price" data-t="${t.id}">${price
      .map((v, r) =>
        v
          ? `<span class="${has(t, r) < v ? "lack" : ""}" data-r="${r}" data-v="${v}">${tile(GOODS[r])}${fmt(v)}</span>`
          : "",
      )
      .join("")}</div>`;
  const clockTag = (t) => `<time data-until="${t}">${span(left(t))}</time>`;
  const party = (troops, extra = "") =>
    `<div class="party">${troops
      .map((n, i) =>
        n
          ? `<span title="${TROOPS[i + 2]}">${tile(FACES[i + 2])}${fmt(n)}</span>`
          : "",
      )
      .join("")}${extra}</div>`;

  // Talking to the world ------------------------------------------------------
  async function ask(order, quiet = false) {
    const wantsMap =
      tab === "mapa" &&
      (Date.now() - countryAt > 60_000 || order.op !== "estado");
    const fresh = await accounts.world({
      ...order,
      mapa: wantsMap || !countryAt,
    });
    const first = !state;
    if (!first) announce(state, fresh);
    state = fresh;
    offset = fresh.now - Date.now();
    if (fresh.map) {
      country = fresh.map;
      countryAt = Date.now();
    }
    if (!state.towns.some((t) => t.id === here)) here = state.towns[0]?.id ?? 0;
    if (first || !quiet) draft.error = "";
    refresh();
    plan();
    return fresh;
  }
  /** Somebody shouts when works end or an enemy shows up. */
  function announce(old, fresh) {
    const known = new Set([...old.threats, ...old.battles].map((o) => o.id));
    if (
      [...fresh.threats, ...fresh.battles].some(
        (o) => !known.has(o.id) && o.side !== 0,
      )
    )
      return say("aviso_ataque", 0.9);
    const before = old.towns.find((t) => t.id === here),
      after = fresh.towns.find((t) => t.id === here);
    if (before && after && sum(after.levels) > sum(before.levels))
      say("aviso_obra", 0.8);
  }
  /** An order given with a button. Says what went wrong next to it. */
  async function send(order, done) {
    if (busy) return;
    busy = true;
    board.classList.add("busy");
    try {
      await ask(order);
      play(order.op === "construir" ? 1 : 0);
      done?.();
      return true;
    } catch (err) {
      notice(err.message, 4500);
    } finally {
      busy = false;
      board.classList.remove("busy");
    }
  }
  /** Looks again at the next event, or in half a minute. */
  function plan() {
    clearTimeout(timer);
    if (root.hidden || document.hidden) return;
    const events = [
      ...state.towns.flatMap((t) => t.jobs.map((j) => j.done)),
      ...state.marches.map((m) => m.arrive),
      ...state.threats.map((m) => m.arrive),
      ...state.battles.map((b) => b.until),
      ...state.deals.map((d) => d.until),
      ...state.towns.flatMap((t) => (t.dry ? [t.dry] : [])),
    ].filter((t) => t > now() - 5000);
    const next = Math.min(...events) - now() + 400;
    timer = setTimeout(poll, clamp(next, 1500, 30_000));
  }
  async function poll() {
    if (root.hidden || document.hidden) return;
    if (!busy)
      try {
        await ask({ op: "estado" }, true);
        return;
      } catch (err) {
        notice(err.message, 4000);
      }
    timer = setTimeout(poll, 15_000);
  }

  // The settlement --------------------------------------------------------------
  function raise() {
    const t = town();
    if (!t || !world) return;
    const doing = jobs(t, "obra").map((j) => j.what),
      crowd = t.troops.slice(0, 3).map((n) => Math.ceil(n / 4) * 4),
      hero = state.hero.home === t.id && state.hero.healed <= now();
    const key = [t.id, t.levels, crowd, hero, doing, !!t.dry].join();
    if (key === villageKey && world.game === village) return;
    const same = village?.town === t.id && world.game === village;
    const camera = [world.x, world.z, world.zoom];
    villageKey = key;
    const neighbours = same ? village.life.agents : [];
    village = Game.village(module, {
      map: rule(18, t.x, t.y),
      civ: me().faction,
      hero,
      troops: t.troops.slice(0, 3),
      levels: t.levels,
    });
    village.town = t.id;
    village.dry = !!t.dry;
    const { w } = village,
      grown = growth(t.levels),
      worked = FIELDS.map((n) => (t.levels[n] ? 1 : 0)).join("");
    village.plan = {
      key: [village.map, grown, worked, t.levels[BARRACKS] > 0].join(),
      path: paths(t.levels),
    };
    village.life = new Life({
      id: t.id,
      map: village.map,
      levels: t.levels,
      troops: t.troops.slice(0, 3),
      hero,
      tint: livery[me().faction].tint,
      busy: doing,
      solid: village
        .all()
        .map((i) => ({ x: w[i + 2], z: w[i + 3], r: w[i + 6] })),
    });
    village.life.welcome(neighbours);
    world.load(village);
    if (same) [world.x, world.z, world.zoom] = camera;
    else frame(false);
    world.focus();
    const chip = root.querySelector("#places span");
    chip.innerHTML = `<b>${stages[grown]}</b> ${plural(souls(t.levels), "habitante", "habitantes")}`;
  }
  /** Fits the town or its country between the header and the board. */
  function frame(glide = true) {
    const [right, bottom] = sheet()
      ? [0, 56 + innerHeight * 0.32]
      : [column(), 0];
    // On a phone lying down the switch takes a good part of the height.
    const top = innerHeight < 520 ? 88 : 44,
      [w, h] = [innerWidth - right, innerHeight - bottom - top];
    const [ox, oz, oldZoom] = [world.x, world.z, world.zoom];
    const grown = growth(town().levels);
    // The frame opens as the place grows.
    const [x1, z1, x2, z2] = area
      ? [-33, -24, -10, -4]
      : [
          [-25, 7, -6, 23],
          [-26, 6, -6, 24],
          [-27, 6, -6, 25],
          [-30, 5, -6, 26],
          [-33, 4, -6, 27],
        ][grown];
    [world.x, world.z, world.zoom] = [(x1 + x2) / 2, (z1 + z2) / 2, 1];
    world.focus();
    const flat = 38 / Math.hypot(38, 41),
      wide = (x2 - x1 + 3) * world.unit,
      tall = ((z2 - z1) * flat + 5) * world.unit;
    const zoom = clamp(Math.min(w / wide, h / tall), 0.62, 1.5),
      unit = world.unit * zoom;
    const to = {
      x: world.x + right / 2 / unit,
      z: world.z + ((bottom - top) / 2 / unit - 1.2) / flat,
      zoom,
    };
    if (glide) {
      [world.x, world.z, world.zoom] = [ox, oz, oldZoom];
      flight = to;
    } else [world.x, world.z, world.zoom] = [to.x, to.z, to.zoom];
    world.focus();
    for (const b of root.querySelectorAll("[data-area]"))
      b.setAttribute("aria-pressed", Number(b.dataset.area) === area);
  }
  function wander(to) {
    if (area === to) return;
    area = to;
    frame();
  }
  function labels() {
    const t = town();
    if (!t) return;
    const doing = new Map();
    for (const j of jobs(t, "obra"))
      if (!doing.has(j.what)) doing.set(j.what, j);
    plots.querySelectorAll("button").forEach((el, n) => {
      const level = t.levels[n],
        job = doing.get(n),
        open = t.levels[HOME] >= rule(19, n),
        next = planned(t, n) + 1;
      const ready =
        open &&
        next <= 10 &&
        jobs(t, "obra").length < 2 &&
        [0, 1, 2, 3].every((r) => has(t, r) >= rule(1, n, next, r));
      el.className = [
        level ? "" : "empty",
        job ? "doing" : ready ? "ready" : "",
        focus?.site === n ? "chosen" : "",
      ].join(" ");
      const html = `<b>${job ? icon(Hammer, 13) : level || "+"}</b><span>${WORKS[n][0]}</span>${job ? `<time data-until="${job.done}">${span(left(job.done))}</time>` : ""}`;
      if (el.dataset.html !== html.replace(/>[\d: dh]+<\/time>/, "")) {
        el.dataset.html = html.replace(/>[\d: dh]+<\/time>/, "");
        el.innerHTML = html;
      }
    });
  }
  function place() {
    plots.querySelectorAll("button").forEach((el, n) => {
      const [x, y] = world.screen(
        SITES[n][0],
        TALL[n] * (town().levels[n] ? 1 : 0.2) + 0.5,
        SITES[n][1],
      );
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
    });
  }
  field.addEventListener("pointerdown", (e) => {
    if (root.hidden || e.button) return;
    field.setPointerCapture(e.pointerId);
    flight = null;
    drag = { x: e.clientX, y: e.clientY, cx: world.x, cz: world.z, far: 0 };
  });
  field.addEventListener("pointermove", (e) => {
    if (root.hidden || !drag) return;
    const [dx, dy] = [e.clientX - drag.x, e.clientY - drag.y];
    drag.far = Math.max(drag.far, Math.hypot(dx, dy));
    if (drag.far < 6) return;
    world.x = drag.cx - dx / world.unit;
    world.z = drag.cz - (dy / world.unit) * (Math.hypot(38, 41) / 38);
    world.focus();
    // The switch follows whatever is on screen.
    const seen = world.z < -1 ? 1 : 0;
    if (seen !== area) {
      area = seen;
      for (const b of root.querySelectorAll("[data-area]"))
        b.setAttribute("aria-pressed", Number(b.dataset.area) === area);
    }
  });
  field.addEventListener("pointerup", (e) => {
    if (root.hidden || !drag) return;
    const tapped = drag.far < 6;
    drag = null;
    if (!tapped) return;
    const [x, z] = world.point(e.clientX, e.clientY);
    const near = WORKS.map((_, n) => [
      n,
      Math.hypot(SITES[n][0] - x, SITES[n][1] - z - TALL[n] * 0.4) -
        (inCountry(n) ? 1.5 : 0),
    ]).sort((a, b) => a[1] - b[1])[0];
    look(near[1] < 3 ? { site: near[0] } : null);
  });
  field.addEventListener("wheel", (e) => {
    if (root.hidden) return;
    world.zoom = clamp(world.zoom * Math.exp(-e.deltaY * 0.0011), 0.6, 2);
    world.focus();
  });
  root.querySelector("#places").onclick = (e) => {
    const to = e.target.closest("[data-area]")?.dataset.area;
    if (to === undefined) return;
    play();
    look(null);
    area = Number(to);
    frame();
  };
  plots.onclick = (e) => {
    const site = e.target.closest("[data-site]")?.dataset.site;
    if (site) look({ site: Number(site) });
  };

  // The board: whatever is chosen, or how everything goes ------------------------
  function look(what) {
    if (
      what?.site === BARRACKS &&
      town()?.troops.some(Boolean) &&
      focus?.site !== BARRACKS
    )
      say("orden", 0.6);
    focus = what;
    if (what?.site !== undefined && tab === "pueblo")
      wander(inCountry(what.site) ? 1 : 0);
    if (what)
      draft = { troops: [0, 0, 0], goods: [0, 0, 0, 0], count: 1, play: true };
    chart?.select(what?.cell ?? null);
    document.body.classList.toggle("boarded", !!what);
    show();
    labels();
    board.scrollTop = 0;
  }
  function building(n) {
    const t = town(),
      [name, face, about] = WORKS[n],
      level = t.levels[n],
      next = planned(t, n) + 1,
      need = rule(19, n),
      price = [0, 1, 2, 3].map((r) => rule(1, n, next, r)),
      job = jobs(t, "obra").find((j) => j.what === n);
    const effect = (l) => {
      if (n === HOME) return `Obras ${4 * Math.max(0, l - 1)} % más rápidas`;
      if (n < STORE) return `${fmt(yields(t, n - 1, l))} por hora`;
      if (n === STORE)
        return `Guarda ${fmt(rule(4, l))}, esconde ${fmt(rule(5, l))}`;
      if (n === HOUSES) return `Lugar para ${rule(6, l, t.levels[HOME])}`;
      if (n === BARRACKS)
        return `Entrena ${6 * Math.max(0, l - 1)} % más rápido`;
      if (n === TOWER)
        return l ? plural(Math.ceil(l / 2), "torre", "torres") : "Sin torres";
      return l ? `Carretas para ${fmt(rule(21, l))}` : "Sin carretas";
    };
    let action;
    if (next > 10) action = "<p>Ya está en el nivel máximo.</p>";
    else if (t.levels[HOME] < need)
      action = `<p>Necesitás la comandancia en nivel ${need}.</p>`;
    else {
      const full = jobs(t, "obra").length >= 2;
      action = `<div class="step"><span>Nivel ${next}</span><b>${effect(next)}</b></div>
        ${priceTag(t, price)}
        <button class="go" data-do="build" data-price="${price}" ${full ? "disabled" : ""}>${level ? "Ampliar" : "Construir"} <small>${span(rule(2, n, next, t.levels[HOME]) / pace())}</small></button>
        <p class="why" data-why="${price}">${full ? "Ya tenés dos obras en marcha." : short(t, price)}</p>`;
    }
    const recruits =
      n === BARRACKS && level ? [2, 3, 4] : n === HOME ? [CART] : [];
    return `<header>${tile(face, me().faction)}<div><h2>${name}</h2><small>${level ? "Nivel " + level + ". " : ""}${about}</small></div></header>
      ${level ? `<div class="step"><span>Hoy</span><b>${effect(level)}</b></div>` : ""}
      ${n === 1 && t.dry ? `<p>Hay sequía: rinde ${t.wells ? "un poco menos, gracias a los pozos" : "la mitad"}.</p>` : ""}
      ${job ? `<div class="line">${icon(Hammer, 16)}<span>En obra</span>${clockTag(job.done)}</div>` : ""}
      ${action}
      ${recruits.map((k) => recruit(t, k)).join("")}
      ${n === SHOP && level ? trade(t) : ""}
      ${n === HOME && !t.city ? `<form data-form="nombrar" class="inline"><input name="name" maxlength="24" minlength="2" required value="${safe(draft.name ?? t.name)}" aria-label="Nombre del pueblo"><button>Renombrar</button></form>` : ""}`;
  }
  function recruit(t, k) {
    const cart = k === CART,
      need = rule(10, k),
      level = t.levels[cart ? HOME : BARRACKS];
    const label = cart ? "Carreta de colonos" : unitName(k, me().faction);
    if (level < need)
      return `<section class="recruit off">${tile(FACES[k], me().faction)}<div><h3>${label}</h3><small>${cart ? "Con la comandancia" : "Con el cuartel"} en nivel ${need}${cart ? " podés fundar otro pueblo" : ""}</small></div></section>`;
    const price = [0, 1, 2, 3].map((r) => rule(8, k, r, me().faction)),
      seconds =
        (rule(9, k, t.levels[BARRACKS]) * (1 - state.boosts[4])) / pace();
    if (cart && state.reach.planned >= state.reach.limit)
      return `<section class="recruit off">${tile("carreta")}<div><h3>${label}</h3><small>Ya fundaste todo lo que podés. Llevá una comandancia al próximo nivel 5 o 10.</small></div></section>`;
    const max = Math.max(
      0,
      Math.min(
        50,
        free(t),
        cart ? state.reach.limit - state.reach.planned : 50,
        ...price.map((v, r) => (v ? Math.floor(has(t, r) / v) : 50)),
      ),
    );
    const count = clamp(draft["n" + k] ?? 1, 1, 50);
    return `<section class="recruit">${tile(FACES[k], me().faction)}<div><h3>${label}</h3><small>${span(seconds)} cada ${cart ? "una" : "uno"}</small></div>
      ${priceTag(t, price)}
      <div class="count"><input type="number" name="n${k}" min="1" max="50" value="${count}" aria-label="Cantidad de ${TROOPS[k].toLowerCase()}"><button data-max="${k}" data-n="${max}">Máx. ${max}</button><button class="go" data-do="train" data-k="${k}">Entrenar</button></div>
      ${free(t) < 1 ? '<p class="why">No queda lugar. Ampliá las casas.</p>' : ""}</section>`;
  }
  const options = (chosen) =>
    resources
      .map(
        (r, i) =>
          `<option value="${i}" ${i === chosen ? "selected" : ""}>${r}</option>`,
      )
      .join("");
  function trade(t) {
    const rate = rule(20, t.levels[SHOP]),
      amount = draft.amount ?? 100;
    return `<section><h3>Cambiar recursos</h3><form data-form="cambiar" class="swap">
      <input name="amount" type="number" min="1" max="${Math.floor(cap(t))}" value="${amount}" aria-label="Cantidad"><select name="give" aria-label="Das">${options(draft.give ?? 1)}</select>
      <span>por <output>${fmt(amount * rate)}</output></span><select name="take" aria-label="Recibís">${options(draft.take ?? 0)}</select><button class="go">Cambiar</button></form></section>`;
  }

  function cell([x, y]) {
    const mine = state.towns.find((t) => t.x === x && t.y === y),
      other = country.towns.find((t) => t[1] === x && t[2] === y),
      p = land(x, y),
      level = other ? 0 : rule(15, x, y),
      wiped = country.cleared.some(([a, b]) => a === x && b === y),
      where = provinces[p]
        ? `${provinces[p]}. ${terrain(x, y)}.`
        : "Fuera del mapa.";
    const head = (face, skin, title, text) =>
      `<header>${face ? tile(face, skin) : ""}<div><h2>${safe(title)}</h2><small>${text}</small></div></header>`;
    if (other || mine) {
      const [id, , , city, faction, name, user, , sheltered] = other ?? [
        mine.id,
        x,
        y,
        mine.city,
        me().faction,
        mine.name,
        accounts.player.user,
      ];
      const empire = p >= 24;
      const owner = mine
        ? "Es tuyo."
        : user
          ? `De ${safe(user)}, ${civs[faction][0]}.`
          : empire
            ? "Del Imperio del Brasil."
            : "Sin caudillo que la gobierne.";
      const info = city ? cityInfo(city, user || mine) : "";
      const title = mine?.name ?? name;
      const top = head(
        city ? "comandancia" : "casa",
        faction >= 0 ? faction : empire ? 10 : 11,
        title,
        `${owner} ${where}`,
      );
      if (mine)
        return `${top}${info}${id === town().id ? '<button class="go" data-tab="pueblo">Ver el pueblo</button>' : `<button class="go" data-visit="${id}">Ir a ${safe(title)}</button>${army(x, y, "refuerzo")}${carts(id, x, y)}`}`;
      if (faction === me().faction)
        return `${top}${info}<p>Es de tu facción. No se atacan entre ustedes.</p>`;
      if (sheltered && !city)
        return `${top}<p>Está bajo protección de recién llegado. Todavía no se puede atacar.</p>`;
      return top + info + army(x, y, "ataque");
    }
    const deal = state.deals.find((d) => d.x === x && d.y === y);
    if (deal)
      return `${head("carreta", NOBODY, "Contrabandistas", where)}
        <p>${deal.town === town().id ? "Te ofrecen un trato desde el pueblo. " : ""}También podés mandar tropa y decomisar la carga: son ${fmt(rule(17, deal.level))} de cada recurso.</p>
        <h3>La cuidan</h3>${party([2, 3, 4].map((k) => rule(16, deal.level, k)))}${army(x, y, "ataque")}`;
    if (level && !wiped) {
      const empire = p >= 24;
      return `${head(level > 3 ? "jinete" : "lancero", empire ? 10 : 11, empire ? "Patrulla imperial" : "Bandoleros", where)}
        ${party([2, 3, 4].map((k) => rule(16, level, k)))}
        <p>Si los vencés te llevás ${fmt(rule(17, level))} de cada recurso.</p>${army(x, y, "ataque")}`;
    }
    if (!p)
      return head("", 0, "Fuera del territorio", "Acá no llega el virreinato.");
    if (!rule(24, x, y))
      return head(
        "",
        0,
        wiped ? "Campamento vacío" : provinces[p],
        p >= 24 && p < 27
          ? "Tierra del Imperio. No se puede fundar, pero sus ciudades se conquistan."
          : wiped
            ? "Los bandoleros van a volver."
            : "Territorio de las naciones indígenas. No se puede fundar.",
      );
    const t = town(),
      seconds = travel([CART], x, y);
    const crowded = country.towns.some(
      (o) => Math.abs(o[1] - x) <= 1 && Math.abs(o[2] - y) <= 1,
    );
    return `${head("", 0, "Tierra libre", where)}${
      crowded
        ? "<p>Hay un vecino pegado. Buscá un lugar con aire alrededor.</p>"
        : t.troops[3]
          ? `<form data-form="fundar" class="inline"><input name="name" minlength="2" maxlength="24" required placeholder="Nombre del pueblo" value="${safe(draft.name ?? "")}"><button class="go">Fundar</button></form><p>La carreta llega en ${span(seconds)}.</p>`
          : `<p>Para fundar acá necesitás una carreta de colonos en ${safe(t.name)}. Se entrena en la comandancia desde el nivel 5.</p>`
    }`;
  }
  function cityInfo(city, ruled) {
    const weight = rule(28, city),
      gift = rule(27, city);
    const joins = [2, 3].map((k) => rule(31, city, k));
    return `<div class="step"><span>Fundada en ${FOUNDED[city]}</span><b>+${weight * 2} % ${GIFTS[gift]}</b></div>
      <p>Quien la gobierna le da esa ventaja a toda su facción${city <= 26 ? `, y produce un 25 % más en ${provinces[city]}` : ""}.</p>
      ${ruled ? "" : `<h3>La defienden</h3>${party([2, 3, 4].map((k) => rule(25, city, k)))}<p>Si la reclamás se te suman ${joins[0]} lanceros y ${joins[1]} fusileros, y te quedás con su galpón.</p>`}`;
  }
  /** The form that sends an army somewhere. */
  function army(x, y, kind) {
    const t = town(),
      attack = kind === "ataque",
      hero = state.hero.home === t.id && state.hero.healed <= now();
    if (!sum(t.troops.slice(0, 3)) && !hero)
      return `<p>No tenés tropa en ${safe(t.name)}.</p>`;
    const troops = draft.troops.map((n, i) => Math.min(n, t.troops[i]));
    const kinds = troops.flatMap((n, i) => (n ? [i + 2] : []));
    if (draft.hero && hero) kinds.push(4);
    const seconds = kinds.length ? travel(kinds, x, y, draft.hero && hero) : 0;
    return `<form data-form="${kind}" class="army"><h3>${attack ? "Atacar" : "Reforzar"} desde ${safe(t.name)}</h3>
      ${[2, 3, 4]
        .map((k, i) =>
          t.troops[i]
            ? `<label>${tile(FACES[k], me().faction)}<span>${TROOPS[k]}</span><input type="number" name="t${i}" min="0" max="${t.troops[i]}" value="${troops[i]}"><button type="button" data-all="${i}">de ${fmt(t.troops[i])}</button></label>`
            : "",
        )
        .join("")}
      ${hero ? `<label class="check"><input type="checkbox" name="hero" ${draft.hero ? "checked" : ""}><span>Va ${safe(me().first + " " + me().last)}</span></label>` : ""}
      ${attack ? stance("play", draft.play) : ""}
      <button class="go" ${kinds.length ? "" : "disabled"}>${attack ? "Marchar" : "Mandar"} <small>${kinds.length ? `${span(seconds)}, llega ${day(now() + seconds * 1000)}` : "elegí la tropa"}</small></button></form>`;
  }
  const stance = (name, value) =>
    `<fieldset class="stance"><legend>La batalla</legend>${[
      [1, "La dirijo yo"],
      [0, "Que se resuelva sola"],
    ]
      .map(
        ([v, text]) =>
          `<label><input type="radio" name="${name}" value="${v}" ${!!value === !!v ? "checked" : ""}><span>${text}</span></label>`,
      )
      .join("")}</fieldset>`;
  function carts(id, x, y) {
    const t = town();
    if (!t.levels[SHOP]) return "";
    return `<form data-form="enviar" class="army"><h3>Mandar recursos</h3>${resources
      .map(
        (r, i) =>
          `<label>${tile(GOODS[i])}<span>${r}</span><input type="number" name="g${i}" min="0" value="${draft.goods[i]}"></label>`,
      )
      .join(
        "",
      )}<button class="go">Mandar <small>${span(travel([0], x, y))}</small></button></form>`;
  }

  /** The next thing worth doing, for somebody who has just arrived. */
  function advice(t) {
    const steps = [
      [
        t.levels[2] && t.levels[3] && t.levels[4],
        2,
        "Levantá un aserradero, una mina y una cantera para tener de todo.",
      ],
      [
        t.levels[HOME] >= 2,
        HOME,
        "Subí la comandancia a nivel 2 para poder hacer un cuartel.",
      ],
      [
        t.levels[BARRACKS],
        BARRACKS,
        "Construí un cuartel para entrenar tropa.",
      ],
      [
        t.levels[HOUSES],
        HOUSES,
        "Hacé casas: sin lugar no podés sumar soldados.",
      ],
      [
        state.reports.some((r) => r.kind === "batalla"),
        -1,
        "Buscá bandoleros cerca en el mapa y atacalos. Dejan recursos.",
      ],
      [
        t.levels[STORE] >= 2,
        STORE,
        "Ampliá el galpón para guardar más mientras no estás.",
      ],
      [
        state.towns.length > 1 || t.levels[HOME] >= 5,
        HOME,
        "Con la comandancia en nivel 5 podés fundar otro pueblo.",
      ],
      [
        state.towns.some((o) => o.city),
        -1,
        "Juntá un ejército y reclamá una ciudad histórica para tu facción.",
      ],
    ];
    const step = steps.find(([done]) => !done);
    if (!step) return "";
    const [, site, text] = step;
    const target = site === 2 ? [2, 3, 4].find((n) => !t.levels[n]) : site;
    return `<button class="advice" ${site < 0 ? 'data-tab="mapa"' : `data-site="${target}"`}><small>Para seguir</small>${text}</button>`;
  }
  function overview() {
    const t = town();
    const out = [];
    for (const b of state.battles) {
      const attack = b.side === 0;
      out.push(`<section class="alarm">${icon(Swords, 18)}<div><h3>${attack ? "Tu ejército está frente a " + (outlaws[b.place] ?? safe(b.place)) : `${b.raid ? the(b.user) : safe(b.user)} ${b.raid && gang(b.user) ? "llegaron" : "llegó"} a ${safe(b.place)}`}</h3>
        <small>${b.live ? "La batalla ya empezó." : `Si no entra nadie se resuelve sola en ${clockTag(b.until)}`}</small>
        <button class="go" data-fight="${b.id}">${b.live ? "Entrar a la batalla" : "Dirigir la batalla"}</button>
        ${b.live || !b.play ? "" : `<button class="quiet" data-skip="${b.id}">Que se resuelva sola</button>`}</div></section>`);
    }
    for (const m of state.threats) {
      const target = state.towns.find((o) => o.id === m.town);
      out.push(`<section class="alarm">${icon(Shield, 18)}<div><h3>${m.price ? the(m.user) : safe(m.user)} ${m.price && gang(m.user) ? "marchan" : "marcha"} hacia ${safe(target.name)}</h3>
        <small>${m.size === null ? "Con un mangrullo sabrías cuántos son." : plural(m.size, "hombre", "hombres") + "."} Llega en ${clockTag(m.arrive)}</small>
        ${stanceSwitch("march", m.id, m.play, "La defiendo yo")}
        ${m.price ? `<div class="offer"><small>${gang(m.user) ? "Si les pagás, no atacan." : "Con raciones y plata se vuelven, como en los tratados de frontera."}</small>${priceTag(target, m.price)}<button class="go" data-parley="${m.id}" data-town="${m.town}">${gang(m.user) ? "Pagar para que se vayan" : "Parlamentar"}</button></div>` : ""}</div></section>`);
    }
    for (const d of state.deals) out.push(bargain(d));
    if (t.dry) out.push(drought(t));
    const lines = [];
    for (const j of t.jobs)
      lines.push(
        `<div class="line">${j.kind === "obra" ? icon(Hammer, 16) : tile(FACES[j.what])}<span>${j.kind === "obra" ? WORKS[j.what][0] : plural(j.qty, unitName(j.what, -1) ?? "carreta", TROOPS[j.what].toLowerCase())}</span>${clockTag(j.kind === "obra" ? j.done : j.done + (j.qty - 1) * j.each)}</div>`,
      );
    const roads = state.marches.map((m) => {
      const what = {
        ataque:
          "Ataque a " +
          (m.to ||
            (state.deals.some((d) => d.x === m.x && d.y === m.y)
              ? "contrabandistas"
              : "bandoleros")),
        refuerzo: "Refuerzo a " + m.to,
        fundar: "Colonos a " + m.name,
        comercio: "Carretas a " + m.to,
        vuelta: "Vuelta a " + m.to,
      }[m.kind];
      return `<div class="line" data-go="${m.x},${m.y}">${icon(Flag, 16)}<span>${safe(what)}</span>${clockTag(m.arrive)}</div>${m.kind === "ataque" ? stanceSwitch("march", m.id, m.play, "La dirijo yo") : ""}`;
    });
    const { hero } = state;
    const status =
      hero.healed > now()
        ? `Herido, se repone en ${clockTag(hero.healed)}`
        : hero.home
          ? "En " +
            safe(state.towns.find((o) => o.id === hero.home)?.name ?? "")
          : "En marcha";
    return `${out.join("")}${advice(t)}
      ${lines.length ? `<section><h3>En ${safe(t.name)}</h3>${lines.join("")}</section>` : ""}
      ${roads.length ? `<section><h3>En camino</h3>${roads.join("")}</section>` : ""}
      <section><h3>Tropa en ${safe(t.name)}</h3>${sum(t.troops) ? party(t.troops) : "<p>No queda nadie en el pueblo.</p>"}</section>
      <section class="chief">${portrait(me().portrait)}<div><h3>${safe(me().first + " " + me().last)}</h3><small>${status}<br>${skills[me().skill][0]}</small></div></section>
      ${state.shield > now() ? `<p class="why">Nadie puede atacar tus pueblos por ${clockTag(state.shield)}. Si atacás a otra persona, la protección termina.</p>` : ""}`;
  }
  /** Smugglers near a town: a trade, or a load to seize. */
  function bargain(d) {
    const t = state.towns.find((o) => o.id === d.town),
      [give, given, ask, asked] = d.terms,
      goods = [0, 0, 0, 0],
      price = [0, 0, 0, 0];
    goods[give] = given;
    price[ask] = asked;
    const room = cap(t) - has(t, give);
    return `<section class="alarm event">${tile("carreta", NOBODY)}<div><h3>Contrabandistas cerca de ${safe(t.name)}</h3>
      <small>Se van en ${clockTag(d.until)}</small>
      <div class="swapped"><div><small>Te dan</small>${loot(goods)}</div><div><small>Les das</small>${priceTag(t, price)}</div></div>
      ${room < given ? `<small>En tu galpón entran solo ${fmt(Math.max(0, room))}.</small>` : ""}
      <button class="go" data-deal="1" data-town="${t.id}">Aceptar el trato</button>
      <button class="quiet" data-seize="${d.x},${d.y}" data-town="${t.id}">Decomisar la carga</button>
      <button class="quiet" data-deal="0" data-town="${t.id}">Dejar que sigan</button></div></section>`;
  }
  function drought(t) {
    const price = [0, 1, 2, 3].map((r) => rule(38, t.levels[1], r));
    return `<section class="alarm event dry">${icon(Sun, 18)}<div><h3>Sequía en ${provinces[land(t.x, t.y)]}</h3>
      <small>${t.wells ? "Los pozos salvan casi toda la cosecha." : "Tu chacra rinde la mitad."} Vuelve a llover en ${clockTag(t.dry)}</small>
      ${t.wells ? "" : `<div class="offer">${priceTag(t, price)}<button class="go" data-do="wells">Cavar pozos</button></div>`}</div></section>`;
  }
  const stanceSwitch = (kind, id, on, text) =>
    `<label class="check"><input type="checkbox" data-stance="${kind}" data-id="${id}" ${on ? "checked" : ""}><span>${text}</span></label>`;
  function arrival() {
    const p = draft.province ?? 1;
    return `<h2>Llegaste con un puñado de soldados</h2>
      <p>Tu caudillo trae seis lanceros y dos fusileros. Elegí dónde plantarte: tocá una provincia en el mapa.</p>
      <form data-form="fundacion"><label>Provincia<select name="province">${provinces
        .map((name, i) =>
          i && i < 24
            ? `<option value="${i}" ${i === p ? "selected" : ""}>${name}</option>`
            : "",
        )
        .join("")}</select></label>
      <label>Nombre del pueblo<input name="name" minlength="2" maxlength="24" required autocomplete="off" value="${safe(draft.name ?? "")}" placeholder="Fortín Esperanza"></label>
      <button class="go">Fundar</button></form>
      <p class="why">El mundo sigue aunque cierres el juego. Los primeros tres días nadie puede atacarte.</p>`;
  }
  function show() {
    if (!state) return;
    const kept = document.activeElement,
      name = board.contains(kept) ? kept.name : "";
    const html = !state.towns.length
      ? arrival()
      : focus?.site !== undefined
        ? building(focus.site)
        : focus?.cell
          ? cell(focus.cell)
          : overview();
    board.innerHTML =
      (focus
        ? `<button class="back" aria-label="Cerrar">${icon(X, 18)}</button>`
        : "") + `<div>${html}</div>`;
    if (name && kept.type !== "radio" && kept.type !== "checkbox") {
      const input = board.querySelector(`[name="${name}"]`);
      input?.focus();
      if (input?.type === "text") input.setSelectionRange(99, 99);
    }
  }
  board.oninput = (e) => {
    const { name, value, checked, dataset } = e.target;
    if (dataset.stance) {
      send({
        op: "postura",
        [dataset.stance]: Number(dataset.id),
        play: checked,
      });
      return;
    }
    if (name[0] === "t" && name.length === 2)
      draft.troops[name[1]] = Math.max(0, Math.floor(value) || 0);
    else if (name[0] === "g" && name.length === 2)
      draft.goods[name[1]] = Math.max(0, Math.floor(value) || 0);
    else if (name === "hero") draft.hero = checked;
    else if (name === "play") draft.play = value === "1";
    else if (
      ["province", "give", "take", "amount"].includes(name) ||
      (name[0] === "n" && name.length === 2)
    )
      draft[name] = Number(value);
    else draft[name] = value;
    if (name === "province") charted();
    if (name === "amount")
      board.querySelector("output").textContent = fmt(
        value * rule(20, town().levels[SHOP]),
      );
    // Travel time depends on who goes.
    if (/^(t\d|hero)$/.test(name)) show();
  };
  board.onsubmit = (e) => {
    e.preventDefault();
    const kind = e.target.dataset.form,
      t = town(),
      [x, y] = focus?.cell ?? [];
    if (kind === "fundacion")
      return send(
        { op: "fundacion", province: draft.province ?? 1, name: draft.name },
        () => {
          draft = {};
          switchTo("pueblo");
        },
      );
    if (kind === "nombrar")
      return send({ op: "nombrar", town: t.id, name: draft.name ?? t.name });
    if (kind === "cambiar")
      return send({
        op: "cambiar",
        town: t.id,
        give: draft.give ?? 1,
        take: draft.take ?? 0,
        amount: draft.amount ?? 100,
      });
    if (kind === "enviar")
      return send(
        {
          op: "enviar",
          town: t.id,
          to: state.towns.find((o) => o.x === x && o.y === y).id,
          goods: draft.goods,
        },
        () => look(null),
      );
    send(
      {
        op: "marchar",
        town: t.id,
        kind,
        x,
        y,
        troops: draft.troops.map((n, i) => Math.min(n, t.troops[i])),
        hero: !!draft.hero,
        play: draft.play,
        name: draft.name,
      },
      () => {
        look(null);
        notice(kind === "fundar" ? "Los colonos salieron." : "La tropa salió.");
      },
    );
  };
  board.onclick = (e) => {
    const b = e.target.closest("button, [data-go]");
    if (!b) return;
    const { dataset: d } = b,
      t = town();
    if (b.classList.contains("back")) look(null);
    else if (d.tab) switchTo(d.tab);
    else if (d.site) {
      switchTo("pueblo");
      look({ site: Number(d.site) });
    } else if (d.do === "build")
      send({ op: "construir", town: t.id, what: focus.site });
    else if (d.do === "train")
      send({
        op: "entrenar",
        town: t.id,
        what: Number(d.k),
        count: clamp(draft["n" + d.k] ?? 1, 1, 50),
      });
    else if (d.max) {
      draft["n" + d.max] = Math.max(1, Number(d.n));
      show();
    } else if (d.all) {
      draft.troops[d.all] = t.troops[d.all];
      show();
    } else if (d.visit) {
      here = Number(d.visit);
      switchTo("pueblo");
    } else if (d.fight) fight(d.fight);
    else if (d.skip) send({ op: "postura", battle: d.skip, play: false });
    else if (d.deal)
      send(
        { op: "tratar", town: Number(d.town), play: d.deal === "1" },
        () => d.deal === "1" && notice("Trato hecho. Acá nadie vio nada."),
      );
    else if (d.parley)
      send(
        { op: "parlamentar", town: Number(d.town), march: Number(d.parley) },
        () => notice("Aceptaron y se vuelven."),
      );
    else if (d.do === "wells") send({ op: "pozos", town: t.id });
    else if (d.seize) {
      const [x, y] = d.seize.split(",").map(Number);
      here = Number(d.town);
      switchTo("mapa");
      chart.go(x, y, 18);
      look({ cell: [x, y] });
    } else if (d.go) {
      switchTo("mapa");
      chart.go(...d.go.split(",").map(Number), 15);
    }
  };

  // News ------------------------------------------------------------------------
  const outlaws = {
    Bandoleros: "los bandoleros",
    "Patrulla imperial": "la patrulla imperial",
    Contrabandistas: "los contrabandistas",
  };
  // Those who come without a caudillo: a malón or a gang.
  const gang = (name) => name === "Bandoleros";
  const the = (name) =>
    gang(name) ? "Los bandoleros" : safe(name).replace(/^M/, "El m");
  const versus = (place) =>
    outlaws[place] ? `contra ${outlaws[place]}` : `en ${place}`;
  function headline(r) {
    const place = safe(r.place ?? "");
    if (r.kind === "batalla") {
      if (r.side === 0)
        return r.won
          ? r.conquered
            ? `${place} es tuya`
            : `Ganaste ${versus(place)}`
          : `Perdiste ${versus(place)}`;
      if (r.raid)
        return r.won
          ? `Rechazaste ${gang(r.name) ? "a los bandoleros" : safe(r.name).replace(/^M/, "al m")} en ${place}`
          : `${the(r.name)} ${gang(r.name) ? "saquearon" : "saqueó"} ${place}`;
      return r.won
        ? `Rechazaste a ${safe(r.name)} en ${place}`
        : r.conquered
          ? `${safe(r.name)} te quitó ${place}`
          : `${safe(r.name)} saqueó ${place}`;
    }
    const where = provinces[r.province];
    return {
      malon: `${the(r.name ?? "")} ${gang(r.name) ? "van" : "va"} hacia ${place}`,
      pacto: `${the(r.name ?? "")} ${gang(r.name) ? "cobraron y se fueron" : "aceptó tus raciones y se volvió"}`,
      trato: `Hay contrabandistas cerca de ${place}`,
      sequia: `Sequía en ${where}: las chacras rinden la mitad`,
      lluvia: `Volvió a llover en ${where}`,
      llegada: `Fundaste ${place}`,
      fundar: `Fundaste ${place}`,
      ocupado: `El lugar para ${place} ya estaba ocupado. Los colonos vuelven.`,
      comercio: `Llegaron recursos a ${place}`,
      refuerzo: `Llegaron refuerzos a ${place}`,
      vacio: "Tu ejército no encontró a nadie y vuelve",
      protegido: `${place} no se puede atacar. Tu ejército vuelve.`,
    }[r.kind];
  }
  const loot = (goods) =>
    goods && sum(goods)
      ? `<div class="party">${goods.map((v, r) => (v ? `<span>${tile(GOODS[r])}${fmt(v)}</span>` : "")).join("")}</div>`
      : "";
  function detail(r) {
    if (r.kind !== "batalla")
      return `${r.troops && sum(r.troops) ? party(r.troops) : ""}${loot(r.loot)}`;
    const row = (name, before, after, hero, fell) =>
      `<tr><th>${name}</th>${before.map((n, i) => `<td>${n ? `${after[i]} <small>de ${n}</small>` : "–"}</td>`).join("")}<td>${hero ? (fell ? "Herido" : "En pie") : "–"}</td></tr>`;
    return `<table><thead><tr><th>Quedaron</th><th>Lanceros</th><th>Fusileros</th><th>Jinetes</th><th>Caudillo</th></tr></thead><tbody>
      ${row(safe(r.name), r.sent, r.left, r.hero, r.heroFell)}${row(safe(r.foeName), r.foe, r.foeLeft, r.foeHero, r.foeHeroFell)}</tbody></table>${sum(r.loot) ? `<p>${r.side ? "Se llevaron" : "Te llevaste"}</p>` : ""}${loot(r.loot)}${r.spoils ? `<p>Dejaron atrás</p>${loot(r.spoils)}` : ""}`;
  }
  function paper() {
    news.innerHTML = `<h1>Partes</h1>${
      state.reports.length
        ? state.reports
            .map((r) => {
              const body = detail(r);
              const tone = r.kind === "batalla" ? (r.won ? "won" : "lost") : "";
              return `<details class="${tone} ${r.seen ? "" : "fresh"}" ${r.id === draft.open ? "open" : ""}><summary><span>${headline(r)}</span><small>${day(r.at)}</small></summary>${body}</details>`;
            })
            .join("")
        : "<p>Todavía no hay noticias.</p>"
    }`;
  }

  // Whole screen ------------------------------------------------------------------
  function charted() {
    if (!chart || !state) return;
    const own = new Set(state.towns.map((t) => t.id));
    const towns = country.towns
      .filter((t) => !own.has(t[0]))
      .map(([id, x, y, city, faction, name]) => ({
        id,
        x,
        y,
        city,
        faction,
        name,
      }));
    for (const t of state.towns)
      towns.push({ ...t, faction: me().faction, mine: true });
    chart.update({
      towns,
      cleared: country.cleared,
      marches: [
        ...state.marches,
        ...state.threats.map((m) => ({ ...m, kind: "ataque", hostile: true })),
      ],
      me: me().faction,
      deals: state.deals,
      dry: country.dry,
      province: state.towns.length ? 0 : (draft.province ?? 1),
    });
  }
  function counts() {
    const t = town();
    root.querySelectorAll("#r-stock > div").forEach((el, r) => {
      const b = el.querySelector("b"),
        small = el.querySelector("small");
      if (r === 4) {
        const room = rule(6, t.levels[HOUSES], t.levels[HOME]);
        b.textContent = `${t.mouths}/${room}`;
        el.dataset.tip = `Tropa: ${t.mouths} de ${room}\nCuentan los que están en marcha y en entrenamiento.\nAmpliá las casas para alojar más.`;
        return;
      }
      const v = has(t, r),
        limit = cap(t),
        rate = t.rates[r] * pace();
      b.textContent = fmt(v);
      small.textContent = (rate < 0 ? "−" : "+") + fmt(Math.abs(rate)) + "/h";
      el.classList.toggle("full", v >= limit);
      el.classList.toggle("falling", rate < 0);
      el.lastElementChild.style.transform = `scaleX(${clamp(v / limit, 0, 1)})`;
      el.dataset.tip = `${resources[r]}\nEntran ${fmt(rate)} por hora${r ? "" : ", ya descontado lo que come la tropa"}\nCapacidad ${fmt(limit)}${v >= limit ? ". Galpón lleno." : rate > 0 ? `, se llena en ${span(((limit - v) / rate) * 3600)}` : ""}`;
    });
  }
  function ticking() {
    if (!state?.towns.length) return;
    counts();
    for (const el of root.querySelectorAll("[data-until]"))
      el.textContent = span(left(Number(el.dataset.until)));
    const t = town();
    for (const el of board.querySelectorAll(".price [data-r]")) {
      const payer =
        state.towns.find((o) => o.id === Number(el.parentNode.dataset.t)) ?? t;
      el.classList.toggle(
        "lack",
        has(payer, el.dataset.r) < Number(el.dataset.v),
      );
    }
    const why = board.querySelector("[data-why]");
    if (why && jobs(t, "obra").length < 2)
      why.textContent = short(t, why.dataset.why.split(",").map(Number));
    if (tab === "pueblo") labels();
    if (tab === "mapa" && (state.marches.length || state.threats.length))
      chart.redraw();
  }
  function badges() {
    const fresh = state.reports.filter((r) => !r.seen).length,
      alarms = state.battles.length + state.threats.length + state.deals.length;
    for (const [id, n] of [
      ["partes", tab === "partes" ? 0 : fresh],
      ["pueblo", alarms],
    ]) {
      const b = root.querySelector(`[data-tab="${id}"] b`);
      b.hidden = !n;
      b.textContent = n;
    }
    document.title =
      (alarms + fresh ? `(${alarms + fresh}) ` : "") + "Caudillos";
  }
  function refresh() {
    const founded = state.towns.length > 0;
    root.classList.toggle("landing", !founded);
    if (!founded && tab !== "mapa") tab = "mapa";
    const leader = me();
    document.documentElement.style.setProperty(
      "--divisa",
      livery[leader.faction].css,
    );
    root.querySelector(".pennant").innerHTML = shield(
      leader.faction,
      leader.emblem,
    );
    const select = root.querySelector("select[aria-label='Asentamiento']");
    select.innerHTML = state.towns
      .map((t) => `<option value="${t.id}">${safe(t.name)}</option>`)
      .join("");
    select.value = here;
    for (const b of root.querySelectorAll("nav button"))
      b.setAttribute("aria-pressed", b.dataset.tab === tab);
    pais.hidden = tab !== "mapa";
    plots.hidden = tab !== "pueblo";
    root.querySelector("#places").hidden = tab !== "pueblo";
    news.hidden = tab !== "partes";
    setMood(founded && growth(town().levels) > 1 ? "pueblo" : "campo");
    field.style.visibility = tab === "pueblo" ? "visible" : "hidden";
    if (founded) counts();
    if (tab === "pueblo") {
      raise();
      labels();
    }
    if (tab === "mapa") {
      inset();
      charted();
    }
    if (tab === "partes") paper();
    show();
    badges();
  }
  // On an upright phone the board is a sheet at the bottom, else a column.
  const sheet = () => innerWidth <= 860 && innerHeight >= innerWidth;
  const column = () => (innerWidth <= 860 ? 270 : 312);
  function inset() {
    const low = sheet();
    chart.inset = {
      right: low ? 0 : column(),
      bottom: low ? 56 + (state.towns.length ? 0 : board.offsetHeight) : 0,
      top: 44,
    };
    // Newcomers see the whole country before choosing.
    if (!state.towns.length && !chart.moved) chart.scale = chart.least;
  }
  function switchTo(id) {
    if (!state) return;
    const from = tab;
    tab = id;
    focus = null;
    draft = {
      troops: [0, 0, 0],
      goods: [0, 0, 0, 0],
      province: draft.province,
    };
    document.body.classList.remove("boarded");
    refresh();
    if (id === "mapa") {
      const t = town();
      if (from !== "mapa" && t) chart.go(t.x, t.y, 15);
      chart.select(null);
      if (Date.now() - countryAt > 60_000) poll();
    }
    if (id === "partes" && state.reports.some((r) => !r.seen)) {
      draft.open = state.reports[0].id;
      paper();
      ask({ op: "leer" }, true).catch(() => {});
    }
  }
  root.querySelector("nav").onclick = (e) => {
    const b = e.target.closest("[data-tab]");
    if (b) {
      switchTo(b.dataset.tab);
      play();
    }
  };
  root.querySelector("select").onchange = (e) => {
    here = Number(e.target.value);
    area = 0;
    look(null);
    refresh();
    if (tab === "mapa") chart.go(town().x, town().y);
  };
  root.querySelector("#r-menu").onclick = menu;
  root.querySelector("#r-leader").onclick = () => {
    switchTo("pueblo");
  };
  addEventListener("resize", () => {
    if (root.hidden || !state) return;
    inset();
    chart.redraw();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !root.hidden && state) poll();
  });

  return {
    get on() {
      return !root.hidden;
    },
    async open(report) {
      const loaded = await engine();
      module = loaded.module;
      rule = loaded.rule;
      world = await stage();
      if (!chart) {
        chart = new Chart(pais, rule, (x, y) => {
          if (state.towns.length) return look({ cell: [x, y] });
          const p = land(x, y);
          if (p && p < 24) {
            draft.province = p;
            charted();
            show();
          } else notice("Ahí no podés fundar. Elegí otra provincia.");
        });
        chart.clock = now;
      }
      villageKey = "";
      document.body.classList.add("reign");
      document.body.classList.remove("entry", "fighting", "boarded");
      focus = null;
      root.hidden = false;
      try {
        await ask({ op: "estado" });
        switchTo(state.towns.length ? (report ? "partes" : "pueblo") : "mapa");
      } catch (err) {
        root.hidden = true;
        throw err;
      }
    },
    close() {
      root.hidden = true;
      setMood(null);
      clearTimeout(timer);
      field.style.visibility = "";
      document.body.classList.remove("reign", "boarded");
      document.title = "Caudillos";
    },
    escape() {
      if (focus) look(null);
      else menu();
    },
    get leaderLocked() {
      return !!state?.towns.length;
    },
    frame(t) {
      if (!state) return false;
      if (t - second > 1000) {
        second = t;
        ticking();
      }
      if (tab !== "pueblo" || !village || t - last < (saving() ? 52 : 26))
        return false;
      const dt = Math.min(0.2, last ? (t - last) / 1000 : 0);
      last = t;
      lag += dt;
      const began = performance.now();
      while (lag >= 0.05) {
        village.step();
        lag -= 0.05;
      }
      meter.sim += (performance.now() - began - meter.sim) * 0.1;
      village.events.length = 0;
      if (flight) {
        const u = 1 - Math.exp(-dt * 4.5);
        for (const k of ["x", "z", "zoom"])
          world[k] += (flight[k] - world[k]) * u;
        world.focus();
        if (Math.hypot(flight.x - world.x, flight.z - world.z) < 0.03)
          flight = null;
      }
      world.draw([], 0, dt, lag / 0.05);
      place();
      heard += dt;
      if (heard > 0.24) {
        const reach = Math.max(9, innerWidth / 2 / world.unit + 3);
        ambience(village.life, { x: world.x, z: world.z, reach }, heard);
        heard = 0;
      }
      return true;
    },
    /** For the workshop panel. */
    get facts() {
      if (!state) return [];
      const life = village?.life;
      return [
        ["Pantalla", { pueblo: "Pueblo", mapa: "Mapa", partes: "Partes" }[tab]],
        ["Pueblos", fmt(state.towns.length)],
        ...(life && tab === "pueblo"
          ? [["Gente y animales", fmt(life.agents.length)]]
          : []),
        ["Marchas a la vista", fmt(state.marches.length)],
        ["Reloj", (offset > 0 ? "+" : "") + fmt(offset) + " ms"],
        ...(pace() > 1 ? [["Prisa", "×" + pace()]] : []),
      ];
    },
    get mapCost() {
      return tab === "mapa" ? chart?.cost : 0;
    },
  };
}
