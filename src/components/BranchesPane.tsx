import "./BranchesPane.css";
import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";
import { headHistory, reach, short } from "../store/history";
import { parseRefKey, refKey, splitRemote } from "../store/branches";
import type { Commit, Forecast, Lineage, Ref } from "../types";
import { api, errText } from "../lib/api";
import { glideRows } from "../lib/motion";
import { copyText, ctxAt, ctxBelow } from "../lib/ctx";
import { keyLabel } from "../lib/platform";
import { when } from "../lib/time";
import { openRows, pathTree } from "../lib/tree";
import { plural } from "./CommitInfo";
import { rowMenuKeys } from "./HistoryPane";
import { FolderRow } from "./FolderRow";
import { Icon, type IconName } from "./Icon";
import { RepoBar } from "./RepoBar";

/** how far each level of the tree steps in: the rows under a group, then each prefix folder (feat/, fix/) */
const STEP = 16;
const indent = (px: number) => ({ "--indent": `${px}px` }) as CSSProperties;
type Group = "local" | "tags" | `remote:${string}`;

/**
 * Branches: local branches, each remote's branches and the tags in the sidebar; the picked one in the work area,
 * compared with the branch you are on (the commits only on either side), and what merging it would do, which nyct
 * works out with git merge-tree before anything changes.
 */
export function BranchesPane({ root }: { root: string }) {
  const repo = useStore((s) => s.repos[root]);
  const busy = useStore((s) => !!s.busy);
  const st = useStore.getState();
  const snap = repo?.snap ?? null;
  const log = repo?.log;
  const [q, setQ] = useState("");
  // closed groups ("local", "remote:origin", "tags") and closed prefix folders in them ("local|feat"), kept per
  // repository in repositories.toml
  const stored = useStore((s) => s.workspace.folds?.[root]?.branches);
  const closed = useMemo(() => new Set(stored ?? []), [stored]);
  const [how, setHow] = useState<"merge" | "rebase">("merge");
  const [side, setSide] = useState<"there" | "here">("there");
  const [row, setRow] = useState<string | null>(null);
  const treeRef = useRef<HTMLDivElement>(null);

  const H = useMemo(() => headHistory(snap, log ?? []), [snap, log]);
  const refs = snap?.refs ?? [];
  const head = snap?.head;
  const locals = refs.filter((r) => r.kind === "local");
  const remotes = refs.filter((r) => r.kind === "remote");
  const tags = refs.filter((r) => r.kind === "tag").reverse();

  // commits only there and only here, per local branch, from the log (as the preview counts them)
  const counts = useMemo(() => {
    const m = new Map<string, { a: number; b: number }>();
    for (const r of refs) {
      if (r.kind !== "local" || r.name === head?.branch) continue;
      const s = reach(H.byHash, [r.hash]);
      let both = 0;
      for (const h of s) if (H.headSet.has(h)) both++;
      m.set(r.name, { a: s.size - both, b: H.headSet.size - both });
    }
    return m;
  }, [H, refs, head?.branch]);

  // the pick: the stored one while it exists, else the first branch you are not on
  const picked = parseRefKey(repo?.branches.selected ?? null);
  const selRef: Ref | undefined =
    (picked && refs.find((r) => r.kind === picked.kind && r.name === picked.name)) ?? locals.find((r) => r.name !== head?.branch) ?? locals[0] ?? refs[0];
  const isHere = selRef?.kind === "local" && selRef.name === head?.branch;
  // on the branch you are on, the comparison and the merge are with the default branch, as the branch line says
  const defRef = snap?.default_branch ? locals.find((r) => r.name === snap.default_branch) : undefined;
  const source: Ref | undefined = isHere ? (defRef && defRef.name !== head?.branch ? defRef : undefined) : selRef;
  const baseName = isHere ? (source?.name ?? "") : (head?.branch ?? short(head?.hash));

  // sel and base for the lineage, ours and theirs for the forecast (merging the source into HEAD), as hashes
  const pairKey = selRef && head?.hash && (!isHere || source) ? [selRef.hash, isHere ? source!.hash : head.hash, head.hash, isHere ? source!.hash : selRef.hash].join("\0") : "";
  const [lin, setLin] = useState<{ key: string; l: Lineage | null; error?: string } | null>(null);
  const [fc, setFc] = useState<{ key: string; f: Forecast | null; error?: string } | null>(null);
  useEffect(() => {
    if (!pairKey) return;
    const [sel, base, ours, theirs] = pairKey.split("\0");
    const s = useStore.getState();
    let live = true;
    setLin({ key: pairKey, l: null });
    setFc({ key: pairKey, f: null });
    s.loadLineage(root, sel, base).then(
      (l) => live && setLin({ key: pairKey, l }),
      (e) => live && setLin({ key: pairKey, l: null, error: errText(e) }),
    );
    s.loadForecast(root, ours, theirs).then(
      (f) => live && setFc({ key: pairKey, f }),
      (e) => live && setFc({ key: pairKey, f: null, error: errText(e) }),
    );
    return () => {
      live = false;
    };
  }, [root, pairKey]);
  const lineage = lin?.key === pairKey ? lin : null;
  const forecast = fc?.key === pairKey ? fc.f : null;

  if (!repo || !snap || !head) return null;
  const into = head.branch ?? short(head.hash);
  const select = (r: Ref) => {
    st.selectBranch(root, refKey(r));
    setRow(null);
  };

  // ---------- menus ----------
  const it = (icon: IconName, label: string, onSelect: () => void, more: { danger?: boolean; disabled?: boolean; kbd?: string } = {}): MenuItem => ({ icon, label, onSelect, ...more });
  const branchItems = (r: Ref): MenuItem[] => {
    const here = r.name === head.branch;
    return [
      ...(here
        ? []
        : [
            it("git-branch", "Switch to it", () => void st.checkoutBranch(root, r.name)),
            it("folder-plus", "Open in a new worktree…", () => st.openDialog("add-worktree", r.name)),
            it("git-merge", `Merge into ${into}`, () => st.openDialog("merge", r.name), { disabled: !head.branch }),
            it("git-compare", `Compare with ${into}`, () => select(r)),
            "-" as const,
          ]),
      // git pushes the branch you are on; another one is pushed after switching to it
      it("arrow-up", "Push to origin", () => void st.push(root), { disabled: !here || !snap.remotes.length }),
      it("git-branch-plus", "New branch from here…", () => st.openDialog("new-branch", r.name)),
      it("file-pen-line", "Rename…", () => st.openDialog("rename-branch", r.name)),
      it("copy", "Copy name", () => copyText(r.name)),
      ...(here ? [] : ["-" as const, it("trash-2", "Delete branch…", () => st.openDialog("delete-branch", r.name), { danger: true })]),
    ];
  };
  const remoteItems = (r: Ref): MenuItem[] => {
    const { remote } = splitRemote(r.name, snap.remotes);
    return [
      it("git-branch", "Check out as a local branch", () => void st.checkoutBranch(root, r.name)),
      it("git-merge", `Merge into ${into}`, () => st.openDialog("merge", r.name), { disabled: !head.branch }),
      it("git-compare", `Compare with ${into}`, () => select(r)),
      it("copy", "Copy name", () => copyText(r.name)),
      "-",
      it("trash-2", `Delete on ${remote}…`, () => st.openDialog("delete-remote-branch", r.name), { danger: true }),
    ];
  };
  const tagItems = (r: Ref): MenuItem[] => [
    it("git-branch-plus", "New branch from here…", () => st.openDialog("new-branch", r.name)),
    it("arrow-up", "Push to origin", () => void st.pushTags(root), { disabled: !snap.remotes.length }),
    it("copy", "Copy name", () => copyText(r.name)),
    "-",
    it("trash-2", "Delete tag…", () => st.openDialog("delete-tag", r.name), { danger: true }),
  ];
  const itemsOf = (r: Ref) => (r.kind === "local" ? branchItems(r) : r.kind === "remote" ? remoteItems(r) : tagItems(r));
  const groupItems = (g: Group): MenuItem[] => {
    if (g === "local") return [it("plus", "New branch…", () => st.openDialog("new-branch"), { kbd: keyLabel("⌘⇧N") }), it("git-branch", "Switch branch…", () => st.openDialog("switch-branch"), { kbd: keyLabel("⌘B") })];
    if (g === "tags") return [it("tag", "New tag…", () => st.openDialog("new-tag", head.hash ?? undefined), { disabled: !head.hash }), it("arrow-up", "Push every tag to origin", () => void st.pushTags(root), { disabled: !snap.remotes.length })];
    const name = g.slice("remote:".length);
    return [
      it("cloud-download", `Fetch from ${name}`, () => void st.fetch(root), { kbd: keyLabel("⌘⇧F") }),
      it("trash-2", `Forget branches deleted on ${name}`, () => void st.pruneRemotes(root)),
      "-",
      it("copy", `Copy ${name}'s URL`, () => void copyUrl(name)),
      it("plus", "Add another remote…", () => st.openDialog("add-remote")),
    ];
  };
  const copyUrl = async (name: string) => {
    try {
      const r = (await api.remotes(root)).find((x) => x.name === name);
      if (r) copyText(r.fetch_url);
    } catch (e) {
      st.notify({ tone: "error", text: `Couldn't read ${name}'s URL`, detail: errText(e) });
    }
  };
  const commitItems = (c: Commit): MenuItem[] => [
    it("copy", "Copy hash", () => copyText(c.hash)),
    it("copy", "Copy message", () => copyText(c.subject)),
    "-",
    it("git-merge", `Copy this commit onto ${into} (cherry-pick)`, () => void st.cherryPickCommit(root, c.hash), { disabled: !head.branch || H.headSet.has(c.hash) || c.parents.length > 1 }),
    it("git-branch-plus", "New branch from here…", () => st.openDialog("new-branch", c.hash)),
    it("tag", "Tag this commit…", () => st.openDialog("new-tag", c.hash)),
  ];

  // ---------- sidebar ----------
  const match = (name: string) => !q.trim() || name.toLowerCase().includes(q.trim().toLowerCase());
  const toggle = (g: string) =>
    glideRows(treeRef.current, () => {
      const n = new Set(closed);
      if (n.has(g)) n.delete(g);
      else n.add(g);
      st.setFolds(root, "branches", n);
    });
  // every group and every prefix folder in them, keyed as toggle keys them, for Collapse all / Expand all
  const folderKeys = (g: Group, refs: Ref[], name: (r: Ref) => string) => pathTree(refs, name).flatMap((e) => (e.folder ? [`${g}|${e.path}`] : []));
  const foldKeys: string[] = [
    "local",
    ...folderKeys("local", locals, (r) => r.name),
    ...snap.remotes.flatMap((name) => {
      const g: Group = `remote:${name}`;
      const mine = remotes.filter((r) => splitRemote(r.name, snap.remotes).remote === name);
      return [g, ...folderKeys(g, mine, (r) => splitRemote(r.name, snap.remotes).branch)];
    }),
    "tags",
  ];
  const anyOpen = foldKeys.some((k) => !closed.has(k));
  const foldLabel = anyOpen ? "Collapse all" : "Expand all";
  const foldAll = () => glideRows(treeRef.current, () => st.setFolds(root, "branches", anyOpen ? foldKeys : []));
  const group = (g: Group, label: string, n: number, icon: IconName, rows: ReactNode) => (
    <>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a listitem; its button child carries focus and keys, the context menu is a mouse shortcut */}
      {/* biome-ignore lint/a11y/useSemanticElements: rows are styled divs (.row, glide); an li would bring list defaults the CSS does not reset */}
      <div className="row collection" role="listitem" data-glide={`group|${g}`} onContextMenu={(e) => ctxAt(e, groupItems(g))}>
        <button type="button" className="row-main" aria-expanded={!closed.has(g)} onClick={() => toggle(g)} onKeyDown={(e) => rowMenuKeys(e, () => groupItems(g))}>
          <Icon name="chevron-right" className="caret" />
          <Icon name={icon} className="folder" />
          <span className="name">{label}</span>
          <span className="count">({n})</span>
        </button>
      </div>
      {!closed.has(g) && rows}
    </>
  );
  // a group's refs as a tree of their prefixes: feat/csv-export sits in a "feat" folder. While searching, every
  // folder shows open, so nothing that matches hides
  const nest = (g: Group, refs: Ref[], name: (r: Ref) => string, row: (r: Ref, label: string, px: number) => ReactNode) => {
    const rows = pathTree(refs, name);
    const shut = q.trim() ? new Set<string>() : new Set([...closed].filter((k) => k.startsWith(`${g}|`)).map((k) => k.slice(g.length + 1)));
    return openRows(rows, shut).map((e) =>
      e.folder ? (
        <FolderRow
          key={`${g}|${e.path}`}
          name={e.name}
          count={e.count}
          open={!shut.has(e.path)}
          onToggle={() => toggle(`${g}|${e.path}`)}
          indent={STEP + e.depth * STEP}
          glide={`folder|${g}|${e.path}`}
        />
      ) : (
        row(e.item, e.name, STEP + e.depth * STEP)
      ),
    );
  };
  const refRow = (r: Ref, icon: IconName, label: string, end: ReactNode, px = STEP) => {
    const here = r.kind === "local" && r.name === head.branch;
    const on = selRef && r.kind === selRef.kind && r.name === selRef.name;
    return (
      // biome-ignore lint/a11y/noNoninteractiveElementInteractions: the row is a listitem; its button child carries focus and keys, the context menu is a mouse shortcut
      // biome-ignore lint/a11y/useSemanticElements: rows are styled divs (.row, glide); an li would bring list defaults the CSS does not reset
      <div key={refKey(r)} className="row" role="listitem" data-glide={`ref|${refKey(r)}`} style={indent(px)} data-here={here || undefined} aria-current={on ? "page" : undefined} onContextMenu={(e) => ctxAt(e, itemsOf(r))}>
        <button
          type="button"
          className="row-main"
          onClick={() => select(r)}
          onDoubleClick={() => r.kind !== "tag" && !here && void st.checkoutBranch(root, r.name)}
          onKeyDown={(e) => rowMenuKeys(e, () => itemsOf(r))}
        >
          <Icon name={icon} className="folder" />
          <span className={`name${here ? " is-here" : ""}`}>{label}</span>
          {end}
        </button>
        <button type="button" className="icon-btn row-more" aria-label={`More for ${label}`} aria-haspopup="menu" title="More, or right-click the row" onClick={(e) => ctxBelow(e.currentTarget, itemsOf(r))}>
          <Icon name="ellipsis" />
        </button>
      </div>
    );
  };
  const abOf = (r: Ref) => {
    if (r.name === head.branch)
      return (
        <span className="here-mark" title="You are here">
          <Icon name="circle-dot" />
          <span className="visually-hidden">You are here</span>
        </span>
      );
    const c = counts.get(r.name);
    if (!c) return null;
    return (
      <span className="ab num" title={`${c.a} only there, ${c.b} only on ${into}`}>
        {c.a > 0 && (
          <span>
            <Icon name="arrow-down" />
            {c.a}
          </span>
        )}
        {c.b > 0 && (
          <span>
            <Icon name="arrow-up" />
            {c.b}
          </span>
        )}
      </span>
    );
  };
  const tipTime = (r: Ref) => {
    const c = H.byHash.get(r.hash);
    return c ? <span className="htime">{when(c.time)}</span> : null;
  };
  const shownLocals = locals.filter((r) => match(r.name));
  const shownTags = tags.filter((r) => match(r.name));
  const sidebar = (
    <aside className="sidebar">
      <RepoBar root={root} />
      <div className="side-head">
        <h2>Branches</h2>
        <span className="side-acts">
          <button type="button" className="icon-btn" title={foldLabel} aria-label={foldLabel} onClick={foldAll}>
            <Icon name={anyOpen ? "chevrons-down-up" : "chevrons-up-down"} />
          </button>
        </span>
      </div>
      <div className="side-tools">
        <div className="search">
          <Icon name="search" />
          <input className="field" placeholder="Find a branch or tag" aria-label="Find a branch or tag" value={q} spellCheck={false} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        </div>
        <button type="button" className="icon-btn icon-btn--filled" title={`New branch  ${keyLabel("⌘⇧N")}`} aria-label="New branch" onClick={() => st.openDialog("new-branch")}>
          <Icon name="plus" />
        </button>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: the tree is a styled div; a ul would bring list margins, padding and bullets the .tree CSS does not reset */}
      <div className="tree" role="list" ref={treeRef}>
        {group("local", "Local", shownLocals.length, "git-branch", nest("local", shownLocals, (r) => r.name, (r, label, px) => refRow(r, "git-branch", label, abOf(r), px)))}
        {snap.remotes.map((name) => {
          const mine = remotes.filter((r) => splitRemote(r.name, snap.remotes).remote === name && match(r.name));
          return (
            <Fragment key={name}>
              {group(
                `remote:${name}`,
                name,
                mine.length,
                "cloud",
                nest(`remote:${name}`, mine, (r) => splitRemote(r.name, snap.remotes).branch, (r, label, px) => refRow(r, "git-branch", label, tipTime(r), px)),
              )}
            </Fragment>
          );
        })}
        {group(
          "tags",
          "Tags",
          shownTags.length,
          "tag",
          shownTags.map((r) => refRow(r, "tag", r.name, <span className="htime">{short(r.hash)}</span>)),
        )}
      </div>
    </aside>
  );

  if (!selRef) {
    return (
      <>
        {sidebar}
        <main className="work">
          <div className="empty">
            <strong>No branches yet</strong>
            <span>Make your first commit to create one.</span>
          </div>
        </main>
      </>
    );
  }

  // ---------- work area ----------
  const selName = selRef.name;
  const tip = H.byHash.get(selRef.hash);
  const srcName = source?.name ?? "";
  const canMerge = !!source && !!head.branch && !snap.op && !busy && !(how === "merge" && forecast?.up_to_date);
  const l = lineage?.l;
  const there = (l?.ahead ?? []).map((h) => H.byHash.get(h)).filter((c): c is Commit => !!c);
  const hereOnly = (l?.behind ?? []).map((h) => H.byHash.get(h)).filter((c): c is Commit => !!c);
  const rows = side === "there" ? there : hereOnly;
  const upstreamLine = selRef.kind === "local" && selRef.upstream ? (selRef.track ? `, tracks ${selRef.upstream} ${selRef.track}` : `, also on ${splitRemote(selRef.upstream, snap.remotes).remote}`) : "";
  const conflicts = forecast?.conflicts ?? [];

  let rt: ReactNode = null;
  if (source && forecast) {
    if (forecast.up_to_date)
      rt = (
        <span className="rt-end">
          <Icon name="circle-check" />
          <span>Already in {into}</span>
        </span>
      );
    else if (!forecast.clean)
      rt = (
        <span className="rt-end rt-warn">
          <Icon name="triangle-alert" />
          <span>
            Merging stops on {plural(conflicts.length, "file")} for you to decide: <code>{conflicts[0]}</code>
          </span>
        </span>
      );
    else
      rt = (
        <span className="rt-end">
          <Icon name="circle-check" />
          <span>Merges cleanly</span>
        </span>
      );
  }

  return (
    <>
      {sidebar}
      <main className="work">
        <div className="request-line">
          <div className="url-field merge-field">
            {source ? (
              <>
                <span className="select-wrap cl-select">
                  <select aria-label="How to bring it in" value={how} onChange={(e) => setHow(e.target.value as "merge" | "rebase")}>
                    <option value="merge">Merge</option>
                    <option value="rebase">Rebase</option>
                  </select>
                  <Icon name="chevron-down" className="select-chev" />
                </span>
                <span className="mf-text">
                  {how === "merge" ? (
                    <>
                      <strong>{srcName}</strong> into <strong>{into}</strong>
                    </>
                  ) : (
                    <>
                      <strong>{into}</strong> onto <strong>{srcName}</strong>
                    </>
                  )}
                </span>
              </>
            ) : (
              <span className="mf-text">
                <strong>{selName}</strong>
              </span>
            )}
          </div>
          <button type="button" className="btn btn--primary" disabled={!canMerge} onClick={() => st.openDialog(how, srcName)}>
            <Icon name={how === "merge" ? "git-merge" : "git-branch"} />
            {how === "merge" ? "Merge" : "Rebase"}
          </button>
          {!isHere && selRef.kind !== "tag" && (
            <button type="button" className="btn" disabled={busy} onClick={() => void st.checkoutBranch(root, selName)}>
              <Icon name="git-branch" />
              Switch to it
            </button>
          )}
        </div>
        <div className="req-title">
          <span className="name name--static">{selName}</span>
          <span className="path">
            {isHere ? "you are here" : tip ? `last commit ${when(tip.time)} by ${tip.author}` : short(selRef.hash)}
            {upstreamLine}
          </span>
          {rt}
        </div>
        {source || !isHere ? (
          <>
            <div className="subtabs">
              <button type="button" className="subtab" aria-pressed={side === "there"} onClick={() => setSide("there")}>
                Only on {isHere ? into : selName}
                {l && <span className="n">{l.ahead_count}</span>}
              </button>
              <button type="button" className="subtab" aria-pressed={side === "here"} onClick={() => setSide("here")}>
                Only on {baseName}
                {l && <span className="n">{l.behind_count}</span>}
              </button>
            </div>
            <div className="section">
              {lineage?.error ? (
                <div className="error-box">
                  <span className="msg">{lineage.error}</span>
                </div>
              ) : !l ? (
                <div className="empty">
                  <span className="spinner" />
                </div>
              ) : rows.length ? (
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
                      {rows.map((c) => (
                        <tr
                          key={c.hash}
                          aria-selected={c.hash === row}
                          tabIndex={0}
                          onClick={() => setRow(c.hash)}
                          onDoubleClick={() => H.headSet.has(c.hash) && st.showCommit(root, c.hash)}
                          onContextMenu={(e) => {
                            setRow(c.hash);
                            ctxAt(e, commitItems(c));
                          }}
                          onKeyDown={(e) => rowMenuKeys(e, () => commitItems(c))}
                        >
                          <td className="num mono">{short(c.hash)}</td>
                          <td>{c.subject}</td>
                          <td>{c.author}</td>
                          <td className="r num">{when(c.time)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="empty">
                  <strong>Nothing only on {side === "there" ? (isHere ? into : selName) : baseName}</strong>
                </div>
              )}
              {source && how === "merge" && forecast && (
                <>
                  <h3 className="sec-h">What a merge would do</h3>
                  <ul className="forecast">
                    {forecast.up_to_date ? (
                      <li>
                        <Icon name="circle-check" />
                        <span>
                          Everything on {srcName} is already in {into}
                        </span>
                      </li>
                    ) : (
                      <>
                        {conflicts.map((f) => (
                          <li key={f} data-tone="warn">
                            <Icon name="triangle-alert" />
                            <code>{f}</code>
                            <span>changed on both branches, you pick the lines</span>
                          </li>
                        ))}
                        {forecast.clean && (
                          <li data-tone="ok">
                            <Icon name="circle-check" />
                            <span>
                              nyct ran the merge on a scratch copy first: <b>no conflicts</b>
                            </span>
                          </li>
                        )}
                        <li>
                          <Icon name="file-diff" />
                          <span>
                            {plural(forecast.incoming, "commit")} {forecast.incoming === 1 ? "comes" : "come"} in. Nothing goes to origin until you push
                          </span>
                        </li>
                        {!forecast.clean && (
                          <li>
                            <Icon name="undo-2" />
                            <span>Cancel merge puts every file back while you decide</span>
                          </li>
                        )}
                      </>
                    )}
                  </ul>
                </>
              )}
            </div>
          </>
        ) : (
          <div className="empty">
            <strong>You are on {selName}</strong>
          </div>
        )}
      </main>
    </>
  );
}

