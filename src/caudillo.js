import { civs, skills } from "./game.js";
import { livery } from "./world.js";

const $ = (selector) => document.querySelector(selector);
const motifs = ["Sol", "Estrella", "Cóndor", "Lanzas"];
const symbols = [
  '<circle cy="-2" r="8"/>' +
    Array.from(
      { length: 12 },
      (_, i) =>
        `<path transform="translate(0 -2) rotate(${30 * i})" d="M-2 -10L0 -18 2 -10Z"/>`,
    ).join(""),
  '<path d="M0 -21L5 -8 19 -8 8 1 12 16 0 7 -12 16 -8 1 -19 -8 -5 -8Z"/>',
  '<path d="M0 -7L2 -12 8 -11 4 -8 4 -5 22 -14 18 -6 21 -7 13 0 5 1 9 10 0 15 -9 10 -5 1 -13 0 -21 -7 -18 -6 -22 -14Z"/>',
  [-38, 38]
    .map(
      (a) =>
        `<path transform="rotate(${a})" d="M0 -24L4 -11 1 -12 1 19 -1 19 -1 -12 -4 -11Z"/>`,
    )
    .join(""),
];
export function shield(faction, emblem) {
  const field = livery[faction].css,
    ink = faction === 0 || faction === 3 ? "#1d1a17" : "#efe7d6";
  return `<svg class="shield" viewBox="0 0 64 72" aria-hidden="true"><path d="M4 3H60V36Q60 56 32 70Q4 56 4 36Z" fill="${field}" stroke="#14110f" stroke-width="3"/><g fill="${ink}" transform="translate(32 33) scale(1.05)">${symbols[emblem]}</g></svg>`;
}

export function editLeader({ accounts, modal, tile, portrait, done }) {
  const existing = accounts.player.caudillo;
  const draft = existing
    ? { ...existing }
    : {
        first: "",
        last: "",
        story: "",
        portrait: 0,
        emblem: 0,
        skill: 1,
        faction: 2,
      };
  const revision = accounts.player.caudilloRevision;
  const choices = [2, 3, 4, 0, 1];
  function factions() {
    modal(
      "Elegí tu facción",
      "roster",
      `
      <div class="roster-grid">
        <div class="bands">${choices.map((i, n) => `<button data-band="${i}">${shield(i, [1, 0, 0, 2, 3][i])}<span>${civs[i][0]}<em>${civs[i][2]} · ${n < 3 ? "Federal" : "Unitaria"}</em></span></button>`).join("")}</div>
        <section id="allegiance" aria-live="polite"></section>
      </div>
      <footer><button id="leave-editor">${existing ? "Cancelar" : "Mi cuenta"}</button><button class="primary" id="to-leader">Continuar</button></footer>`,
    );
    function pick(i) {
      draft.faction = i;
      document.documentElement.style.setProperty("--divisa", livery[i].css);
      const [name, bonus, , leader, , unit, , building] = civs[i];
      document
        .querySelectorAll("[data-band]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", Number(b.dataset.band) === i),
        );
      $("#allegiance").innerHTML =
        `<h2>${leader}</h2><p>${name}, ${civs[i][2]}. ${bonus}</p><div class="specialties"><figure>${tile(civs[i][4], i)}<figcaption>${unit}</figcaption></figure><figure>${tile(civs[i][6], i)}<figcaption>${building}</figcaption></figure></div>`;
    }
    pick(draft.faction);
    document
      .querySelectorAll("[data-band]")
      .forEach((b) => (b.onclick = () => pick(Number(b.dataset.band))));
    $("#to-leader").onclick = identity;
    $("#leave-editor").onclick = existing ? done : accounts.profile;
  }
  function identity() {
    modal(
      existing ? "Editá tu caudillo" : "Creá tu caudillo",
      "roster",
      `
    <button id="back-bands" type="button">${civs[draft.faction][0]}. Cambiar facción</button>
    <form id="leader-form">
      <div class="roster-grid">
        <section>
          <div class="likeness"></div>
          <div class="faces">${Array.from({ length: 8 }, (_, n) => `<button type="button" aria-label="Retrato ${n + 1}" data-portrait="${n}">${portrait(n)}</button>`).join("")}</div>
        </section>
        <section>
          <div class="personal">${["Nombre", "Apellido"].map((label, i) => `<label>${label}<input required maxlength="28" autocomplete="off" name="${i ? "last" : "first"}" placeholder="${i ? "Sosa" : "Cruz"}"></label>`).join("")}</div>
          <label>Historia opcional<textarea rows="2" name="story" maxlength="280" placeholder="¿De dónde venís y por qué peleás?"></textarea></label>
          <label for="skill">Habilidad</label><select name="skill" id="skill">${skills
            .slice(1)
            .map(([skill], i) => `<option value="${i + 1}">${skill}</option>`)
            .join("")}</select>
          <div id="talent" aria-live="polite"></div>
          <div class="emblems">Escudo ${motifs.map((title, i) => `<button type="button" title="${title}" aria-label="${title}" data-emblem="${i}">${shield(draft.faction, i)}</button>`).join("")}</div>
        </section>
      </div>
      <div id="account-status" role="status"></div>
      <footer><button type="button" id="leave-editor">${existing ? "Cancelar" : "Mi cuenta"}</button><button class="primary" type="submit">${existing ? "Guardar cambios" : "Crear caudillo"}</button></footer>
    </form>`,
    );
    const form = $("#leader-form");
    for (const key of ["first", "last", "story", "skill"]) {
      const input = form.elements[key];
      input.value = draft[key];
      input.oninput = () => {
        draft[key] = key === "skill" ? Number(input.value) : input.value;
        $("#talent").textContent = skills[draft.skill][1];
      };
    }
    $("#talent").textContent = skills[draft.skill][1];
    function preview() {
      $(".likeness").innerHTML =
        portrait(draft.portrait) + shield(draft.faction, draft.emblem);
      for (const field of ["portrait", "emblem"]) {
        form.querySelectorAll("[data-" + field + "]").forEach((b) => {
          const choice = Number(b.dataset[field]);
          b.setAttribute("aria-pressed", choice === draft[field]);
          b.onclick = () => {
            draft[field] = choice;
            preview();
          };
        });
      }
    }
    preview();
    $("#back-bands").onclick = factions;
    $("#leave-editor").onclick = existing ? done : accounts.profile;
    form.onsubmit = (e) => {
      e.preventDefault();
      accounts.saveCaudillo(draft, revision, done);
    };
  }
  if (existing) identity();
  else factions();
}
