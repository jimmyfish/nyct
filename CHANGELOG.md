# Changelog

All notable changes to nyct are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Home is a launcher: "Where to?", a search field that has focus on open, and an Open folder button. Below them are
  the repositories you opened before, as colour tiles with the newest first. Type to filter by name, use the arrow
  keys to move the selection, Enter to open, Esc to clear.
- Home tiles show the branch or detached hash, the parent folder from `~`, a Merging or Rebasing badge, and
  "Folder not found" when the folder has moved. An open tab's live state takes priority over the state read from disk.
- `home_heads` reads `HEAD`, `MERGE_HEAD`, `rebase-*` and `.gitmodules` straight from each git dir. It follows a
  `.git` file for submodules and worktrees. Home used to run 9 git processes for each repository and now runs none.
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

### Changed

- App icon: a page of code with the removed line sliding out to the left and the added line sliding in from the
  right. It replaces the branch glyph. The source is `src-tauri/icons/icon.svg`; regenerate every icon file from it
  with `bun tauri icon src-tauri/icons/icon.svg`.
- Tab rows and segmented switches: the marker now lands at its exact box and slides from where it is drawn.
  Nothing snaps when the slide ends, and a new pick during a slide stays smooth.
- The sidebar slides with a CSS transition on the panel's grid columns instead of a scripted animation.
- `tilde()` moved to `lib/platform` so Settings and Home share it.

### Removed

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
