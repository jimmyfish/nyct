# Graph Report - nyct  (2026-12-16)

## Corpus Check
- 166 files · ~727,628 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 49 file(s) not represented in the graph (top: .css 41, (none) 4, .lock 1)

## Summary
- 1541 nodes · 4831 edges · 55 communities (45 shown, 10 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 175 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1db2ac31`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- mock.rs
- SubmodulesPane.tsx
- src/types.ts
- page.js
- commands.rs
- paths.rs
- git_tests.rs
- package.json
- SettingsModal.tsx
- changes.rs
- tests.rs
- config.rs
- worktrees.rs
- rules
- git.rs
- useStore
- tauri.conf.json
- remotes.rs
- WorktreesPane.tsx
- AGENTS.md
- command_log
- compilerOptions
- repo.rs
- run_code
- AddRepo.tsx
- Strip.tsx
- Icon.tsx
- tabSlide.ts
- graph.test.ts
- DiffView.tsx
- nyct
- repo_log
- tabGroups.test.ts
- default.json
- make-demo-repo.sh
- store.ts
- BranchDialogs.tsx
- identity_get
- ref_bun_test
- stash.rs
- add.ts
- os.rs
- Home.tsx
- CommitInfo.tsx
- blocking
- stash_files
- platform.ts
- nyct
- serialize
- remotes_list
- remote_op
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

## Communities (55 total, 10 thin omitted)

### Community 0 - "mock.rs"
Cohesion: 0.10
Nodes (4): dump_mock(), to(), open_command_log(), run()

### Community 1 - "SubmodulesPane.tsx"
Cohesion: 0.21
Nodes (18): plural(), Badges(), Between, GROUP_LABEL, letterOfChange(), RecordAsk(), short(), SubDetail() (+10 more)

### Community 2 - "src/types.ts"
Cohesion: 0.06
Nodes (35): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Fixed, Removed, [Unreleased] (+27 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.08
Nodes (45): apply_patch(), cherry_pick(), commit(), create_branch(), create_tag(), delete_branch(), delete_remote_branch(), delete_tag() (+37 more)

### Community 5 - "paths.rs"
Cohesion: 0.08
Nodes (39): activity(), ACTIVITY_SECS, collect_activity(), common_dir(), core_worktree(), git_dir(), home_head(), home_heads() (+31 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.09
Nodes (98): append_reflog(), assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict() (+90 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (39): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+31 more)

### Community 9 - "SettingsModal.tsx"
Cohesion: 0.05
Nodes (84): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), AccountsPane() (+76 more)

### Community 11 - "changes.rs"
Cohesion: 0.16
Nodes (36): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+28 more)

### Community 12 - "tests.rs"
Cohesion: 0.17
Nodes (35): as_you(), command_log(), as_you_restores_nyct_after_it_returns_even_when_nested(), as_you_restores_nyct_when_the_closure_panics(), branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_keeps_write_output_and_repo(), command_log_marks_writes_inside_as_you_and_reads_outside_as_nyct() (+27 more)

### Community 13 - "config.rs"
Cohesion: 0.21
Nodes (15): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+7 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 16 - "rules"
Cohesion: 0.06
Nodes (38): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, css (+30 more)

### Community 17 - "git.rs"
Cohesion: 0.09
Nodes (17): base(), By, Nyct, You, error_first(), exec(), format_args(), is_write() (+9 more)

### Community 19 - "useStore"
Cohesion: 0.12
Nodes (37): App(), Pane(), start(), Actions(), ActionsBox(), marked(), BranchSwitch(), ChangesPane() (+29 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.21
Nodes (17): current_branch(), delete_remote_branch(), push_remote(), push_tags(), Remote, remote_add(), remote_op(), remote_remove() (+9 more)

### Community 22 - "WorktreesPane.tsx"
Cohesion: 0.18
Nodes (17): Badges(), baseOf(), Detail(), dirOf(), Field(), GoneDetail(), letter(), Row (+9 more)

### Community 23 - "AGENTS.md"
Cohesion: 0.33
Nodes (5): AGENTS.md, Implementation work: parallel agents, never one long agent, Previews and proposals: always through /hallmark, Project knowledge: read the graphify graph first, Styles: one CSS file per component

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.30
Nodes (14): Change, default_branch(), Head, open(), Ref, refs(), RepoInfo, Snapshot (+6 more)

### Community 27 - "run_code"
Cohesion: 0.13
Nodes (25): has_head(), Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast (+17 more)

### Community 28 - "AddRepo.tsx"
Cohesion: 0.32
Nodes (18): AddForm(), AddRepo(), and(), ColourPick(), DropOverlay(), ListDialog(), norm(), shown() (+10 more)

### Community 29 - "Strip.tsx"
Cohesion: 0.14
Nodes (22): arrange(), Drag, INERT, inOrder(), Kind, layoutLeft(), logos, Press (+14 more)

### Community 30 - "Icon.tsx"
Cohesion: 0.12
Nodes (28): react, AskRow, BlockedByEdits(), letterOf(), read(), plural(), SwitchBox(), CommitLine() (+20 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.12
Nodes (19): ghost(), installModalExit(), Os, OS, Box, installTabSlide(), measure(), pass() (+11 more)

### Community 32 - "graph.test.ts"
Cohesion: 0.08
Nodes (28): dotX(), GraphRow, LANE_COLORS, laneCount(), LanePath, laneX(), layout(), rowPaths() (+20 more)

### Community 33 - "DiffView.tsx"
Cohesion: 0.08
Nodes (48): baseOf(), Changes(), dirOf(), File, fileOf(), FileRow(), FolderCheck(), keepMixed() (+40 more)

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

### Community 37 - "tabGroups.test.ts"
Cohesion: 0.09
Nodes (40): blockedFiles(), Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold(), TREES (+32 more)

### Community 38 - "default.json"
Cohesion: 0.33
Nodes (5): description, identifier, permissions, $schema, windows

### Community 39 - "make-demo-repo.sh"
Cohesion: 0.83
Nodes (3): c(), make-demo-repo.sh script, w()

### Community 40 - "store.ts"
Cohesion: 0.07
Nodes (41): zustand, ICON, errText(), BranchActions, branchActions(), forecasts, lineages, RefKey (+33 more)

### Community 41 - "BranchDialogs.tsx"
Cohesion: 0.11
Nodes (43): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+35 more)

### Community 44 - "ref_bun_test"
Cohesion: 0.16
Nodes (7): Blocked, folderOf(), Shelf, shelvesOf(), FULL, ORDER, RUN_MENU

### Community 45 - "stash.rs"
Cohesion: 0.36
Nodes (9): stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files(), stash_ref(), stash_restore() (+1 more)

### Community 46 - "add.ts"
Cohesion: 0.17
Nodes (21): Probe, AddItem, AddPlan, norm(), planAdd(), forget(), relocate(), colourOf() (+13 more)

### Community 47 - "os.rs"
Cohesion: 0.16
Nodes (16): abs_path(), clean_err(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with(), union() (+8 more)

### Community 48 - "Home.tsx"
Cohesion: 0.15
Nodes (12): Facts, Name(), OP, plural(), activityDays(), activityLevel(), dayNo(), WEEKS (+4 more)

### Community 49 - "CommitInfo.tsx"
Cohesion: 0.10
Nodes (56): BranchesPane(), Group, indent(), baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage() (+48 more)

### Community 50 - "blocking"
Cohesion: 0.07
Nodes (20): blocking(), commit_detail(), conflict_sides(), diff_commit(), diff_worktree(), forecast(), git_tool(), home_heads() (+12 more)

### Community 54 - "platform.ts"
Cohesion: 0.17
Nodes (8): COPY, isMac, keyParts(), KEYS, lastSep(), MODS, ORDER, OsCopy

### Community 58 - "serialize"
Cohesion: 0.53
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 75 - "CommandLog.tsx"
Cohesion: 0.12
Nodes (39): calm(), Fold(), Grip, grip, gripKey(), keep(), Linked(), LogCard() (+31 more)

## Knowledge Gaps
- **3 isolated node(s):** `Nyct`, `You`, `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 343 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useStore` connect `useStore` to `DiffView.tsx`, `SubmodulesPane.tsx`, `tabGroups.test.ts`, `store.ts`, `BranchDialogs.tsx`, `SettingsModal.tsx`, `CommandLog.tsx`, `add.ts`, `Home.tsx`, `CommitInfo.tsx`, `WorktreesPane.tsx`, `AddRepo.tsx`, `Strip.tsx`, `Icon.tsx`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Nyct`, `You`, `nyct` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `mock.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.1038961038961039 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Icon.tsx` to `DiffView.tsx`, `SubmodulesPane.tsx`, `package.json`, `BranchDialogs.tsx`, `SettingsModal.tsx`, `CommandLog.tsx`, `add.ts`, `Home.tsx`, `CommitInfo.tsx`, `useStore`, `WorktreesPane.tsx`, `AddRepo.tsx`, `Strip.tsx`, `tabSlide.ts`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06246799795186892 - nodes in this community are weakly interconnected._
- **Why does `GitResult` connect `changes.rs` to `commands.rs`, `config.rs`, `stash.rs`, `os.rs`, `worktrees.rs`, `git.rs`, `blocking`, `remotes.rs`, `repo.rs`, `run_code`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._