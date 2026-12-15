# Graph Report - nyct  (2026-12-15)

## Corpus Check
- 161 files · ~669,306 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 48 file(s) not represented in the graph (top: .css 40, (none) 4, .lock 1)

## Summary
- 1515 nodes · 4702 edges · 82 communities (55 shown, 27 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 171 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `63859437`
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
- submodules.rs
- GitResult
- tests.rs
- config.rs
- worktrees.rs
- SettingsModal.tsx
- rules
- git.rs
- Icon.tsx
- mock.rs
- tauri.conf.json
- remotes.rs
- Actions.tsx
- repos.ts
- command_log
- compilerOptions
- repo.rs
- themes.ts
- react
- tabSlide.ts
- repo_probe
- nyct
- DiffView.tsx
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- useStore
- DiscardDialog.tsx
- tabGroups.test.ts
- stash.rs
- add.ts
- SubmodulesPane.tsx
- Home.tsx
- ctxAt
- blocking
- nyct
- serialize
- stash_files
- os.rs
- remotes_list
- home_heads
- remote_op
- AddRepo.tsx
- CommandLog.tsx
- BranchesPane.tsx
- ChangesPane.tsx
- Strip.tsx
- platform.ts
- repoLook.ts
- ref_bun_test
- [Unreleased]

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 109 edges
2. `useStore` - 106 edges
3. `Icon()` - 84 edges
4. `s()` - 56 edges
5. `yours()` - 50 edges
6. `commit_file()` - 50 edges
7. `sh()` - 47 edges
8. `errText()` - 44 edges
9. `init()` - 44 edges
10. `react` - 37 edges

## Surprising Connections (you probably didn't know these)
- `Changed` --references--> `tilde()`  [INFERRED]
  CHANGELOG.md → src/lib/platform.ts
- `Added` --references--> `LogEntry`  [INFERRED]
  CHANGELOG.md → src/bindings/LogEntry.ts
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `stage()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/changes.rs → src-tauri/src/git.rs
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

## Communities (82 total, 27 thin omitted)

### Community 0 - "BranchDialogs.tsx"
Cohesion: 0.23
Nodes (25): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+17 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.14
Nodes (34): baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips(), FileHead() (+26 more)

### Community 2 - "src/types.ts"
Cohesion: 0.08
Nodes (23): Change, Commit, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool (+15 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.08
Nodes (45): apply_patch(), cherry_pick(), commit(), create_branch(), create_tag(), delete_branch(), delete_remote_branch(), delete_tag() (+37 more)

### Community 5 - "paths.rs"
Cohesion: 0.08
Nodes (39): activity(), ACTIVITY_SECS, collect_activity(), common_dir(), core_worktree(), git_dir(), home_head(), home_heads() (+31 more)

### Community 6 - "WorktreesPane.tsx"
Cohesion: 0.21
Nodes (17): Badges(), baseOf(), Detail(), dirOf(), Field(), GoneDetail(), letter(), Row (+9 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.11
Nodes (96): append_reflog(), assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict() (+88 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (46): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+38 more)

### Community 9 - "WorktreeDialogs.tsx"
Cohesion: 0.25
Nodes (16): AddWorktree(), arg(), baseOf(), dirOf(), LockWorktree(), Mode, MODES, RemoveWorktree() (+8 more)

### Community 10 - "submodules.rs"
Cohesion: 0.12
Nodes (24): unstage(), has_head(), Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat (+16 more)

### Community 11 - "GitResult"
Cohesion: 0.20
Nodes (21): apply_cached(), apply_patch(), cherry_pick(), commit(), discard(), head_hash(), parent_count(), pushed_to() (+13 more)

### Community 12 - "tests.rs"
Cohesion: 0.17
Nodes (35): as_you(), command_log(), COUNTER, SETUP, as_you_restores_nyct_after_it_returns_even_when_nested(), as_you_restores_nyct_when_the_closure_panics(), branch_tag_revert_and_cherry_pick_round_trip(), clean() (+27 more)

### Community 13 - "config.rs"
Cohesion: 0.24
Nodes (15): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+7 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 15 - "SettingsModal.tsx"
Cohesion: 0.16
Nodes (38): AccountsPane(), AppChoice(), AppearancePane(), Choice(), CommitsPane(), DataPane(), EDITORS, fail() (+30 more)

### Community 16 - "rules"
Cohesion: 0.07
Nodes (28): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, files (+20 more)

### Community 17 - "git.rs"
Cohesion: 0.08
Nodes (23): base(), By, Nyct, You, config_get(), error_first(), exec(), format_args() (+15 more)

### Community 18 - "Icon.tsx"
Cohesion: 0.16
Nodes (14): CtxHost(), CtxMenuBox(), MenuList(), ICONS, isIconName(), LOGO_NAMES, LOGOS, PH (+6 more)

### Community 19 - "mock.rs"
Cohesion: 0.10
Nodes (4): dump_mock(), to(), open_command_log(), run()

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.20
Nodes (26): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+18 more)

### Community 22 - "Actions.tsx"
Cohesion: 0.20
Nodes (14): Actions(), ActionsBox(), marked(), dialogOpen(), Action, ActionGroup, actionList(), matchActions() (+6 more)

### Community 23 - "repos.ts"
Cohesion: 0.15
Nodes (23): Blocked, blockedFiles(), Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold() (+15 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.28
Nodes (15): Change, default_branch(), Head, open(), Ref, refs(), remote_names(), RepoInfo (+7 more)

### Community 28 - "themes.ts"
Cohesion: 0.08
Nodes (41): SchemeChip(), SchemePicker(), PickItem, stack(), applyLook(), LookPeek, osDark(), schemeKeys (+33 more)

### Community 29 - "react"
Cohesion: 0.25
Nodes (12): react, BlockedByEdits(), letterOf(), read(), BranchSwitch(), plural(), SwitchBox(), Dialog() (+4 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.12
Nodes (19): ghost(), installModalExit(), Os, OS, Box, installTabSlide(), measure(), pass() (+11 more)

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
Cohesion: 0.08
Nodes (40): zustand, api, errText(), BranchActions, ChangesActions, changesActions(), details, diffs (+32 more)

### Community 41 - "useStore"
Cohesion: 0.15
Nodes (28): App(), Pane(), start(), LogBar(), CommitLine(), CommitLock, plural(), ForcePush() (+20 more)

### Community 43 - "DiscardDialog.tsx"
Cohesion: 0.38
Nodes (5): AskRow, Letter, DiscardAsk(), DiscardDialog(), plural()

### Community 44 - "tabGroups.test.ts"
Cohesion: 0.14
Nodes (19): collapsedHeads(), first(), flatten(), groupHeads(), groupTabs(), heads(), keep(), moveTabs() (+11 more)

### Community 45 - "stash.rs"
Cohesion: 0.32
Nodes (10): stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files(), stash_push(), stash_ref() (+2 more)

### Community 46 - "add.ts"
Cohesion: 0.19
Nodes (18): AddItem, AddPlan, norm(), planAdd(), forget(), relocate(), colourOf(), nameOf() (+10 more)

### Community 47 - "SubmodulesPane.tsx"
Cohesion: 0.15
Nodes (23): plural(), Badges(), Between, GROUP_LABEL, letterOfChange(), RecordAsk(), short(), SubDetail() (+15 more)

### Community 48 - "Home.tsx"
Cohesion: 0.16
Nodes (16): Facts, Home(), Name(), OP, plural(), RemoveAsk(), showInSuperproject(), activityDays() (+8 more)

### Community 49 - "ctxAt"
Cohesion: 0.54
Nodes (5): FolderRow(), ctxAt(), ctxBelow(), mark(), tidy()

### Community 50 - "blocking"
Cohesion: 0.07
Nodes (20): blocking(), commit_detail(), conflict_sides(), diff_commit(), diff_worktree(), forecast(), git_tool(), identity_get() (+12 more)

### Community 58 - "serialize"
Cohesion: 0.43
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 60 - "os.rs"
Cohesion: 0.17
Nodes (17): abs_path(), clean_err(), which(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with() (+9 more)

### Community 74 - "AddRepo.tsx"
Cohesion: 0.37
Nodes (15): AddForm(), AddRepo(), and(), ColourPick(), DropOverlay(), ListDialog(), norm(), shown() (+7 more)

### Community 75 - "CommandLog.tsx"
Cohesion: 0.12
Nodes (39): calm(), Fold(), Grip, grip, gripKey(), keep(), Linked(), LogCard() (+31 more)

### Community 76 - "BranchesPane.tsx"
Cohesion: 0.20
Nodes (13): BranchesPane(), Group, indent(), branchActions(), forecasts, lineages, parseRefKey(), RefKey (+5 more)

### Community 77 - "ChangesPane.tsx"
Cohesion: 0.10
Nodes (35): baseOf(), Changes(), ChangesPane(), dirOf(), File, fileOf(), FileRow(), FolderCheck() (+27 more)

### Community 78 - "Strip.tsx"
Cohesion: 0.21
Nodes (15): arrange(), Drag, INERT, inOrder(), Kind, layoutLeft(), logos, Press (+7 more)

### Community 79 - "platform.ts"
Cohesion: 0.17
Nodes (8): COPY, isMac, keyParts(), KEYS, lastSep(), MODS, ORDER, OsCopy

### Community 81 - "repoLook.ts"
Cohesion: 0.33
Nodes (7): HostLogo, hostLogo(), hostOf(), HOSTS, mainRemote(), COLOURS, recent

### Community 93 - "ref_bun_test"
Cohesion: 0.25
Nodes (5): Probe, folderOf(), Shelf, shelvesOf(), recent

### Community 94 - "[Unreleased]"
Cohesion: 0.17
Nodes (10): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Fixed, Removed, [Unreleased] (+2 more)

## Knowledge Gaps
- **3 isolated node(s):** `Nyct`, `You`, `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 338 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **27 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useStore` connect `useStore` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `WorktreesPane.tsx`, `WorktreeDialogs.tsx`, `SettingsModal.tsx`, `Icon.tsx`, `Actions.tsx`, `repos.ts`, `themes.ts`, `react`, `DiffView.tsx`, `store.ts`, `DiscardDialog.tsx`, `add.ts`, `SubmodulesPane.tsx`, `Home.tsx`, `ctxAt`, `AddRepo.tsx`, `CommandLog.tsx`, `BranchesPane.tsx`, `ChangesPane.tsx`, `Strip.tsx`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `Nyct`, `You`, `nyct` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1423076923076923 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `WorktreesPane.tsx`, `package.json`, `WorktreeDialogs.tsx`, `SettingsModal.tsx`, `Icon.tsx`, `Actions.tsx`, `themes.ts`, `tabSlide.ts`, `DiffView.tsx`, `useStore`, `DiscardDialog.tsx`, `SubmodulesPane.tsx`, `Home.tsx`, `ctxAt`, `AddRepo.tsx`, `CommandLog.tsx`, `BranchesPane.tsx`, `ChangesPane.tsx`, `Strip.tsx`, `repoLook.ts`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.0786308973172988 - nodes in this community are weakly interconnected._
- **Why does `tab()` connect `tabGroups.test.ts` to `page.js`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._