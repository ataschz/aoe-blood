import {
  CircleUserRound,
  Cloud,
  CloudUpload,
  LogOut,
  RefreshCw,
  Copy,
} from "lucide";
import { civs, maps } from "./game.js";

const $ = (selector) => document.querySelector(selector);
const enabled = location.origin === "https://ataschz.me";

export function playerAccounts({
  modal,
  canSave,
  icon,
  clock,
  snapshot,
  restore,
  reset,
  notice,
}) {
  if (!enabled) return null;

  const badge = document.createElement("button");
  badge.id = "account";
  badge.className = "panel";
  badge.innerHTML = icon(CircleUserRound, 23) + "<span></span>";
  $("#controls").insertBefore(badge, $("#menu"));

  let player = null,
    busy = false;
  function setPlayer(data) {
    player = data?.user
      ? { user: data.user, saved: data.saved, revision: data.revision }
      : null;
    badge.querySelector("span").textContent = player?.user ?? "Cuenta";
    badge.dataset.tip = player
      ? "Perfil de " + player.user
      : "Iniciar sesión o crear cuenta";
    badge.setAttribute("aria-label", badge.dataset.tip);
    badge.classList.toggle("connected", !!player);
  }
  async function request(action, body = {}) {
    let response, result;
    try {
      response = await fetch("/api/dominios/" + action, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
      result = await response.json();
    } catch {
      throw new Error(
        "No se pudo conectar. Comprueba tu conexión y vuelve a intentarlo.",
      );
    }
    if (response.status === 401) {
      setPlayer(null);
      form();
    }
    if (!response.ok)
      throw new Error(result.error || "No se pudo completar la operación.");
    setPlayer(result);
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
      <p>${remove ? "Se eliminarán tu cuenta y tu partida en la nube. Esta acción es permanente." : recover ? "Introduce el código que guardaste al crear tu cuenta. Se cerrarán las sesiones anteriores." : "Guarda una partida y continúa en otro dispositivo. También puedes jugar como invitado."}</p>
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
          reset();
          notice("Cuenta eliminada");
          return;
        }
        if (result.recoveryCode) backup(result.recoveryCode);
        else profile();
      });
    };
  }
  function backup(code) {
    show(
      "Guarda tu código",
      `
      <p>Tu cuenta está lista. Guarda este código en un gestor de contraseñas. Solo se muestra una vez y lo necesitarás si olvidas tu contraseña.</p>
      <code id="recovery-key"></code>
      <button id="copy-code">${icon(Copy, 18)}Copiar código</button>
      <button class="primary" id="done">Ya lo he guardado</button>`,
    );
    $("#recovery-key").textContent = code;
    $("#copy-code").onclick = async () => {
      try {
        await navigator.clipboard.writeText(code);
        message("Código copiado");
      } catch {
        message("Selecciona y copia el código manualmente.");
      }
    };
    $("#done").onclick = profile;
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
        "Tu partida actual sustituirá a la que guardaste en la nube.",
        "Reemplazar",
        send,
      );
    else run(send);
  }
  function load() {
    confirm(
      "Cargar partida",
      "Se perderán los cambios sin guardar de la partida en pantalla.",
      "Cargar",
      async () => {
        const result = await request("load", { name: player.user });
        if (!result.save)
          throw new Error("La cuenta no tiene ninguna partida guardada.");
        restore(result.save);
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
      <div class="save-slot">${icon(Cloud, 24)}<div><small>Partida en la nube</small><p>${saved ? civs[saved.civ][0] + " · " + maps[saved.map][0] + " · " + clock(saved.seconds) : "Todavía no hay una partida guardada."}</p></div></div>
      ${saved ? '<button class="primary" id="cloud-load">Cargar partida</button>' : ""}
      ${canSave() ? '<button id="cloud-save">' + icon(CloudUpload, 19) + "Guardar en la nube</button>" : ""}
      <button id="logout">${icon(LogOut, 19)}Cerrar sesión</button>
      <div class="links"><button id="reload-player">${icon(RefreshCw, 14)} Actualizar</button><button id="remove-player">Eliminar cuenta</button></div>
    `,
    );
    $("#player-name").textContent = player.user;
    if (saved) $("#cloud-load").onclick = load;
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
        "Se iniciará una partida de invitado. Los cambios sin guardar se perderán.",
        "Cerrar sesión",
        async () => {
          await request("logout", { name: player.user });
          reset();
          notice("Sesión cerrada");
        },
      );
  }
  badge.onclick = profile;
  setPlayer(null);
  const ready = request("session").catch(() => {});
  badge.disabled = true;
  ready.finally(() => (badge.disabled = false));
  return {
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
      $("#account-menu").onclick = async () => {
        await ready;
        profile();
      };
    },
  };
}
