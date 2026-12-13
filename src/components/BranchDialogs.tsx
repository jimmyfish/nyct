import "./BranchDialogs.css";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useStore } from "../store";
import type { DialogReq, RepoState } from "../store/types";
import { headHistory, short } from "../store/history";
import { parseRefKey, splitRemote } from "../store/branches";
import type { Forecast } from "../types";
import { Ask } from "./Ask";
import { plural } from "./CommitInfo";
import type { IconName } from "./Icon";

/**
 * The asks for branches, tags and commits, opened by name from any menu (store.openDialog): new-branch, rename-branch,
 * delete-branch, merge, rebase, new-tag, delete-tag, delete-remote-branch, revert and reset. Each closes on success;
 * a git error shows as a notice and the ask stays, so a bad name can be fixed.
 */
export function BranchDialogs() {
  const raw = useStore((s) => s.dialog);
  const repo = useStore((s) => (raw?.root ? s.repos[raw.root] : undefined));
  const d = raw?.root && KINDS.has(raw.kind) ? resolve(raw, repo) : null;
  // a menu item asked for an ask about "the picked branch" while none can be picked: nothing to ask
  const empty = !!raw?.root && KINDS.has(raw.kind) && !d;
  useEffect(() => {
    if (empty) useStore.getState().closeDialog();
  }, [empty]);
  if (!d) return null;
  switch (d.kind) {
    case "new-branch":
      return <NewBranch d={d} />;
    case "rename-branch":
      return <RenameBranch d={d} />;
    case "delete-branch":
      return <DeleteBranch d={d} />;
    case "merge":
      return <Merge d={d} />;
    case "rebase":
      return <Rebase d={d} />;
    case "new-tag":
      return <NewTag d={d} />;
    case "delete-tag":
      return <DeleteTag d={d} />;
    case "delete-remote-branch":
      return <DeleteRemoteBranch d={d} />;
    case "revert":
      return <Revert d={d} />;
    case "reset":
      return <Reset d={d} />;
    default:
      return null;
  }
}

const KINDS = new Set(["new-branch", "rename-branch", "delete-branch", "merge", "rebase", "new-tag", "delete-tag", "delete-remote-branch", "revert", "reset"]);
/** kinds that act on a branch and can't go without one */
const NEEDS_REF = new Set(["rename-branch", "delete-branch", "merge", "rebase", "delete-tag", "delete-remote-branch", "revert", "reset"]);

/**
 * The native menu opens merge, rebase and delete-branch with Branches' pick as the arg: a RefKey ("local:x"), or
 * nothing. A RefKey becomes its name (a remote or tag picked for delete-branch becomes that kind's delete), and a
 * missing arg falls back to the pick, then to the first branch you are not on. Null: nothing to act on.
 */
function resolve(d: DialogReq, repo: RepoState | undefined): DialogReq | null {
  if (d.arg) {
    const ref = parseRefKey(d.arg);
    if (!ref) return d;
    if (d.kind === "delete-branch" && ref.kind !== "local") return { ...d, kind: ref.kind === "tag" ? "delete-tag" : "delete-remote-branch", arg: ref.name };
    return { ...d, arg: ref.name };
  }
  if (!NEEDS_REF.has(d.kind)) return d;
  if (d.kind === "revert" || d.kind === "reset") return null;
  const snap = repo?.snap;
  const picked = parseRefKey(repo?.branches.selected ?? null);
  if (picked && snap?.refs.some((r) => r.kind === picked.kind && r.name === picked.name)) return resolve({ ...d, arg: `${picked.kind}:${picked.name}` }, repo);
  if (d.kind === "delete-tag" || d.kind === "delete-remote-branch") return null;
  const other = snap?.refs.find((r) => r.kind === "local" && r.name !== snap.head.branch);
  return other ? { ...d, arg: other.name } : null;
}

const isHash = (s: string | undefined) => !!s && /^[0-9a-f]{40}$/.test(s);
const useRepo = (root: string) => useStore((s) => s.repos[root]);
const useInto = (root: string) => useStore((s) => s.repos[root]?.snap?.head.branch ?? (short(s.repos[root]?.snap?.head.hash) || "HEAD"));
const subjectOf = (root: string, hash: string) => useStore.getState().repos[root]?.log.find((c) => c.hash === hash)?.subject;

/** runs go while busy; closes the ask when it worked */
function useGo() {
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<boolean>) => {
    if (busy) return;
    setBusy(true);
    const ok = await fn();
    setBusy(false);
    if (ok) useStore.getState().closeDialog();
  };
  return { busy, run };
}

function NameField({ label, value, placeholder, onChange, onEnter }: { label: string; value: string; placeholder?: string; onChange: (v: string) => void; onEnter: () => void }) {
  return (
    <label>
      {label}
      <input
        className="field"
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        // biome-ignore lint/a11y/noAutofocus: the ask opens to type this name
        autoFocus
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          }
        }}
      />
    </label>
  );
}

function NewBranch({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const into = useInto(d.root);
  const [name, setName] = useState("");
  const { busy, run } = useGo();
  const start = d.arg ?? null;
  const at = start ? (isHash(start) ? `${short(start)}${subjectOf(d.root, start) ? `, “${subjectOf(d.root, start)}”` : ""}` : start) : null;
  const go = () => name.trim() && run(() => st.createBranch(d.root, name.trim(), start));
  return (
    <Ask
      tone="info"
      icon="git-branch-plus"
      title="New branch"
      sub={at ? `Starts at ${at}.` : `Starts at ${into}. Your changed files come along.`}
      go="Create and switch"
      goIcon="git-branch-plus"
      busy={busy}
      onGo={() => void go()}
      onClose={st.closeDialog}
    >
      <NameField label="Branch name" placeholder="feat/short-description" value={name} onChange={setName} onEnter={() => void go()} />
    </Ask>
  );
}

function RenameBranch({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const old = d.arg ?? "";
  const [name, setName] = useState(old);
  const { busy, run } = useGo();
  const go = () => {
    const n = name.trim();
    if (!n) return;
    if (n === old) return st.closeDialog();
    return run(() => st.renameBranch(d.root, old, n));
  };
  return (
    <Ask tone="info" icon="file-pen-line" title={`Rename ${old}`} go="Rename" goIcon="file-pen-line" busy={busy} onGo={() => void go()} onClose={st.closeDialog}>
      <NameField label="New name" value={name} onChange={setName} onEnter={() => void go()} />
    </Ask>
  );
}

function DeleteBranch({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const name = d.arg ?? "";
  // git refuses a branch with commits found nowhere else; the ask then says so and offers to delete it anyway
  const [unmerged, setUnmerged] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => {
    if (busy) return;
    setBusy(true);
    const r = await st.deleteBranch(d.root, name, unmerged);
    setBusy(false);
    if (r === "unmerged") setUnmerged(true);
    else if (r === "deleted") st.closeDialog();
  };
  return unmerged ? (
    <Ask
      tone="danger"
      icon="trash-2"
      title={`${name} has commits found nowhere else`}
      sub="Deleting it anyway makes those commits hard to find again."
      go="Delete anyway"
      goIcon="trash-2"
      danger
      busy={busy}
      onGo={() => void go()}
      onClose={st.closeDialog}
    />
  ) : (
    <Ask
      tone="danger"
      icon="trash-2"
      title={`Delete ${name}?`}
      sub="The branch name goes away. Commits that are merged elsewhere stay."
      go="Delete branch"
      goIcon="trash-2"
      danger
      busy={busy}
      onGo={() => void go()}
      onClose={st.closeDialog}
    />
  );
}

/** the preview's ask-merge: what nyct worked out with git merge-tree, before anything changes */
function Merge({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const repo = useRepo(d.root);
  const into = useInto(d.root);
  const src = d.arg ?? "";
  const head = repo?.snap?.head.hash;
  const tip = repo?.snap?.refs.find((r) => r.name === src)?.hash ?? src;
  const changed = repo?.snap?.changes.length ?? 0;
  const [fc, setFc] = useState<Forecast | null>(null);
  const { busy, run } = useGo();
  useEffect(() => {
    if (!head || !tip) return;
    let live = true;
    useStore.getState().loadForecast(d.root, head, tip).then(
      (f) => live && setFc(f),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [d.root, head, tip]);
  const rows: { icon: IconName; text: ReactNode; tone?: string }[] = [];
  if (fc && !fc.up_to_date) {
    if (fc.clean)
      rows.push({
        icon: "circle-check",
        tone: "ok",
        text: (
          <>
            nyct ran the merge on a scratch copy first: <b>no conflicts</b>
          </>
        ),
      });
    else
      rows.push({
        icon: "triangle-alert",
        tone: "warn",
        text: (
          <>
            Merging stops on {plural(fc.conflicts.length, "file")} for you to decide: <code>{fc.conflicts.join(", ")}</code>
          </>
        ),
      });
  }
  rows.push({ icon: "file-diff", text: `Your ${plural(changed, "changed file")} stay as they are` }, { icon: "cloud", text: "Nothing goes to origin until you push" });
  return (
    <Ask
      tone={fc && !fc.clean ? "warn" : "info"}
      icon="git-merge"
      title={`Merge ${src} into ${into}?`}
      sub={fc ? (fc.up_to_date ? `Everything on ${src} is already in ${into}.` : `${plural(fc.incoming, "commit")} from ${src} come in.`) : undefined}
      rows={rows}
      note={fc && !fc.clean ? "You decide each file in Changes, and Cancel merge puts everything back." : undefined}
      go={`Merge ${src} in`}
      goIcon="git-merge"
      busy={busy}
      onGo={() => void run(() => st.mergeBranch(d.root, src))}
      onClose={st.closeDialog}
    />
  );
}

function Rebase({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const into = useInto(d.root);
  const onto = d.arg ?? "";
  const { busy, run } = useGo();
  return (
    <Ask
      tone="warn"
      icon="git-branch"
      title={`Rebase ${into} onto ${onto}?`}
      sub={`nyct replays the commits on ${into} on top of ${onto}. Their hashes change, so only do this on a branch nobody else has pulled.`}
      note="If a step conflicts, you resolve it in Changes or cancel the rebase."
      go="Rebase"
      goIcon="git-branch"
      busy={busy}
      onGo={() => void run(() => st.rebaseOnto(d.root, onto))}
      onClose={st.closeDialog}
    />
  );
}

function NewTag({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const repo = useRepo(d.root);
  const target = d.arg ?? repo?.snap?.head.hash ?? "";
  const subject = subjectOf(d.root, target);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const { busy, run } = useGo();
  const go = () => name.trim() && run(() => st.createTag(d.root, name.trim(), target, message.trim() || null));
  return (
    <Ask
      tone="info"
      icon="tag"
      title="New tag"
      sub={`On ${isHash(target) ? short(target) : target}${subject ? `, “${subject}”` : ""}.`}
      go="Create tag"
      goIcon="tag"
      busy={busy}
      onGo={() => void go()}
      onClose={st.closeDialog}
    >
      <NameField label="Tag name" placeholder="v1.5.0" value={name} onChange={setName} onEnter={() => void go()} />
      <label>
        Message
        <textarea className="field bd-desc" placeholder="Optional. With a message, git keeps who tagged it and when." value={message} onChange={(e) => setMessage(e.target.value)} />
      </label>
    </Ask>
  );
}

function DeleteTag({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const name = d.arg ?? "";
  const { busy, run } = useGo();
  return (
    <Ask
      tone="danger"
      icon="trash-2"
      title={`Delete tag ${name}?`}
      sub="Only the local tag goes. A pushed tag stays on the remote."
      go="Delete tag"
      goIcon="trash-2"
      danger
      busy={busy}
      onGo={() => void run(() => st.deleteTag(d.root, name))}
      onClose={st.closeDialog}
    />
  );
}

function DeleteRemoteBranch({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const remotes = useStore((s) => s.repos[d.root]?.snap?.remotes ?? []);
  const name = d.arg ?? "";
  const { remote, branch } = splitRemote(name, remotes);
  const { busy, run } = useGo();
  return (
    <Ask
      tone="danger"
      icon="trash-2"
      title={`Delete ${branch} on ${remote}?`}
      sub="Everyone who fetches loses this branch. Your local branches are untouched."
      go={`Delete on ${remote}`}
      goIcon="trash-2"
      danger
      busy={busy}
      onGo={() => void run(() => st.deleteRemoteBranch(d.root, name))}
      onClose={st.closeDialog}
    />
  );
}

function Revert({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const into = useInto(d.root);
  const hash = d.arg ?? "";
  const subject = subjectOf(d.root, hash) ?? short(hash);
  const { busy, run } = useGo();
  return (
    <Ask
      tone="info"
      icon="rotate-ccw"
      title="Revert this commit?"
      sub={`nyct adds a new commit on ${into} that undoes “${subject}”. The original stays in history.`}
      go="Revert"
      goIcon="rotate-ccw"
      busy={busy}
      onGo={() => void run(() => st.revertCommit(d.root, hash))}
      onClose={st.closeDialog}
    />
  );
}

type Mode = "soft" | "mixed" | "hard";
const MODES: { mode: Mode; label: string; text: string }[] = [
  { mode: "mixed", label: "Keep the changes", text: "Their edits stay in Changes, ready to commit again." },
  { mode: "soft", label: "Keep the changes, included", text: "Their edits stay in Changes, already in the next commit." },
  { mode: "hard", label: "Throw away", text: "The edits go too. Uncommitted work is stashed first." },
];

/** Reset to here…: how far the branch goes back, and what happens to the commits' edits (git reset soft, mixed, hard) */
function Reset({ d }: { d: DialogReq }) {
  const st = useStore.getState();
  const repo = useRepo(d.root);
  const into = useInto(d.root);
  const hash = d.arg ?? "";
  const [mode, setMode] = useState<Mode>("mixed");
  const { busy, run } = useGo();
  const snap = repo?.snap ?? null;
  const log = repo?.log;
  const H = useMemo(() => headHistory(snap, log ?? []), [snap, log]);
  const drop = Math.max(0, H.list.findIndex((c) => c.hash === hash));
  const pushed = H.list.slice(0, drop).some((c) => H.pushed.has(c.hash));
  const subject = H.byHash.get(hash)?.subject ?? short(hash);
  const chosen = MODES.find((m) => m.mode === mode)!;
  return (
    <Ask
      tone={mode === "hard" ? "danger" : "warn"}
      icon="rotate-ccw"
      title={`Reset ${into} to ${short(hash)}?`}
      sub={`${plural(drop, "commit")} after “${subject}” leave ${into}.${pushed ? " Some are already pushed, so a later push would be refused." : ""}`}
      go={chosen.label}
      goIcon={mode === "hard" ? "trash-2" : "rotate-ccw"}
      danger={mode === "hard"}
      busy={busy}
      onGo={() => void run(() => st.resetToCommit(d.root, hash, mode))}
      onClose={st.closeDialog}
    >
      <div className="bd-modes" role="radiogroup" aria-label="What happens to their edits">
        {MODES.map((m) => (
          <label key={m.mode} className="bd-mode" data-tone={m.mode === "hard" ? "danger" : undefined}>
            <input type="radio" name="reset-mode" value={m.mode} checked={mode === m.mode} onChange={() => setMode(m.mode)} />
            <span>
              <b>{m.label}</b>
              <span>{m.text}</span>
            </span>
          </label>
        ))}
      </div>
    </Ask>
  );
}
