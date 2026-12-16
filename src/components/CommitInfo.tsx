import "./CommitInfo.css";
import type { ReactNode } from "react";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import { short } from "../store/history";
import type { Commit, FileStat } from "../types";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { diffStats } from "../lib/diff";
import { full, iso } from "../lib/time";
import { St, type Letter } from "./DiffView";
import { Icon, type IconName } from "./Icon";
import { SplitButton } from "./SplitButton";

/**
 * A commit's head on History: the read-only field with its hash and summary (copy the full hash), Undo commit with
 * its menu, and the author, date and parent line. Also the pieces the Stashes screen shares with it: the read-only
 * field, the file chips and the file head over a diff.
 */

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const MINUS = "−";

/** FileStat carries no status, so the diff's own header says what happened to the file */
export function letterOf(raw: string | null | undefined): Letter {
  if (!raw) return "M";
  if (/^new file mode/m.test(raw)) return "A";
  if (/^deleted file mode/m.test(raw)) return "D";
  if (/^rename from/m.test(raw)) return "R";
  return "M";
}
/** the status letter is DiffView's; the name stays for the screens that import it from here */
export { St as StatusLetter, type Letter };

const STATE: Partial<Record<Letter, string>> = { A: "New file", D: "Deleted", R: "Renamed" };

const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);

/** the line over a diff: status letter, folder and name, optionally +/− and what happened to it */
export function FileHead({ path, raw, stat = false }: { path: string; raw: string | null; stat?: boolean }) {
  const l = letterOf(raw);
  const d = dirOf(path);
  const s = stat && raw ? diffStats(raw) : null;
  return (
    <div className="file-head">
      <St l={l} />
      <span className="fh-path">
        {d && <span className="muted">{d}/</span>}
        <strong>{baseOf(path)}</strong>
      </span>
      {s && (
        <span className="dstat num">
          <span className="add">+{s.add}</span> <span className="del">{MINUS + s.del}</span>
        </span>
      )}
      {STATE[l] && <span className="fh-state">{STATE[l]}</span>}
    </div>
  );
}

/** a commit's or stash's files as chips; right-click or the menu key opens items(f) */
export function FileChips({ files, selected, onSelect, items, label }: { files: FileStat[]; selected: string | null; onSelect: (path: string) => void; items?: (f: FileStat) => MenuItem[]; label: string }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a row of file chip buttons; a <fieldset> would bring its border, padding and min-width
    <div className="modes" role="group" aria-label={label}>
      {files.map((f) => (
        <button
          key={f.path}
          type="button"
          className="mode"
          aria-pressed={f.path === selected}
          title={f.path}
          onClick={() => onSelect(f.path)}
          onContextMenu={items ? (e) => ctxAt(e, items(f)) : undefined}
          onKeyDown={
            items
              ? (e) => {
                  if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
                  e.preventDefault();
                  ctxBelow(e.currentTarget, items(f));
                }
              : undefined
          }
        >
          {baseOf(f.path)}
          {f.add != null && f.del != null && (
            <span className="mode-stat num">
              <span className="add">+{f.add}</span> <span className="del">{MINUS + f.del}</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** the filled read-only field: a short id, then the summary */
export function ReadField({ id, text, children }: { id: string; text: string; children?: ReactNode }) {
  return (
    <div className="url-field commit-field">
      <span className="cf-hash num">{id}</span>
      <span className="cf-subj">{text}</span>
      {children}
    </div>
  );
}

export type CommitFlags = { isHead: boolean; pushed: boolean; branch: string | null };

/** what a commit's menus offer, shared by its row's right-click and ⋯ and the Undo commit menu */
export function commitMenu(root: string, c: Commit, f: CommitFlags, { withCopy = true } = {}): MenuItem[] {
  const st = useStore.getState();
  const it = (icon: IconName, label: string, onSelect: () => void, more: Partial<Extract<MenuItem, object>> = {}): MenuItem => ({ icon, label, onSelect, ...more });
  const items: MenuItem[] = [];
  if (withCopy) items.push(it("copy", "Copy hash", () => copyText(c.hash)), it("copy", "Copy message", () => void copyMessage(root, c)), "-");
  items.push(it("file-pen-line", "Edit message…", () => st.openDialog("edit-message", c.hash), { disabled: f.pushed }));
  // only the newest commit can come off the branch with its changes kept; a pushed one is never offered
  if (withCopy && !f.pushed) items.push(it("undo-2", "Undo commit, keep its changes", () => void st.undoFromHistory(root), { disabled: !f.isHead || !f.branch }));
  items.push(it("rotate-ccw", "Revert, as a new commit", () => st.openDialog("revert", c.hash)), "-");
  items.push(it("git-branch-plus", "New branch from here…", () => st.openDialog("new-branch", c.hash)), it("tag", "Tag this commit…", () => st.openDialog("new-tag", c.hash)));
  if (withCopy) items.push("-", it("rotate-ccw", `Reset ${f.branch ?? "HEAD"} to here…`, () => st.openDialog("reset", c.hash), { disabled: f.isHead, danger: true }));
  return items;
}

/** the subject and the body, as git keeps the message */
async function copyMessage(root: string, c: Commit) {
  try {
    const d = await useStore.getState().loadCommitDetail(root, c.hash);
    copyText(d.body.trim() ? `${c.subject}\n\n${d.body.trim()}` : c.subject);
  } catch {
    copyText(c.subject);
  }
}

/** the request line and the line under it, for the commit picked on History */
export function CommitInfo({ root, commit: c, flags: f, onPick }: { root: string; commit: Commit; flags: CommitFlags; onPick: (hash: string) => void }) {
  const undo = useStore((s) => s.undoFromHistory);
  const busy = useStore((s) => !!s.busy);
  const canUndo = f.isHead && !f.pushed && !!f.branch;
  const undoTitle = f.pushed ? "Already on origin. Use Revert" : !f.isHead ? "Undo works on the newest commit. Use Revert" : "Not pushed yet, so its changes go back to Changes";
  return (
    <>
      <div className="request-line">
        <ReadField id={short(c.hash)} text={c.subject}>
          <button type="button" className="icon-btn" title="Copy the full hash" aria-label="Copy the full hash" onClick={() => copyText(c.hash)}>
            <Icon name="copy" />
          </button>
        </ReadField>
        <SplitButton onClick={() => void undo(root)} items={commitMenu(root, c, f, { withCopy: false })} disabled={!canUndo || busy} tailDisabled={false} title={undoTitle} label="More for this commit">
          <Icon name="undo-2" />
          Undo commit
        </SplitButton>
      </div>
      <div className="req-title">
        <span className="name name--static">{c.author}</span>
        <span className="path">
          {c.email}, <time dateTime={iso(c.time)}>{full(c.time)}</time>
          {c.parents.length > 0 && <>, {c.parents.length > 1 ? "parents" : "parent"} </>}
          {c.parents.map((p, i) => (
            <span key={p}>
              {i > 0 && " "}
              <button type="button" className="link" onClick={() => onPick(p)}>
                {short(p)}
              </button>
            </span>
          ))}
        </span>
        {!f.pushed && (
          <span className="rt-end">
            <Icon name="arrow-up" />
            <span>{canUndo ? "Not pushed yet, so Undo puts its changes back in Changes." : "Not pushed yet."}</span>
          </span>
        )}
      </div>
    </>
  );
}

/** the whole message on the Message tab */
export function MessageView({ subject, body }: { subject: string; body: string | null }) {
  return (
    <div className="ci-message">
      <p className="ci-subject">{subject}</p>
      {body === null ? <span className="spinner" /> : body.trim() ? <p className="ci-body">{body.trim()}</p> : <p className="muted">No description.</p>}
    </div>
  );
}
