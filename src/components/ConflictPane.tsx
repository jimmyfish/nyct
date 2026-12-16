import "./ConflictPane.css";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { api, errText } from "../lib/api";
import { extOf, highlight } from "../lib/highlight";
import { Ask } from "./Ask";
import { CommitLine } from "./CommitLine";
import { St } from "./DiffView";
import { Icon } from "./Icon";
import { RepoBar } from "./RepoBar";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");

/** the words for each kind of operation that can stop on a conflict */
const WORDS: Record<string, { mode: string; doing: string; finish: string; next: string; noun: string }> = {
  merge: { mode: "Merge", doing: "Merging", finish: "Commit merge", next: "commit the merge", noun: "merge" },
  rebase: { mode: "Rebase", doing: "Rebasing", finish: "Continue rebase", next: "continue the rebase", noun: "rebase" },
  "cherry-pick": { mode: "Cherry-pick", doing: "Cherry-picking", finish: "Finish cherry-pick", next: "finish the cherry-pick", noun: "cherry-pick" },
  revert: { mode: "Revert", doing: "Reverting", finish: "Finish revert", next: "finish the revert", noun: "revert" },
};

/** One conflicted file, split where the two sides part: the lines both share at the top and bottom, and each side's
 *  own lines in between. */
function split(ours: string, theirs: string) {
  const a = ours.split("\n");
  const b = theirs.split("\n");
  let top = 0;
  while (top < a.length && top < b.length && a[top] === b[top]) top++;
  let end = 0;
  while (end < a.length - top && end < b.length - top && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  return {
    before: a.slice(0, top),
    mine: a.slice(top, a.length - end),
    theirs: b.slice(top, b.length - end),
    after: a.slice(a.length - end),
  };
}

/** The conflict screen: the files to decide in the sidebar, the selected one's two sides with Keep yours and Keep
 *  theirs, a Result tab to edit the outcome by hand (it starts as both sides, yours first), and the commit line locked
 *  to the operation's own message, finishing it once nothing is left to decide. */
export function ConflictPane({ root }: { root: string }) {
  const snap = useStore((s) => s.repos[root]?.snap ?? null);
  const tabSize = useStore((s) => s.settings.diff.tabWidth);
  const st = useStore.getState();
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<"both" | "result">("both");
  const [got, setGot] = useState<{ path: string; ours: string; theirs: string; error: string } | null>(null);
  const [text, setText] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);

  const conflicts = (snap?.changes ?? []).filter((c) => c.kind === "conflict");
  const path = conflicts.find((c) => c.path === sel)?.path ?? conflicts[0]?.path ?? null;

  useEffect(() => {
    setText(null);
    if (!path) return;
    let live = true;
    api
      .conflictSides(root, path)
      .then(([, ours, theirs]) => live && setGot({ path, ours, theirs, error: "" }))
      .catch((e) => live && setGot({ path, ours: "", theirs: "", error: errText(e) }));
    return () => {
      live = false;
    };
  }, [root, path]);

  const parts = useMemo(() => (got && got.path === path && !got.error ? split(got.ours, got.theirs) : null), [got, path]);
  if (!snap) return null;

  const op = snap.op ?? "merge";
  const w = WORDS[op] ?? { mode: op, doing: op, finish: "Continue", next: "continue", noun: op };
  const rebase = op === "rebase";
  const msg = (snap.op_message ?? "").split("\n")[0];
  const theirsName = op === "merge" ? (msg.match(/Merge (?:branch|remote-tracking branch) '([^']+)'/)?.[1] ?? "the other branch") : rebase ? "the commits you replay" : "the incoming commit";
  const oursName = snap.head.branch ?? (rebase ? "the branch underneath" : (snap.head.hash ?? "").slice(0, 7));
  const n = conflicts.length;
  // in a rebase git's "ours" is the branch being rebased onto and "theirs" your own commit, so the sides swap
  const yours = rebase ? "theirs" : "ours";
  const others = rebase ? "ours" : "theirs";

  const both = parts ? [...parts.before, ...parts.mine, ...parts.theirs, ...parts.after].join("\n") : "";
  const ext = path ? extOf(path) : "";
  const start = (parts?.before.length ?? 0) + 1;

  const markResolved = () => {
    if (!path) return;
    if (tab === "result") void st.resolveConflictText(root, path, text ?? both);
    else void st.resolveConflict(root, path, "mark");
  };

  const side = (who: "mine" | "theirs") => {
    if (!parts || !path) return null;
    const lines = who === "mine" ? parts.mine : parts.theirs;
    const other = new Set((who === "mine" ? parts.theirs : parts.mine).map((t) => t.trim()));
    const only = lines.filter((t) => !other.has(t.trim())).length;
    const keep = who === "mine" ? "Keep yours" : "Keep theirs";
    return (
      <section className="side" aria-labelledby={`side-${who}`}>
        <header className="side-bar">
          <div className="sb-title">
            <h3 id={`side-${who}`}>{who === "mine" ? "Yours" : "Theirs"}</h3>
            <span>
              {who === "mine" ? oursName : theirsName}, {plural(only, "line")} only here
            </span>
          </div>
          <button type="button" className="btn" onClick={() => void st.resolveConflict(root, path, who === "mine" ? yours : others)}>
            <Icon name="check" />
            {keep}
            {lines.length > 0 && (
              <span className="btn-sub num">
                lines {start} to {start + lines.length - 1}
              </span>
            )}
          </button>
        </header>
        {/* biome-ignore lint/a11y/useSemanticElements: the scroller is a plain div; it keeps role=region only so its label is announced */}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the diff scroller must take focus so keyboard users can scroll it (axe scrollable-region-focusable) */}
        <div className="diff-scroll" role="region" tabIndex={0} aria-label={who === "mine" ? "Your lines" : "Their lines"}>
          <table className="diff diff--plain">
            <colgroup>
              <col className="col-no" />
              <col />
            </colgroup>
            <tbody>
              {lines.map((t, i) => {
                const mark = !other.has(t.trim());
                return (
                  <tr key={i} className={mark ? "ln-only" : undefined}>
                    <td className="no">{start + i}</td>
                    <td className="dc">
                      <span className="sign" aria-hidden="true">
                        {mark ? "•" : " "}
                      </span>
                      {t ? highlight(t, ext) : " "}
                      {mark && <span className="visually-hidden"> (only in {who === "mine" ? "yours" : "theirs"})</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  const sidebar = (
    <aside className="sidebar">
      <RepoBar root={root} />
      <div className="side-head">
        <h2>Changes</h2>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: the tree is a styled stack of div rows (group header, files); a <ul> would bring list styling and invalid children */}
      <div className="tree" role="list">
        <div className="row group">
          <span className="group-name">To decide</span>
          <span className="count">{plural(n, "file")}</span>
        </div>
        {conflicts.map((c) => (
          // biome-ignore lint/a11y/useSemanticElements: the row sits in a div-based role=list tree beside a group header row; an <li> would bring list styling
          <div key={c.path} className="row file" role="listitem" aria-current={c.path === path ? "page" : undefined}>
            <button type="button" className="row-main" onClick={() => setSel(c.path)}>
              <St l="U" />
              <span className="name">{baseOf(c.path)}</span>
              <span className="row-dir">{dirOf(c.path)}</span>
            </button>
          </div>
        ))}
      </div>
      <div className="side-foot side-foot--merge">
        <Icon name="git-merge" />
        <span>
          {w.doing} <b>{theirsName}</b>
        </span>
        <button type="button" className="link link--danger" onClick={() => setAsking(true)}>
          Cancel {w.noun}
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {sidebar}
      <main className="work">
        <div className="req-title">
          <span className="name name--static">
            {w.doing} {theirsName}
          </span>
          <span className="path">into {oursName}</span>
          <span className={`rt-end${n ? " rt-warn" : ""}`}>
            <Icon name={n ? "triangle-alert" : "circle-check"} />
            <span>{n ? `Decide ${plural(n, "file")}, then ${w.next}.` : `Every conflict is resolved. ${w.finish} to finish.`}</span>
          </span>
        </div>
        {path ? (
          <>
            <div className="subtabs">
              <button type="button" className="subtab" aria-pressed={tab === "both"} onClick={() => setTab("both")}>
                Both sides
              </button>
              <button type="button" className="subtab" aria-pressed={tab === "result"} onClick={() => setTab("result")}>
                Result
              </button>
              <span className="push sub-tools">
                <button type="button" className="btn" onClick={() => void api.openFile(root, path, start).catch((e) => st.notify({ tone: "error", text: "The editor didn't open", detail: errText(e) }))}>
                  <Icon name="external-link" />
                  Open in editor
                </button>
                <button type="button" className="btn" onClick={markResolved}>
                  <Icon name="circle-check" />
                  Mark resolved
                </button>
              </span>
            </div>
            <div className="section">
              <div className="file-head">
                <St l="U" />
                <span className="fh-path">
                  {dirOf(path) && <span className="muted">{dirOf(path)}/</span>}
                  <strong>{baseOf(path)}</strong>
                </span>
                <span className="fh-state">
                  {tab === "result"
                    ? "Both sides, yours first. Edit it, then Mark resolved."
                    : `Both branches changed lines ${start} onward. Lines marked with a dot exist on one side only.`}
                </span>
              </div>
              {got?.path === path && got.error ? (
                <div className="editor">
                  <div className="empty">
                    <strong>The two sides could not be read.</strong>
                    <span>{got.error}</span>
                  </div>
                </div>
              ) : !parts ? null : tab === "result" ? (
                <div className="editor cx-result">
                  <textarea
                    className="cx-text"
                    aria-label={`${baseOf(path)}, resolved`}
                    spellCheck={false}
                    style={{ tabSize }}
                    value={text ?? both}
                    onChange={(e) => setText(e.target.value)}
                  />
                </div>
              ) : (
                <>
                  {parts.before.length > 0 && (
                    <div className="editor shared">
                      <div className="diff-scroll">
                        <table className="diff diff--plain">
                          <colgroup>
                            <col className="col-no" />
                            <col />
                          </colgroup>
                          <tbody>
                            {parts.before.map((t, i) => (
                                          <tr key={i}>
                                <td className="no">{i + 1}</td>
                                <td className="dc">
                                  <span className="sign"> </span>
                                  {t ? highlight(t, ext) : " "}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="shared-note">
                        Lines 1 to {parts.before.length} are the same on both sides.
                      </p>
                    </div>
                  )}
                  <div className="sides">
                    {side("mine")}
                    {side("theirs")}
                  </div>
                </>
              )}
            </div>
          </>
        ) : (
          <div className="section">
            <div className="empty es-big">
              <span className="es-icon">
                <Icon name="circle-check" className="ico-lg" />
              </span>
              <strong>Every conflict is resolved.</strong>
              <span>
                {w.finish}, or cancel the {w.noun} to put every file back.
              </span>
            </div>
          </div>
        )}
        <CommitLine
          root={root}
          count={0}
          lock={{
            mode: w.mode,
            message: msg || `${w.doing} ${theirsName}`,
            label: w.finish,
            disabled: n > 0,
            title: `Decide ${plural(n, "file")} first`,
            onGo: () => void st.continueOp(root),
          }}
        />
      </main>
      {asking && (
        <Ask
          tone="danger"
          icon="rotate-ccw"
          title={`Cancel this ${w.noun}?`}
          sub={op === "merge" ? `Every file goes back to how it was before you merged ${theirsName}.` : `Every file goes back to how it was before the ${w.noun}.`}
          rows={[
            { icon: "rotate-ccw", text: `The half-done ${w.noun} goes` },
            { icon: "git-branch", text: "Both branches keep every commit", tone: "ok" },
            { icon: "file-diff", text: "Lines you already picked go too" },
          ]}
          cancel={`Keep ${w.doing.toLowerCase()}`}
          go={`Cancel ${w.noun}`}
          goIcon="rotate-ccw"
          danger
          busy={busy}
          onGo={async () => {
            setBusy(true);
            await st.abortOp(root);
            setBusy(false);
            setAsking(false);
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}
