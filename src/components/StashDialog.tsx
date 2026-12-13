import "./StashDialog.css";
import { useState } from "react";
import { useStore } from "../store";
import { Ask } from "./Ask";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The "stash" dialog (arg: one path, a folder ending in "/", or none for every change): lists what goes, takes a
 *  name, and for new files asks whether they go too. Draws itself while store.dialog asks for it. */
export function StashDialog() {
  const dialog = useStore((s) => s.dialog);
  if (dialog?.kind !== "stash") return null;
  return <StashAsk key={`${dialog.root}|${dialog.arg ?? ""}`} root={dialog.root} path={dialog.arg} />;
}

function StashAsk({ root, path }: { root: string; path?: string }) {
  const snap = useStore((s) => s.repos[root]?.snap ?? null);
  const closeDialog = useStore((s) => s.closeDialog);
  const stashChanges = useStore((s) => s.stashChanges);
  const [name, setName] = useState("");
  const [takeNew, setTakeNew] = useState(true);
  const [busy, setBusy] = useState(false);

  const all = (snap?.changes ?? []).filter((c) => c.kind !== "conflict");
  // a folder ("src/export/") takes every change under it
  const files = path ? all.filter((c) => (path.endsWith("/") ? c.path.startsWith(path) : c.path === path)) : all;
  const fresh = files.filter((c) => c.kind === "untracked").length;
  const hash = snap?.head.hash?.slice(0, 7) ?? "the last commit";
  // the files named to git: a new file left behind isn't named, since git only stashes it with -u. None named means
  // every change, so a path whose files are all left out can't stash at all
  const named = path ? files.filter((c) => takeNew || c.kind !== "untracked").map((c) => c.path) : [];
  const none = !!path && !named.length;

  const go = async () => {
    if (busy || !files.length || none) return;
    setBusy(true);
    const done = await stashChanges(root, name, named, fresh > 0 && takeNew);
    setBusy(false);
    if (done) closeDialog();
  };

  return (
    <Ask
      tone="info"
      icon="archive"
      title={`Stash your ${plural(files.length, "change")}?`}
      sub={`Your files go back to ${hash}. The changes wait under Stashes until you bring them back, on any branch.`}
      rows={files.map((c) => ({ icon: c.kind === "untracked" ? "plus" : "file-pen-line", text: c.path }))}
      go="Stash"
      goIcon="archive"
      busy={busy}
      disabled={none}
      onGo={go}
      onClose={closeDialog}
    >
      <label>
        Name it
        <input
          className="field"
          placeholder="What were you trying?"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void go();
            }
          }}
        />
      </label>
      {fresh ? (
        <label className="ask-check">
          <input type="checkbox" checked={takeNew} onChange={(e) => setTakeNew(e.target.checked)} />
          Take the new {fresh === 1 ? "file" : "files"} too
        </label>
      ) : null}
    </Ask>
  );
}
