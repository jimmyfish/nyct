# Graph Report - nyct  (2026-12-17)

## Corpus Check
- 172 files · ~798,549 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 49 file(s) not represented in the graph (top: .css 41, (none) 4, .lock 1)

## Summary
- 1613 nodes · 5020 edges · 76 communities (56 shown, 20 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 205 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2b5a5759`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- CommitInfo.tsx
- Home.tsx
- src/types.ts
- page.js
- commands.rs
- paths.rs
- home.rs
- git_tests.rs
- package.json
- SettingsModal.tsx
- run_code
- changes.rs
- tests.rs
- config.rs
- worktrees.rs
- AddRepo.tsx
- rules
- git.rs
- Actions.tsx
- history.rs
- tauri.conf.json
- remotes.rs
- WorktreesPane.tsx
- AGENTS.md
- submodules.ts
- compilerOptions
- repo.rs
- SubmodulesPane.tsx
- cli_tests.rs
- platform.ts
- Icon
- tabSlide.ts
- GraphPane.tsx
- ChangesPane.tsx
- Icon
- nyct
- Strip.tsx
- tabGroups.test.ts
- default.json
- make-demo-repo.sh
- store.ts
- BranchDialogs.tsx
- [Unreleased]
- ref_bun_test
- stash.rs
- add.ts
- commit_detail
- BranchesPane.tsx
- WorktreeDialogs.tsx
- blocking
- os.rs
- stash_files
- nyct
- git_tool
- repo_probe
- command_log
- motion.ts
- ref_bun_test
- branches.ts
- remote_op
- CommandLog.tsx
- fonts.rs
- LogEntry.ts

## God Nodes (most connected - your core abstractions)
1. `useStore` - 111 edges
2. `GitResult` - 109 edges
3. `Icon()` - 89 edges
4. `s()` - 56 edges
5. `commit_file()` - 50 edges
6. `yours()` - 49 edges
7. `sh()` - 47 edges
8. `errText()` - 46 edges
9. `init()` - 44 edges
10. `react` - 39 edges

## Surprising Connections (you probably didn't know these)
- `Changed` --references--> `tilde()`  [INFERRED]
  CHANGELOG.md → src/lib/platform.ts
- `Styles: one CSS file per component` --references--> `App()`  [INFERRED]
  CLAUDE.md → src/App.tsx
- `Added` --references--> `LogEntry`  [INFERRED]
  CHANGELOG.md → src/bindings/LogEntry.ts
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `diff_commit()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/history.rs → src-tauri/src/git.rs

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

## Communities (76 total, 20 thin omitted)

### Community 0 - "CommitInfo.tsx"
Cohesion: 0.11
Nodes (39): Pane(), baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips() (+31 more)

### Community 1 - "Home.tsx"
Cohesion: 0.16
Nodes (17): Facts, Home(), Name(), OP, plural(), RemoveAsk(), showInSuperproject(), activityDays() (+9 more)

### Community 2 - "src/types.ts"
Cohesion: 0.07
Nodes (25): Change, Cli, CliState, Commit, CommitDetail, DataPaths, FileStat, FontList (+17 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.08
Nodes (45): apply_patch(), cherry_pick(), commit(), create_branch(), create_tag(), delete_branch(), delete_remote_branch(), delete_tag() (+37 more)

### Community 5 - "paths.rs"
Cohesion: 0.10
Nodes (23): dump_mock(), to(), abs_var(), APP_DIR, command_log_file(), config_dir(), data_paths(), DataPaths (+15 more)

### Community 6 - "home.rs"
Cohesion: 0.20
Nodes (18): activity(), ACTIVITY_SECS, collect_activity(), common_dir(), core_worktree(), git_dir(), home_head(), home_heads() (+10 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.09
Nodes (98): append_reflog(), assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict() (+90 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (39): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+31 more)

### Community 9 - "SettingsModal.tsx"
Cohesion: 0.05
Nodes (90): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), AccountsPane() (+82 more)

### Community 10 - "run_code"
Cohesion: 0.16
Nodes (20): abs_path(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with(), union(), op_state() (+12 more)

### Community 11 - "changes.rs"
Cohesion: 0.20
Nodes (28): apply_cached(), apply_patch(), cherry_pick(), commit(), discard(), head_hash(), parent_count(), pushed_to() (+20 more)

### Community 12 - "tests.rs"
Cohesion: 0.19
Nodes (31): as_you_restores_nyct_after_it_returns_even_when_nested(), as_you_restores_nyct_when_the_closure_panics(), branch_tag_revert_and_cherry_pick_round_trip(), clean(), clear_log_drops_only_that_repos_entries(), command_log_keeps_write_output_and_repo(), command_log_marks_writes_inside_as_you_and_reads_outside_as_nyct(), command_log_records_writes_and_reads() (+23 more)

### Community 13 - "config.rs"
Cohesion: 0.22
Nodes (14): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+6 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 15 - "AddRepo.tsx"
Cohesion: 0.32
Nodes (17): AddForm(), AddRepo(), and(), ColourPick(), DropOverlay(), ListDialog(), norm(), shown() (+9 more)

### Community 16 - "rules"
Cohesion: 0.06
Nodes (38): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, css (+30 more)

### Community 17 - "git.rs"
Cohesion: 0.07
Nodes (20): as_you(), base(), By, Nyct, You, command_log(), config_get(), error_first() (+12 more)

### Community 18 - "Actions.tsx"
Cohesion: 0.19
Nodes (15): Actions(), ActionsBox(), marked(), dialogOpen(), Action, ActionGroup, actionList(), matchActions() (+7 more)

### Community 19 - "history.rs"
Cohesion: 0.24
Nodes (12): Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast, forecast() (+4 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.08
Nodes (23): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+15 more)

### Community 21 - "remotes.rs"
Cohesion: 0.15
Nodes (25): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+17 more)

### Community 22 - "WorktreesPane.tsx"
Cohesion: 0.23
Nodes (18): plural(), Badges(), baseOf(), Detail(), dirOf(), Field(), GoneDetail(), letter() (+10 more)

### Community 23 - "AGENTS.md"
Cohesion: 0.33
Nodes (5): AGENTS.md, Implementation work: parallel agents, never one long agent, Previews and proposals: always through /hallmark, Project knowledge: read the graphify graph first, Styles: one CSS file per component

### Community 24 - "submodules.ts"
Cohesion: 0.28
Nodes (6): plural(), SUB_GROUPS, SubGroup, SubmoduleActions, submoduleActions(), subRoot()

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.30
Nodes (14): Change, default_branch(), Head, open(), Ref, refs(), RepoInfo, Snapshot (+6 more)

### Community 27 - "SubmodulesPane.tsx"
Cohesion: 0.26
Nodes (11): Badges(), Between, GROUP_LABEL, letterOfChange(), RecordAsk(), short(), SubDetail(), SubmodulesPane() (+3 more)

### Community 28 - "cli_tests.rs"
Cohesion: 0.09
Nodes (38): applescript_str(), as_admin(), blocking(), Cli, cli_install(), CLI_LINK, cli_remove(), cli_status() (+30 more)

### Community 29 - "platform.ts"
Cohesion: 0.18
Nodes (7): isMac, keyParts(), KEYS, lastSep(), MODS, ORDER, OsCopy

### Community 30 - "Icon"
Cohesion: 0.13
Nodes (27): react, CommitLine(), CommitLock, plural(), baseOf(), ConflictPane(), dirOf(), plural() (+19 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.12
Nodes (19): ghost(), installModalExit(), Os, OS, Box, installTabSlide(), measure(), pass() (+11 more)

### Community 32 - "GraphPane.tsx"
Cohesion: 0.18
Nodes (16): clampSplit(), lane(), Lanes(), RefPills(), SPLIT, dotX(), GraphRow, LANE_COLORS (+8 more)

### Community 33 - "ChangesPane.tsx"
Cohesion: 0.09
Nodes (44): AskRow, baseOf(), Changes(), ChangesPane(), dirOf(), File, fileOf(), FileRow() (+36 more)

### Community 34 - "Icon"
Cohesion: 0.12
Nodes (31): App(), start(), BlockedByEdits(), letterOf(), read(), BranchSwitch(), plural(), SwitchBox() (+23 more)

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

### Community 36 - "Strip.tsx"
Cohesion: 0.18
Nodes (15): arrange(), Drag, INERT, inOrder(), Kind, layoutLeft(), logos, Press (+7 more)

### Community 37 - "tabGroups.test.ts"
Cohesion: 0.08
Nodes (44): Blocked, blockedFiles(), Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold() (+36 more)

### Community 38 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 39 - "make-demo-repo.sh"
Cohesion: 0.83
Nodes (3): c(), make-demo-repo.sh script, w()

### Community 40 - "store.ts"
Cohesion: 0.09
Nodes (33): zustand, buildPatch(), BranchActions, ChangesActions, changesActions(), details, diffs, HistoryActions (+25 more)

### Community 41 - "BranchDialogs.tsx"
Cohesion: 0.21
Nodes (27): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+19 more)

### Community 43 - "[Unreleased]"
Cohesion: 0.25
Nodes (7): [0.1.0] - 2026-12-13, Added, Changed, Changelog, Fixed, Removed, [Unreleased]

### Community 44 - "ref_bun_test"
Cohesion: 0.52
Nodes (5): HostLogo, hostLogo(), hostOf(), HOSTS, mainRemote()

### Community 45 - "stash.rs"
Cohesion: 0.36
Nodes (9): stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files(), stash_ref(), stash_restore() (+1 more)

### Community 46 - "add.ts"
Cohesion: 0.20
Nodes (19): AddItem, AddPlan, norm(), planAdd(), forget(), relocate(), colourOf(), COLOURS (+11 more)

### Community 48 - "BranchesPane.tsx"
Cohesion: 0.36
Nodes (11): BranchesPane(), Group, indent(), FolderRow(), ctxAt(), ctxBelow(), mark(), tidy() (+3 more)

### Community 49 - "WorktreeDialogs.tsx"
Cohesion: 0.22
Nodes (18): AddWorktree(), arg(), baseOf(), dirOf(), LockWorktree(), Mode, MODES, RemoveWorktree() (+10 more)

### Community 50 - "blocking"
Cohesion: 0.07
Nodes (20): blocking(), conflict_sides(), diff_commit(), diff_worktree(), forecast(), home_heads(), identity_get(), ignore_read() (+12 more)

### Community 53 - "os.rs"
Cohesion: 0.29
Nodes (9): clean_err(), which(), code_cli(), open_file(), open_terminal(), open_url(), os_run(), reveal() (+1 more)

### Community 61 - "motion.ts"
Cohesion: 0.13
Nodes (17): glidePlan(), glideRows(), ms(), rows(), Seen, still(), timing(), tok() (+9 more)

### Community 64 - "ref_bun_test"
Cohesion: 0.22
Nodes (4): Probe, findRepos(), recent, REPOS

### Community 65 - "branches.ts"
Cohesion: 0.29
Nodes (5): branchActions(), forecasts, lineages, RefKey, syncOpts()

### Community 75 - "CommandLog.tsx"
Cohesion: 0.12
Nodes (39): calm(), Fold(), Grip, grip, gripKey(), keep(), Linked(), LogCard() (+31 more)

### Community 80 - "fonts.rs"
Cohesion: 0.53
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 81 - "LogEntry.ts"
Cohesion: 0.50
Nodes (3): Added, By, LogEntry

## Knowledge Gaps
- **6 isolated node(s):** `Nyct`, `You`, `Off`, `On`, `Taken` (+1 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 364 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **20 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Icon` to `CommitInfo.tsx`, `ChangesPane.tsx`, `Icon`, `GraphPane.tsx`, `Home.tsx`, `Strip.tsx`, `package.json`, `BranchDialogs.tsx`, `SettingsModal.tsx`, `CommandLog.tsx`, `add.ts`, `AddRepo.tsx`, `BranchesPane.tsx`, `WorktreeDialogs.tsx`, `Actions.tsx`, `WorktreesPane.tsx`, `SubmodulesPane.tsx`, `tabSlide.ts`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Nyct`, `You`, `Off` to the rest of the system?**
  _6 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `CommitInfo.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11224489795918367 - nodes in this community are weakly interconnected._
- **Why does `useStore` connect `Icon` to `CommitInfo.tsx`, `Home.tsx`, `SettingsModal.tsx`, `AddRepo.tsx`, `Actions.tsx`, `WorktreesPane.tsx`, `submodules.ts`, `SubmodulesPane.tsx`, `Icon`, `GraphPane.tsx`, `ChangesPane.tsx`, `Strip.tsx`, `tabGroups.test.ts`, `store.ts`, `BranchDialogs.tsx`, `add.ts`, `BranchesPane.tsx`, `WorktreeDialogs.tsx`, `branches.ts`, `CommandLog.tsx`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0672316384180791 - nodes in this community are weakly interconnected._
- **Why does `GitResult` connect `changes.rs` to `commands.rs`, `run_code`, `config.rs`, `stash.rs`, `worktrees.rs`, `git.rs`, `blocking`, `history.rs`, `remotes.rs`, `os.rs`, `repo.rs`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._