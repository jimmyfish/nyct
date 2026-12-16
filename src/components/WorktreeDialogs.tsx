import "./WorktreeDialogs.css";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { open as pickFolder } from "@tauri-apps/plugin-dialog";
import { useStore } from "../store";
import { defaultWorktreePath, wtName } from "../store/worktrees";
import { Ask } from "./Ask";
import { plural } from "./CommitInfo";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";

/**
 * The asks for worktrees, opened by name (store.openDialog) from the Worktrees screen or a branch's menu on any
 * screen: add-worktree (arg: a branch to preselect), remove-worktree (arg: its path), lock-worktree (arg: its path).
 * Each closes when it worked; a git error shows as a notice and the ask stays. Preview: worktrees-add.html,
 * worktrees-add-taken.html, worktrees-remove.html (worktree-pages.mjs).
 */
export function WorktreeDialogs() {
  const d = useStore((s) => s.dialog);
  if (!d?.root) return null;
  const key = `${d.root}|${d.arg ?? ""}`;
  switch (d.kind) {
    case "add-worktree":
      return <AddWorktree key={key} root={d.root} branch={d.arg} />;
    case "remove-worktree":
      return d.arg ? <RemoveWorktree key={key} root={d.root} path={d.arg} /> : null;
    case "lock-worktree":
      return d.arg ? <LockWorktree key={key} root={d.root} path={d.arg} /> : null;
    default:
      return null;
  }
}

const short = (h: string | null | undefined) => (h ?? "").slice(0, 7);
const trim = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
/** a word for the git command in the note: quoted when it has a space */
const arg = (s: string) => (/\s/.test(s) ? `"${s}"` : s);

/** runs go while busy; closes the ask when it worked */
function useGo() {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<boolean>) => {
    if (busy) return false;
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    if (ok) useStore.getState().closeDialog();
    return ok;
  };
  return { busy, run };
}

type Mode = "branch" | "new" | "detach";
const MODES: [Mode, string][] = [
  ["branch", "Branch"],
  ["new", "New branch"],
  ["detach", "Tag or commit"],
];
/** a worktree as the dialog needs it: from the full read, else from the snapshot */
type Tree = { path: string; branch: string | null; here: boolean; gone: boolean; main: boolean };

/** Add a worktree: what to check out (a branch, a new one, a tag or commit), where its folder goes, and whether it
 *  opens in a new tab. A branch already checked out in a worktree can't be picked; the row says where it is. */
function AddWorktree({ root, branch }: { root: string; branch?: string }) {
  const st = useStore.getState();
  const snap = useStore((s) => s.repos[root]?.snap ?? null);
  const infos = useStore((s) => s.repos[root]?.worktrees ?? null);
  const { busy, run } = useGo();
  const id = useId();
  const list = useRef<HTMLUListElement>(null);

  const hereBranch = snap?.head.branch ?? null;
  const trees: Tree[] = useMemo(
    () =>
      infos
        ? infos.map((w) => ({ path: w.path, branch: w.branch, here: w.current, gone: w.prunable !== null, main: w.main }))
        : (snap?.worktrees ?? []).map((w, i) => ({
            path: w.path,
            branch: w.branch,
            here: trim(w.path) === trim(root) || (w.branch !== null && w.branch === hereBranch),
            gone: false,
            main: i === 0,
          })),
    [infos, snap, root, hereBranch],
  );
  const at = useMemo(() => new Map(trees.filter((t) => t.branch).map((t) => [t.branch as string, t])), [trees]);
  const def = snap?.default_branch ?? null;
  const locals = useMemo(
    () => [...new Set([...(snap?.refs ?? []).filter((r) => r.kind === "local").map((r) => r.name), ...at.keys()])].sort((a, b) => (a === def ? -1 : b === def ? 1 : a.localeCompare(b))),
    [snap, at, def],
  );
  const tags = useMemo(() => (snap?.refs ?? []).filter((r) => r.kind === "tag").map((r) => r.name), [snap]);
  const mainPath = (trees.find((t) => t.main) ?? trees[0])?.path ?? root;
  const mainName = wtName(mainPath);
  const free = (b: string) => !at.has(b);

  const [mode, setMode] = useState<Mode>("branch");
  const [pick, setPick] = useState<string | null>(() => (branch && locals.includes(branch) && free(branch) ? branch : (locals.find(free) ?? null)));
  const [name, setName] = useState("");
  const [from, setFrom] = useState(hereBranch ?? "");
  const [rev, setRev] = useState("");
  // the folder follows what is checked out until it is typed or chosen
  const [edited, setEdited] = useState<string | null>(null);
  const [newTab, setNewTab] = useState(true);
  // git's answer when the folder is there already
  const [error, setError] = useState<string | null>(null);

  const target = mode === "branch" ? (pick ?? "") : mode === "new" ? name.trim() : rev.trim();
  const folder = edited ?? (target ? defaultWorktreePath(mainPath, target) : "");
  const dest = folder.trim();
  const taken = dest ? trees.find((t) => trim(t.path) === trim(dest)) : undefined;
  const err = taken ? `${wtName(taken.path)} already exists. It is the worktree for ${taken.branch ?? `${short(infos?.find((w) => w.path === taken.path)?.head)}, detached`}. Pick another folder.` : error;
  const can = !!target && !!dest && !err && !busy;

  // the branch list opens with its pick in focus (the Dialog put focus on the folder field first)
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')?.focus();
  }, []);

  const go = async () => {
    if (!can) return;
    const ok = await run(() => st.addWorktree(root, { path: dest, mode, target, start: mode === "new" ? from || null : null }, newTab));
    if (ok) return;
    // the folder exists already: said under the field, not in a notice
    const last = [...useStore.getState().notices].reverse().find((n) => n.tone === "error");
    if (last?.detail && /already exists/i.test(last.detail)) {
      setError(last.detail.split(dest).join(wtName(dest)));
      useStore.getState().dismissNotice(last.id);
    }
  };
  const enter = (e: KeyboardEvent) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    void go();
  };

  // ↑ ↓ Home End move the pick among the branches that can be picked; Enter adds
  const onListKey = (e: KeyboardEvent<HTMLUListElement>) => {
    const ok = locals.filter(free);
    if (!ok.length) return;
    const i = pick ? ok.indexOf(pick) : -1;
    let next: string | undefined;
    if (e.key === "ArrowDown") next = ok[Math.min(ok.length - 1, i + 1)];
    else if (e.key === "ArrowUp") next = ok[Math.max(0, i - 1)];
    else if (e.key === "Home") next = ok[0];
    else if (e.key === "End") next = ok[ok.length - 1];
    else if (e.key === "Enter") return enter(e);
    else return;
    e.preventDefault();
    setPick(next);
    setError(null);
    list.current?.querySelector<HTMLElement>(`[data-name="${CSS.escape(next)}"]`)?.focus();
  };
  const tagOf = (b: string) => {
    const t = at.get(b);
    if (!t) return null;
    if (t.here) return <span className="qo-tag">open in this window</span>;
    if (t.gone)
      return (
        <span className="qo-tag qo-tag--warn">
          <Icon name="circle-alert" />
          clean up {wtName(t.path)} first
        </span>
      );
    return <span className="qo-tag">open in {wtName(t.path)}</span>;
  };

  const choose = async () => {
    const cur = dest || defaultWorktreePath(mainPath, target || "worktree");
    const picked = await pickFolder({ directory: true, multiple: false, title: "Where its folder goes", defaultPath: dirOf(cur) || undefined }).catch(() => null);
    if (typeof picked !== "string" || !picked) return;
    setEdited(`${trim(picked)}/${baseOf(cur)}`);
    setError(null);
  };

  // the command the note shows: a folder beside this one as ../name, as git would be given it
  const rel = dirOf(dest) === dirOf(trim(root)) ? `../${baseOf(dest)}` : dest;
  const cmd =
    mode === "branch"
      ? `git worktree add ${arg(rel)} ${arg(target)}`
      : mode === "new"
        ? `git worktree add -b ${arg(target)} ${arg(rel)} ${arg(from || "HEAD")}`
        : `git worktree add --detach ${arg(rel)} ${arg(target)}`;
  const tabIndexed = pick ?? locals.find(free) ?? null;

  return (
    <Dialog
      className="ask wt-add"
      icon="folder-plus"
      title="Add a worktree"
      sub={`Another folder of ${mainName}, with its own branch checked out. Your work on ${hereBranch ?? (short(snap?.head.hash) || "this one")} stays where it is.`}
      onClose={st.closeDialog}
      footer={
        <footer className="ask-act">
          <button type="button" className="btn" onClick={st.closeDialog}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" aria-disabled={!can || undefined} aria-busy={busy || undefined} onClick={() => void go()}>
            <Icon name="folder-plus" />
            Add worktree
          </button>
        </footer>
      }
    >
      {/* biome-ignore lint/a11y/useSemanticElements: a segmented control styled by .seg; a fieldset brings its own border, padding and min-width */}
      <span className="seg seg--lg wt-mode" role="group" aria-label="What to check out">
        {MODES.map(([m, label]) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
          >
            {label}
          </button>
        ))}
      </span>
      {mode === "branch" && (
        // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: a roving-tabindex listbox; ul keeps the .qo-list list styling
        <ul ref={list} className="qo-list wt-branches" role="listbox" aria-label="Branches" onKeyDown={onListKey}>
          {locals.map((b) => {
            const off = !free(b);
            return (
              // biome-ignore lint/a11y/useKeyWithClickEvents: the listbox onKeyDown carries the keys (arrows, Home, End, Enter) for the focused option
              <li
                key={b}
                // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: an option of the roving-tabindex listbox; li keeps the .qo-list row styling
                role="option"
                data-name={b}
                aria-selected={b === pick}
                aria-disabled={off || undefined}
                tabIndex={b === tabIndexed ? 0 : -1}
                onClick={() => {
                  if (off) return;
                  setPick(b);
                  setError(null);
                }}
                onDoubleClick={() => !off && void go()}
              >
                <Icon name="git-branch" />
                <span className="qo-name">{b}</span>
                {tagOf(b)}
              </li>
            );
          })}
          {!locals.some(free) && (
            <li role="presentation" className="wt-none-left">
              Every branch is checked out in a worktree. Add a new branch instead.
            </li>
          )}
        </ul>
      )}
      {mode === "new" && (
        <>
          <label>
            Branch name
            <input
              className="field"
              value={name}
              placeholder="feat/short-description"
              spellCheck={false}
              autoComplete="off"
              autoFocus
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              onKeyDown={enter}
            />
          </label>
          <label>
            From
            <span className="select-wrap">
              <select className="field" value={from} onChange={(e) => setFrom(e.target.value)}>
                {!hereBranch && <option value="">{short(snap?.head.hash) || "HEAD"}, where you are</option>}
                {locals.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <Icon name="chevron-down" className="select-chev" />
            </span>
          </label>
        </>
      )}
      {mode === "detach" && (
        <label>
          Tag or commit
          <input
            className="field"
            value={rev}
            placeholder="v1.4.0, or a commit hash"
            spellCheck={false}
            autoComplete="off"
            list={tags.length ? `${id}tags` : undefined}
            autoFocus
            onChange={(e) => {
              setRev(e.target.value);
              setError(null);
            }}
            onKeyDown={enter}
          />
          {tags.length > 0 && (
            <datalist id={`${id}tags`}>
              {tags.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          )}
        </label>
      )}
      <label>
        Folder
        <span className="wt-folder">
          <input
            className="field"
            value={folder}
            spellCheck={false}
            autoComplete="off"
            aria-invalid={err ? true : undefined}
            aria-describedby={err ? `${id}err` : undefined}
            onChange={(e) => {
              setEdited(e.target.value);
              setError(null);
            }}
            onKeyDown={enter}
          />
          <button type="button" className="btn" title="Pick the folder it goes in" onClick={() => void choose()}>
            Choose…
          </button>
        </span>
      </label>
      {err && (
        <p className="wt-err" id={`${id}err`}>
          <Icon name="circle-alert" />
          <span>{err}</span>
        </p>
      )}
      <label className="ask-check">
        <input type="checkbox" checked={newTab} onChange={(e) => setNewTab(e.target.checked)} />
        Open it in a new tab
      </label>
      {!err && target && dest && (
        <p className="ask-note">
          Runs <code>{cmd}</code>
        </p>
      )}
    </Dialog>
  );
}

/** Remove a worktree: the folder goes, the branch and its commits stay. Files not committed are stashed first
 *  unless the box is cleared. */
function RemoveWorktree({ root, path }: { root: string; path: string }) {
  const st = useStore.getState();
  const w = useStore((s) => s.repos[root]?.worktrees?.find((x) => x.path === path) ?? null);
  const base = useStore((s) => s.repos[root]?.snap?.default_branch ?? null);
  const [stash, setStash] = useState(true);
  const { busy, run } = useGo();
  // nothing to remove (gone from the list, or never read): nothing to ask
  useEffect(() => {
    if (!w) useStore.getState().closeDialog();
  }, [w]);
  if (!w) return null;

  const name = wtName(path);
  const n = w.files.length;
  const what = w.branch ?? `${w.tag ?? short(w.head)}, detached`;
  const files = plural(n, "file");
  const rows = [
    ...(n > 0
      ? [stash ? { icon: "archive" as const, text: `nyct stashes the ${files} first`, tone: "ok" } : { icon: "triangle-alert" as const, text: `The ${files} not committed go with the folder`, tone: "warn" }]
      : []),
    ...(w.branch ? [{ icon: "git-branch" as const, text: `${w.branch} stays${base ? `, with its ${plural(w.not_on_base.length, "commit")}` : ", with its commits"}`, tone: "ok" }] : []),
    { icon: "trash-2" as const, text: "Files git ignores in the folder go too" },
  ];
  return (
    <Ask
      tone="danger"
      icon="trash-2"
      title={`Remove ${name}?`}
      sub="The folder goes. The branch and its commits stay."
      item={
        <>
          <Icon name="folder-git-2" />
          <div>
            <strong>{path}</strong>
            <span>
              {what}, {n ? `${files} not committed` : "nothing not committed"}
            </span>
          </div>
        </>
      }
      rows={rows}
      cancel="Keep it"
      go="Remove worktree"
      goIcon="trash-2"
      danger
      busy={busy}
      onGo={() => void run(() => st.removeWorktree(root, path, n > 0 && stash))}
      onClose={st.closeDialog}
    >
      {n > 0 && (
        <label className="ask-check">
          <input type="checkbox" checked={stash} onChange={(e) => setStash(e.target.checked)} />
          Stash the {files} not committed first
        </label>
      )}
    </Ask>
  );
}

/** Lock a worktree: git then keeps it, and won't remove or clean it up, until it is unlocked. The reason is optional */
function LockWorktree({ root, path }: { root: string; path: string }) {
  const st = useStore.getState();
  const [reason, setReason] = useState("");
  const { busy, run } = useGo();
  const go = () => void run(() => st.lockWorktree(root, path, reason.trim()));
  return (
    <Ask
      tone="info"
      icon="lock"
      title={`Lock ${wtName(path)}?`}
      sub="Git keeps it until you unlock it: Remove and Clean up leave it alone, even while its folder can't be found."
      go="Lock"
      goIcon="lock"
      busy={busy}
      onGo={go}
      onClose={st.closeDialog}
    >
      <label>
        Why
        <input
          className="field"
          value={reason}
          placeholder="Optional. On the external drive, say"
          spellCheck={false}
          autoComplete="off"
          // biome-ignore lint/a11y/noAutofocus: the ask opens to type this
          autoFocus
          onChange={(e) => setReason(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              go();
            }
          }}
        />
      </label>
    </Ask>
  );
}
