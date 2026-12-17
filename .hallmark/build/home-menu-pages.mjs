// Home's tile menu, a proposal: right-click a tile, or its ⋯ (shown on hover and focus), for the same menu. Edit…
// opens the add form as an edit (name, colour, who commits there); Remove from Home… asks, and leaves the folder on
// disk. A submodule's tile can open its superproject; a tile whose folder is gone can be pointed at where it went.
// The repositories are the recorded demo ones (home-pages.mjs). catalog's "folder not found" is the one made-up state.
import { REPOS as R, shot } from "./home-pages.mjs";
import { addDialog, mark, tint } from "./add-pages.mjs";
import { doc, strip, ic, esc, dir, ask } from "./kit.mjs";

const OP = { merge: "Merging" };
const GONE = { ...R.catalog, gone: true };
const LIST = [R.ledger, R.platform, R.mailer, R["ui-kit"], R.cart, GONE];
const isSub = (r) => r.icon === "tree-structure";

// a tile, its ⋯ beside it (a button cannot sit inside the tile's own button)
const tile = (r, open) => `<li class="hl-item${open ? " menu-open" : ""}" data-ctx="home"${isSub(r) ? " data-sub" : ""}${r.gone ? " data-gone" : ""}>
          <a class="hl-tile" href="${r.href}" style="${tint(r.tile)}">
            <span class="hl-top"><span class="proj-tile">${ic(mark(r))}</span>${r.op ? `<span class="hl-op">${ic("git-merge")}${OP.merge}</span>` : ""}</span>
            <span class="hl-name">${esc(r.name)}</span>
            ${r.gone ? `<span class="hl-branch"><span>Folder not found</span></span>` : `<span class="hl-branch">${ic("git-branch")}<span>${esc(r.branch)}</span></span>`}
            <span class="hl-where">in ${esc(dir(r.root))}</span>
          </a>
          <button type="button" class="icon-btn row-more hl-more" aria-label="More for ${esc(r.name)}" title="More" aria-haspopup="menu"${open ? ' aria-expanded="true"' : ""}>${ic("ellipsis")}</button>
        </li>`;

// the menu: the right-click one and the ⋯ one are the same; data-only and data-not follow the tile's flags (page.js)
const menu = ({ shown = null } = {}) => {
  const b = (icon, label, { only, not, open, danger, kbd } = {}) => `<button type="button" role="menuitem"${only ? ` data-only="${only}"` : ""}${not ? ` data-not="${not}"` : ""}${open ? ` data-open="${open}"` : ""}${danger ? ' class="danger"' : ""}${shown && ((only && !shown.has(only)) || (not && shown.has(not))) ? " hidden" : ""}>${ic(icon)}${label}${kbd ? `<kbd>${kbd}</kbd>` : ""}</button>`;
  return `<div class="menu ctx-menu" id="ctx-home" role="menu"${shown ? ` style="left: ${shown.x}px; top: ${shown.y}px"` : " hidden"}>
  ${b("folder-open", "Open", { not: "gone", kbd: "↩" })}
  ${b("tree-structure", `Open ${esc(R.platform.name)}`, { only: "sub" })}
  ${b("wrench", "Find the folder…", { only: "gone" })}
  <hr>
  ${b("file-pen-line", "Edit…", { open: "hm-edit" })}
  ${b("folder-open", "Show in Finder", { not: "gone" })}
  ${b("square-terminal", "Open in terminal", { not: "gone" })}
  ${b("copy", "Copy path")}
  <hr>
  ${b("x", "Remove from Home…", { open: "hm-remove", danger: true })}
</div>`;
};

const removeAsk = (r) => ask({ id: "hm-remove", tone: "danger", icon: "x", title: `Remove ${esc(r.name)} from Home?`, sub: "Only nyct forgets it. The folder stays on disk, with everything in it.",
  item: `${ic(mark(r))}<div><strong>${esc(r.root)}</strong><span>${esc(r.branch)}</span></div>`,
  rows: [["folder-git-2", "The folder and its repository stay as they are", "ok"], ["type", "Its name and colour here go"], ["x", "Its tab closes, if it is open"]],
  note: "Open folder, or a drop, brings it back.", cancel: "Keep it", go: "Remove from Home", goIcon: "x", danger: true });

const home = ({ screen, open = null, shown = null, extra = "" }) => doc({ title: "Home, nyct", screen, body: `${strip("home")}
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
      ${LIST.map((r) => tile(r, r === open)).join("\n      ")}
    </ul>
  </div>
</main>
${menu({ shown })}
${addDialog({ id: "hm-edit", r: R.ledger, edit: true })}
${removeAsk(R.ledger)}
${extra}` });

const withOpen = (html, id) => html.replace("<body", `<body data-open-on-load="${id}"`);
// where the menu sits in the 1280-wide stage: under a tile's ⋯, or at the pointer
const flags = (...f) => new Set(f);

const STATES = [
  ["home-menu", "⋯ on ledger-api", "Hover or focus shows the ⋯; it opens the same menu as a right-click."],
  ["home-menu-sub", "Right-click on mailer", "A submodule’s tile can open platform, the repository it sits in."],
  ["home-menu-gone", "A folder that is gone", "Find the folder… points nyct at where it went; its name and colour stay."],
  ["home-menu-edit", "Edit…", "The add form, as an edit: name, colour, who commits there. Save."],
  ["home-menu-remove", "Remove from Home…", "Asks. The folder stays on disk; Open folder or a drop brings it back."],
];

function proposal() {
  const item = (icon, t, d) => `<li>${ic(icon)}<strong>${t}</strong>${d}</li>`;
  const body = `<main class="home prop">
  <div class="prop-col">
    <header class="prop-head">
      <h1>Home’s tile menu</h1>
      <p>Right-click a tile, or its ⋯. Edit it, find it, or take it off Home.</p>
    </header>

    <section class="prop-sec" aria-labelledby="states-h">
      <h2 id="states-h">Five states, live</h2>
      <div class="prop-shots">
      ${STATES.map((x) => shot(x)).join("\n      ")}
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="items-h">
      <h2 id="items-h">The menu</h2>
      <ul class="prop-list" data-tone="kept">
        ${item("folder-open", "Open", "As a click or Enter. Not on a tile whose folder is gone.")}
        ${item("tree-structure", "Open platform", "A submodule’s tile only: its superproject, with the submodule picked under Submodules, as the tab’s Show in its superproject.")}
        ${item("wrench", "Find the folder…", "A gone folder only: pick where it went; nyct moves its name, colour and tab there.")}
        ${item("file-pen-line", "Edit…", "The add form: name, colour, Commit as. The tab and the tile change on Save.")}
        ${item("folder-open", "Show in Finder, Open in terminal, Copy path", "As the tab’s menu has them.")}
        ${item("x", "Remove from Home…", "Asks first. Takes it off the list and closes its tab; never touches the folder.")}
      </ul>
    </section>

    <section class="prop-sec" aria-labelledby="layer-h">
      <h2 id="layer-h">In the data layer</h2>
      <div class="prop-contracts prop-contracts--one">
        <pre class="prop-code"><code>forgetRepo(root)              // off workspace.recent, its tab closed; nothing on disk
editRepo(root)                // opens the add form as an edit (addFlow step "form", edit: true)
relocateRepo(root, newPath)   // a gone folder: probe newPath, move alias, colour and tab to its root
reveal / openTerminal / copy  // exist today</code></pre>
      </div>
    </section>
  </div>
</main>`;
  return doc({ title: "Home tile menu proposal, nyct", screen: "home-menu-proposal", body });
}

export const homeMenuPages = () => [
  { file: "home-menu-proposal.html", html: proposal() },
  // the ⋯ of the first tile: its menu opens under it (tile 1: x 100..358, the ⋯ at its bottom right)
  { file: "home-menu.html", html: home({ screen: "home-menu", open: R.ledger, shown: Object.assign(flags(), { x: 318, y: 488 }) }) },
  // a right-click on mailer, the third tile, at the pointer
  { file: "home-menu-sub.html", html: home({ screen: "home-menu-sub", open: R.mailer, shown: Object.assign(flags("sub"), { x: 760, y: 420 }) }) },
  // catalog, folder gone: second row, second tile
  { file: "home-menu-gone.html", html: home({ screen: "home-menu-gone", open: GONE, shown: Object.assign(flags("gone"), { x: 590, y: 690 }) }) },
  { file: "home-menu-edit.html", html: withOpen(home({ screen: "home-menu-edit" }), "hm-edit") },
  { file: "home-menu-remove.html", html: withOpen(home({ screen: "home-menu-remove" }), "hm-remove") },
];
