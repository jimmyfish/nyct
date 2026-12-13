// Right-click menus and the ⋯ buttons that open the same menu. Either one opens store.ctx (CtxHost draws it) and marks
// the row it belongs to with .menu-open, so the row stays lit while its menu is up, as the preview's page.js does.
import type React from "react";
import { useStore } from "../store";
import type { MenuItem } from "../store/types";

/** what a row is, for the .menu-open highlight: the nearest of these around the element that was clicked */
const ROW = ".row, tr, .tab, .ptab, .mode, [data-ctx]";

let marked: Element | null = null;
/** the ⋯ button whose menu is up, so a second click on it closes the menu instead of opening it again */
let opener: Element | null = null;
let watching = false;
function mark(el: Element | null) {
  // the highlight goes when the menu does, however it closed (subscribed on first use, so importing this file
  // never touches the store while it is being built)
  if (!watching) {
    watching = true;
    useStore.subscribe((s, prev) => {
      if (prev.ctx && !s.ctx) {
        mark(null);
        opener = null;
      }
    });
  }
  marked?.classList.remove("menu-open");
  marked = el;
  marked?.classList.add("menu-open");
}

/** Separators that end up together or at an edge (items left out on one row) are dropped. */
export function tidy(items: MenuItem[]): MenuItem[] {
  const out: MenuItem[] = [];
  for (const it of items) {
    if (it === "-" && (!out.length || out[out.length - 1] === "-")) continue;
    out.push(it);
  }
  while (out[out.length - 1] === "-") out.pop();
  return out;
}

/** a right-click: no browser menu; this one at the pointer */
export function ctxAt(e: React.MouseEvent, items: MenuItem[]) {
  e.preventDefault();
  e.stopPropagation();
  const list = tidy(items);
  if (!list.length) return;
  mark((e.currentTarget as Element).closest(ROW) ?? (e.currentTarget as Element));
  opener = null;
  useStore.getState().openCtx(e.clientX, e.clientY, list);
}

/** a ⋯ button: the same menu, under the button. Clicked again while its menu is up, it closes the menu */
export function ctxBelow(el: HTMLElement, items: MenuItem[]) {
  const st = useStore.getState();
  if (st.ctx && opener === el) {
    st.closeCtx();
    return;
  }
  const list = tidy(items);
  if (!list.length) return;
  const r = el.getBoundingClientRect();
  mark(el.parentElement?.closest(ROW) ?? el);
  useStore.getState().openCtx(r.left, r.bottom + 4, list);
  opener = el;
}

/** true when the node is the ⋯ button whose menu is up, or inside it: a press there is left to its click (CtxHost) */
export const onOpener = (n: Node) => !!opener?.contains(n);

/** copies text, quietly; a refusal (no focus, no permission) says so */
export function copyText(text: string) {
  navigator.clipboard.writeText(text).catch(() => useStore.getState().notify({ tone: "warn", text: "Couldn't copy to the clipboard" }));
}
