import "./HistoryPane.css";
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import { headHistory, matchCommit, short } from "../store/history";
import type { Commit, CommitDetail, FileStat } from "../types";
import { api, errText } from "../lib/api";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { COPY } from "../lib/platform";
import { dayGroup, full, iso, when } from "../lib/time";
import { CommitInfo, FileChips, FileHead, MessageView, commitMenu } from "./CommitInfo";
import { DiffLayoutSwitch, DiffView, DiffWrapSwitch } from "./DiffView";
import { EditMessageDialog } from "./EditMessageDialog";
import { Icon } from "./Icon";
import { RepoBar } from "./RepoBar";

/** right-click and the menu key on a row open its menu; the row's ⋯ opens the same one */
export function rowMenuKeys(e: KeyboardEvent<HTMLElement>, items: () => MenuItem[]) {
  if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return false;
  e.preventDefault();
  ctxBelow(e.currentTarget, items());
  return true;
}

/** Up and Down move the pick in a sidebar list of rows carrying data-key, and focus the new row */
export function listArrows(e: KeyboardEvent<HTMLElement>, keys: string[], current: string | null, pick: (key: string) => void) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  if (!(e.target as HTMLElement).closest(".row-main")) return;
  e.preventDefault();
  const i = current ? keys.indexOf(current) : -1;
  const next = keys[Math.min(keys.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))];
  if (!next || next === current) return;
  pick(next);
  const row = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-key]")].find((x) => x.dataset.key === next);
  row?.querySelector<HTMLElement>(".row-main")?.focus();
  row?.scrollIntoView({ block: "nearest" });
}

/** a filled list shows this many rows; Find reaches the rest */
const SHOWN = 1500;

/**
 * History: the current branch's commits by day in the sidebar (found by message, author or hash), and the picked
 * commit in the work area: its head (CommitInfo), its files as chips with the diff, or its whole message.
 */
export function HistoryPane({ root }: { root: string }) {
  const repo = useStore((s) => s.repos[root]);
  const dialog = useStore((s) => s.dialog);
  const st = useStore.getState();
  // the native menu's Find in History (lib/menu.ts) lands here
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const find = () => requestAnimationFrame(() => searchRef.current?.select());
    window.addEventListener("nyct:filter", find);
    return () => window.removeEventListener("nyct:filter", find);
  }, []);
  const snap = repo?.snap ?? null;
  const log = repo?.log;
  const H = useMemo(() => headHistory(snap, log ?? []), [snap, log]);
  const hv = repo?.history ?? { selected: null, file: null, filter: "", tab: "files" as const };
  const list = useMemo(() => (hv.filter.trim() ? H.list.filter((c) => matchCommit(c, hv.filter)) : H.list), [H, hv.filter]);
  const sel: Commit | null = (hv.selected ? H.byHash.get(hv.selected) : undefined) ?? list[0] ?? H.list[0] ?? null;

  // the picked commit's details and its file's diff, read once per hash (the store keeps them)
  const [det, setDet] = useState<{ hash: string; d: CommitDetail | null; error?: string } | null>(null);
  const selHash = sel?.hash ?? null;
  useEffect(() => {
    if (!selHash) return;
    let live = true;
    setDet({ hash: selHash, d: null });
    useStore
      .getState()
      .loadCommitDetail(root, selHash)
      .then(
        (d) => live && setDet({ hash: selHash, d }),
        (e) => live && setDet({ hash: selHash, d: null, error: errText(e) }),
      );
    return () => {
      live = false;
    };
  }, [root, selHash]);
  const detail = det?.hash === selHash ? det : null;
  const files = detail?.d?.files ?? [];
  const file = files.find((f) => f.path === hv.file)?.path ?? files[0]?.path ?? null;

  const [diff, setDiff] = useState<{ key: string; raw: string | null; error?: string } | null>(null);
  const diffKey = sel && file ? `${sel.hash}\0${file}` : "";
  useEffect(() => {
    if (!diffKey) return;
    const [hash, path] = diffKey.split("\0");
    let live = true;
    setDiff({ key: diffKey, raw: null });
    useStore
      .getState()
      .loadCommitDiff(root, hash, path)
      .then(
        (raw) => live && setDiff({ key: diffKey, raw }),
        (e) => live && setDiff({ key: diffKey, raw: null, error: errText(e) }),
      );
    return () => {
      live = false;
    };
  }, [root, diffKey]);
  const raw = diff?.key === diffKey ? diff : null;

  if (!repo || !snap) return null;
  const head = snap.head;
  const flags = (c: Commit) => ({ isHead: c.hash === head.hash, pushed: H.pushed.has(c.hash), branch: head.branch });
  const items = (c: Commit) => commitMenu(root, c, flags(c));
  const pick = (hash: string) => st.selectCommit(root, hash);

  const fileItems = (f: FileStat): MenuItem[] => [
    { icon: "external-link", label: "Open in editor", onSelect: () => void api.openFile(root, f.path).catch((e) => st.notify({ tone: "error", text: "The file could not be opened", detail: errText(e) })) },
    { icon: "folder-open", label: COPY.reveal, onSelect: () => void api.reveal(root, f.path).catch((e) => st.notify({ tone: "error", text: "The folder could not be shown", detail: errText(e) })) },
    "-",
    { icon: "copy", label: "Copy path", onSelect: () => copyText(f.path) },
  ];

  let last = "";
  const shown = list.slice(0, SHOWN);
  const sidebar = (
    <aside className="sidebar">
      <RepoBar root={root} />
      <div className="side-head">
        <h2>History</h2>
        <span className="side-acts">
          <button type="button" className="icon-btn" title="Fetch from origin" aria-label="Fetch from origin" disabled={!snap.remotes.length} onClick={() => void st.fetch(root)}>
            <Icon name="refresh-cw" />
          </button>
        </span>
      </div>
      <div className="side-tools">
        <div className="search">
          <Icon name="search" />
          <input ref={searchRef} className="field" placeholder="Message, author or hash" aria-label="Find a commit" value={hv.filter} spellCheck={false} autoComplete="off" onChange={(e) => st.setHistoryFilter(root, e.target.value)} />
        </div>
      </div>
      <div className="side-scope">
        <Icon name="git-branch" />
        <span>{head.branch ?? short(head.hash)}</span>
        <span className="count">{hv.filter.trim() ? `${list.length} of ${H.list.length}` : H.list.length}</span>
      </div>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: arrow keys bubble up from the focused row buttons; the list itself never takes focus */}
      {/* biome-ignore lint/a11y/useSemanticElements: the tree is a styled div; a ul would bring list margins, padding and bullets the .tree CSS does not reset */}
      <div className="tree" role="list" onKeyDown={(e) => listArrows(e, shown.map((c) => c.hash), sel?.hash ?? null, pick)}>
        {shown.map((c) => {
          const g = dayGroup(c.time);
          const day = g !== last ? <div className="day">{g}</div> : null;
          last = g;
          const out = !H.pushed.has(c.hash);
          const tags = H.tags.get(c.hash) ?? [];
          const open = (e: MouseEvent) => ctxAt(e, items(c));
          return (
            <Fragment key={c.hash}>
              {day}
              {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a listitem; its button child carries focus and keys, the context menu is a mouse shortcut */}
              {/* biome-ignore lint/a11y/useSemanticElements: rows are styled divs (.row, glide); an li would bring list defaults the CSS does not reset */}
              <div className="row commit" role="listitem" data-key={c.hash} aria-current={c.hash === sel?.hash ? "page" : undefined} onContextMenu={open}>
                <button type="button" className="row-main" onClick={() => pick(c.hash)} onKeyDown={(e) => rowMenuKeys(e, () => items(c))}>
                  <span className="c-text">
                    <span className="name">{c.subject}</span>
                    <span className="c-who">
                      {c.author}
                      {c.parents.length > 1 ? ", merge" : ""}
                    </span>
                  </span>
                  <span className="c-end">
                    {out && (
                      <span className="c-out" title="Not pushed yet">
                        <Icon name="arrow-up" />
                        <span className="visually-hidden">Not pushed yet</span>
                      </span>
                    )}
                    {tags.map((t) => (
                      <span key={t} className="ref-tag">
                        <Icon name="tag" />
                        {t}
                      </span>
                    ))}
                    <time className="htime" dateTime={iso(c.time)} title={full(c.time)}>
                      {when(c.time)}
                    </time>
                  </span>
                </button>
                <button type="button" className="icon-btn row-more" aria-label={`More for ${short(c.hash)}`} aria-haspopup="menu" title="More, or right-click the row" onClick={(e) => ctxBelow(e.currentTarget, items(c))}>
                  <Icon name="ellipsis" />
                </button>
              </div>
            </Fragment>
          );
        })}
        {list.length > SHOWN && <p className="side-sum">Showing the newest {SHOWN.toLocaleString()}. Use Find to reach older commits.</p>}
        {!list.length && H.list.length > 0 && (
          <div className="empty">
            <strong>No commit matches</strong>
          </div>
        )}
      </div>
    </aside>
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

  return (
    <>
      {sidebar}
      <main className="work">
        <CommitInfo root={root} commit={sel} flags={flags(sel)} onPick={pick} />
        <div className="subtabs">
          <button type="button" className="subtab" aria-pressed={hv.tab === "files"} onClick={() => st.setHistoryTab(root, "files")}>
            Files
            {detail?.d && <span className="n">{files.length}</span>}
          </button>
          <button type="button" className="subtab" aria-pressed={hv.tab === "message"} onClick={() => st.setHistoryTab(root, "message")}>
            Message
          </button>
          {hv.tab === "files" && (
            <span className="push sub-tools">
              <DiffLayoutSwitch />
              <DiffWrapSwitch />
            </span>
          )}
        </div>
        <div className="section">
          {hv.tab === "message" ? (
            <MessageView subject={sel.subject} body={detail?.d ? detail.d.body : detail?.error ? "" : null} />
          ) : detail?.error ? (
            <div className="error-box">
              <span className="msg">{detail.error}</span>
            </div>
          ) : !detail?.d ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : !files.length ? (
            <div className="empty">
              <strong>No files changed</strong>
            </div>
          ) : (
            <>
              <FileChips label="Files in this commit" files={files} selected={file} onSelect={(p) => st.selectCommitFile(root, p)} items={fileItems} />
              {file && <FileHead path={file} raw={raw?.raw ?? null} />}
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
      {dialog?.kind === "edit-message" && dialog.root === root && dialog.arg && <EditMessageDialog root={root} hash={dialog.arg} />}
    </>
  );
}
