// Sliding marker for every tab row (.subtabs) and segmented switch (.seg), in one place, like modalExit.ts. After
// voidHTTP's tabSlide, moving only transform, as the preview's page.js does.
//
// Each row draws its marker as a pseudo-element (styles.css: the accent underline for .subtabs, the raised thumb for
// .seg) placed from custom properties set here: --ind-x, --ind-y, --ind-h, the pressed button's box inside the row,
// and --ind-w, the marker's width at rest. When the pressed button changes, the marker slides there keeping its
// resting width and stretches by --ind-s (new width / resting width). When the slide ends it settles at the new width,
// scale 1, with no transition, so a rounded thumb is never left stretched. Rows know nothing about it: this watches
// the DOM and re-measures after any change that can move a button (aria-pressed, a label or count changing, buttons
// added or removed, a resize).
//
// `data-slide` on a row turns the pseudo-element marker on and the button's own marker off. It is "init" when placed
// without motion, and "on" two frames later, when the marker may move. A row with nothing pressed, or one not laid
// out (display: none), has no `data-slide`, and its buttons keep their own static marker.

type Box = { x: number; y: number; w: number; h: number };

/**
 * One measure of a row, pure: the custom properties to set for the pressed button's box. It settles (the exact
 * width, scale 1) when there is no resting width yet, or motion is reduced; otherwise the marker keeps its resting
 * width and stretches by w / rest.
 */
export function slideStep(box: Box, rest: number | undefined, still: boolean): { settle: boolean; vars: Record<string, string> } {
  const settle = rest === undefined || rest <= 0 || still;
  const vars: Record<string, string> = { "--ind-x": `${box.x}px`, "--ind-y": `${box.y}px`, "--ind-h": `${box.h}px` };
  if (settle) {
    vars["--ind-w"] = `${box.w}px`;
    vars["--ind-s"] = "1";
  } else vars["--ind-s"] = String(box.w / (rest as number));
  return { settle, vars };
}

const ROWS = ".subtabs, .seg";
const PRESSED = ':scope > [aria-pressed="true"]';

let installed = false;
let queued = false;
let sized: ResizeObserver | null = null;
const watched = new Set<Element>();
/** each row's marker width at rest */
const rests = new WeakMap<HTMLElement, number>();
/** rows that already listen for their marker's transitionend */
const listening = new WeakSet<HTMLElement>();

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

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

function setVars(row: HTMLElement, vars: Record<string, string>) {
  for (const [k, v] of Object.entries(vars)) if (row.style.getPropertyValue(k) !== v) row.style.setProperty(k, v);
}

/** at rest: the marker takes the exact width, scale 1, with no transition; motion comes back two frames later */
function settle(row: HTMLElement, w: number) {
  rests.set(row, w);
  row.setAttribute("data-slide", "init");
  requestAnimationFrame(() => requestAnimationFrame(() => row.getAttribute("data-slide") === "init" && row.setAttribute("data-slide", "on")));
  if (listening.has(row)) return;
  listening.add(row);
  row.addEventListener("transitionend", (e) => {
    if (!e.pseudoElement || e.propertyName !== "transform") return;
    const b = row.querySelector<HTMLElement>(PRESSED);
    if (!b || !b.offsetWidth) return;
    setVars(row, slideStep({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }, undefined, true).vars);
    settle(row, b.offsetWidth);
  });
}

function measure(row: HTMLElement) {
  watch(row);
  for (const c of row.children) watch(c);
  const btn = row.querySelector<HTMLElement>(PRESSED);
  if (!btn || !btn.offsetWidth) {
    row.removeAttribute("data-slide");
    return;
  }
  // only a marker that may move ("on") slides; one just placed ("init") takes the new box in place
  const rest = row.getAttribute("data-slide") === "on" ? rests.get(row) : undefined;
  const step = slideStep({ x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight }, rest, reduced());
  setVars(row, step.vars);
  if (step.settle) settle(row, btn.offsetWidth);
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
