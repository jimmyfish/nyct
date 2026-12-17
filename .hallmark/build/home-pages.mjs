// Home in the nyct preview: the board of recent repositories in each state, and the proposal page that explains it.
// Built by build.mjs through pages.mjs. Every fact comes from the recorded demo repositories (data.mjs).
import * as D from "./data.mjs";
import { doc, strip, ic, st, esc, plural, when } from "./kit.mjs";

const H = D.snap.head;
const HEAD = D.byHash.get(H.hash);
// the working tree's changes as the app letters them: the staged side first, untracked is N
const files = () => D.snap.changes.map((c) => ({ path: c.path, letter: c.kind === "untracked" ? "N" : c.x !== "." ? c.x : c.y }));

// ---------- Home ----------
// The repositories opened before, most recent first. The last one opened leads, big and in its own colour; the next
// two sit beside it; any more are rows below. Every fact is recorded: ledger-api (and its merge conflict) from
// mock-data.js and data.mjs, platform and its submodules from submodules-data.json. A fact the record lacks
// (platform's commits to push, its last commit) is left out, never filled in.

// porcelain "XY" to the one letter the app shows: the staged side first, untracked is N
const porcelain = (xy) => (xy === "??" ? "N" : xy[0] !== " " ? xy[0] : xy[1]);

const commit = (h) => { const c = D.byHash.get(h); return { s: c.subject, a: c.author, t: c.time }; };
// a branch's own commits and where it started, as the app reads them: lineage(HEAD, base) gives the commits only on
// this branch and the merge base. Which branch it came from is the reflog's "branch: Created from <name>" (main otherwise).
const ownSince = (sel, base) => { const l = D.lineage[`${sel}|${base}`]; return { own: l.ahead.map(commit), base: { branch: base, at: commit(l.merge_base) } }; };

export const REPOS = (() => {
  const P = D.platform, root = (p) => `${P.root}/${p}`;
  const ledger = { name: D.repo.name, root: D.repo.root, href: "./changes.html", tile: 2, icon: "logo-github", branch: H.branch, upstream: !!H.upstream,
    ahead: H.ahead, behind: H.behind, changes: files().map((f) => ({ l: f.letter, path: f.path })),
    last: { t: HEAD.time, a: HEAD.author }, ...ownSince("HEAD", "main") };
  const sub = (s, tile) => {
    const [ahead, behind] = s.upAB ? s.upAB.split("\t").map(Number) : [0, 0]; // HEAD...@{u}: only on this side, then only upstream
    const [t, ...m] = s.last.split("|");
    return { name: s.path, root: root(s.path), href: s.path === "mailer" ? "./submodule-repo.html" : "./submodules.html", tile, icon: "tree-structure",
      branch: s.branch, upstream: !!s.upstream, ahead, behind, changes: s.files.map((f) => ({ l: porcelain(f.st), path: f.path })),
      last: { t: Number(t), a: s.log[0]?.a, s: m.join("|") }, log: s.log.map((c) => ({ s: c.s, a: c.a, t: c.t })) };
  };
  // each repository's own colour, as a user would pick it in the app; none repeats a neighbour on the same board
  const TILE = { mailer: 5, "ui-kit": 1, cart: 3, catalog: 7, inventory: 8, payments: 1, reviews: 3, search: 5, shipping: 7, storefront: 6 };
  const subs = Object.fromEntries(P.subs.filter((s) => s.current).map((s) => [s.path, sub(s, TILE[s.path])]));
  return {
    ledger,
    // the same repository mid-merge: the recorded `git merge feat/gzip-export` (conflict.html)
    ledgerMerging: { ...ledger, href: "./conflict.html", changes: [{ l: "U", path: D.conflict.path }], op: { theirs: D.conflict.theirsBranch } },
    // just made with git checkout -b, so no commits of its own yet. The branch names are the only made-up facts on
    // these two screens; the commits they start from are the recorded ones.
    ledgerFreshMain: { ...ledger, branch: "feat/export-retries", upstream: false, ahead: 0, changes: [], last: { t: commit(D.snap.refs.find((r) => r.name === "main").hash).t, a: commit(D.snap.refs.find((r) => r.name === "main").hash).a },
      own: [], base: { branch: "main", at: commit(D.snap.refs.find((r) => r.name === "main").hash) } },
    ledgerFreshFeature: { ...ledger, branch: "feat/csv-export-tests", upstream: false, ahead: 0, own: [], base: { branch: H.branch, at: commit(H.hash) } },
    platform: { name: P.name, root: P.root, href: "./submodules.html", tile: 4, icon: "logo-github", branch: P.branch, upstream: true, ahead: 0, behind: 0,
      changes: P.status.map((x) => ({ l: porcelain(x.slice(0, 2)), path: x.slice(3) })), unknownSync: true },
    ...subs,
  };
})();

// where a repository stands, most pressing first: an icon, a tone and one plain sentence
function standing(r) {
  if (r.op) return { icon: "triangle-alert", tone: "conflict", text: `Merging ${r.op.theirs}, ${plural(r.changes.length, "file")} to decide` };
  const parts = [];
  if (r.changes.length) parts.push(`${plural(r.changes.length, "file")} changed`);
  if (r.ahead) parts.push(`${plural(r.ahead, "commit")} to push`);
  if (r.behind) parts.push(`${plural(r.behind, "commit")} to pull`);
  if (!r.upstream) parts.push("branch not on the remote yet");
  if (!parts.length) return { icon: "circle-check", tone: "clean", text: "All clean and up to date" };
  const text = parts.join(", ");
  const icon = r.behind ? "arrow-down" : r.changes.length ? "file-diff" : r.ahead ? "arrow-up" : "cloud";
  return { icon, tone: r.behind ? "behind" : "", text: text[0].toUpperCase() + text.slice(1) };
}

const openButton = `<button type="button" class="btn btn--primary">${ic("folder-open")}Open folder<kbd>⌘O</kbd></button>`;
const tint = (r) => `--fg: var(--proj-${r.tile}-fg); --bg: var(--proj-${r.tile}-bg)`;
const branchPill = (r) => `<span class="home-branch">${ic("git-branch")}<span>${esc(r.branch)}</span></span>`;
const standLine = (r, cls = "home-standing") => { const s = standing(r); return `<p class="${cls}"${s.tone ? ` data-tone="${s.tone}"` : ""}>${ic(s.icon)}<span>${s.text}</span></p>`; };
const fileList = (r, max) => {
  if (!r.changes.length) return "";
  const shown = r.changes.slice(0, max), rest = r.changes.length - shown.length;
  return `<ul class="home-files">${shown.map((c) => `<li>${st(c.l)}<span class="home-file">${esc(c.path)}</span></li>`).join("")}${rest > 0 ? `<li class="home-more">and ${rest} more</li>` : ""}</ul>`;
};
const node = (c, unpushed) => `<li${unpushed ? ' class="home-unpushed"' : ""}><span class="home-log-s">${esc(c.s)}</span><span class="home-log-m">${esc(c.a)}, ${when(c.t)}${unpushed ? `<span class="home-tag">${ic("arrow-up")}Not pushed</span>` : ""}</span></li>`;
function timeline(r) {
  // the default branch, or a repository whose start is not known: its latest commits
  if (!r.base) return !r.log?.length ? "" : `<ol class="home-log" aria-label="Latest commits on ${esc(r.branch)}">${r.log.slice(0, 4).map((c, i) => node(c, i < r.ahead)).join("")}</ol>`;
  const own = r.own.slice(0, 3), more = r.own.length - own.length;
  const unpushed = (i) => (r.upstream ? i < r.ahead : true);
  return `<ol class="home-log" aria-label="Commits on ${esc(r.branch)}">
          ${own.length ? own.map((c, i) => node(c, unpushed(i))).join("") : '<li class="home-log-none"><span class="home-log-s">No commits on this branch yet</span></li>'}
          ${more > 0 ? `<li class="home-log-gap"><span class="home-log-m">and ${plural(more, "earlier commit")}</span></li>` : ""}
          <li class="home-log-fork">${ic("git-branch")}<span class="home-log-s">Branched from ${esc(r.base.branch)}</span><span class="home-log-m">at ${esc(r.base.at.s)}, ${when(r.base.at.t)}</span></li>
        </ol>`;
}

function homeBoard(list, { screen, title }) {
  const [lead, ...rest] = list, side = rest.slice(0, 2), more = rest.slice(2);
  const card = (r) => `<li class="home-card" style="${tint(r)}">
        <a class="home-card-link" href="${r.href}" aria-label="Open ${esc(r.name)}"></a>
        <div class="home-card-top"><span class="proj-tile">${ic(r.icon)}</span>${branchPill(r)}</div>
        <h3>${esc(r.name)}</h3>
        <p class="home-path">${esc(r.root)}</p>
        ${standLine(r)}
        ${fileList(r, 3)}
        ${r.last ? `<p class="home-when">Last commit ${when(r.last.t)} by ${esc(r.last.a)}</p>` : ""}
      </li>`;
  const row = (r) => `<li>
        <a class="home-row" href="${r.href}">
          <span class="proj-tile proj-tile--sm" style="${tint(r)}">${ic(r.icon)}</span>
          <span class="home-row-name">${esc(r.name)}</span>
          ${branchPill(r)}
          ${standLine(r, "home-row-state")}
          <span class="home-row-when">${r.last ? when(r.last.t) : ""}</span>
        </a>
      </li>`;
  const body = `${strip("home")}
<main class="home">
  <div class="home-col">
    <header class="home-top">
      <h1>Pick up where you left off</h1>
      ${openButton}
    </header>
    <div class="home-board">
      <section class="home-lead" style="${tint(lead)}" aria-labelledby="lead-h">
        <a class="home-card-link" href="${lead.href}" aria-label="Open ${esc(lead.name)}"></a>
        <div class="home-card-top"><span class="proj-tile">${ic(lead.icon)}</span>${branchPill(lead)}</div>
        <h2 id="lead-h">${esc(lead.name)}</h2>
        <p class="home-path">${esc(lead.root)}</p>
        ${standLine(lead)}
        ${fileList(lead, 6)}
        ${timeline(lead)}
      </section>${side.length ? `
      <ul class="home-rest" aria-label="Also opened">
      ${side.map(card).join("\n      ")}
      </ul>` : ""}
    </div>${more.length ? `
    <section class="home-more-list" aria-labelledby="more-h">
      <h2 id="more-h">${more.length} more repositories</h2>
      <ul class="home-rows">
      ${more.map(row).join("\n      ")}
      </ul>
    </section>` : ""}
  </div>
</main>`;
  return doc({ title: `${title}, nyct`, screen, body });
}

const R = REPOS;
const home = () => homeBoard([R.ledger, R.platform, R.mailer], { screen: "home-a", title: "Home" });
const homeClean = () => homeBoard([R["ui-kit"], R.reviews, R.catalog], { screen: "home-a-clean", title: "Home" });
const homeConflict = () => homeBoard([R.ledgerMerging, R.cart, R.inventory], { screen: "home-a-conflict", title: "Home" });
const homeFreshMain = () => homeBoard([R.ledgerFreshMain, R.platform, R.mailer], { screen: "home-a-fresh-main", title: "Home" });
const homeFreshFeature = () => homeBoard([R.ledgerFreshFeature, R.platform, R.mailer], { screen: "home-a-fresh-feature", title: "Home" });
const homeMany = () => homeBoard([R.ledger, R.platform, R.mailer, R["ui-kit"], R.cart, R.catalog, R.inventory, R.payments, R.reviews, R.search, R.shipping, R.storefront],
  { screen: "home-a-many", title: "Home" });

// The first run: nothing opened yet.
function homeEmpty() {
  const body = `${strip("first")}
<main class="home home--first">
  <div class="home-first">
    <span class="proj-tile home-first-tile" style="--fg: var(--proj-1-fg); --bg: var(--proj-1-bg)">${ic("folder-git-2")}</span>
    <h1>Open your first repository</h1>
    <p>Pick any folder that has a Git repository in it.</p>
    ${openButton}
  </div>
</main>`;
  return doc({ title: "Home, nyct", screen: "home-a-empty", body });
}


// ---------- the proposal for A, kept for later ----------
// What the owner approves: every state of Home rendered live, what Home reads per repository and what that costs,
// what goes, and the two reads the data layer gains. Process counts are counted in src-tauri/src/git: snapshot runs 7
// (status, for-each-ref, stash list, worktree list, symbolic-ref, rev-parse, remote), log runs 2 (rev-parse HEAD, log).
export const RECENT_MAX = 24; // src/store/repos.ts
export const TODAY = 9, BRIEF = 3, STORY = 5;

const STATES = [
  ["home-a", "Changes to commit and push", "The last repository opened leads. Its own commits run down to where the branch started."],
  ["home-a-clean", "Clean, and behind", "A green check when nothing waits. Amber when the remote has commits to pull."],
  ["home-a-conflict", "Merge in progress", "The merge leads the sentence, in red, with the file still to decide."],
  ["home-a-many", "12 repositories", "Past three, the rest are rows, newest first.", 1340],
  ["home-a-fresh-main", "New branch from main", "No commits yet: a dashed node, then where it started."],
  ["home-a-fresh-feature", "New branch from a feature branch", "The start node names the feature branch, read from the reflog."],
  ["home-a-empty", "First run", "Nothing opened yet: one sentence and Open folder."],
];

// a screen at 1280 wide, the preview bar (36px) cropped off the top
export const shot = ([f, name, note, h = 800], big = false) => `<figure class="prop-shot${big ? " prop-shot--big" : ""}" style="--h: ${h}">
        <a class="prop-frame" href="./${f}.html" aria-label="Open ${esc(name)}">
          <iframe src="./${f}.html" title="${esc(name)}" loading="lazy" tabindex="-1" inert></iframe>
        </a>
        <figcaption><strong>${esc(name)}</strong><span>${esc(note)}</span></figcaption>
      </figure>`;

export const bar = (label, n, max, tone) => `<div class="prop-bar"${tone ? ` data-tone="${tone}"` : ""}>
          <span class="prop-bar-label">${label}</span>
          <span class="prop-bar-track"><span class="prop-bar-fill" style="--w: ${((n / max) * 100).toFixed(1)}%"></span></span>
          <span class="prop-bar-n">${n}</span>
        </div>`;

function proposal() {
  const today = RECENT_MAX * TODAY, next = RECENT_MAX * BRIEF + STORY;
  const body = `<main class="home prop">
  <div class="prop-col">
    <header class="prop-head">
      <h1>Home A, the big card</h1>
      <p>The repositories you opened last, each saying where it stands.</p>
    </header>

    <section class="prop-sec" aria-labelledby="states-h">
      <h2 id="states-h">Seven states, live</h2>
      <div class="prop-shots">
      ${shot(STATES[0], true)}
      ${STATES.slice(1).map((s) => shot(s)).join("\n      ")}
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="reads-h">
      <h2 id="reads-h">What Home reads</h2>
      <table class="prop-table">
        <thead><tr><th scope="col">Repository</th><th scope="col">Read</th><th scope="col">Git runs</th><th scope="col" class="prop-n">Processes</th></tr></thead>
        <tbody>
          <tr><td>Open in a tab</td><td>The tab’s state, already loaded</td><td>nothing</td><td class="prop-n">0</td></tr>
          <tr><td>Every other one</td><td><code>home_status(root)</code></td><td><code>status --porcelain=v2 --branch</code>, <code>rev-parse --git-path MERGE_HEAD</code>, <code>log -1 HEAD</code></td><td class="prop-n">${BRIEF}</td></tr>
          <tr><td>The lead card, as well</td><td><code>branch_story(root, base)</code></td><td><code>log base..HEAD -n3</code>, <code>rev-list --count</code>, <code>merge-base</code>, <code>log -1</code> on it, <code>reflog</code></td><td class="prop-n">+${STORY}</td></tr>
        </tbody>
      </table>
      <div class="prop-bars" aria-label="Processes for ${RECENT_MAX} repositories, none open">
        ${bar("Today", today, today, "")}
        ${bar("Proposed", next, today, "next")}
      </div>
      <p class="prop-note">${RECENT_MAX} repositories, the list’s limit, none open in a tab. Today each runs <code>snapshot</code> and <code>log</code>: ${TODAY} processes. Home never fetches; pull counts are as of the last fetch.</p>
    </section>

    <section class="prop-sec prop-two" aria-label="What goes and what stays">
      <div>
        <h2>Gone</h2>
        <ul class="prop-list" data-tone="gone">
          <li>${ic("x")}<strong>Clone…</strong> No clone command behind it.</li>
          <li>${ic("x")}<strong>Add a repository</strong> The same as Open folder.</li>
          <li>${ic("x")}<strong>Latest on the branch</strong> History shows it. Its log read every branch, so the last commit could be another branch’s.</li>
          <li>${ic("x")}<strong>The subtitle and Opened before</strong> Two headings for one list.</li>
        </ul>
      </div>
      <div>
        <h2>Kept</h2>
        <ul class="prop-list" data-tone="kept">
          <li>${ic("check")}<strong>openFolder() and openRepo(root)</strong> Unchanged.</li>
          <li>${ic("check")}<strong>The order</strong> workspace.recent, last opened first.</li>
          <li>${ic("check")}<strong>Tile colours and ⌘O</strong> As the strip shows them.</li>
        </ul>
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="layer-h">
      <h2 id="layer-h">New in the data layer</h2>
      <div class="prop-contracts">
        <pre class="prop-code"><code>home_status(root) -&gt; HomeStatus
  branch: Option&lt;String&gt;, upstream: bool
  ahead: u32, behind: u32
  changes: Vec&lt;Change&gt;  // path, letter
  op: Option&lt;String&gt;   // merge, rebase…
  last: Option&lt;Last&gt;   // HEAD’s time, author</code></pre>
        <pre class="prop-code"><code>branch_story(root, base) -&gt; BranchStory
  own: Vec&lt;Commit&gt;   // newest 3 of base..HEAD
  own_count: u32
  from: String       // reflog, else base
  at: Commit         // the merge base</code></pre>
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="open-h">
      <h2 id="open-h">Still open</h2>
      <ul class="prop-list" data-tone="open">
        <li>${ic("circle-alert")}<strong>Two branch names are made up</strong> feat/export-retries and feat/csv-export-tests. Their commits are recorded.</li>
        <li>${ic("circle-alert")}<strong>Ahead and behind at once</strong> No recorded repository is in that state.</li>
        <li>${ic("circle-alert")}<strong>Folder not found</strong> Name and path only; not drawn without a real moved folder.</li>
      </ul>
    </section>
  </div>
</main>`;
  return doc({ title: "Home proposal, nyct", screen: "home-a-proposal", body });
}

export const homePages = () => [
  { file: "home-a-proposal.html", html: proposal() },
  { file: "home-a.html", html: home() },
  { file: "home-a-clean.html", html: homeClean() },
  { file: "home-a-conflict.html", html: homeConflict() },
  { file: "home-a-many.html", html: homeMany() },
  { file: "home-a-fresh-main.html", html: homeFreshMain() },
  { file: "home-a-fresh-feature.html", html: homeFreshFeature() },
  { file: "home-a-empty.html", html: homeEmpty() },
];
