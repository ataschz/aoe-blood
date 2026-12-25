import { editLeader, shield } from "./caudillo.js";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource/cinzel/latin-700.css";
import "@fontsource/alegreya-sans/latin-500.css";
import "./style.css";
import {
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
  MapPin,
  Move,
} from "lucide";

import clickSrc from "../art/sound/select.wav";
import buildSrc from "../art/sound/build.wav";
import battleSrc from "../art/sound/battle.wav";
import { playerAccounts } from "./accounts.js";
import { producer, intent, productionPanel } from "./orders.js";
import { World } from "./world.js";
import {
  Game,
  clamp,
  civs,
  skills,
  unitName,
  maps,
  names,
  resources,
  icons,
  shore,
  land,
  river,
} from "./game.js";

const $ = (q) => document.querySelector(q);
const icon = (name, size = 22) =>
  createElement(name, { width: size, height: size, "stroke-width": 1.7 })
    .outerHTML;
const tile = (n) => {
  const map = n >= 16 && n < 20,
    actor = n >= 20;
  const index = actor ? n - 20 : map ? n - 16 : n;
  const side = map ? 2 : 4;
  return `<i class="tile ${map ? "extra" : actor ? "actor" : ""}" style="background-position:${(100 * (index % side)) / (side - 1)}% ${(100 * Math.floor(index / side)) / (side - 1)}%"></i>`;
};
const crest =
  '<svg class="crest" viewBox="0 0 64 64" fill="none" stroke="currentColor"><g transform="translate(32 32)">' +
  Array.from(
    { length: 12 },
    (_, i) =>
      '<path transform="rotate(' +
      i * 30 +
      ')" d="M0 -29L4 -16 0 -12 -4 -16Z" fill="currentColor" stroke-width=".8"/>',
  ).join("") +
  '<circle r="11" stroke-width="1.5"/><circle r="7" fill="currentColor"/></g></svg>';
const clock = (t) =>
  [Math.floor(t / 60), Math.floor(t % 60)]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
const field = $("#field");
const sound = [clickSrc, buildSrc, battleSrc].map((src) => new Audio(src));
let audible = true,
  lastSound = 0;
function play(i = 0) {
  if (!audible) return;
  const a = sound[i];
  if (i === 2 && performance.now() - lastSound < 420) return;
  a.volume = [0.26, 0.42, 0.18][i];
  a.currentTime = 0;
  a.play().catch(() => {});
  lastSound = performance.now();
}
$("#hud").innerHTML = `
 <div id="shade"></div><button hidden id="leader-pin" aria-label="Seleccionar caudillo"></button>
 <svg id="route" width="100%" height="100%"><line stroke="#ffe590" stroke-width="2" stroke-dasharray="6 6"/></svg>
 <div id="marker">${icon(Flag, 30)}</div>
 <div id="interface"><div id="alpha">Alpha</div>
 <button id="faction" class="panel" data-tip="Caudillo y mapa"><span class="pennant">${crest}</span><div><h2></h2><small></small></div>${icon(ChevronDown, 16)}</button>
 <div id="stock" class="panel">${[...resources, "Población"].map((name, i) => '<div data-tip="' + name + '">' + (i === 4 ? icon(Users, 26) : tile(12 + i)) + "<b></b></div>").join("")}</div>
 <div id="controls"><div class="panel"><button id="pause" data-tip="Pausa · Espacio">${icon(Pause, 19)}</button><time>00:00</time><button id="speed" data-tip="Velocidad de juego">1×</button></div><button id="menu" class="panel" data-tip="Menú · Esc">${icon(Menu, 25)}</button></div>
 <div id="info" class="panel"></div>
 <div id="squad" class="panel" hidden></div>
 <div id="production" class="panel" hidden></div><div id="hint"></div>
 <div id="commands" class="panel"></div>
 <div id="chart" class="panel"><div id="region"></div><canvas id="mini" width="400" height="320"></canvas><button id="locate" data-tip="Ir a tu comandancia · H">${icon(LocateFixed, 18)}</button></div>
 </div>
 <div id="dragbox"></div><div id="notice"></div><div id="tooltip"></div><div id="bars"></div>
 <div id="veil" hidden><section class="panel" id="dialog"></section></div>
 <div id="loading">${crest}<h1>Caudillos · Alpha</h1><p>Comprobando sesión…</p></div>`;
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
const scaleKey = "dominios-ui-scale";
const defaultScale = 80;
let uiScale = defaultScale;
function applyScale(value, persist = true) {
  uiScale = clamp(Math.round(value / 5) * 5, 70, 100);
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
  if (saved >= 70 && saved <= 100) uiScale = saved;
} catch {}
applyScale(uiScale, false);
const production = productionPanel({
  tile,
  flag: icon(Flag, 16),
  close: icon(X, 16),
  notice,
  update,
  paused: () => paused,
});
const saveKey = () => "dominios-v1-" + accounts.player.user.toLowerCase();
let mod;
async function launch(civ, map, enemy, saved = null) {
  if (!accounts.player?.caudillo || !$("#loading").hidden) return;
  $("#loading p").textContent = "Preparando el campo de batalla…";
  $("#loading").hidden = false;
  try {
    mod = await accounts.engine();
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    world ??= new World(field);
    start(civ, map, enemy, saved);
  } catch (err) {
    console.error(err);
    $("#loading").hidden = true;
    notice(
      "No se pudo iniciar. Comprueba tu conexión y que WebGL 2 esté disponible.",
      5500,
    );
  }
}
function start(civ = 0, map = 0, enemy = (civ + 1) % 5, saved = null) {
  game = saved
    ? Game.restore(mod, saved)
    : new Game(mod, civ, map, enemy, accounts.player.caudillo.skill);
  game.caudillo = { ...accounts.player.caudillo };
  document.body.classList.remove("entry");
  w = game.w;
  world.load(game);
  selected = [game.bases[0]];
  hover = 0;
  dirty = "";
  timeAccumulator = 0;
  speed = 1;
  paused = false;
  $("#speed").textContent = "1×";
  $("#pause").innerHTML = icon(Pause, 19);
  $("#faction h2").textContent = civs[civ][0];
  $(".pennant").innerHTML = shield(civ, game.caudillo.emblem);
  const pin = $("#leader-pin");
  pin.innerHTML = shield(civ, game.caudillo.emblem);
  pin.dataset.tip = game.caudillo.first + " " + game.caudillo.last + " · C";
  pin.onclick = () => {
    const leader = game.leader();
    if (leader) select([leader]);
  };
  pin.hidden = true;
  $("#faction").dataset.tip =
    civs[civ][1] +
    " · " +
    skills[w[13]][0] +
    " · Caudillo [C] · Nueva escaramuza";
  if (saved && !w[13])
    setTimeout(
      () =>
        notice(
          "Partida de la primera Alpha. Tu caudillo participa en escaramuzas nuevas.",
          5500,
        ),
      200,
    );
  $("#region").innerHTML = icon(MapPin, 14) + maps[game.map][0];
  close();
  cancel();
  chartBase();
  update();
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
}
function center(i) {
  if (!w[i]) return;
  world.x = w[i + 2];
  world.z = w[i + 3];
  world.focus();
  select([i]);
}
function idle() {
  const list = game.all(0).filter((i) => w[i] === 1 && !w[i + 7] && !w[i + 22]);
  if (!list.length) {
    notice("Todos los peones están ocupados");
    return;
  }
  center(list[(list.indexOf(selected[0]) + 1) % list.length]);
}
function army() {
  const ids = game.all(0).filter((i) => w[i] > 1 && w[i] <= 4);
  if (ids.length) select(ids);
  else notice("Entrena soldados en el cuartel");
}
function purchase(i, k, x, z) {
  if (!i || !w[i] || w[i + 1] !== 0) {
    cancel();
    return;
  }
  if (paused) {
    notice("Reanuda la partida para dar órdenes");
    return;
  }
  const result = game.cmd(2, i, k, x, z);
  if (result < 0) {
    notice(
      [
        "",
        "Cola llena o movilización en curso",
        "Recursos insuficientes",
        "Construye más casas o revisa el límite de 60",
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
  "Recoge recursos, construye y repara.",
  "Eficaz contra la caballería.",
  "Ataca desde lejos.",
  "Caballería pesada. Requiere Movilización.",
  "Entrena peones y moviliza tropas.",
  "Aumenta la población máxima en 8.",
  "Entrena lanceros, fusileros y jinetes.",
  "Dispara a los enemigos cercanos.",
  "Asigna un peón para cultivar.",
  "Fuente de alimento.",
  "Fuente de madera.",
  "Fuente de oro.",
  "Fuente de piedra.",
  "Desbloquea jinetes y aumenta el ataque un 20 %.",
];
function actions(i) {
  const k = i ? w[i] : 0,
    list = [];
  const add = (label, image, tip, run, dim = false) =>
    list.push({ label, image, tip, run, dim });
  const buy = (n) => {
    const build = n >= 6 && n <= 9;
    const label = n === 14 ? "Avanzar" : names[n];
    const tip =
      (build ? "Construir " : n === 14 ? "Avanzar a " : "Entrenar ") +
      unitName(n, game.civs[0]) +
      " · " +
      game.cmd(4, n) +
      " s\n" +
      descriptions[n] +
      "\n" +
      cost(n) +
      (n < 5 ? "\nMayús + clic para añadir hasta 5" : "");
    add(
      label,
      n === 14 ? icon(ChevronsUp, 36) : tile(icons[n]),
      tip,
      (event) => {
        if (build) {
          if (game.prices(n).some((v, j) => w[4 + j] < v)) {
            notice("Recursos insuficientes");
            return;
          }
          cancel();
          building = n;
          notice(
            unitName(n, game.civs[0]) +
              " · Elige un lugar para construir · Esc para cancelar",
            0,
          );
          play();
        } else if (event?.shiftKey && n < 5 && !paused) {
          let count = 0;
          while (count < 5 && game.cmd(2, i, n) > 0) count++;
          if (!count) purchase(i, n);
          else {
            dirty = "";
            update();
            play();
            notice(
              unitName(n, game.civs[0]) + " · " + count + " en cola",
              1200,
            );
          }
        } else purchase(i, n);
      },
      (!!w[i + 12] && (n === 14 || w[i + 12] === 14 || w[i + 17] > 0)) ||
        (n === 4 && w[9] < 2) ||
        game.prices(n).some((v, j) => w[4 + j] < v),
    );
  };
  if (k && w[i + 1] === 0 && w[i + 11] <= 0) {
    if (k === 5) {
      buy(1);
      if (w[9] === 1) buy(14);
    }
    if (k === 7) {
      buy(2);
      buy(3);
      buy(4);
    }
    if (k === 1) [6, 7, 8, 9].forEach(buy);
    if (k <= 4) {
      add("Detener", icon(Hand, 29), "Cancelar las órdenes actuales", () => {
        selected.forEach((j) => game.cmd(7, j));
        play();
      });
      if (k !== 1)
        add("Asaltar", icon(Flag, 30), "Atacar la comandancia enemiga", () =>
          order(game.bases[1], 0, 0),
        );
    }
  }
  if (k !== 1 || w[i + 1] !== 0) {
    if (k !== 7)
      add("Cuartel", icon(Castle, 30), "Seleccionar el cuartel · B", () => {
        const j = game.all(0).find((j) => w[j] === 7);
        if (j) center(j);
        else notice("Selecciona un peón para construir un cuartel");
      });
    add("Ejército", icon(Swords, 31), "Seleccionar todo el ejército · G", army);
    add(
      "Inactivos",
      icon(UserRoundSearch, 29),
      "Buscar un peón inactivo · I",
      idle,
    );
  }
  if (list.length < 5)
    add("Comandancia", icon(Home, 28), "Volver a la comandancia · H", () =>
      center(game.bases[0]),
    );
  return list;
}
const mineIcon = icon(Pickaxe, 14),
  healthIcon = icon(Heart, 14);
function update() {
  const setText = (el, v) => {
    if (el.textContent !== String(v)) el.textContent = v;
  };
  const stock = document.querySelectorAll("#stock b");
  for (let r = 0; r < 4; r++) setText(stock[r], Math.floor(w[4 + r]));
  setText(stock[4], w[10] + " / " + Math.min(60, w[11]));
  setText($("time"), clock(w[1]));
  setText($("#faction small"), w[9] === 1 ? "Milicias" : "Movilización");
  selected = selected.filter((i) => w[i]);
  const i = selected[0] || 0,
    k = i ? w[i] : 0,
    team = w[i + 1];
  production.draw(game, selected);
  const state = [
    selected.join(","),
    k,
    w[i + 12],
    w[i + 11] > 0,
    k >= 5 && w[i + 17] > 0,
    w[9],
    ...[1, 2, 3, 4, 6, 7, 8, 9, 14].map((kind) =>
      game.prices(kind).some((v, j) => w[4 + j] < v),
    ),
  ].join(":");
  if (state !== dirty) {
    dirty = state;
    const list = actions(i);
    hotkeys = list;
    const civ = game.civs[team],
      isLeader = k === 4 && selected.length === 1 && i === game.leader(team),
      n = isLeader && !team ? 20 + game.caudillo.portrait : icons[k];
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
        pick.innerHTML = tile(icons[type]) + "× " + units.length;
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
      ? `<div class="portrait">${tile(n)}</div><div class="details"><small>${team === 2 ? "Recurso" : civs[civ][0] + (team ? " · Rival" : "")}</small><h2>${title}</h2><div class="life"><span></span></div><div class="hp"></div></div>`
      : `<div class="details"><small>Objetivo</small><h3>Destruye la comandancia rival</h3><span>Selecciona una unidad para darle órdenes.</span></div>`;
    if (isLeader) {
      const leader = game.caudillo;
      const title = team ? civs[civ][3] : leader.first + " " + leader.last;
      $("#info h2").textContent = title;
      $("#info h2").title = title;
      if (!team)
        $("#info small").textContent = "Caudillo · " + skills[w[13]][0];
    }
    $("#commands").innerHTML = list
      .map(
        (a, j) =>
          `<button class="${a.dim ? "dim" : ""}"><span>${a.image}<kbd>${"QERTY"[j]}</kbd></span>${a.label}</button>`,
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
    $(".life span").style.background = progress === null ? "" : "#ecb755";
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
  let found = false;
  for (const [i, o] of world.objects) {
    if (w[i] === 4 && !w[i + 1] && w[14] === w[i + 19]) {
      const pos = o.mesh.position;
      const [x, y] = world.screen(pos.x, pos.y + o.h + 0.3, pos.z);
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
    const pos = o.mesh.position;
    const [x, y] = world.screen(
      pos.x,
      pos.y + o.h * o.mesh.scale.y + 0.3,
      pos.z,
    );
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
    el.style.width = w[i] >= 5 ? "74px" : "34px";
    el.firstChild.style.background = w[i + 1] ? "#e35239" : "#60d697";
    el.firstChild.style.transform =
      "scaleX(" +
      clamp(w[i + 11] ? 1 - w[i + 11] / 8 : w[i + 4] / w[i + 5], 0, 1) +
      ")";
  }
  pin.hidden = !found;
}
function chartBase() {
  miniBg = document.createElement("canvas");
  miniBg.width = 400;
  miniBg.height = 320;
  const c = miniBg.getContext("2d");
  c.drawImage(world.tex.image, 224, 192, 1600, 1280, 0, 0, 400, 320);
  c.fillStyle = "#59411f44";
  c.fillRect(0, 0, 400, 320);
  for (let z = 0; z < 320; z++)
    for (let x = 0; x < 400; x++) {
      const d = shore(game.map, x / 5 - 40, z / 5 - 32);
      if (d < 0) {
        c.fillStyle = game.map === 2 ? "#605752" : "#297a88";
        c.fillRect(x, z, 1, 1);
      }
    }
  if (game.map === 0)
    for (const z of [-14, 14]) {
      c.fillStyle = "#a56b3c";
      c.fillRect(180 + river(z) * 5, 154 + z * 5, 40, 12);
    }
}
function chart() {
  mc.drawImage(miniBg, 0, 0);
  for (const i of game.all()) {
    const x = 200 + w[i + 2] * 5,
      y = 160 + w[i + 3] * 5,
      k = w[i],
      t = w[i + 1],
      r = k === 5 ? 11 : k > 4 ? 5 : 3;
    mc.fillStyle =
      t === 2
        ? ["#9b4124", "#31572f", "#fadc60", "#b0a7a0"][k - 10]
        : t === 1
          ? "#e23b26"
          : "#00e4d7";
    mc.strokeStyle = t === 1 ? "#692115" : "#1c322c";
    mc.lineWidth = 2;
    mc.beginPath();
    mc.arc(x, y, r, 0, Math.PI * 2);
    mc.fill();
    mc.stroke();
    if (k === 5) {
      mc.fillStyle = "#fff7bd";
      mc.fillRect(x - 4, y - 4, 8, 8);
    }
  }
  const selectedBase = selected[0];
  if (producer(w, selectedBase) && w[selectedBase + 22]) {
    const j = w[selectedBase + 23];
    const x = 200 + 5 * (j ? w[j + 2] : w[selectedBase + 8]),
      y = 160 + 5 * (j ? w[j + 3] : w[selectedBase + 9]);
    mc.strokeStyle = "#fff095";
    mc.lineWidth = 3;
    mc.beginPath();
    mc.moveTo(200 + 5 * w[selectedBase + 2], 160 + 5 * w[selectedBase + 3]);
    mc.lineTo(x, y);
    mc.stroke();
    mc.strokeRect(x - 6, y - 6, 12, 12);
  }
  const [x, z] = world.point(0, 0);
  mc.strokeStyle = "#fff6d7";
  mc.lineWidth = 3;
  mc.strokeRect(
    200 + x * 5,
    160 + z * 5,
    (world.x - x) * 10,
    (world.z - z) * 10,
  );
}
function order(j, x, z) {
  if (paused) return notice("Reanuda la partida para dar órdenes");
  const action = intent(game, selected, j, x, z);
  if (action.error) return notice(action.error);
  if (action.rally) {
    const base = selected[0];
    if (game.cmd(6, base, j, x, z) < 0) return notice("Destino no válido");
    update();
    notice("Destino · " + action.label, 1450);
  } else {
    game.order(selected, j, x, z);
    notice(action.label, 850);
  }
  world.pulse(
    j ? w[j + 2] : x,
    j ? w[j + 3] : z,
    j && w[j + 1] === 1 ? 0xff6342 : 0xffe399,
  );
  play(j && w[j + 1] === 1 ? 2 : 0);
}
function minimap(e) {
  const r = mini.getBoundingClientRect(),
    x = ((e.clientX - r.left) / r.width) * 80 - 40,
    z = ((e.clientY - r.top) / r.height) * 64 - 32;
  if (e.button === 2) {
    const j = game
      .all()
      .filter((i) => w[i + 1] === 1 || w[i] >= 5)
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
  if (mode) return;
  dragMini = e.button === 0;
  if (dragMini) mini.setPointerCapture(e.pointerId);
  minimap(e);
};
mini.onpointermove = (e) => {
  if (dragMini) minimap(e);
};
window.oncontextmenu = (e) => e.preventDefault();
field.onpointerdown = (e) => {
  if (mode) return;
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
  return game.all(0).filter((i) => {
    const pos = world.objects.get(i)?.mesh.position;
    if (!pos || w[i] > 4) return false;
    const [sx, sy] = world.screen(pos.x, pos.y + 0.54, pos.z);
    return (sx - x) * (sx - a) <= 0 && (sy - y) * (sy - b) <= 0;
  });
}
field.onpointermove = (e) => {
  if (mode) return;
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
              ...selected.filter((i) => w[i] < 5 && w[i + 1] === 0),
              ...ids,
            ]),
          ]
        : ids,
    );
  } else if (pan && !touch) return;
  else if (building) {
    if (!game.valid(building, tx, tz)) {
      notice("Elige terreno libre para construir");
      return;
    }
    purchase(selected[0], building, tx, tz);
  } else if (
    touch &&
    (producer(w, selected[0]) ||
      selected.some((i) => w[i + 1] === 0 && w[i] <= 4)) &&
    (!j || w[j + 1] !== 0 || w[j] >= 9 || w[j + 11])
  )
    order(j, tx, tz);
  else if (e.shiftKey && j && w[j] < 5 && w[j + 1] === 0) {
    const group = selected.filter((i) => w[i] < 5 && w[i + 1] === 0);
    select(group.includes(j) ? group.filter((i) => i !== j) : [...group, j]);
  } else select(j ? [j] : []);
};
field.ondblclick = (e) => {
  const j = world.hit(e.clientX, e.clientY);
  if (j && w[j] <= 4 && w[j + 1] === 0)
    select(
      game.all(0).filter((i) => {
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
  if (mode) return;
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
  if (mode) return;
  paused = !paused;
  $("#pause").innerHTML = icon(paused ? Play : Pause, 19);
  if (paused) notice("Partida en pausa · Espacio para continuar", 0);
  else notice("Partida reanudada", 950);
  play();
}
function close() {
  if (!game || w[2]) return;
  if (mode === "player") $("#dialog").replaceChildren();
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
  $("#dialog").className = "panel " + id;
  $("#dialog").innerHTML =
    (!game || w[2]
      ? ""
      : '<button id="close" aria-label="Cerrar">' + icon(X) + "</button>") +
    "<small>Caudillos · Alpha</small><h1>" +
    title +
    "</h1>" +
    body;
  if ($("#close")) $("#close").onclick = close;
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
  canSave: () => game && !w[2],
  icon,
  clock,
  snapshot,
  restore,
  locked: () => !game || !!w[2],
  lobby: () => configure(),
  notice,
});
function menu() {
  const ended = w[2] > 0;
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(saveKey()));
  } catch {}
  modal(
    ended ? (w[2] === 1 ? "Victoria" : "Derrota") : "Partida en pausa",
    "options",
    `
 <p>${maps[game.map][0]} · ${clock(w[1])}</p>
 ${ended ? "<p>" + (w[2] === 1 ? "Has destruido la comandancia rival." : "Tu comandancia ha caído.") + "</p>" : '<button id="resume" class="primary">' + icon(Play) + "Continuar</button>"}
 ${accounts?.render() ?? ""}
 <button id="new">${icon(Flag)}Nueva escaramuza</button>
 ${ended ? "" : '<button id="save">' + icon(Save) + "Guardar en este equipo</button>"}
 ${saved ? '<button id="load">' + icon(FolderOpen) + "Cargar local · " + civs[saved.civ][0] + " · " + clock(saved.data[1]) + "</button>" : ""}
 <div class="scale-control">
   <label for="ui-scale">Tamaño de interfaz</label>
   <output id="ui-value" for="ui-scale"></output>
   <input type="range" id="ui-scale" min="70" max="100" step="5">
   <button id="ui-reset" type="button" aria-label="Restablecer tamaño de interfaz">Restablecer</button>
 </div>
 <button id="guide">${icon(BookOpen)}Cómo jugar</button>
 <button id="sound">${icon(audible ? Volume2 : VolumeX)}Sonido ${audible ? "activado" : "desactivado"}</button>
 `,
  );
  accounts?.bind();
  applyScale(uiScale, false);
  $("#ui-scale").oninput = (e) => applyScale(e.target.valueAsNumber);
  $("#ui-reset").onclick = () => applyScale(defaultScale);
  if (!ended) {
    $("#resume").onclick = () => {
      if (paused) {
        paused = false;
        $("#pause").innerHTML = icon(Pause, 19);
      }
      close();
    };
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
  if (saved) $("#load").onclick = () => restore(saved);
  $("#sound").onclick = () => {
    audible = !audible;
    menu();
    play();
  };
  $("#guide").onclick = guide;
  $("#new").onclick = () => configure();
}
function guide() {
  modal(
    "Cómo jugar",
    "help",
    `<p>Destruye la comandancia roja y protege la tuya. Rival de IA · ${civs[game.civs[1]][0]}.</p>
 <p>${icon(MousePointerClick)} Clic para seleccionar, arrastra para formar un grupo. Mayús añade unidades. Clic derecho para mover, recoger, construir o atacar.</p>
 <p>${icon(Move)} Lleva el ratón al borde del mapa o arrastra con el botón central. Usa la rueda para acercarte y el minimapa para viajar. También puedes usar WASD o las flechas.</p>
 <p>${icon(Pickaxe)} Envía peones a una granja, frutales, bosque, oro o piedra. Asigna varios a una obra para acelerarla. Las casas aumentan tu límite hasta 60.</p>
 <p>${icon(Flag)} Selecciona la comandancia o un cuartel y haz clic derecho para fijar el destino de las próximas unidades. Los peones pueden ir a trabajar o reparar. Haz clic en un puesto para cancelarlo. Mayús + clic entrena hasta cinco.</p>
 <p>${icon(Swords)} Entrena soldados en el cuartel. Pulsa G para reunirlos y Asaltar para atacar. Completá la movilización en la comandancia para desbloquear jinetes.</p>
 <p>Interfaz · Usa − y + para cambiar el tamaño de los paneles. Pulsa 0 para restablecerlo.</p>
 <p>C · Caudillo &nbsp; H · Comandancia &nbsp; B · Cuartel &nbsp; I · Peón inactivo<br>Espacio · Pausa &nbsp; Esc · Cancelar o abrir menú</p>
 <button id="back" class="primary">Volver</button>`,
  );
  $("#back").onclick = menu;
}
function configure(map = game?.map ?? 0, enemy = game?.civs[1]) {
  const leader = accounts.player.caudillo;
  const edit = () =>
    editLeader({ accounts, modal, tile, done: () => configure(map, enemy) });
  if (!leader) return edit();
  const civ = leader.faction;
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
    "Nueva escaramuza",
    "setup",
    `
    <div class="commander">${tile(20 + leader.portrait)}${shield(civ, leader.emblem)}
      <div><small>${civs[civ][0]}</small><h2 id="full-name"></h2><span>${skills[leader.skill][0]} · ${skills[leader.skill][1]}</span></div>
      <button id="edit-leader">Editar caudillo</button>
    </div>
    <p>${civs[civ][1]}</p>
    <h3>Campo de batalla</h3>
    <div class="choices maps">${maps.map(([name], i) => `<button class="${map === i ? "active" : ""}" aria-pressed="${map === i}">${tile(16 + i)}${name}</button>`).join("")}</div>
    <p>${maps[map][1]}</p>
    <footer><label>Rival IA <select>${options}</select></label><button class="primary" id="start">${icon(Swords)}Comenzar</button></footer>
    <small>Seleccioná a tu caudillo con C</small>
    ${game ? "<p>Al comenzar se reemplaza la partida actual. Los cambios de facción y habilidad se aplican en partidas nuevas.</p>" : `<div class="links"><button id="profile">Mi cuenta · ${accounts.player.user}</button>${accounts.player.saved ? '<button id="continue-cloud">Cargar de la nube</button>' : ""}${local ? '<button id="local">Cargar local</button>' : ""}</div>`}`,
  );
  $("#full-name").textContent = leader.first + " " + leader.last;
  $("#edit-leader").onclick = edit;
  document
    .querySelectorAll(".maps button")
    .forEach((el, i) => (el.onclick = () => configure(i, enemy)));
  $("select").onchange = (e) => (enemy = Number(e.target.value));
  if ($("#profile")) $("#profile").onclick = accounts.profile;
  if ($("#continue-cloud")) $("#continue-cloud").onclick = accounts.load;
  if ($("#local")) $("#local").onclick = () => restore(local);
  $("#start").onclick = () => launch(civ, map, enemy);
}
$("#faction").onclick = () => configure();
$("#pause").onclick = pause;
$("#menu").onclick = menu;
$("#speed").onclick = () => {
  speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : speed === 2 ? 0.5 : 1;
  $("#speed").textContent = speed + "×";
  play();
};
$("#locate").onclick = () => center(game.bases[0]);
window.onkeydown = (e) => {
  const k = e.key.toLowerCase();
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
        w[13]
          ? "Tu caudillo cayó en combate"
          : "Esta partida es anterior a los caudillos",
      );
  }
  if (k === "h") center(game.bases[0]);
  if (k === "b") {
    const i = game.all(0).find((i) => w[i] === 7);
    if (i) center(i);
  }
  if (k === "g") army();
  if (k === "i") idle();
  if (k === "f1") {
    e.preventDefault();
    guide();
  }
  const idx = k.length === 1 ? "qerty".indexOf(k) : -1;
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
window.onresize = () => world?.resize();
document.onvisibilitychange = () => {
  if (document.hidden && !mode && !paused) pause();
  if (!document.hidden && game) accounts.check();
};
let last = 0,
  refresh = 0;
function frame(t) {
  const dt = last ? Math.min(0.2, (t - last) / 1000) : 0;
  last = t;
  if (!mode) {
    const down = (a, b) => Number(keys.has(a) || keys.has(b));
    const dx = down("d", "arrowright") - down("a", "arrowleft") + edge[0],
      dz = down("s", "arrowdown") - down("w", "arrowup") + edge[1];
    if (dx || dz) {
      world.x += (dx * dt * 15) / world.zoom;
      world.z += (dz * dt * 15) / world.zoom;
      world.focus();
    }
    if (building) {
      const [x, z] = world.point(...pointer);
      world.preview(building, x, z, game.valid(building, x, z));
    }
    if (!paused) {
      timeAccumulator += dt * speed;
      while (timeAccumulator >= 0.05) {
        game.step();
        timeAccumulator -= 0.05;
      }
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
    if (onField && !drag) {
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
      timeAccumulator / 0.05,
    );
    bars();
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
    if (w[2]) menu();
  }
  requestAnimationFrame(frame);
}
if (location.protocol === "file:") {
  $("#loading p").innerHTML =
    '<a href="https://ataschz.me/dominios">Inicia sesión en ataschz.me para jugar</a>';
} else {
  await accounts.init();
  $("#loading").hidden = true;
  setInterval(() => {
    if (!document.hidden && game) accounts.check();
  }, 120_000);
  requestAnimationFrame(frame);
}
