// The app icon in the nyct preview: Diff slip, approved by the owner on 2026-12-13 and drawn from src-tauri/icons/icon.svg, drawn as SVG at 1024 and shown big and at
// Dock, Finder and menu sizes on light and dark. Colours come from icons.css through classes, so this file names no colour.
import { doc, strip, esc, ic } from "./kit.mjs";
import { LOGO_NAMES } from "./logo-icons.mjs";

let uid = 0;
// the macOS tile: 824 on a 1024 grid, 100 in from each edge
const TILE = `x="100" y="100" width="824" height="824" rx="185"`;
const grad = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" class="${a}"/><stop offset="1" class="${b}"/></linearGradient>`;
const bar = (cls, x, y, w, h = 26) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}"/>`;

// Diff slip: a page of code where the removed line slides out one side and the added line slides in the other
function diffSlip(n) {
  const g = `ds-g${n}`;
  return `<defs>${grad(g, "s-navy-1", "s-navy-2")}</defs>
<rect ${TILE} fill="url(#${g})"/>
<rect class="ic-paper" x="300" y="210" width="424" height="604" rx="44"/>
${bar("ic-bar", 360, 284, 240)}${bar("ic-bar", 360, 340, 170)}
<g class="ic-lift">
  <rect class="ic-del" x="214" y="398" width="424" height="72" rx="20"/>
  <rect class="ic-on-band" x="250" y="429" width="34" height="10" rx="5"/>${bar("ic-on-band", 318, 421, 230)}
</g>
<g class="ic-lift">
  <rect class="ic-add" x="386" y="500" width="424" height="72" rx="20"/>
  <rect class="ic-on-band" x="422" y="531" width="34" height="10" rx="5"/><rect class="ic-on-band" x="434" y="519" width="10" height="34" rx="5"/>${bar("ic-on-band", 490, 523, 250)}
</g>
${bar("ic-bar", 360, 610, 210)}${bar("ic-bar", 360, 666, 140)}${bar("ic-bar", 360, 722, 230)}`;
}

const ICONS = [
  { key: "diff-slip", name: "Diff slip", draw: diffSlip,
    idea: "A page of code. The removed line slides out to the left, the added line slides in from the right.",
    why: "Changes: see exactly what changed before you commit it." },
];

const svg = (ic, px, label) => `<svg class="ip-icon" viewBox="0 0 1024 1024" width="${px}" height="${px}" role="img" aria-label="${esc(label)}">${ic.draw(++uid)}</svg>`;
const sizes = (ic) => [128, 64, 32, 16].map((px) => svg(ic, px, `${ic.name} at ${px} pixels`)).join("");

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
      <div class="ip-hero">${svg(ic, 256, `${ic.name}, the proposed app icon`)}</div>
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
        <p class="lead">Diff slip. The source is src-tauri/icons/icon.svg.</p>
      </div>
    </header>
    ${sets}
    ${logos()}
  </div>
</main>`;
  return doc({ title: "App icon, Diff slip, nyct", screen: "icons", body })
    .replace('<link rel="stylesheet" href="./preview.css">', '<link rel="stylesheet" href="./preview.css">\n<link rel="stylesheet" href="./icons.css">');
}

export const iconPages = () => [{ file: "icons.html", html: iconsPage() }];
