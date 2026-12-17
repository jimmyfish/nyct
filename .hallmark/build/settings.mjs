// Settings: ypacapy's wide Settings dialog. The section list on the left, one pane at a time on the right.
// The current repository's own settings sit on top, the global ones under them.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import * as D from "./data.mjs";
import { ic, esc } from "./kit.mjs";

const sh = (cmd, args) => { try { return execFileSync(cmd, args, { encoding: "utf8" }).trim(); } catch { return ""; } };
const GIT_PATH = sh("sh", ["-c", "command -v git"]) || "git";
const GIT_VERSION = sh("git", ["--version"]).replace(/^git version /, "");
const APP_VERSION = JSON.parse(fs.readFileSync(new URL("../../src-tauri/tauri.conf.json", import.meta.url), "utf8")).version;
const ME = D.byHash.get(D.snap.head.hash);

// under: a path set right below the label (the git and nyct commands), so the control column keeps only buttons
const item = (label, desc, ctl, forId, under) => `
          <div class="set-item">
            <div class="set-text">${forId ? `<label for="${forId}">${label}</label>` : `<span class="set-label">${label}</span>`}${under ? path(under) : ""}${desc ? `<span class="desc">${desc}</span>` : ""}</div>
            <div class="set-ctl">${ctl}</div>
          </div>`;
const sw = (id, on, extra = "") => `<input id="${id}" class="switch" type="checkbox" role="switch"${on ? " checked" : ""}${extra}>`;
const unit = (id, v, u) => `<span class="unit-field"><input id="${id}" class="field" inputmode="numeric" value="${v}"><span class="unit">${u}</span></span>`;
const choice = (id, opts, value) => `<span class="select-wrap"><select id="${id}" class="field set-choice">${opts.map((o) => `<option${o === value ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>${ic("chevron-down", "select-chev")}</span>`;
const seg = (label, opts, on, attr = "") => `<div class="seg seg--lg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button"${attr ? ` ${attr}="${v}"` : ""} aria-pressed="${v === on}">${t}</button>`).join("")}</div>`;
const text = (id, v, ph = "", extra = "") => `<input id="${id}" class="field set-text-field" value="${esc(v)}" placeholder="${esc(ph)}"${extra}>`;
// ypacapy's font row: a family picker and a size picker (SetPicker), both opening a menu under the trigger
// ypacapy's scheme row: the chip and the searchable picker; page.js fills the label, the chip and the name
const schemeRow = (slot) => `
          <div class="set-item" data-scheme-row="${slot}">
            <div class="set-text"><span class="set-label" id="set-scheme-${slot}-label" data-scheme-label></span><span class="desc" data-scheme-desc></span></div>
            <div class="set-ctl"><span class="scheme-chip" aria-hidden="true"></span><div class="ths" data-ths="${slot}">
              <button type="button" class="field ths-trigger" data-ths-open="${slot}" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="set-scheme-${slot}-label"><span class="name"></span>${ic("chevron-down")}</button>
            </div></div>
          </div>`;
const fontRow = (id, label, desc, ph, prop, sizeProp, sizes, def, lead, list) => `
          <div class="set-item">
            <div class="set-text"><label for="${id}">${label}</label>${desc ? `<span class="desc">${desc}</span>` : ""}</div>
            <div class="set-ctl">
              <div class="ths" data-fp data-prop="${prop}" data-ph="${ph}" data-list="${list}" data-label="${label}">
                <button id="${id}" type="button" class="field ths-trigger set-font" data-fp-open aria-haspopup="dialog" aria-expanded="false"><span class="lead">${ic(lead)}</span><span class="name unset">${ph}</span>${ic("chevron-down")}</button>
              </div>
              <div class="ths" data-fp data-prop="${sizeProp}" data-sizes="${sizes.join(",")}" data-def="${def}" data-label="${label} size">
                <button id="${id}-size" type="button" class="field ths-trigger set-size" data-fp-open aria-haspopup="dialog" aria-expanded="false" aria-label="${label} size"><span class="name">${def}</span>${ic("chevron-down")}</button>
              </div>
            </div>
          </div>`;
const path = (p) => `<span class="set-path">${esc(p)}</span>`;
// the pane settingsDialog opens on, set as it starts
let open = "remotes";
const pane = (key, title, body) => `
      <div class="set-pane" data-pane="${key}"${key === open ? "" : " hidden"}>
        <h3>${title}</h3>${body}
      </div>`;
const list = (...items) => `<div class="set-list">${items.join("")}
        </div>`;

// the command line: off until you install it, as VS Code's code command is (Actions: Install nyct command in PATH).
// off: not installed · asking: macOS asks for your password · on: installed · failed: cancelled or refused · taken: another nyct is there
const CLI_BIN = "/usr/local/bin/nyct";
const cliRow = (state) => {
  const label = "Command line";
  const how = "Type <code>nyct .</code> in a terminal to open the repository you are in";
  const row = {
    off: item(label, how, `<button type="button" class="btn">${ic("square-terminal")}Install nyct command</button>`),
    asking: item(label, "Your Mac asks for your password: /usr/local/bin belongs to the system", `<button type="button" class="btn" aria-busy="true" disabled><span class="spinner" aria-hidden="true"></span>Installing…</button>`),
    on: item(label, how, `<button type="button" class="btn">Remove</button>`, undefined, CLI_BIN),
    failed: item(label, how, `<button type="button" class="btn">${ic("square-terminal")}Try again</button>`),
    taken: item(label, `Another program called nyct is at ${CLI_BIN}`, `<button type="button" class="btn">Replace…</button>`),
  }[state];
  const note = {
    failed: `<p class="set-note set-note--error">${ic("circle-alert")}Not installed: the password prompt was cancelled.</p>`,
    taken: `<p class="set-note">${ic("info")}Replace asks first, and says what the other one is.</p>`,
  }[state] ?? "";
  return { row, note };
};

/** section: the pane open first; cli: the command line row's state */
export function settingsDialog({ section = "remotes", cli = "off" } = {}) {
  open = section;
  const c = cliRow(cli);
  const repo = D.repo.name;
  const nav = [
    ["group", repo],
    ["remotes", "link", "Remotes"], ["repo-identity", "id-card", "Identity here"], ["ignore", "eye-off", "Ignored files"],
    ["group", "Everywhere"],
    ["identity", "id-card", "Identity"], ["appearance", "type", "Appearance"], ["commits", "git-commit-horizontal", "Commits"],
    ["sync", "arrow-up-down", "Pull and push"], ["submodules", "tree-structure", "Submodules"], ["accounts", "key-round", "Accounts"],
    ["tools", "wrench", "Tools"], ["data", "hard-drive", "Data on this Mac"], ["updates", "circle-arrow-down", "Updates"],
  ];
  const navHtml = nav.map((n) => n[0] === "group" ? `<li class="group">${esc(n[1])}</li>`
    : `<li><button type="button" data-section="${n[0]}"${n[0] === section ? ' aria-current="true"' : ""}>${ic(n[1])}${n[2]}</button></li>`).join("\n        ");
  return `<div class="backdrop" id="settings" hidden>
  <div class="dialog wide set-dlg" role="dialog" aria-modal="true" aria-labelledby="set-t">
    <div class="sh-head">
      <span class="sh-tile">${ic("settings-2")}</span>
      <div class="sh-title"><h2 id="set-t">Settings</h2></div>
      <button type="button" class="icon-btn sh-close" aria-label="Close" title="Close  Esc" data-close>${ic("x")}</button>
    </div>
    <div class="vars settings">
      <ul>
        ${navHtml}
      </ul>
      <div class="set-panes">
${pane("remotes", `Remotes of ${esc(repo)}`, list(
    item("origin", "Fetch and push", `${path("git@github.com:example/ledger-api.git")}<button type="button" class="btn">Edit…</button>`),
  ) + `<button type="button" class="btn">${ic("plus")}Add a remote…</button>`)}
${pane("repo-identity", `Identity in ${esc(repo)}`, list(
    item("Use a different name or email here", `Otherwise commits here use your global identity: ${esc(ME.author)}, ${esc(ME.email)}`, sw("set-own-id", false, ' data-enables="repo-id"'), "set-own-id"),
    item("Name", "", text("set-repo-name", "", ME.author, ' data-group="repo-id" disabled'), "set-repo-name"),
    item("Email", "For example your work address in a work repository", text("set-repo-email", "", ME.email, ' data-group="repo-id" disabled'), "set-repo-email"),
  ))}
${pane("ignore", "Ignored files", list(
    item(".gitignore", "Shared with everyone through the repository. This one has none yet.", `<button type="button" class="btn">${ic("plus")}Create .gitignore</button>`),
    item("Only on this Mac", "Kept in .git/info/exclude, never committed", `<button type="button" class="btn">Edit…</button>`),
  ))}
${pane("identity", "Identity", list(
    item("Name", "On every commit you make", text("set-name", ME.author), "set-name"),
    item("Email", "", text("set-email", ME.email), "set-email"),
    item("Sign your commits", "With your SSH or GPG key, so others can check a commit is yours", sw("set-sign", false), "set-sign"),
  ) + `<p class="set-note">${ic("info")}This is git's own setting (user.name and user.email), so the terminal uses it too.</p>`)}
${pane("appearance", "Appearance", `<div class="set-list">${[
    item("Theme", "Auto follows your Mac", seg("Theme", [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]], "auto", "data-set-theme")),
    schemeRow("light"),
    schemeRow("dark"),
    item("Compact rows", "More files and commits on screen", sw("set-compact", false), "set-compact"),
    fontRow("set-ui-font", "Interface font", "Menus, lists, tabs and dialogs", "System default", "--font-ui", "--font-size-ui", [12, 13, 14, 15, 16], 14, "type", "all"),
    fontRow("set-code-font", "Code font", "Diffs, the conflict view, hashes and the command log", "System monospace", "--font-mono", "--font-size-code", [11, 12, 13, 14, 15, 16, 18], 13, "code", "mono"),
  ].join("")}
          <div class="set-sample" aria-label="Sample">
            <span class="set-sample-ui" data-peek="--font-ui --font-size-ui">Stream CSV rows to the response <span class="muted">src/export/csv.rs</span></span>
            <code data-peek="--font-mono --font-size-code">+ w.flush().await.map_err(ExportError::Write)?;</code>
          </div>
        </div>
        <h3>Diffs</h3>${list(
    item("Diff layout", "", seg("Diff layout", [["u", "Unified"], ["s", "Side by side"]], "u")),
    item("Wrap long lines", "In unified diffs. Side by side always wraps.", sw("set-diff-wrap", false), "set-diff-wrap"),
    item("Tab width", "Spaces per tab", choice("set-tab", ["2", "4", "8"], "4"), "set-tab"),
    item("Show whitespace changes", "Off hides lines that only changed indentation", sw("set-ws", true), "set-ws"),
  )}
        <button type="button" class="btn set-reset" id="set-reset">${ic("rotate-ccw")}Reset to defaults</button>`)}
${pane("commits", "Commits", list(
    item("Summary length", "The counter turns red past this", unit("set-sum", "72", "chars"), "set-sum"),
    item("Wrap the description", "At the same width, when you commit", sw("set-wrap", true), "set-wrap"),
    item("Commit button", "What a click does. The other one stays in its menu.", choice("set-commit-btn", ["Commit", "Commit and push"], "Commit"), "set-commit-btn"),
    item("Save a stash before discarding", "So Discard can always be taken back from Stashes", sw("set-discard-stash", false), "set-discard-stash"),
  ))}
${pane("sync", "Pull and push", list(
    item("Pull with", "Merge never rewrites your commits. Rebase keeps history in one line.", seg("Pull with", [["merge", "Merge"], ["rebase", "Rebase"]], "merge")),
    item("Fetch in the background", "0 turns it off", unit("set-fetch", "10", "min"), "set-fetch"),
    item("Forget branches deleted on origin", "When fetching", sw("set-prune", true), "set-prune"),
    item("Push tags with their commits", "", sw("set-tags", true), "set-tags"),
    item("Ask before replacing what origin has", "Push, replacing what origin has, always shows what it removes", sw("set-force-ask", true), "set-force-ask"),
  ))}
${pane("submodules", "Submodules", list(
    item("Update submodules when you switch branch", "Each one checks out what the branch records", sw("set-sub-recurse", true), "set-sub-recurse"),
    item("Fetch submodules", "With the superproject", choice("set-sub-fetch", ["When the recorded commit changed", "Always", "Never"], "When the recorded commit changed"), "set-sub-fetch"),
    item("Warn before recording a commit that is not pushed", "Nobody else could check out the superproject", sw("set-sub-warn", true), "set-sub-warn"),
    item("Open a submodule in", "", choice("set-sub-open", ["A new tab", "The same tab"], "A new tab"), "set-sub-open"),
  ))}
${pane("accounts", "Accounts", list(
    item("GitHub", "Not signed in", `<button type="button" class="btn">Sign in…</button>`),
    item("GitLab", "Not signed in", `<button type="button" class="btn">Sign in…</button>`),
    item("Bitbucket", "Not signed in", `<button type="button" class="btn">Sign in…</button>`),
  ) + `<h3>SSH and passwords</h3>` + list(
    item("SSH keys", "nyct uses the keys git uses: ~/.ssh and your SSH agent", `<button type="button" class="btn">${ic("folder-open")}Show in Finder</button>`),
    item("Remember HTTPS passwords", "In the macOS Keychain", sw("set-keychain", true), "set-keychain"),
  ))}
${pane("tools", "Tools", list(
    item("Editor", "Open in editor, from a file or a line", choice("set-editor", ["Visual Studio Code", "Zed", "Sublime Text", "Xcode", "Choose an app…"], "Visual Studio Code"), "set-editor"),
    item("Terminal", "Open in terminal, from a repository tab", choice("set-term", ["Terminal", "iTerm", "Ghostty", "Warp", "Choose an app…"], "Terminal"), "set-term"),
    item("Merge tool", "For conflicts you would rather solve elsewhere", choice("set-merge", ["nyct", "FileMerge", "Kaleidoscope", "From git config"], "nyct"), "set-merge"),
    item("git", `Version ${esc(GIT_VERSION)}`, `<button type="button" class="btn">Change…</button>`, undefined, GIT_PATH),
    c.row,
  ) + c.note)}
${pane("data", "Data on this Mac", list(
    item("Settings", "", path("~/.config/nyct/settings.toml")),
    item("Repositories", "The ones on Home. No passwords.", path("~/.config/nyct/repositories.toml")),
    item("Command log", "", path("~/.local/state/nyct/commands.log")),
    item("Keep the command log for", "", unit("set-log-days", "30", "days"), "set-log-days"),
  ) + `<button type="button" class="btn">${ic("folder-open")}Show in Finder</button>`)}
${pane("updates", "Updates", list(
    item("Check for updates", "Once a day, and when nyct starts", sw("set-updates", true), "set-updates"),
    item("Version", "", path(APP_VERSION)),
  ))}
      </div>
    </div>
  </div>
</div>`;
}
