import "./Home.css";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { keyLabel } from "../lib/platform";
import { when } from "../lib/time";
import { useStore } from "../store";
import type { Commit, Snapshot } from "../types";
import { Icon } from "./Icon";
import { projStyle } from "./Strip";

/** how many commits "Latest on" lists */
const LATEST = 6;

type Facts = { snap: Snapshot; log: Commit[] };

/** Home: the repositories opened before, as cards (branch, changed files, commits to push, the last commit), a card to
 *  add one, and the latest commits of the one opened last. An open tab's facts come from its state; the others are
 *  read once as Home shows. */
export function Home() {
  const recent = useStore((s) => s.workspace.recent);
  const repos = useStore((s) => s.repos);
  const st = useStore.getState();
  const [read, setRead] = useState<Record<string, Facts | null>>({});

  // biome-ignore lint/correctness/useExhaustiveDependencies: each repository is read once; `read` only grows
  useEffect(() => {
    let live = true;
    for (const r of recent) {
      if (r.root in read || useStore.getState().repos[r.root]?.snap) continue;
      Promise.all([api.snapshot(r.root), api.log(r.root, LATEST).catch(() => [] as Commit[])]).then(
        ([snap, log]) => live && setRead((m) => ({ ...m, [r.root]: { snap, log } })),
        // a folder moved or deleted since: its card keeps the name and path only
        () => live && setRead((m) => ({ ...m, [r.root]: null })),
      );
    }
    return () => {
      live = false;
    };
  }, [recent]);

  const facts = (root: string): Facts | null => {
    const open = repos[root];
    if (open?.snap) return { snap: open.snap, log: open.log };
    return read[root] ?? null;
  };
  const first = recent[0] ? facts(recent[0].root) : null;

  return (
    <main className="home">
      <div className="home-inner">
        <header className="home-head">
          <div>
            <h1>Repositories</h1>
            <p className="muted">Open a folder with a .git folder inside.</p>
          </div>
          <div className="home-actions">
            <button type="button" className="btn btn--primary" onClick={() => void st.openFolder()}>
              <Icon name="folder-open" />
              Open folder<kbd>{keyLabel("⌘O")}</kbd>
            </button>
          </div>
        </header>
        <section aria-labelledby="open-h">
          <h2 id="open-h">Opened before</h2>
          <div className="projects">
            {recent.map((r) => {
              const f = facts(r.root);
              const head = f?.snap.head;
              const last = f?.log[0];
              return (
                <div key={r.root} className="project-card">
                  <button type="button" className="project-open" aria-label={`Open ${r.name}`} title={r.root} onClick={() => void st.openRepo(r.root)} />
                  <span className="proj-tile" style={projStyle(r.root)}>
                    <Icon name="folder-git-2" />
                  </span>
                  <span className="proj-name">{r.name}</span>
                  <span className="proj-cols">{r.root}</span>
                  {head && (
                    <dl className="proj-facts">
                      <div>
                        <dt>Branch</dt>
                        <dd>{head.branch ?? head.hash?.slice(0, 7) ?? ""}</dd>
                      </div>
                      <div>
                        <dt>Changed</dt>
                        <dd>{f.snap.changes.length}</dd>
                      </div>
                      <div>
                        <dt>To push</dt>
                        <dd>{head.ahead}</dd>
                      </div>
                    </dl>
                  )}
                  {last && (
                    <span className="proj-when">
                      Last commit {when(last.time)}, {last.author}
                    </span>
                  )}
                </div>
              );
            })}
            <button type="button" className="project-card project-card--new" onClick={() => void st.openFolder()}>
              <Icon name="plus" />
              Add a repository
            </button>
          </div>
        </section>
        {first && first.log.length > 0 && (
          <section className="panel-box" aria-labelledby="rc-h">
            <h2 id="rc-h">Latest on {first.snap.head.branch ?? recent[0].name}</h2>
            <table className="recent">
              <thead>
                <tr>
                  <th scope="col">Commit</th>
                  <th scope="col">Message</th>
                  <th scope="col">Author</th>
                  <th scope="col" className="when">
                    When
                  </th>
                </tr>
              </thead>
              <tbody>
                {first.log.slice(0, LATEST).map((c) => (
                  <tr key={c.hash}>
                    <td className="num mono">{c.hash.slice(0, 7)}</td>
                    <td className="url">{c.subject}</td>
                    <td>{c.author}</td>
                    <td className="when num">{when(c.time)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </main>
  );
}
