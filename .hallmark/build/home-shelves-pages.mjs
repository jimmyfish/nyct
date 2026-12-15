// Home in the nyct preview, Shelves: the repositories on Home sit on shelves by the folder they are in, in the order they
// were last opened, each card washed with its last 11 weeks of commits. Cards or a list, by the owner's pick
// (settings.home.view). Home runs no git process: the branch and a merge under way come from files in .git (HEAD,
// MERGE_HEAD), the activity from .git/logs/HEAD, the reflog, read as a file, its submodules' reflogs added in.
// The preview stands in the recorded commits for the reflog's "commit:" lines: ledger-api's from mock-data.js, the
// submodules' from submodules-data.json. platform's own commits are not in the record, so its activity is its
// submodules' alone, never filled in. Submodules get no shelf of their own: Home lists only what was opened or added
// on its own (workspace.recent).
import * as D from "./data.mjs";
import { REPOS as R, shot } from "./home-pages.mjs";
import { doc, strip, ic, esc, plural, when, dir } from "./kit.mjs";

const DAY = 86400;
// square days, as many weeks as fill three quarters of a card
const WEEKS = 11;

// a repository's own commits: its reflog's "commit" lines (the recorded commits stand in for them)
function ownCommits(r) {
  let commits = [];
  if (r.name === D.repo.name) commits = D.history.map((c) => ({ t: c.time }));
  else if (r.log) commits = r.log.map((c) => ({ t: c.t }));
  if (r.last?.t && !commits.some((c) => c.t === r.last.t)) commits.push({ t: r.last.t });
  return commits;
}
// commits per day for the last WEEKS weeks, its submodules' reflogs (.git/modules/<name>/logs/HEAD) added in, so a
// superproject shows the work done under it. Day 0 is today; the weeks end on the preview's clock
function activity(r) {
  const subs = Object.values(R).filter((x) => x.root.startsWith(`${r.root}/`) && x.name !== r.name);
  const all = [...ownCommits(r), ...subs.flatMap(ownCommits)];
  if (!all.length) return { days: null, total: 0, withSubs: false };
  const today = Math.floor(D.NOW / DAY), days = Array(WEEKS * 7).fill(0);
  for (const c of all) { const i = today - Math.floor(c.t / DAY); if (i >= 0 && i < days.length) days[i]++; }
  return { days, total: days.reduce((a, b) => a + b, 0), withSubs: subs.length > 0 };
}
// when each was last opened: workspace.recent[].at in the app. The record keeps only the order, so these times are
// stand-ins, newest first (days before the preview's clock)
const OPENED_AGO = [0.006, 1, 2, 3];
const list = (repos) => repos.map((r, i) => ({ ...r, ...activity(r), opened: Math.round(D.NOW - OPENED_AGO[i] * DAY) }));
// the recorded repositories that sit on Home on their own, not platform's submodules
export const own = list([R.ledger, R.platform]);
const merging = list([R.ledgerMerging, R.platform]);

const tint = (r) => `--fg: var(--proj-${r.tile}-fg); --bg: var(--proj-${r.tile}-bg)`;
const hit = (name, q) => !q || name.toLowerCase().includes(q.toLowerCase());
const mark = (name, q) => {
  const i = q ? name.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return i < 0 ? esc(name) : `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + q.length))}</mark>${esc(name.slice(i + q.length))}`;
};
const level = (n) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : 3);

function shelvesOf(repos) {
  const out = new Map();
  for (const r of repos) {
    const folder = dir(r.root);
    if (!out.has(folder)) out.set(folder, { folder, items: [] });
    out.get(folder).items.push(r);
  }
  return [...out.values()];
}

// Home: cards (view "cards") or one repository to a row (view "list"); q is what the search field holds
export function shelves({ screen, repos = own, q = "", view = "cards", extra = "" }) {
  const rows = view === "list";
  const shown = repos.filter((r) => hit(r.name, q));
  const card = (r, cur) => `<li${hit(r.name, q) ? "" : " hidden"}>
            <a class="hs-card" href="${r.href}" title="${esc(r.name)}${r.days ? `, ${plural(r.total, "commit")} in the last ${WEEKS} weeks${r.withSubs ? ", submodules included" : ""}` : ""}" data-home-item data-name="${esc(r.name)}"${cur ? " data-current" : ""} style="${tint(r)}">
              <span class="proj-tile">${ic(r.icon)}</span>
              <span class="hs-name" data-home-name>${mark(r.name, q)}</span>
              <span class="hs-branch">${ic("git-branch")}<span>${esc(r.branch)}</span></span>
              ${r.op ? `<span class="hs-op">${ic("git-merge")}Merging</span>` : ""}
              <span class="hs-wash" aria-hidden="true">${r.days ? r.days.map((n) => `<i data-l="${level(n)}"></i>`).join("") : ""}</span>
              <span class="hs-when">Opened ${when(r.opened)}</span>
            </a>
          </li>`;
  const shelf = (s, i) => `<section class="hs-shelf" data-shelf aria-labelledby="hs-s${i}"${q && !s.items.some((r) => hit(r.name, q)) ? " hidden" : ""}>
        <h2 class="hs-shelf-h" id="hs-s${i}"><button type="button" class="hs-fold" aria-expanded="true">${ic("chevron-down", "hs-caret")}<span class="hs-shelf-mark">${ic("folder")}</span><span class="hs-shelf-name">${esc(s.folder)}</span><span class="hs-shelf-n">${s.items.length}</span></button></h2>
        <ul class="hs-items">
          ${s.items.map((r) => card(r, !!q && shown[0] === r)).join("\n          ")}
        </ul>
      </section>`;
  const body = `${strip("home")}
<main class="home hs${rows ? " hs--list" : ""}">
  <div class="hs-col">
    <header class="hs-head">
      <h1 class="visually-hidden">Home</h1>
      <label class="hs-search">${ic("search")}<input type="search" placeholder="Find a repository" aria-label="Find a repository" autocomplete="off" spellcheck="false" value="${esc(q)}" data-home-filter></label>
      <div class="seg" role="group" aria-label="Show as"><button type="button" aria-pressed="${!rows}">${ic("columns-2")}Cards</button><button type="button" aria-pressed="${rows}">${ic("rows-3")}List</button></div>
      <button type="button" class="btn btn--primary">${ic("folder-open")}Open folder<kbd>⌘O</kbd></button>
    </header>
    ${shelvesOf(repos).map(shelf).join("\n    ")}
    <p class="hs-none"${q && !shown.length ? "" : " hidden"} data-home-none>No repository called “<span data-home-q>${esc(q)}</span>”. Open folder looks on disk.</p>
  </div>
</main>${extra ? `\n${extra}` : ""}`;
  return doc({ title: "Home, nyct", screen, body });
}

// first run: nothing opened yet
function firstRun() {
  const body = `${strip("first")}
<main class="home hs hs--first">
  <div class="hs-first">
    <span class="proj-tile hs-first-tile" style="--fg: var(--proj-1-fg); --bg: var(--proj-1-bg)">${ic("folder-git-2")}</span>
    <h1>Where to?</h1>
    <p>Open a folder with a Git repository in it, and it stays here.</p>
    <button type="button" class="btn btn--primary">${ic("folder-open")}Open folder<kbd>⌘O</kbd></button>
  </div>
</main>`;
  return doc({ title: "Home, nyct", screen: "home-empty", body });
}

// ---------- the proposal ----------
const STATES = [
  ["home", "Cards", "Shelves by folder, last opened first. Each card: name, branch, when it was opened, 11 weeks of commits behind it."],
  ["home-list", "List", "The same shelves, one repository to a row; the weeks run as one line of days."],
  ["home-filter", "Finding “led”", "Typing filters by name and marks the match; a shelf with no match folds away. Enter opens the ringed card."],
  ["home-none", "Nothing found", "Says so, and points at Open folder."],
  ["home-merging", "Merge in progress", "The one badge Home shows: a merge or rebase left under way."],
  ["home-empty", "First run", "Unchanged: one sentence and Open folder."],
];

function proposal() {
  const item = (icon, t, d) => `<li>${ic(icon)}<strong>${t}</strong>${d}</li>`;
  const body = `<main class="home prop">
  <div class="prop-col">
    <header class="prop-head">
      <h1>Home, Shelves</h1>
      <p>Repositories on shelves by folder, each card washed with how busy it has been.</p>
    </header>

    <section class="prop-sec" aria-labelledby="states-h">
      <h2 id="states-h">Six states, live</h2>
      <div class="prop-shots">
      ${shot(STATES[0], true)}
      ${STATES.slice(1).map((x) => shot(x)).join("\n      ")}
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="reads-h">
      <h2 id="reads-h">What Home reads</h2>
      <table class="prop-table">
        <thead><tr><th scope="col">Shows</th><th scope="col">Files</th><th scope="col" class="prop-n">Git processes</th></tr></thead>
        <tbody>
          <tr><td>Branch, merge or rebase under way</td><td><code>.git/HEAD</code>, <code>MERGE_HEAD</code>, <code>rebase-merge/</code>, as today</td><td class="prop-n">0</td></tr>
          <tr><td>11 weeks of commits</td><td><code>.git/logs/HEAD</code> of the repository and each submodule’s <code>.git/modules/&lt;name&gt;/logs/HEAD</code>, only their <code>commit</code> lines</td><td class="prop-n">0</td></tr>
          <tr><td>When it was opened, its shelf</td><td><code>workspace.recent[].at</code> and <code>parent</code></td><td class="prop-n">0</td></tr>
        </tbody>
      </table>
      <p class="prop-note">The preview stands in the recorded commits for the reflog; platform’s own are not in the record, so its weeks are its submodules’ alone. The opened times are stand-ins: the record keeps only the order.</p>
    </section>

    <section class="prop-sec" aria-labelledby="layer-h">
      <h2 id="layer-h">New in the data layer</h2>
      <div class="prop-contracts prop-contracts--one">
        <pre class="prop-code"><code>HomeHead, as today, plus
  activity: Vec&lt;i64&gt;   // unix seconds of the reflog's commit lines in the last 78 days, its own and its submodules'

settings.home.view: "cards" | "list"   // Cards / List, kept per machine</code></pre>
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="dec-h">
      <h2 id="dec-h">Decided</h2>
      <ul class="prop-list" data-tone="kept">
        ${item("check", "Submodules get no shelf", "Home lists only what was opened or added on its own; the superproject’s Submodules pane has the rest.")}
        ${item("check", "Opening a submodule from Home", `Opens its superproject’s tab too, with the submodule grouped under it, as <a href="./submodule-repo.html">mailer under platform</a>. It never joins Home’s recent list on its own.`)}
        ${item("check", "Cards or List", "A 40px pill switch beside Open folder; the list is one repository to a row at every width.")}
      </ul>
    </section>
  </div>
</main>`;
  return doc({ title: "Home proposal, nyct", screen: "home-proposal", body });
}

export const homeShelvesPages = () => [
  { file: "home-proposal.html", html: proposal() },
  { file: "home.html", html: shelves({ screen: "home" }) },
  { file: "home-list.html", html: shelves({ screen: "home-list", view: "list" }) },
  { file: "home-filter.html", html: shelves({ screen: "home-filter", q: "led" }) },
  { file: "home-none.html", html: shelves({ screen: "home-none", q: "ledgr" }) },
  { file: "home-merging.html", html: shelves({ screen: "home-merging", repos: merging }) },
  { file: "home-empty.html", html: firstRun() },
];
