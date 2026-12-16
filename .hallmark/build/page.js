// Interactions for the nyct preview: theme switch, screen picker, menus, asks, switch branch, line picking,
// the summary counter, select-all, row selection and the command log. Runs in the browser.
// A plain script in its own scope, not a module: browsers refuse module scripts on file:// pages, which left the preview static
(() => {
"use strict";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
// the script is running: rules that hide something until the script moves it are scoped under .js, so the page reads with scripting off
root.classList.add("js");

// ---------- preview chrome, and the theme as ypacapy's common.js keeps it ----------
// Auto/Light/Dark plus a colour scheme per appearance. The bar's Light/Dark stands in for the Mac's appearance.
const { BUILTIN, DEFAULT_SCHEME, findScheme, isDark, schemeTokens, schemeSwatch, SCHEMES } = window.NyctThemes;
const TH_DEF = { mode: "auto", light: DEFAULT_SCHEME.light, dark: DEFAULT_SCHEME.dark, os: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light" };
const st = (() => { try { return { ...TH_DEF, ...JSON.parse(localStorage.getItem("nyct-pv-look")) }; } catch { return { ...TH_DEF }; } })();
const saveLook = () => { try { localStorage.setItem("nyct-pv-look", JSON.stringify(st)); } catch {} };
$$("[data-theme-set]").forEach((b) => b.addEventListener("click", () => { st.os = b.dataset.themeSet; applyLook(); }));
$("[data-pv-screen]")?.addEventListener("change", (e) => { location.href = e.target.value; });
// the screen's states, as in ypacapy: a picker, ◁ ▷ beside it, and [ and ] from the keyboard
const pvState = $("[data-pv-state]");
const pvStep = (d) => { const o = pvState?.options[pvState.selectedIndex + d]; if (o) location.href = o.value; };
pvState?.addEventListener("change", () => { location.href = pvState.value; });
document.querySelectorAll("[data-pv-step]").forEach((b) => b.addEventListener("click", () => pvStep(Number(b.dataset.pvStep))));
document.addEventListener("keydown", (e) => {
  if (!pvState || e.metaKey || e.ctrlKey || e.altKey || (e.key !== "[" && e.key !== "]")) return;
  if (e.target.closest("input, textarea, select, [contenteditable]")) return;
  e.preventDefault(); pvStep(e.key === "[" ? -1 : 1);
});

// ---------- menus on the joined buttons ----------
function closeMenus(except) {
  $$(".menu").forEach((m) => { if (m !== except) m.hidden = true; });
  $$(".menu-open").forEach((el) => el.classList.remove("menu-open"));
  $$("[data-menu]").forEach((b) => { if (!except || b.dataset.menu !== except.id.slice(5)) b.setAttribute("aria-expanded", "false"); });
}
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-menu]");
  if (t && t.getAttribute("aria-disabled") !== "true") {
    const m = document.getElementById(`menu-${t.dataset.menu}`);
    const open = m.hidden;
    closeMenus(open ? m : null);
    m.hidden = !open;
    t.setAttribute("aria-expanded", String(open));
    if (open) m.querySelector("button")?.focus();
    return;
  }
  if (!e.target.closest(".menu")) closeMenus();
  else if (e.target.closest(".menu button")) closeMenus();
});

// ---------- right-click menus, and the row's ⋯ button opening the same menu ----------
function openCtx(target, x, y) {
  const m = document.getElementById(`ctx-${target.dataset.ctx}`);
  if (!m) return;
  closeMenus();
  m.querySelectorAll("[data-only]").forEach((b) => { b.hidden = !(`${b.dataset.only}` in target.dataset); });
  m.querySelectorAll("[data-not]").forEach((b) => { b.hidden = `${b.dataset.not}` in target.dataset; });
  // a run of hidden items can leave two rules together or one at an edge
  const kids = [...m.children];
  kids.forEach((k) => { if (k.tagName === "HR") k.hidden = false; });
  let prevVisible = null;
  kids.forEach((k) => { if (k.hidden) return; if (k.tagName === "HR" && (!prevVisible || prevVisible.tagName === "HR")) k.hidden = true; else prevVisible = k; });
  if (prevVisible?.tagName === "HR") prevVisible.hidden = true;
  m.hidden = false;
  const r = m.getBoundingClientRect();
  m.style.left = `${Math.min(x, innerWidth - r.width - 8)}px`;
  m.style.top = `${Math.min(y, innerHeight - r.height - 8)}px`;
  $$(".menu-open").forEach((el) => el.classList.remove("menu-open"));
  target.classList.add("menu-open");
  m.querySelector("button:not([hidden])")?.focus();
}
document.addEventListener("contextmenu", (e) => {
  if (e.target.closest("input, textarea, .pv-bar")) return;
  if (!e.target.closest(".app")) return;
  e.preventDefault(); // a desktop app has no browser menu
  const t = e.target.closest("[data-ctx]");
  if (t) openCtx(t, e.clientX, e.clientY); else closeMenus();
});
document.addEventListener("click", (e) => {
  const more = e.target.closest(".row-more");
  if (!more) return;
  e.stopPropagation();
  // clicked again while its menu is up: the menu closes
  if (more.closest("[data-ctx]")?.classList.contains("menu-open")) { closeMenus(); return; }
  const r = more.getBoundingClientRect();
  openCtx(more.closest("[data-ctx]"), r.left, r.bottom + 4);
}, true);

document.addEventListener("click", (e) => { const h = e.target.closest("[data-href]"); if (h) location.href = h.dataset.href; });

// ---------- fonts: ypacapy's SetPicker (its page-settings.js, as it is), on nyct's font tokens ----------
// A pick sets --font-ui, --font-mono and the two sizes on the root, so the whole app changes at once. The preview
// keeps the picks in localStorage so they carry from screen to screen, as ypacapy's preview carries them in the URL.
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ico = (n) => `<svg aria-hidden="true" class="ico"><use href="#i-${n}"/></svg>`;
const FALLBACK = { "--font-ui": "ui-sans-serif, system-ui, sans-serif", "--font-mono": "ui-monospace, monospace" };
const fonts = (() => { try { return JSON.parse(localStorage.getItem("nyct-pv-fonts")) || {}; } catch { return {}; } })();
function setFont(prop, v) {
  if (v) fonts[prop] = v; else delete fonts[prop];
  if (v) root.style.setProperty(prop, v); else root.style.removeProperty(prop);
  try { localStorage.setItem("nyct-pv-fonts", JSON.stringify(fonts)); } catch {}
}
Object.entries(fonts).forEach(([p, v]) => root.style.setProperty(p, v));
$("#set-reset")?.addEventListener("click", () => {
  Object.keys(fonts).forEach((p) => setFont(p, ""));
  Object.assign(st, { mode: TH_DEF.mode, light: TH_DEF.light, dark: TH_DEF.dark }); applyLook();
});
// Font and size pickers, SetPicker on the scheme picker's look: a trigger, a menu fixed under it. A font
// menu searches (every word must hit the family), lists the default first, then the families in their own face, and
// offers Use "…" for a family the scan missed. Arrows move, Enter or a click picks, Esc and Tab close the menu only.
// The highlighted font or size shows on the sample below until the menu closes.
const FP_ALL = ["American Typewriter", "Andale Mono", "Arial", "Avenir", "Avenir Next", "Baskerville", "Charter", "Courier New", "Didot", "Futura", "Georgia", "Gill Sans", "Helvetica Neue", "Hoefler Text", "Inter", "Iowan Old Style", "JetBrains Mono", "Menlo", "Monaco", "Optima", "Palatino", "PT Mono", "PT Sans", "PT Serif", "Rockwell", "SF Mono", "SF Pro", "Times New Roman", "Trebuchet MS", "Verdana"];
const FP_MONO = ["Andale Mono", "Courier New", "JetBrains Mono", "Menlo", "Monaco", "PT Mono", "SF Mono"];
const FP_MONO_PROPS = ["--font-table", "--font-mono"];
const fp = { w: null, q: "", active: 0 };
const fpFace = (f, prop) => `"${f.replace(/"/g, "")}", ${FP_MONO_PROPS.includes(prop) ? "monospace" : "sans-serif"}`;
const fpFamily = (prop) => (fonts[prop] || "").match(/^"([^"]+)"/)?.[1] ?? "";
const fpValue = (w) => (w.dataset.sizes ? String(parseInt(fonts[w.dataset.prop], 10) || w.dataset.def) : fpFamily(w.dataset.prop));
function fpItems(w) {
  if (w.dataset.sizes) return w.dataset.sizes.split(",").map((n) => ({ value: n, label: n, meta: n === w.dataset.def ? "default" : "" }));
  const prop = w.dataset.prop, words = fp.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows = words.length ? [] : [{ value: "", label: w.dataset.ph, group: "Default", unset: true }];
  const list = w.dataset.list === "mono" ? FP_MONO : FP_ALL;
  for (const f of list) if (words.every((x) => f.toLowerCase().includes(x))) rows.push({ value: f, label: f, group: w.dataset.list === "mono" ? "Monospaced" : "Installed", face: fpFace(f, prop) });
  const typed = fp.q.trim();
  if (typed && !list.some((f) => f.toLowerCase() === typed.toLowerCase())) rows.push({ value: typed, label: typed, use: true });
  return rows;
}
const fpHit = (name) => {
  const w = fp.q.trim().toLowerCase().split(/\s+/)[0];
  const i = w ? name.toLowerCase().indexOf(w) : -1;
  return i < 0 ? esc(name) : `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + w.length))}</mark>${esc(name.slice(i + w.length))}`;
};
// the triggers show what is saved: the family in its own face, or the default muted; the size as a number
function fpFaces() {
  $$("[data-fp]").forEach((w) => {
    const n = $(".ths-trigger .name", w), v = fpValue(w);
    if (w.dataset.sizes) { n.textContent = v; return; }
    n.textContent = v || w.dataset.ph;
    n.classList.toggle("unset", !v);
    n.style.fontFamily = v ? fpFace(v, w.dataset.prop) : "";
  });
}
// what the highlighted row would set, on the sample only
function fpPeek(v) {
  $$("[data-peek]").forEach((el) => { if (el.dataset.base === undefined) el.dataset.base = el.getAttribute("style") ?? ""; el.setAttribute("style", el.dataset.base); });
  if (!fp.w || v == null) return;
  const prop = fp.w.dataset.prop, el = $$("[data-peek]").find((x) => x.dataset.peek.split(" ").includes(prop));
  if (!el) return;
  if (fp.w.dataset.sizes) el.style.fontSize = `${v}px`;
  else el.style.fontFamily = v ? fpFace(v, prop) : FALLBACK[prop];
}
function fpRender() {
  $$(".fp-menu").forEach((m) => m.remove());
  $$("[data-fp] [data-fp-open]").forEach((b) => b.setAttribute("aria-expanded", String(!!fp.w && b.closest("[data-fp]") === fp.w)));
  if (!fp.w) return;
  const w = fp.w, sized = !!w.dataset.sizes, list = fpItems(w), cur = fpValue(w), label = w.dataset.label;
  const search = sized ? "" : `<div class="search">${ico("search")}<input class="field" id="fp-q" placeholder="Search fonts" aria-label="Search fonts" aria-controls="fp-list" aria-activedescendant="fp-o${fp.active}" spellcheck="false" autocomplete="off" value="${esc(fp.q)}"></div>`;
  let rows = "";
  list.forEach((x, i) => {
    if (x.group && x.group !== list[i - 1]?.group) rows += `<div class="ths-group">${esc(x.group)}</div>`;
    const on = !x.use && x.value === cur;
    rows += `<button type="button" role="option" id="fp-o${i}" data-fp-i="${i}" aria-selected="${on}" class="${i === fp.active ? "active" : ""}">${
      x.use ? `${ico("plus")}<span class="name use">Use <q>${esc(x.label)}</q></span>`
      : `${on ? ico("check") : '<span class="tick-gap"></span>'}<span class="name${x.unset ? " unset" : ""}"${x.face ? ` style="font-family:${esc(x.face)}"` : ""}>${sized ? esc(x.label) : fpHit(x.label)}</span>${x.meta ? `<span class="meta">${x.meta}</span>` : ""}`}</button>`;
  });
  const body = list.length ? `<div class="ths-list" id="fp-list" role="listbox" aria-label="${esc(label)}"${sized ? ` tabindex="-1" aria-activedescendant="fp-o${fp.active}"` : ""}>${rows}</div>` : '<div class="ths-empty">No font matches</div>';
  w.insertAdjacentHTML("beforeend", `<div class="menu ths-menu fp-menu ${sized ? "set-size-menu" : "set-font-menu"}" role="dialog" aria-label="${esc(label)}">${search}${body}</div>`);
  // below the trigger, right edges lined up; above it, pinned by its bottom edge, when only that side has room
  const menu = $(".fp-menu", w), a = $("[data-fp-open]", w).getBoundingClientRect(), m = menu.getBoundingClientRect();
  const room = innerHeight - a.bottom - 12;
  menu.style.left = `${Math.max(8, a.right - m.width)}px`;
  if (m.height > room && a.top - 12 > room) menu.style.bottom = `${innerHeight - a.top + 4}px`;
  else menu.style.top = `${a.bottom + 4}px`;
  const q = $("#fp-q");
  if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } else $("#fp-list")?.focus();
  fpInView();
}
function fpInView() {
  const l = $("#fp-list"), b = l && $(".active", l);
  if (!b) return;
  const head = b.previousElementSibling;
  const top = head?.classList.contains("ths-group") ? head.offsetTop : b.offsetTop;
  if (top < l.scrollTop) l.scrollTop = top;
  else if (b.offsetTop + b.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = b.offsetTop + b.offsetHeight - l.clientHeight;
}
function fpMove(i) {
  fp.active = i;
  $("#fp-list .active")?.classList.remove("active");
  $(`#fp-o${i}`)?.classList.add("active");
  ($("#fp-q") ?? $("#fp-list"))?.setAttribute("aria-activedescendant", `fp-o${i}`);
  fpInView();
  const x = fpItems(fp.w)[i];
  fpPeek(x && !x.use ? x.value : null);
}
function fpOpen(w) {
  fp.w = w; fp.q = "";
  fp.active = Math.max(0, fpItems(w).findIndex((x) => !x.use && x.value === fpValue(w)));
  fpRender();
}
function fpClose(refocus = true, pick) {
  const w = fp.w; if (!w) return;
  fp.w = null; fp.q = ""; fpPeek(null); fpRender();
  if (pick !== undefined) {
    const prop = w.dataset.prop, v = pick.trim();
    if (w.dataset.sizes) setFont(prop, v === w.dataset.def ? "" : `${v}px`);
    else setFont(prop, v ? fpFace(v, prop).replace(/(monospace|sans-serif)$/, FALLBACK[prop]) : "");
    fpFaces();
  }
  if (refocus) $("[data-fp-open]", w).focus();
}
document.addEventListener("click", (e) => {
  const o = e.target.closest("[data-fp-open]");
  if (o) { const w = o.closest("[data-fp]"); fp.w === w ? fpClose() : fpOpen(w); return; }
  const r = e.target.closest(".fp-menu [data-fp-i]");
  if (r) { const x = fpItems(fp.w)[Number(r.dataset.fpI)]; if (x) fpClose(true, x.value); }
});
document.addEventListener("mousedown", (e) => {
  if (!fp.w) return;
  if (!fp.w.contains(e.target)) { fpClose(false); return; }
  // a press in the list keeps focus in the search, so the arrows still work after a click
  if (e.target.closest(".fp-menu .ths-list")) e.preventDefault();
});
document.addEventListener("mousemove", (e) => {
  const b = e.target.closest(".fp-menu [data-fp-i]");
  if (b && Number(b.dataset.fpI) !== fp.active) fpMove(Number(b.dataset.fpI));
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "fp-q") return;
  fp.q = e.target.value; fp.active = 0; fpPeek(null); fpRender();
});
// fixed where it opened, so the page moving under it closes it; its own list may scroll
const fpDrift = (e) => { if (fp.w && !(e.target instanceof Node && e.target.closest?.(".fp-menu"))) fpClose(false); };
window.addEventListener("scroll", fpDrift, true);
window.addEventListener("resize", fpDrift);
// capture, ahead of Settings' own Escape: Esc here closes the menu only
document.addEventListener("keydown", (e) => {
  if (!fp.w) return;
  const list = fpItems(fp.w), n = list.length;
  if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); fpClose(); return; }
  if (e.key === "Tab") { e.preventDefault(); fpClose(); return; }
  if (e.key === "Enter") { e.preventDefault(); if (list[fp.active]) fpClose(true, list[fp.active].value); return; }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (n) fpMove((fp.active + (e.key === "ArrowDown" ? 1 : n - 1)) % n); }
}, true);
$("#set-reset")?.addEventListener("click", () => setTimeout(fpFaces));
fpFaces();

// ---------- colour scheme picker: ypacapy's (its common.js, as it is) ----------
// A searchable menu per slot. The light slot lists light schemes, the dark slot dark ones (a saved pick of the other
// tone stays listed). Type to filter by name or family, arrows move, Enter or a click picks, Esc puts the saved one
// back. The highlighted scheme shows on the whole page until then.
const ALL = [
  ...Object.entries(BUILTIN).map(([id, b]) => ({ id, name: b.name, family: "nyct", dark: b.dark })),
  ...SCHEMES.map((x) => ({ id: x.id, name: x.name, family: x.family, dark: isDark(x) })),
];
const byId = (id) => ALL.find((x) => x.id === id) ?? ALL[0];
const pk = { open: null, q: "", active: 0, peek: null };
const pool = () => ALL.filter((x) => x.dark === (pk.open === "dark") || x.id === st[pk.open]);
// every word must hit the name or the family: "mono", "gruv", "pro spec"
const matches = () => {
  const words = pk.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return pool().filter((x) => words.every((w) => `${x.name} ${x.family}`.toLowerCase().includes(w)));
};
const hl = (name) => {
  const w = pk.q.trim().toLowerCase().split(/\s+/)[0];
  const i = w ? name.toLowerCase().indexOf(w) : -1;
  return i < 0 ? esc(name) : `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + w.length))}</mark>${esc(name.slice(i + w.length))}`;
};
// A scheme's chip: three lines of code in the scheme's own colours on its background (keyword blue, text, string
// green, number yellow, error red), the scheme as the editor shows it. schemeSwatch gives the background, then green,
// yellow, blue, red; the text colour comes from the scheme (the two built-ins carry tokens.css's ink).
const INK = { "nyct-light": "#0e2949", "nyct-dark": "#e3e8f2" };
const dotsHtml = (id) => {
  const [bg, green, yellow, blue, red] = schemeSwatch(id);
  const fg = INK[id] ?? findScheme(id)?.g.fg ?? INK["nyct-light"];
  return `<span class="scheme-chip" aria-hidden="true" style="--sw-bg:${bg};--sw-fg:${fg};--sw-1:${green};--sw-2:${yellow};--sw-3:${blue};--sw-4:${red}"><span><b class="k"></b><b class="t"></b></span><span><b class="t2"></b><b class="s"></b></span><span><b class="n"></b><b class="e"></b></span></span>`;
};
function menuHtml() {
  const slot = pk.open, list = matches(), tone = slot === "dark" ? "dark" : "light";
  const search = `<div class="search">${ico("search")}<input class="field" id="ths-q" placeholder="Search themes" aria-label="Search themes" aria-controls="ths-list" aria-activedescendant="ths-opt-${pk.active}" spellcheck="false" autocomplete="off" value="${esc(pk.q)}"></div>`;
  if (!list.length) return `<div class="menu ths-menu" role="dialog" aria-label="Pick a ${tone} scheme">${search}<div class="ths-empty">No scheme matches</div></div>`;
  let html = "", fam = null;
  list.forEach((x, i) => {
    if (x.family !== fam) { if (fam !== null) html += "</div>"; fam = x.family; html += `<div role="group" aria-label="${esc(fam)}"><div class="ths-group">${esc(fam)}</div>`; }
    const cur = x.id === st[slot];
    html += `<button type="button" role="option" id="ths-opt-${i}" data-ths-pick="${x.id}" data-i="${i}" aria-selected="${cur}" class="${i === pk.active ? "active" : ""}">${cur ? ico("check") : '<span class="tick-gap"></span>'}${dotsHtml(x.id)}<span class="name">${hl(x.name)}</span></button>`;
  });
  return `<div class="menu ths-menu" role="dialog" aria-label="Pick a ${tone} scheme">${search}<div class="ths-list" id="ths-list" role="listbox" aria-label="${tone === "dark" ? "Dark" : "Light"} schemes">${html}</div></div></div>`;
}
function renderMenu() {
  const caret = $("#ths-q")?.selectionStart;
  $$(".ths-menu").forEach((m) => m.remove());
  $$("[data-ths-open]").forEach((b) => b.setAttribute("aria-expanded", String(b.dataset.thsOpen === pk.open)));
  if (!pk.open) return;
  $(`[data-ths="${pk.open}"]`).insertAdjacentHTML("beforeend", menuHtml());
  // fixed to the window, as SettingsModal: below the trigger, right edges lined up; above it when only that
  // side has room, pinned by its bottom edge so the menu shrinking as the search narrows keeps it against the trigger
  const menu = $(".ths-menu"), a = $(`[data-ths-open="${pk.open}"]`).getBoundingClientRect(), m = menu.getBoundingClientRect();
  const room = innerHeight - a.bottom - 12;
  menu.style.left = `${Math.max(8, a.right - m.width)}px`;
  if (m.height > room && a.top - 12 > room) menu.style.bottom = `${innerHeight - a.top + 4}px`;
  else menu.style.top = `${a.bottom + 4}px`;
  const q = $("#ths-q");
  q.focus(); if (caret != null) q.setSelectionRange(caret, caret);
  keepActiveInView();
}
// scroll the list only (scrollIntoView could move the page, and the page moving closes the menu); a family's first
// row brings its heading along
function keepActiveInView() {
  const l = $(".ths-list"), b = l && $(".active", l);
  if (!b) return;
  const head = b.previousElementSibling;
  const top = head?.classList.contains("ths-group") ? head.offsetTop : b.offsetTop;
  if (top < l.scrollTop) l.scrollTop = top;
  else if (b.offsetTop + b.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = b.offsetTop + b.offsetHeight - l.clientHeight;
}
// opening puts the highlight on the saved scheme; nothing previews until the highlight moves
function openThs(slot) {
  pk.open = slot; pk.q = ""; pk.peek = null;
  pk.active = Math.max(0, pool().findIndex((x) => x.id === st[slot]));
  renderMenu(); applyLook();
}
function closeThs(refocus = true, pick) {
  const slot = pk.open; if (!slot) return;
  if (pick) st[slot] = pick;
  pk.open = null; pk.peek = null; pk.q = "";
  renderMenu(); applyLook();
  if (refocus) $(`[data-ths-open="${slot}"]`)?.focus();
}
const peekActive = () => { const x = matches()[pk.active]; pk.peek = x ? x.id : null; };
document.addEventListener("mousedown", (e) => {
  if (!pk.open) return;
  if (!e.target.closest(".ths")) { closeThs(false); return; }
  // a press in the list keeps focus in the search field, so the arrow keys still work after a click
  if (e.target.closest(".ths-list")) e.preventDefault();
});
// the menu stays where it opened, so the page moving under it (scroll, resize) closes it; its own list may scroll
const drift = (e) => { if (pk.open && !(e.target instanceof Node && e.target.closest?.(".ths-menu"))) closeThs(false); };
window.addEventListener("scroll", drift, true);
window.addEventListener("resize", drift);
document.addEventListener("click", (e) => {
  const p = e.target.closest("[data-ths-pick]"); if (p) { closeThs(true, p.dataset.thsPick); return; }
  const o = e.target.closest("[data-ths-open]"); if (o) pk.open === o.dataset.thsOpen ? closeThs() : openThs(o.dataset.thsOpen);
});
document.addEventListener("mousemove", (e) => {
  const b = e.target.closest(".ths-list [data-i]");
  if (b && Number(b.dataset.i) !== pk.active) setActive(Number(b.dataset.i));
});
// move the highlight in place (no rebuild, so the list keeps its scroll) and show that scheme on the page
function setActive(i) {
  pk.active = i;
  $(".ths-list .active")?.classList.remove("active");
  $(`#ths-opt-${i}`)?.classList.add("active");
  $("#ths-q")?.setAttribute("aria-activedescendant", `ths-opt-${i}`);
  keepActiveInView(); peekActive(); applyLook();
}
document.addEventListener("input", (e) => {
  if (e.target.id !== "ths-q") return;
  pk.q = e.target.value; pk.active = 0; pk.peek = null; renderMenu(); applyLook();
});
// capture phase, ahead of the page's own Escape (which closes Settings): Esc here only closes the menu
document.addEventListener("keydown", (e) => {
  if (!pk.open) return;
  const n = matches().length;
  if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); closeThs(); return; }
  if (e.key === "Tab") { e.preventDefault(); closeThs(); return; }
  if (e.key === "Enter") { e.preventDefault(); const x = matches()[pk.active]; if (x) closeThs(true, x.id); return; }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault(); if (!n) return;
    setActive((pk.active + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
  }
}, true);

let lookSet = [];
function applyLook() {
  const id = pk.peek ?? st[st.mode === "auto" ? st.os : st.mode];
  lookSet.forEach((k) => root.style.removeProperty(k)); lookSet = [];
  const sc = findScheme(id);
  root.dataset.theme = sc ? (isDark(sc) ? "dark" : "light") : BUILTIN[id]?.dark ? "dark" : "light";
  if (sc) Object.entries(schemeTokens(sc)).forEach(([k, v]) => { root.style.setProperty(k, v); lookSet.push(k); });
  // rows: both slots under Auto, one under Light or Dark
  const auto = st.mode === "auto";
  $$("[data-scheme-row]").forEach((row) => {
    const slot = row.dataset.schemeRow;
    row.hidden = !auto && slot !== st.mode;
    if (row.hidden) return;
    $("[data-scheme-label]", row).textContent = auto ? (slot === "light" ? "Light theme" : "Dark theme") : "Color scheme";
    const sd = $("[data-scheme-desc]", row); if (sd) sd.textContent = auto ? `Used while your Mac is ${slot}` : `Any ${slot} scheme`;
    $(".ths-trigger .name", row).textContent = byId(st[slot]).name;
    $(".scheme-chip", row).outerHTML = dotsHtml(st[slot]);
  });
  $$("[data-set-theme]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.setTheme === st.mode)));
  $$("[data-theme-set]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.themeSet === st.os)));
  saveLook();
}
applyLook();

// ---------- settings: one pane at a time; the theme buttons are the real theme switch ----------
document.addEventListener("click", (e) => {
  const sec = e.target.closest("[data-section]");
  if (sec) {
    $$("[data-section]").forEach((b) => b.setAttribute("aria-current", String(b === sec)));
    $$("[data-pane]").forEach((p) => { p.hidden = p.dataset.pane !== sec.dataset.section; });
  }
  const th = e.target.closest("[data-set-theme]");
  if (th) { st.mode = th.dataset.setTheme; applyLook(); }
  const sg = e.target.closest(".set-pane .seg button");
  if (sg && !th) sg.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === sg)));
});
document.addEventListener("change", (e) => {
  const g = e.target.dataset?.enables;
  if (g) $$(`[data-group="${g}"]`).forEach((f) => { f.disabled = !e.target.checked; });
});
addEventListener("DOMContentLoaded", () => { const id = document.body.dataset.openOnLoad; if (id) openAsk(id); });

// ---------- asks and switch branch ----------
let lastFocus = null;
function openAsk(id) {
  const el = document.getElementById(id);
  if (!el) return;
  lastFocus = document.activeElement;
  el.hidden = false;
  const input = $("input[data-filter]", el);
  if (input) { if (!input.hasAttribute("data-keep")) input.value = ""; filter(input); input.focus(); } else $(".ask-act .btn:last-child", el)?.focus();
}
function closeAsk(el) { el.hidden = true; lastFocus?.focus?.(); }
document.addEventListener("click", (e) => {
  const o = e.target.closest("[data-open]");
  if (o) { e.preventDefault(); openAsk(o.dataset.open); return; }
  const c = e.target.closest("[data-close]");
  if (c) { closeAsk(c.closest(".backdrop")); return; }
  if (e.target.classList?.contains("backdrop")) { closeAsk(e.target); return; }
  const li = e.target.closest(".qo-list li[role=option]");
  if (li) closeAsk(li.closest(".backdrop"));
});
function filter(input) {
  const list = document.getElementById(input.dataset.filter);
  const q = input.value.trim().toLowerCase();
  let first = null;
  $$("li[data-name]", list).forEach((li) => { const hit = !q || li.dataset.name.toLowerCase().includes(q); li.hidden = !hit; li.setAttribute("aria-selected", "false"); if (hit && !first) first = li; });
  const create = $("[data-create]", list);
  if (create) { create.hidden = !q || !!first; $("[data-create-name]", create).textContent = input.value.trim(); if (!first && q) first = create; }
  first?.setAttribute("aria-selected", "true");
  // Actions: a group's head shows while any of its rows does; the "no action" line when none does
  $$("li[data-grp]", list).forEach((h) => {
    let n = h.nextElementSibling, any = false;
    while (n && n.matches("li[data-name]")) { if (!n.hidden) any = true; n = n.nextElementSibling; }
    h.hidden = !any;
  });
  const none = $("[data-none]", list);
  if (none) { none.hidden = !!first; $("[data-none-q]", none).textContent = input.value.trim(); }
}
document.addEventListener("input", (e) => {
  if (e.target.matches("input[data-filter]")) filter(e.target);
  if (e.target.name === "summary") count(e.target);
  if (e.target.name === "description") grow(e.target);
});
document.addEventListener("keydown", (e) => {
  const input = e.target.closest?.("input[data-filter]");
  if (input && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
    e.preventDefault();
    const shown = $$("li[role=option]:not([hidden])", document.getElementById(input.dataset.filter));
    const i = shown.findIndex((li) => li.getAttribute("aria-selected") === "true");
    const n = shown[Math.max(0, Math.min(shown.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))];
    shown.forEach((li) => li.setAttribute("aria-selected", String(li === n)));
    n?.scrollIntoView({ block: "nearest" });
  }
  if (input && e.key === "Enter") { e.preventDefault(); closeAsk(input.closest(".backdrop")); }
  if (e.key === "Escape") {
    const open = $$(".backdrop").find((b) => !b.hidden);
    if (open) { closeAsk(open); return; }
    if ($("#log") && logOpen($("#log"))) { toggleLog(false); return; }
    closeMenus();
  }
  const mod = e.metaKey || e.ctrlKey;
  if (!mod) return;
  const k = e.key.toLowerCase();
  if (k === "b") { e.preventDefault(); openAsk("switch"); }
  // ⌘⇧P: Actions, where the page has the box; the same key again closes it
  if (k === "p" && e.shiftKey && !e.altKey && document.getElementById("actions")) {
    e.preventDefault();
    const box = document.getElementById("actions");
    if (box.hidden) openAsk("actions"); else closeAsk(box);
  }
  if (k === "j") { e.preventDefault(); toggleLog(); }
  if (!e.shiftKey && ["1", "2", "3"].includes(k)) { e.preventDefault(); location.href = `./${["changes", "history", "branches"][+k - 1]}.html`; }
});

// ---------- the command log ----------
// Opening, the log rises out of the bar as it fades in: it is shown one frame at its closed place (data-shown
// "false"), then moved to its own. Closing plays that back, inert at once, and hides it when the move ends (as
// ypacapy's console Fold keeps its details mounted until the fold is shut).
let logTimer = 0;
const logOpen = (log) => !log.hidden && log.dataset.shown !== "false";
function toggleLog(force) {
  const log = $("#log");
  if (!log) return;
  const open = logOpen(log);
  const show = force ?? !open;
  if (show === open) return;
  clearTimeout(logTimer);
  $$("[data-open-log]").forEach((b) => b.setAttribute("aria-expanded", String(show)));
  if (show) {
    log.style.setProperty("--log-h", `${logH}px`);
    log.dataset.shown = "false";
    log.hidden = false;
    log.inert = false;
    void log.offsetWidth;
    log.dataset.shown = "true";
  } else {
    log.dataset.shown = "false";
    log.inert = true;
    logTimer = setTimeout(() => { log.hidden = true; }, still() ? 0 : ms("--dur-short"));
  }
}
// Resizing, as ypacapy's console grip: the log's top edge while open, the bar's while closed. The log follows the
// pointer between LOG_MIN and the work area less 200px, with no slide while dragging (data-drag). Dragged under
// LOG_MIN it dims (data-snap); let go there and it closes, keeping the height the drag began with for next time.
// Closed, a drag up past LOG_MIN opens it; a nudge that stays under leaves it closed. Keys on a grip: ↑ opens it or
// makes it taller, ↓ shorter, End closes it. The height is kept (localStorage).
const LOG_MIN = 120, LOG_KEY = "nyct-pv-log-h";
let logH = (() => { try { return Math.max(LOG_MIN, Number(localStorage.getItem(LOG_KEY)) || 260); } catch { return 260; } })();
const logMax = () => Math.max(LOG_MIN, ($(".work")?.clientHeight ?? 600) - 200);
function setLogH(h, keepIt) {
  logH = h;
  $("#log")?.style.setProperty("--log-h", `${h}px`);
  if (keepIt) try { localStorage.setItem(LOG_KEY, String(h)); } catch {}
}
document.addEventListener("pointerdown", (e) => {
  const grip = e.target.closest("[data-log-grip]"), log = $("#log");
  if (!grip || !log || e.button !== 0) return;
  e.preventDefault();
  grip.setPointerCapture(e.pointerId);
  const y0 = e.clientY, start = logH, max = logMax();
  let shut = !logOpen(log), snap = false, h = logH;
  const h0 = shut ? 0 : logH;
  log.dataset.drag = "";
  document.body.classList.add("row-resizing");
  const move = (ev) => {
    const raw = h0 + y0 - ev.clientY;
    snap = raw < LOG_MIN;
    if (shut && snap) return;
    if (snap) log.dataset.snap = ""; else delete log.dataset.snap;
    h = Math.round(Math.max(LOG_MIN, Math.min(max, raw)));
    setLogH(h);
    if (shut) { toggleLog(true); shut = false; }
  };
  const up = (ev) => {
    grip.removeEventListener("pointermove", move);
    grip.removeEventListener("pointerup", up);
    grip.removeEventListener("pointercancel", up);
    document.body.classList.remove("row-resizing");
    delete log.dataset.snap;
    // the drag is over: a close on release slides
    delete log.dataset.drag;
    if (snap && !shut && ev.type === "pointerup") { logH = start; toggleLog(false); h = start; }
    if (!shut) { logH = h; try { localStorage.setItem(LOG_KEY, String(h)); } catch {} }
  };
  grip.addEventListener("pointermove", move);
  grip.addEventListener("pointerup", up);
  grip.addEventListener("pointercancel", up);
});
document.addEventListener("keydown", (e) => {
  const grip = e.target.closest?.("[data-log-grip]"), log = $("#log");
  if (!grip || !log) return;
  if (e.key === "End") { e.preventDefault(); toggleLog(false); return; }
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  e.preventDefault();
  if (!logOpen(log)) { if (e.key === "ArrowUp") toggleLog(true); return; }
  setLogH(Math.round(Math.max(LOG_MIN, Math.min(logMax(), e.key === "ArrowUp" ? logH * 1.1 : logH * 0.9))), true);
});
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-open-log]")) toggleLog();
  if (e.target.closest("[data-close-log]")) toggleLog(false);
});
// ---------- the log's rows, after ypacapy's console history ----------
// A line opens its card: mounted, then one frame later shown, so it unfolds (rows 0fr to 1fr); closing folds it back
// and hides it after --dur-short. Reads and Failed filter the rows; Collapse all folds every open card.
function toggleOut(row, force) {
  const b = row.querySelector(".log-line"), x = row.querySelector(".log-x");
  const show = force ?? b.getAttribute("aria-expanded") !== "true";
  b.setAttribute("aria-expanded", String(show));
  row.toggleAttribute("data-open", show);
  clearTimeout(x._t);
  if (show) {
    x.hidden = false;
    x.inert = false;
    if (still()) { x.dataset.shown = "true"; return; }
    requestAnimationFrame(() => requestAnimationFrame(() => { x.dataset.shown = "true"; }));
  } else {
    x.dataset.shown = "false";
    x.inert = true;
    x._t = setTimeout(() => { x.hidden = true; }, still() ? 0 : ms("--dur-short"));
  }
}
function filterLog() {
  const reads = $("#log [data-reads]")?.getAttribute("aria-pressed") === "true";
  const errs = $("#log [data-errs]")?.getAttribute("aria-pressed") === "true";
  const who = $("#log [data-who][aria-pressed='true']")?.dataset.who ?? "all";
  $$("#log [data-log-row]").forEach((r) => {
    const f = r.dataset.flag;
    r.hidden = (f === "read" && !reads) || (errs && f !== "err") || (who !== "all" && r.dataset.by !== who);
  });
}
document.addEventListener("click", (e) => {
  const whoBtn = e.target.closest("#log [data-who]");
  if (whoBtn) { $$("#log [data-who]").forEach((b) => b.setAttribute("aria-pressed", String(b === whoBtn))); filterLog(); return; }
  const chip = e.target.closest("#log [data-reads], #log [data-errs]");
  if (chip) { chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true")); filterLog(); return; }
  if (e.target.closest("[data-clear-log]")) {
    // drops every row, shown or filtered out; the count goes to 0 and the empty line takes the list's place
    $$("#log [data-log-row]").forEach((r) => r.remove());
    const n = $("#log .log-n");
    if (n) n.textContent = "0";
    $("#log .log-cleared").hidden = false;
    return;
  }
  if (e.target.closest("[data-fold-log]")) { $$("#log [data-log-row][data-open]").forEach((r) => toggleOut(r, false)); return; }
  const copy = e.target.closest("[data-copy-out], [data-copy-cmd]");
  if (copy) {
    const row = copy.closest("[data-log-row]");
    navigator.clipboard?.writeText(copy.matches("[data-copy-out]") ? row.querySelector(".log-full").innerText : row.dataset.cmd);
    copy.title = "Copied";
    setTimeout(() => { copy.title = copy.getAttribute("aria-label"); }, 1400);
    return;
  }
  const line = e.target.closest(".log-line");
  if (line) toggleOut(line.closest("[data-log-row]"));
});
addEventListener("DOMContentLoaded", () => {
  const n = document.body.dataset.logOnLoad;
  if (n == null) return;
  setLogH(Math.min(logMax(), 470), false);
  toggleLog(true);
  const by = document.body.dataset.logWho;
  if (by) { $$("#log [data-who]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.who === by))); filterLog(); }
  String(n).split(",").forEach((i) => { const row = $$("#log [data-log-row]")[Number(i)]; if (row) toggleOut(row, true); });
});

// ---------- the description grows with its text, up to its max-height ----------
function grow(t) { t.style.height = "auto"; t.style.height = `${t.scrollHeight + 2}px`; }

// ---------- the summary counter and select-all ----------
function count(input) {
  const out = $(`[data-count-for="${input.name}"]`);
  if (!out) return;
  const n = input.value.length;
  out.textContent = `${n} of 72`;
  out.classList.toggle("is-over", n > 72);
}
// a folder's box shows what is inside it: checked, unchecked, or mixed
const inside = (f) => $$(".row.file").filter((r) => r.dataset.in === f || r.dataset.in.startsWith(`${f}/`)).map((r) => $("input[type=checkbox]", r));
function syncFolders() {
  $$("input[data-folder-box]").forEach((fb) => {
    const b = inside(fb.closest("[data-folder]").dataset.folder), on = b.filter((x) => x.checked).length;
    fb.checked = on > 0 && on === b.length; fb.indeterminate = on > 0 && on < b.length;
  });
}
function syncAll() {
  syncFolders();
  const all = $("input[data-all]");
  if (!all) return;
  const boxes = $$(".row.file input[type=checkbox]");
  const on = boxes.filter((b) => b.checked).length;
  all.checked = on === boxes.length && on > 0;
  all.indeterminate = on > 0 && on < boxes.length;
  const btn = $(".commit-line button[type=submit]");
  const tail = $(".commit-line .joined-tail");
  const label = $(".row.group .count");
  if (label) label.textContent = `${on} in the commit`;
  if (btn && !btn.closest("[data-screen=conflict]")) {
    btn.lastChild.textContent = on ? `Commit ${on} ${on === 1 ? "file" : "files"}` : "Commit";
    btn.toggleAttribute("aria-disabled", !on); if (on) btn.removeAttribute("aria-disabled"); else btn.setAttribute("aria-disabled", "true");
    if (tail) { if (on) tail.removeAttribute("aria-disabled"); else tail.setAttribute("aria-disabled", "true"); }
  }
}
document.addEventListener("change", (e) => {
  // a box with anything of it in the commit (checked or mixed) leaves it all out; an empty one puts it all in
  const fill = (boxes) => { const on = !boxes.some((b) => b.checked); boxes.forEach((b) => { b.checked = on; }); };
  if (e.target.matches("input[data-all]")) fill($$(".row.file input[type=checkbox]"));
  if (e.target.matches("input[data-folder-box]")) fill(inside(e.target.closest("[data-folder]").dataset.folder));
  if (e.target.closest(".row.file, .row.group, [data-folder]")) syncAll();
});
syncAll();
$$(".commit-line").forEach((f) => f.addEventListener("submit", (e) => e.preventDefault()));

// ---------- selection in the sidebar, subtabs, segments and chips ----------
// open and close: a folder hides every row under its path, a group (Local, origin, Tags) the rows up to the next group
function drawTree(tree) {
  const shut = $$("[data-folder] > .row-main[aria-expanded=false]", tree).map((b) => b.parentElement.dataset.folder);
  let groupShut = false;
  $$(".row", tree).forEach((r) => {
    if (r.matches(".collection")) { groupShut = $(".row-main", r)?.getAttribute("aria-expanded") === "false"; r.hidden = false; return; }
    const at = r.dataset.in;
    r.hidden = groupShut || (at !== undefined && shut.some((f) => at === f || at.startsWith(`${f}/`)));
  });
}
document.addEventListener("click", (e) => {
  const fold = e.target.closest(".tree .row-main[aria-expanded]");
  if (fold) { const tree = fold.closest(".tree"); glide(tree, () => { fold.setAttribute("aria-expanded", String(fold.getAttribute("aria-expanded") !== "true")); drawTree(tree); }); }
});
document.addEventListener("click", (e) => {
  const rm = e.target.closest(".tree .row-main");
  if (rm && !rm.hasAttribute("aria-expanded")) {
    const tree = rm.closest(".tree");
    $$(".row[aria-current]", tree).forEach((r) => r.removeAttribute("aria-current"));
    rm.closest(".row").setAttribute("aria-current", "page");
  }
  const group = e.target.closest("[aria-pressed]");
  if (group && group.parentElement.matches(".subtabs, .seg, .modes") ) {
    $$(":scope > [aria-pressed]", group.parentElement).forEach((b) => b.setAttribute("aria-pressed", String(b === group)));
  }
  const tr = e.target.closest(".grid tbody tr");
  if (tr) $$("tr", tr.parentElement).forEach((r) => r.toggleAttribute("aria-selected", r === tr));
});

// ---------- line picking in the diff ----------
// The unified table holds the picks; the side-by-side table mirrors them by data-k, so either view picks the same lines.
let anchor = null;
const uniRow = (box, k) => $(`.diff-uni tr[data-k="${k}"]`, box);
function drawPick(box) {
  $$(".diff-split .is-pickable", box).forEach((c) => c.classList.toggle("is-picked", !!uniRow(box, c.dataset.k)?.classList.contains("is-picked")));
  const picked = $$(".diff-uni tr.is-picked", box).length;
  const bar = $(".pickbar", box);
  if (!bar) return;
  bar.hidden = !picked;
  $(".pick-n", bar).textContent = `${picked} ${picked === 1 ? "line" : "lines"} picked`;
  $("[data-act=apply-pick]", bar).textContent = `Include ${picked === 1 ? "that line" : `those ${picked} lines`}`;
}
document.addEventListener("mousedown", (e) => {
  const hit = e.target.closest(".diff--pick .is-pickable");
  if (!hit || e.button !== 0) return;
  const box = hit.closest(".diff-box"), tr = uniRow(box, hit.dataset.k);
  if (!tr) return;
  const rows = $$(".diff-uni tr.is-pickable", box);
  if (e.shiftKey && anchor && rows.includes(anchor)) {
    e.preventDefault();
    const [a, b] = [rows.indexOf(anchor), rows.indexOf(tr)].sort((x, y) => x - y);
    rows.slice(a, b + 1).forEach((r) => r.classList.add("is-picked"));
  } else { tr.classList.toggle("is-picked"); anchor = tr; }
  drawPick(box);
});
document.addEventListener("click", (e) => {
  const h = e.target.closest("[data-hunk]");
  if (h) { const box = h.closest(".diff-box"); $$(`.diff-uni tr.is-pickable[data-h="${h.dataset.hunk}"]`, box).forEach((r) => r.classList.add("is-picked")); drawPick(box); }
  const a = e.target.closest("[data-act]");
  if (a && a.closest(".diff-box")) { const box = a.closest(".diff-box"); $$(".diff-uni tr.is-picked", box).forEach((r) => r.classList.remove("is-picked")); drawPick(box); }
});

// ---------- expand arrows on a hunk bar: show the unchanged lines hidden between two hunks, both layouts at once ----------
const EXPAND = 10;
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-exp]");
  if (!b) return;
  const box = b.closest(".diff-box"), g = b.closest("tr").dataset.gapBar;
  $$(".diff-uni, .diff-split", box).forEach((t) => {
    const hid = $$(`tr[data-gap="${g}"][hidden]`, t);
    const show = b.dataset.exp === "all" ? hid : b.dataset.exp === "down" ? hid.slice(0, EXPAND) : hid.slice(-EXPAND);
    show.forEach((r) => { r.hidden = false; });
    // the bar sits where the gap is still hidden (after its last hidden line): lines opened upwards go under it,
    // joined to the hunk below; once nothing is hidden, after every line
    const bar = $(`tr[data-gap-bar="${g}"]:not(.hunk--end)`, t), rest = $$(`tr[data-gap="${g}"]`, t);
    const at = rest.findLast((r) => r.hidden) ?? rest[rest.length - 1];
    if (bar && at) at.after(bar);
  });
  const left = $$(`.diff-uni tr[data-gap="${g}"][hidden]`, box).length;
  $$(`tr[data-gap-bar="${g}"]`, box).forEach((bar) => {
    const cell = $(".hunk-exp", bar);
    // opened to its last line: the arrows go, the bar stays for its header and Include hunk (the tail row goes)
    if (!left) { cell.replaceChildren(); if (bar.matches(".hunk--end")) bar.hidden = true; return; }
    if (left <= EXPAND && cell.children.length > 1) { const one = cell.children[0]; one.dataset.exp = "all"; one.title = one.ariaLabel = `Show the ${left} hidden lines`; cell.children[1].remove(); }
    $$("[data-exp=up], [data-exp=down]", cell).forEach((x) => { const n = Math.min(left, EXPAND); x.title = x.ariaLabel = x.dataset.exp === "up" ? `Show ${n} more lines above` : `Show ${n} more lines below`; });
  });
});

// ---------- diff layout: Unified or Side by side, from any Diff layout switch (the screens' and Settings') ----------
function setLayout(split) {
  $$(".diff-box").forEach((b) => { b.dataset.layout = split ? "split" : "unified"; });
  $$('[aria-label="Diff layout"]').forEach((g) => $$("button", g).forEach((b, i) => b.setAttribute("aria-pressed", String(i === (split ? 1 : 0)))));
  try { localStorage.setItem("nyct-pv-diff", split ? "split" : "unified"); } catch {}
  syncWrap();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest('[aria-label="Diff layout"] button');
  if (b) setLayout(b === $$("button", b.parentElement)[1]);
});
try { setLayout(localStorage.getItem("nyct-pv-diff") === "split"); } catch { setLayout(false); }

// ---------- word wrap: from any wrap button on a diff toolbar, or Settings > Diffs > Wrap long lines ----------
// Side by side always wraps: there the button shows pressed and is disabled, and the setting waits for Unified.
// Reads both from the page's diff box, so it can run from setLayout before setWrap has.
function syncWrap() {
  const box = document.querySelector(".diff-box");
  const split = box?.dataset.layout === "split", on = box?.dataset.wrap === "on";
  $$("button[data-wrap]").forEach((b) => {
    b.setAttribute("aria-pressed", String(split || on));
    b.disabled = split;
    b.title = split ? "Side by side always wraps" : "Wrap long lines";
  });
}
function setWrap(on) {
  $$(".diff-box").forEach((b) => { b.dataset.wrap = on ? "on" : "off"; });
  const sw = document.getElementById("set-diff-wrap"); if (sw) sw.checked = on;
  try { localStorage.setItem("nyct-pv-wrap", on ? "on" : "off"); } catch {}
  syncWrap();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-wrap]");
  if (b) setWrap(b.getAttribute("aria-pressed") !== "true");
});
document.addEventListener("change", (e) => { if (e.target.id === "set-diff-wrap") setWrap(e.target.checked); });
try { setWrap(localStorage.getItem("nyct-pv-wrap") === "on"); } catch { setWrap(false); }



// ---------- motion: one place for the moves that are not plain CSS transitions ----------
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const tok = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const ms = (n) => parseFloat(tok(n)) || 0;

// Sliding marker for every tab row (.subtabs) and segmented switch (.seg), after voidHTTP's src/lib/tabSlide.ts.
// The row's pseudo-element marker is placed from --ind-x/y/w/h, the pressed button's box; when the pressed button
// changes the marker slides. As ypacapy's SegThumb and SubtabInk: the marker is set at the new box at once (scale 1)
// and played in from where it is drawn, one frame with no transition at the old place scaled to the old width, then
// the transition. Nothing is swapped when the slide ends, so a rounded thumb never jumps; a pick mid-slide starts from
// the drawn place (the computed transform); a box the marker already has changes nothing. data-slide is "init" while
// placed without motion, "on" while it may move.
(() => {
  let queued = false;
  const watched = new Set();
  const sized = new ResizeObserver(() => schedule());
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(pass); } };
  const watch = (el) => { if (!watched.has(el)) { watched.add(el); sized.observe(el); } };
  const pseudo = (row) => (row.classList.contains("seg") ? "::before" : "::after");
  const setVars = (row, vars) => { for (const [k, v] of Object.entries(vars)) if (row.style.getPropertyValue(k) !== v) row.style.setProperty(k, v); };
  function seenAt(row) {
    const w = parseFloat(row.style.getPropertyValue("--ind-w"));
    const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(row, pseudo(row)).transform);
    if (!w || !m) return null;
    const [a, , , , e] = m[1].split(",").map(Number);
    return { x: e, y: parseFloat(row.style.getPropertyValue("--ind-y")) || 0, w: a * w };
  }
  function measure(row) {
    watch(row); for (const c of row.children) watch(c);
    const btn = row.querySelector(':scope > [aria-pressed="true"]');
    if (!btn || !btn.offsetWidth) { row.removeAttribute("data-slide"); row._target = null; return; }
    const box = { x: btn.offsetLeft, y: btn.offsetTop, w: btn.offsetWidth, h: btn.offsetHeight };
    const key = `${box.x},${box.y},${box.w},${box.h}`;
    if (row._target === key) return;
    row._target = key;
    const on = row.getAttribute("data-slide") === "on";
    const s = on ? seenAt(row) : null;
    const to = { "--ind-x": `${box.x}px`, "--ind-y": `${box.y}px`, "--ind-w": `${box.w}px`, "--ind-h": `${box.h}px`, "--ind-s": "1" };
    if (s && !still() && s.w > 0 && !(s.x === box.x && s.y === box.y && s.w === box.w)) {
      row.setAttribute("data-slide", "init");
      setVars(row, { ...to, "--ind-x": `${s.x}px`, "--ind-y": `${s.y}px`, "--ind-s": String(s.w / box.w) });
      void getComputedStyle(row, pseudo(row)).transform;
      row.setAttribute("data-slide", "on");
      setVars(row, to);
      return;
    }
    setVars(row, to);
    if (on) return;
    row.setAttribute("data-slide", "init");
    requestAnimationFrame(() => requestAnimationFrame(() => row.getAttribute("data-slide") === "init" && row.setAttribute("data-slide", "on")));
  }
  function pass() {
    queued = false;
    for (const el of watched) if (!el.isConnected) { sized.unobserve(el); watched.delete(el); }
    $$(".subtabs, .seg").forEach(measure);
  }
  new MutationObserver(schedule).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["aria-pressed", "class", "disabled", "hidden", "data-density"] });
  document.fonts?.ready.then(schedule);
  schedule();
})();

// The sidebar slides out to the left and the work area follows it; showing it plays the same move back. Only
// transforms move: while it slides the sidebar lies over the panel's edge, and the work area changes width once,
// when the sidebar is fully out of the way (hiding: at the start, under the sidebar; showing: at the end).
let sliding = false;
function setSide(show) {
  const panel = $(".panel"), side = $(".panel > .sidebar"), work = $(".panel > .work"), tg = $(".side-toggle");
  if (!panel || !side || sliding || show === (panel.dataset.side !== "hidden")) return;
  const label = show ? "Hide the sidebar  ⌘\\" : "Show the sidebar  ⌘\\";
  if (tg) { tg.setAttribute("aria-label", label); tg.title = label; $("use", tg)?.setAttribute("href", show ? "#i-panel-left-close" : "#i-panel-left-open"); }
  const w = side.offsetWidth || 296;
  const done = () => { side.classList.remove("side-sliding"); side.style.width = ""; sliding = false; };
  if (still()) { if (show) delete panel.dataset.side; else panel.dataset.side = "hidden"; return; }
  const opt = { duration: ms("--dur-long"), easing: tok("--ease-out") };
  sliding = true;
  side.style.width = `${w}px`;
  side.classList.add("side-sliding");
  if (show) {
    const a = side.animate([{ transform: `translateX(${-w}px)` }, { transform: "none" }], opt);
    work.animate([{ transform: "none" }, { transform: `translateX(${w}px)` }], opt);
    a.onfinish = () => { delete panel.dataset.side; work.getAnimations().forEach((x) => x.cancel()); done(); };
  } else {
    panel.dataset.side = "hidden";
    work.animate([{ transform: `translateX(${w}px)` }, { transform: "none" }], opt);
    side.animate([{ transform: "none" }, { transform: `translateX(${-w}px)` }], opt).onfinish = done;
  }
}
document.addEventListener("click", (e) => { if (e.target.closest(".side-toggle")) setSide($(".panel")?.dataset.side === "hidden"); });
document.addEventListener("keydown", (e) => { if ((e.metaKey || e.ctrlKey) && e.key === "\\") { e.preventDefault(); setSide($(".panel")?.dataset.side === "hidden"); } });

// A folder opening or closing: the rows that stay glide to their new place, the rows it shows fade in from just
// above, and the rows it hides fade out where they were, laid over the tree so the rows under them can move up.
const TREE_ROWS = ":scope > .row";
function glide(tree, change) {
  if (still()) return change();
  const was = new Map($$(TREE_ROWS, tree).filter((r) => !r.hidden).map((r) => [r, r.offsetTop]));
  change();
  const opt = { duration: ms("--dur-long"), easing: tok("--ease-out") };
  const now = $$(TREE_ROWS, tree).filter((r) => !r.hidden);
  now.forEach((r) => {
    const top = was.get(r);
    if (top === undefined) r.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], opt);
    else if (top !== r.offsetTop) r.animate([{ transform: `translateY(${top - r.offsetTop}px)` }, { transform: "none" }], opt);
  });
  for (const [r, top] of was) {
    if (!r.hidden) continue;
    r.hidden = false;
    Object.assign(r.style, { position: "absolute", top: `${top}px`, left: `${r.offsetLeft}px`, width: `${tree.clientWidth - 2 * r.offsetLeft}px`, pointerEvents: "none" });
    r.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-4px)" }], { duration: ms("--dur-short"), easing: tok("--ease-out"), fill: "forwards" }).onfinish = () => {
      ["position", "top", "left", "width", "pointer-events"].forEach((k) => r.style.removeProperty(k));
      r.hidden = true;
      r.getAnimations().forEach((x) => x.cancel());
    };
  }
}

// Collapse all / Expand all in a sidebar's heading (voidHTTP's): any folder or group open → it closes them all; all
// closed → it opens them all. The button says which it will do, and follows single folders opened or closed by hand.
function syncFoldAll(side) {
  const btn = $("[data-fold-all]", side), tree = $(".tree", side);
  if (!btn || !tree) return;
  const anyOpen = $$('.row-main[aria-expanded="true"]', tree).length > 0;
  const label = anyOpen ? "Collapse all" : "Expand all";
  btn.title = label; btn.setAttribute("aria-label", label);
  $("use", btn)?.setAttribute("href", anyOpen ? "#i-chevrons-down-up" : "#i-chevrons-up-down");
}
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-fold-all]");
  const side = (btn ?? e.target.closest(".tree .row-main[aria-expanded]"))?.closest(".sidebar");
  if (!side) return;
  if (btn) {
    const tree = $(".tree", side), carets = $$(".row-main[aria-expanded]", tree);
    const open = !carets.some((c) => c.getAttribute("aria-expanded") === "true");
    glide(tree, () => { carets.forEach((c) => c.setAttribute("aria-expanded", String(open))); drawTree(tree); });
  }
  syncFoldAll(side);
});
$$(".sidebar").forEach(syncFoldAll);

// Folders remember being open or closed: each tree's closed folders and groups are kept per screen (the app keeps them
// per repository in repositories.toml) and closed again when the screen opens.
const foldKey = () => `nyct-preview-folds:${location.pathname}`;
const caretId = (c) => { const r = c.closest(".row"); return r.dataset.folder ? `f:${r.dataset.folder}` : `g:${$(".name, .group-name", c)?.textContent.trim() ?? ""}`; };
function saveFolds() {
  const shut = $$('.sidebar .tree .row-main[aria-expanded="false"]').map(caretId);
  try { localStorage.setItem(foldKey(), JSON.stringify(shut)); } catch {}
}
(() => {
  let shut = [];
  try { shut = JSON.parse(localStorage.getItem(foldKey()) ?? "[]"); } catch {}
  if (!shut.length) return;
  $$(".sidebar .tree").forEach((tree) => {
    $$(".row-main[aria-expanded]", tree).forEach((c) => { if (shut.includes(caretId(c))) c.setAttribute("aria-expanded", "false"); });
    drawTree(tree);
  });
  $$(".sidebar").forEach(syncFoldAll);
})();
document.addEventListener("click", (e) => { if (e.target.closest("[data-fold-all], .tree .row-main[aria-expanded]")) saveFolds(); });

// ---------- Home: type to find a repository, arrows to move, Enter to open, Esc to clear ----------
{
  const input = $("[data-home-filter]");
  if (input) {
    const tiles = [...document.querySelectorAll("[data-home-item]")];
    const shelves = [...document.querySelectorAll("[data-shelf]")];
    const none = $("[data-home-none]"), qOut = $("[data-home-q]");
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    let cur = 0;
    const visible = () => tiles.filter((t) => !t.parentElement.hidden);
    const pick = (i) => { const v = visible(); tiles.forEach((t) => t.removeAttribute("data-current")); if (!v.length || !input.value) return; cur = (i + v.length) % v.length; v[cur].setAttribute("data-current", ""); };
    const run = () => {
      const q = input.value.trim().toLowerCase();
      for (const t of tiles) {
        const name = t.dataset.name, i = q ? name.toLowerCase().indexOf(q) : -1;
        t.parentElement.hidden = !!q && i < 0;
        t.querySelector("[data-home-name]").innerHTML = i < 0 ? esc(name) : `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + q.length))}</mark>${esc(name.slice(i + q.length))}`;
      }
      // a shelf with no match left folds away
      for (const sh of shelves) sh.hidden = !!q && !sh.querySelector("li:not([hidden])");
      if (none) { none.hidden = !q || visible().length > 0; if (qOut) qOut.textContent = input.value.trim(); }
      pick(0);
    };
    input.addEventListener("input", run);
    input.addEventListener("keydown", (e) => {
      // ← and → stay with the field, to move the caret and mend a typo; ↑ and ↓ move the ring
      if (e.key === "ArrowDown") { e.preventDefault(); pick(cur + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); pick(cur - 1); }
      else if (e.key === "Enter") { const t = $("[data-home-item][data-current]") || visible()[0]; if (t) location.href = t.href; }
      else if (e.key === "Escape") { input.value = ""; run(); }
    });
  }
}
// ---------- Tabs: moving a tab, and where it lands ----------
// Press a repository tab and drag: a copy lifts and follows the pointer, the tab's own place in the row becomes a
// dashed slot that moves as you go, and the tabs it passes slide aside (each one played from where it was drawn to
// its new place). Let go and the copy settles into the slot; Esc puts the tab back where it started. A superproject's
// tab carries its whole group; a submodule moves only among its group's submodules and its copy stops at the group's
// ends; a tab outside a group lands before or after it, never inside. ⌥⇧← and ⌥⇧→ move the focused tab by the same rules.
// Double-clicking a superproject's tab collapses its group (again expands it); a grouped tab's right-click menu has
// Collapse group, a collapsed one's Expand group. A group collapsed by hand keeps it: open one of its tabs and it shows
// them while you are there, leave and it folds again. With two or more groups, opening one folds the others.
{
  const row = $("[data-tab-row]");
  if (row) {
    const bar = row.closest(".app-strip");
    const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    // what moves: a superproject's whole group, or the tab itself
    const unitOf = (tab) => (tab.hasAttribute("data-head") ? tab.parentElement : tab);
    // what it moves among: a submodule among its group's submodules, anything else among the row's tabs and groups
    const peersOf = (unit) => (unit.matches("[data-sub]") ? $$(":scope > [data-sub]", unit.parentElement) : $$(":scope > .ptab--project, :scope > .ptab-group", row));
    // a box's left edge in the layout, without the slide it may be in the middle of
    const layoutLeft = (el) => el.getBoundingClientRect().left - new DOMMatrixReadOnly(getComputedStyle(el).transform).m41;
    // run a DOM move, then slide every element that moved from where it was drawn to its new place
    const flip = (els, change) => {
      const was = new Map(els.map((el) => [el, el.getBoundingClientRect().left]));
      change();
      if (still()) return;
      for (const el of els) { el.style.transition = "none"; el.style.transform = ""; }
      const dx = new Map(els.map((el) => [el, was.get(el) - el.getBoundingClientRect().left]));
      for (const el of els) if (dx.get(el)) el.style.transform = `translateX(${dx.get(el)}px)`;
      row.getBoundingClientRect();
      for (const el of els) { el.style.transition = ""; el.style.transform = ""; }
    };
    // the drag states the static pages open with go once a real drag starts
    const clearStatic = () => {
      $$(".ptab-ghost--static").forEach((g) => g.remove());
      $$("[data-tab-slot]", row).forEach((el) => el.removeAttribute("data-tab-slot"));
      $$("[data-drag-scope]", row).forEach((el) => el.removeAttribute("data-drag-scope"));
      row.removeAttribute("data-drag");
    };

    let drag = null, swallowClick = false;
    row.addEventListener("dragstart", (e) => e.preventDefault());
    row.addEventListener("pointerdown", (e) => {
      const tab = e.target.closest(".ptab--project");
      if (!tab || e.button !== 0 || e.target.closest(".ptab-close")) return;
      drag = { unit: unitOf(tab), x0: e.clientX, id: e.pointerId, on: false };
    });
    const start = (e) => {
      clearStatic();
      const { unit } = drag;
      const peers = peersOf(unit), others = peers.filter((p) => p !== unit);
      const r = unit.getBoundingClientRect(), s = bar.getBoundingClientRect();
      const ghost = unit.cloneNode(true);
      ghost.classList.add("ptab-ghost");
      for (const el of [ghost, ...$$("[aria-current]", ghost)]) el.removeAttribute("aria-current");
      ghost.setAttribute("aria-hidden", "true");
      ghost.inert = true;
      ghost.style.width = `${r.width}px`;
      // the copy's reach: across its peers, from the first one's left edge to the last one's right
      const first = peers[0].getBoundingClientRect(), last = peers[peers.length - 1].getBoundingClientRect();
      Object.assign(drag, { on: true, others, ghost, w: r.width, grab: e.clientX - r.left, sx: s.left, min: first.left - s.left, max: last.right - s.left - r.width, back: { parent: unit.parentElement, next: unit.nextSibling } });
      unit.setAttribute("data-tab-slot", "");
      const sub = unit.matches("[data-sub]");
      row.dataset.drag = sub ? "sub" : "tab";
      if (sub) unit.parentElement.setAttribute("data-drag-scope", "");
      bar.append(ghost);
    };
    const follow = (x) => {
      drag.gx = Math.max(drag.min, Math.min(drag.max, x - drag.sx - drag.grab));
      drag.ghost.style.transform = `translateX(${drag.gx}px)`;
      // the slot goes before the first peer whose middle is right of the copy's middle, else after the last
      const { unit, others } = drag, mid = drag.sx + drag.gx + drag.w / 2;
      const next = others.find((p) => layoutLeft(p) + p.offsetWidth / 2 > mid) ?? null;
      const at = next ? unit.nextElementSibling === next : !others.some((p) => unit.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (at) return;
      flip(others, () => (next ? next.before(unit) : others[others.length - 1].after(unit)));
    };
    const finish = (cancel) => {
      const d = drag;
      drag = null;
      if (!d?.on) return;
      if (cancel) flip(d.others, () => d.back.parent.insertBefore(d.unit, d.back.next));
      let done = false;
      const end = () => {
        if (done) return;
        done = true;
        d.ghost.remove();
        d.unit.removeAttribute("data-tab-slot");
        row.removeAttribute("data-drag");
        $$("[data-drag-scope]", row).forEach((g) => g.removeAttribute("data-drag-scope"));
      };
      if (still()) return end();
      d.ghost.setAttribute("data-settle", "");
      d.ghost.style.transform = `translateX(${layoutLeft(d.unit) - d.sx}px)`;
      d.ghost.addEventListener("transitionend", end, { once: true });
      setTimeout(end, 400);
    };
    document.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.on) {
        if (Math.abs(e.clientX - drag.x0) < 4) return;
        start(e);
      }
      follow(e.clientX);
    });
    document.addEventListener("pointerup", () => {
      if (drag?.on) { swallowClick = true; setTimeout(() => { swallowClick = false; }, 60); }
      finish(false);
    });
    document.addEventListener("pointercancel", () => finish(true));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && drag?.on) { e.preventDefault(); e.stopPropagation(); finish(true); } }, true);
    row.addEventListener("click", (e) => { if (swallowClick) { e.preventDefault(); e.stopPropagation(); } }, true);
    // a click opens a tab where it is (the chip opens the superproject); × or a middle click closes one
    const units = () => $$(":scope > .ptab--project, :scope > .ptab-group", row);
    const tabsInOrder = () => $$(".ptab--project", row).filter((t) => !t.closest(".ptab-ghost"));
    // a group's folded state, without the slide: the caller plays it. data-collapsed is what shows; data-keep-folded
    // is the user's own collapse, which a group keeps: open one of its tabs and it shows them while you are there, leave
    // and it folds again. A group never collapsed by hand stays open when you leave it
    const setFold = (g, shut) => {
      const head = $(":scope > [data-head]", g), subs = $$(":scope > [data-sub]", g);
      g.toggleAttribute("data-collapsed", shut);
      head.toggleAttribute("data-folded", shut);
      $(".ptab-main", head).title = `${$(".ptab-name", head).textContent}. Double-click to ${shut ? `show its ${subs.length} submodules` : "collapse the group"}`;
    };
    const groupOf = (tab) => (tab?.parentElement?.matches(".ptab-group") ? tab.parentElement : null);
    // the group a click just expanded by opening its tab, so the double-click that click begins keeps it open
    let opened = null;
    // opening a tab: its group (folded or not) shows its tabs while it is open; with two or more groups, every other
    // group folds and keeps the fold; the group left behind folds again if it was folded by hand
    const open = (tab, { focus = true } = {}) => {
      clearStatic();
      const was = groupOf($(".ptab--project[aria-current]", row));
      $$("[aria-current]", row).forEach((el) => el.removeAttribute("aria-current"));
      tab.setAttribute("aria-current", "page");
      if (!focus) return;
      const g = groupOf(tab), groups = $$(":scope > .ptab-group", row);
      const want = new Map();
      if (was && was !== g && was.hasAttribute("data-keep-folded")) want.set(was, true);
      if (g) {
        want.set(g, false);
        if (groups.length > 1) for (const x of groups) if (x !== g) { x.setAttribute("data-keep-folded", ""); want.set(x, true); }
      }
      const change = [...want].filter(([x, shut]) => x.hasAttribute("data-collapsed") !== shut);
      if (!change.length) return;
      if (g?.hasAttribute("data-collapsed")) opened = { g, at: performance.now() };
      flip(units(), () => change.forEach(([x, shut]) => setFold(x, shut)));
    };
    const close = (tab) => {
      clearStatic();
      const list = tabsInOrder(), i = list.indexOf(tab);
      const next = tab.hasAttribute("aria-current") ? (list[i + 1] ?? list[i - 1] ?? null) : undefined;
      const g = tab.parentElement.matches(".ptab-group") ? tab.parentElement : null;
      flip(units().concat(g ? $$(":scope > .ptab--project", g) : []).filter((el) => el !== tab), () => {
        if (g && tab.hasAttribute("data-head")) {
          // the superproject goes: its submodules stand alone where the group was, each naming it
          const name = $(".ptab-name", tab).textContent;
          for (const sub of $$(":scope > [data-sub]", g)) {
            sub.removeAttribute("data-sub");
            const lab = document.createElement("span");
            lab.className = "ptab-parent";
            lab.textContent = `in ${name}`;
            $(".ptab-main", sub).append(lab);
            g.before(sub);
          }
          g.remove();
        } else {
          tab.remove();
          // a group left with only its superproject is a plain tab again
          if (g && !$(":scope > [data-sub]", g)) {
            const head = $(":scope > [data-head]", g);
            head.removeAttribute("data-head");
            g.replaceWith(head);
          }
        }
      });
      if (next) open(next);
      else if (next === null) $(":scope > a.ptab", row)?.setAttribute("aria-current", "page");
    };
    row.addEventListener("click", (e) => {
      const tab = e.target.closest(".ptab--project");
      if (!tab) return;
      if (e.target.closest(".ptab-close")) close(tab);
      else if (e.target.closest(".ptab-main")) open(tab);
    });
    // collapsing: a group folds to its superproject's tab; an open submodule hands over to it
    const fold = (g, shut) => {
      if (!g) return;
      clearStatic();
      // by hand: the group keeps this, open or not
      if (g.hasAttribute("data-collapsed") === shut) { g.toggleAttribute("data-keep-folded", shut); return; }
      const head = $(":scope > [data-head]", g);
      if (shut && $$(":scope > [data-sub]", g).some((t) => t.hasAttribute("aria-current"))) open(head, { focus: false });
      g.toggleAttribute("data-keep-folded", shut);
      flip(units(), () => setFold(g, shut));
    };
    row.addEventListener("dblclick", (e) => {
      const head = e.target.closest(".ptab-main")?.closest(".ptab[data-head]");
      if (!head) return;
      const g = head.parentElement;
      // this double-click's first click showed the group's tabs already: keep them, open from now on
      if (opened?.g === g && performance.now() - opened.at < 600) { opened = null; g.removeAttribute("data-keep-folded"); return; }
      fold(g, !g.hasAttribute("data-collapsed"));
    });
    // Collapse group and Expand group on a grouped tab's right-click menu; the menu forgets its tab as it closes, so
    // the tab is kept from the right click
    let menuTab = null;
    row.addEventListener("contextmenu", (e) => { menuTab = e.target.closest(".ptab--project"); }, true);
    document.addEventListener("click", (e) => {
      const act = e.target.closest(".ctx-menu [data-act]");
      if (!act || !menuTab) return;
      closeMenus();
      fold(menuTab.closest(".ptab-group"), act.dataset.act === "collapse");
      menuTab = null;
    }, true);
    row.addEventListener("auxclick", (e) => {
      const tab = e.target.closest(".ptab--project");
      if (tab && e.button === 1) { e.preventDefault(); close(tab); }
    });
    row.addEventListener("keydown", (e) => {
      if (!e.altKey || !e.shiftKey || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
      const tab = e.target.closest(".ptab--project");
      if (!tab) return;
      e.preventDefault();
      clearStatic();
      const unit = unitOf(tab), peers = peersOf(unit), i = peers.indexOf(unit), j = i + (e.key === "ArrowLeft" ? -1 : 1);
      if (j < 0 || j >= peers.length) return;
      flip(peers, () => (j < i ? peers[j].before(unit) : peers[j].after(unit)));
      e.target.focus();
    });
  }
}
})();

// Add a repository (proposal): a colour picked in the menu shows on the field and the badge; "Its own" opens the
// identity fields
(() => {
  document.addEventListener("click", (e) => {
    const o = e.target.closest?.("[data-ar-colour]");
    if (o) {
      const d = o.closest("[data-ar]"), n = o.dataset.arColour;
      o.parentElement.querySelectorAll("[data-ar-colour]").forEach((x) => x.setAttribute("aria-checked", String(x === o)));
      const btn = d.querySelector("[data-ar-pick]");
      btn.querySelector(".proj-tile").setAttribute("style", `--fg: var(--proj-${n}-fg); --bg: var(--proj-${n}-bg)`);
      btn.querySelector(".ar-pick-name").textContent = o.textContent.trim();
      d.style.setProperty("--fg", `var(--proj-${n}-fg)`);
      d.style.setProperty("--bg", `var(--proj-${n}-bg)`);
      return;
    }
    const w = e.target.closest?.("[data-ar-own]");
    if (w) {
      const d = w.closest("[data-ar]"), own = w.dataset.arOwn === "1";
      d.querySelectorAll("[data-ar-id]").forEach((x) => (x.hidden = !own));
      d.querySelector("[data-ar-global]").hidden = own;
    }
  });
})();

// ---------- Home, Shelves: a shelf folds; Cards and List switch the layout in place ----------
document.addEventListener("click", (e) => {
  const fold = e.target.closest(".hs-fold");
  if (fold) {
    const open = fold.getAttribute("aria-expanded") !== "true";
    fold.setAttribute("aria-expanded", String(open));
    const items = fold.closest("[data-shelf]")?.querySelector(".hs-items");
    if (items) items.hidden = !open;
    return;
  }
  const seg = e.target.closest(".hs-head .seg button");
  if (seg) {
    const btns = [...seg.parentElement.querySelectorAll("button")];
    btns.forEach((b) => b.setAttribute("aria-pressed", String(b === seg)));
    document.querySelector(".hs")?.classList.toggle("hs--list", btns.indexOf(seg) === 1);
  }
});
