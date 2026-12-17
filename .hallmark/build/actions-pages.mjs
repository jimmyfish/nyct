// Actions (⌘⇧P), a proposal: one box that runs any of the app's actions by name, as ypacapy's and voidHTTP's ⇧⌘P do.
// It lists what the native menu and the app's own keys already do, grouped as the menu groups them, each with its key.
// The ones about a repository show only in a repository's tab; on Home the list is Open repository and Settings.
// Pull and Push move to ⌘⌥↓ and ⌘⌥↑ so ⌘⇧P is free for this box.
import { shot } from "./home-pages.mjs";
import { ic, esc, doc } from "./kit.mjs";

// [group, icon, name, key, repo-only]
export const ACTIONS = [
  ["Sync", "arrow-down", "Pull", "⌘⌥↓", true],
  ["Sync", "arrow-up", "Push", "⌘⌥↑", true],
  ["Sync", "cloud-download", "Fetch from origin", "⌘⇧F", true],
  ["Sync", "tag", "Push tags", "", true],
  ["Branch", "git-branch", "Switch branch…", "⌘B", true],
  ["Branch", "git-branch-plus", "New branch…", "⌘⇧N", true],
  ["Branch", "git-merge", "Merge into current branch…", "⌘⇧M", true],
  ["Branch", "git-compare", "Rebase current branch onto…", "", true],
  ["Branch", "trash-2", "Delete branch…", "", true],
  ["Commit", "check", "Commit", "⌘↵", true],
  ["Commit", "undo-2", "Undo last commit", "", true],
  ["Commit", "archive", "Stash all changes…", "", true],
  ["View", "file-diff", "Changes", "⌘1", true],
  ["View", "history", "History", "⌘2", true],
  ["View", "git-branch", "Branches", "⌘3", true],
  ["View", "square-terminal", "Command log", "⌘J", true],
  ["View", "search", "Find in history", "⌘F", true],
  ["View", "panel-left-close", "Hide sidebar", "⌘\\", true],
  ["App", "folder-open", "Open repository…", "⌘O", false],
  ["App", "refresh-cw", "Refresh", "⌘R", true],
  ["App", "settings", "Settings", "⌘,", false],
  // off until run, as VS Code's Shell Command: Install 'code' command in PATH; both listed always, as VS Code lists them
  ["App", "square-terminal", "Install nyct command in PATH", "", false],
  ["App", "square-terminal", "Uninstall nyct command from PATH", "", false],
];

// the name with each typed run marked, matched anywhere in it, case ignored
const mark = (name, q) => {
  const i = q ? name.toLowerCase().indexOf(q.toLowerCase()) : -1;
  return i < 0 ? esc(name) : `${esc(name.slice(0, i))}<mark>${esc(name.slice(i, i + q.length))}</mark>${esc(name.slice(i + q.length))}`;
};

/** the box; home: only what works on Home; q: what was typed, the list filtered as page.js would */
export function actionsDialog({ home = false, q = "" } = {}) {
  const list = ACTIONS.filter((a) => !home || !a[4]);
  const hit = (a) => !q || a[2].toLowerCase().includes(q.toLowerCase());
  const first = list.find(hit);
  let last = "";
  const rows = list.map((a) => {
    const [group, icon, name, key] = a;
    const head = group !== last ? `<li class="qo-grp" role="presentation" data-grp${list.some((b) => b[0] === group && hit(b)) ? "" : " hidden"}>${esc(group)}</li>` : "";
    last = group;
    return `${head}<li role="option" aria-selected="${a === first}" data-name="${esc(name)}"${hit(a) ? "" : " hidden"}>${ic(icon)}<span class="qo-name">${mark(name, q)}</span>${key ? `<kbd>${esc(key)}</kbd>` : ""}</li>`;
  }).join("\n      ");
  return `<div class="backdrop" id="actions" hidden>
  <div class="dialog qo qo--actions" role="dialog" aria-modal="true" aria-label="Actions">
    <label class="qo-search">${ic("chevron-right")}<span class="visually-hidden">Run an action</span><input type="text" autocomplete="off" spellcheck="false" placeholder="Run an action" value="${esc(q)}" data-filter="actions-list" data-keep><kbd>esc</kbd></label>
    <ul class="qo-list" id="actions-list" role="listbox" aria-label="Actions">
      ${rows}
      <li class="qo-none" role="presentation" data-none${first ? " hidden" : ""}>No action called “<span data-none-q>${esc(q)}</span>”.</li>
    </ul>
    <p class="qo-foot qo-keys"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>↵</kbd> run</span><span><kbd>esc</kbd> close</span><span class="qo-scope">${home ? "Home" : "In ledger-api"}</span></p>
  </div>
</div>`;
}

const STATES = [
  ["actions", "In a repository", "Every action, grouped as the menu groups them, each with its key.", 760],
  ["actions-filter", "Typed “pu”", "Pull, Push and Push tags. ↵ runs the first.", 760],
  ["actions-home", "On Home", "Only what works without a repository.", 760],
];

export function proposal() {
  const item = (icon, t, d) => `<li>${ic(icon)}<strong>${t}</strong>${d}</li>`;
  const body = `<main class="home prop">
  <div class="prop-col">
    <header class="prop-head">
      <h1>Actions, on ⌘⇧P</h1>
      <p>Type what you want done and press Return. Pull and Push move to ⌘⌥↓ and ⌘⌥↑.</p>
    </header>

    <section class="prop-sec" aria-labelledby="states-h">
      <h2 id="states-h">Three states, live</h2>
      <div class="prop-shots">
      ${STATES.map((x) => shot(x)).join("\n      ")}
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="keys-h">
      <h2 id="keys-h">The keys</h2>
      <ul class="prop-list" data-tone="kept">
        ${item("arrow-down", "Pull, ⌘⌥↓", "Was ⌘⇧L. Ctrl+Alt+↓ on Windows and Linux. The menu, the sync menu and Push’s tooltip show it.")}
        ${item("arrow-up", "Push, ⌘⌥↑", "Was ⌘⇧P. Ctrl+Alt+↑ on Windows and Linux.")}
        ${item("chevron-right", "Actions, ⌘⇧P", "Opens the box from any tab, Home too. ⌘⇧P again closes it. In the View menu as Actions….")}
        ${item("git-branch", "⌘K", "Today the menu’s Command Palette…, which opens Switch branch. It goes: ⌘B already does that.")}
      </ul>
    </section>

    <section class="prop-sec" aria-labelledby="layer-h">
      <h2 id="layer-h">In the code</h2>
      <div class="prop-contracts prop-contracts--one">
        <pre class="prop-code"><code>lib.rs     pull CmdOrCtrl+Alt+Down, push CmdOrCtrl+Alt+Up
           View: "palette" becomes "actions", "Actions…", CmdOrCtrl+Shift+P
menu.ts    case "actions": toggles the box (lib/actions.ts useActions)   // ⌘K's alias to Switch branch goes
Actions    the list runs runMenu(id), so a row does what its menu item does
           a row about a repository shows only in a repository's tab</code></pre>
      </div>
    </section>
  </div>
</main>`;
  return doc({ title: "Actions proposal, nyct", screen: "actions-proposal", body });
}
