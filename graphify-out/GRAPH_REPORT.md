# Graph Report - nyct  (2026-12-16)

## Corpus Check
- 162 files · ~671,049 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 48 file(s) not represented in the graph (top: .css 40, (none) 4, .lock 1)

## Summary
- 1514 nodes · 4717 edges · 62 communities (51 shown, 11 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 173 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c54955d5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BranchDialogs.tsx
- HistoryPane.tsx
- src/types.ts
- page.js
- commands.rs
- mock.rs
- WorktreesPane.tsx
- git_tests.rs
- package.json
- SettingsModal.tsx
- history.rs
- GitResult
- tests.rs
- config.rs
- worktrees.rs
- SettingsModal
- rules
- git.rs
- Icon.tsx
- home.rs
- tauri.conf.json
- remotes.rs
- Actions.tsx
- BranchesPane.tsx
- command_log
- compilerOptions
- repo.rs
- os.rs
- themes.ts
- SchemePicker.tsx
- paths.rs
- tabSlide.ts
- look.ts
- lib.rs
- themes.test.ts
- nyct
- repo_log
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- Icon
- identity_get
- tabGroups.test.ts
- stash.rs
- Strip.tsx
- SubmodulesPane.tsx
- homeFind.test.ts
- settings.rs
- blocking
- stash_files
- workspace_file
- nyct
- serialize
- remotes_list
- remote_op
- activity.test.ts
- CommandLog.tsx
- ChangesPane.tsx

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 109 edges
2. `useStore` - 107 edges
3. `Icon()` - 84 edges
4. `s()` - 56 edges
5. `yours()` - 50 edges
6. `commit_file()` - 50 edges
7. `sh()` - 47 edges
8. `errText()` - 44 edges
9. `init()` - 44 edges
10. `react` - 37 edges

## Surprising Connections (you probably didn't know these)
- `Styles: one CSS file per component` --references--> `App()`  [INFERRED]
  CLAUDE.md → src/App.tsx
- `Changed` --references--> `tilde()`  [INFERRED]
  CHANGELOG.md → src/lib/platform.ts
- `Added` --references--> `LogEntry`  [INFERRED]
  CHANGELOG.md → src/bindings/LogEntry.ts
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `stage()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/changes.rs → src-tauri/src/git.rs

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

## Communities (62 total, 11 thin omitted)

### Community 0 - "BranchDialogs.tsx"
Cohesion: 0.13
Nodes (40): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+32 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.11
Nodes (39): baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips(), FileHead() (+31 more)

### Community 2 - "src/types.ts"
Cohesion: 0.06
Nodes (31): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Fixed, Removed, [Unreleased] (+23 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.08
Nodes (45): apply_patch(), cherry_pick(), commit(), create_branch(), create_tag(), delete_branch(), delete_remote_branch(), delete_tag() (+37 more)

### Community 6 - "WorktreesPane.tsx"
Cohesion: 0.20
Nodes (17): Badges(), baseOf(), Detail(), dirOf(), Field(), GoneDetail(), letter(), Row (+9 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.09
Nodes (98): append_reflog(), assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict() (+90 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (39): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+31 more)

### Community 9 - "SettingsModal.tsx"
Cohesion: 0.12
Nodes (21): AppearancePane(), EDITORS, FontRow(), GLOBAL_NAV, MERGE_TOOLS, NavItem, Peek, RemoteDialog() (+13 more)

### Community 10 - "history.rs"
Cohesion: 0.22
Nodes (12): Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast, forecast() (+4 more)

### Community 11 - "GitResult"
Cohesion: 0.18
Nodes (23): apply_cached(), apply_patch(), cherry_pick(), commit(), discard(), head_hash(), parent_count(), pushed_to() (+15 more)

### Community 12 - "tests.rs"
Cohesion: 0.18
Nodes (33): as_you(), command_log(), as_you_restores_nyct_after_it_returns_even_when_nested(), as_you_restores_nyct_when_the_closure_panics(), branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_keeps_write_output_and_repo(), command_log_marks_writes_inside_as_you_and_reads_outside_as_nyct() (+25 more)

### Community 13 - "config.rs"
Cohesion: 0.13
Nodes (25): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+17 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 15 - "SettingsModal"
Cohesion: 0.31
Nodes (21): AccountsPane(), AppChoice(), Choice(), CommitsPane(), DataPane(), fail(), IdentityPane(), IgnorePane() (+13 more)

### Community 16 - "rules"
Cohesion: 0.06
Nodes (38): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, css (+30 more)

### Community 17 - "git.rs"
Cohesion: 0.09
Nodes (19): base(), By, Nyct, You, exec(), format_args(), is_write(), LOG (+11 more)

### Community 18 - "Icon.tsx"
Cohesion: 0.15
Nodes (21): CommitLine(), CommitLock, plural(), CtxMenuBox(), MenuList(), Icon(), ICONS, isIconName() (+13 more)

### Community 19 - "home.rs"
Cohesion: 0.17
Nodes (18): activity(), ACTIVITY_SECS, collect_activity(), common_dir(), core_worktree(), git_dir(), home_head(), home_heads() (+10 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.18
Nodes (28): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+20 more)

### Community 22 - "Actions.tsx"
Cohesion: 0.23
Nodes (11): Actions(), ActionsBox(), marked(), Action, ActionGroup, actionList(), matchActions(), useActions (+3 more)

### Community 23 - "BranchesPane.tsx"
Cohesion: 0.15
Nodes (20): BranchesPane(), Group, indent(), FolderRow(), Facts, Home(), Name(), OP (+12 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.28
Nodes (15): Change, default_branch(), Head, open(), Ref, refs(), remote_names(), RepoInfo (+7 more)

### Community 27 - "os.rs"
Cohesion: 0.17
Nodes (17): abs_path(), clean_err(), which(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with() (+9 more)

### Community 28 - "themes.ts"
Cohesion: 0.20
Nodes (17): alpha(), BuiltinId, contrast(), fit(), Ghostty, hex(), isDark(), lum() (+9 more)

### Community 29 - "SchemePicker.tsx"
Cohesion: 0.27
Nodes (13): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), applyLook() (+5 more)

### Community 30 - "paths.rs"
Cohesion: 0.25
Nodes (9): abs_var(), APP_DIR, command_log_file(), config_dir(), data_paths(), DataPaths, ensure(), home() (+1 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.12
Nodes (19): ghost(), installModalExit(), Os, OS, Box, installTabSlide(), measure(), pass() (+11 more)

### Community 32 - "look.ts"
Cohesion: 0.20
Nodes (8): LookPeek, schemeKeys, BUILTIN, DEFAULT_SETTINGS, Settings, dataset, root, style

### Community 33 - "lib.rs"
Cohesion: 0.20
Nodes (4): now_ms(), open_log_file(), open_command_log(), run()

### Community 34 - "themes.test.ts"
Cohesion: 0.22
Nodes (8): DEFAULT_SCHEME, SCHEMES, contrast(), css, DARK_BLOCK, DECLARED, lum(), names()

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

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
Nodes (43): zustand, CommitDetail, Snapshot, api, errText(), BranchActions, branchActions(), forecasts (+35 more)

### Community 41 - "Icon"
Cohesion: 0.12
Nodes (32): react, App(), Pane(), start(), BlockedByEdits(), letterOf(), read(), BranchSwitch() (+24 more)

### Community 44 - "tabGroups.test.ts"
Cohesion: 0.08
Nodes (44): Blocked, blockedFiles(), Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold() (+36 more)

### Community 45 - "stash.rs"
Cohesion: 0.32
Nodes (10): stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files(), stash_push(), stash_ref() (+2 more)

### Community 46 - "Strip.tsx"
Cohesion: 0.05
Nodes (71): Probe, AddForm(), AddRepo(), and(), ColourPick(), DropOverlay(), ListDialog(), norm() (+63 more)

### Community 47 - "SubmodulesPane.tsx"
Cohesion: 0.23
Nodes (15): plural(), Badges(), Between, GROUP_LABEL, letterOfChange(), RecordAsk(), short(), SubDetail() (+7 more)

### Community 48 - "homeFind.test.ts"
Cohesion: 0.47
Nodes (3): findRepos(), markMatch(), REPOS

### Community 49 - "settings.rs"
Cohesion: 0.44
Nodes (9): settings_file(), write_atomic(), load_settings(), log_days(), read_file(), read_toml(), save_settings(), strip_nulls() (+1 more)

### Community 50 - "blocking"
Cohesion: 0.07
Nodes (20): blocking(), commit_detail(), conflict_sides(), diff_commit(), diff_worktree(), forecast(), git_tool(), home_heads() (+12 more)

### Community 53 - "workspace_file"
Cohesion: 0.80
Nodes (3): workspace_file(), load_workspace(), save_workspace()

### Community 58 - "serialize"
Cohesion: 0.53
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 74 - "activity.test.ts"
Cohesion: 0.36
Nodes (4): activityDays(), dayNo(), WEEKS, NOW

### Community 75 - "CommandLog.tsx"
Cohesion: 0.12
Nodes (39): calm(), Fold(), Grip, grip, gripKey(), keep(), Linked(), LogCard() (+31 more)

### Community 77 - "ChangesPane.tsx"
Cohesion: 0.05
Nodes (66): AskRow, baseOf(), Changes(), ChangesPane(), dirOf(), File, fileOf(), FileRow() (+58 more)

## Knowledge Gaps
- **3 isolated node(s):** `Nyct`, `You`, `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 345 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useStore` connect `Icon` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `WorktreesPane.tsx`, `store.ts`, `SettingsModal.tsx`, `CommandLog.tsx`, `tabGroups.test.ts`, `ChangesPane.tsx`, `Strip.tsx`, `SettingsModal`, `SubmodulesPane.tsx`, `Icon.tsx`, `Actions.tsx`, `BranchesPane.tsx`, `SchemePicker.tsx`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Nyct`, `You`, `nyct` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `BranchDialogs.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1254355400696864 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Icon` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `WorktreesPane.tsx`, `package.json`, `SettingsModal.tsx`, `CommandLog.tsx`, `ChangesPane.tsx`, `Strip.tsx`, `SubmodulesPane.tsx`, `Icon.tsx`, `Actions.tsx`, `BranchesPane.tsx`, `SchemePicker.tsx`, `tabSlide.ts`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11020408163265306 - nodes in this community are weakly interconnected._
- **Why does `tab()` connect `tabGroups.test.ts` to `page.js`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._