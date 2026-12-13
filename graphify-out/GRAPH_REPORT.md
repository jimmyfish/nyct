# Graph Report - nyct  (2026-12-13)

## Corpus Check
- 134 files · ~313,174 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 45 file(s) not represented in the graph (top: .css 37, (none) 4, .lock 1)

## Summary
- 1263 nodes · 3823 edges · 70 communities (48 shown, 22 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 149 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0c87072b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- repos.ts
- HistoryPane.tsx
- src/types.ts
- page.js
- commands.rs
- paths.rs
- serialize
- git_tests.rs
- package.json
- Icon
- useStore
- GitResult
- tests.rs
- config.rs
- worktrees.rs
- WorktreesPane.tsx
- rules
- git.rs
- platform.ts
- SubmodulesPane.tsx
- tauri.conf.json
- remotes.rs
- ref_bun_test
- WorktreeDialogs.tsx
- ChangesPane.tsx
- compilerOptions
- repo.rs
- os.rs
- themes.ts
- stash.rs
- submodules.rs
- tabSlide.ts
- look.ts
- nyct
- BranchesPane.tsx
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- [Unreleased]
- useStore
- BranchDialogs.tsx
- diff.ts
- CommandLog.tsx
- SchemePicker.tsx
- tree.test.ts
- mock.rs
- repo_log
- nyct
- commit_detail
- stash_files
- conflicts.rs
- git_tool
- identity_get
- command_log
- remotes_list
- repo_open
- home_heads
- remote_op
- submodule_list
- worktree_list

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 107 edges
2. `useStore` - 96 edges
3. `Icon()` - 70 edges
4. `blocking()` - 69 edges
5. `s()` - 45 edges
6. `sh()` - 40 edges
7. `commit_file()` - 39 edges
8. `errText()` - 34 edges
9. `Ask()` - 34 edges
10. `react` - 33 edges

## Surprising Connections (you probably didn't know these)
- `Changed` --references--> `tilde()`  [INFERRED]
  CHANGELOG.md → src/lib/platform.ts
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `diff_commit()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/history.rs → src-tauri/src/git.rs
- `submodule_record()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/submodules.rs → src-tauri/src/git.rs
- `worktree_lock()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/worktrees.rs → src-tauri/src/git.rs

## Import Cycles
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`

## Communities (70 total, 22 thin omitted)

### Community 0 - "repos.ts"
Cohesion: 0.16
Nodes (17): Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold(), TREES, bumpRecent() (+9 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.10
Nodes (41): baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips(), FileHead() (+33 more)

### Community 2 - "src/types.ts"
Cohesion: 0.07
Nodes (24): Change, Commit, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool (+16 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.07
Nodes (56): apply_patch(), blocking(), cherry_pick(), commit(), conflict_sides(), create_branch(), create_tag(), delete_branch() (+48 more)

### Community 5 - "paths.rs"
Cohesion: 0.17
Nodes (21): abs_var(), APP_DIR, command_log_file(), config_dir(), data_paths(), DataPaths, ensure(), home() (+13 more)

### Community 6 - "serialize"
Cohesion: 0.53
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 7 - "git_tests.rs"
Cohesion: 0.14
Nodes (68): canon(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict(), discard_with_stash_first_keeps_everything_in_a_stash(), discard_without_stash_returns_none_and_leaves_stashes_alone(), fetch_with_prune_drops_a_branch_deleted_on_the_remote() (+60 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (46): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+38 more)

### Community 9 - "Icon"
Cohesion: 0.16
Nodes (20): react, plural(), SwitchBox(), CommitLine(), CommitLock, plural(), CtxMenuBox(), MenuList() (+12 more)

### Community 10 - "useStore"
Cohesion: 0.12
Nodes (37): App(), start(), BranchSwitch(), LogBar(), LogDrawer(), LogGrip(), CtxHost(), dialogOpen() (+29 more)

### Community 11 - "GitResult"
Cohesion: 0.16
Nodes (36): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+28 more)

### Community 12 - "tests.rs"
Cohesion: 0.21
Nodes (29): COUNTER, SETUP, branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_records_writes_and_reads(), commit_file(), configure(), COUNTER (+21 more)

### Community 13 - "config.rs"
Cohesion: 0.23
Nodes (15): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+7 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 15 - "WorktreesPane.tsx"
Cohesion: 0.20
Nodes (18): Pane(), Badges(), baseOf(), Detail(), dirOf(), Field(), GoneDetail(), letter() (+10 more)

### Community 16 - "rules"
Cohesion: 0.07
Nodes (28): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, files (+20 more)

### Community 17 - "git.rs"
Cohesion: 0.10
Nodes (16): base(), clean_err(), command_log(), config_get(), exec(), format_args(), is_write(), LOG (+8 more)

### Community 18 - "platform.ts"
Cohesion: 0.13
Nodes (12): ghost(), installModalExit(), basename(), isMac, keyParts(), KEYS, lastSep(), MODS (+4 more)

### Community 19 - "SubmodulesPane.tsx"
Cohesion: 0.22
Nodes (18): plural(), Badges(), Between, GROUP_LABEL, letterOfChange(), RecordAsk(), short(), SubDetail() (+10 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.23
Nodes (15): current_branch(), delete_remote_branch(), push_remote(), push_tags(), Remote, remote_add(), remote_op(), remote_remove() (+7 more)

### Community 22 - "ref_bun_test"
Cohesion: 0.38
Nodes (3): findRepos(), markMatch(), REPOS

### Community 23 - "WorktreeDialogs.tsx"
Cohesion: 0.22
Nodes (18): AddWorktree(), arg(), baseOf(), dirOf(), LockWorktree(), Mode, MODES, RemoveWorktree() (+10 more)

### Community 24 - "ChangesPane.tsx"
Cohesion: 0.11
Nodes (38): AskRow, baseOf(), Changes(), ChangesPane(), dirOf(), File, fileOf(), FileRow() (+30 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.30
Nodes (14): Change, default_branch(), Head, open(), Ref, refs(), RepoInfo, Snapshot (+6 more)

### Community 27 - "os.rs"
Cohesion: 0.18
Nodes (9): git_dir(), home_head(), home_heads(), HomeHead, code_cli(), open_file(), open_terminal(), os_run() (+1 more)

### Community 28 - "themes.ts"
Cohesion: 0.11
Nodes (26): alpha(), BUILTIN, BuiltinId, contrast(), DEFAULT_SCHEME, fit(), Ghostty, hex() (+18 more)

### Community 29 - "stash.rs"
Cohesion: 0.36
Nodes (9): stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files(), stash_ref(), stash_restore() (+1 more)

### Community 30 - "submodules.rs"
Cohesion: 0.13
Nodes (24): Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast, forecast() (+16 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.18
Nodes (15): Box, installTabSlide(), measure(), pass(), pseudo(), reduced(), schedule(), Seen (+7 more)

### Community 32 - "look.ts"
Cohesion: 0.15
Nodes (14): MONO_FALLBACK, MONO_FONTS, stack(), UI_FALLBACK, UI_FONTS, applyLook(), LookPeek, schemeKeys (+6 more)

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

### Community 36 - "BranchesPane.tsx"
Cohesion: 0.32
Nodes (13): BranchesPane(), Group, indent(), FolderRow(), rowMenuKeys(), ctxAt(), ctxBelow(), mark() (+5 more)

### Community 37 - "AGENTS.md"
Cohesion: 0.33
Nodes (5): AGENTS.md, Implementation work: parallel agents, never one long agent, Previews and proposals: always through /hallmark, Project knowledge: read the graphify graph first, Styles: one CSS file per component

### Community 38 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 39 - "make-demo-repo.sh"
Cohesion: 0.83
Nodes (3): c(), make-demo-repo.sh script, w()

### Community 40 - "store.ts"
Cohesion: 0.10
Nodes (32): zustand, ICON, errText(), BranchActions, ChangesActions, changesActions(), details, diffs (+24 more)

### Community 41 - "[Unreleased]"
Cohesion: 0.22
Nodes (8): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Removed, [Unreleased], tilde()

### Community 43 - "useStore"
Cohesion: 0.17
Nodes (37): AccountsPane(), AppChoice(), AppearancePane(), Choice(), CommitsPane(), DataPane(), EDITORS, fail() (+29 more)

### Community 44 - "BranchDialogs.tsx"
Cohesion: 0.14
Nodes (31): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+23 more)

### Community 45 - "diff.ts"
Cohesion: 0.25
Nodes (9): buildPatch(), DiffLine, diffStats(), Hunk, lineKey(), ParsedDiff, parseDiff(), splitRows() (+1 more)

### Community 46 - "CommandLog.tsx"
Cohesion: 0.26
Nodes (11): calm(), Grip, grip, gripKey(), keep(), maxH(), setGrip(), startResize() (+3 more)

### Community 47 - "SchemePicker.tsx"
Cohesion: 0.29
Nodes (11): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), osDark() (+3 more)

### Community 48 - "tree.test.ts"
Cohesion: 0.20
Nodes (5): baseOf(), Node, TreeEntry, PATHS, SCHEDULE

### Community 49 - "mock.rs"
Cohesion: 0.09
Nodes (4): dump_mock(), to(), open_command_log(), run()

### Community 60 - "conflicts.rs"
Cohesion: 0.39
Nodes (8): abs_path(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with(), union(), op_state()

## Knowledge Gaps
- **1 isolated node(s):** `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 285 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `GitResult` connect `GitResult` to `commands.rs`, `config.rs`, `worktrees.rs`, `git.rs`, `remotes.rs`, `repo.rs`, `os.rs`, `conflicts.rs`, `stash.rs`, `submodules.rs`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **Are the 6 inferred relationships involving `s()` (e.g. with `home_heads_keeps_the_order_and_count_of_the_roots()` and `home_heads_marks_a_missing_folder_and_a_plain_folder_as_gone()`) actually correct?**
  _`s()` has 6 INFERRED edges - model-reasoned connections that need verification._
- **What connects `nyct` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10407239819004525 - nodes in this community are weakly interconnected._
- **Why does `useStore` connect `useStore` to `repos.ts`, `HistoryPane.tsx`, `BranchesPane.tsx`, `store.ts`, `Icon`, `useStore`, `BranchDialogs.tsx`, `CommandLog.tsx`, `SchemePicker.tsx`, `WorktreesPane.tsx`, `SubmodulesPane.tsx`, `WorktreeDialogs.tsx`, `ChangesPane.tsx`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Icon` to `HistoryPane.tsx`, `BranchesPane.tsx`, `package.json`, `useStore`, `useStore`, `BranchDialogs.tsx`, `CommandLog.tsx`, `SchemePicker.tsx`, `WorktreesPane.tsx`, `platform.ts`, `SubmodulesPane.tsx`, `WorktreeDialogs.tsx`, `ChangesPane.tsx`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._