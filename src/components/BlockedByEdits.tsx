import "./BlockedByEdits.css";
import { useState } from "react";
import { api } from "../lib/api";
import type { Blocked } from "../lib/blocked";
import { useStore } from "../store";
import type { Change } from "../types";
import { StatusLetter, plural, type Letter } from "./CommitInfo";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";

/** a git status pair as the letter the preview sets; a file git named that status no longer lists shows M */
const letterOf = (c: Change | undefined): Letter => {
  if (!c) return "M";
  if (c.kind === "untracked" || c.x === "?") return "N";
  const l = (c.x.trim() || c.y.trim())[0];
  return l === "A" || l === "D" || l === "R" ? l : "M";
};

const read = (arg: string | undefined): Blocked | null => {
  try {
    const b = JSON.parse(arg ?? "") as Blocked;
    return b && (b.op === "pull" || b.op === "merge") && Array.isArray(b.files) && b.files.length ? b : null;
  } catch {
    return null;
  }
};

/**
 * A pull or merge git refused before it started, because it would overwrite files you have edited (dialog
 * "blocked-by-edits", arg a Blocked as JSON). Nothing was merged, so it's not a conflict. Stash and pull puts only
 * those files in a stash and pulls; the stash stays in Stashes for you to apply when you want. Discard and pull
 * throws those edits away first.
 */
export function BlockedByEdits() {
  const dialog = useStore((s) => (s.dialog?.kind === "blocked-by-edits" ? s.dialog : null));
  const snap = useStore((s) => (dialog ? (s.repos[dialog.root]?.snap ?? null) : null));
  const [busy, setBusy] = useState(false);
  const b = read(dialog?.arg);
  if (!dialog || !snap || !b) return null;
  const st = useStore.getState();
  const root = dialog.root;
  const verb = b.op;
  const upstream = snap.head.upstream ?? "the remote";
  const what = b.op === "pull" ? "Pulling" : `Merging ${b.branch}`;
  const from = b.op === "pull" ? upstream : b.branch;
  const one = b.files.length === 1;
  // a file git named that is untracked has to go into the stash too
  const byPath = new Map(snap.changes.map((c) => [c.path, c]));

  const run = async (how: "stash" | "discard") => {
    if (busy) return;
    setBusy(true);
    const label = how === "stash" ? `Stash ${plural(b.files.length, "file")} before the ${verb}` : `Discard ${plural(b.files.length, "file")} before the ${verb}`;
    const ok = await st.act(root, label, async () => {
      if (how === "stash") await api.stashPush(root, `nyct: before ${b.op === "pull" ? `pulling ${upstream}` : `merging ${b.branch}`}`, b.files, true);
      else await api.discard(root, b.files, false);
      return true;
    });
    setBusy(false);
    st.closeDialog();
    if (ok !== true) return;
    if (b.op === "pull") await st.pull(root);
    else if (b.branch) await st.mergeBranch(root, b.branch);
  };

  return (
    <Dialog
      className="ask"
      icon="triangle-alert"
      tone="warn"
      title={`${what} would overwrite your edits`}
      sub={`${from} ${one ? "changes a file" : "changes files"} you have edited. Git stopped before it started, so nothing changed.`}
      onClose={() => !busy && st.closeDialog()}
      footer={
        <footer className="ask-act bbe-act">
          <button type="button" className="btn" onClick={() => st.closeDialog()} aria-disabled={busy || undefined}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            title={one ? "Your edits to this file are gone for good" : "Your edits to these files are gone for good"}
            aria-disabled={busy || undefined}
            onClick={() => void run("discard")}
          >
            <Icon name="undo-2" />
            Discard and {verb}
          </button>
          <button type="button" className="btn btn--primary" aria-disabled={busy || undefined} aria-busy={busy || undefined} onClick={() => void run("stash")}>
            <Icon name="archive" />
            Stash and {verb}
          </button>
        </footer>
      }
    >
      <ul className="ask-rows bbe-files">
        {b.files.map((f) => {
          const i = f.lastIndexOf("/");
          return (
            <li key={f}>
              <StatusLetter l={letterOf(byPath.get(f))} />
              <span className="bbe-path">
                {i >= 0 && <span className="muted">{f.slice(0, i + 1)}</span>}
                <b>{f.slice(i + 1)}</b>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="ask-note">
        Stash and {verb} keeps your edits in Stashes. Apply them yourself when you want them back.
      </p>
    </Dialog>
  );
}
