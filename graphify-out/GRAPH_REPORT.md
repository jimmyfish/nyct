# Graph Report - nyct  (2026-12-15)

## Corpus Check
- 154 files · ~593,271 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 48 file(s) not represented in the graph (top: .css 40, (none) 4, .lock 1)

## Summary
- 1431 nodes · 4441 edges · 64 communities (40 shown, 24 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 167 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5e529432`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- BranchDialogs.tsx
- HistoryPane.tsx
- src/types.ts
- page.js
- commands.rs
- paths.rs
- mock.rs
- git_tests.rs
- package.json
- Icon
- history.rs
- GitResult
- tests.rs
- config.rs
- worktrees.rs
- WorktreeDialogs.tsx
- rules
- git.rs
- submodules.rs
- [Unreleased]
- tauri.conf.json
- remotes.rs
- BranchesPane.tsx
- Strip.tsx
- command_log
- compilerOptions
- repo.rs
- fonts.rs
- themes.ts
- stash.rs
- tabSlide.ts
- repo_probe
- nyct
- ChangesPane.tsx
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- useStore
- Icon
- CommandLog.tsx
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

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 107 edges
2. `useStore` - 105 edges
3. `Icon()` - 82 edges
4. `blocking()` - 70 edges
5. `s()` - 56 edges
6. `sh()` - 45 edges
7. `commit_file()` - 45 edges
8. `errText()` - 42 edges
9. `init()` - 39 edges
10. `react` - 37 edges

## Surprising Connections (you probably didn't know these)
- `Changed` --references--> `tilde()`  [INFERRED]
  CHANGELOG.md → src/lib/platform.ts
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `worktree_remove()` --calls--> `stash_push()`  [INFERRED]
  src-tauri/src/git/worktrees.rs → src-tauri/src/git/commands.rs
- `dump_mock()` --calls--> `log()`  [INFERRED]
  src-tauri/src/git/mock.rs → src-tauri/src/git/history.rs
- `stash_files()` --calls--> `parse_numstat()`  [INFERRED]
  src-tauri/src/git/stash.rs → src-tauri/src/git/history.rs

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

## Communities (64 total, 24 thin omitted)

### Community 0 - "BranchDialogs.tsx"
Cohesion: 0.12
Nodes (34): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+26 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.10
Nodes (41): plural(), SwitchBox(), baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf() (+33 more)

### Community 2 - "src/types.ts"
Cohesion: 0.07
Nodes (24): Change, Commit, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool (+16 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (27): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+19 more)

### Community 4 - "commands.rs"
Cohesion: 0.07
Nodes (56): apply_patch(), blocking(), cherry_pick(), commit(), conflict_sides(), create_branch(), create_tag(), delete_branch() (+48 more)

### Community 5 - "paths.rs"
Cohesion: 0.10
Nodes (35): common_dir(), core_worktree(), git_dir(), home_head(), home_heads(), HomeHead, Probe, probe() (+27 more)

### Community 6 - "mock.rs"
Cohesion: 0.10
Nodes (4): dump_mock(), to(), open_command_log(), run()

### Community 7 - "git_tests.rs"
Cohesion: 0.11
Nodes (88): assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict(), diff_worktree_default_context_is_three_lines() (+80 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (46): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+38 more)

### Community 9 - "Icon"
Cohesion: 0.13
Nodes (37): Pane(), BlockedByEdits(), letterOf(), read(), plural(), Icon(), RepoBar(), SplitButton() (+29 more)

### Community 10 - "history.rs"
Cohesion: 0.21
Nodes (14): unstage(), has_head(), Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat (+6 more)

### Community 11 - "GitResult"
Cohesion: 0.22
Nodes (17): apply_cached(), apply_patch(), cherry_pick(), commit(), discard(), head_hash(), parent_count(), pushed_to() (+9 more)

### Community 12 - "tests.rs"
Cohesion: 0.21
Nodes (29): COUNTER, SETUP, branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_records_writes_and_reads(), commit_file(), configure(), COUNTER (+21 more)

### Community 13 - "config.rs"
Cohesion: 0.22
Nodes (14): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+6 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 15 - "WorktreeDialogs.tsx"
Cohesion: 0.23
Nodes (17): AddWorktree(), arg(), baseOf(), dirOf(), LockWorktree(), Mode, MODES, RemoveWorktree() (+9 more)

### Community 16 - "rules"
Cohesion: 0.07
Nodes (28): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, files (+20 more)

### Community 17 - "git.rs"
Cohesion: 0.09
Nodes (19): base(), command_log(), error_first(), exec(), format_args(), is_write(), LOG, LOG_CAP (+11 more)

### Community 18 - "submodules.rs"
Cohesion: 0.26
Nodes (11): count(), Declared, declared(), gitlinks(), Inside, inside(), status_lines(), Submodule (+3 more)

### Community 19 - "[Unreleased]"
Cohesion: 0.22
Nodes (8): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Fixed, Removed, [Unreleased]

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.19
Nodes (28): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+20 more)

### Community 22 - "BranchesPane.tsx"
Cohesion: 0.11
Nodes (31): react, BranchesPane(), Group, indent(), CtxMenuBox(), MenuList(), open, Tone (+23 more)

### Community 23 - "Strip.tsx"
Cohesion: 0.10
Nodes (39): Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold(), TREES, collapsedHeads() (+31 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.30
Nodes (14): Change, default_branch(), Head, open(), Ref, refs(), RepoInfo, Snapshot (+6 more)

### Community 27 - "fonts.rs"
Cohesion: 0.43
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 28 - "themes.ts"
Cohesion: 0.05
Nodes (88): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), AccountsPane() (+80 more)

### Community 29 - "stash.rs"
Cohesion: 0.29
Nodes (12): rev(), push_raw(), stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files() (+4 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.06
Nodes (28): matchActions(), findRepos(), markMatch(), Box, installTabSlide(), measure(), pass(), pseudo() (+20 more)

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

### Community 36 - "ChangesPane.tsx"
Cohesion: 0.07
Nodes (55): AskRow, baseOf(), Changes(), ChangesPane(), dirOf(), File, fileOf(), FileRow() (+47 more)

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
Cohesion: 0.08
Nodes (35): EditMessageDialog(), api, errText(), ChangesActions, changesActions(), details, diffs, HistoryActions (+27 more)

### Community 41 - "useStore"
Cohesion: 0.12
Nodes (36): zustand, App(), start(), Actions(), ActionsBox(), marked(), BranchSwitch(), LogBar() (+28 more)

### Community 46 - "Icon"
Cohesion: 0.05
Nodes (75): Probe, AddForm(), AddRepo(), and(), ColourPick(), DropOverlay(), ListDialog(), norm() (+67 more)

### Community 49 - "CommandLog.tsx"
Cohesion: 0.26
Nodes (11): calm(), Grip, grip, gripKey(), keep(), maxH(), setGrip(), startResize() (+3 more)

### Community 60 - "os.rs"
Cohesion: 0.19
Nodes (15): abs_path(), clean_err(), which(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with() (+7 more)

## Knowledge Gaps
- **1 isolated node(s):** `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 321 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useStore` connect `useStore` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `ChangesPane.tsx`, `store.ts`, `Icon`, `Icon`, `WorktreeDialogs.tsx`, `CommandLog.tsx`, `BranchesPane.tsx`, `Strip.tsx`, `themes.ts`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `nyct` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `BranchDialogs.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12427409988385599 - nodes in this community are weakly interconnected._
- **Why does `GitResult` connect `remotes.rs` to `commands.rs`, `history.rs`, `GitResult`, `config.rs`, `worktrees.rs`, `git.rs`, `submodules.rs`, `repo.rs`, `os.rs`, `stash.rs`?**
  _High betweenness centrality (0.030) - this node is a cross-community bridge._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0963265306122449 - nodes in this community are weakly interconnected._
- **Why does `react` connect `BranchesPane.tsx` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `ChangesPane.tsx`, `package.json`, `useStore`, `Icon`, `store.ts`, `Icon`, `WorktreeDialogs.tsx`, `CommandLog.tsx`, `themes.ts`?**
  _High betweenness centrality (0.025) - this node is a cross-community bridge._