import "./WorktreesPane.css";
import { Fragment, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { open as pickFolder } from "@tauri-apps/plugin-dialog";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import { wtName, wtState } from "../store/worktrees";
import type { WorktreeCommit, WorktreeInfo } from "../types";
import { api, errText } from "../lib/api";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { COPY } from "../lib/platform";
import { full, iso, when } from "../lib/time";
import { StatusLetter, plural, type Letter } from "./CommitInfo";
import { Icon } from "./Icon";
import { RepoBar } from "./RepoBar";
import { SplitButton } from "./SplitButton";

// ---------- Worktrees ----------
// Every checkout of the repository on this machine, one folder per branch: this window's, the others, and the ones
// whose folder is gone (to clean up). The picked one in the work area: its files not committed, its commits not on
// the default branch, and what removing it would and would not take. Until each folder has been read (worktrees null)
// the rows come from the snapshot's list, with loading bars where the badges go.
// Preview: .hallmark/preview/worktrees*.html (worktree-pages.mjs).

const short = (h: string | null | undefined) => (h ?? "").slice(0, 7);
const trim = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);

/** porcelain v1 XY as the letter the preview sets */
const letter = (xy: string): Letter => {
  if (xy === "??") return "N";
  if (xy.includes("U") || xy === "AA" || xy === "DD") return "U";
  const l = xy[0] !== " " ? xy[0] : xy[1];
  return l === "A" || l === "D" || l === "R" ? l : "M";
};
const stateOf = (xy: string) => (xy === "??" ? "New, not tracked yet" : xy[0] !== " " ? "In the next commit" : "Changed, not in the next commit");

/** a row: the full read when there is one, else what the snapshot knows (path and branch) */
type Row = { path: string; branch: string | null; here: boolean; info: WorktreeInfo | null };
type RowState = "gone" | "here" | "other";
const stateOfRow = (r: Row): RowState => (r.info ? wtState(r.info) : r.here ? "here" : "other");

/** the row's second line */
function what(r: Row): string {
  if (r.info?.prunable != null) return "folder is gone";
  if (r.branch) return r.branch;
  if (!r.info) return "detached";
  return `${r.info.tag ?? short(r.info.head)}, detached`;
}

/** locked, files not committed, commits not pushed, and "local" for a branch not on origin */
function Badges({ r, loading }: { r: Row; loading: boolean }) {
  const s = stateOfRow(r);
  if (s === "gone")
    return (
      <span className="sub-flag" title="The folder is gone">
        <Icon name="circle-alert" />
        <span className="visually-hidden">The folder is gone</span>
      </span>
    );
  const mark = r.here && (
    <span className="here-mark" title="Open in this window">
      <Icon name="circle-dot" />
      <span className="visually-hidden">Open in this window</span>
    </span>
  );
  const w = r.info;
  if (loading || !w)
    return (
      <>
        {mark}
        <span className="wt-skel" aria-hidden="true" />
      </>
    );
  const n = w.files.length;
  return (
    <>
      <span className="ab num">
        {w.locked !== null && (
          <span title={`Locked: ${w.locked}`}>
            <Icon name="lock" />
            <span className="visually-hidden">Locked</span>
          </span>
        )}
        {n > 0 && (
          <span title={`${plural(n, "file")} not committed`}>
            <Icon name="file-pen-line" />
            {n}
          </span>
        )}
        {w.ahead > 0 && (
          <span title={`${plural(w.ahead, "commit")} not on origin`}>
            <Icon name="arrow-up" />
            {w.ahead}
          </span>
        )}
        {w.branch && !w.on_remote && (
          <span className="ab-note" title="This branch is not on origin">
            local
          </span>
        )}
      </span>
      {mark}
    </>
  );
}

export function WorktreesPane({ root }: { root: string }) {
  const repo = useStore((s) => s.repos[root]);
  const [q, setQ] = useState("");
  const st = useStore.getState();
  if (!repo?.snap) return null;
  const snap = repo.snap;
  const infos = repo.worktrees;
  const loading = infos === null;

  // the rows: the full read, else the snapshot's list. Which one is this window: the root's own path, else the one
  // on this branch, else the first (git lists the main worktree first)
  let rows: Row[];
  if (infos) rows = infos.map((w) => ({ path: w.path, branch: w.branch, here: w.current, info: w }));
  else {
    const list = snap.worktrees.length ? snap.worktrees : [{ path: root, branch: snap.head.branch }];
    let at = list.findIndex((w) => trim(w.path) === trim(root));
    if (at < 0) at = list.findIndex((w) => w.branch !== null && w.branch === snap.head.branch);
    if (at < 0) at = 0;
    rows = list.map((w, i) => ({ path: w.path, branch: w.branch, here: i === at, info: null }));
  }
  const here = rows.find((r) => r.here) ?? rows[0];
  const others = rows.filter((r) => r !== here);
  const gone = others.filter((r) => stateOfRow(r) === "gone");
  const live = others.filter((r) => stateOfRow(r) !== "gone");
  const mainPath = (rows.find((r) => r.info?.main) ?? rows[0]).path;
  const mainName = wtName(mainPath);
  const hereBranch = here.branch ?? snap.head.branch ?? (short(snap.head.hash) || "this one");
  const empty = others.length === 0;

  const picked = repo.worktreesView.selected;
  const sel = rows.find((r) => r.path === picked) ?? others[0] ?? here;
  const pick = (path: string) => st.selectWorktree(root, path);

  // ---------- what each one can do ----------
  const fail = (text: string) => (e: unknown) => st.notify({ tone: "error", text, detail: errText(e) });
  const open = (r: Row) => void st.openRepo(r.path);
  const reveal = (r: Row) => void api.reveal(r.path, "").catch(fail("Couldn't show the folder"));
  const terminal = (r: Row) => void api.openTerminal(r.path).catch(fail("Couldn't open a terminal there"));
  const cleanUp = () => void st.pruneWorktrees(root);
  // a folder moved by hand: point git at where it is now
  const findFolder = async (r: Row) => {
    const at = await pickFolder({ directory: true, multiple: false, title: `Where is ${wtName(r.path)} now?`, defaultPath: dirOf(trim(r.path)) || undefined }).catch(() => null);
    if (typeof at === "string" && at) await st.repairWorktree(root, at);
  };
  const lockItem = (r: Row): MenuItem | null => {
    if (!r.info || r.info.main) return null;
    return r.info.locked !== null
      ? { icon: "lock", label: "Unlock", onSelect: () => void st.unlockWorktree(root, r.path) }
      : { icon: "lock", label: "Lock…", onSelect: () => st.openDialog("lock-worktree", r.path) };
  };
  /** git removes neither the main worktree nor this window's, and refuses a locked one */
  const removable = (r: Row) => !!r.info && !r.here && !r.info.main && r.info.locked === null && r.info.prunable === null;
  const removeItem = (r: Row): MenuItem => ({
    icon: "trash-2",
    label: "Remove worktree…",
    danger: true,
    disabled: !removable(r),
    onSelect: () => st.openDialog("remove-worktree", r.path),
  });
  // the Open button's menu: everything but Open
  const moreItems = (r: Row): MenuItem[] => {
    const lock = lockItem(r);
    return [
      { icon: "folder-open", label: COPY.reveal, onSelect: () => reveal(r) },
      { icon: "square-terminal", label: "Open in Terminal", onSelect: () => terminal(r) },
      { icon: "copy", label: "Copy path", onSelect: () => copyText(r.path) },
      ...(lock ? [lock] : []),
      ...(r.here || r.info?.main ? [] : ["-" as const, removeItem(r)]),
    ];
  };
  const rowItems = (r: Row): MenuItem[] => {
    if (stateOfRow(r) === "gone")
      return [
        { icon: "wrench", label: "Clean up", onSelect: cleanUp },
        { icon: "folder-open", label: "Find the folder…", onSelect: () => void findFolder(r) },
        "-",
        { icon: "copy", label: "Copy path", onSelect: () => copyText(r.path) },
      ];
    return [...(r.here ? [] : [{ icon: "external-link", label: "Open", onSelect: () => open(r) }, "-" as const]), ...moreItems(r)];
  };

  // ---------- the sidebar ----------
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const match = (r: Row) => words.every((w) => `${wtName(r.path)} ${r.branch ?? ""} ${r.path}`.toLowerCase().includes(w));
  const dirty = live.filter((r) => (r.info?.files.length ?? 0) > 0).length;
  const locked = live.filter((r) => r.info?.locked != null).length;

  const row = (r: Row) => {
    const s = stateOfRow(r);
    const menu = (e: MouseEvent) => ctxAt(e, rowItems(r));
    const w = what(r);
    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: right-click is a shortcut; the row-more button opens the same menu from the keyboard
      // biome-ignore lint/a11y/useSemanticElements: the row is a flex .row like the other panes; an li would bring list styling
      <div
        key={r.path}
        className="row commit"
        role="listitem"
        data-key={r.path}
        data-here={r.here || undefined}
        data-locked={r.info?.locked != null || undefined}
        data-gone={s === "gone" || undefined}
        aria-current={r.path === sel.path ? "page" : undefined}
        onContextMenu={menu}
      >
        <button type="button" className="row-main" onClick={() => pick(r.path)} onDoubleClick={() => s === "other" && open(r)}>
          <span className="c-text">
            <span className="name">{wtName(r.path)}</span>
            <span className="c-who" title={w}>
              {w}
            </span>
          </span>
          <span className="c-end">
            <Badges r={r} loading={loading} />
          </span>
        </button>
        <button type="button" className="icon-btn row-more" aria-label={`More for ${wtName(r.path)}`} aria-haspopup="menu" title="More, or right-click the row" onClick={(e) => ctxBelow(e.currentTarget, rowItems(r))}>
          <Icon name="ellipsis" />
        </button>
      </div>
    );
  };
  const group = (label: string, list: Row[], items?: MenuItem[]) => {
    const xs = list.filter(match);
    if (!xs.length) return null;
    return (
      <Fragment key={label}>
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: right-click on a group head is a shortcut; Clean up is also in the work area */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: right-click on a group head is a shortcut; Clean up is also in the work area */}
        <div className="row group" onContextMenu={items ? (e) => ctxAt(e, items) : undefined}>
          <span className="group-name">{label}</span>
          <span className="count">{xs.length}</span>
        </div>
        {xs.map(row)}
      </Fragment>
    );
  };
  const shown = rows.filter(match).length;

  const sidebar = (
    <aside className="sidebar">
      <RepoBar root={root} />
      <div className="side-head">
        <h2>Worktrees</h2>
      </div>
      <div className="side-tools">
        <div className="search">
          <Icon name="search" />
          <input className="field" placeholder="Find a worktree" aria-label="Find a worktree" value={q} spellCheck={false} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className="icon-btn icon-btn--filled" title="Add a worktree" aria-label="Add a worktree" onClick={() => st.openDialog("add-worktree")}>
          <Icon name="plus" />
        </button>
      </div>
      {!empty && (
        <p className="side-sum">
          {loading
            ? "Reading each folder…"
            : `${plural(others.length, "other worktree")}: ${dirty} with files not committed, ${locked} locked, ${gone.length} with ${gone.length === 1 ? "its folder" : "their folders"} gone.`}
        </p>
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: the .tree container shared with the other panes; a ul would bring list styling */}
      <div className="tree wt-tree" role="list">
        {group("This window", [here])}
        {empty ? (
          <div className="empty wt-none">
            <span>No other worktrees yet.</span>
          </div>
        ) : (
          <>
            {group("Other worktrees", live)}
            {group("To clean up", gone, [{ icon: "wrench", label: "Clean up", onSelect: cleanUp }])}
          </>
        )}
        {!shown && (
          <div className="empty">
            <strong>No worktree matches</strong>
          </div>
        )}
      </div>
      <div className="side-foot">
        <Icon name="info" />
        <span>A branch can be checked out in one worktree at a time.</span>
      </div>
    </aside>
  );

  // ---------- the work area ----------
  let work: ReactNode;
  const failed = loading ? repo.worktreesView.error : null;
  if (failed)
    work = (
      <div className="section">
        <div className="empty es-big">
          <span className="es-icon">
            <Icon name="circle-alert" className="ico-lg" />
          </span>
          <strong>Couldn't read the worktrees</strong>
          <span>{failed}</span>
          <span className="es-actions">
            <button type="button" className="btn btn--primary" onClick={() => void st.loadWorktrees(root)}>
              <Icon name="refresh-cw" />
              Try again
            </button>
          </span>
        </div>
      </div>
    );
  else if (empty)
    work = (
      <div className="section">
        <div className="empty es-big">
          <span className="es-icon">
            <Icon name="folder-plus" className="ico-lg" />
          </span>
          <strong>Work on two branches at once</strong>
          <span>
            A worktree is a second folder of {mainName} with another branch checked out. Review or fix something there, and leave {hereBranch} as it is here.
          </span>
          <span className="es-actions">
            <button type="button" className="btn btn--primary" onClick={() => st.openDialog("add-worktree")}>
              <Icon name="folder-plus" />
              Add a worktree
            </button>
          </span>
        </div>
      </div>
    );
  else if (stateOfRow(sel) === "gone") work = <GoneDetail r={sel} onCleanUp={cleanUp} onFind={() => void findFolder(sel)} />;
  else
    work = (
      <Detail
        key={sel.path}
        root={root}
        r={sel}
        base={snap.default_branch}
        loading={loading}
        removable={removable(sel)}
        more={moreItems(sel)}
        onOpen={() => open(sel)}
      />
    );

  return (
    <>
      {sidebar}
      <main className="work">{work}</main>
    </>
  );
}

/** the request line's field: the folder, its branch (or tag) and its commit */
function Field({ r }: { r: Row }) {
  const head = short(r.info?.head);
  const tag = !r.branch ? r.info?.tag : null;
  return (
    <div className="url-field commit-field">
      <span className="cf-subj">{r.path}</span>
      {r.branch ? (
        <span className="cf-branch">
          <Icon name="git-branch" />
          {r.branch}
        </span>
      ) : (
        tag && (
          <span className="cf-branch">
            <Icon name="tag" />
            {tag}
          </span>
        )
      )}
      {head && <span className="cf-hash num">{head}</span>}
    </div>
  );
}

const skelRows = (cols: string[], n: number) =>
  Array.from({ length: n }, (_, i) => (
    // biome-ignore lint/a11y/noAriaHiddenOnFocusable: Biome reads the implicit row role as interactive; a skeleton tr has no tabIndex and is never focusable
    <tr key={i} aria-hidden="true">
      {cols.map((w, j) => (
        <td key={j}>
          <span className="wt-skel" style={{ "--w": w } as CSSProperties} />
        </td>
      ))}
    </tr>
  ));

/** The picked worktree: Open and its menu, the last commit, what is not committed, what is not on the default branch,
 *  and what removing it would and would not take */
function Detail({ root, r, base, loading, removable, more, onOpen }: { root: string; r: Row; base: string | null; loading: boolean; removable: boolean; more: MenuItem[]; onOpen: () => void }) {
  const st = useStore.getState();
  const [tab, setTab] = useState<"files" | "log">("files");
  const w = loading ? null : r.info;
  const name = wtName(r.path);
  const files = w?.files ?? [];
  const log = w?.not_on_base ?? [];
  const n = files.length;
  // a branch never pushed: only this machine has it
  const only = w?.branch && !w.on_remote ? w.branch : null;
  // Push it: the branch from its own folder, as Push does on this window's
  const push = () => {
    if (r.here) return void st.push(root);
    const tags = useStore.getState().settings.sync.pushTags;
    void st.act(root, `Push ${only ?? name}`, () => api.remote(r.path, "push", { rebase: false, prune: false, tags, force: false }));
  };
  const commitItems = (c: WorktreeCommit): MenuItem[] => [
    { icon: "copy", label: "Copy hash", onSelect: () => copyText(c.hash) },
    { icon: "copy", label: "Copy message", onSelect: () => copyText(c.subject) },
  ];
  const lockNote = w?.locked != null ? `, locked${w.locked ? `: ${w.locked}` : ""}` : "";
  const showLog = tab === "log" && !!base;

  return (
    <>
      <div className="request-line">
        <Field r={r} />
        <SplitButton
          primary
          disabled={r.here}
          tailDisabled={false}
          label="More for this worktree"
          title={r.here ? "Open in this window" : "Opens in a new tab, with its own Changes, History and Branches"}
          items={more}
          onClick={onOpen}
        >
          <Icon name="external-link" />
          Open
        </SplitButton>
      </div>
      <div className="req-title">
        <span className="name name--static">{name}</span>
        {w?.last ? (
          <span className="path">
            last commit{" "}
            <time dateTime={iso(w.last.time)} title={full(w.last.time)}>
              {when(w.last.time)}
            </time>{" "}
            by {w.last.author}
            {lockNote}
          </span>
        ) : (
          lockNote && <span className="path">{lockNote.slice(2)}</span>
        )}
        {only && (
          <span className="rt-end rt-warn">
            <Icon name="triangle-alert" />
            <span>{only} is only on this machine</span>
            <button type="button" className="link" onClick={push}>
              Push it
            </button>
          </span>
        )}
      </div>
      <div className="subtabs">
        <button type="button" className="subtab" aria-pressed={!showLog} onClick={() => setTab("files")}>
          Not committed
          {w && <span className="n">{n}</span>}
        </button>
        {base && (
          <button type="button" className="subtab" aria-pressed={showLog} onClick={() => setTab("log")}>
            Not on {base}
            {w && <span className="n">{log.length}</span>}
          </button>
        )}
      </div>
      <div className="section">
        {!w ? (
          <>
            <div className="grid-box">
              <table className="grid">
                <thead>
                  <tr>
                    <th scope="col">File</th>
                    <th scope="col">State</th>
                  </tr>
                </thead>
                <tbody>{skelRows(["16rem", "10rem"], 2)}</tbody>
              </table>
            </div>
            <p className="visually-hidden" role="status">
              Reading {name}…
            </p>
          </>
        ) : showLog ? (
          log.length === 0 ? (
            <div className="empty">
              <strong>Every commit here is on {base}</strong>
            </div>
          ) : (
            <div className="grid-box">
              <table className="grid">
                <thead>
                  <tr>
                    <th scope="col">Commit</th>
                    <th scope="col">Message</th>
                    <th scope="col">Author</th>
                    <th scope="col" className="r">
                      When
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {log.map((c) => (
                    <tr key={c.hash} onContextMenu={(e) => ctxAt(e, commitItems(c))}>
                      <td className="num mono">{short(c.hash)}</td>
                      <td>{c.subject}</td>
                      <td>{c.author}</td>
                      <td className="r num">
                        <time dateTime={iso(c.time)} title={full(c.time)}>
                          {when(c.time)}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : n === 0 ? (
          <div className="empty">
            <strong>Everything here is committed</strong>
          </div>
        ) : (
          <div className="grid-box">
            <table className="grid">
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">State</th>
                </tr>
              </thead>
              <tbody>
                {files.map((f) => {
                  const dir = dirOf(f.path);
                  return (
                    <tr key={f.path} onContextMenu={(e) => ctxAt(e, [{ icon: "copy", label: "Copy path", onSelect: () => copyText(f.path) }])}>
                      <td className="wt-file">
                        <StatusLetter l={letter(f.xy)} />
                        {dir && <span className="muted">{dir}/</span>}
                        {baseOf(f.path)}
                      </td>
                      <td>{stateOf(f.xy)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {w && removable && (
          <>
            <h3 className="sec-h">If you remove it</h3>
            <ul className="forecast">
              {n > 0 && (
                <li>
                  <Icon name="archive" />
                  <span>nyct stashes the {plural(n, "file")} not committed first. Bring them back from Stashes, in any worktree</span>
                </li>
              )}
              {w.branch && (
                <li>
                  <Icon name="git-branch" />
                  <span>
                    <code>{w.branch}</code> stays{base ? `, with its ${plural(log.length, "commit")}` : ""}. Open it again here or in a new worktree
                  </span>
                </li>
              )}
              <li>
                <Icon name="trash-2" />
                <span>The folder goes, with anything git ignores in it, such as build output</span>
              </li>
            </ul>
          </>
        )}
      </div>
    </>
  );
}

/** a worktree whose folder was deleted outside nyct: git still holds its branch until it is pruned */
function GoneDetail({ r, onCleanUp, onFind }: { r: Row; onCleanUp: () => void; onFind: () => void }) {
  const what = r.branch ?? (short(r.info?.head) || "its commit");
  return (
    <>
      <div className="request-line">
        <Field r={r} />
        <button type="button" className="btn btn--primary" title="Runs git worktree prune" onClick={onCleanUp}>
          <Icon name="wrench" />
          Clean up
        </button>
        <button type="button" className="btn" title="If the folder was moved, point git at it: git worktree repair" onClick={onFind}>
          <Icon name="folder-open" />
          Find the folder…
        </button>
      </div>
      <div className="req-title">
        <span className="name name--static">{wtName(r.path)}</span>
        <span className="rt-end rt-warn">
          <Icon name="circle-alert" />
          <span>Git says: {r.info?.prunable}</span>
        </span>
      </div>
      <div className="section">
        <div className="empty es-big">
          <span className="es-icon">
            <Icon name="circle-alert" className="ico-lg" />
          </span>
          <strong>The folder is gone</strong>
          <span>
            {r.path} was deleted or moved outside nyct. Until you clean up, git keeps {what} checked out there, so no other worktree can open it.
          </span>
          <span className="es-actions">
            <button type="button" className="btn btn--primary" onClick={onCleanUp}>
              <Icon name="wrench" />
              Clean up
            </button>
            <button type="button" className="btn" onClick={onFind}>
              <Icon name="folder-open" />
              Find the folder…
            </button>
          </span>
        </div>
        <ul className="forecast">
          <li>
            <Icon name="git-branch" />
            <span>
              Clean up keeps <code>{what}</code> and its commits. Only git's record of the folder goes
            </span>
          </li>
        </ul>
      </div>
    </>
  );
}
