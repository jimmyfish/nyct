// The app icon in the nyct preview: the Circuit Butterfly, approved by the owner on 2026-12-14. It is the bitmap the app ships,
// src-tauri/icons/icon-source.png, which build.mjs copies in as app-icon.png; shown big and at Dock, Finder and menu sizes on light and dark.
import { doc, strip, esc, ic } from "./kit.mjs";
import { LOGO_NAMES } from "./logo-icons.mjs";

const ICONS = [
  { key: "circuit-butterfly", name: "Circuit Butterfly", src: "./app-icon.png",
    idea: "A butterfly in single strokes on pale blue. Its wing veins are branches, each ending in a commit node.",
    why: "Branches: every line in the repository runs out to a commit." },
];

const img = (ic, px, label) => `<img class="ip-icon" src="${ic.src}" width="${px}" height="${px}" alt="${esc(label)}">`;
const sizes = (ic) => [128, 64, 32, 16].map((px) => img(ic, px, `${ic.name} at ${px} pixels`)).join("");

// the hosts and tools, nyct's own drawings in Phosphor's duotone manner, at the sizes the UI uses them
const logoCell = (k) => `<li class="ip-logo">
          <span class="ip-logo-big">${ic(k)}</span>
          <span class="ip-logo-sizes">${ic(k, "ip-24")}${ic(k, "ip-20")}${ic(k)}</span>
          <span class="ip-logo-name">${esc(LOGO_NAMES[k])}</span>
        </li>`;
const logos = () => `<section class="ip-logos" aria-labelledby="ip-logos">
      <h2 id="ip-logos">Hosts and tools</h2>
      <p class="ip-why">Our own drawings in Phosphor's duotone manner: a 16-unit stroke on the 256 grid and one 0.2 fill. Shown at 64, 24, 20 and 16.</p>
      ${["light", "dark"].map((t) => `<ul class="ip-logo-grid ip-chip ip-chip--${t}" role="list">
        ${Object.keys(LOGO_NAMES).map(logoCell).join("\n        ")}
      </ul>`).join("\n      ")}
    </section>`;

function iconsPage() {
  const sets = ICONS.map((ic) => `<section class="ip-set" aria-labelledby="ip-${ic.key}">
      <div class="ip-hero">${img(ic, 256, `${ic.name}, the app icon`)}</div>
      <div class="ip-text">
        <h2 id="ip-${ic.key}">${esc(ic.name)}</h2>
        <p>${esc(ic.idea)}</p>
        <p class="ip-why">${esc(ic.why)}</p>
        <div class="ip-sizes">
          <div class="ip-chip ip-chip--light">${sizes(ic)}</div>
          <div class="ip-chip ip-chip--dark">${sizes(ic)}</div>
        </div>
      </div>
    </section>`).join("\n    ");
  const body = `${strip("first")}
<main class="home ip">
  <div class="home-inner ip-inner">
    <header class="home-head ip-head">
      <div>
        <h1>The app icon</h1>
        <p class="lead">Circuit Butterfly. The source is src-tauri/icons/icon-source.png.</p>
      </div>
    </header>
    ${sets}
    ${logos()}
  </div>
</main>`;
  return doc({ title: "App icon, Circuit Butterfly, nyct", screen: "icons", body })
    .replace('<link rel="stylesheet" href="./preview.css">', '<link rel="stylesheet" href="./preview.css">\n<link rel="stylesheet" href="./icons.css">');
}

export const iconPages = () => [{ file: "icons.html", html: iconsPage() }];
