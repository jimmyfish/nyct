// Worktrees, a proposal: every checkout of ledger-api on this machine, one folder per branch. The data is
// worktrees-data.json, recorded by make-worktree-demo.mjs from real `git worktree` runs on the demo repository.
import * as D from "./data.mjs";
import { doc, strip, rail, repoBar, overlays, logbar, ask, ic, st, esc, short, plural, when, full, iso, base, dir } from "./kit.mjs";

const W = D.worktrees;
const nameOf = (t) => (t.folder === "." ? W.main : base(t.folder));
const pathOf = (t) => `${W.parent}/${nameOf(t)}`;
const here = W.trees.find((t) => t.folder === ".");
const others = W.trees.filter((t) => t !== here);
const gone = others.filter((t) => t.prunable !== null);
const live = others.filter((t) => t.prunable === null);
const vat = W.trees.find((t) => t.branch === "fix/vat-rounding");
const parquet = gone[0];
// porcelain v1 XY to the preview's status letter
const letter = (s) => (s === "??" ? "N" : s[0] !== " " ? s[0] : s[1]);
const stateOf = (s) => (s === "??" ? "New, not tracked yet" : s[0] !== " " ? "In the next commit" : "Changed, not in the next commit");
const what = (t) => (t.prunable !== null ? "folder is gone" : t.branch ? esc(t.branch) : `${esc(t.describe ?? short(t.head))}, detached`);

const badges = (t, { loading = false } = {}) => {
  if (t.prunable !== null) return `<span class="sub-flag" title="The folder is gone">${ic("circle-alert")}<span class="visually-hidden">The folder is gone</span></span>`;
  const mark = t === here ? `<span class="here-mark" title="Open in this window">${ic("circle-dot")}<span class="visually-hidden">Open in this window</span></span>` : "";
  if (loading) return `${mark}<span class="wt-skel" aria-hidden="true"></span>`;
  const n = t.files.length;
  return `<span class="ab num">${t.locked !== null ? `<span title="Locked: ${esc(t.locked)}">${ic("lock")}<span class="visually-hidden">Locked</span></span>` : ""}${n ? `<span title="${plural(n, "file")} not committed">${ic("file-pen-line")}${n}</span>` : ""}${t.ahead ? `<span title="${plural(t.ahead, "commit")} not on origin">${ic("arrow-up")}${t.ahead}</span>` : ""}${t.branch && !t.onOrigin ? `<span class="ab-note" title="This branch is not on origin">local</span>` : ""}</span>${mark}`;
};
const row = (t, sel, opts) => `<div class="row commit" data-ctx="worktree"${t === here ? " data-here" : ""}${t.locked !== null ? " data-locked" : ""}${t.prunable !== null ? " data-gone" : ""}${t !== here && t.locked === null && t.prunable === null ? " data-removable" : ""}${t === sel ? ' aria-current="page"' : ""}><a class="row-main" href="./${t === parquet ? "worktrees-gone" : "worktrees"}.html">
      <span class="c-text"><span class="name">${esc(nameOf(t))}</span><span class="c-who">${what(t)}</span></span>
      <span class="c-end">${badges(t, opts)}</span>
    </a></div>`;
const group = (label, list, sel, opts) => list.length ? `<div class="row group"><span class="group-name">${label}</span><span class="count">${list.length}</span></div>\n    ${list.map((t) => row(t, sel, opts)).join("\n    ")}` : "";

function sidebar(sel, { empty = false, loading = false } = {}) {
  const dirty = live.filter((t) => t.files.length).length, locked = live.filter((t) => t.locked !== null).length;
  return `  <div class="side-head"><h2>Worktrees</h2></div>
  <div class="side-tools"><div class="search">${ic("search")}<input class="field" placeholder="Find a worktree" aria-label="Find a worktree"></div><button type="button" class="icon-btn icon-btn--filled" title="Add a worktree" aria-label="Add a worktree" data-open="wt-add">${ic("plus")}</button></div>
  ${empty ? "" : `<p class="side-sum">${loading ? "Reading each folder…" : `${plural(others.length, "other worktree")}: ${dirty} with files not committed, ${locked} locked, ${gone.length} with ${gone.length === 1 ? "its folder" : "their folders"} gone.`}</p>`}
  <div class="tree" role="list">
    ${group("This window", [here], sel, { loading })}
    ${empty ? `<div class="empty wt-none"><span>No other worktrees yet.</span></div>` : `${group("Other worktrees", live, sel, { loading })}
    ${group("To clean up", gone, sel, { loading })}`}
  </div>
  <div class="side-foot">${ic("info")}<span>A branch can be checked out in one worktree at a time.</span></div>`;
}

const frame = ({ screen, title, side, work, extra = "", subs }) => doc({ title, screen, body: `${strip()}
${rail("worktrees", { worktrees: subs })}
<div class="panel">
<aside class="sidebar">
  <div class="side-resize" role="separator" aria-orientation="vertical" aria-label="Resize sidebar"></div>
  ${repoBar()}
${side}
</aside>
<main class="work">
${work}
${logbar()}
</main>
</div>
${overlays()}
${addDialog()}
${extra}` });

const skelRows = (cols, n) => Array.from({ length: n }, () => `<tr aria-hidden="true">${cols.map((w) => `<td><span class="wt-skel" style="--w:${w}"></span></td>`).join("")}</tr>`).join("");

// the selected worktree: what is in it, and what removing it would and would not take
function vatWork({ loading = false } = {}) {
  const t = vat, n = t.files.length;
  return `<div class="request-line">
  <div class="url-field commit-field"><span class="cf-subj">${esc(pathOf(t))}</span><span class="cf-branch">${ic("git-branch")}${esc(t.branch)}</span><span class="cf-hash num">${short(t.head)}</span></div>
  <div class="joined" data-menu-host>
    <button type="button" class="btn btn--primary" title="Opens in a new tab, with its own Changes, History and Branches">${ic("external-link")}Open</button>
    <button type="button" class="btn btn--primary joined-tail" aria-haspopup="menu" aria-expanded="false" aria-label="More for this worktree" data-menu="wt-more">${ic("chevron-down")}</button>
    <div class="menu" id="menu-wt-more" role="menu" hidden>
      <button type="button" role="menuitem">${ic("folder-open")}Show in Finder</button>
      <button type="button" role="menuitem">${ic("square-terminal")}Open in Terminal</button>
      <button type="button" role="menuitem">${ic("copy")}Copy path</button>
      <button type="button" role="menuitem">${ic("lock")}Lock…</button>
      <hr>
      <button type="button" role="menuitem" class="danger" data-open="wt-remove">${ic("trash-2")}Remove worktree…</button>
    </div>
  </div>
</div>
<div class="req-title">
  <span class="name name--static">${esc(nameOf(t))}</span>
  <span class="path">last commit <time datetime="${iso(t.last.time)}" title="${full(t.last.time)}">${when(t.last.time)}</time> by ${esc(t.last.author)}</span>
  <span class="rt-end rt-warn">${ic("triangle-alert")}<span>${esc(t.branch)} is only on this machine</span><button type="button" class="link">Push it</button></span>
</div>
<div class="subtabs">
  <button type="button" class="subtab" aria-pressed="true">Not committed${loading ? "" : `<span class="n">${n}</span>`}</button>
  <button type="button" class="subtab" aria-pressed="false">Not on main<span class="n">${t.log.length}</span></button>
</div>
<div class="section">
  <div class="grid-box"><table class="grid">
    <thead><tr><th scope="col">File</th><th scope="col">State</th></tr></thead>
    <tbody>${loading ? skelRows(["16rem", "10rem"], 2) : t.files.map((f, i) => `<tr${i === 0 ? ' aria-selected="true"' : ""}><td class="wt-file">${st(letter(f.st))}<span class="muted">${esc(dir(f.path))}/</span>${esc(base(f.path))}</td><td>${stateOf(f.st)}</td></tr>`).join("")}</tbody>
  </table></div>
  ${loading ? `<p class="visually-hidden" role="status">Reading ${esc(nameOf(t))}…</p>` : `<h3 class="sec-h">If you remove it</h3>
  <ul class="forecast">
    <li>${ic("archive")}<span>nyct stashes the ${plural(n, "file")} not committed first. Bring them back from Stashes, in any worktree</span></li>
    <li>${ic("git-branch")}<span><code>${esc(t.branch)}</code> stays, with its ${plural(t.log.length, "commit")}. Open it again here or in a new worktree</span></li>
    <li>${ic("trash-2")}<span>The folder goes, with anything git ignores in it, such as build output</span></li>
  </ul>`}
</div>`;
}

// ---------- the Add dialog: pick what to check out, then where the folder goes ----------
function addDialog({ id = "wt-add", pick = "fix/rounding-half-even", folder, error = "" } = {}) {
  const at = new Map(W.trees.filter((t) => t.branch).map((t) => [t.branch, t]));
  const locals = [...new Set([...D.snap.refs.filter((r) => r.kind === "local").map((r) => r.name), ...at.keys()])].sort((a, b) => (a === "main" ? -1 : b === "main" ? 1 : a.localeCompare(b)));
  const tag = (b) => { const t = at.get(b); if (!t) return ""; return t === here ? `<span class="qo-tag">open in this window</span>` : t.prunable !== null ? `<span class="qo-tag qo-tag--warn">${ic("circle-alert")}clean up ${esc(nameOf(t))} first</span>` : `<span class="qo-tag">open in ${esc(nameOf(t))}</span>`; };
  const dest = folder ?? `${W.parent}/${W.main}-${pick.split("/").pop()}`;
  return `<div class="backdrop" id="${id}" hidden>
  <div class="dialog ask wt-add" role="dialog" aria-modal="true" aria-labelledby="${id}-h">
    <header class="ask-head"><span class="ask-badge">${ic("folder-plus")}</span><div><h3 id="${id}-h">Add a worktree</h3><p>Another folder of ${esc(W.main)}, with its own branch checked out. Your work on ${esc(here.branch)} stays where it is.</p></div></header>
    <span class="seg seg--lg wt-mode" role="group" aria-label="What to check out"><button type="button" aria-pressed="true">Branch</button><button type="button" aria-pressed="false">New branch</button><button type="button" aria-pressed="false">Tag or commit</button></span>
    <ul class="qo-list wt-branches" role="listbox" aria-label="Branches">
      ${locals.map((b) => `<li role="option" aria-selected="${b === pick}"${at.has(b) ? ' aria-disabled="true"' : ""}>${ic("git-branch")}<span class="qo-name">${esc(b)}</span>${tag(b)}</li>`).join("\n      ")}
    </ul>
    <label>Folder<span class="wt-folder"><input class="field" value="${esc(dest)}" spellcheck="false"${error ? ` aria-invalid="true" aria-describedby="${id}-err"` : ""}><button type="button" class="btn">Choose…</button></span></label>
    ${error ? `<p class="wt-err" id="${id}-err">${ic("circle-alert")}<span>${error}</span></p>` : ""}
    <label class="ask-check"><input type="checkbox" checked>Open it in a new tab</label>
    ${error ? "" : `<p class="ask-note">Runs <code>git worktree add ../${esc(base(dest))} ${esc(pick)}</code></p>`}
    <footer class="ask-act"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn--primary" data-close${error ? ' aria-disabled="true"' : ""}>${ic("folder-plus")}Add worktree</button></footer>
  </div>
</div>`;
}

const removeDialog = () => ask({ id: "wt-remove", tone: "danger", icon: "trash-2", title: `Remove ${esc(nameOf(vat))}?`, sub: "The folder goes. The branch and its commits stay.",
  item: `${ic("folder-git-2")}<div><strong>${esc(pathOf(vat))}</strong><span>${esc(vat.branch)}, ${plural(vat.files.length, "file")} not committed</span></div>`,
  rows: [["archive", `nyct stashes the ${plural(vat.files.length, "file")} first`, "ok"], ["git-branch", `${esc(vat.branch)} stays, with its ${plural(vat.log.length, "commit")}`, "ok"], ["trash-2", "Files git ignores in the folder go too"]],
  body: `<label class="ask-check"><input type="checkbox" checked>Stash the ${plural(vat.files.length, "file")} not committed first</label>`,
  cancel: "Keep it", go: "Remove worktree", goIcon: "trash-2", danger: true });

function full_() {
  return frame({ screen: "worktrees", title: "Worktrees, ledger-api, nyct", side: sidebar(vat), work: vatWork(), extra: removeDialog(), subs: others.length });
}

function loading() {
  return frame({ screen: "worktrees-loading", title: "Worktrees, loading, nyct", side: sidebar(vat, { loading: true }), work: vatWork({ loading: true }), subs: others.length });
}

function empty() {
  const work = `<div class="section"><div class="empty es-big">
  <span class="es-icon">${ic("folder-plus", "ico-lg")}</span>
  <strong>Work on two branches at once</strong>
  <span>A worktree is a second folder of ${esc(W.main)} with another branch checked out. Review or fix something there, and leave ${esc(here.branch)} as it is here.</span>
  <span class="es-actions"><button type="button" class="btn btn--primary" data-open="wt-add">${ic("folder-plus")}Add a worktree</button></span>
</div></div>`;
  return frame({ screen: "worktrees-empty", title: "Worktrees, none yet, nyct", side: sidebar(here, { empty: true }), work, subs: 0 });
}

// a worktree whose folder was deleted outside nyct: git still holds its branch until it is pruned
function goneWork() {
  const t = parquet;
  const work = `<div class="request-line">
  <div class="url-field commit-field"><span class="cf-subj">${esc(pathOf(t))}</span><span class="cf-branch">${ic("git-branch")}${esc(t.branch)}</span><span class="cf-hash num">${short(t.head)}</span></div>
  <button type="button" class="btn btn--primary" title="Runs git worktree prune">${ic("wrench")}Clean up</button>
  <button type="button" class="btn" title="If the folder was moved, point git at it: git worktree repair">${ic("folder-open")}Find the folder…</button>
</div>
<div class="req-title">
  <span class="name name--static">${esc(nameOf(t))}</span>
  <span class="rt-end rt-warn">${ic("circle-alert")}<span>Git says: ${esc(t.prunable)}</span></span>
</div>
<div class="section"><div class="empty es-big">
  <span class="es-icon">${ic("circle-alert", "ico-lg")}</span>
  <strong>The folder is gone</strong>
  <span>${esc(pathOf(t))} was deleted or moved outside nyct. Until you clean up, git keeps ${esc(t.branch)} checked out there, so no other worktree can open it.</span>
  <span class="es-actions"><button type="button" class="btn btn--primary">${ic("wrench")}Clean up</button><button type="button" class="btn">${ic("folder-open")}Find the folder…</button></span>
</div>
  <ul class="forecast">
    <li>${ic("git-branch")}<span>Clean up keeps <code>${esc(t.branch)}</code> and its commits. Only git's record of the folder goes</span></li>
  </ul>
</div>`;
  return frame({ screen: "worktrees-gone", title: "Worktrees, folder gone, nyct", side: sidebar(t), work, subs: others.length });
}

const withOpen = (html, id) => html.replace("<body", `<body data-open-on-load="${id}"`);

export const worktreePages = () => [
  { file: "worktrees.html", html: full_() },
  { file: "worktrees-loading.html", html: loading() },
  { file: "worktrees-empty.html", html: empty() },
  { file: "worktrees-gone.html", html: goneWork() },
  { file: "worktrees-add.html", html: withOpen(full_(), "wt-add") },
  { file: "worktrees-add-taken.html", html: withOpen(full_().replace("</body>", `${addDialog({ id: "wt-add-taken", pick: "main", folder: `${W.parent}/${W.main}-gzip`, error: `${esc(W.main)}-gzip already exists. It is the worktree for feat/gzip-export. Pick another folder.` })}\n</body>`), "wt-add-taken") },
  { file: "worktrees-remove.html", html: withOpen(full_(), "wt-remove") },
];
