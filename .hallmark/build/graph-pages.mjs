// The commit graph proposal: a Graph screen of its own, lanes drawn beside the commits (the owner picked this over
// lanes in the History sidebar, which crowded once branches kept splitting).
// The lane layout below is the one src/ would run: pure, over git's --topo-order list, no Rust change.
import * as D from "./data.mjs";
import { doc, strip, rail, repoBar, overlays, logbar, ic, esc, short, when, full, iso, plural } from "./kit.mjs";
import { shot } from "./home-pages.mjs";

const LANE_COLORS = 8;
const GW = 22; // a lane's width on the Graph screen

/** Each row: the commit's column, the lanes open above and below it, and which lanes feed into it and out of it.
 *  A branch keeps its lane (and its colour) until it meets its parent; a merge opens a lane for its second parent. */
export function layout(list) {
  const lanes = [], color = [];
  let next = 0;
  const free = () => { const i = lanes.indexOf(null); return i < 0 ? lanes.length : i; };
  return list.map((c) => {
    const before = lanes.slice(), bColor = color.slice();
    let col = lanes.indexOf(c.hash);
    if (col < 0) { col = free(); lanes[col] = c.hash; color[col] = next++ % LANE_COLORS; }
    lanes.forEach((h, i) => { if (h === c.hash && i !== col) lanes[i] = null; });
    const node = color[col];
    c.parents.forEach((p, k) => {
      const j = lanes.indexOf(p);
      if (k === 0) {
        if (j < 0) lanes[col] = p;
        else if (j < col) lanes[col] = null; // joins a lane to its left
        else { lanes[j] = null; lanes[col] = p; } // pulls a lane on its right in to its own
        return;
      }
      if (j < 0) { const f = free(); lanes[f] = p; color[f] = next++ % LANE_COLORS; }
    });
    if (!c.parents.length) lanes[col] = null;
    while (lanes.length && lanes.at(-1) == null) { lanes.pop(); color.pop(); }
    return { c, col, node, before, bColor, after: lanes.slice(), aColor: color.slice() };
  });
}
export const width = (rows) => Math.max(1, ...rows.map((r) => Math.max(r.before.length, r.after.length, r.col + 1)));

/** One row's strip of the graph: an SVG as tall as the row. Lines are lane colours; the dot is the commit. */
export function laneSvg(r, { lanes, w = 14, h = 44, head = false, unpushed = false, merge = false }) {
  const x = (i) => w / 2 + i * w, mid = h / 2;
  // square routing: a lane only runs straight down, and every change of lane is a level run along the commit's
  // middle, turned with a small rounded corner at each end. Never a diagonal.
  const rad = Math.min(6, w / 2);
  const path = (d, c) => `<path style="--c: var(--lane-${c})" d="${d}"/>`;
  const turnIn = (a, b) => { const s = Math.sign(b - a); return `M${a} 0V${mid - rad}Q${a} ${mid} ${a + s * rad} ${mid}H${b}`; }; // down a, along to b
  const turnOut = (a, b) => { const s = Math.sign(b - a); return `M${a} ${mid}H${b - s * rad}Q${b} ${mid} ${b} ${mid + rad}V${h}`; }; // along from a, down b
  const shift = (a, b) => { const s = Math.sign(b - a); return `M${a} 0V${mid - rad}Q${a} ${mid} ${a + s * rad} ${mid}H${b - s * rad}Q${b} ${mid} ${b} ${mid + rad}V${h}`; };
  const p = [];
  r.before.forEach((hash, i) => {
    if (hash == null) return;
    if (hash === r.c.hash) { p.push(path(i === r.col ? `M${x(i)} 0V${mid}` : turnIn(x(i), x(r.col)), r.bColor[i])); return; }
    const j = r.after.indexOf(hash);
    p.push(path(j === i ? `M${x(i)} 0V${h}` : shift(x(i), x(j)), r.bColor[i]));
  });
  r.c.parents.forEach((par, k) => {
    const j = r.after.indexOf(par);
    if (j < 0) return;
    p.push(path(j === r.col ? `M${x(j)} ${mid}V${h}` : turnOut(x(r.col), x(j)), k === 0 ? r.node : r.aColor[j]));
  });
  const cx = x(r.col), dot = merge ? 3.5 : 4.5;
  const node = unpushed
    ? `<circle class="gr-dot gr-dot--out" style="--c: var(--lane-${r.node})" cx="${cx}" cy="${mid}" r="${dot}"/>`
    : `<circle class="gr-dot" style="--c: var(--lane-${r.node})" cx="${cx}" cy="${mid}" r="${dot}"/>`;
  const ring = head ? `<circle class="gr-head" style="--c: var(--lane-${r.node})" cx="${cx}" cy="${mid}" r="${dot + 3.5}"/>` : "";
  return `<svg class="gr-lanes" aria-hidden="true" width="${lanes * w}" height="${h}" viewBox="0 0 ${lanes * w} ${h}">${p.join("")}${ring}${node}</svg>`;
}

/** The refs at a commit as pills in its lane colour. A branch and its origin copy at the same commit are one pill. */
export function refPills(hash, lane, S = D) {
  const refs = S.snap.refs.filter((r) => r.hash === hash);
  const headName = S.snap.head.branch;
  const out = [];
  const locals = refs.filter((r) => r.kind === "local");
  for (const r of locals) {
    const synced = refs.some((o) => o.kind === "remote" && o.name === `origin/${r.name}`);
    const here = r.name === headName;
    out.push(`<span class="gr-ref"${here ? " data-head" : ""} style="--c: var(--lane-${lane})" title="${esc(r.name)}${here ? ", checked out" : ""}${synced ? ", same as on origin" : ""}">${ic("git-branch")}${esc(r.name)}${synced ? `${ic("cloud")}<span class="visually-hidden">, same as on origin</span>` : ""}</span>`);
  }
  for (const r of refs.filter((r) => r.kind === "remote" && !locals.some((l) => `origin/${l.name}` === r.name)))
    out.push(`<span class="gr-ref gr-ref--remote" style="--c: var(--lane-${lane})" title="${esc(r.name)}">${ic("cloud")}${esc(r.name)}</span>`);
  for (const r of refs.filter((r) => r.kind === "tag")) out.push(`<span class="gr-ref gr-ref--tag" title="Tag ${esc(r.name)}">${ic("tag")}${esc(r.name)}</span>`);
  return out.join("");
}

/** what the scope switch lists, and what it is called */
export const scopeList = (scope, S = D) => (scope === "head" ? S.history : S.log);
export const scopeSeg = (scope, S = D) => `<span class="seg gr-scope" role="group" aria-label="Which commits"><button type="button" aria-pressed="${scope === "all"}">All branches</button><button type="button" aria-pressed="${scope === "head"}">${esc(S.snap.head.branch)}</button></span>`;

// ---------- B: the Graph screen ----------
// The graph takes the work area's width: lanes, refs and message, author, date, hash. The picked commit's files and
// diff sit under it, as on History. The sidebar lists the refs; picking one moves to its commit.
function refSide(rows, S = D) {
  const laneOf = new Map(rows.map((r) => [r.c.hash, r.node]));
  const item = (r, icon) => {
    const lane = laneOf.get(r.hash);
    const here = r.kind === "local" && r.name === S.snap.head.branch;
    const hidden = lane === undefined;
    return `<div class="row gr-side-ref"${hidden ? " data-hidden" : ""}><button type="button" class="row-main" title="${hidden ? `${esc(r.name)} is not on ${esc(S.snap.head.branch)}. Show all branches to see it.` : `Go to ${short(r.hash)}`}"><span class="gr-swatch"${hidden ? "" : ` style="--c: var(--lane-${lane})"`}>${ic(icon)}</span><span class="name${here ? " is-here" : ""}">${esc(r.name)}</span><span class="gr-side-hash num">${short(r.hash)}</span></button></div>`;
  };
  const group = (label, kind, icon) => {
    const list = S.snap.refs.filter((r) => r.kind === kind);
    return `<div class="day">${label}<span class="count">${list.length}</span></div>${list.map((r) => item(r, icon)).join("")}`;
  };
  return `  <div class="side-head"><h2>Graph</h2><span class="side-acts"><button type="button" class="icon-btn" title="Fetch from origin" aria-label="Fetch from origin">${ic("refresh-cw")}</button></span></div>
  <div class="tree gr-side" role="list">
    ${group("Branches", "local", "git-branch")}
    ${group("On origin", "remote", "cloud")}
    ${group("Tags", "tag", "tag")}
  </div>`;
}

export function graphTable({ scope = "all", filter = "", sel, S = D } = {}) {
  const list = scopeList(scope, S);
  const rows = layout(list);
  const lanes = width(rows);
  const q = filter.trim().toLowerCase();
  const hit = (c) => !q || c.subject.toLowerCase().includes(q) || c.author.toLowerCase().includes(q) || c.hash.startsWith(q);
  const matches = list.filter(hit).length;
  const body = rows.map((r) => {
    const c = r.c, unpushed = S.headSet.has(c.hash) && !S.pushedSet.has(c.hash);
    const svg = laneSvg(r, { lanes, w: GW, h: 32, head: c.hash === S.snap.head.hash, unpushed, merge: c.parents.length > 1 });
    return `<div class="row gr-row" data-ctx="commit"${unpushed ? "" : " data-pushed"}${c.hash === sel ? ' aria-current="page"' : ""}${hit(c) ? "" : " data-miss"}><button type="button" class="row-main">
      <span class="gr-g">${svg}</span>
      <span class="gr-msg">${refPills(c.hash, r.node, S)}<span class="name">${esc(c.subject)}</span>${unpushed ? `<span class="c-out" title="Not pushed yet">${ic("arrow-up")}<span class="visually-hidden">Not pushed yet</span></span>` : ""}</span>
      <span class="gr-who">${esc(c.author)}</span>
      <time class="gr-when" datetime="${iso(c.time)}" title="${full(c.time)}">${when(c.time)}</time>
      <span class="gr-hash num">${short(c.hash)}</span>
    </button></div>`;
  }).join("\n    ");
  return { rows, lanes, matches, html: `<div class="gr-head-row" aria-hidden="true" style="--gw: ${lanes * GW}px"><span>Graph</span><span>Message</span><span>Author</span><span>Date</span><span>Commit</span></div>
  <div class="tree gr-table" role="list" aria-label="Commits" style="--gw: ${lanes * GW}px">
    ${body}
  </div>`, count: list.length };
}

export function graphPage({ screen, scope = "all", filter = "", commitWork, S = D }) {
  const selHash = S.snap.head.hash;
  const t = graphTable({ scope, filter, sel: selHash, S });
  const { work: detail, extra } = commitWork(S.byHash.get(selHash), S);
  const tools = `<div class="gr-tools">
  ${scopeSeg(scope, S)}
  <div class="search gr-search">${ic("search")}<input class="field" placeholder="Message, author or hash" aria-label="Find a commit" value="${esc(filter)}"></div>
  <span class="gr-count">${filter ? `${t.matches} of ${t.count} match` : plural(t.count, "commit")}</span>
</div>`;
  const body = `${strip("repo", S === D ? undefined : S.repo.name)}
${rail("graph")}
<div class="panel">
<aside class="sidebar">
  <div class="side-resize" role="separator" aria-orientation="vertical" aria-label="Resize sidebar"></div>
  ${repoBar(S === D ? {} : { branch: S.snap.head.branch, ahead: S.snap.head.ahead })}
${refSide(t.rows, S)}
</aside>
<main class="work gr-work">
${tools}
<div class="gr-top">
  ${t.html}
</div>
<div class="divider gr-split" role="separator" aria-orientation="horizontal" aria-label="Resize the graph"></div>
<div class="gr-detail">
${detail}
</div>
${logbar()}
</main>
</div>
${overlays()}
${extra}`;
  return doc({ title: `Graph, ${S.repo.name}, nyct`, screen, body });
}

// ---------- the proposal ----------
const STATES = [
  ["graph", "All branches", "A rail item under History. The graph takes the work area; the picked commit’s files and diff sit under it. The sidebar lists the refs.", 800],
  ["graph-head", "This branch", "Other branches’ refs stay in the sidebar, greyed, with a note on how to show them.", 800],
  ["graph-busy", "Busy branches, A to G", "A repository built to split and merge again and again: seven branches, four merges. At its busiest, five lanes run side by side.", 800],
  ["graph-filter", "Finding “export”", "Rows that do not match fade; the graph stays whole, so where a match sits still reads.", 800],
];
export function proposal() {
  const item = (icon, t, d) => `<li>${ic(icon)}<strong>${t}</strong>${d}</li>`;
  const body = `<main class="home prop">
  <div class="prop-col">
    <header class="prop-head">
      <h1>The commit graph, a screen of its own</h1>
      <p>Every branch, remote and tag, with lanes drawn beside the commits. History stays as it is, for the branch you are on.</p>
    </header>

    <section class="prop-sec" aria-labelledby="b-h">
      <h2 id="b-h">Four states, live</h2>
      <div class="prop-shots">
      ${shot(STATES[0], true)}
      ${STATES.slice(1).map((x) => shot(x)).join("\n      ")}
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="same-h">
      <h2 id="same-h">How it reads</h2>
      <ul class="prop-list" data-tone="kept">
        ${item("git-branch", "All branches by default", "Local branches, origin and tags. The switch narrows to the checked-out branch.")}
        ${item("git-merge", "Square lines", "A lane only runs straight down. A branch leaving or a merge arriving turns along the commit’s row with a rounded corner, never on a slant.")}
        ${item("circle-dot", "The dots", "Filled: on origin. Hollow: not pushed yet. A ring round it: the commit you have checked out. A merge’s dot is smaller.")}
        ${item("tag", "The refs", "A pill in the branch’s lane colour. A branch and its origin copy at the same commit are one pill with a cloud. A tag is plain.")}
        ${item("ellipsis", "Right-click a commit", "Today’s commit menu: Undo, Revert, New branch from here, Tag, Check out. Nothing to drag yet.")}
      </ul>
    </section>

    <section class="prop-sec" aria-labelledby="layer-h">
      <h2 id="layer-h">In the code</h2>
      <div class="prop-contracts prop-contracts--one">
        <pre class="prop-code"><code>history.rs    log() already reads --branches --remotes --tags HEAD --topo-order with parents: no change
lib/graph.ts  layout(list) → per row { col, lanes above, lanes below, colour }; pure, tested on its own
Lanes.tsx     one SVG strip per row, square turns; colours are --lane-0 to --lane-7 (the project colours)
GraphPane     a rail item under History: scope switch, find, the table, the refs sidebar, the detail under a split
store         graph: { scope: "all" | "head", selected, filter } per repository; CommitDetail shared with History</code></code></pre>
      </div>
    </section>
  </div>
</main>`;
  return doc({ title: "Commit graph proposal, nyct", screen: "graph-proposal", body });
}

export const graphPages = (commitWork) => [
  { file: "graph-proposal.html", html: proposal() },
  { file: "graph.html", html: graphPage({ screen: "graph", commitWork }) },
  { file: "graph-head.html", html: graphPage({ screen: "graph-head", scope: "head", commitWork }) },
  { file: "graph-filter.html", html: graphPage({ screen: "graph-filter", filter: "export", commitWork }) },
  { file: "graph-busy.html", html: graphPage({ screen: "graph-busy", commitWork, S: D.busy }) },
];
