# Graph Report - nyct  (2026-12-13)

## Corpus Check
- 121 files · ~171,464 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 42 file(s) not represented in the graph (top: .css 34, (none) 4, .lock 1)
- WARNING: 42 of 190 files seen (22%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 1145 nodes · 3346 edges · 47 communities (41 shown, 6 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 121 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ebe99692`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- repos.ts
- HistoryPane.tsx
- src/types.ts
- page.js
- commands.rs
- paths.rs
- BranchesPane.tsx
- git_tests.rs
- package.json
- RepoBar.tsx
- App.tsx
- GitResult
- tests.rs
- config.rs
- react
- SubmodulesPane.tsx
- rules
- git.rs
- useStore
- fpRender
- tauri.conf.json
- remotes.rs
- BranchesPane.tsx
- applyLook
- ChangesPane.tsx
- compilerOptions
- repo.rs
- os.rs
- themes.ts
- stash.rs
- run_code
- tabSlide.ts
- ms
- branches.ts
- menuHtml
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- fonts.rs
- DiffView.tsx
- nyct

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 97 edges
2. `useStore` - 89 edges
3. `Icon()` - 61 edges
4. `blocking()` - 61 edges
5. `Changes()` - 31 edges
6. `Ask()` - 31 edges
7. `react` - 31 edges
8. `errText()` - 29 edges
9. `HistoryPane()` - 28 edges
10. `StashPane()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `diff_commit()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/history.rs → src-tauri/src/git.rs
- `submodule_record()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/submodules.rs → src-tauri/src/git.rs
- `discard()` --calls--> `has_head()`  [INFERRED]
  src-tauri/src/git/changes.rs → src-tauri/src/git.rs
- `discard()` --calls--> `push_raw()`  [INFERRED]
  src-tauri/src/git/changes.rs → src-tauri/src/git/stash.rs

## Import Cycles
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`

## Communities (47 total, 6 thin omitted)

### Community 0 - "repos.ts"
Cohesion: 0.16
Nodes (17): Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold(), TREES, bumpRecent() (+9 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.11
Nodes (40): Pane(), baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips() (+32 more)

### Community 2 - "src/types.ts"
Cohesion: 0.10
Nodes (20): Change, Commit, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool (+12 more)

### Community 3 - "page.js"
Cohesion: 0.07
Nodes (26): ALL, caretId(), closeMenus(), drawPick(), FALLBACK, foldKey(), fonts, fp (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.05
Nodes (59): apply_patch(), blocking(), cherry_pick(), commit(), commit_detail(), conflict_sides(), create_branch(), create_tag() (+51 more)

### Community 5 - "paths.rs"
Cohesion: 0.07
Nodes (25): dump_mock(), to(), open_command_log(), run(), abs_var(), APP_DIR, command_log_file(), config_dir() (+17 more)

### Community 6 - "BranchesPane.tsx"
Cohesion: 0.24
Nodes (25): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+17 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.18
Nodes (38): clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict(), COUNTER, discard_with_stash_first_keeps_everything_in_a_stash(), discard_without_stash_returns_none_and_leaves_stashes_alone(), fetch_with_prune_drops_a_branch_deleted_on_the_remote() (+30 more)

### Community 8 - "package.json"
Cohesion: 0.07
Nodes (36): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, devDependencies, @biomejs/biome@2.6.10, @tauri-apps/cli@^2.0.0 (+28 more)

### Community 9 - "RepoBar.tsx"
Cohesion: 0.19
Nodes (17): CommitLine(), CommitLock, plural(), CtxHost(), CtxMenuBox(), MenuList(), Icon(), isIconName() (+9 more)

### Community 10 - "App.tsx"
Cohesion: 0.06
Nodes (55): App(), start(), calm(), Grip, grip, gripKey(), keep(), LogBar() (+47 more)

### Community 11 - "GitResult"
Cohesion: 0.17
Nodes (34): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+26 more)

### Community 12 - "tests.rs"
Cohesion: 0.24
Nodes (27): branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_records_writes_and_reads(), commit_file(), configure(), COUNTER, delete_branch_refuses_unmerged_unless_forced(), discard_stashes_changes_and_stash_restore_brings_them_back() (+19 more)

### Community 13 - "config.rs"
Cohesion: 0.21
Nodes (15): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+7 more)

### Community 14 - "react"
Cohesion: 0.22
Nodes (13): react, WholeFile(), baseOf(), ConflictPane(), dirOf(), plural(), split(), WORDS (+5 more)

### Community 15 - "SubmodulesPane.tsx"
Cohesion: 0.20
Nodes (17): plural(), Badges(), Between, GROUP_LABEL, letterOfChange(), RecordAsk(), short(), SubDetail() (+9 more)

### Community 16 - "rules"
Cohesion: 0.07
Nodes (28): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, files (+20 more)

### Community 17 - "git.rs"
Cohesion: 0.10
Nodes (13): base(), command_log(), command_log(), exec(), format_args(), is_write(), LOG, LOG_CAP (+5 more)

### Community 18 - "useStore"
Cohesion: 0.11
Nodes (47): BranchSwitch(), plural(), SwitchBox(), Dialog(), AccountsPane(), AppChoice(), AppearancePane(), Choice() (+39 more)

### Community 19 - "fpRender"
Cohesion: 0.26
Nodes (13): fpClose(), fpDrift(), fpFace(), fpFaces(), fpFamily(), fpInView(), fpItems(), fpMove() (+5 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.22
Nodes (14): delete_remote_branch(), push_remote(), push_tags(), Remote, remote_add(), remote_op(), remote_remove(), remote_set_url() (+6 more)

### Community 22 - "BranchesPane.tsx"
Cohesion: 0.32
Nodes (13): BranchesPane(), Group, indent(), FolderRow(), rowMenuKeys(), IconName, ctxAt(), ctxBelow() (+5 more)

### Community 23 - "applyLook"
Cohesion: 0.21
Nodes (12): applyLook(), byId(), closeThs(), drift(), keepActiveInView(), matches(), openThs(), peekActive() (+4 more)

### Community 24 - "ChangesPane.tsx"
Cohesion: 0.14
Nodes (26): AskRow, baseOf(), Changes(), ChangesPane(), dirOf(), File, fileOf(), FileRow() (+18 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.28
Nodes (15): Change, default_branch(), Head, open(), Ref, refs(), remote_names(), RepoInfo (+7 more)

### Community 27 - "os.rs"
Cohesion: 0.17
Nodes (14): abs_path(), clean_err(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with(), union() (+6 more)

### Community 28 - "themes.ts"
Cohesion: 0.07
Nodes (46): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), stack() (+38 more)

### Community 29 - "stash.rs"
Cohesion: 0.27
Nodes (13): reset(), rev(), push_raw(), stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop() (+5 more)

### Community 30 - "run_code"
Cohesion: 0.14
Nodes (24): has_head(), Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast (+16 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.08
Nodes (27): glidePlan(), glideRows(), ms(), rows(), Seen, still(), timing(), tok() (+19 more)

### Community 32 - "ms"
Cohesion: 0.29
Nodes (10): glide(), logOpen(), measure(), ms(), pass(), seenAt(), setSide(), still() (+2 more)

### Community 35 - "branches.ts"
Cohesion: 0.24
Nodes (6): branchActions(), forecasts, lineages, RefKey, splitRemote(), syncOpts()

### Community 36 - "menuHtml"
Cohesion: 0.40
Nodes (6): dotsHtml(), esc(), fpHit(), hl(), ico(), menuHtml()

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
Nodes (32): zustand@^4.5.5, zustand, ICON, BranchActions, ChangesActions, changesActions(), details, diffs (+24 more)

### Community 41 - "fonts.rs"
Cohesion: 0.53
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 43 - "DiffView.tsx"
Cohesion: 0.19
Nodes (14): atHeader(), DiffView(), hunkText(), Pick, WORD, buildPatch(), DiffLine, diffStats() (+6 more)

## Knowledge Gaps
- **1 isolated node(s):** `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 266 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `GitResult` connect `GitResult` to `commands.rs`, `config.rs`, `git.rs`, `remotes.rs`, `repo.rs`, `os.rs`, `stash.rs`, `run_code`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **What connects `nyct` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10938775510204081 - nodes in this community are weakly interconnected._
- **Why does `useStore` connect `useStore` to `repos.ts`, `HistoryPane.tsx`, `branches.ts`, `BranchesPane.tsx`, `store.ts`, `RepoBar.tsx`, `App.tsx`, `DiffView.tsx`, `react`, `SubmodulesPane.tsx`, `BranchesPane.tsx`, `ChangesPane.tsx`, `themes.ts`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10220673635307782 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `HistoryPane.tsx`, `BranchesPane.tsx`, `package.json`, `RepoBar.tsx`, `App.tsx`, `DiffView.tsx`, `SubmodulesPane.tsx`, `useStore`, `BranchesPane.tsx`, `ChangesPane.tsx`, `themes.ts`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `page.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06825396825396825 - nodes in this community are weakly interconnected._