import "./StashPane.css";
import { useEffect, useState } from "react";
import { useStore } from "../store";
import type { DialogReq, MenuItem } from "../store/types";
import { stashBase, stashMadeOn, stashName } from "../store/stashes";
import type { FileStat, Stash } from "../types";
import { errText } from "../lib/api";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { full, iso, when } from "../lib/time";
import { Ask } from "./Ask";
import { FileChips, FileHead, ReadField, plural } from "./CommitInfo";
import { DiffLayoutSwitch, DiffView, DiffWrapSwitch } from "./DiffView";
import { listArrows, rowMenuKeys } from "./HistoryPane";
import { Icon } from "./Icon";
import { RepoBar } from "./RepoBar";
import { SplitButton } from "./SplitButton";

type Files = { files: FileStat[] | null; error?: string };

/**
 * Stashes: the stashes in the sidebar, the picked one in the work area with Apply (and its menu), whether it applies
 * cleanly over what is in Changes now, and its files with their diffs. Also draws the asks drop-stash and
 * stash-branch.
 */
export function StashPane({ root }: { root: string }) {
  const repo = useStore((s) => s.repos[root]);
  const dialog = useStore((s) => s.dialog);
  const busy = useStore((s) => !!s.busy);
  const st = useStore.getState();
  const [q, setQ] = useState("");
  const stashes = repo?.snap?.stashes ?? [];
  const sv = repo?.stashes ?? { selected: null, file: null };
  const shown = q.trim() ? stashes.filter((s) => s.subject.toLowerCase().includes(q.trim().toLowerCase())) : stashes;
  const sel: Stash | null = stashes.find((s) => s.hash === sv.selected) ?? shown[0] ?? stashes[0] ?? null;

  // every stash's files, for the counts in the list and the overlap with Changes (read once per stash)
  const [files, setFiles] = useState<Record<string, Files>>({});
  const hashes = stashes.map((s) => s.hash).join(" ");
  useEffect(() => {
    let live = true;
    for (const h of hashes.split(" ").filter(Boolean)) {
      useStore.getState().loadStashFiles(root, h).then(
        (f) => live && setFiles((m) => (m[h]?.files === f ? m : { ...m, [h]: { files: f } })),
        (e) => live && setFiles((m) => ({ ...m, [h]: { files: null, error: errText(e) } })),
      );
    }
    return () => {
      live = false;
    };
  }, [root, hashes]);
  const mine = sel ? files[sel.hash] : undefined;
  const list = mine?.files ?? [];
  const file = list.find((f) => f.path === sv.file)?.path ?? list[0]?.path ?? null;

  const [diff, setDiff] = useState<{ key: string; raw: string | null; error?: string } | null>(null);
  const diffKey = sel && file ? `${sel.hash}\0${file}` : "";
  useEffect(() => {
    if (!diffKey) return;
    const [hash, path] = diffKey.split("\0");
    let live = true;
    setDiff({ key: diffKey, raw: null });
    useStore.getState().loadStashDiff(root, hash, path).then(
      (raw) => live && setDiff({ key: diffKey, raw }),
      (e) => live && setDiff({ key: diffKey, raw: null, error: errText(e) }),
    );
    return () => {
      live = false;
    };
  }, [root, diffKey]);
  const raw = diff?.key === diffKey ? diff : null;

  if (!repo?.snap) return null;
  const snap = repo.snap;
  const changed = snap.changes.length;

  const items = (s: Stash): MenuItem[] => [
    { icon: "archive-restore", label: "Apply", onSelect: () => void st.applyStash(root, s.hash) },
    { icon: "archive-restore", label: "Apply, then delete the stash", onSelect: () => void st.popStash(root, s.hash) },
    { icon: "git-branch-plus", label: "New branch from this stash…", onSelect: () => st.openDialog("stash-branch", s.hash) },
    "-",
    { icon: "copy", label: "Copy message", onSelect: () => copyText(stashName(s)) },
    { icon: "trash-2", label: "Delete this stash…", danger: true, onSelect: () => st.openDialog("drop-stash", s.hash) },
  ];
  const pick = (hash: string) => st.selectStash(root, hash);

  const sidebar = (
    <aside className="sidebar">
      <RepoBar root={root} />
      <div className="side-head">
        <h2>Stashes</h2>
      </div>
      <div className="side-tools">
        <div className="search">
          <Icon name="search" />
          <input className="field" placeholder="Find a stash" aria-label="Find a stash" value={q} spellCheck={false} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className="icon-btn icon-btn--filled" title="Stash your changes" aria-label="Stash your changes" disabled={!changed} onClick={() => st.openDialog("stash")}>
          <Icon name="plus" />
        </button>
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: arrow keys bubble up from the focused row buttons; the list itself never takes focus */}
      {/* biome-ignore lint/a11y/useSemanticElements: the tree is a styled div; a ul would bring list margins, padding and bullets the .tree CSS does not reset */}
      <div className="tree" role="list" onKeyDown={(e) => listArrows(e, shown.map((s) => s.hash), sel?.hash ?? null, pick)}>
        {shown.map((s) => {
          const n = files[s.hash]?.files?.length;
          const on = stashMadeOn(s);
          return (
            // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a listitem; its button child carries focus and keys, the context menu is a mouse shortcut
            // biome-ignore lint/a11y/useSemanticElements: rows are styled divs (.row, glide); an li would bring list defaults the CSS does not reset
            <div key={s.hash} className="row commit" role="listitem" data-key={s.hash} aria-current={s.hash === sel?.hash ? "page" : undefined} onContextMenu={(e) => ctxAt(e, items(s))}>
              <button type="button" className="row-main" onClick={() => pick(s.hash)} onKeyDown={(e) => rowMenuKeys(e, () => items(s))}>
                <span className="c-text">
                  <span className="name">{stashName(s)}</span>
                  <span className="c-who">
                    {[on && `on ${on}`, n !== undefined && plural(n, "file")].filter(Boolean).join(", ")}
                  </span>
                </span>
                <span className="c-end">
                  <time className="htime" dateTime={iso(s.time)} title={full(s.time)}>
                    {when(s.time)}
                  </time>
                </span>
              </button>
              <button type="button" className="icon-btn row-more" aria-label={`More for ${s.name}`} aria-haspopup="menu" title="More, or right-click the row" onClick={(e) => ctxBelow(e.currentTarget, items(s))}>
                <Icon name="ellipsis" />
              </button>
            </div>
          );
        })}
        {!stashes.length && (
          <div className="empty">
            <strong>No stashes</strong>
            <span>Stash your changes to put them aside, on any branch.</span>
          </div>
        )}
        {!!stashes.length && !shown.length && (
          <div className="empty">
            <strong>No stash matches</strong>
          </div>
        )}
      </div>
      {changed > 0 && (
        <div className="side-foot">
          <Icon name="archive" />
          <span>{plural(changed, "file")} in Changes now.</span>
          <button type="button" className="link" onClick={() => st.openDialog("stash")}>
            Stash them
          </button>
        </div>
      )}
    </aside>
  );

  const asks = dialog?.root === root && dialog.arg ? <StashAsks d={dialog} /> : null;
  if (!sel) {
    return (
      <>
        {sidebar}
        <main className="work">
          <div className="empty">
            <strong>No stashes</strong>
            <span>Stash your changes to put them aside, on any branch.</span>
          </div>
        </main>
        {asks}
      </>
    );
  }

  const touched = new Set(snap.changes.flatMap((c) => (c.orig ? [c.path, c.orig] : [c.path])));
  const overlap = list.filter((f) => touched.has(f.path));
  const base = stashBase(sel);
  const baseHash = base ? repo.log.find((c) => c.hash.startsWith(base))?.hash : undefined;
  const madeOn = stashMadeOn(sel);

  return (
    <>
      {sidebar}
      <main className="work">
        <div className="request-line">
          <ReadField id={sel.name} text={stashName(sel)} />
          <SplitButton
              primary
              disabled={busy}
              title="Put these changes back in Changes. The stash stays."
              label="More for this stash"
              onClick={() => void st.applyStash(root, sel.hash)}
              items={[
                { icon: "archive-restore", label: "Apply, then delete the stash", onSelect: () => void st.popStash(root, sel.hash) },
                { icon: "git-branch-plus", label: "New branch from this stash…", onSelect: () => st.openDialog("stash-branch", sel.hash) },
                "-",
                { icon: "trash-2", label: "Delete this stash…", danger: true, onSelect: () => st.openDialog("drop-stash", sel.hash) },
              ]}
            >
              <Icon name="archive-restore" />
              Apply
            </SplitButton>
        </div>
        <div className="req-title">
          <span className="name name--static">{madeOn ? `Made on ${madeOn}` : sel.name}</span>
          <span className="path">
            {base && (
              <>
                on top of{" "}
                {baseHash ? (
                  <button type="button" className="link" onClick={() => st.showCommit(root, baseHash)}>
                    {base.slice(0, 7)}
                  </button>
                ) : (
                  base.slice(0, 7)
                )}
                ,{" "}
              </>
            )}
            <time dateTime={iso(sel.time)}>{full(sel.time)}</time>
          </span>
          {mine?.files && (
            <span className="rt-end">
              <Icon name={overlap.length ? "triangle-alert" : "circle-check"} />
              <span>{overlap.length ? `${plural(overlap.length, "file")} in it also changed in Changes` : changed ? `Applies cleanly. None of your ${plural(changed, "changed file")} is in it.` : "Applies cleanly."}</span>
            </span>
          )}
        </div>
        <div className="subtabs">
          <button type="button" className="subtab" aria-pressed="true">
            Files
            {mine?.files && <span className="n">{list.length}</span>}
          </button>
          <span className="push sub-tools">
            <DiffLayoutSwitch />
            <DiffWrapSwitch />
          </span>
        </div>
        <div className="section">
          {mine?.error ? (
            <div className="error-box">
              <span className="msg">{mine.error}</span>
            </div>
          ) : !mine?.files ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : !list.length ? (
            <div className="empty">
              <strong>No files in this stash</strong>
            </div>
          ) : (
            <>
              {list.length > 1 && <FileChips label="Files in this stash" files={list} selected={file} onSelect={(p) => st.selectStashFile(root, p)} />}
              {file && <FileHead path={file} raw={raw?.raw ?? null} stat />}
              {raw?.error ? (
                <div className="error-box">
                  <span className="msg">{raw.error}</span>
                </div>
              ) : raw?.raw != null && file ? (
                <DiffView raw={raw.raw} file={file} />
              ) : (
                <div className="editor">
                  <div className="empty">
                    <span className="spinner" />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
      {asks}
    </>
  );
}

/** the asks this screen owns: drop-stash and stash-branch (arg: the stash's hash) */
function StashAsks({ d }: { d: DialogReq }) {
  if (d.kind === "drop-stash") return <DropStash d={d} />;
  if (d.kind === "stash-branch") return <StashBranch d={d} />;
  return null;
}

function useStash(d: DialogReq) {
  return useStore((s) => s.repos[d.root]?.snap?.stashes.find((x) => x.hash === d.arg) ?? null);
}

function DropStash({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const s = useStash(d);
  const [n, setN] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!d.arg) return;
    let live = true;
    useStore.getState().loadStashFiles(d.root, d.arg).then(
      (f) => live && setN(f.length),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [d.root, d.arg]);
  const go = async () => {
    if (busy || !d.arg) return;
    setBusy(true);
    const ok = await st.dropStash(d.root, d.arg);
    setBusy(false);
    if (ok) st.closeDialog();
  };
  return (
    <Ask
      tone="danger"
      icon="trash-2"
      title="Delete this stash?"
      sub={`${s ? stashName(s) : "This stash"}${n !== null ? `, ${plural(n, "file")}` : ""}, never committed.`}
      rows={[
        { icon: "trash-2", text: "Its changes go for good" },
        { icon: "circle-alert", text: "nyct can't bring a deleted stash back" },
      ]}
      cancel="Keep it"
      go="Delete stash"
      goIcon="trash-2"
      danger
      busy={busy}
      onGo={() => void go()}
      onClose={st.closeDialog}
    />
  );
}

function StashBranch({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const s = useStash(d);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy || !d.arg || !name.trim()) return;
    setBusy(true);
    const ok = await st.branchFromStash(d.root, d.arg, name.trim());
    setBusy(false);
    if (ok) st.closeDialog();
  };
  return (
    <Ask
      tone="info"
      icon="git-branch-plus"
      title="New branch from this stash"
      sub={`${s ? `${stashName(s)}. ` : ""}The branch starts at the commit the stash was made on, with its changes put back. Then the stash is deleted.`}
      go="Create and switch"
      goIcon="git-branch-plus"
      busy={busy}
      onGo={() => void go()}
      onClose={st.closeDialog}
    >
      <label>
        Branch name
        <input
          className="field"
          value={name}
          placeholder="feat/short-description"
          spellCheck={false}
          autoComplete="off"
          // biome-ignore lint/a11y/noAutofocus: the ask opens to type this name
          autoFocus
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void go();
            }
          }}
        />
      </label>
    </Ask>
  );
}
