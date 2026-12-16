import "./Actions.css";
import { Fragment, useEffect, useRef, useState } from "react";
import { type Action, actionList, matchActions, useActions } from "../lib/actions";
import { runMenu } from "../lib/menu";
import { basename, keyLabel } from "../lib/platform";
import { nameOf } from "../lib/repoLook";
import { useStore } from "../store";
import { Dialog } from "./Dialog";
import { Icon } from "./Icon";
import { useSidebar } from "./RepoBar";

/** the name with the typed run marked, matched anywhere in it, case ignored */
function marked(name: string, q: string) {
  const i = q ? name.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return name;
  return (
    <>
      {name.slice(0, i)}
      <mark>{name.slice(i, i + q.length)}</mark>
      {name.slice(i + q.length)}
    </>
  );
}

/** Actions (⌘⇧P), the quick-open box for the app's actions: type part of a name and press Return. The rows are grouped
 *  as the native menu groups them, each with its key; on Home only the ones that need no repository show. */
export function Actions() {
  const open = useActions((s) => s.open);
  if (!open) return null;
  return <ActionsBox />;
}

function ActionsBox() {
  const hide = useActions((s) => s.hide);
  const home = useStore((s) => s.active === "home");
  const repoName = useStore((s) => {
    if (s.active === "home") return "";
    const r = s.repos[s.active];
    return nameOf(s.workspace.recent, s.active, r?.name || basename(s.active));
  });
  const sidebarHidden = useSidebar((s) => s.hidden);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const query = q.trim();
  const shown = matchActions(actionList({ home, sidebarHidden }), query);
  const at = Math.min(sel, Math.max(0, shown.length - 1));

  // biome-ignore lint/correctness/useExhaustiveDependencies: the highlighted row moved, so it is brought into view
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [at]);

  // runMenu ignores ids while a dialog is open, so the box goes first and the action runs on the next frame
  const run = (a: Action | undefined) => {
    if (!a) return;
    hide();
    requestAnimationFrame(() => runMenu(a.id));
  };

  return (
    <Dialog className="qo qo--actions" label="Actions" onClose={hide}>
      <label className="qo-search">
        <Icon name="chevron-right" />
        <span className="visually-hidden">Run an action</span>
        <input
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="Run an action"
          role="combobox"
          aria-expanded="true"
          aria-controls="actions-list"
          aria-activedescendant={shown.length ? `actions-o${at}` : undefined}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setSel(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (shown.length) setSel(Math.max(0, Math.min(shown.length - 1, at + (e.key === "ArrowDown" ? 1 : -1))));
            } else if (e.key === "Enter") {
              e.preventDefault();
              run(shown[at]);
            }
          }}
        />
        <kbd>esc</kbd>
      </label>
      {/* biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: a combobox popup driven from the search field; ul keeps the .qo-list list styling */}
      <ul className="qo-list" id="actions-list" role="listbox" aria-label="Actions" ref={list}>
        {shown.map((a, i) => (
          <Fragment key={a.id}>
            {/* a group's head shows above its first match, so a group with none drops out whole */}
            {a.group !== shown[i - 1]?.group && (
              <li className="qo-grp" role="presentation">
                {a.group}
              </li>
            )}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: the search field carries the keys (arrows and Enter) */}
            {/* biome-ignore lint/a11y/useFocusableInteractive: the search field owns focus and keys via aria-activedescendant; options are pointer targets */}
            {/* biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: an option of the combobox listbox; li keeps the .qo-list row styling */}
            <li id={`actions-o${i}`} role="option" aria-selected={i === at} onMouseMove={() => i !== at && setSel(i)} onClick={() => run(a)}>
              <Icon name={a.icon} />
              <span className="qo-name">{marked(a.name, query)}</span>
              {a.keys && <kbd>{keyLabel(a.keys)}</kbd>}
            </li>
          </Fragment>
        ))}
        {!shown.length && (
          <li className="qo-none" role="presentation">
            No action called “{query}”.
          </li>
        )}
      </ul>
      <p className="qo-foot qo-keys">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> move
        </span>
        <span>
          <kbd>{keyLabel("↵")}</kbd> run
        </span>
        <span>
          <kbd>esc</kbd> close
        </span>
        <span className="qo-scope">{home ? "Home" : `In ${repoName}`}</span>
      </p>
    </Dialog>
  );
}
