# Graph Report - nyct  (2026-12-15)

## Corpus Check
- 157 files · ~666,615 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 48 file(s) not represented in the graph (top: .css 40, (none) 4, .lock 1)

## Summary
- 1487 nodes · 4612 edges · 66 communities (44 shown, 22 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 168 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a498f636`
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
- WorktreeDialogs.tsx
- history.rs
- GitResult
- tests.rs
- config.rs
- worktrees.rs
- home.rs
- rules
- git.rs
- submodules.rs
- history.ts
- tauri.conf.json
- remotes.rs
- homeFind.test.ts
- repos.ts
- command_log
- compilerOptions
- repo.rs
- themes.ts
- Icon.tsx
- tabSlide.ts
- repo_probe
- nyct
- DiffView.tsx
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- useStore
- AddRepo.tsx
- SubmodulesPane.tsx
- blocking
- nyct
- stash_files
- os.rs
- remotes_list
- home_heads
- remote_op
- Strip.tsx
- CommandLog.tsx
- api.ts
- ChangesPane.tsx

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 109 edges
2. `useStore` - 106 edges
3. `Icon()` - 84 edges
4. `s()` - 56 edges
5. `yours()` - 50 edges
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

## Communities (66 total, 22 thin omitted)

### Community 0 - "BranchDialogs.tsx"
Cohesion: 0.22
Nodes (26): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+18 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.11
Nodes (47): BranchesPane(), Group, indent(), baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage() (+39 more)

### Community 2 - "src/types.ts"
Cohesion: 0.06
Nodes (33): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Fixed, Removed, [Unreleased] (+25 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.08
Nodes (45): apply_patch(), cherry_pick(), commit(), create_branch(), create_tag(), delete_branch(), delete_remote_branch(), delete_tag() (+37 more)

### Community 5 - "paths.rs"
Cohesion: 0.07
Nodes (25): dump_mock(), to(), open_command_log(), run(), abs_var(), APP_DIR, command_log_file(), config_dir() (+17 more)

### Community 6 - "WorktreesPane.tsx"
Cohesion: 0.24
Nodes (20): Icon(), RepoBar(), SplitButton(), Badges(), baseOf(), Detail(), dirOf(), Field() (+12 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.11
Nodes (88): assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict(), diff_worktree_default_context_is_three_lines() (+80 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (44): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10, @tauri-apps/cli@^2.0.0 (+36 more)

### Community 9 - "WorktreeDialogs.tsx"
Cohesion: 0.22
Nodes (18): AddWorktree(), arg(), baseOf(), dirOf(), LockWorktree(), Mode, MODES, RemoveWorktree() (+10 more)

### Community 10 - "history.rs"
Cohesion: 0.15
Nodes (14): FontList, list_fonts(), named_mono(), scan(), Commit, CommitDetail, diff_commit(), diff_worktree() (+6 more)

### Community 11 - "GitResult"
Cohesion: 0.15
Nodes (32): apply_cached(), apply_patch(), cherry_pick(), commit(), discard(), head_hash(), parent_count(), RawCommit (+24 more)

### Community 12 - "tests.rs"
Cohesion: 0.17
Nodes (35): as_you(), command_log(), COUNTER, SETUP, as_you_restores_nyct_after_it_returns_even_when_nested(), as_you_restores_nyct_when_the_closure_panics(), branch_tag_revert_and_cherry_pick_round_trip(), clean() (+27 more)

### Community 13 - "config.rs"
Cohesion: 0.23
Nodes (16): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+8 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 15 - "home.rs"
Cohesion: 0.29
Nodes (14): common_dir(), core_worktree(), git_dir(), home_head(), home_heads(), HomeHead, Probe, probe() (+6 more)

### Community 16 - "rules"
Cohesion: 0.07
Nodes (28): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, files (+20 more)

### Community 17 - "git.rs"
Cohesion: 0.07
Nodes (27): base(), By, Nyct, You, pushed_to(), reword(), config_get(), error_first() (+19 more)

### Community 18 - "submodules.rs"
Cohesion: 0.26
Nodes (11): count(), Declared, declared(), gitlinks(), Inside, inside(), status_lines(), Submodule (+3 more)

### Community 19 - "history.ts"
Cohesion: 0.23
Nodes (10): details, diffs, historyActions(), readOnce(), diffs, files, StashActions, stashActions() (+2 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.15
Nodes (25): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+17 more)

### Community 22 - "homeFind.test.ts"
Cohesion: 0.47
Nodes (3): findRepos(), markMatch(), REPOS

### Community 23 - "repos.ts"
Cohesion: 0.08
Nodes (43): Blocked, blockedFiles(), Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold() (+35 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.30
Nodes (14): Change, default_branch(), Head, open(), Ref, refs(), RepoInfo, Snapshot (+6 more)

### Community 28 - "themes.ts"
Cohesion: 0.05
Nodes (85): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), AccountsPane() (+77 more)

### Community 29 - "Icon.tsx"
Cohesion: 0.18
Nodes (12): react, AskRow, CtxMenuBox(), MenuList(), ICONS, isIconName(), LOGO_NAMES, LOGOS (+4 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.12
Nodes (19): ghost(), installModalExit(), Os, OS, Box, installTabSlide(), measure(), pass() (+11 more)

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

### Community 36 - "DiffView.tsx"
Cohesion: 0.13
Nodes (21): atHeader(), DiffView(), hunkText(), Letter, Pick, WORD, DiscardAsk(), plural() (+13 more)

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
Nodes (22): zustand, BranchActions, ChangesActions, changesActions(), HistoryActions, initial, mergeSettings(), SettingsActions (+14 more)

### Community 41 - "useStore"
Cohesion: 0.14
Nodes (27): App(), Pane(), start(), BranchSwitch(), plural(), SwitchBox(), ChangesPane(), LogBar() (+19 more)

### Community 46 - "AddRepo.tsx"
Cohesion: 0.05
Nodes (71): @tauri-apps/api@^2.0.0, @tauri-apps/api, Probe, Actions(), ActionsBox(), marked(), AddForm(), AddRepo() (+63 more)

### Community 47 - "SubmodulesPane.tsx"
Cohesion: 0.17
Nodes (20): BlockedByEdits(), letterOf(), read(), plural(), Badges(), Between, GROUP_LABEL, letterOfChange() (+12 more)

### Community 50 - "blocking"
Cohesion: 0.07
Nodes (20): blocking(), commit_detail(), conflict_sides(), diff_commit(), diff_worktree(), forecast(), git_tool(), identity_get() (+12 more)

### Community 60 - "os.rs"
Cohesion: 0.16
Nodes (16): abs_path(), clean_err(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with(), union() (+8 more)

### Community 74 - "Strip.tsx"
Cohesion: 0.14
Nodes (25): Facts, Home(), Name(), OP, parentOf(), arrange(), Drag, INERT (+17 more)

### Community 75 - "CommandLog.tsx"
Cohesion: 0.12
Nodes (39): calm(), Fold(), Grip, grip, gripKey(), keep(), Linked(), LogCard() (+31 more)

### Community 76 - "api.ts"
Cohesion: 0.13
Nodes (7): branchActions(), forecasts, lineages, RefKey, splitRemote(), syncOpts(), Settings

### Community 77 - "ChangesPane.tsx"
Cohesion: 0.08
Nodes (40): baseOf(), Changes(), dirOf(), File, fileOf(), FileRow(), FolderCheck(), keepMixed() (+32 more)

## Knowledge Gaps
- **3 isolated node(s):** `Nyct`, `You`, `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 337 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **22 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Icon.tsx` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `DiffView.tsx`, `WorktreesPane.tsx`, `package.json`, `useStore`, `Strip.tsx`, `CommandLog.tsx`, `WorktreeDialogs.tsx`, `ChangesPane.tsx`, `AddRepo.tsx`, `SubmodulesPane.tsx`, `themes.ts`, `tabSlide.ts`?**
  _High betweenness centrality (0.036) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Nyct`, `You`, `nyct` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10508474576271186 - nodes in this community are weakly interconnected._
- **Why does `GitResult` connect `GitResult` to `commands.rs`, `history.rs`, `config.rs`, `worktrees.rs`, `git.rs`, `blocking`, `submodules.rs`, `remotes.rs`, `repo.rs`, `os.rs`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05649717514124294 - nodes in this community are weakly interconnected._
- **Why does `useStore` connect `useStore` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `DiffView.tsx`, `WorktreesPane.tsx`, `store.ts`, `WorktreeDialogs.tsx`, `Strip.tsx`, `CommandLog.tsx`, `api.ts`, `ChangesPane.tsx`, `AddRepo.tsx`, `SubmodulesPane.tsx`, `history.ts`, `repos.ts`, `themes.ts`, `Icon.tsx`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._