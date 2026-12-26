import { editLeader, shield } from "./caudillo.js";
import "@fontsource/unna/latin-700.css";
import "@fontsource/archivo/latin-500.css";
import "@fontsource/archivo/latin-700.css";
import "./style.css";
import {
  Copy,
  createElement,
  Users,
  ChevronDown,
  Pause,
  Play,
  Menu,
  Swords,
  Volume2,
  VolumeX,
  Flag,
  LocateFixed,
  BookOpen,
  Home,
  Hand,
  Castle,
  Pickaxe,
  Heart,
  UserRoundSearch,
  Save,
  FolderOpen,
  X,
  ChevronsUp,
  MousePointerClick,
  Move,
  Gauge,
  Activity,
  ChartColumn,
} from "lucide";

import { play, say, setMood, toggle, wanted } from "./sonido.js";
import { playerAccounts } from "./accounts.js";
import { producer, intent, productionPanel } from "./orders.js";
import { Duel, Siege } from "./duel.js";
import { realm as openRealm } from "./mundo.js";
import { meter } from "./medidor.js";
import { workshop } from "./taller.js";
import { metricsPage } from "./metricas.js";
import {
  World,
  loadArt,
  needsDetail,
  livery,
  EMPIRE,
  NOBODY,
} from "./world.js";
import { tile, portrait, plan, dye } from "./icons.js";
import {
  Game,
  clamp,
  civs,
  skills,
  unitName,
  maps,
  names,
  resources,
  rulebook,
} from "./game.js";

const $ = (q) => document.querySelector(q);
const icon = (name, size = 22) =>
  createElement(name, { width: size, height: size, "stroke-width": 1.7 })
    .outerHTML;
const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
const field = $("#field");
$("#hud").innerHTML = `
 <button hidden id="leader-pin" aria-label="Seleccionar caudillo"></button>
 <svg id="route" width="100%" height="100%"><line stroke="#ece4d2" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/></svg>
 <div id="marker">${icon(Flag, 26)}</div>
 <div id="interface">
  <header id="bar">
   <button id="faction" data-tip="Caudillo y mapa"><span class="pennant"></span><span><h2></h2><small></small></span></button>
   <div id="stock">${[...resources, "Población"].map((name, i) => '<div data-tip="' + name + '">' + (i === 4 ? icon(Users, 18) : tile(["alimento", "madera", "oro", "piedra"][i])) + "<b></b></div>").join("")}</div>
   <div id="tally"></div>
   <div id="controls"><time>00:00</time><button id="pause" data-tip="Pausa · Espacio">${icon(Pause, 17)}</button><button id="speed" data-tip="Velocidad de juego">1×</button><button id="menu" data-tip="Menú · Esc">${icon(Menu, 20)}</button><span id="alpha">Alpha</span></div>
  </header>
  <section id="console">
   <div id="squad" hidden></div>
   <div id="production" hidden></div>
   <div id="info"></div>
   <div id="commands"></div>
  </section>
  <div id="hint"></div>
  <aside id="chart"><canvas id="mini" width="400" height="320"></canvas><div id="region"></div><button id="locate" data-tip="Ir a tu comandancia · H">${icon(LocateFixed, 16)}</button></aside>
 </div>
 <div id="dragbox"></div><div id="notice" role="status"></div><div id="tooltip"></div><div id="bars"></div>
 <div id="veil" hidden><section id="dialog"></section></div>
 <div id="loading"><h1>Caudillos</h1><p>Comprobando sesión…</p></div>`;
let world,
  game,
  w,
  selected = [],
  hover = 0,
  speed = 1,
  paused = false,
  mode = "entry",
  building = 0,
  keys = new Set(),
  drag = null,
  pointer = [0, 0],
  onField = false,
  edge = [0, 0],
  previewIds = null,
  timeAccumulator = 0,
  dirty = "",
  noticeTimer,
  hotkeys = [],
  miniBg,
  dragMini = false;
const mini = $("#mini"),
  mc = mini.getContext("2d", { willReadFrequently: true });
const tooltip = $("#tooltip");
const ui = $("#interface");
const scaleKey = "caudillos-escala";
const defaultScale = 100;
let uiScale = defaultScale;
function applyScale(value, persist = true) {
  uiScale = clamp(Math.round(value / 5) * 5, 70, 130);
  ui.style.zoom = uiScale / 100;
  if ($("#ui-scale")) {
    $("#ui-scale").value = uiScale;
    $("#ui-value").textContent = uiScale + " %";
    $("#ui-scale").setAttribute("aria-valuetext", uiScale + " %");
  }
  tooltip.hidden = true;
  if (persist) {
    try {
      localStorage.setItem(scaleKey, String(uiScale));
    } catch {}
  }
}
try {
  const saved = Number(localStorage.getItem(scaleKey));
  if (saved >= 70 && saved <= 130) uiScale = saved;
} catch {}
applyScale(uiScale, false);
// 60 frames per second is the ceiling. The saving mode halves it and lowers resolution.
let saving = false;
try {
  saving = localStorage.getItem("caudillos-ahorro") === "1";
} catch {}
function applyPower() {
  if (!world) return;
  world.budget = saving ? 33.4 : 16.7;
  world.maxRatio = saving ? 1 : Math.min(devicePixelRatio || 1, 1.5);
  world.ratio = Math.min(world.ratio, world.maxRatio);
  world.prepare(needsDetail(saving)).catch(() => {});
  world.watch(panel.on);
}
const production = productionPanel({
  tile,
  flag: icon(Flag, 14),
  close: icon(X, 14),
  notice,
  update,
  paused: () => paused,
});
const saveKey = () => "dominios-v1-" + accounts.player.user.toLowerCase();
let mod;
async function launch(civ, map, enemy, saved = null, duel = null) {
  if (!accounts.player?.caudillo || !$("#loading").hidden) return;
  if (!duel) leaveRoom();
  $("#loading p").textContent = "Preparando el campo de batalla…";
  $("#loading").hidden = false;
  realm.close();
  try {
    if (!duel) mod = (await accounts.engine()).module;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    world ??= await World.create(field, needsDetail(saving));
    applyPower();
    if (duel) await joinField(duel);
    else
      start(
        saved
          ? Game.restore(mod, saved)
          : new Game(mod, civ, map, enemy, accounts.player.caudillo.skill),
        !!saved,
      );
  } catch (err) {
    console.error(err);
    meter.fault(err);
    if (duel) leaveRoom();
    $("#loading").hidden = true;
    notice(
      "No se pudo iniciar. Revisá tu conexión y que el navegador tenga WebGL 2.",
      5500,
    );
  }
}
function start(match, saved = false) {
  game = match;
  const { me, link } = game,
    civ = game.civs[me],
    skin = game.skins[me],
    foe = game.leaders[1 - me];
  const leader = (game.leaders[me] ??= game.battle
    ? null
    : { ...accounts.player.caudillo });
  document.body.classList.remove("entry");
  document.body.classList.toggle("fighting", !!game.battle);
  w = game.w;
  world.load(game);
  setMood("batalla");
  selected = game.battle ? troops() : [game.bases[me]];
  hover = 0;
  dirty = "";
  timeAccumulator = 0;
  speed = 1;
  paused = false;
  $("#speed").textContent = "1×";
  $("#pause").innerHTML = icon(Pause, 17);
  document.documentElement.style.setProperty("--divisa", livery[skin].css);
  game.skins.forEach(dye);
  for (const id of ["#pause", "#speed"]) $(id).hidden = !!link;
  $("#faction h2").textContent = leader.first + " " + leader.last;
  $(".pennant").innerHTML = shield(civ, leader.emblem);
  const pin = $("#leader-pin");
  pin.innerHTML = shield(civ, leader.emblem);
  pin.dataset.tip = leader.first + " " + leader.last + " · C";
  pin.onclick = () => {
    const leader = game.leader();
    if (leader) select([leader]);
  };
  pin.hidden = true;
  $("#faction").dataset.tip =
    civs[civ][0] +
    "\n" +
    civs[civ][1] +
    "\n" +
    skills[w[game.head + 9]][0] +
    (link ? "" : " · Clic para cambiar de caudillo o mapa");
  if (saved && !w[13])
    setTimeout(
      () =>
        notice(
          "Partida de la primera Alpha. Tu caudillo participa en escaramuzas nuevas.",
          5500,
        ),
      200,
    );
  $("#region").textContent = game.battle
    ? game.place
    : foe
      ? "Contra " + foe.first + " " + foe.last
      : maps[game.map][0];
  close();
  cancel();
  chartBase();
  update();
  if (game.battle) {
    // Look at your own line, with the enemy ahead.
    const line = troops();
    const mean = (k) => line.reduce((s, i) => s + w[i + k], 0) / line.length;
    if (line.length) [world.x, world.z] = [mean(2) * 0.8, mean(3) * 0.8];
    world.focus();
  } else if (me) {
    world.x = w[game.bases[me] + 2];
    world.z = w[game.bases[me] + 3];
    world.focus();
  }
  world.draw(selected, hover, 0);
  last = 0;
  $("#loading").hidden = true;
}
function notice(text, timeout = 2600) {
  clearTimeout(noticeTimer);
  $("#notice").textContent = text;
  $("#notice").classList.add("show");
  if (timeout)
    noticeTimer = setTimeout(
      () => $("#notice").classList.remove("show"),
      timeout,
    );
}
function cancel() {
  building = 0;
  world?.preview(0);
  $("#notice").classList.remove("show");
  $("#dragbox").hidden = true;
  drag = null;
  edge = [0, 0];
  previewIds = null;
  field.style.cursor = "default";
}
function select(ids) {
  selected = ids.filter((i) => w[i]);
  dirty = "";
  cancel();
  update();
  play();
  if (soldiers(selected)) say("orden", 0.6);
}
function center(i) {
  if (!w[i]) return;
  world.x = w[i + 2];
  world.z = w[i + 3];
  world.focus();
  select([i]);
}
function idle() {
  const list = game
    .all(game.me)
    .filter((i) => w[i] === 1 && !w[i + 7] && !w[i + 22]);
  if (!list.length) {
    notice("Todos los peones están trabajando");
    return;
  }
  center(list[(list.indexOf(selected[0]) + 1) % list.length]);
}
const soldiers = (ids) =>
  ids.some((i) => w[i] > 1 && w[i] <= 4 && w[i + 1] === game.me);
const troops = (k) =>
  game.all(game.me).filter((i) => (k ? w[i] === k : w[i] > 1 && w[i] <= 4));
function army() {
  const ids = troops();
  if (ids.length) select(ids);
  else notice("Entrená soldados en el cuartel");
}
function purchase(i, k, x, z) {
  if (!i || !w[i] || w[i + 1] !== game.me) {
    cancel();
    return;
  }
  if (paused) {
    notice("Reanudá la partida para dar órdenes");
    return;
  }
  const [result] = game.act([[1, [i], 0, k, x, z]]);
  if (result < 0) {
    notice(
      [
        "",
        "Cola llena o movilización en curso",
        "Recursos insuficientes",
        "Construí más casas o revisá el límite de 60",
        "No se puede construir aquí",
        "Se necesita la movilización",
      ][-result],
    );
    return;
  }
  cancel();
  play(k >= 6 && k <= 9 ? 1 : 0);
  dirty = "";
  update();
}
function cost(k) {
  return game
    .prices(k)
    .map((v, i) => (v ? v + " " + resources[i].toLowerCase() : ""))
    .filter(Boolean)
    .join(" · ");
}
const descriptions = [
  "",
  "Junta recursos, construye y repara.",
  "Eficaz contra la caballería.",
  "Ataca desde lejos.",
  "Caballería pesada. Requiere Movilización.",
  "Entrena peones y moviliza tropas.",
  "Aumenta la población máxima en 8.",
  "Entrena lanceros, fusileros y jinetes.",
  "Dispara a los enemigos cercanos.",
  "Asigná un peón para cultivar.",
  "Fuente de alimento.",
  "Fuente de madera.",
  "Fuente de oro.",
  "Fuente de piedra.",
  "Desbloquea jinetes y aumenta el ataque un 20 %.",
];
/** In a battle there is nothing to buy: only men to move. */
function manoeuvres() {
  const { me } = game,
    list = [];
  for (const [k, label] of [
    [2, "Lanceros"],
    [3, "Fusileros"],
    [4, "Jinetes"],
  ]) {
    const ids = troops(k);
    if (ids.length)
      list.push({
        label,
        image: tile(k, game.skins[me]),
        tip: "Seleccionar solo " + label.toLowerCase(),
        run: () => select(troops(k)),
      });
  }
  list.push(
    {
      label: "Todos",
      image: icon(Swords, 24),
      tip: "Seleccionar toda la tropa · G",
      run: army,
    },
    {
      label: "Cargar",
      image: icon(Flag, 24),
      tip: "Cada uno ataca al enemigo que tiene más cerca",
      run: charge,
    },
    {
      label: "Alto",
      image: icon(Hand, 24),
      tip: "Cancela las órdenes actuales",
      run: () => {
        game.act([[3, selected]]);
        play();
      },
    },
  );
  return list;
}
// After a charge the camera goes with the troops until someone moves it.
let escort = null;
function follow(dt) {
  const men = escort.ids.filter((i) => w[i] && w[i] <= 4);
  if (escort.x !== world.x || escort.z !== world.z || !men.length || w[2])
    return (escort = null);
  const mean = (k) => men.reduce((sum, i) => sum + w[i + k], 0) / men.length;
  const near = 1 - Math.exp(-dt * 2.5);
  world.x += (mean(2) - world.x) * near;
  world.z += (mean(3) - world.z) * near;
  world.focus();
  Object.assign(escort, { x: world.x, z: world.z });
}
function charge() {
  const mine = selected.filter((i) => w[i + 1] === game.me && w[i] <= 4),
    all = game.all(1 - game.me).filter((i) => w[i] <= 5 || w[i] === 8),
    men = all.filter((i) => w[i] <= 4),
    foes = men.length ? men : all;
  if (!mine.length) return notice("Seleccioná tu tropa primero");
  if (!foes.length) return;
  const groups = new Map();
  for (const i of mine) {
    const far = (j) => Math.hypot(w[i + 2] - w[j + 2], w[i + 3] - w[j + 3]);
    const j = foes.reduce((a, b) => (far(b) < far(a) ? b : a));
    groups.set(j, [...(groups.get(j) ?? []), i]);
  }
  // The server takes up to twenty orders in a turn.
  const targets = [...groups].sort((a, b) => b[1].length - a[1].length);
  const rest = targets.splice(8).flatMap(([, ids]) => ids);
  if (rest.length) targets[0][1].push(...rest);
  game.act(targets.map(([j, ids]) => [2, ids, j, 0, w[j + 2], w[j + 3]]));
  escort = { ids: mine, x: world.x, z: world.z };
  notice("¡A la carga!", 850);
  play(2);
}
function actions(i) {
  if (game.battle) return manoeuvres();
  const k = i ? w[i] : 0,
    list = [];
  const add = (label, image, tip, run, dim = false) =>
    list.push({ label, image, tip, run, dim });
  const buy = (n) => {
    const build = n >= 6 && n <= 9;
    const label = n === 14 ? "Movilizar" : names[n];
    const tip =
      (build ? "Construir " : n === 14 ? "Ordenar " : "Entrenar ") +
      unitName(n, game.civs[game.me]) +
      " · " +
      game.cmd(4, n) +
      " s\n" +
      descriptions[n] +
      "\n" +
      cost(n) +
      (n < 5 ? "\nMayús + clic para añadir hasta 5" : "");
    add(
      label,
      n === 14 ? icon(ChevronsUp, 26) : tile(n, game.skins[game.me]),
      tip,
      (event) => {
        if (build) {
          if (game.prices(n).some((v, j) => w[game.head + j] < v)) {
            notice("Recursos insuficientes");
            return;
          }
          cancel();
          building = n;
          notice(
            unitName(n, game.civs[game.me]) +
              " · Elegí dónde construir · Esc para cancelar",
            0,
          );
          play();
        } else if (event?.shiftKey && n < 5 && !paused) {
          const count = game
            .act(Array(5).fill([1, [i], 0, n]))
            .filter((r) => r > 0).length;
          if (!count) purchase(i, n);
          else {
            dirty = "";
            update();
            play();
            notice(
              unitName(n, game.civs[game.me]) + " · " + count + " en cola",
              1200,
            );
          }
        } else purchase(i, n);
      },
      (!!w[i + 12] && (n === 14 || w[i + 12] === 14 || w[i + 17] > 0)) ||
        (n === 4 && w[game.head + 5] < 2) ||
        game.prices(n).some((v, j) => w[game.head + j] < v),
    );
  };
  if (k && w[i + 1] === game.me && w[i + 11] <= 0) {
    if (k === 5) {
      buy(1);
      if (w[game.head + 5] === 1) buy(14);
    }
    if (k === 7) {
      buy(2);
      buy(3);
      buy(4);
    }
    if (k === 1) [6, 7, 8, 9].forEach(buy);
    if (k <= 4) {
      add("Detener", icon(Hand, 24), "Cancela las órdenes actuales", () => {
        game.act([[3, selected]]);
        play();
      });
      if (k !== 1)
        add("Asaltar", icon(Flag, 24), "Atacar la comandancia enemiga", () =>
          order(game.bases[1 - game.me], 0, 0),
        );
    }
  }
  if (k !== 1 || w[i + 1] !== game.me) {
    if (k !== 7)
      add("Cuartel", icon(Castle, 24), "Seleccionar el cuartel · B", () => {
        const j = game.all(game.me).find((j) => w[j] === 7);
        if (j) center(j);
        else notice("Seleccioná un peón para construir un cuartel");
      });
    add("Ejército", icon(Swords, 24), "Seleccionar todo el ejército · G", army);
    add(
      "Inactivos",
      icon(UserRoundSearch, 24),
      "Buscar un peón inactivo · I",
      idle,
    );
  }
  if (list.length < 5)
    add("Base", icon(Home, 24), "Volver a la comandancia · H", () =>
      center(game.bases[game.me]),
    );
  return list;
}
/** Men left on each side, yours first. */
function tally() {
  const { me } = game;
  const side = (team, name) => {
    const n = [2, 3, 4].map((k) => game.cmd(12, k, team));
    return `<div><small>${name}</small>${n.map((v, i) => (v ? `<span>${tile(i + 2, game.skins[team])}<b>${v}</b></span>` : "")).join("") || "<b>0</b>"}</div>`;
  };
  const html = side(me, "Vos") + side(1 - me, "Enemigo");
  const el = $("#tally");
  if (el.dataset.html !== html) {
    el.dataset.html = html;
    el.innerHTML = html;
  }
}
const mineIcon = icon(Pickaxe, 14),
  healthIcon = icon(Heart, 14);
function update() {
  const setText = (el, v) => {
    if (el.textContent !== String(v)) el.textContent = v;
  };
  const { me, head: h } = game;
  const stock = document.querySelectorAll("#stock b");
  for (let r = 0; r < 4; r++) setText(stock[r], Math.floor(w[h + r]));
  setText(stock[4], w[h + 6] + " / " + Math.min(60, w[h + 7]));
  if (game.battle) tally();
  setText($("time"), clock(w[1]));
  setText($("#faction small"), w[h + 5] === 1 ? "Milicias" : "Movilización");
  selected = selected.filter((i) => w[i]);
  const i = selected[0] || 0,
    k = i ? w[i] : 0,
    team = w[i + 1];
  if (!game.battle) production.draw(game, selected);
  const state = [
    game.battle ? [2, 3, 4].map((n) => troops(n).length > 0) : "",
    selected.join(","),
    k,
    w[i + 12],
    w[i + 11] > 0,
    k >= 5 && w[i + 17] > 0,
    w[h + 5],
    ...[1, 2, 3, 4, 6, 7, 8, 9, 14].map((kind) =>
      game.prices(kind).some((v, j) => w[game.head + j] < v),
    ),
  ].join(":");
  if (state !== dirty) {
    dirty = state;
    const list = actions(i);
    hotkeys = list;
    const civ = game.civs[team],
      isLeader = k === 4 && selected.length === 1 && i === game.leader(team),
      face =
        isLeader && game.leaders[team]
          ? portrait(game.leaders[team].portrait)
          : tile(k, team < 2 ? game.skins[team] : -1);
    const title =
      selected.length > 1
        ? "Grupo · " + selected.length
        : isLeader
          ? "Caudillo"
          : unitName(k, civ);
    const squad = $("#squad");
    squad.hidden = selected.length < 2;
    if (!squad.hidden) {
      squad.replaceChildren();
      for (const type of [1, 2, 3, 4]) {
        const units = selected.filter((j) => w[j] === type);
        if (!units.length) continue;
        const pick = document.createElement("button");
        pick.innerHTML =
          tile(type, game.skins[me]) + "<b>" + units.length + "</b>";
        pick.dataset.tip = names[type] + " · Seleccionar solo este tipo";
        pick.setAttribute("aria-label", pick.dataset.tip);
        pick.onclick = () => {
          tooltip.hidden = true;
          select(units);
        };
        squad.append(pick);
      }
    }
    const info = $("#info");
    info.innerHTML = k
      ? `<div class="portrait">${face}</div><div class="details"><h2>${title}</h2><small>${team === 2 ? "Recurso" : team !== me ? (game.battle ? game.names[team] : "Rival · " + civs[civ][0]) : civs[civ][0]}</small><div class="life"><span></span></div><div class="hp"></div></div>`
      : `<div class="details idle"><h2>${game.battle ? "Vencé a su tropa" : "Tomá la comandancia rival"}</h2><span>Seleccioná una unidad para darle órdenes.</span></div>`;
    if (isLeader) {
      const leader = game.leaders[team];
      const title = leader
        ? leader.first + " " + leader.last
        : game.battle
          ? "Jefe"
          : civs[civ][3];
      $("#info h2").textContent = title;
      $("#info h2").title = title;
      if (team === me)
        $("#info small").textContent = "Caudillo · " + skills[w[h + 9]][0];
    }
    $("#commands").innerHTML = list
      .map(
        (a, j) =>
          `<button class="${a.dim ? "dim" : ""}"><span>${a.image}</span><em>${a.label}</em><kbd>${"QERTYU"[j]}</kbd></button>`,
      )
      .join("");
    document.querySelectorAll("#commands button").forEach((el, j) => {
      el.dataset.tip = list[j].tip;
      el.onclick = (event) => {
        tooltip.hidden = true;
        list[j].run(event);
      };
    });
  }
  if (k) {
    let a = selected.reduce((sum, j) => sum + Math.max(0, w[j + 4]), 0),
      b = selected.reduce((sum, j) => sum + w[j + 5], 0);
    const progress = w[i + 12]
      ? 1 - w[i + 13] / game.cmd(4, w[i + 12])
      : w[i + 11]
        ? 1 - w[i + 11] / game.cmd(4, k)
        : null;
    $(".life span").style.transform =
      "scaleX(" + clamp(progress ?? a / b, 0, 1) + ")";
    $(".life span").style.background = progress === null ? "" : "#d8b066";
    const hp =
      progress !== null
        ? (w[i + 12] ? names[w[i + 12]] : "Construyendo") +
          " · " +
          Math.floor(progress * 100) +
          " %" +
          (w[i + 14] && w[i + 12]
            ? "  +" + w.slice(i + 14, i + 18).filter(Boolean).length
            : "")
        : (k >= 9 ? mineIcon : healthIcon) +
          Math.ceil(a) +
          " / " +
          Math.ceil(b);
    if ($(".hp").dataset.content !== hp) {
      $(".hp").dataset.content = hp;
      $(".hp").innerHTML = hp;
    }
  }
  chart();
}
const healthBars = new Map();
function bars() {
  for (const [i, el] of healthBars) {
    if (!world.objects.has(i)) {
      el.remove();
      healthBars.delete(i);
    }
  }
  const pin = $("#leader-pin");
  const leader = game.leader();
  let found = false;
  for (const [i, o] of world.objects) {
    if (i === leader) {
      const [x, y] = world.screen(o.x, o.y + o.h + 0.25, o.z);
      pin.style.transform = `translate(${x}px,${y - 6}px) translate(-50%,-100%)`;
      found = true;
    }
    const existing = healthBars.get(i);
    if (
      !w[i] ||
      w[i] > 9 ||
      ((w[i + 4] === w[i + 5] || w[i] === 9) &&
        !w[i + 11] &&
        !(previewIds ?? selected).includes(i) &&
        i !== hover)
    ) {
      if (existing) existing.hidden = true;
      continue;
    }
    const [x, y] = world.screen(o.x, o.y + o.h * o.grow + 0.2, o.z);
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) {
      if (existing) existing.hidden = true;
      continue;
    }
    let el = healthBars.get(i);
    if (!el) {
      el = document.createElement("div");
      el.append(document.createElement("span"));
      $("#bars").append(el);
      healthBars.set(i, el);
    }
    if (el.hidden) el.hidden = false;
    el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
    el.style.width = w[i] >= 5 ? "64px" : "28px";
    el.firstChild.style.background =
      w[i + 1] === game.me ? "#a9c26a" : "#d2452f";
    el.firstChild.style.transform =
      "scaleX(" + clamp(w[i + 11] ? o.grow : w[i + 4] / w[i + 5], 0, 1) + ")";
  }
  pin.hidden = !found;
}
function chartBase() {
  miniBg = world.chart;
}
function chart() {
  mc.drawImage(miniBg, 0, 0);
  for (const i of game.all()) {
    const x = 200 + w[i + 2] * 5,
      y = 160 + w[i + 3] * 5,
      k = w[i],
      t = w[i + 1],
      own = t === game.me;
    if (t === 2) {
      mc.fillStyle = ["#c9762f", "#2f3d22", "#e2b13f", "#c4beb4"][k - 10];
      mc.fillRect(x - 4, y - 4, 8, 8);
      continue;
    }
    // Your people carry a light rim, the rival a dark one.
    const r = k === 5 ? 11 : k > 4 ? 7 : 5;
    mc.fillStyle = own ? "#f3ecdb" : "#140f0d";
    mc.fillRect(x - r - 2, y - r - 2, 2 * r + 4, 2 * r + 4);
    mc.fillStyle = livery[game.skins[t]].css;
    mc.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  const selectedBase = selected[0];
  if (producer(w, selectedBase, game.me) && w[selectedBase + 22]) {
    const j = w[selectedBase + 23];
    const x = 200 + 5 * (j ? w[j + 2] : w[selectedBase + 8]),
      y = 160 + 5 * (j ? w[j + 3] : w[selectedBase + 9]);
    mc.strokeStyle = "#f3ecdb";
    mc.lineWidth = 3;
    mc.beginPath();
    mc.moveTo(200 + 5 * w[selectedBase + 2], 160 + 5 * w[selectedBase + 3]);
    mc.lineTo(x, y);
    mc.stroke();
    mc.strokeRect(x - 6, y - 6, 12, 12);
  }
  const [x, z] = world.point(0, 0);
  mc.strokeStyle = "#f3ecdb";
  mc.lineWidth = 3;
  mc.strokeRect(
    200 + x * 5,
    160 + z * 5,
    (world.x - x) * 10,
    (world.z - z) * 10,
  );
}
function order(j, x, z) {
  if (paused) return notice("Reanudá la partida para dar órdenes");
  const action = intent(game, selected, j, x, z);
  if (action.error) return notice(action.error);
  if (action.rally) {
    const base = selected[0];
    if (game.act([[4, [base], j, 0, x, z]])[0] < 0)
      return notice("Destino no válido");
    update();
    notice("Destino · " + action.label, 1450);
  } else {
    game.act([[2, selected, j, 0, x, z]]);
    notice(action.label, 850);
  }
  world.pulse(
    j ? w[j + 2] : x,
    j ? w[j + 3] : z,
    j && w[j + 1] === 1 - game.me ? [0.95, 0.3, 0.18] : [0.95, 0.91, 0.8],
  );
  const attack = j && w[j + 1] === 1 - game.me;
  play(attack ? 2 : 0);
  if (soldiers(selected))
    say(
      !attack
        ? "marcha"
        : Math.random() < 0.35
          ? civs[game.civs?.[game.me] ?? 0][0].startsWith("Federales")
            ? "viva_f"
            : "viva_u"
          : "ataque",
      0.7,
    );
}
function minimap(e) {
  const r = mini.getBoundingClientRect(),
    x = ((e.clientX - r.left) / r.width) * 80 - 40,
    z = ((e.clientY - r.top) / r.height) * 64 - 32;
  if (e.button === 2) {
    const j = game
      .all()
      .filter((i) => w[i + 1] === 1 - game.me || w[i] >= 5)
      .map((i) => [i, Math.hypot(w[i + 2] - x, w[i + 3] - z)])
      .filter(([i, d]) => d < Math.max(1.25, w[i + 6]))
      .sort((a, b) => a[1] - b[1])[0]?.[0];
    order(j || 0, x, z);
  } else {
    world.x = x;
    world.z = z;
    world.focus();
  }
}
mini.onpointerdown = (e) => {
  if (mode || !game) return;
  dragMini = e.button === 0;
  if (dragMini) mini.setPointerCapture(e.pointerId);
  minimap(e);
};
mini.onpointermove = (e) => {
  if (dragMini) minimap(e);
};
window.oncontextmenu = (e) => e.preventDefault();
field.onpointerdown = (e) => {
  if (mode || realm.on) return;
  const x = e.clientX,
    y = e.clientY;
  if (e.button === 2) {
    if (building) {
      cancel();
      return;
    }
    order(world.hit(x, y), ...world.point(x, y));
    return;
  }
  if (e.button === 1) e.preventDefault();
  edge = [0, 0];
  field.setPointerCapture(e.pointerId);
  drag = {
    x,
    y,
    pan: e.button === 1 || e.altKey || e.pointerType === "touch",
    touch: e.pointerType === "touch",
    cx: world.x,
    cz: world.z,
  };
};
function inBox(x, y, a, b) {
  return game.all(game.me).filter((i) => {
    const o = world.objects.get(i);
    if (!o || w[i] > 4) return false;
    const [sx, sy] = world.screen(o.x, o.y + 0.6, o.z);
    return (sx - x) * (sx - a) <= 0 && (sy - y) * (sy - b) <= 0;
  });
}
field.onpointermove = (e) => {
  if (mode || realm.on) return;
  const x = e.clientX,
    y = e.clientY;
  pointer = [x, y];
  onField = true;
  if (e.pointerType === "mouse" && !drag) {
    const velocity = (v, limit) =>
      clamp((v - limit + 26) / 24, 0, 1) - clamp((26 - v) / 24, 0, 1);
    edge = [velocity(x, innerWidth), velocity(y, innerHeight)];
  }
  hover = world.hit(x, y);
  field.style.cursor = building ? "crosshair" : hover ? "pointer" : "default";
  if (!drag) return;
  const dx = x - drag.x,
    dy = y - drag.y;
  if (drag.pan) {
    field.style.cursor = "grabbing";
    const [a, b] = world.point(x, y),
      [c, d] = world.point(drag.x, drag.y);
    world.x = drag.cx + c - a;
    world.z = drag.cz + d - b;
    world.focus();
  } else if (!building) {
    if (Math.hypot(dx, dy) < 6) {
      previewIds = null;
      $("#dragbox").hidden = true;
      return;
    }
    previewIds = inBox(drag.x, drag.y, x, y);
    const box = $("#dragbox");
    box.hidden = false;
    Object.assign(box.style, {
      left: Math.min(drag.x, x) + "px",
      top: Math.min(drag.y, y) + "px",
      width: Math.abs(dx) + "px",
      height: Math.abs(dy) + "px",
    });
  }
};
field.onpointerleave = () => {
  hover = 0;
  onField = false;
  edge = [0, 0];
};
window.onpointerup = (e) => {
  dragMini = false;
  if (!drag) return;
  if (e.button === 2) return;
  const { x, y, pan, touch } = drag;
  previewIds = null;
  field.style.cursor = "default";
  drag = null;
  $("#dragbox").hidden = true;
  const a = e.clientX,
    b = e.clientY,
    j = world.hit(a, b),
    [tx, tz] = world.point(a, b);
  if (Math.hypot(x - a, y - b) > 6) {
    if (pan || building) return;
    const ids = inBox(x, y, a, b);
    select(
      e.shiftKey
        ? [
            ...new Set([
              ...selected.filter((i) => w[i] < 5 && w[i + 1] === game.me),
              ...ids,
            ]),
          ]
        : ids,
    );
  } else if (pan && !touch) return;
  else if (building) {
    if (!game.valid(building, tx, tz)) {
      notice("Elegí terreno libre para construir");
      return;
    }
    purchase(selected[0], building, tx, tz);
  } else if (
    touch &&
    (producer(w, selected[0], game.me) ||
      selected.some((i) => w[i + 1] === game.me && w[i] <= 4)) &&
    (!j || w[j + 1] !== game.me || w[j] >= 9 || w[j + 11])
  )
    order(j, tx, tz);
  else if (e.shiftKey && j && w[j] < 5 && w[j + 1] === game.me) {
    const group = selected.filter((i) => w[i] < 5 && w[i + 1] === game.me);
    select(group.includes(j) ? group.filter((i) => i !== j) : [...group, j]);
  } else select(j ? [j] : []);
};
field.ondblclick = (e) => {
  if (realm.on) return;
  const j = world.hit(e.clientX, e.clientY);
  if (j && w[j] <= 4 && w[j + 1] === game.me)
    select(
      game.all(game.me).filter((i) => {
        const [x, y] = world.screen(w[i + 2], 0.5, w[i + 3]);
        return (
          w[i] === w[j] &&
          x >= 0 &&
          y >= 0 &&
          x <= innerWidth &&
          y <= innerHeight
        );
      }),
    );
};
field.onwheel = (e) => {
  e.preventDefault();
  if (mode || realm.on) return;
  const [x, z] = world.point(e.clientX, e.clientY);
  world.zoom = clamp(world.zoom * Math.exp(-e.deltaY * 0.0011), 0.68, 2.1);
  world.focus();
  const [a, b] = world.point(e.clientX, e.clientY);
  world.x += x - a;
  world.z += z - b;
  world.focus();
};
window.onpointermove = (e) => {
  const target = e.target.closest("[data-tip]");
  tooltip.hidden = !target;
  if (!target) return;
  tooltip.innerText = target.dataset.tip;
  const r = target.getBoundingClientRect();
  tooltip.style.left =
    clamp(
      r.left + r.width / 2 - tooltip.offsetWidth / 2,
      8,
      innerWidth - tooltip.offsetWidth - 8,
    ) + "px";
  tooltip.style.top =
    (r.top > innerHeight / 2
      ? r.top - tooltip.offsetHeight - 13
      : r.bottom + 13) + "px";
};
function pause() {
  if (mode || game.link) return;
  paused = !paused;
  $("#pause").innerHTML = icon(paused ? Play : Pause, 17);
  if (paused) notice("Partida en pausa · Espacio para continuar", 0);
  else notice("Partida reanudada", 950);
  play();
}
function close() {
  if (!realm.on && (!game || w[2])) return;
  if (mode === "player") $("#dialog").replaceChildren();
  if (mode === "duel" && !room?.began) leaveRoom();
  ui.inert = false;
  mode = "";
  $("#veil").hidden = true;
  tooltip.hidden = true;
  keys.clear();
}
function modal(title, id, body) {
  cancel();
  keys.clear();
  tooltip.hidden = true;
  mode = id;
  onField = false;
  hover = 0;
  ui.inert = true;
  $("#veil").hidden = false;
  $("#dialog").scrollTop = 0;
  $("#dialog").className = id;
  $("#dialog").innerHTML =
    (!realm.on && (!game || w[2])
      ? ""
      : '<button id="close" aria-label="Cerrar">' + icon(X) + "</button>") +
    "<h1>" +
    title +
    "</h1>" +
    body;
  if ($("#close")) $("#close").onclick = close;
  $("#dialog").onscroll = () => (tooltip.hidden = true);
}
function snapshot() {
  const { aiTime, raid, round } = game;
  return {
    civ: game.civs[0],
    map: game.map,
    enemy: game.civs[1],
    data: Array.from(w),
    ai: { aiTime, raid, round },
  };
}
const restore = (saved) => launch(saved.civ, saved.map, saved.enemy, saved);
const accounts = playerAccounts({
  modal,
  canSave: () => !realm.on && game && !w[2] && !game.link,
  icon,
  clock,
  snapshot,
  restore,
  locked: () => !realm.on && (!game || !!w[2]),
  lobby: () => home(),
  notice,
});
// The persistent world. Battles and practice matches borrow its screen.
let engine;
const getEngine = async () => {
  engine ??= await accounts.engine();
  engine.rule ??= rulebook(engine.module);
  return engine;
};
const realm = openRealm({
  accounts,
  icon,
  tile,
  portrait,
  notice,
  play,
  stage: async () => {
    world ??= await World.create(field, needsDetail(saving));
    applyPower();
    return world;
  },
  engine: getEngine,
  fight: siege,
  menu: () => menu(),
  saving: () => saving,
});
// Frames, costs and network, over whatever is on screen. F2 opens it.
const panel = workshop({
  icon,
  notice,
  watch: (on) => world?.watch(on),
  facts: () => ({
    world,
    map: realm.on ? realm.mapCost : 0,
    link: !realm.on && game?.link,
    version: __VERSION__ + (engine ? " · reglas " + engine.version : ""),
    game: realm.on
      ? realm.facts
      : game
        ? [
            ["Pantalla", game.battle ? "Batalla" : "Práctica"],
            ["Reloj de batalla", clock(w[1])],
            ["Unidades y edificios", String(game.all().length)],
            [
              "Cámara",
              `${world.x.toFixed(1)}, ${world.z.toFixed(1)} · ×${world.zoom.toFixed(2)}`,
            ],
          ]
        : [["Pantalla", "Entrada"]],
  }),
});
const edit = () =>
  editLeader({ accounts, modal, tile, portrait, done: () => home() });
let arriving = false;
async function home(report = false) {
  if (!world) loadArt(needsDetail(saving)).catch(() => {});
  if (!accounts.player.caudillo) return edit();
  if (invite) {
    const code = invite;
    invite = "";
    return openRoom({ code });
  }
  leaveRoom();
  game = w = null;
  mode = "";
  ui.inert = false;
  $("#veil").hidden = true;
  $("#loading p").textContent = "Llegando a tu provincia…";
  $("#loading").hidden = false;
  arriving = true;
  try {
    await realm.open(report);
    $("#loading").hidden = true;
  } catch (err) {
    console.error(err);
    meter.fault(err);
    $("#loading p").innerHTML =
      "No se pudo abrir el mundo. <button>Probar de nuevo</button>";
    $("#loading button").onclick = () => home(report);
    notice(err.message, 5000);
  }
  arriving = false;
}
/** Leads a battle in person. The server runs the same one and keeps the score. */
async function siege(id) {
  if (!$("#loading").hidden) return;
  $("#loading p").textContent = "Llegando al campo de batalla…";
  $("#loading").hidden = false;
  try {
    ({ module: mod } = await getEngine());
    realm.close();
    room = new Siege({
      id,
      version: engine.version,
      on: {
        begin: (info) => takeField(id, info),
        wait: (text) =>
          text ? notice(text, 0) : $("#notice").classList.remove("show"),
        fail(text) {
          room = null;
          home(true);
          notice(text, 6000);
        },
      },
    });
  } catch (err) {
    home();
    notice(err.message, 5000);
  }
}
async function takeField(id, { place, setup, sides, team }) {
  const link = room;
  const match = Game.battle(mod, setup, team);
  match.link = link;
  match.id = id;
  match.place = place;
  match.names = sides.map((s) => s.name);
  match.leaders = sides.map((s) => s.leader);
  sides.forEach((s, n) => {
    if (!s.leader) match.skins[n] = s.empire ? EMPIRE : NOBODY;
  });
  await catchUp(match, link);
  if (link.over) return;
  start(match);
  link.ready();
  notice(
    team ? "Defendé " + place + "." : "Vencé a toda la tropa de enfrente.",
    3500,
  );
}
const preferences = () => `<div class="scale-control">
   <label for="ui-scale">Tamaño de interfaz</label>
   <output id="ui-value" for="ui-scale"></output>
   <input type="range" id="ui-scale" min="70" max="130" step="5">
   <button id="ui-reset" type="button" aria-label="Restablecer tamaño de interfaz">Restablecer</button>
 </div>
 <button id="power" aria-pressed="${saving}">${icon(Gauge)}Ahorro de recursos: ${saving ? "sí, 30 cuadros" : "no, 60 cuadros"}</button>
 <button id="guide">${icon(BookOpen)}Cómo jugar</button>
 ${accounts.player?.staff ? `<button id="workshop" aria-pressed="${panel.on}">${icon(Activity)}Panel dev: ${panel.on ? "a la vista" : "oculto"}</button><button id="metrics">${icon(ChartColumn)}Métricas del juego</button>` : ""}
 <div class="switches" role="group" aria-label="Sonido">${[
   ["musica", "Música"],
   ["ambiente", "Ambiente"],
   ["voces", "Voces"],
 ]
   .map(
     ([k, label]) =>
       `<button data-sound="${k}" aria-pressed="${wanted[k]}">${icon(wanted[k] ? Volume2 : VolumeX, 18)}${label}</button>`,
   )
   .join("")}</div>`;
function bindPreferences(back) {
  accounts.bind();
  applyScale(uiScale, false);
  $("#ui-scale").oninput = (e) => applyScale(e.target.valueAsNumber);
  $("#ui-reset").onclick = () => applyScale(defaultScale);
  for (const b of document.querySelectorAll("#dialog [data-sound]"))
    b.onclick = () => {
      toggle(b.dataset.sound);
      back();
      play();
    };
  $("#power").onclick = () => {
    saving = !saving;
    try {
      localStorage.setItem("caudillos-ahorro", saving ? "1" : "0");
    } catch {}
    applyPower();
    world.resize();
    back();
  };
  $("#guide").onclick = guide;
  if ($("#workshop"))
    $("#workshop").onclick = () => {
      panel.toggle();
      back();
    };
  if ($("#metrics")) $("#metrics").onclick = () => numbers(back);
}
/** Who plays and how it goes, for whoever runs the game. */
async function numbers(back) {
  const links =
    '<div class="links"><button id="again">Actualizar</button><button id="back">Volver</button></div>';
  const open = (body) => {
    modal("Métricas", "metrics", body + links);
    $("#again").onclick = () => numbers(back);
    $("#back").onclick = back;
  };
  open('<p role="status">Contando…</p>');
  let body;
  try {
    body = metricsPage(await accounts.metrics());
  } catch (err) {
    body = `<p>${err.message}</p>`;
  }
  if (mode === "metrics") open(body);
}
/** The menu of the persistent world. */
function settings() {
  modal(
    "Caudillos",
    "options",
    `<button id="resume" class="primary">${icon(Play)}Continuar</button>
    <button id="edit-leader">${icon(UserRoundSearch)}Editar caudillo</button>
    ${accounts.render()}
    <button id="practice">${icon(Swords)}Practicar una batalla</button>
    ${preferences()}`,
  );
  $("#resume").onclick = close;
  $("#edit-leader").onclick = edit;
  $("#practice").onclick = () => configure();
  bindPreferences(settings);
}
function battleMenu() {
  modal(
    "Batalla en curso",
    "options",
    `<p>La batalla no se detiene mientras mirás este menú.</p>
    <button id="resume" class="primary">${icon(Play)}Continuar</button>
    <button id="delegate">${icon(Users)}Irme y dejar a la IA al mando</button>
    <button id="surrender">${icon(Flag)}Ordenar la retirada</button>
    ${preferences()}`,
  );
  $("#resume").onclick = close;
  $("#delegate").onclick = () => home();
  $("#surrender").onclick = (e) => {
    const b = e.currentTarget;
    if (b.dataset.sure) {
      game.act([[7]]);
      close();
    } else {
      b.dataset.sure = 1;
      b.lastChild.textContent = "Tocá de nuevo: se da por perdida";
    }
  };
  bindPreferences(battleMenu);
}
/** Waits for the server's word, then shows the report. */
async function aftermath() {
  const { id, me } = game,
    won = w[2] === me + 1,
    link = room;
  modal(
    won ? "Victoria" : "Derrota",
    "options",
    "<p>Contando a los que quedaron…</p>",
  );
  for (let n = 0; n < 40 && !link.finished; n++)
    await new Promise((resolve) => setTimeout(resolve, 150));
  if (game?.id === id) home(true);
}
function menu() {
  if (realm.on) return settings();
  if (game.battle) return battleMenu();
  const ended = w[2] > 0,
    won = w[2] === game.me + 1,
    duel = !!game.link;
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(saveKey()));
  } catch {}
  const leaveButton =
    '<button id="to-realm">' + icon(Home) + "Volver a tu provincia</button>";
  modal(
    ended
      ? won
        ? "Victoria"
        : "Derrota"
      : duel
        ? "Duelo en curso"
        : "Partida en pausa",
    "options",
    `
 <p>${maps[game.map][0]} · ${clock(w[1])}</p>
 ${ended ? "<p>" + (game.w[game.bases[won ? 1 - game.me : game.me]] === 5 ? (won ? "Tu rival abandonó o se rindió." : "Abandonaste la partida.") : won ? "Destruiste la comandancia rival." : "Cayó tu comandancia.") + "</p>" : '<button id="resume" class="primary">' + icon(Play) + "Continuar</button>"}
 ${accounts?.render() ?? ""}
 ${duel && !ended ? '<button id="surrender">' + icon(Flag) + "Rendirse</button>" : '<button id="new">' + icon(Flag) + "Otra práctica</button>"}
 ${ended || !duel ? leaveButton : ""}
 ${ended || duel ? "" : '<button id="save">' + icon(Save) + "Guardar en este equipo</button>"}
 ${saved && (ended || !duel) ? '<button id="load">' + icon(FolderOpen) + "Cargar local · " + civs[saved.civ][0] + " · " + clock(saved.data[1]) + "</button>" : ""}
 ${preferences()} `,
  );
  bindPreferences(menu);
  if ($("#to-realm")) $("#to-realm").onclick = () => home();
  if (!ended) {
    $("#resume").onclick = () => {
      if (paused) {
        paused = false;
        $("#pause").innerHTML = icon(Pause, 17);
      }
      close();
    };
    if ($("#save"))
      $("#save").onclick = () => {
        try {
          localStorage.setItem(saveKey(), JSON.stringify(snapshot()));
          close();
          notice("Partida guardada en este navegador");
        } catch {
          notice("Este navegador no permite guardar la partida");
        }
      };
  }
  if ($("#load")) $("#load").onclick = () => restore(saved);
  if ($("#new")) $("#new").onclick = () => configure();
  if ($("#surrender"))
    $("#surrender").onclick = (e) => {
      const b = e.currentTarget;
      if (b.dataset.sure) {
        game.act([[7]]);
        close();
      } else {
        b.dataset.sure = 1;
        b.lastChild.textContent = "Tocá de nuevo para rendirte";
      }
    };
}
function guide() {
  if (realm.on || game?.battle) return rules();
  modal(
    "Cómo jugar",
    "help",
    `<p>Destruí la comandancia rival y protegé la tuya. Enfrente: ${civs[game.civs[1 - game.me]][0]}.</p>
 <p>${icon(MousePointerClick)} Clic para seleccionar, arrastrá para formar un grupo. Mayús suma unidades. Clic derecho para mover, recoger, construir o atacar.</p>
 <p>${icon(Move)} Llevá el mouse al borde del mapa o arrastrá con el botón central. La rueda acerca y el minimapa te lleva a cualquier punto. También andan WASD y las flechas.</p>
 <p>${icon(Pickaxe)} Mandá peones a una granja, frutales, monte, oro o piedra. Poné varios en una obra para acelerarla. Las casas aumentan tu límite hasta 60.</p>
 <p>${icon(Flag)} Seleccioná la comandancia o un cuartel y hacé clic derecho para fijar el destino de las próximas unidades. Los peones pueden ir directo a trabajar o reparar. Clic en un puesto de la cola para cancelarlo. Mayús + clic entrena hasta cinco.</p>
 <p>${icon(Swords)} Entrená soldados en el cuartel. Con G los seleccionás a todos y Asaltar para atacar. Completá la movilización en la comandancia para desbloquear jinetes.</p>
 <p>Con − y + cambiás el tamaño de los paneles. Con 0 vuelve al normal.</p>
 <p>C · Caudillo &nbsp; H · Comandancia &nbsp; B · Cuartel &nbsp; I · Peón inactivo<br>Espacio · Pausa &nbsp; Esc · Cancelar o abrir menú</p>
 <button id="back" class="primary">Volver</button>`,
  );
  $("#back").onclick = menu;
}
function rules() {
  modal(
    "Cómo jugar",
    "help",
    `<p>${icon(Castle)} Tu pueblo produce solo, aunque cierres el juego. Entrá un rato, ordená obras y tropa, y volvé después.</p>
 <p>${icon(Pickaxe)} Tocá un edificio para ampliarlo. Podés tener dos obras a la vez. El galpón marca cuánto podés guardar.</p>
 <p>${icon(Flag)} En el mapa, tocá bandoleros, pueblos o ciudades para atacar. La tropa tarda en llegar y puede volver con recursos.</p>
 <p>${icon(Swords)} Cada batalla se puede dirigir en persona. Tenés dos horas para entrar desde que llegan. Si va uno solo, la IA maneja al otro. Si no va nadie, se resuelve por la fuerza de cada uno y un poco de suerte.</p>
 <p>${icon(MousePointerClick)} En la batalla: arrastrá para seleccionar, clic derecho para mover o atacar. G selecciona a todos. Con el dedo, tocá la tropa y después el destino.</p>
 <p>${icon(Castle)} Las ciudades históricas se conquistan y le dan ventajas a toda tu facción. Los pueblos sólo se saquean: nadie te puede quitar uno.</p>
 <button id="back" class="primary">Volver</button>`,
  );
  $("#back").onclick = menu;
}
function configure(map = game?.map ?? 0, enemy = game?.civs[1 - game.me]) {
  const leader = accounts.player.caudillo;
  const civ = leader.faction;
  document.documentElement.style.setProperty("--divisa", livery[civ].css);
  if (enemy === undefined || enemy === civ) enemy = civ < 2 ? 2 : 0;
  let local;
  try {
    local = JSON.parse(localStorage.getItem(saveKey()));
  } catch {}
  const options = civs
    .map(([label], i) =>
      i === civ
        ? ""
        : `<option value="${i}" ${i === enemy ? "selected" : ""}>${label}</option>`,
    )
    .join("");
  modal(
    "Practicar una batalla",
    "setup",
    `
    <div class="commander">${portrait(leader.portrait)}
      <div><h2 id="full-name"></h2><span>${civs[civ][0]}. ${civs[civ][1]}</span><span>${skills[leader.skill][0]}. ${skills[leader.skill][1]}</span></div>
    </div>
    <p>Una escaramuza suelta, con economía propia. No cambia nada en tu provincia.</p>
    <h3>Campo de batalla</h3>
    <div class="choices maps">${maps.map(([name], i) => `<button class="${map === i ? "active" : ""}" aria-pressed="${map === i}">${plan(i)}${name}</button>`).join("")}</div>
    <p>${maps[map][1]}</p>
    <footer><label>Rival <select>${options}</select></label><button class="primary" id="start">Comenzar</button></footer>
    <button id="duel">${icon(Swords)}Jugar contra otra persona</button>
    <div class="links"><button id="to-realm">Volver a tu provincia</button>${accounts.player.saved ? '<button id="continue-cloud">Cargar de la nube</button>' : ""}${local ? '<button id="local">Cargar local</button>' : ""}</div>`,
  );
  $("#full-name").textContent = leader.first + " " + leader.last;
  $("#to-realm").onclick = () => (realm.on ? close() : home());
  document
    .querySelectorAll(".maps button")
    .forEach((el, i) => (el.onclick = () => configure(i, enemy)));
  $("select").onchange = (e) => (enemy = Number(e.target.value));
  if ($("#continue-cloud")) $("#continue-cloud").onclick = accounts.load;
  if ($("#local")) $("#local").onclick = () => restore(local);
  $("#start").onclick = () => launch(civ, map, enemy);
  $("#duel").onclick = () => duelMenu(map);
}
// Rooms live in the address, so reloading the page returns to the same match.
let room = null,
  invite = (new URLSearchParams(location.search).get("sala") ?? "")
    .toUpperCase()
    .slice(0, 5);
function address(code) {
  history.replaceState(
    null,
    "",
    location.pathname + (code ? "?sala=" + code : ""),
  );
}
function leaveRoom() {
  if (!room) return;
  room.leave();
  room = null;
  address("");
}
function duelMenu(map) {
  modal(
    "Jugar contra otra persona",
    "duel",
    `<p>Cada uno dirige a su propio caudillo. Se juega en ${maps[map][0]}, sin pausas.</p>
    <button class="primary" id="create-room">Crear sala</button>
    <form id="join-room"><label>¿Te pasaron un código?<input name="code" required minlength="5" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="5 letras o números"></label><button type="submit">Entrar</button></form>
    <div class="links"><button id="back">Volver</button></div>`,
  );
  $("#create-room").onclick = () => openRoom({ map });
  $("#join-room").onsubmit = (e) => {
    e.preventDefault();
    const code = new FormData(e.currentTarget).get("code");
    openRoom({ code: code.trim().toUpperCase() });
  };
  $("#back").onclick = () => configure(map);
}
async function openRoom({ code, map = 0 }) {
  leaveRoom();
  modal("Jugar contra otra persona", "duel", "<p>Conectando con la sala…</p>");
  try {
    const engine = await accounts.engine();
    mod = engine.module;
    room = new Duel({
      code,
      map,
      version: engine.version,
      on: {
        room: waitingRoom,
        begin: (info) => launch(0, info.map, 0, null, info),
        wait: (text) =>
          text ? notice(text, 0) : $("#notice").classList.remove("show"),
        fail(text) {
          room = null;
          address("");
          home();
          notice(text, 6000);
        },
      },
    });
  } catch (err) {
    home();
    notice(err.message, 5000);
  }
}
function waitingRoom(code) {
  address(code);
  modal(
    "Sala " + code,
    "duel",
    `<p>Pasale el enlace o el código a tu rival. La partida empieza sola cuando entre.</p>
    <output class="room-code">${code}</output>
    <button class="primary" id="copy-link">${icon(Copy)}Copiar enlace</button>
    <p class="waiting" role="status">Esperando a tu rival…</p>
    <div class="links"><button id="cancel-room">Cerrar la sala</button></div>`,
  );
  $("#copy-link").onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $(".waiting").textContent = "Enlace copiado. Esperando a tu rival…";
    } catch {
      $(".waiting").textContent =
        "Copiá el código a mano. Esperando a tu rival…";
    }
  };
  $("#cancel-room").onclick = () => home();
}
async function catchUp(match, link) {
  while (link.queue.length > 2 && !match.w[2]) {
    $("#loading p").textContent = "Poniéndote al día con la partida…";
    const until = performance.now() + 40;
    while (performance.now() < until && link.advance(match));
    match.events.length = 0;
    await new Promise((resolve) => setTimeout(resolve));
  }
}
// Builds the shared match and replays whatever was already played.
async function joinField({ map, team, players }) {
  const link = room,
    [a, b] = players.map((p) => p.caudillo);
  const match = new Game(mod, a.faction, map, b.faction, a.skill, {
    me: team,
    foe: b.skill,
  });
  match.leaders = [a, b];
  match.link = link;
  address(link.code);
  await catchUp(match, link);
  if (link.over) return ($("#loading").hidden = true);
  start(match);
  link.ready();
  notice("Contra " + players[1 - team].user + ". ¡Suerte!", 3500);
}
$("#faction").onclick = () => (game.link ? menu() : configure());
$("#pause").onclick = pause;
$("#menu").onclick = menu;
$("#speed").onclick = () => {
  speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : speed === 2 ? 0.5 : 1;
  $("#speed").textContent = speed + "×";
  play();
};
const muster = () => {
  if (game.battle) army();
  else center(game.bases[game.me]);
};
$("#locate").onclick = muster;
window.onkeydown = (e) => {
  const k = e.key.toLowerCase();
  if (realm.on && $("#loading").hidden && !accounts.busy && !e.repeat) {
    if (k === "escape") mode ? close() : realm.escape();
    return;
  }
  if (!game || e.repeat || accounts.busy || !$("#loading").hidden) return;
  if (k === "escape") {
    if (mode) {
      if (w[2]) menu();
      else close();
    } else if (building || drag) cancel();
    else menu();
    return;
  }
  if (mode) return;
  if (
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    ["-", "+", "=", "0"].includes(k)
  ) {
    e.preventDefault();
    applyScale(k === "0" ? defaultScale : uiScale + (k === "-" ? -5 : 5));
    notice("Tamaño de interfaz · " + uiScale + " %", 1100);
    return;
  }
  keys.add(k);
  if (k === " ") {
    e.preventDefault();
    pause();
  }
  if (k === "c") {
    const id = game.leader();
    if (id) center(id);
    else
      notice(
        w[game.head + 9]
          ? "Tu caudillo cayó en combate"
          : "Esta partida es anterior a los caudillos",
      );
  }
  if (k === "h") muster();
  if (k === "b" && !game.battle) {
    const i = game.all(game.me).find((i) => w[i] === 7);
    if (i) center(i);
  }
  if (k === "g") army();
  if (k === "i" && !game.battle) idle();
  if (k === "f1") {
    e.preventDefault();
    guide();
  }
  const idx = k.length === 1 ? "qertyu".indexOf(k) : -1;
  if (idx >= 0) hotkeys[idx]?.run(e);
};
window.onkeyup = (e) => keys.delete(e.key.toLowerCase());
window.onpointercancel = window.onblur = () => {
  edge = [0, 0];
  previewIds = null;
  onField = false;
  keys.clear();
  drag = null;
  dragMini = false;
  $("#dragbox").hidden = true;
};
window.onresize = () => {
  if (!world) return;
  world.resize();
  world.prepare(needsDetail(saving)).catch(() => {});
};
document.onvisibilitychange = () => {
  if (document.hidden && game && !mode && !paused) pause();
  if (!document.hidden && game) accounts.check();
};
// How well it runs goes to the server every few minutes, and on leaving.
let told = 0;
function tell(least) {
  // A browser run by a test says nothing about how it goes for people.
  if (navigator.webdriver) return;
  const now = Date.now();
  if (now - told < 60_000) return;
  const sample = meter.harvest(least);
  if (!sample) return;
  told = now;
  accounts.pulse(sample);
}
addEventListener("error", (e) => meter.fault(e.error ?? e.message));
addEventListener("unhandledrejection", (e) => meter.fault(e.reason));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) tell(10);
});
let last = 0,
  refresh = 0;
function frame(t) {
  requestAnimationFrame(frame);
  meter.beat(t);
  // Screens go from 60 to 240 Hz. These limits keep each of them at an even
  // pace: one picture per beat up to 90 Hz, one every two or three above.
  if (last && t - last < (saving ? 26 : 10.5)) return;
  const began = performance.now();
  const scene = turn(t);
  if (scene) {
    const cap = scene === "pueblo" ? (saving ? 15 : 30) : saving ? 30 : 60;
    meter.frame(scene, t, performance.now() - began, cap);
  }
}
/** One turn of the game. Says what it drew, if anything. */
function turn(t) {
  const dt = last ? Math.min(0.2, (t - last) / 1000) : 0;
  last = t;
  // A match against a person goes on behind any open panel.
  if (realm.on) {
    last = t;
    return realm.frame(t) && "pueblo";
  }
  if (!game) return;
  const link = !w[2] ? game.link : null;
  if (!mode) {
    const down = (a, b) => Number(keys.has(a) || keys.has(b));
    const dx = down("d", "arrowright") - down("a", "arrowleft") + edge[0],
      dz = down("s", "arrowdown") - down("w", "arrowup") + edge[1];
    if (dx || dz) {
      world.x += (dx * dt * 15) / world.zoom;
      world.z += (dz * dt * 15) / world.zoom;
      world.focus();
    }
    if (escort) follow(dt);
    if (building) {
      const [x, z] = world.point(...pointer);
      world.preview(building, x, z, game.valid(building, x, z));
    }
  }
  if (link?.lost) {
    // Drifted from the server's battle. Start again from its log.
    const { id } = game;
    link.close();
    game = w = null;
    siege(id);
    return;
  }
  if (!mode || link) {
    if (link && link.queue.length > 30) {
      // Back from another tab. Skip ahead without showing every step.
      const until = performance.now() + 25;
      while (performance.now() < until && link.queue.length > 2)
        link.advance(game);
      timeAccumulator = 0;
      game.events.length = 0;
    } else if (!paused) {
      const began = performance.now();
      timeAccumulator += dt * (link ? link.rate : speed);
      while (timeAccumulator >= 0.05) {
        if (link && !link.advance(game)) {
          timeAccumulator = 0.05;
          break;
        }
        if (!link) game.step();
        timeAccumulator -= 0.05;
      }
      meter.sim += (performance.now() - began - meter.sim) * 0.1;
      for (const e of game.events) {
        if (e.raid) {
          notice("¡El ejército rival marcha hacia tu comandancia!", 5000);
          play(2);
        } else {
          world.effect(e);
          if (!e.death && Math.hypot(e.x - world.x, e.z - world.z) < 16)
            play(2);
        }
      }
      game.events.length = 0;
    }
    if (onField && !drag && !mode) {
      hover = world.hit(...pointer);
      field.style.cursor = building
        ? "crosshair"
        : hover
          ? "pointer"
          : edge.some(Boolean)
            ? "move"
            : "default";
    }
    world.adapt(dt, t);
    world.draw(
      previewIds ?? selected,
      hover,
      paused ? 0 : dt * speed,
      Math.min(1, timeAccumulator / 0.05),
    );
    bars();
    if (!game.battle)
      production.track(
        game,
        world,
        selected,
        hover,
        pointer,
        drag,
        previewIds?.length ?? 0,
        building,
      );
    if (t > refresh) {
      update();
      refresh = t + 90;
    }
    if (w[2]) setMood(null);
    if (w[2] && game.battle) aftermath();
    else if (w[2]) {
      if (room) {
        room.close();
        room = null;
        address("");
      }
      menu();
    }
    return "batalla";
  }
}
if (location.protocol === "file:") {
  $("#loading p").innerHTML =
    '<a href="https://ataschz.me/dominios">Iniciá sesión en ataschz.me para jugar</a>';
} else {
  await accounts.init();
  // The province keeps its own notice up until the server answers.
  if (!arriving) $("#loading").hidden = true;
  if (invite)
    notice("Te invitaron a una partida. Entrá con tu cuenta para jugarla.", 0);
  setInterval(() => {
    if (!document.hidden && game) accounts.check();
  }, 120_000);
  setInterval(() => {
    if (!document.hidden) tell(10);
  }, 300_000);
  requestAnimationFrame(frame);
}
