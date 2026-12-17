// The screens of the nyct preview, in the ypacapy and voidHTTP kit. Each returns the whole document.
import * as D from "./data.mjs";
import { homePages } from "./home-pages.mjs";
import { homeShelvesPages, shelves } from "./home-shelves-pages.mjs";
import { addPages } from "./add-pages.mjs";
import { homeMenuPages } from "./home-menu-pages.mjs";
import { iconPages } from "./icon-pages.mjs";
import { worktreePages } from "./worktree-pages.mjs";
import { tabPages } from "./tab-pages.mjs";
import { actionsDialog, proposal as actionsProposal } from "./actions-pages.mjs";
import * as G from "./graph-pages.mjs";
import { cliPages } from "./cli-pages.mjs";
import { doc, strip, rail, repoBar, commitLine, diffEditor, diffStat, overlays, logbar, ask, ic, st, esc, short, plural, when, dayGroup, full, iso, base, dir, pathTree, folderRow, highlight, extOf, MINUS } from "./kit.mjs";

const H = D.snap.head;
const HEAD = D.byHash.get(H.hash);
const LIN = D.lineage["HEAD|main"];
const MAIN_FC = D.forecast[`${H.branch}|main`];

function files() {
  return D.snap.changes.map((c) => {
    const untracked = c.kind === "untracked";
    const staged = !untracked && c.x !== ".";
    const letter = untracked ? "N" : c.x !== "." ? c.x : c.y;
    return { ...c, untracked, staged, letter };
  });
}
const shell = ({ screen, title, active, sidebar, work, env = "", extra = "" }) => doc({ title, screen, body: `${strip()}
${rail(active)}
<div class="panel">
<aside class="sidebar">
  <div class="side-resize" role="separator" aria-orientation="vertical" aria-label="Resize sidebar"></div>
  ${env}
${sidebar}
</aside>
<main class="work">
${work}
${logbar()}
</main>
</div>
${overlays()}
${extra}` });
// what the branch line under the commit line says about origin and main
const whereLine = () => `<div class="req-title">
  <button type="button" class="name" data-open="switch">${esc(H.branch)}</button>
  <span class="path">tracks ${esc(H.upstream)}, ${plural(H.ahead, "commit")} not pushed</span>
  <span class="rt-end">${ic("git-merge")}<span>main has ${plural(LIN.behind_count, "new commit")}${MAIN_FC.clean ? ", no conflicts" : ""}.</span><button type="button" class="link" data-open="ask-merge">Merge main in</button></span>
</div>`;

// ---------- Changes ----------
// the changed files as a folder tree; a folder's box includes or leaves out everything inside it
const STEP = 16;
// a file tree with checkboxes steps 24px a level: a child's checkbox lands under its folder's caret
const FILE_STEP = 24;
function fileTree(fl, cur) {
  return pathTree(fl).map((e) => e.folder
    ? folderRow(e, { indent: e.depth * FILE_STEP, check: `<label class="row-check" title="Include every file in ${esc(e.path)}"><input type="checkbox" data-folder-box aria-label="Include every file in ${esc(e.path)}"></label>` })
    : `<div class="row file" data-ctx="file" data-in="${esc(e.in)}" style="--indent:${e.depth * FILE_STEP}px"${e.item.staged ? " data-staged" : ""}${e.item.untracked || e.item.letter === "N" ? " data-untracked" : ""}${e.item === cur ? ' aria-current="page"' : ""}>
      <label class="row-check" title="Include in the commit"><input type="checkbox"${e.item.staged ? " checked" : ""} aria-label="Include ${esc(e.item.path)} in the commit"></label>
      <button type="button" class="row-main">${st(e.item.letter)}<span class="name">${esc(e.name)}</span></button>
      <button type="button" class="icon-btn row-more" aria-label="More for ${esc(e.name)}" aria-haspopup="menu" title="More, or right-click the row">${ic("ellipsis")}</button>
    </div>`).join("\n    ");
}
function changes({ empty = false, as, extra = "", tab = "diff" } = {}) {
  const fl = empty ? [] : files();
  const sel = fl[0];
  const inc = fl.filter((f) => f.staged).length;
  const sidebar = `  <div class="side-head"><h2>Changes</h2>${fl.length ? `<span class="side-acts"><button type="button" class="icon-btn" data-fold-all title="Collapse all" aria-label="Collapse all">${ic("chevrons-down-up")}</button><button type="button" class="btn btn--quiet side-btn" title="Put every change aside without committing" data-open="ask-stash">${ic("archive")}Stash</button><button type="button" class="icon-btn" title="Discard every change…" aria-label="Discard every change">${ic("undo-2")}</button></span>` : ""}</div>
  ${fl.length ? `<div class="side-tools"><div class="search">${ic("search")}<input class="field" placeholder="Filter files" aria-label="Filter changed files"></div></div>
  <div class="tree" role="list">
    <div class="row group" data-ctx="grp-changes"><label class="row-check" title="Include every file"><input type="checkbox" data-all aria-label="Include every file"></label><span class="group-name">${plural(fl.length, "changed file")}</span><span class="count">${inc} in the commit</span></div>
    ${fileTree(fl, sel)}
  </div>` : `<div class="tree"><div class="empty"><span class="es-icon">${ic("circle-check", "ico-lg")}</span><strong>No changes</strong><span>Your files match ${short(H.hash)}.</span></div></div>`}
  <div class="side-foot">${ic("git-commit-horizontal")}<span><span class="num">${short(H.hash)}</span> is your last commit, not pushed yet.</span><button type="button" class="link">Undo it</button></div>`;
  const pane = sel ? `<div class="subtabs">
  <button type="button" class="subtab" data-href="./changes.html" aria-pressed="${tab === "diff"}">Diff<span class="n">2</span></button>
  <button type="button" class="subtab" data-href="./changes-with-file.html" aria-pressed="${tab === "with"}">File with changes</button>
  <button type="button" class="subtab" aria-pressed="false">Whole file</button>
  <span class="push sub-tools">
    <span class="seg" role="group" aria-label="Diff layout"><button type="button" aria-pressed="true">Unified</button><button type="button" aria-pressed="false">Side by side</button></span><button type="button" class="icon-btn wrap-btn" data-wrap aria-pressed="false" title="Wrap long lines" aria-label="Wrap long lines">${ic("wrap-text")}</button>
    <button type="button" class="icon-btn" title="Show in Finder" aria-label="Show in Finder">${ic("folder-open")}</button>
    <button type="button" class="icon-btn" title="Discard changes to this file…" aria-label="Discard changes to this file" data-open="ask-discard">${ic("undo-2")}</button>
  </span>
</div>
<div class="section">
  <div class="file-head">${st(sel.letter)}<span class="fh-path"><span class="muted">${esc(dir(sel.path))}/</span><strong>${esc(base(sel.path))}</strong></span>${diffStat(D.worktreeDiffs[`${sel.path}|false|false`])}<span class="fh-state">Not in the commit yet</span><span class="fh-tip">Click a line to pick it. Shift-click picks a range.</span></div>
  ${tab === "with" ? diffEditor(D.fullFileDiffs[`${sel.path}|false`], sel.path, { pick: true, whole: true }) : diffEditor(D.worktreeDiffs[`${sel.path}|false|false`], sel.path, { pick: true, full: D.fullFileDiffs[`${sel.path}|false`] })}
</div>` : `<div class="section"><div class="empty es-big">
  <span class="es-icon">${ic("arrow-up", "ico-lg")}</span>
  <strong>Nothing to commit</strong>
  <span>${plural(H.ahead, "commit")} on ${esc(H.branch)} ${H.ahead === 1 ? "is" : "are"} not on origin yet: ${esc(HEAD.subject)}.</span>
  <span class="es-actions"><button type="button" class="btn btn--primary">${ic("arrow-up")}Push ${plural(H.ahead, "commit")}</button><button type="button" class="btn" data-open="ask-merge">${ic("git-merge")}Merge main in</button></span>
</div></div>`;
  const env = repoBar();
  // the branch line heads the work area, the diff takes the middle, the commit box sits at the bottom
  const work = `${whereLine()}
${pane}
${empty
    ? commitLine({ disabled: true, placeholder: "Nothing to commit", btn: "Commit", primary: false, title: "Change a file first" })
    : commitLine({ count: inc, disabled: !inc, title: "Tick a file first" })}`;
  return shell({ screen: as ?? (empty ? "changes-empty" : tab === "with" ? "changes-with-file" : "changes"), title: `Changes, ${H.branch}, nyct`, active: "changes", sidebar, work, env, extra });
}

// ---------- Blocked by your edits: git stops a pull or merge before it starts ----------
// "Your local changes to the following files would be overwritten by merge ... Aborting". Nothing was merged, so this
// is not a conflict (no merge --continue): nyct reads git's file list and offers what Fork offers, stash them and go
// on (the stash stays in Stashes for the user to apply), or discard them and go on.
function blocked({ id, verb, what, src }) {
  const hit = [{ letter: "M", path: "README.md" }];
  const rows = hit.map((f) => `<li>${st(f.letter)}<span class="pb-path">${dir(f.path) ? `<span class="muted">${esc(dir(f.path))}/</span>` : ""}<b>${esc(base(f.path))}</b></span></li>`).join("");
  const extra = `<div class="backdrop" id="${id}" hidden>
  <div class="dialog ask" role="dialog" aria-modal="true" aria-labelledby="${id}-h">
    <header class="ask-head"><span class="ask-badge" data-tone="warn">${ic("triangle-alert")}</span><div><h3 id="${id}-h">${what} would overwrite your edits</h3><p>${src} ${hit.length === 1 ? "changes a file" : "changes files"} you have edited. Git stopped before it started, so nothing changed.</p></div></header>
    <ul class="ask-rows pb-files">${rows}</ul>
    <p class="ask-note">Stash and ${verb} keeps your edits in Stashes. Apply them yourself when you want them back.</p>
    <footer class="ask-act pb-act"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn btn--danger" data-close title="Your edits to these files are gone for good">${ic("undo-2")}Discard and ${verb}</button><button type="button" class="btn btn--primary" data-close>${ic("archive")}Stash and ${verb}</button></footer>
  </div>
</div>`;
  return changes({ as: id.replace("ask-", ""), extra }).replace("<body", `<body data-open-on-load="${id}"`);
}

// ---------- History ----------
function history() {
  const tags = new Map(D.snap.refs.filter((r) => r.kind === "tag").map((r) => [r.hash, r.name]));
  const sel = D.history[0];
  let last = "";
  const rows = D.history.map((c, i) => {
    const g = dayGroup(c.time);
    const head = g !== last ? `<div class="day">${g}</div>` : "";
    last = g;
    const unpushed = !D.pushedSet.has(c.hash);
    return `${head}<div class="row commit" data-ctx="commit"${unpushed ? "" : " data-pushed"}${i === 0 ? ' aria-current="page"' : ""}><button type="button" class="row-main">
      <span class="c-text"><span class="name">${esc(c.subject)}</span><span class="c-who">${esc(c.author)}${c.parents.length > 1 ? ", merge" : ""}</span></span>
      <span class="c-end">${unpushed ? `<span class="c-out" title="Not pushed yet">${ic("arrow-up")}<span class="visually-hidden">Not pushed yet</span></span>` : ""}${tags.has(c.hash) ? `<span class="ref-tag">${ic("tag")}${esc(tags.get(c.hash))}</span>` : ""}<time class="htime" datetime="${iso(c.time)}" title="${full(c.time)}">${when(c.time)}</time></span>
    </button></div>`;
  }).join("\n    ");
  const sidebar = `  <div class="side-head"><h2>History</h2><span class="side-acts"><button type="button" class="icon-btn" title="Fetch from origin" aria-label="Fetch from origin">${ic("refresh-cw")}</button></span></div>
  <div class="side-tools"><div class="search">${ic("search")}<input class="field" placeholder="Message, author or hash" aria-label="Find a commit"></div></div>
  <div class="side-scope">${ic("git-branch")}<span>${esc(H.branch)}</span><span class="count">${D.history.length}</span></div>
  <div class="tree" role="list">
    ${rows}
  </div>`;
  const env = repoBar();
  const { work, extra } = commitWork(sel);
  return shell({ screen: "history", title: `History, ${H.branch}, nyct`, active: "history", sidebar, work, env, extra });
}

// the picked commit in the work area: its line, its author, its files and the diff (History, and the Graph screen's lower half)
export function commitWork(sel, S = D) {
  const det = S.details[sel.hash];
  const fd = S.commitDiffs[sel.hash];
  const raw = typeof fd === "string" ? fd : fd?.[det.files[0].path];
  const unpushed = !S.pushedSet.has(sel.hash);
  const work = `<div class="request-line">
  <div class="url-field commit-field"><span class="cf-hash num">${short(sel.hash)}</span><span class="cf-subj">${esc(sel.subject)}</span><button type="button" class="icon-btn" title="Copy the full hash" aria-label="Copy the full hash">${ic("copy")}</button></div>
  <div class="joined" data-menu-host>
    <button type="button" class="btn" title="${unpushed ? "Not pushed yet, so its changes go back to Changes" : "Already on origin. Use Revert"}"${unpushed ? "" : ' aria-disabled="true"'}>${ic("undo-2")}Undo commit</button>
    <button type="button" class="btn joined-tail" aria-haspopup="menu" aria-expanded="false" aria-label="More for this commit" data-menu="commit-more">${ic("chevron-down")}</button>
    <div class="menu" id="menu-commit-more" role="menu" hidden>
      <button type="button" role="menuitem" data-open="ask-edit"${unpushed ? "" : ' aria-disabled="true" title="Already on origin. Changing it would rewrite what others have."'}>${ic("file-pen-line")}Edit message…</button>
      <button type="button" role="menuitem">${ic("rotate-ccw")}Revert, as a new commit</button>
      <button type="button" role="menuitem">${ic("git-branch-plus")}New branch from here…</button>
      <button type="button" role="menuitem">${ic("tag")}Tag this commit…</button>
      <hr>
      <button type="button" role="menuitem">${ic("eye")}Check out this commit</button>
    </div>
  </div>
</div>
<div class="req-title">
  <span class="name name--static">${esc(sel.author)}</span>
  <span class="path">${esc(sel.email)}, <time datetime="${iso(sel.time)}">${full(sel.time)}</time>, parent <a class="link" href="#">${short(sel.parents[0])}</a></span>
  ${unpushed ? `<span class="rt-end">${ic("arrow-up")}<span>Not pushed yet, so Undo puts its changes back in Changes.</span></span>` : ""}
</div>
<div class="subtabs">
  <button type="button" class="subtab" aria-pressed="true">Files<span class="n">${det.files.length}</span></button>
  <button type="button" class="subtab" aria-pressed="false">Message</button>
  <span class="push sub-tools"><span class="seg" role="group" aria-label="Diff layout"><button type="button" aria-pressed="true">Unified</button><button type="button" aria-pressed="false">Side by side</button></span><button type="button" class="icon-btn wrap-btn" data-wrap aria-pressed="false" title="Wrap long lines" aria-label="Wrap long lines">${ic("wrap-text")}</button></span>
</div>
<div class="section">
  <div class="modes" role="group" aria-label="Files in this commit">${det.files.map((f, i) => `<button type="button" class="mode" data-ctx="cfile" aria-pressed="${i === 0}">${esc(base(f.path))}<span class="mode-stat num"><span class="add">+${f.add}</span> <span class="del">${MINUS}${f.del}</span></span></button>`).join("")}</div>
  <div class="file-head">${st("M")}<span class="fh-path"><span class="muted">${esc(dir(det.files[0].path))}/</span><strong>${esc(base(det.files[0].path))}</strong></span></div>
  ${raw ? diffEditor(raw, det.files[0].path) : ""}
</div>`;
  const extra = ask({ id: "ask-edit", tone: "info", icon: "file-pen-line", title: `Edit the message of ${short(sel.hash)}?`,
    sub: "Only the message changes. The files stay as they are. It is not pushed yet, so nobody else has it.",
    body: `<label>Summary<input class="field" value="${esc(sel.subject)}" maxlength="200"></label><label>Description<textarea class="field ask-desc" placeholder="Optional. Why you changed it, what it fixes.">${esc(det.body || "")}</textarea></label>`,
    go: "Save message", goIcon: "check" });
  return { work, extra };
}

// ---------- Branches ----------
function reach(from) { const s = new Set(), stck = [from]; while (stck.length) { const h = stck.pop(); if (!h || s.has(h) || !D.byHash.has(h)) continue; s.add(h); stck.push(...D.byHash.get(h).parents); } return s; }
function branches() {
  const locals = D.snap.refs.filter((r) => r.kind === "local");
  const remotes = D.snap.refs.filter((r) => r.kind === "remote");
  const tags = D.snap.refs.filter((r) => r.kind === "tag").reverse();
  const selName = "feat/gzip-export";
  const selRef = locals.find((r) => r.name === selName);
  const there = reach(selRef.hash);
  const onlyThere = D.log.filter((c) => there.has(c.hash) && !D.headSet.has(c.hash));
  const onlyHere = D.log.filter((c) => D.headSet.has(c.hash) && !there.has(c.hash));
  const fc = D.forecast[`${H.branch}|${selName}`];
  const tip = D.byHash.get(selRef.hash);
  const counts = (r) => {
    if (r.name === H.branch) return `<span class="here-mark" title="You are here">${ic("circle-dot")}<span class="visually-hidden">You are here</span></span>`;
    const s = reach(r.hash);
    const a = [...s].filter((h) => !D.headSet.has(h)).length, b = [...D.headSet].filter((h) => !s.has(h)).length;
    return `<span class="ab num" title="${a} only there, ${b} only on ${esc(H.branch)}">${a ? `<span>${ic("arrow-down")}${a}</span>` : ""}${b ? `<span>${ic("arrow-up")}${b}</span>` : ""}</span>`;
  };
  const brow = (r, indent, icon, name = r.name) => `<div class="row" data-ctx="branch"${r.name === H.branch ? " data-here" : ""} style="--indent:${indent}px"${r.name === selName ? ' aria-current="page"' : ""}><button type="button" class="row-main">${ic(icon, "folder")}<span class="name${r.name === H.branch ? " is-here" : ""}">${esc(name)}</span>${counts(r)}</button><button type="button" class="icon-btn row-more" aria-label="More for ${esc(name)}" aria-haspopup="menu" title="More, or right-click the row">${ic("ellipsis")}</button></div>`;
  const group = (label, n, icon) => `<div class="row collection" data-ctx="grp-${{ Local: "local", origin: "origin", Tags: "tags" }[label]}"><button type="button" class="row-main" aria-expanded="true" data-group>${ic("chevron-right", "caret")}${ic(icon, "folder")}<span class="name">${label}</span><span class="count">(${n})</span></button></div>`;
  const sidebar = `  <div class="side-head"><h2>Branches</h2><span class="side-acts"><button type="button" class="icon-btn" data-fold-all title="Collapse all" aria-label="Collapse all">${ic("chevrons-down-up")}</button></span></div>
  <div class="side-tools"><div class="search">${ic("search")}<input class="field" placeholder="Find a branch or tag" aria-label="Find a branch or tag"></div><button type="button" class="icon-btn icon-btn--filled" title="New branch  ⌘⇧N" aria-label="New branch">${ic("plus")}</button></div>
  <div class="tree" role="list">
    ${group("Local", locals.length, "git-branch")}
    ${pathTree(locals, (r) => r.name).map((e) => e.folder ? folderRow(e, { indent: 16 + e.depth * STEP, ctx: "grp-local" }) : brow(e.item, 16 + e.depth * STEP, "git-branch", e.name).replace('<div class="row"', `<div class="row" data-in="${esc(e.in)}"`)).join("\n    ")}
    ${group("origin", remotes.length, "cloud")}
    ${pathTree(remotes, (r) => r.name.replace(/^origin\//, "")).map((e) => e.folder ? folderRow(e, { indent: 16 + e.depth * STEP, ctx: "grp-origin" }) : `<div class="row" data-ctx="remote" data-in="${esc(e.in)}" style="--indent:${16 + e.depth * STEP}px"><button type="button" class="row-main">${ic("git-branch", "folder")}<span class="name">${esc(e.name)}</span><span class="htime">${when(D.byHash.get(e.item.hash).time)}</span></button></div>`).join("\n    ")}
    ${group("Tags", tags.length, "tag")}
    ${tags.map((r) => `<div class="row" data-ctx="tag" style="--indent:16px"><button type="button" class="row-main">${ic("tag", "folder")}<span class="name">${esc(r.name)}</span><span class="htime">${short(r.hash)}</span></button></div>`).join("\n    ")}
  </div>`;
  const conflictFile = fc.conflicts[0];
  const env = repoBar();
  const work = `<div class="request-line">
  <div class="url-field merge-field">
    <span class="select-wrap cl-select"><select aria-label="How to bring it in"><option>Merge</option><option>Rebase</option><option>Squash</option></select>${ic("chevron-down", "select-chev")}</span>
    <span class="mf-text"><strong>${esc(selName)}</strong> into <strong>${esc(H.branch)}</strong></span>
  </div>
  <div class="joined" data-menu-host>
    <button type="button" class="btn btn--primary">${ic("git-merge")}Merge</button>
    <button type="button" class="btn btn--primary joined-tail" aria-haspopup="menu" aria-expanded="false" aria-label="More ways to merge" data-menu="merge">${ic("chevron-down")}</button>
    <div class="menu" id="menu-merge" role="menu" hidden>
      <button type="button" role="menuitem">${ic("git-merge")}Merge, always with a merge commit</button>
      <button type="button" role="menuitem">${ic("git-compare")}Compare only, change nothing</button>
    </div>
  </div>
  <button type="button" class="btn" data-open="switch">${ic("git-branch")}Switch to it</button>
</div>
<div class="req-title">
  <span class="name name--static">${esc(selName)}</span>
  <span class="path">last commit ${when(tip.time)} by ${esc(tip.author)}, also on origin</span>
  <span class="rt-end rt-warn">${ic("triangle-alert")}<span>Merging stops on ${plural(fc.conflicts.length, "file")} for you to decide: <code>${esc(conflictFile)}</code></span><a class="link" href="./conflict.html">See how that looks</a></span>
</div>
<div class="subtabs">
  <button type="button" class="subtab" aria-pressed="true">Only on ${esc(selName)}<span class="n">${onlyThere.length}</span></button>
  <button type="button" class="subtab" aria-pressed="false">Only on ${esc(H.branch)}<span class="n">${onlyHere.length}</span></button>
</div>
<div class="section">
  <div class="grid-box"><table class="grid">
    <thead><tr><th scope="col">Commit</th><th scope="col">Message</th><th scope="col">Author</th><th scope="col" class="r">When</th></tr></thead>
    <tbody>${onlyThere.map((c, i) => `<tr data-ctx="othercommit"${i === 0 ? ' aria-selected="true"' : ""}><td class="num mono">${short(c.hash)}</td><td>${esc(c.subject)}</td><td>${esc(c.author)}</td><td class="r num">${when(c.time)}</td></tr>`).join("")}</tbody>
  </table></div>
  <h3 class="sec-h">What a merge would do</h3>
  <ul class="forecast">
    <li data-tone="warn">${ic("triangle-alert")}<code>${esc(conflictFile)}</code><span>changed on both branches, you pick the lines</span></li>
    <li>${ic("file-diff")}<span>${plural(onlyThere.length, "commit")} ${onlyThere.length === 1 ? "comes" : "come"} in. Nothing goes to origin until you push</span></li>
    <li>${ic("undo-2")}<span>Cancel merge puts every file back while you decide</span></li>
  </ul>
</div>`;
  return shell({ screen: "branches", title: `Branches, ${H.branch}, nyct`, active: "branches", sidebar, work, env });
}

// ---------- Stashes ----------
function stashPage() {
  const S = D.snap.stashes, s = S[0], sd = D.stashDiffs[s.hash], f = sd.files[0];
  const nameOf = (x) => x.subject.replace(/^On [^:]+: /, ""), madeOn = (x) => x.subject.match(/^On ([^:]+):/)?.[1] ?? "";
  const touched = new Set(D.snap.changes.map((c) => c.path));
  const overlap = sd.files.filter((x) => touched.has(x.path));
  const sidebar = `  <div class="side-head"><h2>Stashes</h2></div>
  <div class="side-tools"><div class="search">${ic("search")}<input class="field" placeholder="Find a stash" aria-label="Find a stash"></div><button type="button" class="icon-btn icon-btn--filled" title="Stash your changes" aria-label="Stash your changes" data-open="ask-stash">${ic("plus")}</button></div>
  <div class="tree" role="list">
    ${S.map((x, i) => `<div class="row commit" data-ctx="stash"${i === 0 ? ' aria-current="page"' : ""}><button type="button" class="row-main">
      <span class="c-text"><span class="name">${esc(nameOf(x))}</span><span class="c-who">on ${esc(madeOn(x))}, ${plural(D.stashDiffs[x.hash]?.files.length ?? 0, "file")}</span></span>
      <span class="c-end"><time class="htime" datetime="${iso(x.time)}" title="${full(x.time)}">${when(x.time)}</time></span>
    </button></div>`).join("\n    ")}
  </div>
  <div class="side-foot">${ic("archive")}<span>${plural(D.snap.changes.length, "file")} in Changes now.</span><button type="button" class="link" data-open="ask-stash">Stash them</button></div>`;
  const env = repoBar();
  const work = `<div class="request-line">
  <div class="url-field commit-field"><span class="cf-hash num">${esc(s.name)}</span><span class="cf-subj">${esc(nameOf(s))}</span></div>
  <div class="joined" data-menu-host>
    <button type="button" class="btn btn--primary" title="Put these changes back in Changes. The stash stays.">${ic("archive-restore")}Apply</button>
    <button type="button" class="btn btn--primary joined-tail" aria-haspopup="menu" aria-expanded="false" aria-label="More for this stash" data-menu="stash-more">${ic("chevron-down")}</button>
    <div class="menu" id="menu-stash-more" role="menu" hidden>
      <button type="button" role="menuitem">${ic("archive-restore")}Apply, then delete the stash</button>
      <button type="button" role="menuitem">${ic("git-branch-plus")}New branch from this stash…</button>
      <hr>
      <button type="button" role="menuitem" class="danger" data-open="ask-drop">${ic("trash-2")}Delete this stash…</button>
    </div>
  </div>
</div>
<div class="req-title">
  <span class="name name--static">Made on ${esc(madeOn(s))}</span>
  <span class="path">on top of <a class="link" href="./history.html">${short(sd.base)}</a>, <time datetime="${iso(s.time)}">${full(s.time)}</time></span>
  <span class="rt-end">${ic(overlap.length ? "triangle-alert" : "circle-check")}<span>${overlap.length ? `${plural(overlap.length, "file")} in it also changed in Changes` : `Applies cleanly. None of your ${plural(D.snap.changes.length, "changed file")} is in it.`}</span></span>
</div>
<div class="subtabs">
  <button type="button" class="subtab" aria-pressed="true">Files<span class="n">${sd.files.length}</span></button>
  <span class="push sub-tools"><span class="seg" role="group" aria-label="Diff layout"><button type="button" aria-pressed="true">Unified</button><button type="button" aria-pressed="false">Side by side</button></span><button type="button" class="icon-btn wrap-btn" data-wrap aria-pressed="false" title="Wrap long lines" aria-label="Wrap long lines">${ic("wrap-text")}</button></span>
</div>
<div class="section">
  <div class="file-head">${st(f.letter)}<span class="fh-path"><span class="muted">${esc(dir(f.path))}/</span><strong>${esc(base(f.path))}</strong></span>${diffStat(f.diff)}<span class="fh-state">New file</span></div>
  ${diffEditor(f.diff, f.path)}
</div>`;
  const extra = ask({ id: "ask-drop", tone: "danger", icon: "trash-2", title: "Delete this stash?", sub: `${esc(nameOf(s))}, ${plural(sd.files.length, "file")}, never committed.`,
    rows: [["trash-2", "Its changes go for good"], ["circle-alert", "nyct can't bring a deleted stash back"]],
    cancel: "Keep it", go: "Delete stash", goIcon: "trash-2", danger: true });
  return shell({ screen: "stash", title: `Stashes, ${H.branch}, nyct`, active: "stash", sidebar, work, env, extra });
}

// ---------- Submodules (the second repository, a superproject) ----------
export function submodules({ screen = "submodules", bar = strip("platform") } = {}) {
  const P = D.platform, subs = P.subs;
  const moved = subs.filter((x) => !x.state && x.current !== x.recorded && x.staged !== "A");
  const fresh = subs.filter((x) => x.staged === "A");
  const broken = subs.filter((x) => x.state === "not-initialised" || !x.mapped);
  const same = subs.filter((x) => !x.state && x.current === x.recorded && x.staged !== "A");
  const edited = subs.filter((x) => x.dirty > 0);
  const sel = subs.find((x) => x.path === "mailer");
  const upAB = (x) => (x.upAB || "0\t0").split("\t").map(Number); // [not pushed, not pulled]
  const badges = (x) => {
    if (x.state) return "";
    const [out, inc] = upAB(x);
    return `<span class="ab num">${x.dirty ? `<span title="${plural(x.dirty, "file")} edited inside">${ic("file-pen-line")}${x.dirty}</span>` : ""}${out ? `<span title="${plural(out, "commit")} not on its origin">${ic("arrow-up")}${out}</span>` : ""}${inc ? `<span title="${plural(inc, "commit")} on its origin, not pulled">${ic("arrow-down")}${inc}</span>` : ""}${!x.upstream ? `<span class="ab-note" title="This branch is not on its origin">local</span>` : ""}</span>`;
  };
  const why = (x) => x.state === "not-initialised" ? (x.mapped ? "not set up" : "no .gitmodules entry, no folder")
    : x.staged === "A" ? `added, not committed, ${esc(x.branch)}`
    : x.current === x.recorded ? esc(x.branch)
    : `${x.ahead} newer, ${esc(x.branch)}`;
  const row = (x) => `<div class="row commit" data-ctx="submodule"${x.state || !x.mapped ? " data-broken" : ""}${!x.state && x.current !== x.recorded ? " data-moved" : ""}${x === sel ? ' aria-current="page"' : ""}><button type="button" class="row-main">
      <span class="c-text"><span class="name">${esc(x.path)}</span><span class="c-who" title="${why(x)}">${why(x)}</span></span>
      <span class="c-end">${x.state ? `<span class="sub-flag">${ic("circle-alert")}<span class="visually-hidden">Needs a fix</span></span>` : badges(x)}</span>
    </button></div>`;
  const group = (label, list) => list.length ? `<div class="row group" data-ctx="grp-subs"><span class="group-name">${label}</span><span class="count">${list.length}</span></div>\n    ${list.map(row).join("\n    ")}` : "";
  const sidebar = `  <div class="side-head"><h2>Submodules</h2><span class="side-acts" data-menu-host><button type="button" class="icon-btn" title="Read the submodules again (⌘R)" aria-label="Read the submodules again">${ic("refresh-cw")}</button><button type="button" class="btn btn--quiet side-btn" aria-haspopup="menu" aria-expanded="false" data-menu="subs-all">${ic("tree-structure")}All ${subs.length}${ic("chevron-down")}</button>
    <div class="menu" id="menu-subs-all" role="menu" hidden>
      <button type="button" role="menuitem">${ic("undo-2")}Check out every recorded commit</button>
      <button type="button" role="menuitem">${ic("cloud-download")}Fetch every submodule</button>
      <button type="button" role="menuitem">${ic("arrow-down")}Pull every branch</button>
      <hr>
      <button type="button" role="menuitem">${ic("check")}Record every checked-out commit</button>
    </div></span></div>
  <div class="side-tools"><div class="search">${ic("search")}<input class="field" placeholder="Find a submodule" aria-label="Find a submodule"></div></div>
  <p class="side-sum">${moved.length} moved past their recorded commit, ${edited.length} with edits inside, ${broken.length} to fix.</p>
  <div class="tree" role="list">
    ${group("To fix", broken)}
    ${group("New", fresh)}
    ${group("Moved", moved)}
    ${group("At the recorded commit", same)}
  </div>`;
  const [out] = upAB(sel);
  const log = sel.log;
  const env = repoBar({ branch: P.branch, ahead: 0 });
  const work = `<div class="request-line">
  <div class="url-field commit-field"><span class="cf-subj">${esc(sel.path)}</span><span class="cf-branch">${ic("git-branch")}${esc(sel.branch)}</span><span class="cf-hash num">${esc(sel.current)}</span></div>
  <div class="joined" data-menu-host>
    <button type="button" class="btn btn--primary" title="Point ${esc(P.name)} at ${esc(sel.current)}. It goes in ${esc(P.name)}'s next commit.">${ic("check")}Record ${esc(sel.current)}</button>
    <button type="button" class="btn btn--primary joined-tail" aria-haspopup="menu" aria-expanded="false" aria-label="More for this submodule" data-menu="sub-more">${ic("chevron-down")}</button>
    <div class="menu" id="menu-sub-more" role="menu" hidden>
      <button type="button" role="menuitem">${ic("undo-2")}Check out the recorded commit, ${esc(sel.recorded)}</button>
      <button type="button" role="menuitem">${ic("cloud-download")}Fetch</button>
      <button type="button" role="menuitem">${ic("arrow-down")}Pull ${esc(sel.branch)}</button>
      <button type="button" role="menuitem">${ic("arrow-up")}Push ${esc(sel.branch)}</button>
      <hr>
      <button type="button" role="menuitem" class="danger">${ic("trash-2")}Remove from ${esc(P.name)}…</button>
    </div>
  </div>
  <a class="btn" href="./submodule-repo.html" title="Opens in a new tab, with its own Changes, History and Branches">${ic("external-link")}Open as repository</a>
</div>
<div class="req-title">
  <span class="name name--static">Recorded ${esc(sel.recorded)}</span>
  <span class="path">checked out ${esc(sel.current)}, ${plural(sel.ahead, "commit")} newer</span>
  ${out ? `<span class="rt-end rt-warn">${ic("triangle-alert")}<span>${out} not on its origin yet</span><button type="button" class="link">Push ${esc(sel.branch)}</button></span>` : ""}
</div>
<div class="subtabs">
  <button type="button" class="subtab" aria-pressed="true">Newer than recorded<span class="n">${log.length}</span></button>
  <button type="button" class="subtab" aria-pressed="false">Edits inside<span class="n">${sel.dirty}</span></button>
</div>
<div class="section">
  <div class="grid-box"><table class="grid">
    <thead><tr><th scope="col">Commit</th><th scope="col">Message</th><th scope="col">Author</th><th scope="col" class="r">When</th></tr></thead>
    <tbody>${log.map((c, i) => `<tr data-ctx="subcommit"${i === 0 ? ' aria-selected="true"' : ""}><td class="num mono">${i < out ? `<span class="c-out" title="Not on its origin yet">${ic("arrow-up")}<span class="visually-hidden">Not pushed</span></span>` : ""}${esc(c.h)}</td><td>${esc(c.s)}</td><td>${esc(c.a)}</td><td class="r num">${when(c.t)}</td></tr>`).join("")}</tbody>
  </table></div>
  <h3 class="sec-h">What recording does</h3>
  <ul class="forecast">
    <li>${ic("tree-structure")}<span>${esc(P.name)}'s next commit points ${esc(sel.path)} at ${esc(sel.current)}, not ${esc(sel.recorded)}</span></li>
    ${out ? `<li data-tone="warn">${ic("triangle-alert")}<span>${plural(out, "commit")} only exist on your machine. Push ${esc(sel.branch)} first, or nobody else can check out ${esc(P.name)}</span></li>` : ""}
    ${sel.dirty ? `<li>${ic("file-pen-line")}<span>The ${plural(sel.dirty, "edited file")} inside stay as they are. They are not part of ${esc(sel.current)}</span></li>` : ""}
  </ul>
</div>`;
  return doc({ title: `Submodules, ${P.name}, nyct`, screen, body: `${bar}
${rail("submodules", { subs: subs.length })}
<div class="panel">
<aside class="sidebar">
  <div class="side-resize" role="separator" aria-orientation="vertical" aria-label="Resize sidebar"></div>
  ${env}
${sidebar}
</aside>
<main class="work">
${work}
${logbar()}
</main>
</div>
${overlays()}` });
}

// ---------- a submodule opened as its own repository ----------
export function subRepo({ screen = "submodule-repo", bar = strip("sub") } = {}) {
  const P = D.platform, x = P.subs.find((s) => s.path === "mailer");
  const out = Number((x.upAB || "0\t0").split("\t")[0]);
  const fl = x.files.map((f) => ({ ...f, letter: f.st === "??" ? "N" : f.st.trim()[0] }));
  const sel = fl[0];
  const sidebar = `  <div class="side-head"><h2>Changes</h2><span class="side-acts"><button type="button" class="icon-btn" data-fold-all title="Collapse all" aria-label="Collapse all">${ic("chevrons-down-up")}</button><button type="button" class="btn btn--quiet side-btn" title="Put every change aside without committing">${ic("archive")}Stash</button><button type="button" class="icon-btn" title="Discard every change…" aria-label="Discard every change">${ic("undo-2")}</button></span></div>
  <div class="side-tools"><div class="search">${ic("search")}<input class="field" placeholder="Filter files" aria-label="Filter changed files"></div></div>
  <div class="tree" role="list">
    <div class="row group" data-ctx="grp-changes"><label class="row-check" title="Include every file"><input type="checkbox" data-all aria-label="Include every file"></label><span class="group-name">${plural(fl.length, "changed file")}</span><span class="count">0 in the commit</span></div>
    ${fileTree(fl, sel)}
  </div>
  <div class="side-foot">${ic("tree-structure")}<span>A submodule of <b>${esc(P.name)}</b></span><a class="link" href="./submodules.html">Show in ${esc(P.name)}</a></div>`;
  const env = repoBar({ branch: x.branch, ahead: out });
  const commit = commitLine({ count: 0, disabled: true, title: "Tick a file first" });
  const work = `<div class="req-title">
  <span class="name name--static">${esc(x.branch)}</span>
  <span class="path">tracks ${esc(x.upstream)}, ${plural(out, "commit")} not pushed</span>
  <span class="rt-end">${ic("tree-structure")}<span>${esc(P.name)} records ${esc(x.recorded)}, you are at ${esc(x.current)}.</span><a class="link" href="./submodules.html">Record it there</a></span>
</div>
<div class="subtabs">
  <button type="button" class="subtab" aria-pressed="true">Diff</button>
  <button type="button" class="subtab" aria-pressed="false">Whole file</button>
  <span class="push sub-tools"><span class="seg" role="group" aria-label="Diff layout"><button type="button" aria-pressed="true">Unified</button><button type="button" aria-pressed="false">Side by side</button></span><button type="button" class="icon-btn wrap-btn" data-wrap aria-pressed="false" title="Wrap long lines" aria-label="Wrap long lines">${ic("wrap-text")}</button></span>
</div>
<div class="section">
  <div class="file-head">${st(sel.letter)}<span class="fh-path"><strong>${esc(sel.path)}</strong></span>${diffStat(sel.diff)}<span class="fh-state">Not in the commit yet</span></div>
  ${diffEditor(sel.diff, sel.path, { pick: true })}
</div>
${commit}`;
  return doc({ title: `mailer, in ${P.name}, nyct`, screen, body: `${bar}
${rail("changes")}
<div class="panel">
<aside class="sidebar">
  <div class="side-resize" role="separator" aria-orientation="vertical" aria-label="Resize sidebar"></div>
  ${env}
${sidebar}
</aside>
<main class="work">
${work}
${logbar()}
</main>
</div>
${overlays()}` });
}

// ---------- Merge conflict ----------
function conflictPage() {
  const C = D.conflict, ext = extOf(C.path);
  const start = C.before.length + 1;
  const norm = (t) => t.trim();
  const mineSet = new Set(C.mine.map(norm)), theirSet = new Set(C.theirs.map(norm));
  const side = (who, branch, lines, keep) => {
    const other = who === "mine" ? theirSet : mineSet;
    const diffN = lines.filter((t) => !other.has(norm(t))).length;
    const rows = lines.map((t, i) => {
      const only = !other.has(norm(t));
      return `<tr class="${only ? "ln-only" : ""}"><td class="no">${start + i}</td><td class="dc"><span class="sign" aria-hidden="true">${only ? "•" : " "}</span>${highlight(t, ext) || " "}${only ? `<span class="visually-hidden"> (only in ${who === "mine" ? "yours" : "theirs"})</span>` : ""}</td></tr>`;
    }).join("");
    return `<section class="side" aria-labelledby="side-${who}">
      <header class="side-bar"><div class="sb-title"><h3 id="side-${who}">${who === "mine" ? "Yours" : "Theirs"}</h3><span>${esc(branch)}, ${plural(diffN, "line")} only here</span></div><button type="button" class="btn">${ic("check")}${keep}<span class="btn-sub num">lines ${start} to ${start + lines.length - 1}</span></button></header>
      <div class="diff-scroll"><table class="diff diff--plain"><colgroup><col class="col-no"><col></colgroup><tbody>${rows}</tbody></table></div>
    </section>`;
  };
  const sidebar = `  <div class="side-head"><h2>Changes</h2></div>
  <div class="tree" role="list">
    <div class="row group"><span class="group-name">To decide</span><span class="count">1 file</span></div>
    <div class="row file" aria-current="page"><button type="button" class="row-main">${st("U")}<span class="name">${esc(base(C.path))}</span><span class="row-dir">${esc(dir(C.path))}</span></button></div>
  </div>
  <div class="side-foot side-foot--merge">${ic("git-merge")}<span>Merging <b>${esc(C.theirsBranch)}</b></span><button type="button" class="link link--danger" data-open="ask-cancel">Cancel merge</button></div>`;
  const env = repoBar({ merging: true });
  const commit = commitLine({ disabled: true, lockMode: true, mode: "Merge", value: `Merge branch '${C.theirsBranch}' into ${C.oursBranch}`, btn: "Commit merge", title: "Decide 1 file first" });
  const work = `<div class="req-title">
  <span class="name name--static">Merging ${esc(C.theirsBranch)}</span>
  <span class="path">into ${esc(C.oursBranch)}</span>
  <span class="rt-end rt-warn">${ic("triangle-alert")}<span>Decide 1 file, then commit the merge.</span></span>
</div>
<div class="subtabs">
  <button type="button" class="subtab" aria-pressed="true">Both sides</button>
  <button type="button" class="subtab" aria-pressed="false">Result</button>
  <span class="push sub-tools"><button type="button" class="btn">${ic("external-link")}Open in editor</button><button type="button" class="btn">${ic("circle-check")}Mark resolved</button></span>
</div>
<div class="section">
  <div class="file-head">${st("U")}<span class="fh-path"><span class="muted">${esc(dir(C.path))}/</span><strong>${esc(base(C.path))}</strong></span><span class="fh-state">Both branches changed lines ${start} onward. Lines marked with a dot exist on one side only.</span></div>
  <div class="editor shared"><table class="diff diff--plain"><colgroup><col class="col-no"><col></colgroup><tbody>${C.before.map((t, i) => `<tr><td class="no">${i + 1}</td><td class="dc"><span class="sign"> </span>${highlight(t, ext) || " "}</td></tr>`).join("")}</tbody></table><p class="shared-note">Lines 1 to ${C.before.length} are the same on both sides.</p></div>
  <div class="sides">
    ${side("mine", C.oursBranch, C.mine, "Keep yours")}
    ${side("theirs", C.theirsBranch, C.theirs, "Keep theirs")}
  </div>
</div>
${commit}`;
  const extra = ask({ id: "ask-cancel", tone: "danger", icon: "rotate-ccw", title: "Cancel this merge?", sub: `Every file goes back to how it was before you merged ${esc(C.theirsBranch)}.`,
    rows: [["rotate-ccw", "The half-done merge goes"], ["git-branch", "Both branches keep every commit", "ok"], ["file-diff", "Lines you already picked go too"]],
    cancel: "Keep merging", go: "Cancel merge", goIcon: "rotate-ccw", danger: true });
  return shell({ screen: "conflict", title: `Merging ${C.theirsBranch}, nyct`, active: "changes", sidebar, work, env, extra });
}

export const pages = () => [
  { file: "index.html", html: changes() },
  { file: "changes.html", html: changes() },
  { file: "changes-with-file.html", html: changes({ tab: "with" }) },
  { file: "changes-empty.html", html: changes({ empty: true }) },
  { file: "log-output.html", html: changes({ as: "log-output" }).replace("<body", '<body data-log-on-load="0"') },
  { file: "log-who-nyct.html", html: changes({ as: "log-who-nyct" }).replace("<body", '<body data-log-on-load="3" data-log-who="nyct"') },
  { file: "log-output-fail.html", html: changes({ as: "log-output-fail" }).replace("<body", '<body data-log-on-load="2"') },
  { file: "history.html", html: history() },
  ...G.graphPages(commitWork),
  { file: "branches.html", html: branches() },
  { file: "stash.html", html: stashPage() },
  { file: "submodules.html", html: submodules() },
  { file: "submodule-repo.html", html: subRepo() },
  { file: "conflict.html", html: conflictPage() },
  { file: "pull-blocked.html", html: blocked({ id: "ask-pull-blocked", verb: "pull", what: "Pulling", src: `origin/${esc(H.branch)}` }) },
  { file: "merge-blocked.html", html: blocked({ id: "ask-merge-blocked", verb: "merge", what: "Merging main", src: "main" }) },
  ...worktreePages(),
  ...tabPages(),
  ...homeShelvesPages(),
  ...addPages(),
  ...homeMenuPages(),
  ...homePages(),
  ...iconPages(),
  { file: "actions-proposal.html", html: actionsProposal() },
  { file: "actions.html", html: changes({ as: "actions", extra: actionsDialog() }).replace("<body", '<body data-open-on-load="actions"') },
  { file: "actions-filter.html", html: changes({ as: "actions-filter", extra: actionsDialog({ q: "pu" }) }).replace("<body", '<body data-open-on-load="actions"') },
  { file: "actions-home.html", html: shelves({ screen: "actions-home", extra: actionsDialog({ home: true }) }).replace("<body", '<body data-open-on-load="actions"') },
  ...cliPages({ changes, shelves }),
  { file: "settings.html", html: changes({ as: "settings" }).replace("<body", '<body data-open-on-load="settings"') },
];
