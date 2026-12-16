# Graph Report - nyct  (2026-12-16)

## Corpus Check
- 166 files · ~730,005 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 49 file(s) not represented in the graph (top: .css 41, (none) 4, .lock 1)

## Summary
- 1555 nodes · 4831 edges · 79 communities (60 shown, 19 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 174 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1aca88ca`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- StashPane.tsx
- SettingsModal.tsx
- src/types.ts
- page.js
- commands.rs
- paths.rs
- tabGroups.test.ts
- git_tests.rs
- package.json
- SettingsModal.tsx
- history.rs
- changes.rs
- tests.rs
- config.rs
- worktrees.rs
- mock.rs
- rules
- git.rs
- Actions.tsx
- useStore
- tauri.conf.json
- remotes.rs
- WorktreesPane.tsx
- AGENTS.md
- identity_get
- compilerOptions
- repo.rs
- run_code
- Icon
- Strip.tsx
- Icon.tsx
- tabSlide.ts
- graph.test.ts
- DiffView.tsx
- WorktreeDialogs.tsx
- nyct
- BranchesPane.tsx
- tabGroups.test.ts
- default.json
- make-demo-repo.sh
- store.ts
- BranchDialogs.tsx
- [Unreleased]
- Snapshot.ts
- stash.rs
- add.ts
- motion.ts
- Home.tsx
- CommitInfo.tsx
- blocking
- os.rs
- platform.ts
- nyct
- look.ts
- serialize
- scripts
- @tauri-apps/plugin-dialog
- tree.test.ts
- host.ts
- WorktreeInfo.ts
- repo_snapshot
- vite
- as_you
- remote_op
- home_heads
- repo_probe
- clear_log
- CommandLog.tsx

## God Nodes (most connected - your core abstractions)
1. `useStore` - 111 edges
2. `GitResult` - 109 edges
3. `Icon()` - 87 edges
4. `s()` - 56 edges
5. `yours()` - 50 edges
6. `commit_file()` - 50 edges
7. `sh()` - 47 edges
8. `errText()` - 44 edges
9. `init()` - 44 edges
10. `react` - 39 edges

## Surprising Connections (you probably didn't know these)
- `Styles: one CSS file per component` --references--> `App()`  [INFERRED]
  CLAUDE.md → src/App.tsx
- `Changed` --references--> `tilde()`  [INFERRED]
  CHANGELOG.md → src/lib/platform.ts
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

## Communities (79 total, 19 thin omitted)

### Community 0 - "StashPane.tsx"
Cohesion: 0.14
Nodes (19): CommitLine(), CommitLock, plural(), OP_NOUN, OP_WORD, SIDEBAR_DEFAULT, SplitButton(), DropStash() (+11 more)

### Community 1 - "SettingsModal.tsx"
Cohesion: 0.16
Nodes (34): AccountsPane(), AppChoice(), AppearancePane(), Choice(), CommitsPane(), DataPane(), EDITORS, fail() (+26 more)

### Community 2 - "src/types.ts"
Cohesion: 0.11
Nodes (14): Commit, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool, HomeHead (+6 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.08
Nodes (45): apply_patch(), cherry_pick(), commit(), create_branch(), create_tag(), delete_branch(), delete_remote_branch(), delete_tag() (+37 more)

### Community 5 - "paths.rs"
Cohesion: 0.08
Nodes (39): activity(), ACTIVITY_SECS, collect_activity(), common_dir(), core_worktree(), git_dir(), home_head(), home_heads() (+31 more)

### Community 6 - "tabGroups.test.ts"
Cohesion: 0.14
Nodes (19): collapsedHeads(), first(), flatten(), groupHeads(), groupTabs(), heads(), keep(), moveTabs() (+11 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.09
Nodes (98): append_reflog(), assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict() (+90 more)

### Community 8 - "package.json"
Cohesion: 0.15
Nodes (17): devDependencies, @biomejs/biome@2.6.10, @tauri-apps/cli@^2.0.0, @types/bun@latest, @types/react@^18.3.11, @types/react-dom@^18.3.1, typescript@^5.6.3, name (+9 more)

### Community 9 - "SettingsModal.tsx"
Cohesion: 0.08
Nodes (41): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), osDark() (+33 more)

### Community 10 - "history.rs"
Cohesion: 0.24
Nodes (12): Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast, forecast() (+4 more)

### Community 11 - "changes.rs"
Cohesion: 0.20
Nodes (28): apply_cached(), apply_patch(), cherry_pick(), commit(), discard(), head_hash(), parent_count(), pushed_to() (+20 more)

### Community 12 - "tests.rs"
Cohesion: 0.18
Nodes (32): as_you_restores_nyct_after_it_returns_even_when_nested(), as_you_restores_nyct_when_the_closure_panics(), branch_tag_revert_and_cherry_pick_round_trip(), clean(), clear_log_drops_only_that_repos_entries(), command_log_keeps_write_output_and_repo(), command_log_marks_writes_inside_as_you_and_reads_outside_as_nyct(), command_log_records_writes_and_reads() (+24 more)

### Community 13 - "config.rs"
Cohesion: 0.22
Nodes (14): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+6 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 15 - "mock.rs"
Cohesion: 0.10
Nodes (4): dump_mock(), to(), open_command_log(), run()

### Community 16 - "rules"
Cohesion: 0.06
Nodes (38): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, css (+30 more)

### Community 17 - "git.rs"
Cohesion: 0.08
Nodes (19): base(), By, Nyct, You, command_log(), command_log(), config_get(), exec() (+11 more)

### Community 18 - "Actions.tsx"
Cohesion: 0.17
Nodes (16): @tauri-apps/api, Actions(), ActionsBox(), marked(), dialogOpen(), Action, ActionGroup, actionList() (+8 more)

### Community 19 - "useStore"
Cohesion: 0.18
Nodes (21): App(), start(), BranchSwitch(), LogBar(), CtxHost(), DiscardDialog(), ForcePush(), plural() (+13 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.09
Nodes (21): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+13 more)

### Community 21 - "remotes.rs"
Cohesion: 0.14
Nodes (26): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+18 more)

### Community 22 - "WorktreesPane.tsx"
Cohesion: 0.13
Nodes (31): plural(), Badges(), Between, GROUP_LABEL, letterOfChange(), RecordAsk(), short(), SubDetail() (+23 more)

### Community 23 - "AGENTS.md"
Cohesion: 0.33
Nodes (5): AGENTS.md, Implementation work: parallel agents, never one long agent, Previews and proposals: always through /hallmark, Project knowledge: read the graphify graph first, Styles: one CSS file per component

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.28
Nodes (15): Change, default_branch(), Head, open(), Ref, refs(), remote_names(), RepoInfo (+7 more)

### Community 27 - "run_code"
Cohesion: 0.18
Nodes (19): abs_path(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with(), union(), op_state() (+11 more)

### Community 28 - "Icon"
Cohesion: 0.18
Nodes (25): AddForm(), AddRepo(), and(), ColourPick(), DropOverlay(), ListDialog(), norm(), shown() (+17 more)

### Community 29 - "Strip.tsx"
Cohesion: 0.20
Nodes (16): arrange(), Drag, INERT, inOrder(), Kind, layoutLeft(), logos, Press (+8 more)

### Community 30 - "Icon.tsx"
Cohesion: 0.23
Nodes (9): CtxMenuBox(), MenuList(), ICONS, isIconName(), LOGO_NAMES, LOGOS, PH, PhName (+1 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.12
Nodes (19): ghost(), installModalExit(), Os, OS, Box, installTabSlide(), measure(), pass() (+11 more)

### Community 32 - "graph.test.ts"
Cohesion: 0.24
Nodes (9): dotX(), GraphRow, LANE_COLORS, LanePath, laneX(), rowPaths(), commands(), tokens() (+1 more)

### Community 33 - "DiffView.tsx"
Cohesion: 0.07
Nodes (53): AskRow, baseOf(), Changes(), ChangesPane(), dirOf(), File, fileOf(), FileRow() (+45 more)

### Community 34 - "WorktreeDialogs.tsx"
Cohesion: 0.25
Nodes (16): AddWorktree(), arg(), baseOf(), dirOf(), LockWorktree(), Mode, MODES, RemoveWorktree() (+8 more)

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

### Community 36 - "BranchesPane.tsx"
Cohesion: 0.33
Nodes (12): react, BranchesPane(), Group, indent(), FolderRow(), ctxAt(), ctxBelow(), mark() (+4 more)

### Community 37 - "tabGroups.test.ts"
Cohesion: 0.15
Nodes (23): Blocked, blockedFiles(), Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold() (+15 more)

### Community 38 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 39 - "make-demo-repo.sh"
Cohesion: 0.83
Nodes (3): c(), make-demo-repo.sh script, w()

### Community 40 - "store.ts"
Cohesion: 0.07
Nodes (44): zustand, api, errText(), buildPatch(), BranchActions, branchActions(), forecasts, lineages (+36 more)

### Community 41 - "BranchDialogs.tsx"
Cohesion: 0.25
Nodes (23): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+15 more)

### Community 43 - "[Unreleased]"
Cohesion: 0.17
Nodes (10): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Fixed, Removed, [Unreleased] (+2 more)

### Community 44 - "Snapshot.ts"
Cohesion: 0.24
Nodes (6): Change, Head, Ref, Snapshot, Stash, Worktree

### Community 45 - "stash.rs"
Cohesion: 0.32
Nodes (9): stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files(), stash_ref(), stash_restore() (+1 more)

### Community 46 - "add.ts"
Cohesion: 0.15
Nodes (24): Probe, AddItem, AddPlan, norm(), planAdd(), basename(), forget(), relocate() (+16 more)

### Community 47 - "motion.ts"
Cohesion: 0.32
Nodes (9): glidePlan(), glideRows(), ms(), rows(), Seen, still(), timing(), tok() (+1 more)

### Community 48 - "Home.tsx"
Cohesion: 0.13
Nodes (18): Facts, Home(), Name(), OP, plural(), RemoveAsk(), activityDays(), activityLevel() (+10 more)

### Community 49 - "CommitInfo.tsx"
Cohesion: 0.11
Nodes (43): Pane(), baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips() (+35 more)

### Community 50 - "blocking"
Cohesion: 0.07
Nodes (20): blocking(), commit_detail(), conflict_sides(), diff_commit(), diff_worktree(), forecast(), git_tool(), ignore_read() (+12 more)

### Community 53 - "os.rs"
Cohesion: 0.29
Nodes (9): clean_err(), which(), code_cli(), open_file(), open_terminal(), open_url(), os_run(), reveal() (+1 more)

### Community 54 - "platform.ts"
Cohesion: 0.17
Nodes (8): COPY, isMac, keyParts(), KEYS, lastSep(), MODS, ORDER, OsCopy

### Community 57 - "look.ts"
Cohesion: 0.25
Nodes (9): MONO_FALLBACK, MONO_FONTS, stack(), UI_FALLBACK, UI_FONTS, applyLook(), LookPeek, schemeKeys (+1 more)

### Community 58 - "serialize"
Cohesion: 0.53
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 59 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, format, format:check, lint, tauri, test (+1 more)

### Community 60 - "@tauri-apps/plugin-dialog"
Cohesion: 0.25
Nodes (8): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, react-dom, @tauri-apps/plugin-dialog

### Community 61 - "tree.test.ts"
Cohesion: 0.25
Nodes (3): TreeEntry, PATHS, SCHEDULE

### Community 62 - "host.ts"
Cohesion: 0.52
Nodes (5): HostLogo, hostLogo(), hostOf(), HOSTS, mainRemote()

### Community 63 - "WorktreeInfo.ts"
Cohesion: 0.47
Nodes (3): WorktreeCommit, WorktreeFile, WorktreeInfo

### Community 65 - "vite"
Cohesion: 0.40
Nodes (4): vite@^5.4.10, @vitejs/plugin-react@^4.3.2, vite, @vitejs/plugin-react

### Community 75 - "CommandLog.tsx"
Cohesion: 0.12
Nodes (40): calm(), Fold(), Grip, grip, gripKey(), keep(), Linked(), LogCard() (+32 more)

## Knowledge Gaps
- **3 isolated node(s):** `Nyct`, `You`, `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 352 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useStore` connect `useStore` to `StashPane.tsx`, `DiffView.tsx`, `SettingsModal.tsx`, `WorktreeDialogs.tsx`, `BranchesPane.tsx`, `tabGroups.test.ts`, `store.ts`, `BranchDialogs.tsx`, `SettingsModal.tsx`, `CommandLog.tsx`, `add.ts`, `Home.tsx`, `CommitInfo.tsx`, `Actions.tsx`, `WorktreesPane.tsx`, `Icon`, `Strip.tsx`, `Icon.tsx`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Nyct`, `You`, `nyct` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `StashPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14333333333333334 - nodes in this community are weakly interconnected._
- **Why does `GitResult` connect `changes.rs` to `commands.rs`, `history.rs`, `config.rs`, `stash.rs`, `worktrees.rs`, `git.rs`, `blocking`, `remotes.rs`, `os.rs`, `repo.rs`, `run_code`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10837438423645321 - nodes in this community are weakly interconnected._
- **Why does `tab()` connect `tabGroups.test.ts` to `page.js`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._