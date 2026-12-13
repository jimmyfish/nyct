import { useEffect, useState } from "react";
import { useStore } from "../store";
import { api } from "../lib/api";
import { diffStats } from "../lib/diff";
import type { Change } from "../types";
import { Ask, type AskRow } from "./Ask";
import { St, type Letter } from "./DiffView";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const MINUS = "−";

/** a changed file's status letter: N for new, else the index's letter when it has one, else the worktree's */
export const letterOf = (c: Change): Letter => {
  if (c.kind === "untracked") return "N";
  if (c.kind === "conflict") return "U";
  const l = c.x !== "." ? c.x : c.y;
  return (["M", "A", "D", "R"].includes(l) ? l : "M") as Letter;
};

/** The "discard" dialog (arg: one path, a folder ending in "/", or none for every change). With Settings > Commits > Save a stash before
 *  discarding on, nyct stashes the files first, so Discard can be taken back. Draws itself while store.dialog asks. */
export function DiscardDialog() {
  const dialog = useStore((s) => s.dialog);
  if (dialog?.kind !== "discard") return null;
  return <DiscardAsk key={`${dialog.root}|${dialog.arg ?? ""}`} root={dialog.root} path={dialog.arg} />;
}

function DiscardAsk({ root, path }: { root: string; path?: string }) {
  const changes = useStore((s) => s.repos[root]?.snap?.changes ?? null);
  const stashFirst = useStore((s) => s.settings.commit.stashBeforeDiscard);
  const closeDialog = useStore((s) => s.closeDialog);
  const discardChanges = useStore((s) => s.discardChanges);
  const [busy, setBusy] = useState(false);
  const [stat, setStat] = useState<{ add: number; del: number } | null>(null);

  // a folder ("src/export/") takes every change under it, and reads like the every-change case
  const folder = !!path?.endsWith("/");
  const files = (changes ?? []).filter((c) => c.kind !== "conflict" && (!path || (folder ? c.path.startsWith(path) : c.path === path)));
  const one = path && !folder ? files[0] : undefined;

  // the one file's +/- counts, both what is in the commit and what isn't
  const onePath = one?.path;
  const fresh = one?.kind === "untracked";
  useEffect(() => {
    if (!onePath) return;
    let live = true;
    Promise.all([api.diffWorktree(root, onePath, false, fresh), fresh ? Promise.resolve("") : api.diffWorktree(root, onePath, true, false)])
      .then(([a, b]) => {
        if (!live) return;
        const x = diffStats(a);
        const y = diffStats(b);
        setStat({ add: x.add + y.add, del: x.del + y.del });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [root, onePath, fresh]);

  const go = async () => {
    if (busy || !files.length) return;
    setBusy(true);
    const done = await discardChanges(root, files.map((c) => c.path));
    setBusy(false);
    if (done) closeDialog();
  };

  const name = one ? one.path.slice(one.path.lastIndexOf("/") + 1) : "";
  const dir = one?.path.includes("/") ? one.path.slice(0, one.path.lastIndexOf("/")) : "";
  const rows: AskRow[] = [{ icon: "undo-2", text: one ? "Your edits to this file go" : "Your edits to these files go" }];
  if (stashFirst) {
    rows.push({ icon: "archive", text: "nyct saves a copy as a stash first", tone: "ok" });
    rows.push({ icon: "archive-restore", text: "Bring it back from Branches, under Stashes" });
  }
  const sub = !one
    ? "Your files go back to how they are in the last commit."
    : one.kind === "untracked"
      ? "It is new, so it goes from the folder."
      : "The file goes back to how it is in the last commit.";

  return (
    <Ask
      tone="danger"
      icon="undo-2"
      title={one ? `Discard changes to ${name}?` : `Discard your ${plural(files.length, "change")}?`}
      sub={sub}
      item={
        one ? (
          <>
            <St l={letterOf(one)} />
            <div>
              <strong>{name}</strong>
              <span>
                {[dir, stat ? `+${stat.add} ${MINUS}${stat.del}` : ""].filter(Boolean).join(", ")}
              </span>
            </div>
          </>
        ) : undefined
      }
      rows={rows}
      go="Discard"
      goIcon="undo-2"
      danger
      busy={busy}
      onGo={go}
      onClose={closeDialog}
    />
  );
}
