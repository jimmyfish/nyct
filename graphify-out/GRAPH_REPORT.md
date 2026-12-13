# Graph Report - nyct  (2026-12-13)

## Corpus Check
- 121 files · ~168,968 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 42 file(s) not represented in the graph (top: .css 34, (none) 4, .lock 1)
- WARNING: 42 of 190 files seen (22%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 1124 nodes · 3302 edges · 45 communities (39 shown, 6 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 120 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- SettingsModal.tsx
- BranchesPane.tsx
- src/types.ts
- preview/page.js
- commands.rs
- paths.rs
- BranchesPane.tsx
- git_tests.rs
- package.json
- themes.ts
- run_code
- GitResult
- tests.rs
- config.rs
- useStore
- SettingsModal
- rules
- git.rs
- Strip.tsx
- BranchesPane.tsx
- tauri.conf.json
- remotes.rs
- Icon.tsx
- SubmodulesPane.tsx
- DiffView.tsx
- compilerOptions
- repo.rs
- os.rs
- SetPicker.tsx
- stash.rs
- history.rs
- look.ts
- look.test.ts
- fonts.rs
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- platform.ts
- nyct

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 97 edges
2. `useStore` - 88 edges
3. `blocking()` - 61 edges
4. `Icon()` - 59 edges
5. `Ask()` - 31 edges
6. `react` - 31 edges
7. `Changes()` - 30 edges
8. `errText()` - 29 edges
9. `HistoryPane()` - 27 edges
10. `StashPane()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `dump_mock()` --calls--> `snapshot()`  [INFERRED]
  src-tauri/src/git/mock.rs → src-tauri/src/git/repo.rs
- `stash_ref()` --calls--> `stashes()`  [INFERRED]
  src-tauri/src/git/stash.rs → src-tauri/src/git/repo.rs
- `delete_remote_branch()` --calls--> `remote_names()`  [INFERRED]
  src-tauri/src/git/remotes.rs → src-tauri/src/git/repo.rs
- `push_remote()` --calls--> `remote_names()`  [INFERRED]
  src-tauri/src/git/remotes.rs → src-tauri/src/git/repo.rs

## Import Cycles
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`

## Communities (45 total, 6 thin omitted)

### Community 0 - "SettingsModal.tsx"
Cohesion: 0.11
Nodes (21): AppearancePane(), EDITORS, FontRow(), GLOBAL_NAV, MERGE_TOOLS, NavItem, Peek, RemoteDialog() (+13 more)

### Community 1 - "BranchesPane.tsx"
Cohesion: 0.12
Nodes (39): baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips(), FileHead() (+31 more)

### Community 2 - "src/types.ts"
Cohesion: 0.10
Nodes (22): Change, Commit, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool (+14 more)

### Community 3 - "preview/page.js"
Cohesion: 0.05
Nodes (61): ALL, applyLook(), byId(), caretId(), closeMenus(), closeThs(), dotsHtml(), drawPick() (+53 more)

### Community 4 - "commands.rs"
Cohesion: 0.05
Nodes (59): apply_patch(), blocking(), cherry_pick(), commit(), commit_detail(), conflict_sides(), create_branch(), create_tag() (+51 more)

### Community 5 - "paths.rs"
Cohesion: 0.07
Nodes (25): to(), open_log_file(), open_command_log(), run(), abs_var(), APP_DIR, command_log_file(), config_dir() (+17 more)

### Community 6 - "BranchesPane.tsx"
Cohesion: 0.14
Nodes (31): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+23 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.18
Nodes (38): clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict(), COUNTER, discard_with_stash_first_keeps_everything_in_a_stash(), discard_without_stash_returns_none_and_leaves_stashes_alone(), fetch_with_prune_drops_a_branch_deleted_on_the_remote() (+30 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (48): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+40 more)

### Community 9 - "themes.ts"
Cohesion: 0.12
Nodes (23): alpha(), BUILTIN, BuiltinId, contrast(), DEFAULT_SCHEME, fit(), Ghostty, hex() (+15 more)

### Community 10 - "run_code"
Cohesion: 0.24
Nodes (12): unstage(), has_head(), count(), Declared, declared(), gitlinks(), Inside, inside() (+4 more)

### Community 11 - "GitResult"
Cohesion: 0.20
Nodes (19): apply_cached(), apply_patch(), cherry_pick(), commit(), discard(), head_hash(), parent_count(), pushed_to() (+11 more)

### Community 12 - "tests.rs"
Cohesion: 0.24
Nodes (27): branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_records_writes_and_reads(), commit_file(), configure(), COUNTER, delete_branch_refuses_unmerged_unless_forced(), discard_stashes_changes_and_stash_restore_brings_them_back() (+19 more)

### Community 13 - "config.rs"
Cohesion: 0.23
Nodes (16): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+8 more)

### Community 14 - "useStore"
Cohesion: 0.15
Nodes (32): react, App(), Pane(), start(), BranchSwitch(), plural(), SwitchBox(), ChangesPane() (+24 more)

### Community 15 - "SettingsModal"
Cohesion: 0.31
Nodes (21): AccountsPane(), AppChoice(), Choice(), CommitsPane(), DataPane(), fail(), IdentityPane(), IgnorePane() (+13 more)

### Community 16 - "rules"
Cohesion: 0.07
Nodes (28): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, files (+20 more)

### Community 17 - "git.rs"
Cohesion: 0.10
Nodes (14): base(), clean_err(), command_log(), command_log(), exec(), format_args(), is_write(), LOG (+6 more)

### Community 18 - "Strip.tsx"
Cohesion: 0.31
Nodes (5): Facts, projColor(), projStyle(), repoMenu(), showInSuperproject()

### Community 19 - "BranchesPane.tsx"
Cohesion: 0.36
Nodes (11): BranchesPane(), Group, indent(), FolderRow(), ctxAt(), ctxBelow(), mark(), tidy() (+3 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.19
Nodes (27): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+19 more)

### Community 22 - "Icon.tsx"
Cohesion: 0.12
Nodes (25): CommitLine(), CommitLock, plural(), baseOf(), ConflictPane(), dirOf(), plural(), split() (+17 more)

### Community 23 - "SubmodulesPane.tsx"
Cohesion: 0.20
Nodes (18): plural(), Badges(), Between, GROUP_LABEL, letterOfChange(), RecordAsk(), short(), SubDetail() (+10 more)

### Community 24 - "DiffView.tsx"
Cohesion: 0.07
Nodes (47): AskRow, baseOf(), Changes(), dirOf(), File, fileOf(), FileRow(), FolderCheck() (+39 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.28
Nodes (15): Change, default_branch(), Head, open(), Ref, refs(), remote_names(), RepoInfo (+7 more)

### Community 27 - "os.rs"
Cohesion: 0.18
Nodes (13): abs_path(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with(), union(), code_cli() (+5 more)

### Community 28 - "SetPicker.tsx"
Cohesion: 0.53
Nodes (5): Hl(), PickItem, SetPicker(), useBeside(), useDismiss()

### Community 29 - "stash.rs"
Cohesion: 0.27
Nodes (13): reset(), rev(), push_raw(), stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop() (+5 more)

### Community 30 - "history.rs"
Cohesion: 0.20
Nodes (13): Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast, forecast() (+5 more)

### Community 31 - "look.ts"
Cohesion: 0.23
Nodes (14): SchemeChip(), SchemePicker(), stack(), applyLook(), LookPeek, osDark(), schemeKeys, findScheme() (+6 more)

### Community 32 - "look.test.ts"
Cohesion: 0.29
Nodes (4): DEFAULT_SETTINGS, dataset, root, style

### Community 36 - "fonts.rs"
Cohesion: 0.43
Nodes (4): FontList, list_fonts(), named_mono(), scan()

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
Cohesion: 0.11
Nodes (30): zustand, api, BranchActions, changesActions(), details, diffs, HistoryActions, historyActions() (+22 more)

### Community 43 - "platform.ts"
Cohesion: 0.06
Nodes (42): Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold(), TREES, ghost() (+34 more)

## Knowledge Gaps
- **1 isolated node(s):** `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 259 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `GitResult` connect `remotes.rs` to `commands.rs`, `run_code`, `GitResult`, `config.rs`, `git.rs`, `repo.rs`, `os.rs`, `stash.rs`, `history.rs`?**
  _High betweenness centrality (0.046) - this node is a cross-community bridge._
- **What connects `nyct` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `SettingsModal.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10826210826210826 - nodes in this community are weakly interconnected._
- **Why does `useStore` connect `useStore` to `SettingsModal.tsx`, `BranchesPane.tsx`, `BranchesPane.tsx`, `store.ts`, `platform.ts`, `SettingsModal`, `Strip.tsx`, `BranchesPane.tsx`, `Icon.tsx`, `SubmodulesPane.tsx`, `DiffView.tsx`, `look.ts`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `BranchesPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.11524822695035461 - nodes in this community are weakly interconnected._
- **Why does `react` connect `useStore` to `SettingsModal.tsx`, `BranchesPane.tsx`, `BranchesPane.tsx`, `package.json`, `platform.ts`, `Strip.tsx`, `BranchesPane.tsx`, `Icon.tsx`, `SubmodulesPane.tsx`, `DiffView.tsx`, `SetPicker.tsx`, `look.ts`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.09725158562367865 - nodes in this community are weakly interconnected._