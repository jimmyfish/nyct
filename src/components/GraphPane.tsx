import "./GraphPane.css";
import { type CSSProperties, type KeyboardEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../store";
import { headHistory, matchCommit, short } from "../store/history";
import type { Commit, Ref } from "../types";
import { ctxAt } from "../lib/ctx";
import { type GraphRow, dotX, laneCount, layout, rowPaths } from "../lib/graph";
import { full, iso, when } from "../lib/time";
import { type CommitFlags, commitMenu } from "./CommitInfo";
import { CommitPane } from "./CommitPane";
import { listArrows, rowMenuKeys } from "./HistoryPane";
import { Icon, type IconName } from "./Icon";
import { RepoBar } from "./RepoBar";

/** a filled graph shows this many rows; Find narrows what reads, the scope narrows what is drawn */
const SHOWN = 1500;
/** a lane's width and a row's height, in px */
const GW = 22;
const RH = 32;
/** the graph's share of the work area's height, above the picked commit */
const SPLIT = { def: 0.6, min: 0.2, max: 0.85, step: 0.05 };
const clampSplit = (v: number) => Math.min(SPLIT.max, Math.max(SPLIT.min, v));

const lane = (n: number) => ({ "--c": `var(--lane-${n})` }) as CSSProperties;

/** One row's strip of the graph: an SVG as tall as the row. Lines are lane colours; the dot is the commit. */
function Lanes({ row, lanes, head, unpushed, merge }: { row: GraphRow; lanes: number; head: boolean; unpushed: boolean; merge: boolean }) {
  const cx = dotX(row, GW);
  const cy = RH / 2;
  const r = merge ? 3.5 : 4.5;
  return (
    <svg className="gr-lanes" aria-hidden="true" width={lanes * GW} height={RH} viewBox={`0 0 ${lanes * GW} ${RH}`}>
      {rowPaths(row, GW, RH).map((p, i) => (
        <path key={i} style={lane(p.color)} d={p.d} />
      ))}
      {head && <circle className="gr-head" style={lane(row.node)} cx={cx} cy={cy} r={r + 3.5} />}
      <circle className={unpushed ? "gr-dot gr-dot--out" : "gr-dot"} style={lane(row.node)} cx={cx} cy={cy} r={r} />
    </svg>
  );
}

/** The refs at a commit as pills in its lane colour. A branch and its origin copy at the same commit are one pill. */
function RefPills({ refs, node, headName }: { refs: Ref[]; node: number; headName: string | null }) {
  if (!refs.length) return null;
  const locals = refs.filter((r) => r.kind === "local");
  const remotes = refs.filter((r) => r.kind === "remote" && !locals.some((l) => `origin/${l.name}` === r.name));
  const tags = refs.filter((r) => r.kind === "tag");
  return (
    <>
      {locals.map((r) => {
        const synced = refs.some((o) => o.kind === "remote" && o.name === `origin/${r.name}`);
        const here = r.name === headName;
        return (
          <span key={`l:${r.name}`} className="gr-ref" data-head={here ? "" : undefined} style={lane(node)} title={`${r.name}${here ? ", checked out" : ""}${synced ? ", same as on origin" : ""}`}>
            <Icon name="git-branch" />
            {r.name}
            {synced && (
              <>
                <Icon name="cloud" />
                <span className="visually-hidden">, same as on origin</span>
              </>
            )}
          </span>
        );
      })}
      {remotes.map((r) => (
        <span key={`r:${r.name}`} className="gr-ref gr-ref--remote" style={lane(node)} title={r.name}>
          <Icon name="cloud" />
          {r.name}
        </span>
      ))}
      {tags.map((r) => (
        <span key={`t:${r.name}`} className="gr-ref gr-ref--tag" title={`Tag ${r.name}`}>
          <Icon name="tag" />
          {r.name}
        </span>
      ))}
    </>
  );
}

/**
 * Graph: every branch, remote and tag as a commit graph, lanes drawn beside the commits. The sidebar lists the refs
 * (a click goes to its commit); the work area has the scope switch and Find over the table, and the picked commit
 * (CommitPane, as on History) under a split the user can drag.
 */
export function GraphPane({ root }: { root: string }) {
  const repo = useStore((s) => s.repos[root]);
  const st = useStore.getState();
  // the native menu's Find lands here, as on History
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const find = () => requestAnimationFrame(() => searchRef.current?.select());
    window.addEventListener("nyct:filter", find);
    return () => window.removeEventListener("nyct:filter", find);
  }, []);
  const snap = repo?.snap ?? null;
  const log = repo?.log;
  const H = useMemo(() => headHistory(snap, log ?? []), [snap, log]);
  const gv = repo?.graph ?? { selected: null, filter: "", scope: "all" as const };
  const list = useMemo(() => (gv.scope === "head" ? H.list : (log ?? [])), [gv.scope, H, log]);
  const shown = useMemo(() => list.slice(0, SHOWN), [list]);
  const rows = useMemo(() => layout(shown), [shown]);
  const lanes = Math.max(1, laneCount(rows));
  const nodeOf = useMemo(() => new Map(rows.map((r) => [r.hash, r.node])), [rows]);
  const inList = useMemo(() => new Set(list.map((c) => c.hash)), [list]);
  const q = gv.filter.trim();
  const matches = useMemo(() => (q ? list.filter((c) => matchCommit(c, q)).length : list.length), [list, q]);
  const refsAt = useMemo(() => {
    const m = new Map<string, Ref[]>();
    for (const r of snap?.refs ?? []) m.set(r.hash, [...(m.get(r.hash) ?? []), r]);
    return m;
  }, [snap]);

  const headHash = snap?.head.hash ?? null;
  const sel: Commit | null = (gv.selected ? H.byHash.get(gv.selected) : undefined) ?? (headHash ? H.byHash.get(headHash) : undefined) ?? shown[0] ?? null;

  // the split between the graph and the picked commit: the graph's share of the height
  const [split, setSplit] = useState(SPLIT.def);
  const workRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  // a ref picked in the sidebar brings its row into view
  const [reveal, setReveal] = useState<string | null>(null);
  useEffect(() => {
    if (!reveal) return;
    const row = [...(tableRef.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])].find((x) => x.dataset.key === reveal);
    row?.scrollIntoView({ block: "nearest" });
    setReveal(null);
  }, [reveal]);

  if (!repo || !snap) return null;
  const head = snap.head;
  const flags = (c: Commit): CommitFlags => ({ isHead: c.hash === head.hash, pushed: H.pushed.has(c.hash), branch: head.branch });
  const items = (c: Commit) => commitMenu(root, c, flags(c));
  const pick = (hash: string) => st.selectGraphCommit(root, hash);
  const scopeName = head.branch ?? short(head.hash);

  const startSplit = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const work = workRef.current;
    const top = topRef.current;
    if (!work || !top) return;
    e.preventDefault();
    const grip = e.currentTarget;
    grip.setPointerCapture(e.pointerId);
    // the graph and the detail share what the tools row and the grip leave
    const y0 = top.getBoundingClientRect().top;
    const room = work.getBoundingClientRect().bottom - y0 - grip.offsetHeight;
    const move = (m: globalThis.PointerEvent) => room > 0 && setSplit(clampSplit((m.clientY - y0) / room));
    const end = () => {
      grip.removeEventListener("pointermove", move);
      grip.removeEventListener("pointerup", end);
      grip.removeEventListener("pointercancel", end);
      document.body.classList.remove("gr-resizing");
    };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", end);
    grip.addEventListener("pointercancel", end);
    document.body.classList.add("gr-resizing");
  };
  const splitKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    setSplit((v) => clampSplit(v + (e.key === "ArrowUp" ? -SPLIT.step : SPLIT.step)));
  };

  const refItem = (r: Ref, icon: IconName) => {
    const node = nodeOf.get(r.hash);
    const here = r.kind === "local" && r.name === head.branch;
    const hidden = node === undefined;
    const title = !hidden ? `Go to ${short(r.hash)}` : inList.has(r.hash) ? `${r.name} is older than the newest ${SHOWN.toLocaleString()} commits.` : `${r.name} is not on ${scopeName}. Show all branches to see it.`;
    return (
      // biome-ignore lint/a11y/useSemanticElements: rows are styled divs (.row); an li would bring list defaults the CSS does not reset
      <div key={`${r.kind}:${r.name}`} className="row gr-side-ref" role="listitem" data-hidden={hidden ? "" : undefined}>
        <button
          type="button"
          className="row-main"
          title={title}
          aria-disabled={hidden || undefined}
          onClick={() => {
            if (hidden) return;
            pick(r.hash);
            setReveal(r.hash);
          }}
        >
          <span className="gr-swatch" style={node === undefined ? undefined : lane(node)}>
            <Icon name={icon} />
          </span>
          <span className={here ? "name is-here" : "name"}>{r.name}</span>
          <span className="gr-side-hash num">{short(r.hash)}</span>
        </button>
      </div>
    );
  };
  const refGroup = (label: string, kind: string, icon: IconName) => {
    const refs = snap.refs.filter((r) => r.kind === kind);
    return (
      <>
        <div className="day">
          {label}
          <span className="count">{refs.length}</span>
        </div>
        {refs.map((r) => refItem(r, icon))}
      </>
    );
  };

  const sidebar = (
    <aside className="sidebar">
      <RepoBar root={root} />
      <div className="side-head">
        <h2>Graph</h2>
        <span className="side-acts">
          <button type="button" className="icon-btn" title="Fetch from origin" aria-label="Fetch from origin" disabled={!snap.remotes.length} onClick={() => void st.fetch(root)}>
            <Icon name="refresh-cw" />
          </button>
        </span>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: the tree is a styled div; a ul would bring list margins, padding and bullets the .tree CSS does not reset */}
      <div className="tree gr-side" role="list" aria-label="Branches, remotes and tags">
        {refGroup("Branches", "local", "git-branch")}
        {refGroup("On origin", "remote", "cloud")}
        {refGroup("Tags", "tag", "tag")}
      </div>
    </aside>
  );

  const tools = (
    <div className="gr-tools">
      {/* biome-ignore lint/a11y/useSemanticElements: a segmented switch of toggle buttons, not a fieldset of inputs */}
      <span className="seg gr-scope" role="group" aria-label="Which commits">
        <button type="button" aria-pressed={gv.scope === "all"} onClick={() => st.setGraphScope(root, "all")}>
          All branches
        </button>
        <button type="button" aria-pressed={gv.scope === "head"} onClick={() => st.setGraphScope(root, "head")}>
          {scopeName}
        </button>
      </span>
      <div className="search gr-search">
        <Icon name="search" />
        <input ref={searchRef} className="field" placeholder="Message, author or hash" aria-label="Find a commit" value={gv.filter} spellCheck={false} autoComplete="off" onChange={(e) => st.setGraphFilter(root, e.target.value)} />
      </div>
      <span className="gr-count" aria-live="polite">
        {q ? `${matches} of ${list.length} match` : `${list.length.toLocaleString()} ${list.length === 1 ? "commit" : "commits"}`}
      </span>
    </div>
  );

  if (!sel) {
    return (
      <>
        {sidebar}
        <main className="work">
          <div className="empty">
            <strong>No commits yet</strong>
            <span>Commit your first change from the Changes tab.</span>
          </div>
        </main>
      </>
    );
  }

  const gw = { "--gw": `${lanes * GW}px` } as CSSProperties;
  const splitStyle = { "--gr-top": `${split}fr`, "--gr-bottom": `${1 - split}fr` } as CSSProperties;
  return (
    <>
      {sidebar}
      <main ref={workRef} className="work gr-work" style={splitStyle}>
        {tools}
        <div ref={topRef} className="gr-top">
          <div className="gr-head-row" aria-hidden="true" style={gw}>
            <span>Graph</span>
            <span>Message</span>
            <span>Author</span>
            <span>Date</span>
            <span>Commit</span>
          </div>
          {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: arrow keys bubble up from the focused row buttons; the list itself never takes focus */}
          {/* biome-ignore lint/a11y/useSemanticElements: the tree is a styled div; a ul would bring list margins, padding and bullets the .tree CSS does not reset */}
          <div
            ref={tableRef}
            className="tree gr-table"
            role="list"
            aria-label="Commits"
            style={gw}
            onKeyDown={(e) =>
              listArrows(
                e,
                shown.map((c) => c.hash),
                sel.hash,
                pick,
              )
            }
          >
            {rows.map((r, i) => {
              const c = shown[i];
              const unpushed = H.headSet.has(c.hash) && !H.pushed.has(c.hash);
              const miss = q && !matchCommit(c, q);
              return (
                // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a listitem; its button child carries focus and keys, the context menu is a mouse shortcut
                // biome-ignore lint/a11y/useSemanticElements: rows are styled divs (.row); an li would bring list defaults the CSS does not reset
                <div
                  key={c.hash}
                  className="row gr-row"
                  role="listitem"
                  data-key={c.hash}
                  data-pushed={unpushed ? undefined : ""}
                  data-miss={miss ? "" : undefined}
                  aria-current={c.hash === sel.hash ? "page" : undefined}
                  onContextMenu={(e) => ctxAt(e, items(c))}
                >
                  <button type="button" className="row-main" onClick={() => pick(c.hash)} onKeyDown={(e) => rowMenuKeys(e, () => items(c))}>
                    <span className="gr-g">
                      <Lanes row={r} lanes={lanes} head={c.hash === head.hash} unpushed={unpushed} merge={c.parents.length > 1} />
                    </span>
                    <span className="gr-msg">
                      <RefPills refs={refsAt.get(c.hash) ?? []} node={r.node} headName={head.branch} />
                      <span className="name">{c.subject}</span>
                      {unpushed && (
                        <span className="c-out" title="Not pushed yet">
                          <Icon name="arrow-up" />
                          <span className="visually-hidden">Not pushed yet</span>
                        </span>
                      )}
                    </span>
                    <span className="gr-who">{c.author}</span>
                    <time className="gr-when" dateTime={iso(c.time)} title={full(c.time)}>
                      {when(c.time)}
                    </time>
                    <span className="gr-hash num">{short(c.hash)}</span>
                  </button>
                </div>
              );
            })}
            {list.length > SHOWN && <p className="side-sum">Showing the newest {SHOWN.toLocaleString()} commits.</p>}
          </div>
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: a focusable drag-and-key resize grip, not a rule; an <hr> cannot take the handlers or the grip styling */}
        <div
          className="divider gr-split"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize the graph"
          aria-valuenow={Math.round(split * 100)}
          aria-valuemin={Math.round(SPLIT.min * 100)}
          aria-valuemax={Math.round(SPLIT.max * 100)}
          tabIndex={0}
          onPointerDown={startSplit}
          onKeyDown={splitKey}
        />
        <div className="gr-detail">
          <CommitPane root={root} commit={sel} flags={flags(sel)} onPick={pick} />
        </div>
      </main>
    </>
  );
}
