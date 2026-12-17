import "./SubmodulesPane.css";
import { Fragment, useEffect, useState, type MouseEvent } from "react";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import { SUB_GROUPS, isBroken, subGroup, subRoot, type SubGroup } from "../store/submodules";
import type { Change, Commit, Submodule } from "../types";
import { api, errText } from "../lib/api";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { full, iso, when } from "../lib/time";
import { StatusLetter, plural, type Letter } from "./CommitInfo";
import { Ask } from "./Ask";
import { Icon } from "./Icon";
import { RepoBar } from "./RepoBar";
import { SplitButton } from "./SplitButton";

// ---------- Submodules ----------
// The superproject's submodules in the sidebar, by what needs doing (To fix, New, Moved, At the recorded commit), and
// the picked one in the work area: what it has checked out against what the superproject records, the commits in
// between, and Record. Preview: .hallmark/preview/submodules.html (pages.mjs submodules()).

const short = (h: string | null | undefined) => (h ?? "").slice(0, 7);
const GROUP_LABEL: Record<SubGroup, string> = { fix: "To fix", new: "New", moved: "Moved", ok: "At the recorded commit" };

/** the row's second line: why it sits in its group */
function why(x: Submodule): string {
  const branch = x.branch ?? (x.head ? `detached at ${short(x.head)}` : "");
  if (x.state === "uninit") return "not set up";
  if (x.state === "missing") return "recorded, but its folder is gone";
  if (x.state === "conflict") return "recorded differently on each side of the merge";
  if (x.state === "new") return `added, not committed, ${branch}`;
  if (x.state === "ok") return branch;
  const n = x.ahead ? `${x.ahead} newer` : x.behind ? `${x.behind} older` : "moved";
  return branch ? `${n}, ${branch}` : n;
}

/** edits, not pushed, not pulled, and "local" for a branch not on its origin */
function Badges({ x }: { x: Submodule }) {
  return (
    <span className="ab num">
      {x.dirty > 0 && (
        <span title={`${plural(x.dirty, "file")} edited inside`}>
          <Icon name="file-pen-line" />
          {x.dirty}
        </span>
      )}
      {x.unpushed > 0 && (
        <span title={`${plural(x.unpushed, "commit")} not on its origin`}>
          <Icon name="arrow-up" />
          {x.unpushed}
        </span>
      )}
      {x.behind_upstream > 0 && (
        <span title={`${plural(x.behind_upstream, "commit")} on its origin, not pulled`}>
          <Icon name="arrow-down" />
          {x.behind_upstream}
        </span>
      )}
      {!x.upstream && x.branch && (
        <span className="ab-note" title="This branch is not on its origin">
          local
        </span>
      )}
    </span>
  );
}

/** a git status pair as the letter the preview sets */
const letterOfChange = (c: Change): Letter => {
  if (c.kind === "untracked" || c.x === "?") return "N";
  if (c.kind === "conflict") return "U";
  const l = (c.x.trim() || c.y.trim())[0];
  return l === "A" || l === "D" || l === "R" ? l : "M";
};

export function SubmodulesPane({ root }: { root: string }) {
  const repo = useStore((s) => s.repos[root]);
  const warnUnpushed = useStore((s) => s.settings.submodules.warnUnpushed);
  const st = useStore.getState();
  const [q, setQ] = useState("");
  // the record waiting on the not-pushed warning
  const [asking, setAsking] = useState<Submodule[] | null>(null);

  const subs = repo?.submodules ?? null;
  useEffect(() => {
    if (repo && subs === null) void useStore.getState().loadSubmodules(root);
  }, [root, repo, subs]);

  const list = subs ?? [];
  const picked = repo?.submodulesView.selected ?? null;
  const sel = list.find((x) => x.path === picked) ?? list.find((x) => x.state === "moved") ?? list[0] ?? null;
  const pick = (path: string) => st.selectSubmodule(root, path);

  if (!repo) return null;
  const name = repo.name;
  const open = (x: Submodule) => void st.openRepo(subRoot(root, x.path), root);
  // Record goes ahead, or asks first when Settings says to and some commits are only on this Mac
  const record = (xs: Submodule[]) => {
    if (warnUnpushed && xs.some((x) => x.unpushed > 0)) setAsking(xs);
    else void st.recordSubmodules(root, xs.map((x) => x.path));
  };
  const moved = list.filter((x) => x.state === "moved" || x.state === "new");
  const healthy = list.filter((x) => !isBroken(x));

  const subItems = (x: Submodule): MenuItem[] => {
    const broken = isBroken(x);
    const isMoved = x.state === "moved";
    const out: MenuItem[] = [];
    if (!broken) out.push({ icon: "external-link", label: "Open as its own repository", onSelect: () => open(x) });
    if (isMoved) {
      out.push({ icon: "check", label: "Record the checked-out commit", onSelect: () => record([x]) });
      out.push({ icon: "undo-2", label: "Check out the recorded commit", onSelect: () => void st.updateSubmodules(root, [x.path]) });
    }
    out.push("-");
    if (!broken) {
      out.push({ icon: "cloud-download", label: "Fetch", onSelect: () => void st.syncSubmodules(root, [x.path], "fetch") });
      out.push({ icon: "arrow-down", label: "Pull its branch", disabled: !x.branch, onSelect: () => void st.syncSubmodules(root, [x.path], "pull") });
      out.push({ icon: "arrow-up", label: "Push its branch", disabled: !x.branch, onSelect: () => void st.syncSubmodules(root, [x.path], "push") });
    } else if (x.state === "uninit" || x.state === "missing") {
      out.push({ icon: "download", label: "Set it up (clone it)", onSelect: () => void st.updateSubmodules(root, [x.path]) });
    }
    out.push("-");
    out.push({ icon: "copy", label: "Copy path", onSelect: () => copyText(x.path) });
    if (!broken) out.push({ icon: "folder-open", label: "Show in Finder", onSelect: () => void api.reveal(root, x.path).catch((e) => st.notify({ tone: "error", text: "Couldn't show it in Finder", detail: errText(e) })) });
    return out;
  };
  const groupItems = (xs: Submodule[]): MenuItem[] => {
    const ok = xs.filter((x) => !isBroken(x));
    const paths = ok.map((x) => x.path);
    const rec = xs.filter((x) => x.state === "moved" || x.state === "new");
    const back = xs.filter((x) => x.state !== "ok" && x.state !== "new" && x.state !== "conflict");
    return [
      { icon: "cloud-download", label: "Fetch these", disabled: !paths.length, onSelect: () => void st.syncSubmodules(root, paths, "fetch") },
      { icon: "arrow-down", label: "Pull these", disabled: !ok.some((x) => x.branch), onSelect: () => void st.syncSubmodules(root, ok.filter((x) => x.branch).map((x) => x.path), "pull") },
      "-",
      { icon: "check", label: "Record what these have checked out", disabled: !rec.length, onSelect: () => record(rec) },
      { icon: "undo-2", label: "Check out what is recorded for these", disabled: !back.length, onSelect: () => void st.updateSubmodules(root, back.map((x) => x.path)) },
    ];
  };
  const allItems: MenuItem[] = [
    { icon: "undo-2", label: "Check out every recorded commit", disabled: !list.length, onSelect: () => void st.updateSubmodules(root, list.filter((x) => x.state !== "new" && x.state !== "conflict").map((x) => x.path)) },
    { icon: "cloud-download", label: "Fetch every submodule", disabled: !healthy.length, onSelect: () => void st.syncSubmodules(root, healthy.map((x) => x.path), "fetch") },
    { icon: "arrow-down", label: "Pull every branch", disabled: !healthy.some((x) => x.branch), onSelect: () => void st.syncSubmodules(root, healthy.filter((x) => x.branch).map((x) => x.path), "pull") },
    "-",
    { icon: "check", label: "Record every checked-out commit", disabled: !moved.length, onSelect: () => record(moved) },
  ];

  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = list.filter((x) => words.every((w) => `${x.path} ${x.branch ?? ""}`.toLowerCase().includes(w)));
  const nMoved = list.filter((x) => x.state === "moved").length;
  const nEdited = list.filter((x) => x.dirty > 0).length;
  const nFix = list.filter(isBroken).length;

  const row = (x: Submodule) => {
    const broken = isBroken(x);
    const menu = (e: MouseEvent) => ctxAt(e, subItems(x));
    const w = why(x);
    return (
      // biome-ignore lint/a11y/useSemanticElements: the rows share the .row div styles with the other panes; an li would bring list styling
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a listitem; its button child carries focus and keys, the context menu is a mouse shortcut
      <div
        key={x.path}
        className="row commit"
        role="listitem"
        data-key={x.path}
        data-broken={broken || undefined}
        data-moved={x.state === "moved" || x.state === "new" || undefined}
        aria-current={x.path === sel?.path ? "page" : undefined}
        onContextMenu={menu}
      >
        <button type="button" className="row-main" onClick={() => pick(x.path)} onDoubleClick={() => !broken && open(x)}>
          <span className="c-text">
            <span className="name">{x.path}</span>
            <span className="c-who" title={w}>
              {w}
            </span>
          </span>
          <span className="c-end">
            {broken ? (
              <span className="sub-flag">
                <Icon name="circle-alert" />
                <span className="visually-hidden">Needs a fix</span>
              </span>
            ) : (
              <Badges x={x} />
            )}
          </span>
        </button>
        <button type="button" className="icon-btn row-more" aria-label={`More for ${x.path}`} aria-haspopup="menu" title="More, or right-click the row" onClick={(e) => ctxBelow(e.currentTarget, subItems(x))}>
          <Icon name="ellipsis" />
        </button>
      </div>
    );
  };

  const sidebar = (
    <aside className="sidebar">
      <RepoBar root={root} />
      <div className="side-head">
        <h2>Submodules</h2>
        <span className="side-acts">
          <button type="button" className="icon-btn" title="Read the submodules again (⌘R)" aria-label="Read the submodules again" onClick={() => void st.loadSubmodules(root)}>
            <Icon name="refresh-cw" />
          </button>
          <button type="button" className="btn btn--quiet side-btn" aria-haspopup="menu" disabled={!list.length} onClick={(e) => ctxBelow(e.currentTarget, allItems)}>
            <Icon name="tree-structure" />
            All {list.length}
            <Icon name="chevron-down" />
          </button>
        </span>
      </div>
      <div className="side-tools">
        <div className="search">
          <Icon name="search" />
          <input className="field" placeholder="Find a submodule" aria-label="Find a submodule" value={q} spellCheck={false} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {list.length > 0 && (
        <p className="side-sum">
          {nMoved} moved past their recorded commit, {nEdited} with edits inside, {nFix} to fix.
        </p>
      )}
      {/* biome-ignore lint/a11y/useSemanticElements: the tree shares the .tree div styles with the other panes; a ul would bring list styling */}
      <div className="tree" role="list">
        {SUB_GROUPS.map((g) => {
          const xs = shown.filter((x) => subGroup(x) === g);
          if (!xs.length) return null;
          return (
            <Fragment key={g}>
              {/* biome-ignore lint/a11y/noStaticElementInteractions: a group heading; its context menu is a mouse shortcut, the same actions sit on each row */}
              {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: as above, the heading's context menu is a mouse shortcut */}
              <div className="row group" onContextMenu={(e) => ctxAt(e, groupItems(xs))}>
                <span className="group-name">{GROUP_LABEL[g]}</span>
                <span className="count">{xs.length}</span>
              </div>
              {xs.map(row)}
            </Fragment>
          );
        })}
        {subs === null && (
          <div className="empty">
            <span className="spinner" />
          </div>
        )}
        {subs !== null && !list.length && (
          <div className="empty">
            <strong>No submodules</strong>
            <span>{name} records no other repositories.</span>
          </div>
        )}
        {list.length > 0 && !shown.length && (
          <div className="empty">
            <strong>No submodule matches</strong>
          </div>
        )}
      </div>
    </aside>
  );

  const ask = asking && (
    <RecordAsk
      name={name}
      subs={asking}
      onGo={() => {
        const paths = asking.map((x) => x.path);
        setAsking(null);
        void st.recordSubmodules(root, paths);
      }}
      onClose={() => setAsking(null)}
    />
  );

  return (
    <>
      {sidebar}
      <main className="work">
        {sel ? (
          <SubDetail key={sel.path} root={root} name={name} x={sel} warnUnpushed={warnUnpushed} onRecord={() => record([sel])} onOpen={() => open(sel)} />
        ) : (
          <div className="empty">
            {list.length ? (
              <>
                <strong>No submodule picked</strong>
                <span>Pick one on the left to see what it has checked out.</span>
              </>
            ) : (
              <strong>No submodules</strong>
            )}
          </div>
        )}
      </main>
      {ask}
    </>
  );
}

/** the not-pushed warning before Record (Settings › Submodules › Warn before recording a commit that is not pushed) */
function RecordAsk({ name, subs, onGo, onClose }: { name: string; subs: Submodule[]; onGo: () => void; onClose: () => void }) {
  const out = subs.filter((x) => x.unpushed > 0);
  const one = subs.length === 1 ? subs[0] : null;
  return (
    <Ask
      tone="warn"
      icon="triangle-alert"
      title={one ? `Record ${short(one.head)} in ${name}?` : `Record ${plural(subs.length, "submodule")} in ${name}?`}
      sub={`It goes in ${name}'s next commit.`}
      rows={out.map((x) => ({
        icon: "triangle-alert" as const,
        text: `${x.path}: ${plural(x.unpushed, "commit")} only exist on your machine. Push ${x.branch ?? "its branch"} first, or nobody else can check out ${name}`,
        tone: "warn",
      }))}
      cancel="Not now"
      go="Record anyway"
      goIcon="check"
      onGo={onGo}
      onClose={onClose}
    />
  );
}

type Between = { commits: Commit[] | null; error: string | null };

/** The picked submodule: its line (Record, Open as repository), recorded against checked out, and the commits between */
function SubDetail({ root, name, x, warnUnpushed, onRecord, onOpen }: { root: string; name: string; x: Submodule; warnUnpushed: boolean; onRecord: () => void; onOpen: () => void }) {
  const st = useStore.getState();
  const sr = subRoot(root, x.path);
  const broken = isBroken(x);
  const head = short(x.head);
  const rec = short(x.recorded);
  const [tab, setTab] = useState<"newer" | "edits">("newer");
  const [between, setBetween] = useState<Between>({ commits: null, error: null });
  const [edits, setEdits] = useState<Change[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  // the commits at the checked-out one that the recorded one lacks: lineage names them, the log carries their lines
  useEffect(() => {
    let live = true;
    setBetween({ commits: null, error: null });
    if (broken || !x.head || !x.recorded || x.head === x.recorded) {
      setBetween({ commits: [], error: null });
      return;
    }
    Promise.all([api.lineage(sr, x.head, x.recorded), api.log(sr, Math.max(200, x.ahead + 50))]).then(
      ([lin, log]) => {
        if (!live) return;
        const want = new Set(lin.ahead.map((h) => short(h)));
        setBetween({ commits: log.filter((c) => want.has(short(c.hash))), error: null });
      },
      (e) => live && setBetween({ commits: [], error: errText(e) }),
    );
    return () => {
      live = false;
    };
  }, [sr, x.head, x.recorded, x.ahead, broken]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: x.dirty is not read; a change in it (a refresh) reads the edits again
  useEffect(() => {
    if (tab !== "edits" || broken) return;
    let live = true;
    api.snapshot(sr).then(
      (s) => live && setEdits(s.changes),
      (e) => {
        if (!live) return;
        setEdits([]);
        useStore.getState().notify({ tone: "error", text: `Couldn't read the edits in ${x.path}`, detail: errText(e) });
      },
    );
    return () => {
      live = false;
    };
    // the dirty count changing (a refresh) reads the edits again
  }, [tab, sr, broken, x.dirty, x.path]);

  const canRecord = x.state === "moved" || x.state === "new";
  const branch = x.branch ?? "its branch";
  const more: MenuItem[] = broken
    ? [{ icon: "download", label: "Set it up (clone it)", disabled: x.state === "conflict", onSelect: () => void st.updateSubmodules(root, [x.path]) }]
    : [
        { icon: "undo-2", label: `Check out the recorded commit, ${rec}`, disabled: !x.recorded || x.state === "ok", onSelect: () => void st.updateSubmodules(root, [x.path]) },
        { icon: "cloud-download", label: "Fetch", onSelect: () => void st.syncSubmodules(root, [x.path], "fetch") },
        { icon: "arrow-down", label: `Pull ${branch}`, disabled: !x.branch, onSelect: () => void st.syncSubmodules(root, [x.path], "pull") },
        { icon: "arrow-up", label: `Push ${branch}`, disabled: !x.branch, onSelect: () => void st.syncSubmodules(root, [x.path], "push") },
      ];
  const commitItems = (c: Commit): MenuItem[] => [
    { icon: "copy", label: "Copy hash", onSelect: () => copyText(c.hash) },
    { icon: "copy", label: "Copy message", onSelect: () => copyText(c.subject) },
    "-",
    {
      icon: "external-link",
      label: "Show in the submodule's history",
      onSelect: async () => {
        await st.openRepo(sr, root);
        const r = useStore.getState().repos[sr];
        if (r) {
          useStore.getState().setView(sr, "history");
          useStore.getState().patchRepo(sr, (s) => ({ history: { ...s.history, selected: c.hash } }));
        }
      },
    },
  ];
  const commits = between.commits;
  const newer = x.ahead;

  return (
    <>
      <div className="request-line">
        <div className="url-field commit-field">
          <span className="cf-subj">{x.path}</span>
          {x.branch && (
            <span className="cf-branch">
              <Icon name="git-branch" />
              {x.branch}
            </span>
          )}
          {head && <span className="cf-hash num">{head}</span>}
        </div>
        <SplitButton
          primary
          disabled={!canRecord}
          tailDisabled={false}
          label="More for this submodule"
          title={canRecord ? `Point ${name} at ${head}. It goes in ${name}'s next commit.` : x.state === "ok" ? `${name} already records ${head}` : "Nothing checked out to record"}
          items={more}
          onClick={onRecord}
        >
          <Icon name="check" />
          {head ? `Record ${head}` : "Record"}
        </SplitButton>
        <button type="button" className="btn" title="Opens in a new tab, with its own Changes, History and Branches" disabled={broken} onClick={onOpen}>
          <Icon name="external-link" />
          Open as repository
        </button>
      </div>
      <div className="req-title">
        <span className="name name--static">{x.recorded ? `Recorded ${rec}` : "Not recorded yet"}</span>
        <span className="path">
          {broken ? why(x) : x.state === "ok" ? `checked out ${head}, the same` : newer ? `checked out ${head}, ${plural(newer, "commit")} newer` : x.behind ? `checked out ${head}, ${plural(x.behind, "commit")} older` : `checked out ${head}`}
        </span>
        {warnUnpushed && x.unpushed > 0 && (
          <span className="rt-end rt-warn">
            <Icon name="triangle-alert" />
            <span>{x.unpushed} not on its origin yet</span>
            {x.branch && (
              <button type="button" className="link" onClick={() => void st.syncSubmodules(root, [x.path], "push")}>
                Push {x.branch}
              </button>
            )}
          </span>
        )}
      </div>
      <div className="subtabs">
        <button type="button" className="subtab" aria-pressed={tab === "newer"} onClick={() => setTab("newer")}>
          Newer than recorded
          {commits !== null && commits.length > 0 && <span className="n">{commits.length}</span>}
        </button>
        <button type="button" className="subtab" aria-pressed={tab === "edits"} onClick={() => setTab("edits")}>
          Edits inside
          {x.dirty > 0 && <span className="n">{x.dirty}</span>}
        </button>
      </div>
      <div className="section">
        {tab === "newer" ? (
          between.error ? (
            <div className="error-box">
              <span className="msg">{between.error}</span>
            </div>
          ) : commits === null ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : commits.length === 0 ? (
            <div className="empty">
              <strong>Nothing newer than {rec || "the recorded commit"}</strong>
            </div>
          ) : (
            <div className="grid-box">
              <table className="grid">
                <thead>
                  <tr>
                    <th scope="col">Commit</th>
                    <th scope="col">Message</th>
                    <th scope="col">Author</th>
                    <th scope="col" className="r">
                      When
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {commits.map((c, i) => (
                    <tr key={c.hash} aria-selected={(picked ?? commits[0].hash) === c.hash} onClick={() => setPicked(c.hash)} onContextMenu={(e) => ctxAt(e, commitItems(c))}>
                      <td className="num mono">
                        {i < x.unpushed && (
                          <span className="c-out" title="Not on its origin yet">
                            <Icon name="arrow-up" />
                            <span className="visually-hidden">Not pushed</span>
                          </span>
                        )}
                        {short(c.hash)}
                      </td>
                      <td>{c.subject}</td>
                      <td>{c.author}</td>
                      <td className="r num">
                        <time dateTime={iso(c.time)} title={full(c.time)}>
                          {when(c.time)}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : edits === null ? (
          <div className="empty">
            <span className="spinner" />
          </div>
        ) : edits.length === 0 ? (
          <div className="empty">
            <strong>No edits inside</strong>
          </div>
        ) : (
          <div className="grid-box">
            <table className="grid">
              <thead>
                <tr>
                  <th scope="col">File</th>
                </tr>
              </thead>
              <tbody>
                {edits.map((c) => (
                  <tr key={c.path}>
                    <td className="sub-edit">
                      <StatusLetter l={letterOfChange(c)} />
                      {c.path}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canRecord && (
          <>
            <h3 className="sec-h">What recording does</h3>
            <ul className="forecast">
              <li>
                <Icon name="tree-structure" />
                <span>
                  {name}'s next commit points {x.path} at {head}
                  {x.recorded ? `, not ${rec}` : ""}
                </span>
              </li>
              {x.unpushed > 0 && (
                <li data-tone="warn">
                  <Icon name="triangle-alert" />
                  <span>
                    {plural(x.unpushed, "commit")} only exist on your machine. Push {branch} first, or nobody else can check out {name}
                  </span>
                </li>
              )}
              {x.dirty > 0 && (
                <li>
                  <Icon name="file-pen-line" />
                  <span>
                    The {plural(x.dirty, "edited file")} inside stay as they are. They are not part of {head}
                  </span>
                </li>
              )}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
