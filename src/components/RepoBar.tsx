import "./RepoBar.css";
import { create } from "zustand";
import { keyLabel } from "../lib/platform";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import { Icon } from "./Icon";
import { SplitButton } from "./SplitButton";

export const SIDEBAR_DEFAULT = 296;
/** The sidebar shown or hidden (⌘\, the rail's toggle, dragging its edge past the minimum) and its width; the
 *  window's own state, not a setting. Its column slides (App.css); dragging sets it at once. */
export const useSidebar = create<{ hidden: boolean; width: number; toggle: () => void; set: (p: { hidden?: boolean; width?: number }) => void }>()((set, get) => ({
  hidden: false,
  width: SIDEBAR_DEFAULT,
  toggle: () => set({ hidden: !get().hidden }),
  set: (p) => set(p),
}));

/** what a merge, rebase, cherry-pick or revert in progress reads as on the branch picker */
const OP_WORD: Record<string, string> = { merge: "merging", rebase: "rebasing", "cherry-pick": "cherry-picking", revert: "reverting" };
/** and the push button's reason to wait */
const OP_NOUN: Record<string, string> = { merge: "merge", rebase: "rebase", "cherry-pick": "cherry-pick", revert: "revert" };

/** the remote a branch pushes to: its upstream's, else the first one, else origin */
export function remoteOf(upstream: string | null | undefined, remotes: string[] | undefined): string {
  return upstream?.split("/")[0] || remotes?.[0] || "origin";
}

/**
 * The repository's own controls, first in each pane's sidebar: the branch picker (opens Switch branch) and Push with
 * Pull and Fetch under its chevron. Push is its arrow and the count of commits waiting, which hides when nothing is
 * ahead; its name is in the tooltip and for screen readers. A merge or rebase in progress shows on the picker and
 * holds Push until it's finished or cancelled; a git write running (a push, a pull) holds Push and Pull until it's done.
 */
export function RepoBar({ root }: { root: string }) {
  const snap = useStore((s) => s.repos[root]?.snap ?? null);
  const askBeforeForce = useStore((s) => s.settings.sync.askBeforeForce);
  // the git write running now, if any (Push, Pull…): Push and Pull wait until it's done
  const busy = useStore((s) => s.busy);
  const st = useStore.getState();
  const head = snap?.head;
  const op = snap?.op ?? null;
  const remote = remoteOf(head?.upstream, snap?.remotes);
  const branch = head?.branch ?? (head?.hash ? head.hash.slice(0, 7) : "");
  const ahead = head?.ahead ?? 0;

  const sync: MenuItem[] = [
    { icon: "arrow-down", label: "Pull", kbd: keyLabel("⌘⌥↓"), disabled: !!op || !!busy, onSelect: () => void st.pull(root) },
    { icon: "cloud-download", label: `Fetch from ${remote}`, kbd: keyLabel("⌘⇧F"), onSelect: () => void st.fetch(root) },
    "-",
    {
      icon: "arrow-up",
      label: `Push, replacing what ${remote} has`,
      disabled: !!op || !!busy,
      onSelect: () => (askBeforeForce ? st.openDialog("force-push") : void st.push(root, true)),
    },
  ];

  return (
    <div className="env-group repo-bar">
      <button type="button" className="env-picker branch-picker" title={`${branch}. Switch branch  ${keyLabel("⌘B")}`} onClick={() => st.openDialog("switch-branch")}>
        <Icon name="git-branch" />
        <span className="bp-name">{branch}</span>
        {op && <span className="bp-state">{OP_WORD[op] ?? op}</span>}
        <Icon name="chevron-down" />
      </button>
      <SplitButton
        label="More ways to sync"
        items={sync}
        disabled={!!op || !snap || !!busy}
        tailDisabled={!snap}
        title={op ? `Finish or cancel the ${OP_NOUN[op] ?? op} first` : busy ? `${busy}…` : `Push to ${remote}  ${keyLabel("⌘⌥↑")}`}
        onClick={() => void st.push(root)}
      >
        <Icon name="arrow-up" />
        <span className="visually-hidden">Push</span>
        {ahead > 0 && <span className="btn-n">{ahead}</span>}
      </SplitButton>
    </div>
  );
}
