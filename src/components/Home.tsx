import "./Home.css";
import { type CSSProperties, type KeyboardEvent, useEffect, useState } from "react";
import { api, errText } from "../lib/api";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { markMatch } from "../lib/homeFind";
import { basename, COPY, keyLabel, tilde } from "../lib/platform";
import { colourOf, nameOf, repoIcon, tint } from "../lib/repoLook";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import type { HomeHead } from "../types";
import { Ask } from "./Ask";
import { Icon } from "./Icon";
import { showInSuperproject } from "./Strip";

/** the badge for an operation left under way; other operations show none */
const OP: Record<string, string> = { merge: "Merging", rebase: "Rebasing" };

/** what a tile says about a repository, without its root */
type Facts = Omit<HomeHead, "root">;

/** the folder a repository sits in */
const parentOf = (root: string) => root.replace(/[\\/]+[^\\/]+[\\/]*$/, "") || "/";

/** the name with what was typed marked */
function Name({ name, q }: { name: string; q: string }) {
  const m = markMatch(name, q);
  if (!m) return <>{name}</>;
  return (
    <>
      {m[0]}
      <mark>{m[1]}</mark>
      {m[2]}
    </>
  );
}

/** Home B, the launcher: one search field and the repositories opened before as tiles, newest first. A tile shows only
 *  what files in .git say (home_heads, no git process): the branch, the folder, and a badge while a merge or rebase is
 *  under way. A repository open in a tab shows its live state instead. Type to find one by name, ↑ ↓ move the ring (← → move the caret),
 *  Enter opens the ringed tile (or the first), Esc clears. */
export function Home() {
  const recent = useStore((s) => s.workspace.recent);
  const repos = useStore((s) => s.repos);
  const st = useStore.getState();
  const [heads, setHeads] = useState<Record<string, HomeHead>>({});
  const [q, setQ] = useState("");
  const [cur, setCur] = useState(0);
  // the tile whose menu is up (lit while store.ctx is), and the tile Remove from Home… asks about
  const ctxOpen = useStore((s) => s.ctx !== null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const roots = recent.map((r) => r.root);
  const rootsKey = roots.join("\n");
  // biome-ignore lint/correctness/useExhaustiveDependencies: read again only when the list of roots changes
  useEffect(() => {
    if (!roots.length) return;
    let live = true;
    api.homeHeads(roots).then(
      (list) => live && setHeads(Object.fromEntries(list.map((h) => [h.root, h]))),
      // the read failed: the tiles keep the name and the folder only
      () => {},
    );
    return () => {
      live = false;
    };
  }, [rootsKey]);

  const facts = (root: string): Facts | null => {
    const open = repos[root];
    const read = heads[root] ?? null;
    if (!open?.snap) return read;
    const head = open.snap.head;
    return {
      exists: true,
      branch: head.branch,
      detached: head.branch ? null : (head.hash?.slice(0, 7) ?? null),
      op: open.snap.op,
      // submodules still loading: the file read's answer until they arrive
      submodules: open.submodules ? open.submodules.length > 0 : (read?.submodules ?? false),
      // the remote and the superproject come from the file read either way
      remote: read?.remote ?? null,
      parent: read?.parent ?? null,
    };
  };

  const typed = q.trim() !== "";
  // each with the name it shows: the one the owner gave it, else its folder's. Typing finds either
  const named = recent.map((r) => ({ ...r, shown: nameOf(recent, r.root, r.name) }));
  const shown = typed ? named.filter((r) => markMatch(r.shown, q) || markMatch(r.name, q)) : named;
  const current = typed && shown.length ? shown[((cur % shown.length) + shown.length) % shown.length] : null;

  /** a tile's menu, the right-click one and the ⋯ one (home-menu-pages.mjs). gone: its folder is not on disk */
  const tileMenu = (root: string, f: Facts | null): MenuItem[] => {
    const fail = (what: string) => (e: unknown) => st.notify({ tone: "error", text: `Couldn't ${what}`, detail: errText(e) });
    const gone = f?.exists === false;
    const parent = f?.parent ?? null;
    return [
      ...(gone ? [] : [{ icon: "folder-open", label: "Open", kbd: "↩", onSelect: () => void st.openRepo(root) }]),
      ...(parent ? [{ icon: "layers", label: `Open ${nameOf(recent, parent, basename(parent) || parent)}`, onSelect: () => void showInSuperproject(root, parent) }] : []),
      ...(gone ? [{ icon: "wrench", label: "Find the folder…", onSelect: () => void st.relocateRepo(root) }] : []),
      "-",
      { icon: "file-pen-line", label: "Edit…", onSelect: () => void st.editRepo(root) },
      ...(gone
        ? []
        : [
            { icon: "folder-open", label: COPY.reveal, onSelect: () => void api.reveal(root, "").catch(fail("show the folder")) },
            { icon: "square-terminal", label: "Open in terminal", onSelect: () => void api.openTerminal(root).catch(fail("open the terminal")) },
          ]),
      { icon: "copy", label: "Copy path", onSelect: () => copyText(root) },
      "-",
      { icon: "x", label: "Remove from Home…", danger: true, onSelect: () => setRemoving(root) },
    ];
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    // ← and → stay with the field, so the caret can go back and mend a typo; ↑ and ↓ move the ring
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (typed) setCur((c) => c + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (typed) setCur((c) => c - 1);
    } else if (e.key === "Enter") {
      const r = current ?? shown[0];
      if (r) void st.openRepo(r.root);
    } else if (e.key === "Escape") {
      setQ("");
      setCur(0);
    }
  };

  const openFolder = (
    <button type="button" className="btn btn--primary" onClick={() => void st.openFolder()}>
      <Icon name="folder-open" />
      Open folder<kbd>{keyLabel("⌘O")}</kbd>
    </button>
  );

  if (!recent.length)
    return (
      <main className="home hl hl--first">
        <div className="hl-first">
          <span className="proj-tile hl-first-tile" style={{ "--fg": "var(--proj-1-fg)", "--bg": "var(--proj-1-bg)" } as CSSProperties}>
            <Icon name="folder-git-2" />
          </span>
          <h1>Where to?</h1>
          <p>Open a folder with a Git repository in it, and it stays here.</p>
          {openFolder}
        </div>
      </main>
    );

  return (
    <main className="home hl">
      <div className="hl-col">
        <header className="hl-head">
          <h1 id="hl-h">Where to?</h1>
          <div className="hl-bar">
            <label className="hl-search">
              <Icon name="search" />
              <input
                type="search"
                placeholder="Find a repository"
                aria-label="Find a repository"
                autoComplete="off"
                spellCheck={false}
                // biome-ignore lint/a11y/noAutofocus: Home opens to type a repository's name
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setCur(0);
                }}
                onKeyDown={onKey}
              />
            </label>
            {openFolder}
          </div>
        </header>
        <ul className="hl-grid" aria-labelledby="hl-h">
          {shown.map((r) => {
            const f = facts(r.root);
            const op = f?.op ? OP[f.op] : undefined;
            const branch = f?.branch ?? (f?.detached ? `detached at ${f.detached}` : null);
            const open = ctxOpen && menuFor === r.root;
            return (
              <li
                key={r.root}
                className="hl-item"
                data-ctx="home"
                onContextMenu={(e) => {
                  setMenuFor(r.root);
                  ctxAt(e, tileMenu(r.root, f));
                }}
              >
                <button
                  type="button"
                  className="hl-tile"
                  style={tint(colourOf(recent, r.root))}
                  data-current={r === current ? "" : undefined}
                  onClick={() => void st.openRepo(r.root)}
                  onKeyDown={(e) => {
                    // the menu key, or Shift+F10: the menu opens under the tile's ⋯
                    if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
                    e.preventDefault();
                    const more = e.currentTarget.parentElement?.querySelector<HTMLElement>(".hl-more");
                    if (!more) return;
                    setMenuFor(r.root);
                    ctxBelow(more, tileMenu(r.root, f));
                  }}
                >
                  <span className="hl-top">
                    <span className="proj-tile">
                      <Icon name={repoIcon({ sub: !!f?.parent, remote: f?.remote, holder: f?.submodules })} />
                    </span>
                    {op && (
                      <span className="hl-op">
                        <Icon name="git-merge" />
                        {op}
                      </span>
                    )}
                  </span>
                  <span className="hl-name">
                    <Name name={r.shown} q={q} />
                  </span>
                  {f && !f.exists && (
                    <span className="hl-branch">
                      <span>Folder not found</span>
                    </span>
                  )}
                  {f?.exists && branch && (
                    <span className="hl-branch">
                      <Icon name="git-branch" />
                      <span>{branch}</span>
                    </span>
                  )}
                  <span className="hl-where">in {tilde(parentOf(r.root))}</span>
                </button>
                {/* beside the tile, not in it: a button cannot sit inside the tile's own button */}
                <button
                  type="button"
                  className="icon-btn hl-more"
                  aria-label={`More for ${r.shown}`}
                  title="More"
                  aria-haspopup="menu"
                  aria-expanded={open || undefined}
                  onClick={(e) => {
                    setMenuFor(r.root);
                    ctxBelow(e.currentTarget, tileMenu(r.root, f));
                  }}
                >
                  <Icon name="ellipsis" />
                </button>
              </li>
            );
          })}
        </ul>
        {typed && !shown.length && (
          <p className="hl-none">
            No repository called “<span>{q.trim()}</span>”. Open folder looks on disk.
          </p>
        )}
      </div>
      {removing && <RemoveAsk root={removing} facts={facts(removing)} name={nameOf(recent, removing, basename(removing) || removing)} onClose={() => setRemoving(null)} />}
    </main>
  );
}

/** Remove from Home…: asks first. nyct forgets the repository (workspace.recent, its tab); the folder stays on disk */
function RemoveAsk({ root, facts: f, name, onClose }: { root: string; facts: Facts | null; name: string; onClose: () => void }) {
  const branch = f?.exists === false ? "Folder not found" : (f?.branch ?? (f?.detached ? `detached at ${f.detached}` : null));
  return (
    <Ask
      tone="danger"
      icon="x"
      title={`Remove ${name} from Home?`}
      sub="Only nyct forgets it. The folder stays on disk, with everything in it."
      item={
        <>
          <Icon name={repoIcon({ sub: !!f?.parent, remote: f?.remote, holder: f?.submodules })} />
          <div>
            <strong>{tilde(root)}</strong>
            {branch && <span>{branch}</span>}
          </div>
        </>
      }
      rows={[
        { icon: "folder-git-2", text: "The folder and its repository stay as they are", tone: "ok" },
        { icon: "type", text: "Its name and colour here go" },
        { icon: "x", text: "Its tab closes, if it is open" },
      ]}
      note="Open folder, or a drop, brings it back."
      cancel="Keep it"
      go="Remove from Home"
      goIcon="x"
      danger
      onGo={() => {
        useStore.getState().forgetRepo(root);
        onClose();
      }}
      onClose={onClose}
    />
  );
}
