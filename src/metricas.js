// The numbers of the game, for whoever runs it. The server only answers to
// the accounts it knows as staff.
import { civs, safe } from "./game.js";

const whole = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const fmt = (n) => whole.format(n ?? 0);
const share = (a, b) => (b ? Math.round((100 * a) / b) + " %" : "–");
const count = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`;
const PLACES = {
  "pueblo:0": "Pueblo · computadora",
  "pueblo:1": "Pueblo · celular",
  "batalla:0": "Batalla · computadora",
  "batalla:1": "Batalla · celular",
};
const EVENTS = {
  "evento:malon": "Malones y bandoleros",
  "evento:trato": "Contrabandistas",
  "evento:sequia": "Sequías",
};
const ORDERS = {
  construir: "Construir",
  entrenar: "Entrenar",
  marchar: "Marchar",
  enviar: "Mandar carretas",
  cambiar: "Cambiar en la pulpería",
  fundacion: "Fundar",
  postura: "Elegir si dirige",
  tratar: "Tratar con contrabandistas",
  parlamentar: "Parlamentar",
  pozos: "Cavar pozos",
  nombrar: "Poner nombre",
};

/** Every day from one date to another, also those when nobody came. */
export function calendar(from, to, rows) {
  const known = new Map(rows.map((r) => [r.day, r])),
    list = [];
  for (let t = Date.parse(from); t <= Date.parse(to); t += 86_400_000) {
    const day = new Date(t).toISOString().slice(0, 10);
    list.push({ active: 0, fresh: 0, minutes: 0, ...known.get(day), day });
  }
  return list;
}
/** A round top for the scale, never below four people. */
export function ceiling(most) {
  if (most <= 4) return 4;
  const unit = 10 ** Math.floor(Math.log10(most));
  return [1, 2, 4, 6, 8, 10].map((k) => k * unit).find((v) => v >= most);
}
const when = (day) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("es-AR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const since = (ms) => {
  const min = Math.round(ms / 60_000);
  if (min < 3) return "ahora";
  if (min < 60) return `hace ${min} min`;
  if (min < 1440) return `hace ${Math.round(min / 60)} h`;
  return "hace " + count(Math.round(min / 1440), "día", "días");
};

const stat = (label, value, note = "") =>
  `<div><small>${label}</small><b>${value}</b><span>${note}</span></div>`;
const table = (heads, rows) =>
  `<div class="sheet"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
function bars(rows) {
  const most = Math.max(1, ...rows.map(([, n]) => n));
  return `<div class="bars">${rows
    .map(
      ([name, n, note = ""]) =>
        `<span>${name}</span><i>${n ? `<em style="width:${(100 * n) / most}%"></em>` : ""}</i><b>${fmt(n)}${note ? ` <small>· ${note}</small>` : ""}</b>`,
    )
    .join("")}</div>`;
}

function daily(days) {
  const top = ceiling(Math.max(...days.map((d) => d.active)));
  return `<figure class="daily">
    <figcaption><h3>Jugadores por día</h3><span class="key"><i></i>Ya tenían cuenta</span><span class="key fresh"><i></i>Llegaron ese día</span></figcaption>
    <div class="plot"><u>${top}</u><u>${top / 2}</u><u>0</u>${days
      .map((d) => {
        const old = d.active - d.fresh;
        return `<div data-tip="${when(d.day)}\n${count(d.active, "jugador", "jugadores")} · ${fmt(d.fresh)} de ese día\n${count(d.minutes, "minuto", "minutos")} en total">${d.fresh ? `<i class="fresh" style="height:${(100 * d.fresh) / top}%"></i>` : ""}${old ? `<i style="height:${(100 * old) / top}%"></i>` : ""}</div>`;
      })
      .join("")}</div>
    <div class="dates"><span>${when(days[0].day)}</span><span>${when(days[Math.floor(days.length / 2)].day)}</span><span>hoy</span></div>
    <details><summary>Ver como tabla</summary>${table(
      ["Día", "Jugadores", "Nuevos", "Minutos"],
      days
        .filter((d) => d.active)
        .reverse()
        .map((d) => [when(d.day), fmt(d.active), fmt(d.fresh), fmt(d.minutes)]),
    )}</details>
  </figure>`;
}

export function metricsPage(m) {
  const { people: p, world: w } = m,
    days = calendar(m.month, m.today, m.days),
    today = days.at(-1),
    tally = Object.fromEntries(m.tallies.map((r) => [r.what, r.n])),
    annal = Object.fromEntries(w.annals.map((r) => [r.what, r.n])),
    orders = m.tallies.filter((r) => r.what.startsWith("orden:")),
    led = annal["batalla:dirigida"] ?? 0,
    alone = annal["batalla:sola"] ?? 0;
  const back = ({ n, back }) => [
    share(back, n),
    n ? `${fmt(back)} de ${fmt(n)}` : "faltan días para saberlo",
  ];
  return `
    <p class="since">Se mide desde el ${p.since ? when(p.since) : "día de hoy"}. Incluye tu propia cuenta.</p>
    <div class="stats">
      ${stat("En línea", fmt(p.online), "últimos 3 minutos")}
      ${stat("Hoy", fmt(p.day), count(today.played, "dio órdenes", "dieron órdenes"))}
      ${stat("7 días", fmt(p.week), "jugadores distintos")}
      ${stat("30 días", fmt(p.month), "jugadores distintos")}
      ${stat("Cuentas", fmt(p.accounts), `${fmt(p.today)} de hoy`)}
      ${stat("Tiempo hoy", today.active ? fmt(today.minutes / today.active) + " min" : "–", "promedio por jugador")}
      ${stat("Vuelven al otro día", ...back(m.back[0]))}
      ${stat("Vuelven en la semana", ...back(m.back[1]))}
    </div>
    ${daily(days)}
    <div class="pair">
      <section><h3>Hasta dónde llegan</h3>${bars([
        ["Crearon cuenta", p.accounts],
        ["Crearon caudillo", p.leaders, share(p.leaders, p.accounts)],
        ["Gobiernan un pueblo", w.rulers, share(w.rulers, p.accounts)],
      ])}<p>La página se abrió ${count(tally.puerta, "vez", "veces")} sin cuenta en los últimos 7 días.</p></section>
      <section><h3>Facciones</h3>${bars(
        civs.map(([name], f) => [
          name,
          w.factions.find((r) => r.faction === f)?.n ?? 0,
        ]),
      )}</section>
      <section><h3>El mundo, últimos 7 días</h3>${bars([
        ["Batallas dirigidas", led],
        ["Batallas sin nadie", alone],
        ["Ciudades conquistadas", annal.conquista ?? 0],
        ...Object.entries(EVENTS).map(([k, name]) => [name, annal[k] ?? 0]),
      ])}<p>Ahora hay ${count(w.towns, "pueblo", "pueblos")}, ${count(w.cities, "ciudad tomada", "ciudades tomadas")}, ${count(w.live.marches, "marcha", "marchas")} y ${count(w.live.battles, "batalla", "batallas")}.</p></section>
      <section><h3>Qué hacen, últimos 7 días</h3>${
        orders.length
          ? bars(
              orders
                .slice(0, 8)
                .map((r) => [
                  ORDERS[r.what.slice(6)] ?? safe(r.what.slice(6)),
                  r.n,
                ]),
            )
          : "<p>Todavía nadie dio órdenes.</p>"
      }</section>
    </div>
    <h3>Cómo les anda, últimos 7 días</h3>
    ${
      m.speed.length
        ? table(
            ["Dónde", "Cuadros", "Más lentos", "Procesador", "Red", "Van mal"],
            [...m.speed]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((s) => [
                PLACES[s.name] ?? safe(s.name),
                `${fmt(s.fps)} de ${fmt(s.cap)}`,
                fmt(s.low),
                fmt(s.work) + " ms",
                fmt(s.ping) + " ms",
                `${fmt(s.slow)} de ${count(s.n, "muestra", "muestras")}`,
              ]),
          ) +
          "<p>Van mal las que no llegan a cuatro quintos de los cuadros posibles.</p>"
        : "<p>Las primeras muestras llegan a los cinco minutos de juego.</p>"
    }
    ${m.machines.length ? `<p>Placas con más problemas: ${m.machines.map((g) => `${safe(g.name)} (${fmt(g.fps)} de ${fmt(g.cap)})`).join(", ")}.</p>` : ""}
    <h3>Errores, últimos 7 días</h3>
    ${
      m.errors.length
        ? table(
            ["Qué pasó", "Veces", "Última"],
            m.errors.map((e) => [
              safe(e.text),
              fmt(e.n),
              since(m.now - e.last),
            ]),
          )
        : "<p>Ninguno.</p>"
    }
    <h3>Últimos en entrar</h3>
    ${table(
      ["Jugador", "Última vez", "Días", "Minutos", "Órdenes"],
      m.latest.map((r) => [
        safe(r.name),
        since(m.now - r.last),
        fmt(r.days),
        fmt(r.minutes),
        fmt(r.orders),
      ]),
    )}`;
}
