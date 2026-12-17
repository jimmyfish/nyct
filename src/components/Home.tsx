import "./Home.css";
import { type CSSProperties, type KeyboardEvent, useEffect, useState } from "react";
import { activityDays, activityLevel, WEEKS } from "../lib/activity";
import { api, errText } from "../lib/api";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { markMatch } from "../lib/homeFind";
import { basename, COPY, keyLabel, tilde } from "../lib/platform";
import { colourOf, nameOf, repoIcon, tint } from "../lib/repoLook";
import { shelvesOf } from "../lib/shelves";
import { when } from "../lib/time";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import type { HomeHead } from "../types";
import { Ask } from "./Ask";
import { Icon } from "./Icon";
import { showInSuperproject } from "./Strip";

/** the badge for an operation left under way; other operations show none */
const OP: Record<string, string> = { merge: "Merging", rebase: "Rebasing" };

/** what a card says about a repository, without its root */
type Facts = Omit<HomeHead, "root">;

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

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

/** Home, Shelves (home-ideas-pages.mjs shelves, wash): the repositories opened before on shelves by the folder they sit in,
 *  newest first, as cards with their last 11 weeks of commits behind them, or as a list (settings.home.view). A card shows
 *  only what files in .git say (home_heads, no git process): the branch, a badge while a merge or rebase is under way, and
 *  the reflog's commits per day. A repository open in a tab shows its live state instead. Type to find one by name, ↑ ↓
 *  move the ring (← → move the caret), Enter opens the ringed card (or the first), Esc clears. A shelf folds. */
export function Home() {
  const recent = useStore((s) => s.workspace.recent);
  const repos = useStore((s) => s.repos);
  const view = useStore((s) => s.settings.home.view);
  const setSettings = useStore((s) => s.setSettings);
  const st = useStore.getState();
  const [heads, setHeads] = useState<Record<string, HomeHead>>({});
  const [q, setQ] = useState("");
  const [cur, setCur] = useState(0);
  // folded shelves, by folder: this window only, not saved
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => new Set());
  // the card whose menu is up (lit while store.ctx is), and the card Remove from Home… asks about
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
      // the read failed: the cards keep the name only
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
      // the remote, the superproject and the activity come from the file read either way
      remote: read?.remote ?? null,
      parent: read?.parent ?? null,
      activity: read?.activity ?? [],
    };
  };

  /** opens a repository from Home. A submodule never opens alone: its superproject's tab opens too, the submodule under it */
  const open = async (root: string) => {
    const parent = facts(root)?.parent;
    if (parent) {
      await st.openRepo(parent);
      await st.openRepo(root, parent);
    } else await st.openRepo(root);
  };

  const list = view === "list";
  const setView = (v: "cards" | "list") => setSettings((s) => ({ ...s, home: { ...s.home, view: v } }));
  const fold = (folder: string) =>
    setFolded((f) => {
      const n = new Set(f);
      if (!n.delete(folder)) n.add(folder);
      return n;
    });

  const typed = q.trim() !== "";
  // each with the name it shows: the one the owner gave it, else its folder's. Typing finds either
  const named = recent.map((r) => ({ ...r, shown: nameOf(recent, r.root, r.name) }));
  const hit = (r: (typeof named)[number]) => !typed || !!markMatch(r.shown, q) || !!markMatch(r.name, q);
  const shown = named.filter(hit);
  const shelves = shelvesOf(named);
  // the ring follows the cards as they stand on screen: shelf by shelf, folded shelves left out
  const ring = shelves.filter((s) => !folded.has(s.folder)).flatMap((s) => s.items.filter(hit));
  const current = typed && ring.length ? ring[((cur % ring.length) + ring.length) % ring.length] : null;
  const nowSec = Math.floor(Date.now() / 1000);

  /** a card's menu, the right-click one and the ⋯ one (home-menu-pages.mjs). gone: its folder is not on disk */
  const tileMenu = (root: string, f: Facts | null): MenuItem[] => {
    const fail = (what: string) => (e: unknown) => st.notify({ tone: "error", text: `Couldn't ${what}`, detail: errText(e) });
    const gone = f?.exists === false;
    const parent = f?.parent ?? null;
    return [
      ...(gone ? [] : [{ icon: "folder-open", label: "Open", kbd: "↩", onSelect: () => void open(root) }]),
      ...(parent ? [{ icon: "tree-structure", label: `Open ${nameOf(recent, parent, basename(parent) || parent)}`, onSelect: () => void showInSuperproject(root, parent) }] : []),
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
      const r = current ?? ring[0] ?? shown[0];
      if (r) void open(r.root);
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

  const card = (r: (typeof named)[number]) => {
    const f = facts(r.root);
    const op = f?.op ? OP[f.op] : undefined;
    const branch = f?.branch ?? (f?.detached ? `detached at ${f.detached}` : null);
    const menuUp = ctxOpen && menuFor === r.root;
    const days = activityDays(f?.activity ?? [], nowSec);
    const commits = days.reduce((a, b) => a + b, 0);
    const title = `${r.shown}${commits ? `, ${plural(commits, "commit")} in the last ${WEEKS} weeks${f?.submodules ? ", submodules included" : ""}` : ""}`;
    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the tile is a list item; its card button carries focus and the menu key, the context menu is a mouse shortcut
      <li
        key={r.root}
        className="hs-item"
        data-ctx="home"
        hidden={!hit(r) || undefined}
        onContextMenu={(e) => {
          setMenuFor(r.root);
          ctxAt(e, tileMenu(r.root, f));
        }}
      >
        <button
          type="button"
          className="hs-card"
          title={title}
          style={tint(colourOf(recent, r.root))}
          data-current={r === current ? "" : undefined}
          onClick={() => void open(r.root)}
          onKeyDown={(e) => {
            // the menu key, or Shift+F10: the menu opens under the card's ⋯
            if (e.key !== "ContextMenu" && !(e.shiftKey && e.key === "F10")) return;
            e.preventDefault();
            const more = e.currentTarget.parentElement?.querySelector<HTMLElement>(".hs-more");
            if (!more) return;
            setMenuFor(r.root);
            ctxBelow(more, tileMenu(r.root, f));
          }}
        >
          <span className={list ? "proj-tile proj-tile--sm" : "proj-tile"}>
            <Icon name={repoIcon({ sub: !!f?.parent, remote: f?.remote, holder: f?.submodules })} />
          </span>
          <span className="hs-name">
            <Name name={r.shown} q={q} />
          </span>
          {f && !f.exists ? (
            <span className="hs-branch">
              <span>Folder not found</span>
            </span>
          ) : (
            <span className="hs-branch">
              {branch && (
                <>
                  <Icon name="git-branch" />
                  <span>{branch}</span>
                </>
              )}
            </span>
          )}
          {op && (
            <span className="hs-op">
              <Icon name="git-merge" />
              {op}
            </span>
          )}
          {commits > 0 ? (
            // decoration: the count is in the card's title. Newest first, so today is the top right cell
            <span className="hs-cells hs-wash" aria-hidden="true">
              {[...days].reverse().map((n, i) => (
                <i key={i} data-l={activityLevel(n)} />
              ))}
            </span>
          ) : (
            // the list keeps the strip's room, so the rows line up
            list && <span className="hs-cells" aria-hidden="true" />
          )}
          <span className="hs-when">{r.at ? `Opened ${when(r.at)}` : ""}</span>
        </button>
        {/* beside the card, not in it: a button cannot sit inside the card's own button */}
        <button
          type="button"
          className="icon-btn hs-more"
          aria-label={`More for ${r.shown}`}
          title="More"
          aria-haspopup="menu"
          aria-expanded={menuUp || undefined}
          onClick={(e) => {
            setMenuFor(r.root);
            ctxBelow(e.currentTarget, tileMenu(r.root, f));
          }}
        >
          <Icon name="ellipsis" />
        </button>
      </li>
    );
  };

  return (
    <main className={`home hs hs--wash${list ? " hs--compact" : ""}`}>
      <div className="hs-col">
        <header className="hs-head">
          <h1 className="visually-hidden">Home</h1>
          <label className="hx-search">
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
          {/* biome-ignore lint/a11y/useSemanticElements: a segmented control; a fieldset would bring a border, padding and min-width the .seg CSS does not reset */}
          <span className="seg" role="group" aria-label="Show as">
            <button type="button" aria-pressed={!list} onClick={() => setView("cards")}>
              <Icon name="columns-2" />
              Cards
            </button>
            <button type="button" aria-pressed={list} onClick={() => setView("list")}>
              <Icon name="rows-3" />
              List
            </button>
          </span>
          {openFolder}
        </header>
        {shelves.map((s, i) => {
          // a shelf with no match goes while searching
          if (typed && !s.items.some(hit)) return null;
          const shut = folded.has(s.folder);
          return (
            <section key={s.folder} className="hs-shelf" aria-labelledby={`hs-s${i}`}>
              <h2 className="hs-shelf-h" id={`hs-s${i}`}>
                <button type="button" className="hs-fold" aria-expanded={!shut} aria-controls={`hs-i${i}`} onClick={() => fold(s.folder)}>
                  <Icon name="chevron-down" className="hs-caret" />
                  <span className="hs-shelf-mark">
                    <Icon name="folder" />
                  </span>
                  <span className="hs-shelf-name">{tilde(s.folder)}</span>
                  <span className="hs-shelf-n">{s.items.length}</span>
                </button>
              </h2>
              <ul className="hs-items" id={`hs-i${i}`} hidden={shut || undefined}>
                {s.items.map(card)}
              </ul>
            </section>
          );
        })}
        {typed && !shown.length && (
          <p className="hx-none">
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
