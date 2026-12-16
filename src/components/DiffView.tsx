import "./DiffView.css";
import { type MouseEvent, type ReactNode, useMemo, useRef, useState } from "react";
import { useStore, type MenuItem } from "../store";
import { api } from "../lib/api";
import { copyText, ctxAt } from "../lib/ctx";
import { contextGaps, type DiffLine, EXPAND, type Hunk, lineKey, parseDiff, splitRows } from "../lib/diff";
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
 *  a click picks a changed line, a drag picks (or drops) every changed line it crosses, shift-click picks the range from
 *  the last click, Include hunk picks a hunk; both
 *  layouts share the picks, keyed by lib/diff lineKey.
 *  full (the same diff read with the whole file as context) gives each hunk bar Bitbucket's expand arrows over the
 *  unchanged lines around it; whole drops the hunk bars, for a diff that is itself the whole file. */
export function DiffView({ raw, file, pick, full, whole }: { raw: string; file: string; pick?: Pick; full?: string; whole?: boolean }) {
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
  // a drag in progress: the picks before it, where it started, and whether it picks or drops the lines it crosses
  const drag = useRef<{ base: Set<string>; from: string; add: boolean } | null>(null);
  // the unchanged lines hidden over each hunk and under the last one
  const gaps = useMemo(() => (full && !whole ? contextGaps(d, parseDiff(full)) : null), [d, full, whole]);
  // how much of each gap shows, from its top and from its bottom; keyed by hunk index or "end". A new diff starts closed.
  const [open, setOpen] = useState<{ of: string; g: Record<string, [number, number]> }>({ of: raw, g: {} });
  const opened = open.of === raw ? open.g : {};
  // revealed lines are highlighted as they show, not the whole file up front
  // biome-ignore lint/correctness/useExhaustiveDependencies: gaps and ext: a new file or language starts an empty cache
  const hlGap = useMemo(() => new Map<DiffLine, ReactNode>(), [gaps, ext]);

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
    e.preventDefault(); // a press on a pickable line picks lines; it never starts a text selection
    const next = new Set(picked);
    if (e.shiftKey && anchor.current && order.includes(anchor.current)) {
      drag.current = { base: new Set(picked), from: anchor.current, add: true };
      const [a, b] = [order.indexOf(anchor.current), order.indexOf(k)].sort((x, y) => x - y);
      for (const key of order.slice(a, b + 1)) next.add(key);
    } else {
      const add = !next.has(k);
      drag.current = { base: new Set(picked), from: k, add };
      if (add) next.add(k);
      else next.delete(k);
      anchor.current = k;
    }
    window.addEventListener("mouseup", () => (drag.current = null), { once: true });
    setPicked(next);
  };

  // the drag reached line k: every changed line from its start to k takes the start line's new state
  const over = (e: MouseEvent, k: string) => {
    const g = drag.current;
    if (!g) return;
    if (!(e.buttons & 1)) {
      drag.current = null; // released outside the window
      return;
    }
    const [a, b] = [order.indexOf(g.from), order.indexOf(k)].sort((x, y) => x - y);
    const next = new Set(g.base);
    for (const key of order.slice(a, b + 1)) {
      if (g.add) next.add(key);
      else next.delete(key);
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

  // an unchanged line shown from a gap: copy it or open it, nothing to pick
  const readMenu = (e: MouseEvent, l: DiffLine) =>
    ctxAt(e, [
      { icon: "copy", label: "Copy line", onSelect: () => copyText(l.text) },
      { icon: "external-link", label: "Open in editor at this line", disabled: root === "home", onSelect: () => void api.openFile(root, file, l.n ?? l.o ?? undefined).catch(() => {}) },
    ]);
  const gapOf = (g: string) => (!gaps ? [] : g === "end" ? gaps.end : (gaps.above[Number(g)] ?? []));
  // a gap's lines in sight, split where it is still hidden: the first top go under the hunk above, the last bottom
  // over this hunk's bar's far side, so the bar stays at the hidden part. Once they meet, all of it sits above the bar.
  const gapShown = (g: string, part: "top" | "bottom") => {
    const ls = gapOf(g);
    const [top, bottom] = opened[g] ?? [0, 0];
    if (top + bottom >= ls.length) return part === "top" ? ls : [];
    return part === "top" ? ls.slice(0, top) : ls.slice(ls.length - bottom);
  };
  const gapLeft = (g: string) => {
    const [top, bottom] = opened[g] ?? [0, 0];
    return Math.max(0, gapOf(g).length - top - bottom);
  };
  // down grows the gap's top (under the hunk above), up its bottom (over this hunk)
  const reveal = (g: string, dir: "up" | "down" | "all") => {
    const [top, bottom] = opened[g] ?? [0, 0];
    const next: [number, number] = dir === "all" ? [gapOf(g).length, 0] : dir === "down" ? [top + EXPAND, bottom] : [top, bottom + EXPAND];
    setOpen({ of: raw, g: { ...opened, [g]: next } });
  };
  const expBtn = (g: string, dir: "up" | "down" | "all", title: string) => (
    <button key={dir} type="button" className="hunk-exp-btn" title={title} aria-label={title} onClick={() => reveal(g, dir)}>
      <Icon name={dir === "up" ? "arrow-up" : dir === "down" ? "arrow-down" : "chevrons-up-down"} />
    </button>
  );
  // the first hunk only reveals upwards, the tail only downwards; between two hunks a short gap opens with one button
  const expand = (g: string) => {
    const left = gapLeft(g);
    if (!left) return null;
    if (g === "0") return expBtn(g, "up", `Show ${Math.min(left, EXPAND)} more lines above`);
    if (g === "end") return expBtn(g, "down", `Show ${Math.min(left, EXPAND)} more lines below`);
    if (left <= EXPAND) return expBtn(g, "all", `Show the ${left} hidden lines`);
    return [expBtn(g, "down", `Show ${EXPAND} more lines under the hunk above`), expBtn(g, "up", `Show ${EXPAND} more lines above`)];
  };
  const gapText = (l: DiffLine): ReactNode => {
    if (!hlGap.has(l)) hlGap.set(l, l.text ? highlight(l.text, ext) : null);
    return hlGap.get(l) ?? " ";
  };
  const gapRows = (g: string, split: boolean, part: "top" | "bottom" = "top") =>
    gapShown(g, part).map((l) =>
      split ? (
        <tr key={`g${g}:${l.n}`} className="sb" onContextMenu={(e) => readMenu(e, l)}>
          <td className="no s-ctx">{l.o ?? ""}</td>
          <td className="dc s-ctx">{gapText(l)}</td>
          <td className="no s-ctx">{l.n ?? ""}</td>
          <td className="dc s-ctx">{gapText(l)}</td>
        </tr>
      ) : (
        <tr key={`g${g}:${l.n}`} className="ln ln-ctx" onContextMenu={(e) => readMenu(e, l)}>
          <td className="no">{l.o ?? ""}</td>
          <td className="no">{l.n ?? ""}</td>
          <td className="dc">
            <span className="sign" aria-hidden="true">
              {" "}
            </span>
            {gapText(l)}
          </td>
        </tr>
      ),
    );

  // with full the number columns hold the expand arrows (2 in unified, 1 in split) and the bar takes the rest
  const bar = (hi: number, cols: number) => {
    if (whole) return [];
    const exp = gaps ? (cols === 4 ? 1 : 2) : 0;
    return [
      ...(gaps ? gapRows(String(hi), cols === 4) : []),
      <tr key={`h${hi}`} className="hunk">
        {exp ? (
          <td className="hunk-exp" colSpan={exp}>
            {expand(String(hi))}
          </td>
        ) : null}
        <td colSpan={cols - exp}>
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
      </tr>,
      // lines opened upwards sit under the bar, joined to this hunk
      ...(gaps ? gapRows(String(hi), cols === 4, "bottom") : []),
    ];
  };
  // after the last hunk: the rest of the file, and a row holding only the down arrow while any of it is hidden
  const tail = (cols: number) => {
    if (!gaps?.end.length) return [];
    const split = cols === 4;
    return [
      ...gapRows("end", split),
      ...(gapLeft("end")
        ? [
            <tr key="hend" className="hunk hunk--end">
              <td className="hunk-exp" colSpan={split ? 1 : 2}>
                {expand("end")}
              </td>
              <td colSpan={split ? 3 : 1} />
            </tr>,
          ]
        : []),
    ];
  };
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
      const on = { onMouseDown: (e: MouseEvent) => (can ? down(e, k) : undefined), onMouseEnter: (e: MouseEvent) => (can ? over(e, k) : undefined), onContextMenu: (e: MouseEvent) => menu(e, hi, li) };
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
      ...bar(hi, 4),
      ...splitRows(h).map((r, ri) => (
        <tr key={`${hi}s${ri}`} className="sb">
          {side(hi, r.left, "o", "l")}
          {side(hi, r.right, "n", "r")}
        </tr>
      )),
    ]).concat(tail(4));
  } else {
    body = d.hunks.flatMap((h, hi) => [
      ...bar(hi, 3),
      ...h.lines.flatMap((l, li) => {
        if (l.t === "\\") return [];
        const k = lineKey(hi, li);
        const can = canPick(l);
        const cls = `ln ln-${l.t === "+" ? "add" : l.t === "-" ? "del" : "ctx"}${can ? " is-pickable" : ""}${can && picked.has(k) ? " is-picked" : ""}`;
        return [
          <tr key={k} className={cls} onMouseDown={can ? (e) => down(e, k) : undefined} onMouseEnter={can ? (e) => over(e, k) : undefined} onContextMenu={(e) => menu(e, hi, li)}>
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
    ]).concat(tail(3));
  }

  const n = pick?.picked.length ?? 0;
  const verb = pick?.verb ?? "Include";
  return (
    <div className="editor diff-box" data-layout={layout} data-wrap={wrap ? "on" : "off"}>
      {/* biome-ignore lint/a11y/useSemanticElements: the scroller is a plain div; it keeps role=region only so its label is announced */}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the diff scroller must take focus so keyboard users can scroll it (axe scrollable-region-focusable) */}
      <div className="diff-scroll" role="region" tabIndex={0} aria-label={whole ? `${file}, the whole file with its changes` : `Changes to ${file}`}>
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
    // biome-ignore lint/a11y/useSemanticElements: a segmented control of pressed-state buttons; a <fieldset> would bring its border, padding and min-width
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
