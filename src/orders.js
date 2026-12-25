import { names } from "./game.js";

export function producer(w, i, me = 0) {
  return !!i && w[i + 1] === me && (w[i] === 5 || w[i] === 7) && !w[i + 11];
}

function task(w, j, me) {
  if (!j) return "Mover";
  if (w[j + 1] === 1 - me) return "Atacar";
  if (w[j + 11] > 0) return "Construir";
  if (w[j] >= 9) return w[j] === 9 ? "Cultivar" : "Recolectar";
  return "Reparar";
}
export function intent(game, selected, j, x, z) {
  const { w, me } = game;
  const i = selected[0],
    rally = producer(w, i, me);
  if (!i || w[i + 1] !== me || (!rally && w[i] > 4))
    return { error: "Seleccioná una unidad, la comandancia o un cuartel" };
  if (!j && !game.land(x, z, 0.2)) return { error: "Destino inaccesible" };
  if (j && w[j + 1] === me && w[j] < 5)
    return { error: "Elegí el terreno para mover" };
  if (j && w[j + 1] !== 1 - me) {
    const worker = rally ? w[i] === 5 : selected.some((n) => w[n] === 1);
    if (!worker)
      return {
        error: rally
          ? "El cuartel admite terreno o enemigos"
          : "Necesitás un peón",
      };
    if (!rally && w[j] < 9 && !w[j + 11] && w[j + 4] >= w[j + 5])
      return { error: "Edificio en perfecto estado" };
  }
  return { rally, label: task(w, j, me) + (j ? " · " + names[w[j]] : " aquí") };
}

export function productionPanel({ tile, flag, close, notice, update, paused }) {
  const $ = (q) => document.querySelector(q);
  const panel = $("#production"),
    line = $("#route line"),
    marker = $("#marker"),
    hint = $("#hint");
  let key = "",
    activeGame;
  function draw(game, selected) {
    const { w, me } = game,
      i = selected[0];
    if (activeGame !== game) {
      key = "";
      activeGame = game;
    }
    const visible = producer(w, i, me);
    panel.hidden = !visible;
    if (!visible) {
      key = "";
      return;
    }
    const queue = [12, 14, 15, 16, 17].map((n) => w[i + n]);
    const j = w[i + 23],
      active = w[i + 22],
      label = active
        ? j
          ? task(w, j, me) + " · " + names[w[j]]
          : "Punto de reunión"
        : w[i] === 5
          ? "Clic derecho en recurso, suelo o edificio"
          : "Clic derecho en suelo o enemigo";
    const next = [i, ...queue, label].join(":");
    if (next !== key) {
      key = next;
      panel.innerHTML = `<div class="slots">${queue.map((k, n) => (k ? `<button data-slot="${n}" aria-label="Cancelar ${names[k]}" data-tip="${names[k]} · Clic para cancelar y recuperar recursos">${k === 14 ? "II" : tile(k, game.skins[me])}<b>×</b></button>` : "<span></span>")).join("")}</div>
        <div class="destination">${flag}<span>${label}</span>${active ? `<button id="clear" aria-label="Quitar destino" data-tip="Quitar destino">${close}</button>` : ""}</div>`;
      panel.querySelectorAll("[data-slot]").forEach(
        (b) =>
          (b.onclick = () => {
            if (paused()) return notice("Reanudá la partida para cancelar");
            if (game.act([[6, [i], 0, Number(b.dataset.slot)]])[0] > 0)
              notice("Producción cancelada · Recursos devueltos", 1350);
            $("#tooltip").hidden = true;
            update();
          }),
      );
      if (active)
        $("#clear").onclick = () => {
          game.act([[5, [i]]]);
          $("#tooltip").hidden = true;
          update();
        };
    }
  }
  function track(game, world, selected, hover, pointer, drag, count, building) {
    const { w, me } = game,
      i = selected[0],
      rally = producer(w, i, me),
      active = rally && w[i + 22];
    if (marker.hidden === !!active) marker.hidden = !active;
    $("#route").style.display = active ? "block" : "none";
    if (active) {
      const j = w[i + 23];
      const [x, y] = world.screen(
        j ? w[j + 2] : w[i + 8],
        0.25,
        j ? w[j + 3] : w[i + 9],
      );
      const [a, b] = world.screen(w[i + 2], 0.25, w[i + 3]);
      line.setAttribute("x1", a);
      line.setAttribute("y1", b);
      line.setAttribute("x2", x);
      line.setAttribute("y2", y);
      marker.style.transform = `translate(${x}px,${y}px)`;
      marker.classList.toggle("attack", !!j && w[j + 1] === 1 - me);
    }
    let text;
    if (building) text = "Clic para construir · Esc para cancelar";
    else if (drag?.pan) text = "Soltá para dejar de mover la cámara";
    else if (drag) text = "Unidades en el recuadro · " + count;
    else if (!i || w[i + 1] !== me || (!rally && w[i] > 4))
      text = "Clic para seleccionar · Arrastrá para agrupar";
    else if (hover) {
      const action = intent(game, selected, hover, ...world.point(...pointer));
      text =
        names[w[hover]] +
        " · " +
        (action.error
          ? w[hover + 1] === me && w[hover] < 5
            ? "Mayús + clic para agrupar"
            : action.error
          : "Clic derecho para " +
            (rally ? "asignar · " : "") +
            task(w, hover, me).toLowerCase());
    } else if (rally) text = "";
    else text = "Clic derecho para mover · Mayús + clic para agrupar";
    if (hint.textContent !== text) hint.textContent = text;
  }
  return { draw, track };
}
