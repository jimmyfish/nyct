import "./ChangesPane.css";
import { type CSSProperties, type MouseEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useStore, type MenuItem } from "../store";
import { pickSlot } from "../store/changes";
import { api, errText } from "../lib/api";
import { glideRows } from "../lib/motion";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { diffStats, FULL_CONTEXT, parseDiff } from "../lib/diff";
import { extOf, highlight } from "../lib/highlight";
import { COPY } from "../lib/platform";
import { isUnder, openRows, pathTree } from "../lib/tree";
import type { Change } from "../types";
import { CommitLine } from "./CommitLine";
import { ConflictPane } from "./ConflictPane";
import { DiffLayoutSwitch, DiffView, DiffWrapSwitch, St } from "./DiffView";
import { letterOf } from "./DiscardDialog";
import { FolderRow } from "./FolderRow";
import { Icon } from "./Icon";
import { RepoBar } from "./RepoBar";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const short = (h: string | null | undefined) => (h ?? "").slice(0, 7);
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const MINUS = "−";
// a file tree with checkboxes steps 24px a level, so a child's checkbox lands under its folder's caret
const FILE_STEP = 24;

/** a changed file as the sidebar reads it: staged = something of it is in the commit, unstaged = something isn't */
type File = Change & { staged: boolean; unstaged: boolean; untracked: boolean };
const fileOf = (c: Change): File => {
  const untracked = c.kind === "untracked";
  return { ...c, untracked, staged: !untracked && c.x !== ".", unstaged: untracked || c.y !== "." };
};

/** The Changes screen. While a merge, rebase, cherry-pick or revert is in progress it is the conflict screen instead,
 *  so the files to decide and the way to finish or cancel are what shows. Its dialogs (StashDialog, DiscardDialog)
 *  are mounted once by App, since Stashes and the native menu open "stash" too. */
export function ChangesPane({ root }: { root: string }) {
  const op = useStore((s) => s.repos[root]?.snap?.op ?? null);
  const ready = useStore((s) => !!s.repos[root]?.snap);
  if (!ready) return null;
  return op ? <ConflictPane root={root} /> : <Changes root={root} />;
}

/** what main (the default branch) holds that this branch doesn't, and whether merging it in would conflict */
function useMergeHint(root: string) {
  const snap = useStore((s) => s.repos[root]?.snap ?? null);
  const def = snap?.default_branch ?? null;
  const branch = snap?.head.branch ?? null;
  const head = snap?.head.hash ?? null;
  const defHash = snap?.refs.find((r) => r.kind === "local" && r.name === def)?.hash ?? null;
  const [hint, setHint] = useState<{ branch: string; behind: number; clean: boolean } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: defHash: read again when main moves (a fetch, a pull)
  useEffect(() => {
    setHint(null);
    if (!def || !branch || def === branch || !head) return;
    let live = true;
    (async () => {
      const lin = await api.lineage(root, "HEAD", def);
      if (!live || lin.behind_count === 0) return;
      const fc = await api.forecast(root, branch, def).catch(() => null);
      if (live) setHint({ branch: def, behind: lin.behind_count, clean: !!fc?.clean });
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [root, def, branch, head, defHash]);
  return hint;
}

function Changes({ root }: { root: string }) {
  const snap = useStore((s) => s.repos[root]?.snap);
  const log = useStore((s) => s.repos[root]?.log);
  const cv = useStore((s) => s.repos[root]?.changes);
  // a git write is running (a push, a pull): Push waits for it
  const busy = useStore((s) => !!s.busy);
  const st = useStore.getState();
  const [filter, setFilter] = useState("");
  // a file both in and out of the commit shows one part at a time; true shows the part in the commit
  const [inView, setInView] = useState<Record<string, boolean>>({});
  // the folders closed in the file tree, by path, kept per repository in repositories.toml; every folder starts open
  const stored = useStore((s) => s.workspace.folds?.[root]?.changes);
  const closed = useMemo(() => new Set(stored ?? []), [stored]);
  const hint = useMergeHint(root);
  const allBox = useRef<HTMLInputElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);

  const files = useMemo(() => (snap?.changes ?? []).filter((c) => c.kind !== "conflict").map(fileOf), [snap]);
  const sel = files.find((f) => f.path === cv?.selected) ?? files[0] ?? null;
  const staged = sel ? (sel.staged && sel.unstaged ? !!inView[sel.path] : sel.staged && !sel.unstaged) : false;
  const slot = sel ? pickSlot(sel.path, staged) : "";
  const picked = (cv && slot && cv.picks[slot]) || [];
  // File with changes picks in the full-context diff, whose hunk:line keys aren't the Diff tab's, so it has its own
  // slot; after a \0, so stash and discard (split("\0")[0]) still find the file's picks
  const withSlot = slot ? `${slot}\0with` : "";
  const withPicked = (cv && withSlot && cv.picks[withSlot]) || [];

  // the selected file's diff: the part not in the commit (index to worktree), or the part in it (HEAD to index)
  const [diff, setDiff] = useState<{ key: string; raw: string | null; error: string }>({ key: "", raw: null, error: "" });
  // the same diff read with the whole file as context: the Diff tab's expand arrows, and File with changes
  const [fullDiff, setFullDiff] = useState<{ key: string; raw: string | null; error: string }>({ key: "", raw: null, error: "" });
  const seen = useRef<Record<string, string>>({});
  const key = sel ? `${sel.path}|${staged}|${sel.untracked}` : "";
  // key holds sel's path, the part and untracked; snap: the diff is read again after every refresh, since a write or
  // an edit may have changed it
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again when key or snap changes, not when sel's object does
  useEffect(() => {
    if (!sel) return;
    let live = true;
    api
      .diffWorktree(root, sel.path, staged, sel.untracked && !staged)
      .then((raw) => {
        if (!live) return;
        setDiff({ key, raw, error: "" });
        // the diff moved under the picks (an edit, a refresh after staging): they'd point at other lines now
        const was = seen.current[slot];
        seen.current[slot] = raw;
        if (was !== undefined && was !== raw && (useStore.getState().repos[root]?.changes.picks[slot]?.length ?? 0) > 0) st.setPicks(root, slot, []);
      })
      .catch((e) => live && setDiff({ key, raw: null, error: errText(e) }));
    return () => {
      live = false;
    };
  }, [root, key, snap]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: as above, read again when key or snap changes
  useEffect(() => {
    if (!sel) return;
    let live = true;
    api
      .diffWorktree(root, sel.path, staged, sel.untracked && !staged, FULL_CONTEXT)
      .then((raw) => {
        if (!live) return;
        setFullDiff({ key, raw, error: "" });
        const was = seen.current[withSlot];
        seen.current[withSlot] = raw;
        if (was !== undefined && was !== raw && (useStore.getState().repos[root]?.changes.picks[withSlot]?.length ?? 0) > 0) st.setPicks(root, withSlot, []);
      })
      .catch((e) => live && setFullDiff({ key, raw: null, error: errText(e) }));
    return () => {
      live = false;
    };
  }, [root, key, snap]);

  const inc = files.filter((f) => f.staged).length;
  const full = files.filter((f) => f.staged && !f.unstaged).length;
  useEffect(() => {
    if (allBox.current) allBox.current.indeterminate = inc > 0 && full < files.length;
  }, [inc, full, files.length]);

  if (!snap || !cv) return null;
  const head = snap.head;
  const remote = head.upstream?.split("/")[0] || snap.remotes[0] || "origin";
  const subject = log?.find((c) => c.hash === head.hash)?.subject ?? "";
  const branch = head.branch ?? short(head.hash);
  const q = filter.trim().toLowerCase();
  const shown = q ? files.filter((f) => f.path.toLowerCase().includes(q)) : files;
  // while filtering, every folder shows open, so each match is in sight
  const rows = openRows(pathTree(shown, (f) => f.path), q ? new Set<string>() : closed);
  // the files a folder's row speaks for: those shown anywhere under it
  const under = (path: string) => shown.filter((f) => isUnder(dirOf(f.path), path));
  const toggleOpen = (path: string) =>
    glideRows(treeRef.current, () => {
      const next = new Set(closed);
      if (!next.delete(path)) next.add(path);
      st.setFolds(root, "changes", next);
    });
  // every folder of the whole tree, at every depth, for Collapse all / Expand all
  const folders = pathTree(files, (f) => f.path).flatMap((r) => (r.folder ? [r.path] : []));
  const anyOpen = folders.some((p) => !closed.has(p));
  const foldLabel = anyOpen ? "Collapse all" : "Expand all";
  const foldAll = () => glideRows(treeRef.current, () => st.setFolds(root, "changes", anyOpen ? folders : []));

  const fileMenu = (f: File): MenuItem[] => {
    const items: MenuItem[] = [];
    if (f.unstaged) items.push({ icon: "check", label: "Include in the commit", onSelect: () => void st.includeFiles(root, [f.path]) });
    if (f.staged) items.push({ icon: "x", label: "Leave out of the commit", onSelect: () => void st.leaveOut(root, [f.path]) });
    items.push(
      { icon: "archive", label: "Stash only this file…", onSelect: () => st.openDialog("stash", f.path) },
      { icon: "undo-2", label: "Discard changes…", danger: true, onSelect: () => st.openDialog("discard", f.path) },
      "-",
      { icon: "external-link", label: "Open in editor", disabled: f.y === "D", onSelect: () => void api.openFile(root, f.path).catch((e) => st.notify({ tone: "error", text: "The editor didn't open", detail: errText(e) })) },
      { icon: "folder-open", label: COPY.reveal, onSelect: () => void api.reveal(root, f.path).catch(() => {}) },
      { icon: "copy", label: "Copy path", onSelect: () => copyText(f.path) },
      "-",
    );
    if (f.untracked) items.push({ icon: "eye", label: "Ignore this file", onSelect: () => void st.ignoreFile(root, f.path) });
    // a file's own history needs `git log -- path`, which the log command doesn't take yet
    else items.push({ icon: "history", label: "History of this file", disabled: true, onSelect: () => {} });
    return items;
  };
  const folderMenu = (path: string): MenuItem[] => {
    const fs = under(path);
    return [
      { icon: "check", label: "Include every file in it", disabled: fs.every((f) => f.staged && !f.unstaged), onSelect: () => void st.includeFiles(root, fs.filter((f) => f.unstaged).map((f) => f.path)) },
      { icon: "x", label: "Leave every file in it out", disabled: !fs.some((f) => f.staged), onSelect: () => void st.leaveOut(root, fs.filter((f) => f.staged).map((f) => f.path)) },
      { icon: "archive", label: "Stash this folder's changes…", onSelect: () => st.openDialog("stash", `${path}/`) },
      { icon: "undo-2", label: "Discard this folder's changes…", danger: true, onSelect: () => st.openDialog("discard", `${path}/`) },
      "-",
      { icon: "folder-open", label: COPY.reveal, onSelect: () => void api.reveal(root, path).catch(() => {}) },
      { icon: "copy", label: "Copy path", onSelect: () => copyText(path) },
    ];
  };
  const groupMenu: MenuItem[] = [
    { icon: "check", label: "Include every file", disabled: full === files.length, onSelect: () => void st.includeFiles(root, files.filter((f) => f.unstaged).map((f) => f.path)) },
    { icon: "x", label: "Leave every file out", disabled: inc === 0, onSelect: () => void st.leaveOut(root, files.filter((f) => f.staged).map((f) => f.path)) },
    "-",
    { icon: "archive", label: "Stash every change…", onSelect: () => st.openDialog("stash") },
    { icon: "undo-2", label: "Discard every change…", danger: true, onSelect: () => st.openDialog("discard") },
  ];
  // A box, whether a file's, a folder's or the one for every file: anything of it in the commit (wholly or mixed) →
  // the click leaves it all out; nothing in → it all goes in. A mixed box never means "include the rest": that can
  // be impossible (a submodule's own uncommitted edits can't be staged here), and the click would then do nothing.
  const toggleFiles = (fs: File[]) =>
    fs.some((f) => f.staged)
      ? st.leaveOut(root, fs.filter((f) => f.staged).map((f) => f.path))
      : st.includeFiles(root, fs.filter((f) => f.unstaged).map((f) => f.path));
  const toggleFile = (f: File) => toggleFiles([f]);
  const toggleFolder = (fs: File[]) => toggleFiles(fs);
  const toggleAll = () => toggleFiles(files);

  // the last commit can be undone while it is on no remote yet
  const unpushed = !!head.hash && !!head.branch && (head.ahead > 0 || !head.upstream);
  const sidebar = (
    <aside className="sidebar">
      <RepoBar root={root} />
      <div className="side-head">
        <h2>Changes</h2>
        {files.length ? (
          <span className="side-acts">
            {folders.length > 0 && (
              <button type="button" className="icon-btn" title={q ? "Clear the filter first" : foldLabel} aria-label={foldLabel} disabled={!!q} onClick={foldAll}>
                <Icon name={anyOpen ? "chevrons-down-up" : "chevrons-up-down"} />
              </button>
            )}
            <button type="button" className="btn btn--quiet side-btn" title="Put every change aside without committing" onClick={() => st.openDialog("stash")}>
              <Icon name="archive" />
              Stash
            </button>
            <button type="button" className="icon-btn" title="Discard every change…" aria-label="Discard every change" onClick={() => st.openDialog("discard")}>
              <Icon name="undo-2" />
            </button>
          </span>
        ) : null}
      </div>
      {files.length ? (
        <>
          <div className="side-tools">
            <div className="search">
              <Icon name="search" />
              <input className="field" placeholder="Filter files" aria-label="Filter changed files" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </div>
          </div>
          {/* biome-ignore lint/a11y/useSemanticElements: the tree is a styled stack of div rows (group header, folders, files); a <ul> would bring list styling and invalid children */}
          <div className="tree" role="list" ref={treeRef}>
            {/* biome-ignore lint/a11y/noStaticElementInteractions: the group header's checkbox carries focus and keys; the context menu is a mouse shortcut */}
            {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the group header's checkbox carries focus and keys; the context menu is a mouse shortcut */}
            <div className="row group" onContextMenu={(e) => ctxAt(e, groupMenu)}>
              <label className="row-check" title="Include every file">
                <input ref={allBox} type="checkbox" aria-label="Include every file" checked={full === files.length} onChange={(e) => keepMixed(e.currentTarget, inc > 0 && full < files.length, toggleAll)} />
              </label>
              <span className="group-name">{plural(files.length, "changed file")}</span>
              <span className="count">{inc} in the commit</span>
            </div>
            {rows.map((r) => {
              if (!r.folder) {
                const f = r.item;
                return (
                  <FileRow
                    key={f.path}
                    f={f}
                    indent={r.depth * FILE_STEP}
                    on={f.path === sel?.path}
                    onSelect={() => st.selectFile(root, f.path)}
                    onToggle={() => void toggleFile(f)}
                    menu={() => fileMenu(f)}
                  />
                );
              }
              const fs = under(r.path);
              return (
                <FolderRow
                  key={`${r.path}/`}
                  name={r.name}
                  count={r.count}
                  open={!!q || !closed.has(r.path)}
                  onToggle={() => toggleOpen(r.path)}
                  indent={r.depth * FILE_STEP}
                  glide={`${r.path}/`}
                  check={<FolderCheck path={r.path} files={fs} onToggle={() => void toggleFolder(fs)} />}
                  menu={() => folderMenu(r.path)}
                />
              );
            })}
            {!shown.length && (
              <div className="empty">
                <strong>No file matches</strong>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="tree">
          <div className="empty">
            <span className="es-icon">
              <Icon name="circle-check" className="ico-lg" />
            </span>
            <strong>No changes</strong>
            <span>Your files match {short(head.hash) || "the last commit"}.</span>
          </div>
        </div>
      )}
      {unpushed && (
        <div className="side-foot">
          <Icon name="git-commit-horizontal" />
          <span>
            <span className="num">{short(head.hash)}</span> is your last commit, not pushed yet.
          </span>
          <button type="button" className="link" onClick={() => void st.undoLastCommit(root)}>
            Undo it
          </button>
        </div>
      )}
    </aside>
  );

  // the branch line at the top of the work area: what it tracks, what isn't pushed, and what main has that it doesn't
  const where = (
    <div className="req-title">
      <button type="button" className="name" onClick={() => st.openDialog("switch-branch")}>
        {branch}
      </button>
      <span className="path">
        {head.upstream ? `tracks ${head.upstream}${head.ahead ? `, ${plural(head.ahead, "commit")} not pushed` : ""}` : snap.remotes.length ? `not on ${remote} yet` : "no remote yet"}
      </span>
      {hint && (
        <span className="rt-end">
          <Icon name="git-merge" />
          <span>
            {hint.branch} has {plural(hint.behind, "new commit")}
            {hint.clean ? ", no conflicts" : ""}.
          </span>
          <button type="button" className="link" onClick={() => st.openDialog("merge", hint.branch)}>
            Merge {hint.branch} in
          </button>
        </span>
      )}
    </div>
  );

  let pane: ReactNode;
  if (!sel) {
    pane = (
      <div className="section">
        <div className="empty es-big">
          <span className="es-icon">
            <Icon name={head.ahead ? "arrow-up" : "circle-check"} className="ico-lg" />
          </span>
          <strong>Nothing to commit</strong>
          {head.ahead ? (
            <span>
              {plural(head.ahead, "commit")} on {branch} {head.ahead === 1 ? "is" : "are"} not on {remote} yet{subject ? `: ${subject}` : ""}.
            </span>
          ) : (
            <span>Your files match {short(head.hash) || "the last commit"}.</span>
          )}
          {(head.ahead > 0 || hint) && (
            <span className="es-actions">
              {head.ahead > 0 && (
                <button type="button" className="btn btn--primary" disabled={busy} onClick={() => void st.push(root)}>
                  <Icon name="arrow-up" />
                  Push {plural(head.ahead, "commit")}
                </button>
              )}
              {hint && (
                <button type="button" className="btn" onClick={() => st.openDialog("merge", hint.branch)}>
                  <Icon name="git-merge" />
                  Merge {hint.branch} in
                </button>
              )}
            </span>
          )}
        </div>
      </div>
    );
  } else {
    const raw = diff.key === key ? diff.raw : null;
    const fullRaw = fullDiff.key === key ? fullDiff.raw : null;
    const parsed = raw !== null ? parseDiff(raw) : null;
    const add = parsed ? parsed.hunks.reduce((n, h) => n + h.lines.filter((l) => l.t === "+").length, 0) : 0;
    const del = parsed ? parsed.hunks.reduce((n, h) => n + h.lines.filter((l) => l.t === "-").length, 0) : 0;
    // the two reads land apart after a refresh: until the whole-file read carries the same change, no expand arrows,
    // so a hidden line never comes from the older read
    const fullStats = fullRaw !== null ? diffStats(fullRaw) : null;
    const fullFits = !!fullStats && fullStats.add === add && fullStats.del === del;
    // a new file is staged whole (its checkbox); lines are picked in files git already has
    const canPick = !sel.untracked && !!parsed?.hunks.length && !parsed.binary;
    const gone = sel.y === "D" || (!sel.unstaged && sel.x === "D");
    const tab = gone ? "diff" : cv.tab;
    pane = (
      <>
        <div className="subtabs">
          <button type="button" className="subtab" aria-pressed={tab === "diff"} onClick={() => st.setChangesTab(root, "diff")}>
            Diff
            {parsed?.hunks.length ? <span className="n">{parsed.hunks.length}</span> : null}
          </button>
          <button type="button" className="subtab" aria-pressed={tab === "with"} aria-disabled={gone || undefined} title={gone ? "The file is deleted" : undefined} onClick={() => !gone && st.setChangesTab(root, "with")}>
            File with changes
          </button>
          <button type="button" className="subtab" aria-pressed={tab === "file"} aria-disabled={gone || undefined} title={gone ? "The file is deleted" : undefined} onClick={() => !gone && st.setChangesTab(root, "file")}>
            Whole file
          </button>
          <span className="push sub-tools">
            <DiffLayoutSwitch />
            <DiffWrapSwitch />
            <button type="button" className="icon-btn" title={COPY.reveal} aria-label={COPY.reveal} onClick={() => void api.reveal(root, sel.path).catch(() => {})}>
              <Icon name="folder-open" />
            </button>
            <button type="button" className="icon-btn" title="Discard changes to this file…" aria-label="Discard changes to this file" onClick={() => st.openDialog("discard", sel.path)}>
              <Icon name="undo-2" />
            </button>
          </span>
        </div>
        <div className="section">
          <div className="file-head">
            <St l={letterOf(sel)} />
            <span className="fh-path">
              {dirOf(sel.path) && <span className="muted">{dirOf(sel.path)}/</span>}
              <strong>{baseOf(sel.path)}</strong>
            </span>
            {parsed && (
              <span className="dstat num">
                <span className="add">+{add}</span> <span className="del">{MINUS + del}</span>
              </span>
            )}
            {sel.staged && sel.unstaged ? (
              // biome-ignore lint/a11y/useSemanticElements: a segmented control of two pressed-state buttons; a <fieldset> would bring its border, padding and min-width
              <span className="seg" role="group" aria-label="Which part of the change">
                <button type="button" aria-pressed={!staged} onClick={() => setInView((v) => ({ ...v, [sel.path]: false }))}>
                  Not in the commit yet
                </button>
                <button type="button" aria-pressed={staged} onClick={() => setInView((v) => ({ ...v, [sel.path]: true }))}>
                  In the commit
                </button>
              </span>
            ) : (
              <span className="fh-state">{staged ? "In the commit" : "Not in the commit yet"}</span>
            )}
            {canPick && tab !== "file" && <span className="fh-tip">Click a line to pick it. Shift-click picks a range.</span>}
          </div>
          {tab === "file" ? (
            <WholeFile root={root} path={sel.path} snapKey={snap} />
          ) : tab === "with" ? (
            fullDiff.key !== key ? null : fullDiff.error ? (
              <Unread error={fullDiff.error} />
            ) : (
              <DiffView
                raw={fullRaw ?? ""}
                file={sel.path}
                whole
                pick={
                  canPick
                    ? {
                        picked: withPicked,
                        onChange: (p) => st.setPicks(root, withSlot, p),
                        onApply: (p) => void st.includePicked(root, withSlot, fullRaw ?? "", p, staged),
                        verb: staged ? "Leave out" : "Include",
                      }
                    : undefined
                }
              />
            )
          ) : diff.key !== key ? null : diff.error ? (
            <Unread error={diff.error} />
          ) : (
            <DiffView
              raw={raw ?? ""}
              full={fullFits ? (fullRaw ?? undefined) : undefined}
              file={sel.path}
              pick={
                canPick
                  ? {
                      picked,
                      onChange: (p) => st.setPicks(root, slot, p),
                      onApply: (p) => void st.includePicked(root, slot, raw ?? "", p, staged),
                      verb: staged ? "Leave out" : "Include",
                    }
                  : undefined
              }
            />
          )}
        </div>
      </>
    );
  }

  return (
    <>
      {sidebar}
      <main className="work">
        {where}
        {pane}
        <CommitLine root={root} count={inc} empty={!files.length} />
      </main>
    </>
  );
}

/** a diff git would not give */
function Unread({ error }: { error: string }) {
  return (
    <div className="editor">
      <div className="empty">
        <strong>This diff could not be read.</strong>
        <span>{error}</span>
      </div>
    </div>
  );
}

/** A click clears a box's mixed look, and React redraws only when the files' state changes: until git answers (or if
 *  nothing changes) the box would read as empty. Put the mixed look back at once; the next render sets it from git. */
function keepMixed(box: HTMLInputElement, mixed: boolean, act: () => unknown) {
  void act();
  box.indeterminate = mixed;
}

/** a folder's include box: checked while every file under it is wholly in the commit, mixed while only some of it is */
function FolderCheck({ path, files, onToggle }: { path: string; files: File[]; onToggle: () => void }) {
  const box = useRef<HTMLInputElement>(null);
  const all = files.length > 0 && files.every((f) => f.staged && !f.unstaged);
  const some = files.some((f) => f.staged);
  useEffect(() => {
    if (box.current) box.current.indeterminate = some && !all;
  }, [some, all]);
  const label = `Include every file in ${path}`;
  return (
    <label className="row-check" title={label}>
      <input ref={box} type="checkbox" checked={all} aria-label={label} onChange={(e) => keepMixed(e.currentTarget, some && !all, onToggle)} />
    </label>
  );
}

function FileRow({
  f,
  indent,
  on,
  onSelect,
  onToggle,
  menu,
}: {
  f: File;
  indent: number;
  on: boolean;
  onSelect: () => void;
  onToggle: () => void;
  menu: () => MenuItem[];
}) {
  const box = useRef<HTMLInputElement>(null);
  const partial = f.staged && f.unstaged;
  useEffect(() => {
    if (box.current) box.current.indeterminate = partial;
  }, [partial]);
  const name = baseOf(f.path);
  return (
    // biome-ignore lint/a11y/useSemanticElements: the row sits in a div-based role=list tree with folder rows; an <li> would bring list styling
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a listitem; its checkbox and button children carry focus and keys, the context menu is a mouse shortcut
    <div
      className="row file"
      role="listitem"
      data-glide={f.path}
      aria-current={on ? "page" : undefined}
      style={indent ? ({ "--indent": `${indent}px` } as CSSProperties) : undefined}
      onContextMenu={(e) => ctxAt(e, menu())}
    >
      <label className="row-check" title="Include in the commit">
        <input ref={box} type="checkbox" checked={f.staged && !f.unstaged} aria-label={`Include ${f.path} in the commit`} onChange={(e) => keepMixed(e.currentTarget, partial, onToggle)} />
      </label>
      <button type="button" className="row-main" onClick={onSelect} title={f.orig ? `${f.orig} → ${f.path}` : f.path}>
        <St l={letterOf(f)} />
        <span className="name">{name}</span>
      </button>
      <button
        type="button"
        className="icon-btn row-more"
        aria-label={`More for ${name}`}
        aria-haspopup="menu"
        title="More, or right-click the row"
        onClick={(e: MouseEvent<HTMLButtonElement>) => ctxBelow(e.currentTarget, menu())}
      >
        <Icon name="ellipsis" />
      </button>
    </div>
  );
}

/** The file as it is in the folder now. Read as a diff from nothing (git diff --no-index), so every line comes through
 *  with its number; shown plain, without the diff's colours. */
function WholeFile({ root, path, snapKey }: { root: string; path: string; snapKey: unknown }) {
  const tabWidth = useStore((s) => s.settings.diff.tabWidth);
  const [got, setGot] = useState<{ path: string; raw: string | null; error: string } | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: snapKey: read again after every refresh
  useEffect(() => {
    let live = true;
    api
      .diffWorktree(root, path, false, true)
      .then((raw) => live && setGot({ path, raw, error: "" }))
      .catch((e) => live && setGot({ path, raw: null, error: errText(e) }));
    return () => {
      live = false;
    };
  }, [root, path, snapKey]);
  const d = useMemo(() => (got?.raw ? parseDiff(got.raw) : null), [got]);
  const ext = extOf(path);
  const lines = useMemo(() => (d ? d.hunks.flatMap((h) => h.lines.filter((l) => l.t === "+")) : []), [d]);
  if (!got || got.path !== path) return null;
  if (got.error || !d) {
    return (
      <div className="editor">
        <div className="empty">
          <strong>This file could not be read.</strong>
          {got.error && <span>{got.error}</span>}
        </div>
      </div>
    );
  }
  if (d.binary) {
    return (
      <div className="editor">
        <div className="empty">
          <strong>Binary file</strong>
          <span>nyct does not show its text.</span>
        </div>
      </div>
    );
  }
  return (
    <div className="editor">
      {/* biome-ignore lint/a11y/useSemanticElements: the scroller is a plain div; it keeps role=region only so its label is announced */}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the diff scroller must take focus so keyboard users can scroll it (axe scrollable-region-focusable) */}
      <div className="diff-scroll" role="region" tabIndex={0} aria-label={`${path}, the whole file`}>
        <table className="diff diff--plain" style={{ tabSize: tabWidth }}>
          <colgroup>
            <col className="col-no" />
            <col />
          </colgroup>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i} onContextMenu={(e) => ctxAt(e, [{ icon: "copy", label: "Copy line", onSelect: () => copyText(l.text) }, { icon: "external-link", label: "Open in editor at this line", onSelect: () => void api.openFile(root, path, i + 1).catch(() => {}) }])}>
                <td className="no">{i + 1}</td>
                <td className="dc">{l.text ? highlight(l.text, ext) : " "}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
