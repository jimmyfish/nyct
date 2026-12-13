// The moves that are not plain CSS transitions: the sidebar sliding out and back (⌘\, the rail's toggle) and the
// tree rows gliding when a folder opens or closes. Ported from the preview's page.js (setSide, glide). Only
// transforms and opacity move. Nothing here touches the DOM until it is called.

import { flushSync } from "react-dom";

const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const tok = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const ms = (n: string) => parseFloat(tok(n)) || 0;
const timing = (dur: string): KeyframeAnimationOptions => ({ duration: ms(dur), easing: tok("--ease-out") || "ease-out" });

let sliding = false;

/** the sidebar's column when shown: --side-w on .app, capped at 260px under 1200px wide, as App.css lays it out */
function shownWidth(): number {
  const app = document.querySelector<HTMLElement>(".app");
  const w = parseFloat(app ? getComputedStyle(app).getPropertyValue("--side-w") : "") || 296;
  return matchMedia("(max-width: 1200px)").matches ? Math.min(w, 260) : w;
}

/**
 * Slide the sidebar out to the left, the work area following it, or play the same move back. While it slides the
 * sidebar lies over the panel's left edge (.side-sliding), so the work area changes width once, when the sidebar is
 * out of the way: hiding, at the start, under the sidebar; showing, at the end. `apply(hidden)` puts the new state
 * in the store; the caller wraps it in flushSync so the panel's columns change before the next frame.
 */
export function slideSide(show: boolean, apply: (hidden: boolean) => void): void {
  if (sliding) return;
  const side = document.querySelector<HTMLElement>(".app > .panel > .sidebar");
  const work = document.querySelector<HTMLElement>(".app > .panel > .work");
  if (still() || !side || !work || typeof side.animate !== "function") {
    apply(!show);
    return;
  }
  const done = () => {
    side.classList.remove("side-sliding");
    side.style.width = "";
    sliding = false;
  };
  // a hidden sidebar is display: none, so its width comes from the column it will get back (App.css: --side-w, at
  // most 260px in a narrower window)
  const w = show ? shownWidth() : side.offsetWidth;
  side.style.width = `${w}px`;
  side.classList.add("side-sliding");
  if (!w || !side.offsetWidth) {
    // nothing to see move (a window too narrow for the sidebar)
    done();
    apply(!show);
    return;
  }
  const opt = timing("--dur-long");
  sliding = true;
  if (show) {
    const a = side.animate([{ transform: `translateX(${-w}px)` }, { transform: "none" }], opt);
    const b = work.animate([{ transform: "none" }, { transform: `translateX(${w}px)` }], opt);
    a.onfinish = () => {
      apply(false);
      b.cancel();
      done();
    };
    a.oncancel = () => {
      apply(false);
      b.cancel();
      done();
    };
  } else {
    apply(true);
    work.animate([{ transform: `translateX(${w}px)` }, { transform: "none" }], opt);
    const a = side.animate([{ transform: "none" }, { transform: `translateX(${-w}px)` }], opt);
    a.onfinish = done;
    a.oncancel = done;
  }
}

/**
 * Where tree rows go between two layouts, by key (data-glide): `moved` holds the rows in both whose top changed, with
 * dy = before - after, in the new order; `entered` the keys only in the new layout, in its order; `left` the keys only
 * in the old one, in its order.
 */
export function glidePlan(
  before: Map<string, number>,
  after: Map<string, number>,
): { moved: Array<[string, number]>; entered: string[]; left: string[] } {
  const moved: Array<[string, number]> = [];
  const entered: string[] = [];
  const left: string[] = [];
  for (const [k, top] of after) {
    const was = before.get(k);
    if (was === undefined) entered.push(k);
    else if (was - top !== 0) moved.push([k, was - top]);
  }
  for (const k of before.keys()) if (!after.has(k)) left.push(k);
  return { moved, entered, left };
}

type Seen = { el: HTMLElement; top: number; left: number; width: number };

/** each shown row's box in the tree's scrolled content, where an absolute child of the tree would sit */
function rows(tree: HTMLElement): Map<string, Seen> {
  const out = new Map<string, Seen>();
  const t = tree.getBoundingClientRect();
  const x0 = t.left + tree.clientLeft - tree.scrollLeft;
  const y0 = t.top + tree.clientTop - tree.scrollTop;
  tree.querySelectorAll<HTMLElement>("[data-glide]").forEach((el) => {
    const k = el.dataset.glide;
    if (k === undefined || out.has(k) || !el.offsetParent) return;
    const r = el.getBoundingClientRect();
    out.set(k, { el, top: r.top - y0, left: r.left - x0, width: r.width });
  });
  return out;
}

const tops = (m: Map<string, Seen>) => new Map([...m].map(([k, v]) => [k, v.top]));

/**
 * A folder opening or closing (FLIP): `change` runs synchronously (flushSync), then the rows that stay glide from
 * where they were, the rows it shows fade in from just above, and the rows it hides fade out where they were, as
 * copies laid over the tree (.tree is position: relative) so the rows under them can move up.
 */
export function glideRows(tree: HTMLElement | null, change: () => void): void {
  if (!tree || still()) {
    change();
    return;
  }
  const was = rows(tree);
  flushSync(change);
  const now = rows(tree);
  const plan = glidePlan(tops(was), tops(now));
  const opt = timing("--dur-long");
  for (const [k, dy] of plan.moved) now.get(k)?.el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], opt);
  for (const k of plan.entered) now.get(k)?.el.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], opt);
  if (!plan.left.length) return;
  const out = timing("--dur-short");
  for (const k of plan.left) {
    const old = was.get(k);
    if (!old) continue;
    const ghost = old.el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("data-glide");
    ghost.removeAttribute("id");
    ghost.removeAttribute("hidden");
    // a checkbox's state is a property, not an attribute: copy it so the fading row shows what it showed
    const boxes = old.el.querySelectorAll("input");
    ghost.querySelectorAll("input").forEach((g, i) => {
      const o = boxes[i];
      if (!o) return;
      g.checked = o.checked;
      g.indeterminate = o.indeterminate;
    });
    ghost.setAttribute("aria-hidden", "true");
    ghost.setAttribute("inert", "");
    Object.assign(ghost.style, { position: "absolute", top: `${old.top}px`, left: `${old.left}px`, width: `${old.width}px`, margin: "0", pointerEvents: "none" });
    tree.appendChild(ghost);
    const a = ghost.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-4px)" }], { ...out, fill: "forwards" });
    a.onfinish = () => ghost.remove();
    a.oncancel = () => ghost.remove();
  }
}
