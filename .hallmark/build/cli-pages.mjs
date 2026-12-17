// The nyct command, a proposal: `nyct .` in a terminal opens the repository you are in, as `code .` opens VS Code.
// It is off until you install it, as VS Code's is: Actions (⌘⇧P) › Install nyct command in PATH, or Settings › Tools.
// Installing links /usr/local/bin/nyct to a small script inside the app; macOS asks for your password to write there.
import { shot } from "./home-pages.mjs";
import { actionsDialog } from "./actions-pages.mjs";
import { settingsDialog } from "./settings.mjs";
import { ic, esc, doc } from "./kit.mjs";

const STATES = [
  ["cli-actions", "Actions, typed “path”", "Install and Uninstall nyct command, both always listed. Works on Home too.", 760],
  ["cli-off", "Settings › Tools, not installed", "The default. The same button as the action.", 760],
  ["cli-asking", "Waiting for your password", "macOS’s own prompt, over nyct.", 760],
  ["cli-on", "Installed", "Where it is, and Remove. Uninstall nyct command from PATH does the same.", 760],
  ["cli-failed", "Cancelled", "Nothing written. Try again.", 760],
  ["cli-taken", "Another nyct is there", "Never overwritten without asking.", 760],
];

function proposal() {
  const item = (icon, t, d) => `<li>${ic(icon)}<strong>${t}</strong>${d}</li>`;
  const body = `<main class="home prop">
  <div class="prop-col">
    <header class="prop-head">
      <h1>nyct, from the terminal</h1>
      <p>Install it once, then <code>nyct .</code> opens the repository you are in.</p>
    </header>

    <section class="prop-sec" aria-labelledby="cli-states">
      <h2 id="cli-states">Off until you install it</h2>
      <div class="prop-shots">
      ${STATES.map((x) => shot(x)).join("\n      ")}
      </div>
    </section>

    <section class="prop-sec prop-two" aria-label="What the command does">
      <div>
        <h2>What nyct does with a path</h2>
        <ul class="prop-list" data-tone="kept">
          ${item("folder-git-2", "nyct .", "The repository you are in, from its root, even from a folder inside it.")}
          ${item("folder", "nyct ~/code/ledger-api", "That one. Relative paths are read from where you typed.")}
          ${item("tree-structure", "nyct inside a submodule", "Opens its superproject, grouped, as a Shelves click does.")}
          ${item("copy", "nyct already open", "A new tab in the open window, or the tab it already has. Never a second nyct.")}
          ${item("circle-alert", "Not a repository", "nyct opens on Home and says so.")}
        </ul>
      </div>
      <div>
        <h2>Taken from VS Code</h2>
        <ul class="prop-list" data-tone="kept">
          ${item("check", "Off by default", "Nothing is written outside the app until you ask.")}
          ${item("check", "Install and Uninstall actions", "Shell Command: Install ‘code’ command in PATH and its Uninstall, named for nyct.")}
          ${item("check", "Returns at once", "The terminal is yours again; nyct runs on its own.")}
        </ul>
      </div>
    </section>

    <section class="prop-sec" aria-labelledby="cli-layer">
      <h2 id="cli-layer">New in the data layer</h2>
      <div class="prop-contracts prop-contracts--one">
        <pre class="prop-code"><code>nyct.app/Contents/Resources/bin/nyct        // sh: open -a nyct --args "$(cd "\${1:-.}" &amp;&amp; pwd)"
cli_status() -&gt; Cli                          // off | on | taken
  path: String                               // /usr/local/bin/nyct
cli_install() / cli_remove() -&gt; Cli          // ln -sf through osascript … with administrator privileges
tauri-plugin-single-instance                 // a second launch hands its path to the open window
initial_repo()                               // exists: now made absolute, then rev-parse --show-toplevel
event "open-repo" { path }                   // the window opens it as a tab, or switches to it</code></pre>
      </div>
    </section>
  </div>
</main>`;
  return doc({ title: "The nyct command proposal, nyct", screen: "cli-proposal", body });
}

export const cliPages = ({ changes, shelves }) => {
  const set = (screen, cli) =>
    changes({ as: screen }).replace(settingsDialog(), settingsDialog({ section: "tools", cli })).replace("<body", '<body data-open-on-load="settings"');
  return [
    { file: "cli-proposal.html", html: proposal() },
    { file: "cli-actions.html", html: shelves({ screen: "cli-actions", extra: actionsDialog({ home: true, q: "path" }) }).replace("<body", '<body data-open-on-load="actions"') },
    ...["off", "asking", "on", "failed", "taken"].map((s) => ({ file: `cli-${s}.html`, html: set(`cli-${s}`, s) })),
  ];
};
