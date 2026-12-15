# Graph Report - nyct  (2026-12-15)

## Corpus Check
- 156 files · ~648,329 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 48 file(s) not represented in the graph (top: .css 40, (none) 4, .lock 1)

## Summary
- 1472 nodes · 4562 edges · 72 communities (43 shown, 29 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 168 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `db61a736`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BranchDialogs.tsx
- HistoryPane.tsx
- src/types.ts
- page.js
- commands.rs
- paths.rs
- WorktreesPane.tsx
- git_tests.rs
- package.json
- submodules.rs
- GitResult
- tests.rs
- config.rs
- worktrees.rs
- rules
- git.rs
- mock.rs
- [Unreleased]
- tauri.conf.json
- remotes.rs
- react
- repos.ts
- command_log
- compilerOptions
- repo.rs
- themes.ts
- Icon
- tabSlide.ts
- repo_probe
- nyct
- DiffView.tsx
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- App.tsx
- BranchesPane.tsx
- serialize
- add.ts
- SubmodulesPane.tsx
- repo_log
- nyct
- commit_detail
- stash_files
- os.rs
- git_tool
- identity_get
- remotes_list
- repo_open
- home_heads
- remote_op
- submodule_list
- worktree_list
- Strip.tsx
- CommandLog.tsx
- AddRepo.tsx
- ChangesPane.tsx

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 108 edges
2. `useStore` - 106 edges
3. `Icon()` - 84 edges
4. `blocking()` - 71 edges
5. `s()` - 56 edges
6. `commit_file()` - 45 edges
7. `sh()` - 45 edges
8. `errText()` - 44 edges
9. `init()` - 39 edges
10. `react` - 37 edges

## Surprising Connections (you probably didn't know these)
- `Changed` --references--> `tilde()`  [INFERRED]
  CHANGELOG.md → src/lib/platform.ts
- `Added` --references--> `LogEntry`  [INFERRED]
  CHANGELOG.md → src/bindings/LogEntry.ts
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `diff_commit()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/history.rs → src-tauri/src/git.rs
- `submodule_record()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/submodules.rs → src-tauri/src/git.rs

## Import Cycles
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/mock.rs -> src-tauri/src/git/history.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`

## Communities (72 total, 29 thin omitted)

### Community 0 - "BranchDialogs.tsx"
Cohesion: 0.13
Nodes (41): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+33 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.11
Nodes (40): Pane(), baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips() (+32 more)

### Community 2 - "src/types.ts"
Cohesion: 0.08
Nodes (22): Change, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool, Head (+14 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.06
Nodes (57): apply_patch(), blocking(), cherry_pick(), commit(), conflict_sides(), create_branch(), create_tag(), delete_branch() (+49 more)

### Community 5 - "paths.rs"
Cohesion: 0.10
Nodes (35): common_dir(), core_worktree(), git_dir(), home_head(), home_heads(), HomeHead, Probe, probe() (+27 more)

### Community 6 - "WorktreesPane.tsx"
Cohesion: 0.23
Nodes (18): Badges(), baseOf(), Detail(), dirOf(), Field(), GoneDetail(), letter(), Row (+10 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.11
Nodes (88): assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict(), diff_worktree_default_context_is_three_lines() (+80 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (45): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+37 more)

### Community 10 - "submodules.rs"
Cohesion: 0.13
Nodes (25): pushed_to(), reword(), unstage(), has_head(), Commit, CommitDetail, diff_commit(), diff_worktree() (+17 more)

### Community 11 - "GitResult"
Cohesion: 0.16
Nodes (30): apply_cached(), apply_patch(), cherry_pick(), commit(), discard(), head_hash(), parent_count(), RawCommit (+22 more)

### Community 12 - "tests.rs"
Cohesion: 0.19
Nodes (31): command_log(), COUNTER, SETUP, branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_keeps_write_output_and_repo(), command_log_records_writes_and_reads(), commit_file() (+23 more)

### Community 13 - "config.rs"
Cohesion: 0.22
Nodes (14): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+6 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 16 - "rules"
Cohesion: 0.07
Nodes (28): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, files (+20 more)

### Community 17 - "git.rs"
Cohesion: 0.09
Nodes (20): base(), config_get(), exec(), format_args(), is_write(), LOG, LOG_CAP, LOG_FILE (+12 more)

### Community 18 - "mock.rs"
Cohesion: 0.10
Nodes (4): dump_mock(), to(), open_command_log(), run()

### Community 19 - "[Unreleased]"
Cohesion: 0.18
Nodes (9): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Fixed, Removed, [Unreleased] (+1 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.14
Nodes (27): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+19 more)

### Community 22 - "react"
Cohesion: 0.20
Nodes (14): react, AskRow, WholeFile(), baseOf(), ConflictPane(), dirOf(), plural(), split() (+6 more)

### Community 23 - "repos.ts"
Cohesion: 0.07
Nodes (45): Blocked, blockedFiles(), Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold() (+37 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.28
Nodes (15): Change, default_branch(), Head, open(), Ref, refs(), remote_names(), RepoInfo (+7 more)

### Community 28 - "themes.ts"
Cohesion: 0.05
Nodes (90): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), AccountsPane() (+82 more)

### Community 29 - "Icon"
Cohesion: 0.23
Nodes (13): plural(), SwitchBox(), CommitLine(), CommitLock, plural(), CtxHost(), CtxMenuBox(), MenuList() (+5 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.08
Nodes (26): ghost(), installModalExit(), isMac, keyParts(), KEYS, lastSep(), MODS, ORDER (+18 more)

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

### Community 36 - "DiffView.tsx"
Cohesion: 0.15
Nodes (17): atHeader(), DiffView(), hunkText(), Pick, WORD, buildPatch(), contextGaps(), DiffLine (+9 more)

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
Cohesion: 0.07
Nodes (47): @tauri-apps/api, zustand, ICON, api, errText(), BranchActions, branchActions(), forecasts (+39 more)

### Community 41 - "App.tsx"
Cohesion: 0.09
Nodes (39): App(), start(), Actions(), ActionsBox(), marked(), BranchSwitch(), LogBar(), dialogOpen() (+31 more)

### Community 43 - "BranchesPane.tsx"
Cohesion: 0.26
Nodes (14): Commit, BranchesPane(), Group, indent(), FolderRow(), rowMenuKeys(), ctxAt(), ctxBelow() (+6 more)

### Community 45 - "serialize"
Cohesion: 0.43
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 46 - "add.ts"
Cohesion: 0.17
Nodes (21): Probe, AddItem, AddPlan, norm(), planAdd(), forget(), relocate(), colourOf() (+13 more)

### Community 47 - "SubmodulesPane.tsx"
Cohesion: 0.18
Nodes (18): BlockedByEdits(), letterOf(), read(), plural(), Badges(), Between, GROUP_LABEL, letterOfChange() (+10 more)

### Community 60 - "os.rs"
Cohesion: 0.17
Nodes (17): abs_path(), clean_err(), which(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with() (+9 more)

### Community 74 - "Strip.tsx"
Cohesion: 0.14
Nodes (20): arrange(), Drag, INERT, inOrder(), Kind, layoutLeft(), logos, Press (+12 more)

### Community 75 - "CommandLog.tsx"
Cohesion: 0.12
Nodes (37): calm(), Fold(), Grip, grip, gripKey(), keep(), Linked(), LogCard() (+29 more)

### Community 76 - "AddRepo.tsx"
Cohesion: 0.21
Nodes (24): AddForm(), AddRepo(), and(), ColourPick(), DropOverlay(), ListDialog(), norm(), shown() (+16 more)

### Community 77 - "ChangesPane.tsx"
Cohesion: 0.11
Nodes (29): baseOf(), Changes(), ChangesPane(), dirOf(), File, fileOf(), FileRow(), FolderCheck() (+21 more)

## Knowledge Gaps
- **1 isolated node(s):** `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 333 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **29 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useStore` connect `themes.ts` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `DiffView.tsx`, `WorktreesPane.tsx`, `store.ts`, `App.tsx`, `Strip.tsx`, `BranchesPane.tsx`, `AddRepo.tsx`, `ChangesPane.tsx`, `CommandLog.tsx`, `SubmodulesPane.tsx`, `add.ts`, `react`, `repos.ts`, `Icon`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `nyct` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `BranchDialogs.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12624584717607973 - nodes in this community are weakly interconnected._
- **Why does `tab()` connect `repos.ts` to `page.js`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1110204081632653 - nodes in this community are weakly interconnected._
- **Why does `GitResult` connect `GitResult` to `commands.rs`, `submodules.rs`, `config.rs`, `worktrees.rs`, `git.rs`, `remotes.rs`, `repo.rs`, `os.rs`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._