import "./Rail.css";
import { keyLabel } from "../lib/platform";
import { useStore } from "../store";
import type { View } from "../store/types";
import { Icon, type IconName } from "./Icon";
import { useSidebar } from "./RepoBar";

/** The icon rail: the repository's screens (Worktrees always, Submodules only when it has some), then at the foot the
 *  sidebar toggle (⌘\) and the command log. Labels live in tooltips and aria-labels, with the counts the preview gives them. */
export function Rail({ root }: { root: string }) {
  const view = useStore((s) => s.repos[root]?.view ?? "changes");
  const changes = useStore((s) => s.repos[root]?.snap?.changes.length ?? 0);
  const stashes = useStore((s) => s.repos[root]?.snap?.stashes.length ?? 0);
  // the other worktrees: every one git lists but this window's
  const worktrees = useStore((s) => Math.max(0, (s.repos[root]?.snap?.worktrees.length ?? 0) - 1));
  const subs = useStore((s) => s.repos[root]?.submodules?.length ?? 0);
  const logOpen = useStore((s) => s.logOpen);
  const sideHidden = useSidebar((s) => s.hidden);
  const sideLabel = `${sideHidden ? "Show the sidebar" : "Hide the sidebar"}  ${keyLabel("⌘\\")}`;
  const st = useStore.getState();

  const item = (id: View, icon: IconName, label: string) => (
    <button
      type="button"
      className="rail-item"
      aria-label={label}
      title={label}
      aria-current={view === id ? "page" : undefined}
      onClick={() => st.setView(root, id)}
    >
      <Icon name={icon} className="ico-lg" />
    </button>
  );

  return (
    <nav className="rail" aria-label="Sections">
      {item("changes", "file-diff", `Changes (${changes})`)}
      {item("history", "history", "History")}
      {item("graph", "git-commit-horizontal", `Graph  ${keyLabel("⌘4")}`)}
      {item("branches", "git-branch", "Branches and tags")}
      {item("stashes", "archive", `Stashes (${stashes})`)}
      {item("worktrees", "workflow", `Worktrees (${worktrees})`)}
      {subs > 0 && item("submodules", "tree-structure", `Submodules (${subs})`)}
      <span className="rail-spacer" />
      <button type="button" className="rail-item side-toggle" aria-label={sideLabel} title={sideLabel} onClick={() => useSidebar.getState().toggle()}>
        <Icon name={sideHidden ? "panel-left-open" : "panel-left-close"} className="ico-lg" />
      </button>
      <button
        type="button"
        className="rail-item"
        aria-controls="log"
        aria-expanded={logOpen}
        aria-label={`Command log  ${keyLabel("⌘J")}`}
        title={`Command log  ${keyLabel("⌘J")}`}
        onClick={() => st.toggleLog()}
      >
        <Icon name="square-terminal" className="ico-lg" />
      </button>
    </nav>
  );
}
