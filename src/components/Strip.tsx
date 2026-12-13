import "./Strip.css";
import { useState, type CSSProperties } from "react";
import { api, errText } from "../lib/api";
import { copyText, ctxAt } from "../lib/ctx";
import { basename, COPY, keyLabel } from "../lib/platform";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import { Icon } from "./Icon";

/** a repository's colour, one of the eight project tints, the same every time for the same folder */
export function projColor(root: string): number {
  let h = 0;
  for (let i = 0; i < root.length; i++) h = (h * 31 + root.charCodeAt(i)) >>> 0;
  return (h % 8) + 1;
}
export const projStyle = (root: string) => {
  const n = projColor(root);
  return { "--fg": `var(--proj-${n}-fg)`, "--bg": `var(--proj-${n}-bg)` } as CSSProperties;
};

/** a submodule's tab: its superproject, with the submodule picked under Submodules */
async function showInSuperproject(root: string, parent: string) {
  const st = useStore.getState();
  await st.openRepo(parent);
  if (!useStore.getState().repos[parent]) return;
  st.setView(parent, "submodules");
  st.patchRepo(parent, () => ({ submodulesView: { selected: root.startsWith(`${parent}/`) ? root.slice(parent.length + 1) : root } }));
}

/** a repository tab's right-click menu, kit.mjs's "repo" */
export function repoMenu(root: string, parent?: string): MenuItem[] {
  const st = useStore.getState();
  const fail = (what: string) => (e: unknown) => st.notify({ tone: "error", text: `Couldn't ${what}`, detail: errText(e) });
  return [
    { icon: "cloud-download", label: "Fetch", onSelect: () => void st.fetch(root) },
    { icon: "folder-open", label: COPY.reveal, onSelect: () => void api.reveal(root, "").catch(fail("show the folder")) },
    { icon: "square-terminal", label: "Open in terminal", onSelect: () => void api.openTerminal(root).catch(fail("open the terminal")) },
    { icon: "copy", label: "Copy path", onSelect: () => copyText(root) },
    "-",
    ...(parent ? [{ icon: "layers", label: "Show in its superproject", onSelect: () => void showInSuperproject(root, parent) }] : []),
    { icon: "x", label: "Close", onSelect: () => st.closeTab(root) },
    { icon: "x", label: "Close other repositories", disabled: useStore.getState().workspace.tabs.length < 2, onSelect: () => st.closeOthers(root) },
  ];
}

/** The title strip: Home and the open repositories, beside the native traffic lights, Settings at the far right.
 *  Drag the strip to move the window; drag a tab to put it elsewhere in the row. */
export function Strip() {
  const tabs = useStore((s) => s.workspace.tabs);
  const active = useStore((s) => s.active);
  const busy = useStore((s) => s.busy);
  const settingsOpen = useStore((s) => s.settingsOpen !== null);
  // which repositories hold submodules: their tile is the layers mark, as the preview's platform
  const withSubs = useStore((s) => s.workspace.tabs.map((t) => (s.repos[t.root]?.submodules?.length ?? 0) > 0).join());
  const st = useStore.getState();
  const [dragging, setDragging] = useState<string | null>(null);
  const subs = withSubs.split(",");

  return (
    <div className="app-strip" data-tauri-drag-region>
      <nav className="ptabs" aria-label="Repositories" data-tauri-drag-region>
        <button type="button" className="ptab" aria-current={active === "home" ? "page" : undefined} onClick={() => st.activate("home")}>
          <Icon name="house" />
          <span className="ptab-name">Home</span>
        </button>
        {tabs.length > 0 && <span className="ptab-sep" aria-hidden="true" />}
        {tabs.map((t, i) => {
          const parentName = t.parent ? (tabs.find((x) => x.root === t.parent)?.name ?? basename(t.parent)) : null;
          return (
            <div
              key={t.root}
              className="ptab ptab--project"
              aria-current={active === t.root ? "page" : undefined}
              data-dragging={dragging === t.root || undefined}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/x-nyct-tab", t.root);
                setDragging(t.root);
              }}
              onDragEnd={() => setDragging(null)}
              onDragOver={(e) => {
                if (dragging && dragging !== t.root) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const from = e.dataTransfer.getData("text/x-nyct-tab");
                if (from && from !== t.root) st.moveTab(from, i);
                setDragging(null);
              }}
              onContextMenu={(e) => ctxAt(e, repoMenu(t.root, t.parent))}
            >
              <button type="button" className="ptab-main" title={t.root} onClick={() => st.activate(t.root)}>
                <span className="proj-tile proj-tile--sm" style={projStyle(t.root)}>
                  <Icon name={subs[i] === "true" ? "layers" : "folder-git-2"} />
                </span>
                <span className="ptab-name">{t.name}</span>
                {parentName && <span className="ptab-parent">in {parentName}</span>}
              </button>
              <button type="button" className="icon-btn ptab-close" aria-label={`Close ${t.name}`} title="Close" onClick={() => st.closeTab(t.root)}>
                <Icon name="x" />
              </button>
            </div>
          );
        })}
      </nav>
      <div className="strip-end">
        {busy && (
          <span className="strip-busy" role="status">
            <span className="spinner" aria-hidden="true" />
            {busy}
          </span>
        )}
        <button
          type="button"
          className="icon-btn strip-settings"
          title={`Settings  ${keyLabel("⌘,")}`}
          aria-label="Settings"
          aria-expanded={settingsOpen}
          onClick={() => st.openSettings()}
        >
          <Icon name="settings" />
        </button>
      </div>
    </div>
  );
}
