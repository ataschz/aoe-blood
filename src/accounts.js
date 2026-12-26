import {
  CircleUserRound,
  Cloud,
  CloudUpload,
  LogOut,
  RefreshCw,
  Copy,
} from "lucide";
import { civs, maps } from "./game.js";
import { meter } from "./medidor.js";

const $ = (selector) => document.querySelector(selector);

export function playerAccounts({
  modal,
  canSave,
  icon,
  clock,
  snapshot,
  restore,
  lobby,
  locked,
  notice,
}) {
  const badge = document.createElement("button");
  badge.id = "account";
  badge.innerHTML = icon(CircleUserRound, 19) + "<span></span>";
  $("#controls").insertBefore(badge, $("#menu"));

  let player = null,
    busy = false;
  function setPlayer(data) {
    player = data?.user
      ? {
          user: data.user,
          saved: data.saved,
          revision: data.revision,
          caudillo: data.caudillo,
          caudilloRevision: data.caudilloRevision,
          staff: data.staff,
        }
      : null;
    badge.querySelector("span").textContent = player?.user ?? "Cuenta";
    badge.dataset.tip = player
      ? "Perfil de " + player.user
      : "Iniciar sesión o crear cuenta";
    badge.setAttribute("aria-label", badge.dataset.tip);
    badge.classList.toggle("connected", !!player);
  }
  async function request(action, body = {}, refresh = true) {
    let response,
      result,
      size = 0;
    const began = performance.now();
    const answered = (ok) =>
      meter.answered(action, performance.now() - began, ok, size);
    try {
      response = await fetch("/api/dominios/" + action, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
      if (action === "engine" && response.ok) {
        const bytes = await response.arrayBuffer();
        size = bytes.byteLength;
        answered(true);
        // Two people can only play together with exactly the same engine.
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        const version = Array.from(new Uint8Array(digest).slice(0, 8), (n) =>
          n.toString(16).padStart(2, "0"),
        ).join("");
        return { version, module: await WebAssembly.compile(bytes) };
      }
      const text = await response.text();
      size = text.length;
      result = JSON.parse(text);
      // A refused order is an answer too. Only the server failing counts.
      answered(response.status < 500);
    } catch {
      answered(false);
      throw new Error(
        "No se pudo conectar. Revisá tu conexión y volvé a intentarlo.",
      );
    }
    if (response.status === 401) {
      location.reload();
    }
    if (!response.ok)
      throw new Error(result.error || "No se pudo completar la operación.");
    if (!result.user && player) location.reload();
    if (refresh) setPlayer(result);
    return result;
  }
  function message(text) {
    const status = $("#account-status");
    if (status) status.textContent = text;
    else notice(text);
  }
  async function run(task) {
    if (busy) return;
    busy = true;
    const dialog = $("#dialog");
    dialog.inert = true;
    dialog.setAttribute("aria-busy", "true");
    message("Conectando…");
    try {
      await task();
    } catch (err) {
      message(err.message);
    } finally {
      busy = false;
      dialog.inert = false;
      dialog.removeAttribute("aria-busy");
    }
  }
  function show(title, html) {
    modal(
      title,
      "player",
      html + '<div id="account-status" role="status"></div>',
    );
  }
  function form(action = "login") {
    const register = action === "register",
      recover = action === "recover",
      remove = action === "delete";
    const title = {
      register: "Crear cuenta",
      recover: "Recuperar cuenta",
      login: "Iniciar sesión",
      delete: "Eliminar cuenta",
    }[action];
    show(
      title,
      `
      <p>${remove ? "Se eliminarán tu cuenta, tu caudillo, tus pueblos y tu partida en la nube. Tus ciudades vuelven a quedar libres. Esta acción es permanente." : recover ? "Ingresá el código que guardaste al crear tu cuenta. Se cerrarán las sesiones anteriores." : "Entrá con tu cuenta para dirigir a tu caudillo. El mundo sigue aunque no estés, y lo ves desde cualquier equipo."}</p>
      <form id="player-form">
       ${remove ? "" : '<label>Nombre de jugador<input name="name" autocomplete="username" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_]{3,20}" autocapitalize="off" spellcheck="false" placeholder="3–20 letras sin tildes, números o _"></label>'}
       ${recover ? '<label>Código de recuperación<input name="code" autocomplete="off" required maxlength="45" spellcheck="false" autocapitalize="off"></label>' : ""}
       <label>${recover ? "Nueva contraseña" : "Contraseña"}<input name="password" type="password" autocomplete="${register || recover ? "new-password" : "current-password"}" minlength="15" maxlength="128" required placeholder="Mínimo 15 caracteres"></label>
       ${register || recover ? '<label>Repetir contraseña<input name="confirm" type="password" autocomplete="new-password" required maxlength="128"></label>' : ""}
       <button class="${remove ? "danger" : "primary"}" type="submit">${title}</button>
      </form>
      <div class="links">${remove ? '<button id="back-account">Cancelar</button>' : register || recover ? '<button data-form="login">Volver a iniciar sesión</button>' : '<button data-form="register">Crear cuenta</button><button data-form="recover">Olvidé mi contraseña</button>'}</div>
    `,
    );
    if (remove) $("#back-account").onclick = profile;
    document
      .querySelectorAll("[data-form]")
      .forEach((b) => (b.onclick = () => form(b.dataset.form)));
    $("#player-form").onsubmit = (e) => {
      e.preventDefault();
      const fields = new FormData(e.currentTarget);
      const password = fields.get("password");
      if (fields.has("confirm") && password !== fields.get("confirm"))
        return message("Las contraseñas no coinciden.");
      const body = {
        name: remove ? player.user : fields.get("name"),
        password,
      };
      if (recover) body.code = fields.get("code").trim().toLowerCase();
      run(async () => {
        const result = await request(action, body);
        if (remove) {
          location.reload();
          notice("Cuenta eliminada");
          return;
        }
        if (result.recoveryCode) backup(result.recoveryCode);
        else lobby();
      });
    };
  }
  function backup(code) {
    show(
      "Guardá tu código",
      `
      <p>Tu cuenta está lista. Guardá este código en un gestor de contraseñas. Se muestra una sola vez y lo vas a necesitar si te olvidás la contraseña.</p>
      <code id="recovery-key"></code>
      <button id="copy-code">${icon(Copy, 18)}Copiar código</button>
      <button class="primary" id="done">Ya lo guardé</button>`,
    );
    $("#recovery-key").textContent = code;
    $("#copy-code").onclick = async () => {
      try {
        await navigator.clipboard.writeText(code);
        message("Código copiado");
      } catch {
        message("Seleccioná el código y copialo a mano.");
      }
    };
    $("#done").onclick = lobby;
  }
  function confirm(title, description, label, task) {
    show(
      title,
      `<p>${description}</p><button id="confirm-account" class="primary">${label}</button><div class="links"><button id="cancel-account">Cancelar</button></div>`,
    );
    $("#confirm-account").onclick = () => run(task);
    $("#cancel-account").onclick = profile;
  }
  function save() {
    const send = async () => {
      await request("save", {
        name: player.user,
        revision: player.revision,
        save: snapshot(),
      });
      profile();
      message("Partida guardada en la nube.");
    };
    if (player.saved)
      confirm(
        "Reemplazar partida",
        "Tu partida actual va a reemplazar a la que guardaste en la nube.",
        "Reemplazar",
        send,
      );
    else run(send);
  }
  function load() {
    confirm(
      "Cargar partida",
      "Se cargará tu última partida de la nube. Si estás jugando, vas a perder los cambios sin guardar.",
      "Cargar",
      async () => {
        const result = await request("load", { name: player.user });
        if (!result.save)
          throw new Error("La cuenta no tiene ninguna partida guardada.");
        await restore(result.save);
        notice("Partida recuperada de la nube");
      },
    );
  }
  function profile() {
    if (!player) {
      form();
      return;
    }
    const saved = player.saved;
    show(
      "Mi cuenta",
      `
      <h3 id="player-name"></h3>
      <div class="save-slot">${icon(Cloud, 24)}<div><small>Práctica guardada en la nube</small><p>${saved ? civs[saved.civ][0] + " · " + maps[saved.map][0] + " · " + clock(saved.seconds) : "Todavía no hay una partida guardada."}</p></div></div>
      ${saved && player.caudillo ? '<button class="primary" id="cloud-load">Cargar partida</button>' : ""}
      ${canSave() ? '<button id="cloud-save">' + icon(CloudUpload, 19) + "Guardar en la nube</button>" : ""}
      ${locked() ? '<button class="primary" id="to-setup">Volver al juego</button>' : ""}
      <button id="logout">${icon(LogOut, 19)}Cerrar sesión</button>
      <div class="links"><button id="reload-player">${icon(RefreshCw, 14)} Actualizar</button><button id="remove-player">Eliminar cuenta</button></div>
    `,
    );
    $("#player-name").textContent = player.user;
    if (locked()) $("#to-setup").onclick = lobby;
    if ($("#cloud-load")) $("#cloud-load").onclick = load;
    if ($("#cloud-save")) $("#cloud-save").onclick = save;
    $("#reload-player").onclick = () =>
      run(async () => {
        await request("session");
        profile();
      });
    $("#remove-player").onclick = () => form("delete");
    $("#logout").onclick = () =>
      confirm(
        "Cerrar sesión",
        "Vas a tener que iniciar sesión de nuevo. Los cambios sin guardar se perderán.",
        "Cerrar sesión",
        async () => {
          await request("logout", { name: player.user });
          location.reload();
          notice("Sesión cerrada");
        },
      );
  }
  badge.onclick = profile;
  setPlayer(null);
  return {
    async init() {
      try {
        await request("session");
        if (player) lobby();
        else form();
      } catch (err) {
        form();
        message(err.message);
      }
    },
    profile,
    load,
    get player() {
      return player;
    },
    saveCaudillo: (caudillo, caudilloRevision, done) =>
      run(async () => {
        await request("caudillo", {
          name: player.user,
          caudillo,
          caudilloRevision,
        });
        done();
      }),
    engine: () => request("engine", { name: player.user }),
    world: (order) => request("mundo", { name: player.user, order }, false),
    metrics: () => request("metricas", { name: player.user }, false),
    /** Leaves a sample of how the game runs. Nobody waits for the answer. */
    pulse(sample) {
      if (!player) return;
      fetch("/api/dominios/pulso", {
        method: "POST",
        credentials: "same-origin",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: player.user, pulse: sample }),
      }).catch(() => {});
    },
    async check() {
      if (busy || !player) return;
      const user = player.user;
      try {
        const result = await request("session", {}, false);
        if (result.user !== user) location.reload();
      } catch {
        notice("Sin conexión. No se pudo comprobar la sesión.");
      }
    },
    get busy() {
      return busy;
    },
    render() {
      return (
        '<button id="account-menu">' +
        icon(CircleUserRound, 21) +
        (player ? "Mi cuenta" : "Entrar o crear cuenta") +
        "</button>"
      );
    },
    bind() {
      const button = $("#account-menu");
      if (button) button.onclick = () => profile();
    },
  };
}
