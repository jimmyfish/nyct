# Changelog

All notable changes to nyct are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Home puts the repositories you opened before on shelves, one per folder they sit in, newest first. A shelf
  folds. A search field that has focus on open, a Cards / List switch (`settings.home.view`) and an Open folder button
  sit above them. Type to filter by name, use the arrow keys to move the selection, Enter to open, Esc to clear.
- Home cards show the branch or detached hash, a Merging or Rebasing badge, "Folder not found" when the folder has
  moved, and when the repository was last opened. Behind each card, 11 weeks of commits fade from its top right
  corner, today first; a superproject's include its submodules'. The list shows the same days as one strip per row.
  An open tab's live state takes priority over the state read from disk.
- Opening a submodule from Home opens its superproject's tab too, with the submodule grouped under it, so it is
  always clear which project's checkout it is.
- `home_heads` reads `HEAD`, `MERGE_HEAD`, `rebase-*` and `.gitmodules` straight from each git dir. It follows a
  `.git` file for submodules and worktrees. Home used to run 9 git processes for each repository and now runs none.
- `home_heads` returns `activity`: the times of the reflog's commit lines from the last 78 days, read from
  `logs/HEAD` of the repository and of every submodule under it.
- Diff word wrap: a toggle beside the layout switch on Changes, History and Stashes, and a setting in Settings >
  Diffs > Wrap long lines (`settings.diff.wrap`, off by default). It applies to unified diffs only, because side by
  side always wraps.
- Command log: it rises out of the bar when it opens and sinks back when it closes. Drag its top edge, or the
  closed bar, to resize it. Drag it under 120px to close it. The grip has keyboard controls. The height is kept in
  `localStorage`.
- Worktrees: a rail item, always shown between Stashes and Submodules. The sidebar lists every checkout of the
  repository in three groups: This window, Other worktrees, and To clean up. Each row shows the branch (or the tag
  of a detached checkout), files not committed, commits not pushed, "local" for a branch not on any remote, and a
  lock.
- The selected worktree shows its files not committed and its commits not on the default branch. It can be opened in
  a new tab, shown in Finder, opened in Terminal, locked or unlocked, pushed, and removed. A worktree whose folder is
  gone offers Clean up (`git worktree prune`) and Find the folder… (`git worktree repair`). Every region has a
  loading, empty and error state.
- Add a worktree: check out an existing branch, a new branch from a start point, or a tag or commit (detached).
  Branches already checked out in a worktree are greyed out with where they are open. The folder defaults to
  `<repo>-<branch>` beside the repository. "Open it in a new tab" is on by default. A folder that already exists
  is refused before git runs.
- Remove a worktree: files not committed are stashed first (the stash is shared by every worktree), unless you
  untick it. The branch and its commits always stay. A locked worktree, and the one open in this window, can't be
  removed.
- Branches: "Open in a new worktree…" on a branch's menu.
- `worktree_list`, `worktree_add`, `worktree_remove`, `worktree_lock`, `worktree_unlock`, `worktree_prune` and
  `worktree_repair` commands. The command log marks worktree changes as writes.
- Tab groups: a superproject's tab and the tabs of the submodules opened from it sit together, as Chrome groups tabs.
  The superproject's tab is the group's chip, filled in its colour. A line in that colour runs under the group, and
  the group's open tab is outlined in it. A submodule whose superproject is not open stands alone and keeps
  "in <superproject>". Opening a superproject pulls its open submodules into its group.
- Collapsing tab groups: double-click a superproject's tab, or pick Collapse group from the right-click menu of any
  tab in the group, and only the superproject's tab stays. A collapse you make sticks: opening one of the group's tabs
  shows them while you are there, and leaving folds the group again. A group you never collapsed stays open. With two
  or more groups open, opening a tab of one collapses the others. Collapsed groups are kept in `repositories.toml`.
- Superproject tabs show the logo of their host (GitHub, GitLab, Bitbucket, Codeberg, Gitea, Azure Repos, AWS
  CodeCommit, SourceForge, RhodeCode), read from the main remote's URL; the layers mark when the host is unknown.
- Adding a repository: drop folders onto the window, or pick one with Open folder (⌘O). A folder inside a repository
  adds that repository, with a note saying where the drop was. A submodule first asks whether to add it or its
  superproject.
- The add form shows on every add, including for a repository already on Home. It sets the name shown on Home and
  on the tab, a colour from the project palette (Turquoise, Emerald, Sunflower, Carrot, Alizarin, River, Asphalt,
  Amethyst), and who commits there: your global identity, or its own `user.name` and `user.email` written to the
  repository's `.git/config`. Name and colour are kept in `repositories.toml`.
- Several folders at once open a list with every repository ticked. Add takes them all, or the pencil reviews one,
  with Review next and Back to the list.
- Home card menu: right-click a card or list row, or its ⋯ (shown on hover and focus; Shift+F10 from the keyboard).
  Open, Edit…, Show in Finder, Open in terminal, Copy path and Remove from Home…. A submodule's card can open its
  superproject; a card whose folder is gone offers Find the folder…, which moves its name, colour and tab to where it
  went.
- Edit… opens the add form as an edit: name, colour and who commits there, with Save.
- Remove from Home… asks first, then takes the repository off Home and closes its tab. The folder stays on disk.
- `repo_probe` finds the repository a folder sits in (its root, superproject, branch, main remote and the folder's
  place inside it) by reading files only. `home_heads` also returns the main remote and the superproject.
- Actions (⌘⇧P, View > Actions…): a box that finds any action by name and runs it, grouped as the menus group
  them, each row with its shortcut. On Home it lists only Open repository and Settings. ⌘⇧P again closes it.
- Pull or merge blocked by your edits: when git refuses because it would overwrite files you edited, a dialog lists
  those files and offers Stash and pull (or merge), which stashes only those files and keeps the stash in Stashes,
  or Discard and pull (or merge). Either one then runs the pull or merge again. `lib/blocked.ts` reads git's file
  list.
- Changes: a File with changes tab shows the selected file top to bottom with its changes coloured, and the Diff
  tab's hunk bars get expand arrows that show the lines around a hunk. `diff_worktree` takes an optional context
  line count (`-U<n>`); `None` keeps git's 3.
- Command log: click a row to open what git printed. The card shows the outcome (exit code, how long it took, when
  and where it ran) beside the output, numbered, with error lines in red. Links in the output open in the browser.
- After a push that offers a pull request, a "GitHub says" note (GitLab and Bitbucket too) carries the link and an
  Open pull request button. A push rejected with `(fetch first)` or `(non-fast-forward)` gets a "git says" note
  with Pull and Fetch.
- Command log filters: Reads (off by default) and Failed chips, Collapse all, and copy buttons for the output and the
  command.
- `LogEntry` keeps `repo` (where the command ran) and `out` (stdout then stderr, write commands only, up to 16,384
  characters), also in `commands.log`. `open_url` opens an `http(s)` address in the browser and refuses anything
  else.
- Command log: an All | You | nyct switch, starting on All each time the log opens, and a "you" or "nyct" tag on every
  row. You is what your actions ran (buttons, menus, shortcuts, dialogs), reads included; nyct is what it ran by
  itself (refreshing the screen, Home's probes, the fetch timer).
- `LogEntry` keeps `by` (`"you"` or `"nyct"`). Commands that run an action mark their git processes through
  `git::as_you`, a thread-local that resets afterwards, also on a panic. `remote_op` takes `background`, which the
  fetch timer sets so its fetch is logged as nyct.

### Changed

- Pull is ⌘⌥↓ and Push is ⌘⌥↑ (Ctrl+Alt+↓ and Ctrl+Alt+↑ on Windows and Linux), so ⌘⇧P is free for Actions.
- Moving a tab: the tab lifts and follows the pointer, a dashed slot shows where it will land, and the tabs it passes
  slide aside. Esc puts it back. A superproject's tab carries its whole group; a submodule moves only within its
  group, and no tab lands inside a group it isn't part of. ⌥⇧← and ⌥⇧→ move the focused tab, and a middle click
  closes one. `moveTab` now takes the tab to land before (`null` for the end) instead of an index.
- A submodule's tab uses the workflow mark instead of the folder.
- The Home tab's label is centred on its capital's height, level with the house.
- Every superproject shows its host's logo on Home, in the strip and in the add form, not only on its tab. A
  submodule's tile uses the workflow mark.
- Home's search matches the name shown and the folder name. Opening a submodule from its superproject no longer
  puts it on Home; only what you opened or added on its own is listed.
- App icon: the Circuit Butterfly, a butterfly in blue strokes whose wing veins branch out to red and yellow commit nodes, on a pale blue squircle. It
  replaces the branch glyph. The source is `src-tauri/icons/icon-source.png` (1024, transparent corners); regenerate
  every icon file from it with `bun tauri icon src-tauri/icons/icon-source.png`, then delete the `android/` and
  `ios/` folders it adds.
- Tab rows and segmented switches: the marker now lands at its exact box and slides from where it is drawn.
  Nothing snaps when the slide ends, and a new pick during a slide stays smooth.
- The sidebar slides with a CSS transition on the panel's grid columns instead of a scripted animation.
- `tilde()` moved to `lib/platform` so Settings and Home share it.
- Command log: one compact line per command instead of a table, after ypacapy's console history. A failed command's
  line is tinted red. The Show reads checkbox is now the Reads chip. A repository's tab lists only the commands
  run there; Home lists every repository's.

### Fixed

- A failed git command's toast leads with git's `error:` or `fatal:` line rather than the progress lines before it
  ("Updating a..b", "From host:repo"), and the toast's detail shows twice as many lines.
- A repository's own identity (`user.name` and `user.email` in its `.git/config`) was never seen: `identity_get`
  called its scope `"repo"` while the add form and Settings > Identity here looked for `"local"`. Both now show it.
- Home's search: ← and → move the cursor in the field again. They used to move the tile selection, so a typo could
  only be fixed by deleting back to it. ↑ and ↓ move the selection.

### Removed

- View > Command Palette… (⌘K), which only opened Switch branch. ⌘B still does.
- Home: the Clone button (no command behind it), the Add a repository card, the Latest on table (its log read
  every branch), and the unused stats and bars rules.
- `slideSide` from `lib/motion.ts`.

## [0.1.0] - 2026-12-13

### Added

- First version of nyct, a Tauri 2 desktop Git client that runs the system `git` and logs every command it runs.
- Changes: stage and unstage files and hunks, commit, reword, undo the last commit, discard, unified and side by
  side diffs.
- History: commit log, commit details and diffs, revert, cherry-pick, reset.
- Branches and tags: create, switch, rename, delete (local and remote), tags with push, merge, rebase, and a merge
  preview from `git merge-tree`.
- Conflicts: take ours, theirs or both, three-way versions, write a resolved file, continue or abort.
- Stashes: push, browse files and diffs, apply, restore, drop, branch from a stash.
- Submodules: list, update, record.
- Remotes: fetch, pull, push, force push, and add, edit and remove remotes.
- Settings: global and per-repository identity, commit signing, `.gitignore` editor, light and dark themes,
  system fonts, compact rows.
- Command log pane, and config and state kept in `~/.config/nyct` and `~/.local/state/nyct`.
- `scripts/make-demo-repo.sh` to build a sample repository to try nyct on.
- Hallmark design preview in `.hallmark/`.

[Unreleased]: https://github.com/jimmyfish/nyct/compare/ebe9969...HEAD
[0.1.0]: https://github.com/jimmyfish/nyct/commit/ebe9969
