# nyct

A desktop Git client built with Tauri 2, React and Rust. nyct runs your own `git` binary for every operation and
shows each command it ran in a command log, so nothing happens behind your back.

macOS is the main target (vibrancy sidebar, overlay title bar, `.app` and `.dmg` bundles). The code also has
Windows and Linux paths for config folders, terminals and file reveal.

## Features

- **Home**: the repositories you opened before, on shelves by the folder they sit in, as cards or a list (⌘O
  opens a new folder). Each shows its branch or detached hash, a Merging or Rebasing badge, when it was last opened,
  and 11 weeks of commits behind it, its submodules' included. Search by name and open one with Enter. Everything is
  read straight from each git dir and its reflog, with no git process per repository.
- **Changes**: stage and unstage files or single hunks, commit (⌘↵), amend the message, undo the last commit, and
  discard changes. Diffs come unified or side by side, with an optional word wrap.
- **History**: the commit log with commit details and diffs. Revert, cherry-pick and reset from a commit.
- **Branches and tags**: create (⌘⇧N), switch (⌘B), rename and delete branches, delete remote branches, create,
  delete and push tags, merge and rebase. A merge is previewed with `git merge-tree` before it runs, without
  touching the index or working tree.
- **Conflicts**: take ours, theirs or both per file, read the base, ours and theirs versions, write a resolved file,
  then continue or abort the merge or rebase.
- **Stashes**: stash, browse a stash's files and diffs, apply, restore, drop, or turn a stash into a branch.
- **Submodules**: list, update and record submodules. The section shows only when the repository has some.
- **Remotes**: fetch (⌘⇧F), pull (⌘⌥↓), push (⌘⌥↑) and force push. Add, edit and remove remotes in Settings.
- **Actions** (⌘⇧P): find any action by name and run it. Each row shows its shortcut.
- **Command log** (⌘J): every git command nyct ran, with its output. Drag its top edge to resize it.
- **Settings** (⌘,): global and per-repository identity, commit signing, `.gitignore` editing, themes with
  separate light and dark schemes, fonts read from the installed system fonts, and diff options.

## Requirements

- `git` on your `PATH`
- [Bun](https://bun.sh)
- Rust (stable) and the [Tauri 2 prerequisites](https://tauri.app/start/prerequisites/) for your OS

## Getting started

```sh
bun install
bun run tauri dev
```

This starts Vite on `http://localhost:1430` and opens the app window.

To open a repository on launch, pass its path as the first argument or set `NYCT_REPO`:

```sh
NYCT_REPO=~/code/my-repo bun run tauri dev
```

To try nyct on a sample repository with branches, merges, tags, a stash, a bare `origin`, uncommitted work and a
branch that conflicts with `main`:

```sh
scripts/make-demo-repo.sh /tmp/nyct-demo
```

## Build

```sh
bun run tauri build
```

The bundles land in `src-tauri/target/release/bundle/`.

## Scripts

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `bun run dev`       | Vite dev server for the window only          |
| `bun run tauri dev` | The full app, with hot reload                |
| `bun run typecheck` | `tsc --noEmit`                               |
| `bun run build`     | Typecheck, then build the frontend to `dist` |
| `bun run lint`      | Biome lint                                   |
| `bun run test`      | Frontend unit tests in `tests/`              |
| `cargo test`        | Rust tests (run in `src-tauri/`)             |

`cargo test` also regenerates `src/bindings/*.ts` from the Rust types the window receives, through `ts-rs`.

## Where nyct keeps its files

- Config (`settings.toml`, `repositories.toml`): `~/.config/nyct`, or `$XDG_CONFIG_HOME/nyct` on Linux,
  `%APPDATA%\nyct` on Windows.
- State (`commands.log`): `~/.local/state/nyct`, or `$XDG_STATE_HOME/nyct` on Linux, `%LOCALAPPDATA%\nyct` on
  Windows.

On Unix both folders are created with mode `0700`, because repository paths and command lines are private.

## Project layout

```
src/                 React + TypeScript window
  components/        one .tsx per component, with its own .css beside it
  store/             zustand slices: repos, changes, history, branches, stashes, submodules, settings
  lib/               diff parsing, themes, fonts, motion, platform helpers
  bindings/          TypeScript types generated from Rust by ts-rs
src-tauri/           Rust backend
  src/git/           git operations, one module per area, and the Tauri commands
  src/settings.rs    settings.toml
  src/workspace.rs   repositories.toml
tests/               bun tests for the frontend helpers
scripts/             make-demo-repo.sh
.hallmark/           design preview: build/ is the source, preview/ is generated
```

### Styles

`src/styles.css` holds tokens, base rules and the shared kit (`.btn`, `.field`, `.menu`, `.dialog`, and others).
Each component's own rules live in its own CSS file, imported first in the component. All CSS is global, so new
classes take an area prefix such as `jv-` or `erd-`.

### Design preview

UI changes start as a Hallmark preview. The preview is generated from `.hallmark/build/`:

```sh
node .hallmark/build/build.mjs
```

Never edit `.hallmark/preview/` by hand. It is generated, but tracked in git.
