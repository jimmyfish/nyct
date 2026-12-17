// Build-time helpers for the nyct preview: the Phosphor sprite, the app shell in the ypacapy and voidHTTP kit
// (title strip, rail, sidebar, tabs bar, the commit line), diffs, the asks and the command log. Runs in node.
import fs from "node:fs";
import { parseDiff, highlight, extOf, stats } from "./diff-html.mjs";
import * as D from "./data.mjs";
import { settingsDialog } from "./settings.mjs";
import { LOGOS } from "./logo-icons.mjs";

export { highlight, extOf };

// ---------- icons: Phosphor duotone, customised as in ypacapy (phosphor-data.json) ----------
// Icons: Phosphor 2.1.1 duotone (MIT), customised the way ypacapy draws them (its own x, plus and check, its
// recentring), vendored in phosphor-data.json. "from" there says where each drawing came from: ypacapy's
// src/components/phosphor.ts, voidHTTP's Phosphor map, or @phosphor-icons/core for the git names neither app draws.
// the hosts and tools (logo-github and the rest) are nyct's own drawings in the same manner, in logo-icons.mjs
const PH = { ...JSON.parse(fs.readFileSync(new URL("./phosphor-data.json", import.meta.url), "utf8")).icons, ...LOGOS };
const ICONS = ["house", "x", "plus", "search", "settings", "chevron-down", "chevron-right", "chevron-left", "chevron-up", "ellipsis", "check",
  "file-diff", "history", "git-branch", "git-commit-horizontal", "git-merge", "git-compare", "archive", "archive-restore", "square-terminal",
  "arrow-up", "arrow-down", "cloud-download", "cloud", "undo-2", "rotate-ccw", "folder-git-2", "folder-open", "folder", "tag", "copy", "trash-2",
  "triangle-alert", "circle-check", "circle-x", "circle-alert", "panel-left-close", "panel-left-open", "chevrons-down-up", "chevrons-up-down", "columns-2", "rows-3", "external-link", "text", "file-pen-line",
  "git-branch-plus", "refresh-cw", "eye", "circle-dot", "list-checks", "download", "settings-2", "id-card", "type", "arrow-up-down", "key-round", "wrench", "hard-drive", "circle-arrow-down", "link", "eye-off", "info", "code", "wrap-text", "folder-plus", "lock", "workflow", "tree-structure", "plugs-connected", "broom",
  "logo-github", "logo-bitbucket", "logo-gitlab", "logo-gitea", "logo-mercurial", "logo-sapling", "logo-subversion",
  "logo-codeberg", "logo-azure-repos", "logo-aws-codecommit", "logo-sourceforge", "logo-rhodecode"];
export const SPRITE = `<!-- icons: Phosphor Icons 2.1.1 duotone (MIT, phosphoricons.com), customised as in ypacapy -->
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
${ICONS.map((n) => { if (!PH[n]) throw new Error(`no drawing for ${n}`); return `  <symbol id="i-${n}" viewBox="0 0 256 256"><g fill="none" stroke="none">${PH[n]}</g></symbol>`; }).join("\n")}
</svg>`;
export const ic = (n, cls = "") => { if (!ICONS.includes(n)) throw new Error(`icon ${n} not in the sprite`); return `<svg aria-hidden="true" class="ico${cls ? " " + cls : ""}"><use href="#i-${n}"/></svg>`; };

// ---------- text helpers ----------
export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const MINUS = "−";
export const short = (h) => (h || "").slice(0, 7);
export const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const pad = (n) => String(n).padStart(2, "0");
export function when(ts) {
  const d = new Date(ts * 1000), now = new Date(D.NOW * 1000), s = D.NOW - ts;
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))} min ago`;
  if (d.toDateString() === now.toDateString()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "yesterday";
  if (s < 6 * 86400) return DAYS[d.getDay()];
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
export function dayGroup(ts) {
  const d = new Date(ts * 1000), now = new Date(D.NOW * 1000), s = D.NOW - ts;
  if (d.toDateString() === now.toDateString()) return "Today";
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  if (s < 6 * 86400) return "This week";
  return "Earlier";
}
export const full = (ts) => { const d = new Date(ts * 1000); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const iso = (ts) => new Date(ts * 1000).toISOString();
export const base = (p) => p.slice(p.lastIndexOf("/") + 1);
export const dir = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");

// Slash-separated names as a tree, the way the sidebars draw files and branches: folders first, then what they hold,
// each by name. A folder that holds only one folder joins it into one row ("src/export"), so deep paths stay short.
// Each entry: { folder, name, path (the folder's own path, or the leaf's folder), depth, count, item }.
export function pathTree(items, key = (x) => x.path) {
  const node = () => ({ dirs: new Map(), leaves: [] });
  const root = node();
  for (const it of items) {
    const parts = key(it).split("/");
    let n = root;
    for (const p of parts.slice(0, -1)) { if (!n.dirs.has(p)) n.dirs.set(p, node()); n = n.dirs.get(p); }
    n.leaves.push(it);
  }
  const count = (n) => n.leaves.length + [...n.dirs.values()].reduce((a, d) => a + count(d), 0);
  const walk = (n, prefix, depth, out) => {
    for (const [name, first] of [...n.dirs].sort(([a], [b]) => a.localeCompare(b))) {
      let label = name, path = prefix ? `${prefix}/${name}` : name, d = first;
      while (!d.leaves.length && d.dirs.size === 1) { const [[k, v]] = [...d.dirs]; label += `/${k}`; path += `/${k}`; d = v; }
      out.push({ folder: true, name: label, path, in: prefix, depth, count: count(d) });
      walk(d, path, depth + 1, out);
    }
    for (const it of [...n.leaves].sort((a, b) => base(key(a)).localeCompare(base(key(b))))) out.push({ folder: false, name: base(key(it)), in: prefix, depth, item: it });
    return out;
  };
  return walk(root, "", 0, []);
}
// a folder's row: the caret turns while it is open (ypacapy's FolderRow), a click opens or closes it
export const folderRow = (e, { indent, check = "", ctx = "folder", icon = "folder" }) => `<div class="row row-dir-folder" data-ctx="${ctx}" data-folder="${esc(e.path)}" data-in="${esc(e.in)}" style="--indent:${indent}px">${check}<button type="button" class="row-main" aria-expanded="true">${ic("chevron-right", "caret")}${ic(icon, "folder")}<span class="name">${esc(e.name)}</span><span class="count" title="${e.count} inside">(${e.count})</span></button></div>`;

// git status letter, set like voidHTTP's method labels: coloured text, never a chip
export const WORD = { M: "Modified", A: "Added", D: "Deleted", N: "New, not tracked yet", R: "Renamed", U: "Changed on both sides" };
export const st = (l) => `<span class="st st-${l}" title="${WORD[l]}"><span aria-hidden="true">${l}</span><span class="visually-hidden">${WORD[l]}</span></span>`;

// ---------- the document ----------
// one row, as ypacapy's bar: screens and states are pickers, not one long list. [ and ] step the states.
const SCREENS = [
  ["Home (proposal)", [["home-proposal", "Proposal"], ["home", "Cards"], ["home-list", "List"], ["home-filter", "Finding \"led\""], ["home-none", "Nothing found"], ["home-merging", "Merge in progress"], ["home-empty", "First run"]]],
  ["Home tile menu (proposal)", [["home-menu-proposal", "Proposal"], ["home-menu", "⋯ on ledger-api"], ["home-menu-sub", "Right-click on mailer"], ["home-menu-gone", "A folder that is gone"], ["home-menu-edit", "Edit…"], ["home-menu-remove", "Remove from Home…"]]],
  ["Add a repository (proposal)", [["home-add-proposal", "Proposal"], ["home-add-drop", "One folder: dragging"], ["home-add", "One folder: Add ledger-api"], ["home-add-own", "One folder: its own identity"], ["home-add-known", "One folder: already on Home"], ["home-add-sub-drop", "One submodule: dragging"], ["home-add-sub-ask", "One submodule: which one?"], ["home-add-sub", "One submodule: Add ui-kit"], ["home-add-inside", "Subfolder: dragging"], ["home-add-inside-form", "Subfolder: Add ledger-api"], ["home-add-many", "Several folders: the list"], ["home-add-review", "Several folders: reviewing 1 of 2"], ["home-add-not-repo", "Not a repository"]]],
  ["Home A (later)", [["home-a-proposal", "Proposal"], ["home-a", "Home"], ["home-a-clean", "Clean and behind"], ["home-a-conflict", "Merge conflict"], ["home-a-many", "12 repositories"], ["home-a-fresh-main", "New branch from main"], ["home-a-fresh-feature", "New branch from a feature branch"], ["home-a-empty", "First run"]]],
  ["Actions (proposal)", [["actions-proposal", "Proposal"], ["actions", "In a repository"], ["actions-filter", "Typed \"pu\""], ["actions-home", "On Home"]]],
  ["Changes", [["changes", "Files changed"], ["changes-with-file", "File with changes tab"], ["changes-empty", "Nothing to commit"], ["log-output", "Command log: push output"], ["log-output-fail", "Command log: failed push"], ["log-who-nyct", "Command log: only nyct"]]],
  ["Commit graph (proposal)", [["graph-proposal", "Proposal"], ["graph", "All branches"], ["graph-head", "This branch"], ["graph-filter", "Finding \"export\""], ["graph-busy", "Busy branches, A to G"]]],
  ["History", [["history", "History"]]],
  ["Branches", [["branches", "Branches"]]],
  ["Stashes", [["stash", "Stashes"]]],
  ["Worktrees (proposal)", [["worktrees", "Four worktrees"], ["worktrees-loading", "Loading"], ["worktrees-empty", "None yet"], ["worktrees-gone", "Folder gone"], ["worktrees-add", "Add"], ["worktrees-add-taken", "Add: folder taken"], ["worktrees-remove", "Remove"]]],
  ["Tabs", [["tabs", "Submodules grouped"], ["tabs-head", "Superproject open"], ["tabs-collapsed", "Group collapsed"], ["tabs-two", "Two groups"], ["tabs-alone", "Superproject not open"], ["tabs-drag", "Moving a tab"], ["tabs-drag-group", "Moving a group"], ["tabs-drag-sub", "Moving a submodule"]]],
  ["Submodules (platform)", [["submodules", "Submodules"], ["submodule-repo", "A submodule opened as a repository"]]],
  ["Merge conflict", [["conflict", "Merge conflict"]]],
  ["Blocked by your edits", [["pull-blocked", "Pull"], ["merge-blocked", "Merge"]]],
  ["Settings", [["settings", "Settings"]]],
  ["App icon", [["icons", "Circuit Butterfly"]]],
];
export function doc({ title, screen, body }) {
  const gi = Math.max(0, SCREENS.findIndex(([, s]) => s.some(([f]) => f === screen)));
  const states = SCREENS[gi][1], si = Math.max(0, states.findIndex(([f]) => f === screen));
  const opt = SCREENS.map(([l, s], i) => `<option value="./${s[0][0]}.html"${i === gi ? " selected" : ""}>${esc(l)}</option>`).join("");
  const stateBar = states.length > 1 ? `
  <div class="pv-states" role="group" aria-label="States">
    <button type="button" class="pv-step" data-pv-step="-1" aria-label="Previous state" title="Previous state ([)"${si === 0 ? " disabled" : ""}>${ic("chevron-left")}</button>
    <label class="pv-pick"><span class="pv-sr">State</span> <select data-pv-state>${states.map(([f, l], i) => `<option value="./${f}.html"${i === si ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
    <button type="button" class="pv-step" data-pv-step="1" aria-label="Next state" title="Next state (])"${si === states.length - 1 ? " disabled" : ""}>${ic("chevron-right")}</button>
    <span class="pv-count">${si + 1} of ${states.length}</span>
  </div>` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="nyct preview, a desktop Git client in the ypacapy and voidHTTP kit.">
<link rel="stylesheet" href="./nyct.css">
<link rel="stylesheet" href="./preview.css">
</head>
<body>
${SPRITE}
<header class="pv-bar">
  <label class="pv-pick"><span>Screen</span> <select data-pv-screen>${opt}</select></label>${stateBar}
  <div class="pv-theme" role="group" aria-label="Theme">
    <button type="button" data-theme-set="light" aria-pressed="true">Light</button>
    <button type="button" data-theme-set="dark" aria-pressed="false">Dark</button>
  </div>
</header>
<div class="pv-stage">
<div class="app" data-screen="${screen}">
${body}
</div>
</div>
<noscript><p class="pv-muted">Line picking, menus, dialogs and the command log need JavaScript. The rest is static.</p></noscript>
<script src="./themes.js"></script>
<script defer src="./page.js"></script>
</body>
</html>
`;
}

// ---------- title strip: Home and the open repositories ----------
export function strip(active = "repo", name = D.repo.name) {
  return `<div class="app-strip" data-tauri-drag-region>
  <nav class="ptabs" aria-label="Repositories">
    <a class="ptab" href="./home.html"${active === "home" || active === "first" ? ' aria-current="page"' : ""}>${ic("house")}<span class="ptab-name">Home</span></a>
${active === "first" ? "" : `
    <span class="ptab-sep" aria-hidden="true"></span>
    <div class="ptab ptab--project" data-ctx="repo"${active === "repo" ? ' aria-current="page"' : ""}>
      <a class="ptab-main" href="./changes.html"><span class="proj-tile proj-tile--sm" style="--fg: var(--proj-2-fg); --bg: var(--proj-2-bg)">${ic("logo-github")}</span><span class="ptab-name">${esc(name)}</span></a>
      <button type="button" class="icon-btn ptab-close" aria-label="Close ${esc(name)}" title="Close">${ic("x")}</button>
    </div>
    ${active === "sub" ? `<div class="ptab-group" role="group" aria-label="${esc(D.platform.name)} and 1 of its submodules" style="--fg: var(--proj-4-fg)">
    <div class="ptab ptab--project" data-ctx="repo" data-head data-ingroup${active === "platform" ? ' aria-current="page"' : ""}>
      <a class="ptab-main" href="./submodules.html"><span class="proj-tile proj-tile--sm" style="--fg: var(--proj-4-fg); --bg: var(--proj-4-bg)">${ic("logo-github")}</span><span class="ptab-name">${esc(D.platform.name)}</span></a>
      <button type="button" class="icon-btn ptab-close" aria-label="Close ${esc(D.platform.name)}" title="Close">${ic("x")}</button>
    </div>
    <div class="ptab ptab--project" data-ctx="repo" data-sub data-ingroup aria-current="page">
      <a class="ptab-main" href="./submodule-repo.html" title="mailer, a submodule of ${esc(D.platform.name)}"><span class="proj-tile proj-tile--sm" style="--fg: var(--proj-5-fg); --bg: var(--proj-5-bg)">${ic("tree-structure")}</span><span class="ptab-name">mailer</span></a>
      <button type="button" class="icon-btn ptab-close" aria-label="Close mailer" title="Close">${ic("x")}</button>
    </div>
    </div>` : `<div class="ptab ptab--project" data-ctx="repo"${active === "platform" ? ' aria-current="page"' : ""}>
      <a class="ptab-main" href="./submodules.html"><span class="proj-tile proj-tile--sm" style="--fg: var(--proj-4-fg); --bg: var(--proj-4-bg)">${ic("logo-github")}</span><span class="ptab-name">${esc(D.platform.name)}</span></a>
      <button type="button" class="icon-btn ptab-close" aria-label="Close ${esc(D.platform.name)}" title="Close">${ic("x")}</button>
    </div>`}`}
  </nav>
  <div class="strip-end"><button type="button" class="icon-btn strip-settings" title="Settings  ⌘," aria-label="Settings" data-open="settings">${ic("settings")}</button></div>
</div>`;
}

// ---------- rail ----------
export function rail(active, { subs = 0, worktrees = D.worktrees.trees.length - 1 } = {}) {
  const item = (id, icon, label, href) => `<a class="rail-item" href="${href}" aria-label="${label}" title="${label}"${active === id ? ' aria-current="page"' : ""}>${ic(icon, "ico-lg")}</a>`;
  return `<nav class="rail" aria-label="Sections">
  ${item("changes", "file-diff", `Changes (${D.snap.changes.length})`, "./changes.html")}
  ${item("history", "history", "History", "./history.html")}
  ${item("graph", "git-commit-horizontal", "Graph  ⌘4", "./graph.html")}
  ${item("branches", "git-branch", "Branches and tags", "./branches.html")}
  ${item("stash", "archive", `Stashes (${D.snap.stashes.length})`, "./stash.html")}
  ${item("worktrees", "workflow", `Worktrees (${worktrees})`, "./worktrees.html")}
  ${subs ? item("submodules", "tree-structure", `Submodules (${subs})`, "./submodules.html") : ""}
  <span class="rail-spacer"></span>
  <button type="button" class="rail-item side-toggle" aria-label="Hide the sidebar  ⌘\\" title="Hide the sidebar  ⌘\\">${ic("panel-left-close", "ico-lg")}</button>
  <button type="button" class="rail-item" data-open-log aria-controls="log" aria-expanded="false" aria-label="Command log  ⌘J" title="Command log  ⌘J">${ic("square-terminal", "ico-lg")}</button>
</nav>`;
}

// ---------- the branch and sync: they belong to one repository, so they sit inside its panel, at the top of the
// sidebar. The strip above is the app's, shared by every repository, and holds nothing of one repository ----------
export function repoBar({ merging = false, branch, ahead } = {}) {
  const h = { ...D.snap.head, ...(branch ? { branch } : {}), ...(ahead !== undefined ? { ahead } : {}) };
  return `<div class="env-group repo-bar">
    <button type="button" class="env-picker branch-picker" data-open="switch" title="${esc(h.branch)}. Switch branch  ⌘B">${ic("git-branch")}<span class="bp-name">${esc(h.branch)}</span>${merging ? `<span class="bp-state">merging</span>` : ""}${ic("chevron-down")}</button>
    <div class="joined" data-menu-host>
      <button type="button" class="btn"${merging ? ' aria-disabled="true" title="Finish or cancel the merge first"' : ' title="Push to origin  ⌘⌥↑"'}>${ic("arrow-up")}<span class="visually-hidden">Push</span>${h.ahead ? `<span class="btn-n">${h.ahead}</span>` : ""}</button>
      <button type="button" class="btn joined-tail" aria-haspopup="menu" aria-expanded="false" aria-label="More ways to sync" data-menu="sync">${ic("chevron-down")}</button>
      <div class="menu" id="menu-sync" role="menu" hidden>
        <button type="button" role="menuitem">${ic("arrow-down")}Pull<kbd>⌘⌥↓</kbd></button>
        <button type="button" role="menuitem">${ic("cloud-download")}Fetch from origin<kbd>⌘⇧F</kbd></button>
        <hr>
        <button type="button" role="menuitem">${ic("arrow-up")}Push, replacing what origin has</button>
      </div>
    </div>
  </div>`;
}

// ---------- the commit line: what goes in the commit, in one filled field beside Commit ----------
export function commitLine({ count = 0, disabled = false, value = "", desc = "", placeholder = "Say what changed", mode = "Commit", lockMode = false, btn, primary = true, title }) {
  const label = btn ?? (count ? `Commit ${plural(count, "file")}` : "Commit");
  return `<form class="request-line commit-line" novalidate>
  <div class="cl-box">
  <div class="url-field">
    ${lockMode ? `<span class="cl-mode">${esc(mode)}</span>` : ""}
    <input name="summary" type="text" aria-label="Summary" placeholder="${esc(placeholder)}" value="${esc(value)}" autocomplete="off" spellcheck="true" maxlength="200"${disabled ? " disabled" : ""}>
    <span class="cl-count num" data-count-for="summary" title="Summaries over 72 characters get cut off in most tools">${value.length} of 72</span>
  </div>
  <textarea name="description" class="cl-desc" rows="2" aria-label="Description" placeholder="Description, optional. Why you changed it, what it fixes." spellcheck="true"${disabled ? " disabled" : ""}>${esc(desc)}</textarea>
  </div>
  <div class="joined" data-menu-host>
    <button type="submit" class="btn${primary ? " btn--primary" : ""}"${disabled ? ` aria-disabled="true"${title ? ` title="${esc(title)}"` : ""}` : ' title="Commit  ⌘↵"'}>${ic("check")}${label}</button>
    <button type="button" class="btn${primary ? " btn--primary" : ""} joined-tail" aria-haspopup="menu" aria-expanded="false" aria-label="More ways to commit" data-menu="commit"${disabled ? ' aria-disabled="true"' : ""}>${ic("chevron-down")}</button>
    <div class="menu" id="menu-commit" role="menu" hidden>
      <button type="button" role="menuitem">${ic("arrow-up")}Commit and push</button>
      <button type="button" role="menuitem" data-open="ask-stash">${ic("archive")}Stash instead, commit nothing</button>
    </div>
  </div>
</form>`;
}

// ---------- diffs, in the kit's editor box ----------
// whole: the diff was read with the whole file as context (one hunk), so no hunk bar: the file reads top to bottom
// full: the same diff read with the whole file as context. With it, each hunk bar gets Bitbucket's expand arrows: the
// unchanged lines between two hunks are in the table already, hidden; down shows the next EXPAND lines under the hunk
// above, up the EXPAND lines over this one, and a gap of EXPAND lines or fewer opens with one button.
export const EXPAND = 10;
export function diffEditor(raw, file, { pick = false, whole = false, full = null } = {}) {
  const d = parseDiff(raw);
  if (!d.hunks.length) return `<div class="editor"><div class="empty"><strong>No text changes</strong></div></div>`;
  const ext = extOf(file);
  // the hidden lines over each hunk (gap hi) and under the last one (gap "end"), from the whole-file diff
  const ctx = new Map();
  if (full) for (const h of parseDiff(full).hunks) for (const l of h.lines) if (l.t === " ") ctx.set(l.n, l);
  const gaps = new Map();
  if (full) {
    let end = 0;
    d.hunks.forEach((h, hi) => {
      const start = Number(/\+(\d+)/.exec(h.header)[1]);
      const ls = [];
      for (let n = end + 1; n < start; n++) if (ctx.has(n)) ls.push(ctx.get(n));
      gaps.set(hi, ls);
      end = Math.max(end, ...h.lines.map((l) => l.n ?? 0));
    });
    const last = Math.max(0, ...ctx.keys());
    const ls = [];
    for (let n = end + 1; n <= last; n++) if (ctx.has(n)) ls.push(ctx.get(n));
    gaps.set("end", ls);
  }
  const btn = (dir, icon, title) => `<button type="button" class="hunk-exp-btn" data-exp="${dir}" title="${title}" aria-label="${title}">${ic(icon)}</button>`;
  const expand = (g) => {
    const n = gaps.get(g)?.length ?? 0;
    if (!n) return "";
    if (g === 0) return btn("up", "arrow-up", `Show ${Math.min(n, EXPAND)} more lines above`);
    if (g === "end") return btn("down", "arrow-down", `Show ${Math.min(n, EXPAND)} more lines below`);
    if (n <= EXPAND) return btn("all", "chevrons-up-down", `Show the ${n} hidden lines`);
    return btn("down", "arrow-down", `Show ${EXPAND} more lines under the hunk above`) + btn("up", "arrow-up", `Show ${EXPAND} more lines above`);
  };
  const gapUni = (g) => (gaps.get(g) ?? []).map((l) => `<tr class="ln ln-ctx" data-ctx="readline" data-gap="${g}" hidden><td class="no">${l.o}</td><td class="no">${l.n}</td><td class="dc"><span class="sign" aria-hidden="true"> </span>${highlight(l.text, ext) || " "}</td></tr>`).join("");
  const gapSplit = (g) => (gaps.get(g) ?? []).map((l) => `<tr class="sb" data-ctx="readline" data-gap="${g}" hidden><td class="no s-ctx">${l.o}</td><td class="dc s-ctx">${highlight(l.text, ext) || " "}</td><td class="no s-ctx">${l.n}</td><td class="dc s-ctx">${highlight(l.text, ext) || " "}</td></tr>`).join("");
  let rows = "";
  d.hunks.forEach((h, hi) => {
    if (full) rows += `${gapUni(hi)}<tr class="hunk" data-gap-bar="${hi}"><td class="hunk-exp" colspan="2">${expand(hi)}</td><td><div class="hunk-bar"><span class="hunk-at">${esc(h.header.replace(/@@(.*)@@.*/, "@@$1@@"))}</span>${h.context ? `<span class="hunk-ctx">${esc(h.context)}</span>` : ""}${pick ? `<button type="button" class="btn hunk-btn" data-hunk="${hi}">Include hunk</button>` : ""}</div></td></tr>`;
    else if (!whole) rows += `<tr class="hunk"><td colspan="3"><div class="hunk-bar"><span class="hunk-at">${esc(h.header.replace(/@@(.*)@@.*/, "@@$1@@"))}</span>${h.context ? `<span class="hunk-ctx">${esc(h.context)}</span>` : ""}${pick ? `<button type="button" class="btn hunk-btn" data-hunk="${hi}">Include hunk</button>` : ""}</div></td></tr>`;
    h.lines.forEach((l, li) => {
      if (l.t === "\\") return;
      const cls = l.t === "+" ? "add" : l.t === "-" ? "del" : "ctx";
      const can = pick && l.t !== " ";
      rows += `<tr class="ln ln-${cls}${can ? " is-pickable" : ""}"${can ? ' data-ctx="line"' : ' data-ctx="readline"'} data-k="${hi}:${li}" data-h="${hi}"><td class="no">${l.o ?? ""}</td><td class="no">${l.n ?? ""}</td><td class="dc"><span class="sign" aria-hidden="true">${l.t === "+" ? "+" : l.t === "-" ? MINUS : " "}</span>${l.t !== " " ? `<span class="visually-hidden">${l.t === "+" ? "added" : "removed"} </span>` : ""}${highlight(l.text, ext) || " "}</td></tr>`;
    });
  });
  if (full && gaps.get("end").length) rows += `${gapUni("end")}<tr class="hunk hunk--end" data-gap-bar="end"><td class="hunk-exp" colspan="2">${expand("end")}</td><td></td></tr>`;
  // side by side: the old file on the left, the new on the right. A run of removed lines sits beside the run of added
  // lines that follows it; the shorter side is padded with blank cells. Each side's cells carry its line's data-k, so
  // picking here picks the same line in the unified table.
  let split = "";
  const side = (l, li, hi, who) => {
    if (!l) return `<td class="no s-none"></td><td class="dc s-none"></td>`;
    const cls = l.t === "+" ? "s-add" : l.t === "-" ? "s-del" : "s-ctx";
    const can = pick && l.t !== " ";
    const at = `${can ? ' data-ctx="line"' : ' data-ctx="readline"'} data-k="${hi}:${li}" data-h="${hi}"`;
    const mark = l.t === " " ? "" : `<span class="visually-hidden">${l.t === "+" ? "added" : "removed"} </span>`;
    return `<td class="no ${cls}${can ? " is-pickable" : ""}"${at}>${who === "o" ? l.o ?? "" : l.n ?? ""}</td><td class="dc ${cls}${can ? " is-pickable" : ""}"${at}>${mark}${highlight(l.text, ext) || " "}</td>`;
  };
  d.hunks.forEach((h, hi) => {
    if (full) split += `${gapSplit(hi)}<tr class="hunk" data-gap-bar="${hi}"><td class="hunk-exp">${expand(hi)}</td><td colspan="3"><div class="hunk-bar"><span class="hunk-at">${esc(h.header.replace(/@@(.*)@@.*/, "@@$1@@"))}</span>${h.context ? `<span class="hunk-ctx">${esc(h.context)}</span>` : ""}${pick ? `<button type="button" class="btn hunk-btn" data-hunk="${hi}">Include hunk</button>` : ""}</div></td></tr>`;
    else if (!whole) split += `<tr class="hunk"><td colspan="4"><div class="hunk-bar"><span class="hunk-at">${esc(h.header.replace(/@@(.*)@@.*/, "@@$1@@"))}</span>${h.context ? `<span class="hunk-ctx">${esc(h.context)}</span>` : ""}${pick ? `<button type="button" class="btn hunk-btn" data-hunk="${hi}">Include hunk</button>` : ""}</div></td></tr>`;
    const ls = h.lines.map((l, li) => ({ ...l, li })).filter((l) => l.t !== "\\");
    for (let i = 0; i < ls.length;) {
      if (ls[i].t === " ") { split += `<tr class="sb">${side(ls[i], ls[i].li, hi, "o")}${side(ls[i], ls[i].li, hi, "n")}</tr>`; i++; continue; }
      const dels = [], adds = [];
      while (i < ls.length && ls[i].t === "-") dels.push(ls[i++]);
      while (i < ls.length && ls[i].t === "+") adds.push(ls[i++]);
      for (let j = 0; j < Math.max(dels.length, adds.length); j++) split += `<tr class="sb">${side(dels[j], dels[j]?.li, hi, "o")}${side(adds[j], adds[j]?.li, hi, "n")}</tr>`;
    }
  });
  if (full && gaps.get("end").length) split += `${gapSplit("end")}<tr class="hunk hunk--end" data-gap-bar="end"><td class="hunk-exp">${expand("end")}</td><td colspan="3"></td></tr>`;
  return `<div class="editor diff-box" data-layout="unified" data-wrap="off">
  <div class="diff-scroll" tabindex="0" aria-label="${whole ? `${esc(file)}, the whole file with its changes` : `Changes to ${esc(file)}`}"><table class="diff diff-uni${pick ? " diff--pick" : ""}"><colgroup><col class="col-no"><col class="col-no"><col></colgroup><tbody>${rows}</tbody></table><table class="diff diff-split${pick ? " diff--pick" : ""}"><colgroup><col class="col-no"><col><col class="col-no"><col></colgroup><tbody>${split}</tbody></table></div>
  ${pick ? `<div class="pickbar" hidden><span class="pick-n" aria-live="polite"></span><button type="button" class="btn btn--quiet" data-act="clear-pick">Clear</button><button type="button" class="btn" data-act="apply-pick"></button></div>` : ""}
</div>`;
}
export const diffStat = (raw) => { const { add, del } = stats(parseDiff(raw)); return `<span class="dstat num"><span class="add">+${add}</span> <span class="del">${MINUS}${del}</span></span>`; };

// ---------- the asks: confirm dialogs in ypacapy's asks shape ----------
export function ask({ id, tone = "warn", icon, title, sub, item, rows = [], body = "", note, cancel = "Cancel", go, goIcon, danger = false }) {
  return `<div class="backdrop" id="${id}" hidden>
  <div class="dialog ask" role="dialog" aria-modal="true" aria-labelledby="${id}-h">
    <header class="ask-head"><span class="ask-badge" data-tone="${tone}">${ic(icon)}</span><div><h3 id="${id}-h">${title}</h3>${sub ? `<p>${sub}</p>` : ""}</div></header>
    ${item ? `<div class="ask-item">${item}</div>` : ""}
    ${rows.length ? `<ul class="ask-rows">${rows.map(([i, t, tone2]) => `<li${tone2 ? ` data-tone="${tone2}"` : ""}>${ic(i)}<span>${t}</span></li>`).join("")}</ul>` : ""}
    ${body}
    ${note ? `<p class="ask-note">${note}</p>` : ""}
    <footer class="ask-act"><button type="button" class="btn" data-close>${cancel}</button><button type="button" class="btn ${danger ? "btn--fill-danger" : "btn--primary"}" data-close>${goIcon ? ic(goIcon) : ""}${go}</button></footer>
  </div>
</div>`;
}

// ---------- right-click menus: one per kind of row; the row's ⋯ button opens the same one ----------
// data-only-* items show only on rows that carry the matching data-* flag, data-not-* only on rows that do not
export function ctxMenus() {
  const h = D.snap.head;
  const m = (kind, items) => `<div class="menu ctx-menu" id="ctx-${kind}" role="menu" hidden>${items.map((x) => x === "-" ? "<hr>" :
    `<button type="button" role="menuitem"${x.href ? ` data-href="${x.href}"` : ""}${x.open ? ` data-open="${x.open}"` : ""}${x.only ? ` data-only="${x.only}"` : ""}${x.not ? ` data-not="${x.not}"` : ""}${x.act ? ` data-act="${x.act}"` : ""}${x.danger ? ' class="danger"' : ""}>${ic(x.icon)}${x.label}${x.kbd ? `<kbd>${x.kbd}</kbd>` : ""}</button>`).join("")}</div>`;
  return [
    m("file", [
      { icon: "check", label: "Include in the commit", not: "staged" }, { icon: "x", label: "Leave out of the commit", only: "staged" },
      { icon: "archive", label: "Stash only this file…", open: "ask-stash" },
      { icon: "undo-2", label: "Discard changes…", open: "ask-discard", danger: true }, "-",
      { icon: "external-link", label: "Open in editor" }, { icon: "folder-open", label: "Show in Finder" }, { icon: "copy", label: "Copy path" }, "-",
      { icon: "eye", label: "Ignore this file", only: "untracked" }, { icon: "history", label: "History of this file", not: "untracked" },
    ]),
    m("folder", [
      { icon: "check", label: "Include every file in it" }, { icon: "x", label: "Leave every file in it out" },
      { icon: "archive", label: "Stash this folder's changes…", open: "ask-stash" },
      { icon: "undo-2", label: "Discard this folder's changes…", open: "ask-discard", danger: true }, "-",
      { icon: "folder-open", label: "Show in Finder" }, { icon: "copy", label: "Copy path" },
    ]),
    m("line", [
      { icon: "check", label: "Include this line", not: "picked" }, { icon: "x", label: "Leave this line out", only: "picked" },
      { icon: "check", label: "Include the whole hunk" }, "-",
      { icon: "undo-2", label: "Discard this line…", danger: true }, { icon: "copy", label: "Copy line" },
    ]),
    m("commit", [
      { icon: "copy", label: "Copy hash" }, { icon: "copy", label: "Copy message" }, "-",
      { icon: "file-pen-line", label: "Edit message…", open: "ask-edit", not: "pushed" },
      { icon: "undo-2", label: "Undo commit, keep its changes", not: "pushed" },
      { icon: "rotate-ccw", label: "Revert, as a new commit" }, "-",
      { icon: "git-branch-plus", label: "New branch from here…" }, { icon: "tag", label: "Tag this commit…" },
      { icon: "eye", label: "Check out this commit" },
    ]),
    m("branch", [
      { icon: "git-branch", label: "Switch to it", not: "here" },
      { icon: "git-merge", label: `Merge into ${esc(h.branch)}`, not: "here" },
      { icon: "git-compare", label: `Compare with ${esc(h.branch)}`, not: "here" }, "-",
      { icon: "arrow-up", label: "Push to origin" }, { icon: "git-branch-plus", label: "New branch from here…" },
      { icon: "folder-plus", label: "Open in a new worktree…", not: "here", href: "./worktrees-add.html" },
      { icon: "file-pen-line", label: "Rename…" }, { icon: "copy", label: "Copy name" }, "-",
      { icon: "trash-2", label: "Delete branch…", danger: true, not: "here" },
    ]),
    m("worktree", [
      { icon: "external-link", label: "Open in a new tab", not: "here" }, { icon: "folder-open", label: "Show in Finder", not: "gone" },
      { icon: "square-terminal", label: "Open in Terminal", not: "gone" }, { icon: "copy", label: "Copy path" }, "-",
      { icon: "wrench", label: "Clean up", only: "gone" }, { icon: "folder-open", label: "Find the folder…", only: "gone" },
      { icon: "lock", label: "Lock…", not: "locked" }, { icon: "lock", label: "Remove the lock", only: "locked" }, "-",
      { icon: "trash-2", label: "Remove worktree…", danger: true, only: "removable", open: "wt-remove" },
    ]),
    m("remote", [
      { icon: "git-branch", label: "Check out as a local branch" }, { icon: "git-merge", label: `Merge into ${esc(h.branch)}` },
      { icon: "git-compare", label: `Compare with ${esc(h.branch)}` }, { icon: "copy", label: "Copy name" }, "-",
      { icon: "trash-2", label: "Delete on origin…", danger: true },
    ]),
    m("tag", [
      { icon: "eye", label: "Check out this tag" }, { icon: "git-branch-plus", label: "New branch from here…" },
      { icon: "arrow-up", label: "Push to origin" }, { icon: "copy", label: "Copy name" }, "-",
      { icon: "trash-2", label: "Delete tag…", danger: true },
    ]),
    m("stash", [
      { icon: "archive-restore", label: "Apply" }, { icon: "archive-restore", label: "Apply, then delete the stash" },
      { icon: "git-branch-plus", label: "New branch from this stash…" }, { icon: "file-pen-line", label: "Rename…" }, "-",
      { icon: "trash-2", label: "Delete this stash…", open: "ask-drop", danger: true },
    ]),
    m("submodule", [
      { icon: "external-link", label: "Open as its own repository", not: "broken", href: "./submodule-repo.html" },
      { icon: "check", label: "Record the checked-out commit", only: "moved" },
      { icon: "undo-2", label: "Check out the recorded commit", only: "moved" }, "-",
      { icon: "cloud-download", label: "Fetch", not: "broken" }, { icon: "arrow-down", label: "Pull its branch", not: "broken" }, { icon: "arrow-up", label: "Push its branch", not: "broken" },
      { icon: "download", label: "Set it up (clone it)", only: "broken" }, { icon: "file-pen-line", label: "Add the missing .gitmodules entry…", only: "broken" }, "-",
      { icon: "copy", label: "Copy path" }, { icon: "folder-open", label: "Show in Finder", not: "broken" }, "-",
      { icon: "trash-2", label: "Remove from the superproject…", danger: true },
    ]),
    m("readline", [
      { icon: "copy", label: "Copy line" }, { icon: "copy", label: "Copy the hunk" }, "-",
      { icon: "external-link", label: "Open in editor at this line" }, { icon: "history", label: "Who changed this line" },
    ]),
    m("othercommit", [
      { icon: "copy", label: "Copy hash" }, { icon: "copy", label: "Copy message" }, "-",
      { icon: "git-merge", label: `Copy this commit onto ${esc(h.branch)} (cherry-pick)` },
      { icon: "git-branch-plus", label: "New branch from here…" }, { icon: "tag", label: "Tag this commit…" }, { icon: "eye", label: "Check out this commit" },
    ]),
    m("subcommit", [
      { icon: "copy", label: "Copy hash" }, { icon: "copy", label: "Copy message" }, "-",
      { icon: "external-link", label: "Show in the submodule's history", href: "./submodule-repo.html" },
      { icon: "check", label: "Record this commit instead" }, { icon: "eye", label: "Check out this commit in the submodule" },
    ]),
    m("cfile", [
      { icon: "external-link", label: "Open this version in editor" }, { icon: "download", label: "Save this version as…" },
      { icon: "rotate-ccw", label: "Put this version back in Changes…" }, "-",
      { icon: "history", label: "History of this file" }, { icon: "copy", label: "Copy path" },
    ]),
    m("grp-changes", [
      { icon: "check", label: "Include every file" }, { icon: "x", label: "Leave every file out" }, "-",
      { icon: "archive", label: "Stash every change…", open: "ask-stash" }, { icon: "undo-2", label: "Discard every change…", danger: true },
    ]),
    m("grp-local", [{ icon: "plus", label: "New branch…", kbd: "⌘⇧N" }, { icon: "git-branch", label: "Switch branch…", open: "switch", kbd: "⌘B" }]),
    m("grp-origin", [
      { icon: "cloud-download", label: "Fetch from origin", kbd: "⌘⇧F" }, { icon: "trash-2", label: "Forget branches deleted on origin" }, "-",
      { icon: "copy", label: "Copy origin's URL" }, { icon: "plus", label: "Add another remote…" },
    ]),
    m("grp-tags", [{ icon: "tag", label: "New tag…" }, { icon: "arrow-up", label: "Push every tag to origin" }]),
    m("grp-subs", [
      { icon: "cloud-download", label: "Fetch these" }, { icon: "arrow-down", label: "Pull these" }, "-",
      { icon: "check", label: "Record what these have checked out" }, { icon: "undo-2", label: "Check out what is recorded for these" },
    ]),
    m("repo", [
      { icon: "cloud-download", label: "Fetch" }, { icon: "folder-open", label: "Show in Finder" }, { icon: "square-terminal", label: "Open in terminal" },
      { icon: "copy", label: "Copy path" }, "-",
      { icon: "tree-structure", label: "Show in its superproject", only: "sub", href: "./submodules.html" },
      { icon: "chevrons-down-up", label: "Collapse group", only: "ingroup", not: "folded", act: "collapse" },
      { icon: "chevrons-up-down", label: "Expand group", only: "folded", act: "expand" },
      { icon: "x", label: "Close" }, { icon: "x", label: "Close other repositories" },
    ]),
  ].join("\n");
}

// ---------- overlays every repo screen carries: switch branch, the asks, the command log ----------
// one command in the log: a line, and the card it opens into, after ypacapy's console history. The line is the
// button: a click opens the card under it (the card unfolds, rows 0fr to 1fr), another folds it. The card has the
// outcome on the left and what git printed on the right, numbered. What the remote said (the pull request a push
// offers) and the error git gave are lifted out into a note under the output; links open in the browser.
const URL_RE = /https?:\/\/[^\s'"<>]+/g;
const linkify = (t) => esc(t).replace(/https?:\/\/[^\s'"&<>]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);
const outLine = (l) => {
  const cls = /^(error|fatal):|^ ! \[/.test(l) ? "o-err" : /^hint:/.test(l) ? "o-hint" : /^remote:/.test(l) ? "o-remote" : "";
  return `<span class="log-l${cls ? ` ${cls}` : ""}">${linkify(l)}</span>`;
};
// the page a push offers for a pull request (GitHub), merge request (GitLab) or pull request (Bitbucket)
const prLink = (out) => (out.match(URL_RE) ?? []).find((u) => /\/pull\/new\/|\/merge_requests\/new|\/pull-requests\/new/.test(u));
const host = (out) => (/github\.com/.test(out) ? "GitHub" : /gitlab/.test(out) ? "GitLab" : /bitbucket/.test(out) ? "Bitbucket" : "origin");
function logNote(e) {
  const lines = e.out.split("\n");
  if (e.code) {
    const err = lines.filter((l) => /^(error|fatal):|^ ! \[/.test(l)).map((l) => l.replace(/^(error|fatal):\s*/, "").trim());
    const hint = lines.filter((l) => /^hint:/.test(l)).map((l) => l.replace(/^hint:\s?/, "")).join(" ");
    // a push origin turned away because it has commits this branch lacks ("fetch first", "non-fast-forward"): the
    // way on is to bring them in, so the note offers it. Pull brings them in and rebases or merges, as Settings says;
    // Fetch only looks, for someone who wants to see what came first. Neither pushes again by itself.
    const behind = /\((fetch first|non-fast-forward)\)/.test(e.out);
    const ref = (e.out.match(/->\s+(\S+)\s+\(/) ?? [])[1] ?? "the branch";
    const acts = behind ? `<p class="log-note-fix">origin/${esc(ref)} has commits you don't have yet. Bring them in, then push again.</p>
      <div class="log-note-acts"><button type="button" class="btn btn--primary" title="git pull  ⌘⌥↓">${ic("arrow-down")}Pull</button><button type="button" class="btn" title="git fetch origin  ⌘⇧F">${ic("cloud-download")}Fetch</button></div>` : "";
    return `<div class="log-note log-note--err" role="note">${ic("circle-alert")}<div><p class="log-note-who">git says</p>${err.map((l) => `<p class="log-note-msg">${esc(l)}</p>`).join("")}${acts || (hint ? `<p class="log-note-hint">${esc(hint)}</p>` : "")}</div></div>`;
  }
  const said = lines.filter((l) => /^remote:\s*\S/.test(l)).map((l) => l.replace(/^remote:\s*/, ""));
  if (!said.length) return "";
  const pr = prLink(e.out);
  return `<div class="log-note" role="note">${ic("cloud")}<div><p class="log-note-who">${host(e.out)} says</p>${said.filter((l) => !URL_RE.test(l) || !pr).map((l) => `<p class="log-note-msg">${linkify(l)}</p>`).join("")}${pr ? `<p class="log-note-link"><a href="${esc(pr)}" target="_blank" rel="noopener">${esc(pr.replace(/^https:\/\//, ""))}</a></p>` : ""}</div>${pr ? `<a class="btn log-pr" href="${esc(pr)}" target="_blank" rel="noopener">${ic("external-link")}Open pull request</a>` : ""}</div>`;
}
function logCard(e) {
  const fail = !!e.code, lines = e.out ? e.out.split("\n") : [];
  return `<div class="log-card"><aside class="log-outcome" data-tone="${fail ? "err" : "ok"}">
    <p class="log-outcome-head">${ic(fail ? "circle-x" : "circle-check")}<span>${esc(e.head ?? (fail ? "Failed" : "Done"))}</span><small>exit ${e.code}</small></p>
    <dl class="log-facts"><div><dt>Took</dt><dd class="num">${e.ms < 1000 ? `${e.ms} ms` : `${(e.ms / 1000).toFixed(2)} s`}</dd></div><div><dt>Ran</dt><dd class="num">${e.at}</dd></div><div><dt>In</dt><dd>${esc(D.repo.name)}</dd></div><div><dt>By</dt><dd>${e.by === "you" ? "You" : "nyct, by itself"}</dd></div></dl></aside>
  <div class="log-src"><div class="log-src-bar"><span class="log-lang">git</span><span>${lines.length ? `${lines.length} ${lines.length === 1 ? "line" : "lines"} printed` : "Printed nothing"}</span>
    <span class="log-x-acts">${lines.length ? `<button type="button" class="icon-btn" data-copy-out aria-label="Copy the output" title="Copy the output">${ic("copy")}</button>` : ""}<button type="button" class="icon-btn" data-copy-cmd aria-label="Copy the command" title="Copy the command">${ic("square-terminal")}</button></span></div>
    ${lines.length ? `<pre class="log-full">${lines.map(outLine).join("")}</pre>` : `<p class="log-empty">git printed nothing for this one.</p>`}
    ${e.out ? logNote(e) : ""}</div></div>`;
}
function logRow(e, i) {
  const flag = e.code ? "err" : e.write ? "" : "read";
  return `<li class="log-row" data-log-row data-by="${e.by}"${flag ? ` data-flag="${flag}"` : ""}${e.write ? "" : " hidden"} data-cmd="${esc(e.args)}">
  <button type="button" class="log-line" aria-expanded="false" aria-controls="log-x-${i}"><span class="log-time">${e.at}</span><span class="log-who" title="${e.by === "you" ? "An action you took ran it" : "nyct ran it by itself"}">${e.by}</span><code class="log-cmd">${esc(e.args)}</code><span class="log-res">${esc(e.res ?? (e.code ? `exit ${e.code}` : "done"))}</span><span class="log-ms">${e.ms} ms</span></button>
  <div class="log-x" id="log-x-${i}" hidden data-shown="false"><div class="log-x-in">${logCard(e)}</div></div></li>`;
}

export function overlays() {
  const h = D.snap.head;
  const locals = D.snap.refs.filter((r) => r.kind === "local");
  const lin = D.lineage["HEAD|main"];
  const fc = (name) => {
    if (name === h.branch) return `<span class="qo-tag">you are here</span>`;
    const f = D.forecast[`${h.branch}|${name}`];
    if (!f) return "";
    if (f.up_to_date) return `<span class="qo-tag">already in</span>`;
    return f.clean ? `<span class="qo-tag qo-tag--ok">${ic("circle-check")}merges cleanly</span>` : `<span class="qo-tag qo-tag--warn">${ic("triangle-alert")}${plural(f.conflicts.length, "conflict")}</span>`;
  };
  return `${ctxMenus()}
${settingsDialog()}

<div class="backdrop" id="switch" hidden>
  <div class="dialog qo" role="dialog" aria-modal="true" aria-label="Switch branch">
    <label class="qo-search">${ic("search")}<span class="visually-hidden">Find a branch, or type a new name</span><input type="text" autocomplete="off" spellcheck="false" placeholder="Find a branch, or type a new name" data-filter="switch-list"><kbd>esc</kbd></label>
    <ul class="qo-list" id="switch-list" role="listbox" aria-label="Branches">
      ${locals.map((r, i) => `<li role="option" aria-selected="${i === 0}" data-name="${esc(r.name)}">${ic("git-branch")}<span class="qo-name">${esc(r.name)}</span>${fc(r.name)}<span class="qo-when">${when(D.byHash.get(r.hash).time)}</span></li>`).join("")}
      <li role="option" aria-selected="false" class="qo-create" data-create hidden>${ic("git-branch-plus")}<span class="qo-name">Create <b data-create-name></b> from ${esc(h.branch)}</span></li>
    </ul>
    <p class="qo-foot">Your ${plural(D.snap.changes.length, "changed file")} come with you when you switch.</p>
  </div>
</div>
${ask({ id: "ask-merge", tone: "info", icon: "git-merge", title: `Merge main into ${esc(h.branch)}?`, sub: `${plural(lin.behind_count, "commit")} from main come in.`,
  rows: [["circle-check", "nyct ran the merge on a scratch copy first: <b>no conflicts</b>", "ok"], ["file-diff", `Your ${plural(D.snap.changes.length, "changed file")} stay as they are`], ["cloud", "Nothing goes to origin until you push"]],
  go: "Merge main in", goIcon: "git-merge" })}
${ask({ id: "ask-discard", tone: "danger", icon: "undo-2", title: "Discard changes to csv.rs?", sub: "The file goes back to how it is in the last commit.",
  item: `${st("M")}<div><strong>csv.rs</strong><span>src/export, +3 ${MINUS}1</span></div>`,
  rows: [["undo-2", "Your edits to this file go"], ["archive", "nyct saves a copy as a stash first", "ok"], ["archive-restore", "Bring it back from Branches, under Stashes"]],
  go: "Discard", goIcon: "undo-2", danger: true })}
${(() => {
  const fl = D.snap.changes, untracked = fl.filter((c) => c.kind === "untracked");
  return ask({ id: "ask-stash", tone: "info", icon: "archive", title: `Stash your ${plural(fl.length, "change")}?`,
    sub: `Your files go back to ${D.snap.head.hash.slice(0, 7)}. The changes wait under Stashes until you bring them back, on any branch.`,
    rows: fl.map((c) => [c.kind === "untracked" ? "plus" : "file-pen-line", esc(c.path)]),
    body: `<label>Name it<input class="field" placeholder="What were you trying?"></label>${untracked.length ? `<label class="ask-check"><input type="checkbox" checked>Take the new ${untracked.length === 1 ? "file" : "files"} too</label>` : ""}`,
    go: "Stash", goIcon: "archive" });
})()}
<section class="log" id="log" hidden aria-labelledby="log-h">
  <div class="log-grip" data-log-grip role="separator" aria-orientation="horizontal" aria-controls="log" aria-label="Resize the command log" tabindex="0"></div>
  <header class="log-head"><h2 id="log-h">${ic("square-terminal")}Command log<span class="log-n num">${D.commandLog.filter((e) => e.write).length}</span></h2><span class="log-in">in <strong>${esc(D.repo.name)}</strong></span>
    <span class="seg log-who-seg" role="group" aria-label="Started by"><button type="button" data-who="all" aria-pressed="true">All</button><button type="button" data-who="you" aria-pressed="false" title="What your actions ran: buttons, menus, shortcuts, dialogs">You</button><button type="button" data-who="nyct" aria-pressed="false" title="What nyct ran by itself: refreshing the screen, the fetch timer">nyct</button></span>
    <button type="button" class="log-chip" data-reads aria-pressed="false" title="Reads: status, log, diff and the rest nyct runs to draw the screen">${ic("eye")}Reads</button>
    <button type="button" class="log-chip log-chip--err" data-errs aria-pressed="false">${ic("circle-alert")}Failed</button>
    <button type="button" class="icon-btn log-fold-all" data-fold-log aria-label="Collapse all" title="Collapse all">${ic("chevrons-down-up")}</button>
    <button type="button" class="icon-btn" data-clear-log aria-label="Clear the log" title="Clear the log">${ic("broom")}</button>
    <button type="button" class="icon-btn" data-close-log aria-label="Close the command log" title="Close  ⌘J">${ic("x")}</button></header>
  <ol class="log-list">${D.commandLog.map(logRow).join("")}</ol>
  <p class="log-empty log-cleared" hidden>Cleared. Commands nyct runs from now on show here.</p>
</section>`;
}

// the foot bar of the work area: the last command nyct ran; opens the log (⌘J). Its top edge is the log's grip
// while the log is closed: drag it up, or press ↑, and the log opens
export function logbar() {
  const e = D.commandLog.find((x) => x.write) ?? D.commandLog[0];
  return `<div class="lb-grip" data-log-grip role="separator" aria-orientation="horizontal" aria-controls="log" aria-label="Resize the command log" tabindex="0"></div><button type="button" class="logbar" data-open-log aria-controls="log" aria-expanded="false" title="Command log  ⌘J">${ic("square-terminal")}<span class="lb-label">Last command</span><code>${esc(e.args)}</code><span class="lb-meta num"><span class="ok">exit ${e.code}</span> ${e.ms} ms</span>${ic("chevron-up")}</button>`;
}
