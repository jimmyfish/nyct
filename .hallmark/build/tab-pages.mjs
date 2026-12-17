// Tabs: a superproject and the submodules opened from it sit together as one group in the title strip,
// and a tab being moved shows where it lands. The body under the strip is the submodule page (mailer, in platform).
//
// The group, as Chrome draws its tab groups: the superproject's tab is the group's chip, filled in its colour; a line in
// that colour runs under the group's tabs, and the group's open tab is outlined in it, the outline curving into the
// line. Open, the superproject's own tab is a tab like the others, outlined. The superproject's tile is its host's logo (GitHub here, from its
// origin remote; the plugs-connected mark when the host is unknown). A submodule's tile is the tree-structure mark (the
// owner's pick, so it is never read as the rail's Worktrees mark). Inside its group a submodule needs no "in platform"; a submodule whose superproject is
// not open stands alone and keeps it.
//
// Moving: press a tab and drag. It lifts and follows the pointer, a dashed slot shows where it will land, and the
// tabs it passes slide aside. A superproject's tab carries its whole group; a submodule moves only among its group's
// submodules; nothing lands inside a group it is not part of. ⌥⇧← and ⌥⇧→ move the focused tab by the same rules.
//
// Collapsing: double-click the superproject's tab (the chip, or its own tab when open), or pick Collapse group from the
// right-click menu of any tab in the group. Its submodules' tabs fold away; if one of them was
// open, the superproject opens. Double-click again, or Expand group, to bring them back. A group collapsed by hand keeps
// it: open one of its tabs and it shows them while you are there, leave for any other tab and it folds again. A group
// never collapsed stays open when you leave it. With two or more groups, opening a tab of one folds the others, and
// they keep that fold.
//
// The strip works in place: a click opens a tab (the chip opens the superproject), × or a middle click closes one.
// Close the superproject and its submodules stand alone, each saying "in platform"; close a group's last submodule and
// the superproject is a plain tab again. The screen under the strip stays as it is. Reload to start over.
import * as D from "./data.mjs";
import { ic, esc } from "./kit.mjs";
import { subRepo, submodules } from "./pages.mjs";

const P = D.platform;
const TABS = {
  ledger: { name: D.repo.name, n: 2, icon: "logo-github" }, // every top-level repository: its host's logo
  platform: { name: P.name, n: 4, icon: "logo-github" }, // its host's logo, from its origin remote
  mailer: { name: "mailer", n: 5, icon: "tree-structure", sub: true },
  payments: { name: "payments", n: 1, icon: "tree-structure", sub: true },
  ops: { name: "ops-scripts", n: 3, icon: "folder-git-2" }, // no remote on a known host: the folder mark
  // a second superproject, for two groups side by side
  web: { name: "web", n: 6, icon: "logo-gitlab" },
  tokens: { name: "design-tokens", n: 7, icon: "tree-structure", sub: true, of: "web" },
  icons: { name: "icon-set", n: 8, icon: "tree-structure", sub: true, of: "web" },
};
let ACTIVE = "mailer";

// one repository tab. head: the superproject's tab in a group; alone: a submodule outside its group, which names its
// superproject; slot: the tab's landing place while it moves; ghost: the lifted copy that follows the pointer
function tab(id, { head = false, alone = false, slot = false, ghost = null, lifted = false, hidden = 0 } = {}) {
  const t = TABS[id];
  const label = t.sub ? `${t.name}, a submodule of ${t.of ? TABS[t.of].name : P.name}` : head ? `${t.name}. Double-click to ${hidden ? `show its ${hidden} submodules` : "collapse the group"}` : t.name;
  const tile = `<span class="proj-tile proj-tile--sm" style="--fg: var(--proj-${t.n}-fg); --bg: var(--proj-${t.n}-bg)">${ic(t.icon)}</span>`;
  const attrs = [
    head ? " data-head" : "",
    t.sub && !alone ? " data-sub" : "",
    head || (t.sub && !alone) ? " data-ingroup" : "",
    hidden ? " data-folded" : "",
    slot ? " data-tab-slot" : "",
    id === ACTIVE && !lifted ? ' aria-current="page"' : "",
  ].join("");
  return `<div class="ptab ptab--project${lifted ? " ptab-ghost ptab-ghost--static" : ""}" data-ctx="repo"${attrs}${lifted ? ` aria-hidden="true" style="--gx: ${ghost}px"` : ""}>
      <button type="button" class="ptab-main" title="${esc(label)}">${tile}<span class="ptab-name">${esc(t.name)}</span>${alone ? `<span class="ptab-parent">in ${esc(P.name)}</span>` : ""}</button>
      <button type="button" class="icon-btn ptab-close" aria-label="Close ${esc(t.name)}" title="Close">${ic("x")}</button>${slot && ghost !== null ? `\n      ${tab(id, { lifted: true, ghost })}` : ""}
    </div>`;
}

// the superproject's group. subs: the submodule ids in order; slot/ghost as for a tab, for the whole group;
// scope: a submodule of this group is moving, so the group shows the bounds it moves within
function group(subs, { head = "platform", slot = false, ghost = null, scope = false, lifted = false, subSlot = null, subGhost = null, collapsed = false } = {}) {
  const n = TABS[head].n, name = TABS[head].name;
  const inner = [tab(head, { head: true, hidden: collapsed ? subs.length : 0 }), ...subs.map((s) => tab(s, s === subSlot ? { slot: true, ghost: subGhost } : {}))].join("\n    ");
  const strip = lifted ? inner.replace(/ aria-current="page"/g, "") : inner;
  return `<div class="ptab-group${lifted ? " ptab-ghost ptab-ghost--static" : ""}" role="group" aria-label="${esc(name)} and ${subs.length} of its submodules" style="--fg: var(--proj-${n}-fg)${lifted ? `; --gx: ${ghost}px` : ""}"${slot ? " data-tab-slot" : ""}${scope ? " data-drag-scope" : ""}${collapsed ? " data-collapsed data-keep-folded" : ""}${lifted ? ' aria-hidden="true"' : ""}>
    ${strip}${slot && ghost !== null && !lifted ? `\n    ${group(subs, { head, lifted: true, ghost })}` : ""}
  </div>`;
}

function bar(units, { drag = "" } = {}) {
  return `<div class="app-strip" data-tauri-drag-region>
  <nav class="ptabs" aria-label="Repositories" data-tab-row${drag ? ` data-drag="${drag}"` : ""}>
    <a class="ptab" href="./home.html">${ic("house")}<span class="ptab-name">Home</span></a>
    <span class="ptab-sep" aria-hidden="true"></span>
    ${units.join("\n    ")}
  </nav>
  <div class="strip-end"><button type="button" class="icon-btn strip-settings" title="Settings  ⌘," aria-label="Settings" data-open="settings">${ic("settings")}</button></div>
</div>`;
}

const SUBS = ["mailer", "payments"];
const page = (screen, strip) => ({ file: `${screen}.html`, html: subRepo({ screen, bar: strip }) });
// platform's own tab open: the body is its Submodules screen
const headPage = (screen = "tabs-head", opts = {}) => {
  ACTIVE = "platform";
  const html = submodules({ screen, bar: bar([tab("ledger"), group(SUBS, opts), tab("ops")]) });
  ACTIVE = "mailer";
  return { file: `${screen}.html`, html };
};

export const tabPages = () => [
  // at rest: platform, then the two submodules opened from it, one group
  page("tabs", bar([tab("ledger"), group(SUBS), tab("ops")])),
  headPage(),
  // collapsed from mailer's tab: the submodules fold into platform, which opens, its count saying 2 are hidden
  headPage("tabs-collapsed", { collapsed: true }),
  // two groups: mailer's is focused, so web's is collapsed; open a tab of web's and platform's collapses
  page("tabs-two", bar([tab("ledger"), group(SUBS), group(["tokens", "icons"], { head: "web", collapsed: true }), tab("ops")])),
  // platform closed: mailer stands alone and says where it comes from
  page("tabs-alone", bar([tab("ledger"), tab("mailer", { alone: true }), tab("ops")])),
  // ledger-api dragged right past the group: its slot is after the group, never inside it
  page("tabs-drag", bar([group(SUBS), tab("ledger", { slot: true, ghost: -26 }), tab("ops")], { drag: "tab" })),
  // platform's tab dragged left: the whole group lifts, its slot before ledger-api
  page("tabs-drag-group", bar([group(SUBS, { slot: true, ghost: 22 }), tab("ledger"), tab("ops")], { drag: "tab" })),
  // payments dragged left: it stops at platform's tab, the rest of the row is out of reach
  page("tabs-drag-sub", bar([tab("ledger"), group(["payments", "mailer"], { scope: true, subSlot: "payments", subGhost: 14 }), tab("ops")], { drag: "sub" })),
];
