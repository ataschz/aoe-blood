// The workshop panel: what this device is doing, seen while playing. F2 opens
// it anywhere. It repaints twice a second and measures the graphics card only
// while it is open.
import { ChevronDown, X } from "lucide";
import { meter } from "./medidor.js";

const KEY = "caudillos-taller";
const whole = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const fine = new Intl.NumberFormat("es-AR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const ms = (n) => fine.format(n) + " ms";
const mb = (bytes) => whole.format(bytes / 1048576) + " MB";
const GOOD = "#7fa35a",
  FAIR = "#e0a13c",
  BAD = "#d95926";

export function workshop({ icon, notice, facts, watch }) {
  const root = document.createElement("section");
  root.id = "taller";
  root.hidden = true;
  root.setAttribute("aria-label", "Panel de rendimiento");
  root.innerHTML = `
    <header>
      <button class="gist" aria-expanded="true" aria-label="Mostrar u ocultar el detalle"><b></b><span></span>${icon(ChevronDown, 15)}</button>
      <button class="shut" aria-label="Cerrar el panel">${icon(X, 15)}</button>
    </header>
    <div class="detail">
      <canvas width="480" height="104" role="img" aria-label="Duración de los últimos cuadros"></canvas>
      <dl></dl>
      <button class="copy">Copiar informe</button>
    </div>`;
  document.querySelector("#hud").append(root);
  const gist = root.querySelector(".gist"),
    detail = root.querySelector(".detail"),
    canvas = root.querySelector("canvas"),
    c = canvas.getContext("2d"),
    list = root.querySelector("dl");
  let timer,
    folded = innerWidth <= 860;

  function rows() {
    const f = facts(),
      r = meter.read(),
      { net } = meter,
      heap = performance.memory?.usedJSHeapSize;
    const still = meter.resting(performance.now());
    const groups = [];
    if (r && !still)
      groups.push([
        "Cuadros",
        [
          ["Promedio", whole.format(r.mean) + " fps"],
          ["1 % más lento", whole.format(r.low) + " fps"],
          ["Tirones", whole.format(r.jumps)],
          ["Pantalla", meter.hertz ? meter.hertz + " Hz" : "–"],
        ],
      ]);
    if (f.world) {
      const { world } = f;
      if (!still)
        groups.push([
          "Costo por cuadro",
          [
            ["Procesador", r ? ms(r.work) : "–"],
            ["· simulación", ms(meter.sim)],
            ["· dibujo", ms(meter.art)],
            [
              "Placa de video",
              world.gpuTime ? ms(world.gpuTime) : "el navegador no lo dice",
            ],
          ],
        ]);
      groups.push([
        "Dibujo",
        [
          [
            "Resolución",
            `${world.canvas.width} × ${world.canvas.height} (${Math.round(world.ratio * 100)} %)`,
          ],
          ["Figuras", whole.format(world.count ?? 0)],
          ["Texturas", mb(world.vram ?? 0)],
          ...(f.map ? [["Último mapa", ms(f.map)]] : []),
          ...(heap ? [["Memoria", mb(heap)]] : []),
        ],
      ]);
    }
    groups.push([
      "Red",
      [
        [
          "Último pedido",
          net.what ? `${whole.format(net.last)} ms · ${net.what}` : "–",
        ],
        ["Promedio", net.mean ? whole.format(net.mean) + " ms" : "–"],
        ["Pedidos", `${net.asked} · ${net.failed} con error`],
        ["Recibido", whole.format(net.kb) + " kB"],
        ...(f.link
          ? [
              ["Turnos en espera", String(f.link.queue.length)],
              ["Reconexiones", String(f.link.tries)],
            ]
          : []),
      ],
    ]);
    groups.push(["Juego", f.game]);
    groups.push([
      "Equipo",
      [
        ["Placa", meter.gpu || "–"],
        [
          "Núcleos",
          String(navigator.hardwareConcurrency ?? "–") +
            (navigator.deviceMemory
              ? ` · ${navigator.deviceMemory} GB o más`
              : ""),
        ],
        ["Ventana", `${innerWidth} × ${innerHeight} · ×${devicePixelRatio}`],
        ["Versión", f.version],
      ],
    ]);
    return groups;
  }
  function head() {
    const r = meter.read(),
      still = meter.resting(performance.now());
    if (!r || still) return ["En reposo", "nada que dibujar", ""];
    const share = r.now / r.cap;
    return [
      whole.format(r.now) + " fps",
      `tope ${r.cap} · ${ms(r.work)}`,
      share > 0.85 ? GOOD : share > 0.55 ? FAIR : BAD,
    ];
  }
  /** Each column is a picture: its length, and inside what the processor took. */
  function graph() {
    const { width: W, height: H } = canvas,
      frames = meter.recent(120),
      goal = 1000 / (meter.cap || 60),
      top = goal * 3;
    c.clearRect(0, 0, W, H);
    const step = W / 120;
    frames.forEach(([gap, work], i) => {
      const x = W - (frames.length - i) * step;
      const high = (v) => Math.min(H, (v / top) * H);
      c.fillStyle =
        gap > goal * 2.2 ? BAD : gap > goal * 1.4 ? FAIR : "#5d5343";
      c.fillRect(x, H - high(gap), step - 1, high(gap));
      c.fillStyle = "#ece4d2";
      c.fillRect(x, H - high(work), step - 1, high(work));
    });
    c.strokeStyle = "#ada28d";
    c.lineWidth = 2;
    c.setLineDash([6, 6]);
    c.beginPath();
    c.moveTo(0, H - H / 3);
    c.lineTo(W, H - H / 3);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#ada28d";
    c.font = "20px Archivo, sans-serif";
    c.fillText(whole.format(goal) + " ms", 4, H - H / 3 - 8);
  }
  function paint() {
    const [figure, note, color] = head();
    const b = gist.querySelector("b");
    b.textContent = figure;
    b.style.color = color;
    gist.querySelector("span").textContent = note;
    if (folded) return;
    graph();
    list.replaceChildren(
      ...rows().map(([title, items]) => {
        const box = document.createElement("div");
        const name = document.createElement("h4");
        name.textContent = title;
        box.append(name);
        for (const [term, value] of items) {
          const dt = document.createElement("dt"),
            dd = document.createElement("dd");
          dt.textContent = term;
          dd.textContent = value;
          box.append(dt, dd);
        }
        return box;
      }),
    );
  }
  function fold(value) {
    folded = value;
    detail.hidden = folded;
    gist.setAttribute("aria-expanded", String(!folded));
    paint();
  }
  function toggle(on = root.hidden) {
    root.hidden = !on;
    clearInterval(timer);
    watch(on);
    try {
      localStorage.setItem(KEY, on ? "1" : "0");
    } catch {}
    if (on) {
      fold(folded);
      timer = setInterval(paint, 500);
    }
  }
  gist.onclick = () => fold(!folded);
  root.querySelector(".shut").onclick = () => toggle(false);
  root.querySelector(".copy").onclick = async () => {
    const text = [
      head().slice(0, 2).join(" · "),
      ...rows().flatMap(([title, items]) => [
        "",
        title,
        ...items.map(([k, v]) => `${k}: ${v}`),
      ]),
      ...(meter.known.size ? ["", "Errores", ...meter.known] : []),
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      notice("Informe copiado");
    } catch {
      notice("Este navegador no permite copiar");
    }
  };
  addEventListener("keydown", (e) => {
    if (e.key !== "F2" || e.repeat) return;
    e.preventDefault();
    toggle();
  });
  try {
    if (localStorage.getItem(KEY) === "1") toggle(true);
  } catch {}
  return {
    toggle,
    get on() {
      return !root.hidden;
    },
  };
}
