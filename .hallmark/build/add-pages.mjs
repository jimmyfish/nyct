// Add a repository, a proposal: drop folders on the window, or Open folder (⌘O). One folder opens one dialog: what
// nyct calls it, which colour its tab and tile take, who commits there. It shows on every add, a known repository too.
// Several folders open ypacapy's Import from clipboard list (ImportModal.tsx): every repository ticked, added as it is,
// or the pencil opens the form as ypacapy's Review: "2 of 2", "Review <next> next" and "Back to the list".
// A subfolder adds the repository it sits in; a submodule asks: itself, or the repository it sits in.
// The repositories are the recorded demo ones (home-pages.mjs); the identity is the demo commit's author (settings.mjs).
import * as D from "./data.mjs";
import { REPOS as R, shot } from "./home-pages.mjs";
import { doc, strip, ic, esc, dir } from "./kit.mjs";

const ME = D.byHash.get(D.snap.head.hash);
// ypacapy's connection colours (src/lib/connColors.ts), in its order: the same eight --proj-N tokens nyct already has
const COLOURS = [[5, "Turquoise"], [2, "Emerald"], [7, "Sunflower"], [3, "Carrot"], [6, "Alizarin"], [1, "River"], [8, "Asphalt"], [4, "Amethyst"]];
const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];
const tint = (n) => `--fg: var(--proj-${n}-fg); --bg: var(--proj-${n}-bg)`;
// Home before the add: ledger-api is the one not on it yet
const HOME = [R.platform, R.mailer, R.cart];
const NEW = R.ledger, SUB = R["ui-kit"], PARENT = R.platform;
// the tile's mark, the same on Home, the strip and here: a submodule the tree-structure mark; every top-level repository the
// logo of its main remote's host (lib/host.ts), the folder mark when the host is unknown (home-pages.mjs REPOS.icon)
const mark = (r) => r.icon;
// a folder that is not a repository, the one made-up path on these screens
const NOTES = "~/work/notes";

// ---------- Home B as it stands, with whatever lies over it ----------
const tile = (r) => `<li><a class="hl-tile" href="${r.href}" style="${tint(r.tile)}">
          <span class="hl-top"><span class="proj-tile">${ic(r.icon)}</span></span>
          <span class="hl-name">${esc(r.name)}</span>
          <span class="hl-branch">${ic("git-branch")}<span>${esc(r.branch)}</span></span>
          <span class="hl-where">in ${esc(dir(r.root))}</span>
        </a></li>`;
const home = ({ screen, over = "" }) => doc({ title: "Add a repository, nyct", screen, body: `${strip("first")}
<main class="home hl">
  <div class="hl-col">
    <header class="hl-head">
      <h1 id="hl-h">Where to?</h1>
      <div class="hl-bar">
        <label class="hl-search">${ic("search")}<input type="search" placeholder="Find a repository" aria-label="Find a repository" autocomplete="off" spellcheck="false" data-home-filter></label>
        <button type="button" class="btn btn--primary">${ic("folder-open")}Open folder<kbd>⌘O</kbd></button>
      </div>
    </header>
    <ul class="hl-grid" aria-labelledby="hl-h">
      ${HOME.map(tile).join("\n      ")}
    </ul>
  </div>
</main>
${over}` });

// ---------- the drop: the whole window below the strip takes it, Home or a repository ----------
const drop = ({ tone, icon, colour, title, line }) => `<div class="ar-drop" role="status"${tone ? ` data-tone="${tone}"` : ""}>
  <div class="ar-drop-in">
    <span class="proj-tile ar-drop-tile"${colour ? ` style="${tint(colour)}"` : ""}>${ic(icon)}</span>
    <strong>${title}</strong>
    <span>${line}</span>
  </div>
</div>`;

// ---------- one folder: ypacapy's connection form (ConnectModal.tsx), cut to what a repository needs ----------
// what the drop found, as ypacapy's "Filled from the clipboard" note (ConnImportNote.tsx)
const found = (text) => `<div class="ar-note">${ic("circle-check")}<p><strong>Found in the drop.</strong> ${text}</p></div>`;

// the colour: ypacapy's ColorPicker, a field showing the tile and its name over a menu of all eight
const colourPicker = (id, picked, icon) => {
  const name = COLOURS.find(([n]) => n === picked)[1];
  return `<span class="ar-pick" data-menu-host>
          <button type="button" class="field ar-pick-btn" id="${id}-c" aria-haspopup="menu" aria-expanded="false" data-menu="${id}-colour" data-ar-pick><span class="proj-tile proj-tile--sm" style="${tint(picked)}">${ic(icon)}</span><span class="ar-pick-name">${name}</span>${ic("chevron-down", "ar-chev")}</button>
          <div class="menu ar-pick-menu" id="menu-${id}-colour" role="menu" hidden>
            ${COLOURS.map(([n, c]) => `<button type="button" role="menuitemradio" aria-checked="${n === picked}" data-ar-colour="${n}"><span class="proj-tile proj-tile--sm" style="${tint(n)}">${ic(icon)}</span>${c}</button>`).join("\n            ")}
          </div>
        </span>`;
};

export function addDialog({ id = "ar", r = NEW, known = false, own = false, alias = "", sub = false, note = "", review = null, edit = false } = {}) {
  const title = edit ? `Edit ${esc(r.name)}` : review ? `Review ${esc(r.name)}` : known ? `Open ${esc(r.name)}` : `Add ${esc(r.name)}`;
  const line = review ? `Repository ${review.n} of ${review.of} from the drop. Nothing is added here: your changes go back to the list, and Add there adds them.`
    : known ? "Already on Home. What you change here applies to its tab and its tile." : `${esc(r.root)}, on ${esc(r.branch)}`;
  const foot = edit
    ? `<button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn--primary" data-close>${ic("check")}Save</button>`
    : review
    ? `${review.next ? `<button type="button" class="btn" data-close>Review ${esc(review.next)} next</button>` : ""}<button type="button" class="btn btn--primary" data-close>${ic("chevron-left")}Back to the list</button>`
    : `<button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn--primary" data-close>${ic("folder-open")}${known ? "Save and open" : "Add and open"}</button>`;
  return `<div class="backdrop" id="${id}" hidden>
  <div class="dialog ask ar" role="dialog" aria-modal="true" aria-labelledby="${id}-h" style="${tint(r.tile)}" data-ar>
    <header class="ask-head"><span class="proj-tile ar-badge">${ic(mark(r))}</span><div><h3 id="${id}-h">${title}</h3><p>${line}</p></div></header>
    ${note ? found(note) : ""}
    <div class="ar-id-panel">
      <div class="ar-f"><label for="${id}-n">Name</label><input class="field" id="${id}-n" value="${esc(alias || r.name)}" placeholder="${esc(r.name)}" spellcheck="false" autocomplete="off"></div>
      <div class="ar-f"><label for="${id}-c">Colour</label>${colourPicker(id, r.tile, mark(r))}</div>
    </div>
    <div class="ar-form">
      <span class="ar-l">Commit as</span>
      <div class="ar-c"><span class="seg seg--lg" role="group" aria-label="Commit as"><button type="button" aria-pressed="${!own}" data-ar-own="0">Your global identity</button><button type="button" aria-pressed="${own}" data-ar-own="1">Its own</button></span><span class="ar-help" data-ar-global${own ? " hidden" : ""}>${esc(ME.author)}, ${esc(ME.email)}, from your global git config</span></div>
      <label class="ar-l" for="${id}-un" data-ar-id${own ? "" : " hidden"}>Name</label>
      <div class="ar-c" data-ar-id${own ? "" : " hidden"}><input class="field" id="${id}-un" value="${esc(ME.author)}" spellcheck="false" autocomplete="off"></div>
      <label class="ar-l" for="${id}-ue" data-ar-id${own ? "" : " hidden"}>Email</label>
      <div class="ar-c" data-ar-id${own ? "" : " hidden"}><input class="field" id="${id}-ue" type="email" value="${esc(ME.email)}" spellcheck="false" autocomplete="off"><span class="ar-help">Written to ${esc(r.name)}’s own <code>.git/config</code> as <code>user.name</code> and <code>user.email</code>, so the terminal uses them there too.</span></div>
    </div>
    <footer class="ask-act">${foot}</footer>
  </div>
</div>`;
}

// ---------- a submodule dropped or picked: asked first, before the form ----------
function subAsk({ id = "ar-sub" } = {}) {
  const opt = (x, checked, title, line) => `<label class="ar-opt"><input type="radio" name="${id}-which"${checked ? " checked" : ""}><span class="proj-tile" style="${tint(x.tile)}">${ic(mark(x))}</span><span class="ar-opt-text"><strong>${title}</strong><span>${line}</span></span></label>`;
  return `<div class="backdrop" id="${id}" hidden>
  <div class="dialog ask ar" role="dialog" aria-modal="true" aria-labelledby="${id}-h">
    <header class="ask-head"><span class="ask-badge">${ic("tree-structure")}</span><div><h3 id="${id}-h">${esc(SUB.name)} is a submodule of ${esc(PARENT.name)}</h3><p>Add just ${esc(SUB.name)}, or ${esc(PARENT.name)}, the repository it sits in?</p></div></header>
    <fieldset class="ar-which"><legend class="visually-hidden">What to add</legend>
      ${opt(SUB, true, `Just ${esc(SUB.name)}`, `${esc(SUB.root)}. Its own tab, grouped with ${esc(PARENT.name)}’s when both are open`)}
      ${opt(PARENT, false, esc(PARENT.name), `${esc(PARENT.root)}. ${esc(SUB.name)} and its other submodules show under its Submodules`)}
    </fieldset>
    <footer class="ask-act"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn--primary" data-close>Continue</button></footer>
  </div>
</div>`;
}

// ---------- several folders: ypacapy's Import from clipboard list (ImportModal.tsx) ----------
// every repository found, ticked to start; add them as they are, or review one with the pencil
const ROWS = [
  { r: SUB, kind: `Submodule of ${PARENT.name}` },
  { r: NEW, kind: "Repository" },
];
function listDialog({ id = "ar-list" } = {}) {
  const n = ROWS.length;
  const row = (x, i) => {
    const rid = `${id}-${i}`;
    return `<li class="ar-item">
        <input type="checkbox" class="ar-check" id="${rid}" checked aria-describedby="${rid}-w">
        <span class="proj-tile ar-item-tile" style="${tint(x.r.tile)}">${ic(mark(x.r))}</span>
        <div class="ar-item-main">
          <label class="ar-item-name" for="${rid}">${esc(x.r.name)}<span class="ar-item-kind">${esc(x.kind)}</span></label>
          <code class="ar-item-where" id="${rid}-w">${esc(x.r.root)}</code>
          <span class="ar-item-meta">${ic("git-branch")}${esc(x.r.branch)}</span>
          ${x.r === SUB ? `<span class="ar-item-meta ar-item-ask">${ic("tree-structure")}A submodule of ${esc(PARENT.name)}. Add <span class="seg ar-seg" role="group" aria-label="What to add for ${esc(SUB.name)}"><button type="button" aria-pressed="true">just ${esc(SUB.name)}</button><button type="button" aria-pressed="false">${esc(PARENT.name)}</button></span></span>` : ""}
          <span class="ar-item-meta">Commits as ${esc(ME.author)}, your global identity</span>
        </div>
        <button type="button" class="icon-btn ar-review" aria-label="Review and edit ${esc(x.r.name)}" title="Review and edit" data-open="ar-review">${ic("file-pen-line")}</button>
      </li>`;
  };
  return `<div class="backdrop" id="${id}" hidden>
  <div class="dialog ask ar ar--list" role="dialog" aria-modal="true" aria-labelledby="${id}-h">
    <header class="ask-head"><span class="ask-badge">${ic("folder-plus")}</span><div><h3 id="${id}-h">${WORDS[n]} repositories in the drop</h3><p>From 3 folders, ${n} with a repository. Tick the ones to add.</p></div></header>
    <ul class="ar-items" aria-labelledby="${id}-h">
      ${ROWS.map(row).join("\n      ")}
    </ul>
    <p class="ar-left">${ic("circle-alert")}<span>notes is left out: no Git repository in it, or in any folder above it.</span></p>
    <footer class="ask-act"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn--primary" data-close>${ic("plus")}Add ${n} repositories</button></footer>
  </div>
</div>`;
}

const withOpen = (html, id) => html.replace("<body", `<body data-open-on-load="${id}"`);
const withDialog = (screen, dlg, id) => withOpen(home({ screen }).replace("</body>", `${dlg}\n</body>`), id);

// ---------- the proposal ----------
// the states as flows, each in the order a user meets them
const FLOWS = [
  ["One folder", "Dropped, or picked with Open folder.", [
    ["home-add-drop", "1. Dragging ledger-api over", "The window says what lands before you let go: its name and where it is."],
    ["home-add", "2. Add ledger-api", "ypacapy’s form, cut to a repository: name, colour, who commits there."],
    ["home-add-own", "Its own identity", "A work email for one repository, written to its own git config."],
    ["home-add-known", "Already on Home", "The same form, filled in. Open folder or a drop of platform again."],
  ]],
  ["One submodule", "ui-kit, a submodule of platform, dragged alone or picked with Open folder.", [
    ["home-add-sub-drop", "1. Dragging ui-kit over", "Says it is a submodule of platform before you let go."],
    ["home-add-sub-ask", "2. Which one?", "Asked first: just ui-kit, or platform, the repository it sits in."],
    ["home-add-sub", "3. Add ui-kit", "Then the form, for the one picked."],
  ]],
  ["A folder inside a repository", "src, inside ledger-api.", [
    ["home-add-inside", "1. Dragging src over", "src is in ledger-api, so ledger-api is what gets added."],
    ["home-add-inside-form", "2. Add ledger-api", "The form says why it is ledger-api."],
  ]],
  ["Several folders", "ypacapy’s Import from clipboard list, then its Review.", [
    ["home-add-many", "1. Three folders dropped", "Every repository ticked. Add them as they are, or the pencil reviews one. A submodule’s row asks the same question."],
    ["home-add-review", "2. Reviewing 1 of 2", "The form, over the list: Review ledger-api next, or Back to the list."],
  ]],
  ["Not a repository", "", [
    ["home-add-not-repo", "Dragging notes over", "Said while dragging, so nothing opens that cannot."],
  ]],
];

function proposal() {
  const item = (icon, t, d) => `<li>${ic(icon)}<strong>${t}</strong>${d}</li>`;
  const body = `<main class="home prop">
  <div class="prop-col">
    <header class="prop-head">
      <h1>Add a repository</h1>
      <p>Drop folders on the window, or Open folder. Name it, colour it, say who commits there.</p>
    </header>

${FLOWS.map(([h, line, list], i) => `    <section class="prop-sec" aria-labelledby="flow-${i}">
      <h2 id="flow-${i}">${esc(h)}</h2>${line ? `\n      <p class="prop-note">${esc(line)}</p>` : ""}
      <div class="prop-shots">
      ${list.map((x) => shot(x)).join("\n      ")}
      </div>
    </section>`).join("\n\n")}

    <section class="prop-sec prop-two" aria-label="What a drop adds">
      <div>
        <h2>What a drop adds</h2>
        <ul class="prop-list" data-tone="kept">
          ${item("folder-git-2", "A repository’s folder", "That repository.")}
          ${item("folder", "A folder inside one", "The repository it sits in, as git finds it from there.")}
          ${item("tree-structure", "A submodule", "Asked first, dropped or picked: just the submodule, or the repository it sits in. In the list, on its row.")}
          ${item("circle-alert", "Anything else", "Nothing. Said while dragging, and a row that cannot be ticked in the list.")}
        </ul>
      </div>
      <div>
        <h2>Taken from ypacapy and voidHTTP</h2>
        <ul class="prop-list" data-tone="kept">
          ${item("check", "The list", "Import from clipboard: every row ticked, a pencil to review one.")}
          ${item("check", "Review", "The connection form: “n of N”, Review the next one, Back to the list.")}
          ${item("check", "The colours", "connColors.ts and its ColorPicker: the eight --proj-N tokens nyct has today.")}
          ${item("check", "Identity here", "nyct’s own Settings switch, and its identity commands.")}
          ${item("logo-github", "Host logos everywhere", "Every top-level repository shows its host’s logo on Home, its tab and here; a submodule the tree-structure mark.")}
          ${item("plugs-connected", "A superproject on no known host", "Its tile is the plugs-connected mark; any other repository on no known host keeps the folder.")}
        </ul>
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="layer-h">
      <h2 id="layer-h">New in the data layer</h2>
      <div class="prop-contracts prop-contracts--one">
        <pre class="prop-code"><code>tauri.conf.json   dragDropEnabled: true   // the webview hands over the paths
getCurrentWebview().onDragDropEvent        // enter (paths), over, drop, leave
repo_probe(paths) -&gt; Vec&lt;Probe&gt;            // on enter
  path: String
  root: Option&lt;String&gt;     // rev-parse --show-toplevel from the path; None: no repository
  remote: Option&lt;String&gt;   // the main remote's URL: hostLogo() picks the tile's mark, as the strip does
  parent: Option&lt;String&gt;   // the superproject's root, when root is a submodule
  branch: Option&lt;String&gt;
workspace.recent[]: { root, name, at, alias?: String, colour?: 1..8 }
identity_get(Some(root)) / identity_set(Some(root), …) / identity_unset_repo(root)   // exist today</code></pre>
      </div>
    </section>
  </div>
</main>`;
  return doc({ title: "Add a repository proposal, nyct", screen: "home-add-proposal", body });
}

const REVIEW = { id: "ar-review", r: SUB, note: `${esc(SUB.name)}, a submodule of ${esc(PARENT.name)}, on ${esc(SUB.branch)}.`, review: { n: 1, of: 2, next: NEW.name } };

export { mark, tint, ME };
export const addPages = () => [
  { file: "home-add-proposal.html", html: proposal() },
  { file: "home-add.html", html: withDialog("home-add", addDialog(), "ar") },
  { file: "home-add-drop.html", html: home({ screen: "home-add-drop", over: drop({ icon: "folder-plus", colour: NEW.tile, title: `Drop to add ${esc(NEW.name)}`, line: esc(NEW.root) }) }) },
  { file: "home-add-inside.html", html: home({ screen: "home-add-inside", over: drop({ icon: "folder-plus", colour: NEW.tile, title: `Drop to add ${esc(NEW.name)}`, line: `${esc(NEW.root)}/src is inside it` }) }) },
  { file: "home-add-inside-form.html", html: withDialog("home-add-inside-form", addDialog({ note: `<code>src</code> is a folder inside ${esc(NEW.name)}, so ${esc(NEW.name)} is what gets added.` }), "ar") },
  { file: "home-add-sub-drop.html", html: home({ screen: "home-add-sub-drop", over: drop({ icon: "tree-structure", colour: SUB.tile, title: `Drop to add ${esc(SUB.name)}`, line: `${esc(SUB.root)}, a submodule of ${esc(PARENT.name)}. Next: just ${esc(SUB.name)}, or ${esc(PARENT.name)}?` }) }) },
  { file: "home-add-sub-ask.html", html: withDialog("home-add-sub-ask", subAsk(), "ar-sub") },
  { file: "home-add-sub.html", html: withDialog("home-add-sub", addDialog({ r: SUB, note: `${esc(SUB.name)}, a submodule of ${esc(PARENT.name)}, on ${esc(SUB.branch)}.` }), "ar") },
  { file: "home-add-own.html", html: withDialog("home-add-own", addDialog({ own: true }), "ar") },
  { file: "home-add-known.html", html: withDialog("home-add-known", addDialog({ r: PARENT, known: true, alias: "Shop platform" }), "ar") },
  { file: "home-add-many.html", html: withDialog("home-add-many", `${listDialog()}\n${addDialog(REVIEW)}`, "ar-list") },
  { file: "home-add-review.html", html: withDialog("home-add-review", addDialog(REVIEW), "ar-review") },
  { file: "home-add-not-repo.html", html: home({ screen: "home-add-not-repo", over: drop({ tone: "warn", icon: "circle-alert", title: "notes has no Git repository in it", line: "Drop a repository’s folder, or any folder inside one." }) }) },
];
