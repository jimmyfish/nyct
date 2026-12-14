// Home B in the nyct preview, the launcher: one search field and the repositories opened before as tiles, newest first.
// A tile shows only what a file in .git says, so Home runs no git process: the branch (HEAD), the folder, and a badge
// while a merge or rebase is under way (MERGE_HEAD, rebase-merge). Facts come from the recorded demo repositories.
import { REPOS as R, shot, bar, RECENT_MAX, TODAY, BRIEF, STORY } from "./home-pages.mjs";
import { doc, strip, ic, esc, dir } from "./kit.mjs";

const ORDER = ["ledger", "platform", "mailer", "ui-kit", "cart", "catalog", "inventory", "payments", "reviews", "search", "shipping", "storefront"];
const OP = { merge: "Merging", rebase: "Rebasing" };

// the name with what was typed marked, matched anywhere in it, case ignored
const mark = (name, q) => {
  const i = q ? name.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return i < 0 ? esc(name) : `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + q.length))}</mark>${esc(name.slice(i + q.length))}`;
};

const tile = (r, q, current) => `<li${q && !r.name.toLowerCase().includes(q.toLowerCase()) ? " hidden" : ""}>
          <a class="hl-tile" href="${r.href}" style="--fg: var(--proj-${r.tile}-fg); --bg: var(--proj-${r.tile}-bg)" data-name="${esc(r.name)}"${current ? " data-current" : ""}>
            <span class="hl-top"><span class="proj-tile">${ic(r.icon)}</span>${r.op ? `<span class="hl-op">${ic("git-merge")}${OP.merge}</span>` : ""}</span>
            <span class="hl-name">${mark(r.name, q)}</span>
            <span class="hl-branch">${ic("git-branch")}<span>${esc(r.branch)}</span></span>
            <span class="hl-where">in ${esc(dir(r.root))}</span>
          </a>
        </li>`;

export function launcher({ screen, list, q = "", none = false, extra = "" }) {
  const shown = list.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()));
  const body = `${strip("home")}
<main class="home hl">
  <div class="hl-col">
    <header class="hl-head">
      <h1 id="hl-h">Where to?</h1>
      <div class="hl-bar">
        <label class="hl-search">${ic("search")}<input type="search" placeholder="Find a repository" aria-label="Find a repository" autocomplete="off" spellcheck="false" value="${esc(q)}" data-home-filter></label>
        <button type="button" class="btn btn--primary">${ic("folder-open")}Open folder<kbd>⌘O</kbd></button>
      </div>
    </header>
    <ul class="hl-grid" aria-labelledby="hl-h">
        ${list.map((r) => tile(r, q, shown[0] === r && !!q)).join("\n        ")}
    </ul>
    <p class="hl-none"${none ? "" : " hidden"} data-home-none>No repository called “<span data-home-q>${esc(q)}</span>”. Open folder looks on disk.</p>
  </div>
</main>${extra ? `\n${extra}` : ""}`;
  return doc({ title: "Home, nyct", screen, body });
}

function firstRun() {
  const body = `${strip("first")}
<main class="home hl hl--first">
  <div class="hl-first">
    <span class="proj-tile hl-first-tile" style="--fg: var(--proj-1-fg); --bg: var(--proj-1-bg)">${ic("folder-git-2")}</span>
    <h1>Where to?</h1>
    <p>Open a folder with a Git repository in it, and it stays here.</p>
    <button type="button" class="btn btn--primary">${ic("folder-open")}Open folder<kbd>⌘O</kbd></button>
  </div>
</main>`;
  return doc({ title: "Home, nyct", screen: "home-empty", body });
}

export const three = [R.ledger, R.platform, R.mailer];
const twelve = ORDER.map((k) => R[k]);

// ---------- the proposal for B ----------
const STATES = [
  ["home", "Three repositories", "Each tile: the name, the branch, the folder. The search field leads."],
  ["home-filter", "Finding “ca”", "Typing filters by name and marks the match. Enter opens the ringed tile."],
  ["home-many", "12 repositories", "Four to a row, newest first. Typing finds one faster than scrolling.", 860],
  ["home-merging", "Merge in progress", "The one badge Home shows: a merge or rebase left under way."],
  ["home-none", "Nothing found", "Says so, and points at Open folder."],
  ["home-empty", "First run", "One sentence and Open folder."],
];

const key = (k, what) => `<tr><td><kbd>${k}</kbd></td><td>${what}</td></tr>`;

function proposal() {
  const today = RECENT_MAX * TODAY, a = RECENT_MAX * BRIEF + STORY;
  const item = (icon, t, d) => `<li>${ic(icon)}<strong>${t}</strong>${d}</li>`;
  const body = `<main class="home prop">
  <div class="prop-col">
    <header class="prop-head">
      <h1>Home B, the launcher</h1>
      <p>Type a few letters, press Enter, you are in.</p>
    </header>

    <section class="prop-sec" aria-labelledby="states-h">
      <h2 id="states-h">Six states, live</h2>
      <div class="prop-shots">
      ${shot(STATES[0], true)}
      ${STATES.slice(1).map((x) => shot(x)).join("\n      ")}
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="keys-h">
      <h2 id="keys-h">Keys</h2>
      <table class="prop-table prop-keys">
        <tbody>
          ${key("type", "Filters the tiles by name. The search field has focus when Home opens.")}
          ${key("↑ ↓", "Moves the ring between the tiles left. ← and → move the caret in the field.")}
          ${key("Enter", "Opens the ringed tile, or the first one.")}
          ${key("Esc", "Clears the search.")}
          ${key("⌘O", "Open folder, as today.")}
        </tbody>
      </table>
    </section>

    <section class="prop-sec" aria-labelledby="reads-h">
      <h2 id="reads-h">What Home reads</h2>
      <table class="prop-table">
        <thead><tr><th scope="col">Repository</th><th scope="col">Read</th><th scope="col">Files</th><th scope="col" class="prop-n">Git processes</th></tr></thead>
        <tbody>
          <tr><td>Every one</td><td><code>home_heads(roots)</code></td><td><code>.git/HEAD</code>, <code>MERGE_HEAD</code>, <code>rebase-merge/</code>; a <code>.git</code> file is followed to its gitdir</td><td class="prop-n">0</td></tr>
        </tbody>
      </table>
      <div class="prop-bars" aria-label="Git processes for ${RECENT_MAX} repositories, none open">
        ${bar("Today", today, today, "")}
        ${bar("Home A", a, today, "")}
        ${bar("Home B", 0, today, "next")}
      </div>
      <p class="prop-note">${RECENT_MAX} repositories, the list’s limit. One call for the whole list, file reads only, no fetch.</p>
    </section>

    <section class="prop-sec prop-two" aria-label="What goes and what stays">
      <div>
        <h2>Gone</h2>
        <ul class="prop-list" data-tone="gone">
          ${item("x", "Clone…", "No clone command behind it.")}
          ${item("x", "Add a repository", "The same as Open folder.")}
          ${item("x", "Latest on the branch", "History shows it, and its log read every branch.")}
          ${item("x", "Changed, to push, to pull", "Each repository’s own tab shows them. Home A keeps them, for later.")}
        </ul>
      </div>
      <div>
        <h2>Kept</h2>
        <ul class="prop-list" data-tone="kept">
          ${item("check", "openFolder() and openRepo(root)", "Unchanged.")}
          ${item("check", "The order", "workspace.recent, last opened first.")}
          ${item("check", "Tile colours and ⌘O", "As the strip shows them.")}
        </ul>
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="layer-h">
      <h2 id="layer-h">New in the data layer</h2>
      <div class="prop-contracts prop-contracts--one">
        <pre class="prop-code"><code>home_heads(roots: Vec&lt;String&gt;) -&gt; Vec&lt;HomeHead&gt;
  root: String
  exists: bool             // the folder is still there
  branch: Option&lt;String&gt;   // from HEAD: ref: refs/heads/…
  detached: Option&lt;String&gt; // HEAD’s hash, short, when no branch
  op: Option&lt;String&gt;       // merge, rebase</code></pre>
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="open-h">
      <h2 id="open-h">Still open</h2>
      <ul class="prop-list" data-tone="open">
        ${item("circle-alert", "Find by path too?", "Today only the name matches; “platform” would also find its submodules by path.")}
        ${item("circle-alert", "Detached HEAD and Folder not found", "Both come free from the read; neither is drawn without a recorded example.")}
      </ul>
    </section>
  </div>
</main>`;
  return doc({ title: "Home B proposal, nyct", screen: "home-proposal", body });
}

export const launcherPages = () => [
  { file: "home-proposal.html", html: proposal() },
  { file: "home.html", html: launcher({ screen: "home", list: three }) },
  { file: "home-many.html", html: launcher({ screen: "home-many", list: twelve }) },
  { file: "home-filter.html", html: launcher({ screen: "home-filter", list: twelve, q: "ca" }) },
  { file: "home-none.html", html: launcher({ screen: "home-none", list: twelve, q: "ledgr", none: true }) },
  { file: "home-merging.html", html: launcher({ screen: "home-merging", list: [R.ledgerMerging, R.platform, R.mailer, R["ui-kit"], R.cart] }) },
  { file: "home-empty.html", html: firstRun() },
];
