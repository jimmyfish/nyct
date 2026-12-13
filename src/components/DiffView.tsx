import "./DiffView.css";
import { type MouseEvent, type ReactNode, useMemo, useRef } from "react";
import { useStore, type MenuItem } from "../store";
import { api } from "../lib/api";
import { copyText, ctxAt } from "../lib/ctx";
import { type DiffLine, type Hunk, lineKey, parseDiff, splitRows } from "../lib/diff";
import { extOf, highlight } from "../lib/highlight";
import { Icon } from "./Icon";

const MINUS = "−";

type Pick = {
  picked: string[];
  onChange: (picked: string[]) => void;
  /** the pick bar's main button; absent, the bar only counts and clears */
  onApply?: (picked: string[]) => void;
  /** "Include" for a diff not in the commit yet, "Leave out" for one already in it */
  verb?: "Include" | "Leave out";
};

const hunkText = (h: Hunk) => [h.header, ...h.lines.map((l) => (l.t === "\\" ? l.text : l.t + l.text))].join("\n");
const atHeader = (h: Hunk) => h.header.replace(/@@(.*)@@.*/, "@@$1@@");

/** A diff in the kit's editor box: unified or side by side (Settings > Diffs, or the Diff layout switch). With pick,
 *  a click picks a changed line, shift-click picks the range from the last click, Include hunk picks a hunk; both
 *  layouts share the picks, keyed by lib/diff lineKey. */
export function DiffView({ raw, file, pick }: { raw: string; file: string; pick?: Pick }) {
  const layout = useStore((s) => s.settings.diff.layout);
  const tabWidth = useStore((s) => s.settings.diff.tabWidth);
  const wrap = useStore((s) => s.settings.diff.wrap);
  const root = useStore((s) => s.active);
  const d = useMemo(() => parseDiff(raw), [raw]);
  const ext = extOf(file);
  // highlighting is the costly part; picks re-render often, so it's done once per diff
  const hl = useMemo(() => d.hunks.map((h) => h.lines.map((l) => (l.text && l.t !== "\\" ? highlight(l.text, ext) : null))), [d, ext]);
  // every pickable line in file order: shift-click picks a run of these
  const order = useMemo(() => d.hunks.flatMap((h, hi) => h.lines.flatMap((l, li) => (l.t === "+" || l.t === "-" ? [lineKey(hi, li)] : []))), [d]);
  const picked = useMemo(() => new Set(pick?.picked ?? []), [pick?.picked]);
  // the last click, for shift-click; a new diff has other lines, so it starts over
  const anchor = useRef<string | null>(null);
  const anchorOf = useRef(raw);
  if (anchorOf.current !== raw) {
    anchorOf.current = raw;
    anchor.current = null;
  }

  if (d.binary) {
    return (
      <div className="editor">
        <div className="empty">
          <strong>Binary file</strong>
          <span>nyct does not show a diff for it.</span>
        </div>
      </div>
    );
  }
  if (!d.hunks.length) {
    return (
      <div className="editor">
        <div className="empty">
          <strong>No text changes</strong>
        </div>
      </div>
    );
  }

  const setPicked = (next: Set<string>) => pick?.onChange(order.filter((k) => next.has(k)));
  const canPick = (l: DiffLine) => !!pick && (l.t === "+" || l.t === "-");
  const hunkKeys = (hi: number) => d.hunks[hi].lines.flatMap((l, li) => (l.t === "+" || l.t === "-" ? [lineKey(hi, li)] : []));

  const down = (e: MouseEvent, k: string) => {
    if (!pick || e.button !== 0) return;
    const next = new Set(picked);
    if (e.shiftKey && anchor.current && order.includes(anchor.current)) {
      e.preventDefault(); // no text selection across the range
      const [a, b] = [order.indexOf(anchor.current), order.indexOf(k)].sort((x, y) => x - y);
      for (const key of order.slice(a, b + 1)) next.add(key);
    } else {
      if (next.has(k)) next.delete(k);
      else next.add(k);
      anchor.current = k;
    }
    setPicked(next);
  };

  const menu = (e: MouseEvent, hi: number, li: number) => {
    const h = d.hunks[hi];
    const l = h.lines[li];
    const k = lineKey(hi, li);
    const items: MenuItem[] = canPick(l)
      ? [
          picked.has(k)
            ? { icon: "x", label: "Leave this line out", onSelect: () => setPicked(new Set([...picked].filter((x) => x !== k))) }
            : { icon: "check", label: "Include this line", onSelect: () => setPicked(new Set([...picked, k])) },
          { icon: "check", label: "Include the whole hunk", onSelect: () => setPicked(new Set([...picked, ...hunkKeys(hi)])) },
          "-",
          // needs a command that applies a patch to the working tree; apply_patch only writes the index
          { icon: "undo-2", label: "Discard this line…", danger: true, disabled: true, onSelect: () => {} },
          { icon: "copy", label: "Copy line", onSelect: () => copyText(l.text) },
        ]
      : [
          { icon: "copy", label: "Copy line", onSelect: () => copyText(l.text) },
          { icon: "copy", label: "Copy the hunk", onSelect: () => copyText(hunkText(h)) },
          "-",
          { icon: "external-link", label: "Open in editor at this line", disabled: root === "home", onSelect: () => void api.openFile(root, file, l.n ?? l.o ?? undefined).catch(() => {}) },
          // blame has no command yet
          { icon: "history", label: "Who changed this line", disabled: true, onSelect: () => {} },
        ];
    ctxAt(e, items);
  };

  const bar = (hi: number, cols: number) => (
    <tr key={`h${hi}`} className="hunk">
      <td colSpan={cols}>
        <div className="hunk-bar">
          <span className="hunk-at">{atHeader(d.hunks[hi])}</span>
          {d.hunks[hi].context ? <span className="hunk-ctx">{d.hunks[hi].context}</span> : null}
          {pick ? (
            <button type="button" className="btn hunk-btn" onClick={() => setPicked(new Set([...picked, ...hunkKeys(hi)]))}>
              {pick.verb === "Leave out" ? "Leave out hunk" : "Include hunk"}
            </button>
          ) : null}
        </div>
      </td>
    </tr>
  );
  const text = (hi: number, li: number): ReactNode => hl[hi][li] ?? " ";
  const mark = (l: DiffLine) => (l.t === " " ? null : <span className="visually-hidden">{l.t === "+" ? "added " : "removed "}</span>);

  let body: ReactNode[];
  if (layout === "split") {
    // the old file on the left, the new on the right; each side's cells carry their line's key, so a pick here is the
    // same pick in the unified table
    const side = (hi: number, li: number | null, who: "o" | "n", key: string) => {
      if (li === null) return [<td key={`${key}n`} className="no s-none" />, <td key={`${key}d`} className="dc s-none" />];
      const l = d.hunks[hi].lines[li];
      const k = lineKey(hi, li);
      const can = canPick(l);
      const cls = `${l.t === "+" ? "s-add" : l.t === "-" ? "s-del" : "s-ctx"}${can ? " is-pickable" : ""}${can && picked.has(k) ? " is-picked" : ""}`;
      const on = { onMouseDown: (e: MouseEvent) => (can ? down(e, k) : undefined), onContextMenu: (e: MouseEvent) => menu(e, hi, li) };
      return [
        <td key={`${key}n`} className={`no ${cls}`} {...on}>
          {who === "o" ? (l.o ?? "") : (l.n ?? "")}
        </td>,
        <td key={`${key}d`} className={`dc ${cls}`} {...on}>
          {mark(l)}
          {text(hi, li)}
        </td>,
      ];
    };
    body = d.hunks.flatMap((h, hi) => [
      bar(hi, 4),
      ...splitRows(h).map((r, ri) => (
        <tr key={`${hi}s${ri}`} className="sb">
          {side(hi, r.left, "o", "l")}
          {side(hi, r.right, "n", "r")}
        </tr>
      )),
    ]);
  } else {
    body = d.hunks.flatMap((h, hi) => [
      bar(hi, 3),
      ...h.lines.flatMap((l, li) => {
        if (l.t === "\\") return [];
        const k = lineKey(hi, li);
        const can = canPick(l);
        const cls = `ln ln-${l.t === "+" ? "add" : l.t === "-" ? "del" : "ctx"}${can ? " is-pickable" : ""}${can && picked.has(k) ? " is-picked" : ""}`;
        return [
          <tr key={k} className={cls} onMouseDown={can ? (e) => down(e, k) : undefined} onContextMenu={(e) => menu(e, hi, li)}>
            <td className="no">{l.o ?? ""}</td>
            <td className="no">{l.n ?? ""}</td>
            <td className="dc">
              <span className="sign" aria-hidden="true">
                {l.t === "+" ? "+" : l.t === "-" ? MINUS : " "}
              </span>
              {mark(l)}
              {text(hi, li)}
            </td>
          </tr>,
        ];
      }),
    ]);
  }

  const n = pick?.picked.length ?? 0;
  const verb = pick?.verb ?? "Include";
  return (
    <div className="editor diff-box" data-layout={layout} data-wrap={wrap ? "on" : "off"}>
      <div className="diff-scroll" tabIndex={0} aria-label={`Changes to ${file}`}>
        <table className={`diff ${layout === "split" ? "diff-split" : "diff-uni"}${pick ? " diff--pick" : ""}`} style={{ tabSize: tabWidth }}>
          {layout === "split" ? (
            <colgroup>
              <col className="col-no" />
              <col />
              <col className="col-no" />
              <col />
            </colgroup>
          ) : (
            <colgroup>
              <col className="col-no" />
              <col className="col-no" />
              <col />
            </colgroup>
          )}
          <tbody>{body}</tbody>
        </table>
      </div>
      {pick && n > 0 ? (
        <div className="pickbar">
          <span className="pick-n" aria-live="polite">
            {n} {n === 1 ? "line" : "lines"} picked
          </span>
          <button type="button" className="btn btn--quiet" onClick={() => pick.onChange([])}>
            Clear
          </button>
          {pick.onApply ? (
            <button type="button" className="btn" onClick={() => pick.onApply?.(pick.picked)}>
              {verb} {n === 1 ? "that line" : `those ${n} lines`}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Unified / Side by side: the seg on Changes, History and Stashes; writes Settings > Diffs > Diff layout */
export function DiffLayoutSwitch() {
  const layout = useStore((s) => s.settings.diff.layout);
  const setSettings = useStore((s) => s.setSettings);
  const choose = (l: "unified" | "split") => setSettings((s) => ({ ...s, diff: { ...s.diff, layout: l } }));
  return (
    <span className="seg" role="group" aria-label="Diff layout">
      <button type="button" aria-pressed={layout === "unified"} onClick={() => choose("unified")}>
        Unified
      </button>
      <button type="button" aria-pressed={layout === "split"} onClick={() => choose("split")}>
        Side by side
      </button>
    </span>
  );
}

/** a git status letter, set like the kit's method labels: coloured text, never a chip */
export type Letter = "M" | "A" | "D" | "N" | "R" | "U";
const WORD: Record<Letter, string> = { M: "Modified", A: "Added", D: "Deleted", N: "New, not tracked yet", R: "Renamed", U: "Changed on both sides" };
export function St({ l }: { l: Letter }) {
  return (
    <span className={`st st-${l}`} title={WORD[l]}>
      <span aria-hidden="true">{l}</span>
      <span className="visually-hidden">{WORD[l]}</span>
    </span>
  );
}

/** Wrap long lines: the toggle beside the layout seg on Changes, History and Stashes; writes Settings > Diffs > Wrap
 *  long lines. Unified only: side by side always wraps, so there it shows pressed and is disabled. */
export function DiffWrapSwitch() {
  const wrap = useStore((s) => s.settings.diff.wrap);
  const split = useStore((s) => s.settings.diff.layout === "split");
  const setSettings = useStore((s) => s.setSettings);
  return (
    <button
      type="button"
      className="icon-btn wrap-btn"
      aria-pressed={split || wrap}
      disabled={split}
      title={split ? "Side by side always wraps" : "Wrap long lines"}
      aria-label="Wrap long lines"
      onClick={() => setSettings((s) => ({ ...s, diff: { ...s.diff, wrap: !s.diff.wrap } }))}
    >
      <Icon name="wrap-text" />
    </button>
  );
}
