// Sliding marker for every tab row (.subtabs) and segmented switch (.seg), in one place, like modalExit.ts. The move
// follows ypacapy's SegThumb and SubtabInk; this watches the whole document instead of mounting one per row.
//
// Each row draws its marker as a pseudo-element (styles.css: the accent underline for .subtabs, the raised thumb for
// .seg) placed from custom properties set here: --ind-x, --ind-y, --ind-w, --ind-h, the pressed button's box inside
// the row, and --ind-s, a horizontal scale. The marker always ends at its exact box, scale 1. When the pressed button
// changes it is set there at once and played in from where it was drawn: one frame with no transition at the old
// place (scaled to the old width), then the transition to the new box. Only transform moves, and nothing is swapped
// when the slide ends, so a rounded thumb never jumps. A pick made mid-slide starts from where the marker is drawn at
// that moment, read from its computed transform. A box the marker already has changes nothing: the resize that
// follows a pick (the picked text turns bold) doesn't cut the slide short. Rows know nothing about it: this watches
// the DOM and re-measures after any change that can move a button (aria-pressed, a label or count changing, buttons
// added or removed, a resize).
//
// `data-slide` on a row turns the pseudo-element marker on and the button's own marker off. It is "init" while the
// marker is placed with no transition, and "on" when it may move. A row with nothing pressed, or one not laid out
// (display: none), has no `data-slide`, and its buttons keep their own static marker.

type Box = { x: number; y: number; w: number; h: number };
/** where the marker is drawn now: its left edge, top and drawn width */
export type Seen = { x: number; y: number; w: number };
type Vars = Record<string, string>;

/**
 * One measure of a row, pure. `to` places the marker at the pressed button's box, scale 1. `from`, when the marker
 * should slide, places it where it is drawn now (`seen`), at the new width scaled back to the drawn width; it is drawn
 * once with no transition, then `to` with one. No `from` when there is nothing to slide from (first placement),
 * motion is reduced, the box has no width, or the marker is already there.
 */
export function slideStep(box: Box, seen: Seen | null, still: boolean): { from: Vars | null; to: Vars } {
  const to: Vars = { "--ind-x": `${box.x}px`, "--ind-y": `${box.y}px`, "--ind-w": `${box.w}px`, "--ind-h": `${box.h}px`, "--ind-s": "1" };
  if (!seen || still || box.w <= 0 || seen.w <= 0 || (seen.x === box.x && seen.y === box.y && seen.w === box.w)) return { from: null, to };
  return { from: { ...to, "--ind-x": `${seen.x}px`, "--ind-y": `${seen.y}px`, "--ind-s": String(seen.w / box.w) }, to };
}

const ROWS = ".subtabs, .seg";
const PRESSED = ':scope > [aria-pressed="true"]';

let installed = false;
let queued = false;
let sized: ResizeObserver | null = null;
const watched = new Set<Element>();
/** each row's last target box, so a box the marker already has changes nothing */
const targets = new WeakMap<HTMLElement, string>();

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const pseudo = (row: HTMLElement) => (row.classList.contains("seg") ? "::before" : "::after");

function schedule() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(pass);
}

function watch(el: Element) {
  if (watched.has(el)) return;
  watched.add(el);
  sized?.observe(el);
}

function setVars(row: HTMLElement, vars: Vars) {
  for (const [k, v] of Object.entries(vars)) if (row.style.getPropertyValue(k) !== v) row.style.setProperty(k, v);
}

/** where the marker is drawn now, mid-slide included: its computed transform's x and scale on its width */
function seenAt(row: HTMLElement): Seen | null {
  const w = parseFloat(row.style.getPropertyValue("--ind-w"));
  const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(row, pseudo(row)).transform);
  if (!w || !m) return null;
  const [a, , , , e] = m[1].split(",").map(Number);
  return { x: e, y: parseFloat(row.style.getPropertyValue("--ind-y")) || 0, w: a * w };
}

function measure(row: HTMLElement) {
  watch(row);
  for (const c of row.children) watch(c);
  const btn = row.querySelector<HTMLElement>(PRESSED);
  if (!btn || !btn.offsetWidth) {
    row.removeAttribute("data-slide");
    targets.delete(row);
    return;
  }
  const box = { x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight };
  const key = `${box.x},${box.y},${box.w},${box.h}`;
  if (targets.get(row) === key) return;
  targets.set(row, key);
  const on = row.getAttribute("data-slide") === "on";
  const step = slideStep(box, on ? seenAt(row) : null, reduced());
  if (step.from) {
    // the start, drawn with no transition (reading the computed transform commits it), then the slide to the box
    row.setAttribute("data-slide", "init");
    setVars(row, step.from);
    void getComputedStyle(row, pseudo(row)).transform;
    row.setAttribute("data-slide", "on");
    setVars(row, step.to);
    return;
  }
  setVars(row, step.to);
  if (on) return;
  // placed without motion; motion comes on two frames later
  row.setAttribute("data-slide", "init");
  requestAnimationFrame(() => requestAnimationFrame(() => row.getAttribute("data-slide") === "init" && row.setAttribute("data-slide", "on")));
}

function pass() {
  queued = false;
  for (const el of watched)
    if (!el.isConnected) {
      sized?.unobserve(el);
      watched.delete(el);
    }
  document.querySelectorAll<HTMLElement>(ROWS).forEach(measure);
}

/** Start watching the document's tab rows and segmented switches. Once, from main.tsx. */
export function installTabSlide(): void {
  if (installed) return;
  installed = true;
  sized = new ResizeObserver(() => schedule());
  new MutationObserver(schedule).observe(document.documentElement, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["aria-pressed", "class", "disabled", "hidden", "data-density"],
  });
  document.fonts?.ready.then(schedule);
  schedule();
}
