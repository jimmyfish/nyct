import "./Home.css";
import { type CSSProperties, type KeyboardEvent, useEffect, useState } from "react";
import { api } from "../lib/api";
import { findRepos, markMatch } from "../lib/homeFind";
import { keyLabel, tilde } from "../lib/platform";
import { useStore } from "../store";
import type { HomeHead } from "../types";
import { Icon } from "./Icon";
import { projStyle } from "./Strip";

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
 *  under way. A repository open in a tab shows its live state instead. Type to find one by name, arrows move the ring,
 *  Enter opens the ringed tile (or the first), Esc clears. */
export function Home() {
  const recent = useStore((s) => s.workspace.recent);
  const repos = useStore((s) => s.repos);
  const st = useStore.getState();
  const [heads, setHeads] = useState<Record<string, HomeHead>>({});
  const [q, setQ] = useState("");
  const [cur, setCur] = useState(0);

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
    };
  };

  const typed = q.trim() !== "";
  const shown = findRepos(recent, q);
  const current = typed && shown.length ? shown[((cur % shown.length) + shown.length) % shown.length] : null;

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      if (typed) setCur((c) => c + 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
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
            return (
              <li key={r.root}>
                <button type="button" className="hl-tile" style={projStyle(r.root)} data-current={r === current ? "" : undefined} onClick={() => void st.openRepo(r.root)}>
                  <span className="hl-top">
                    <span className="proj-tile">
                      <Icon name={f?.submodules ? "layers" : "folder-git-2"} />
                    </span>
                    {op && (
                      <span className="hl-op">
                        <Icon name="git-merge" />
                        {op}
                      </span>
                    )}
                  </span>
                  <span className="hl-name">
                    <Name name={r.name} q={q} />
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
    </main>
  );
}
