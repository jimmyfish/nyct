# Graph Report - nyct  (2026-12-16)

## Corpus Check
- 161 files · ~669,459 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 48 file(s) not represented in the graph (top: .css 40, (none) 4, .lock 1)

## Summary
- 1493 nodes · 4716 edges · 63 communities (53 shown, 10 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 173 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `556d8925`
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
- motion.ts
- history.rs
- GitResult
- tests.rs
- config.rs
- worktrees.rs
- SettingsModal.tsx
- rules
- git.rs
- Icon.tsx
- SchemePicker.tsx
- tauri.conf.json
- remotes.rs
- Actions.tsx
- repos.ts
- command_log
- compilerOptions
- repo.rs
- submodules.rs
- themes.ts
- themes.test.ts
- folds.ts
- tabSlide.ts
- look.ts
- WorktreeInfo.ts
- look.test.ts
- nyct
- repo_log
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- useStore
- identity_get
- tabGroups.test.ts
- stash.rs
- add.ts
- SubmodulesPane.tsx
- Home.tsx
- blocking
- stash_files
- nyct
- serialize
- conflicts.rs
- remotes_list
- remote_op
- AddRepo.tsx
- CommandLog.tsx
- ChangesPane.tsx
- Strip.tsx
- platform.ts

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 109 edges
2. `useStore` - 106 edges
3. `Icon()` - 84 edges
4. `s()` - 56 edges
5. `yours()` - 50 edges
6. `commit_file()` - 50 edges
7. `sh()` - 47 edges
8. `init()` - 44 edges
9. `errText()` - 44 edges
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

## Communities (63 total, 10 thin omitted)

### Community 0 - "BranchDialogs.tsx"
Cohesion: 0.12
Nodes (41): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+33 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.10
Nodes (46): FileStat, baseOf(), CommitFlags, CommitInfo(), commitMenu(), copyMessage(), dirOf(), FileChips() (+38 more)

### Community 2 - "src/types.ts"
Cohesion: 0.10
Nodes (15): Change, DataPaths, FontList, Forecast, GitTool, Head, HomeHead, Identity (+7 more)

### Community 3 - "page.js"
Cohesion: 0.08
Nodes (26): applyLook(), closeMenus(), closeThs(), fpClose(), fpFaces(), fpInView(), fpItems(), fpMove() (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.08
Nodes (45): apply_patch(), cherry_pick(), commit(), create_branch(), create_tag(), delete_branch(), delete_remote_branch(), delete_tag() (+37 more)

### Community 5 - "paths.rs"
Cohesion: 0.05
Nodes (44): activity(), ACTIVITY_SECS, collect_activity(), common_dir(), core_worktree(), git_dir(), home_head(), home_heads() (+36 more)

### Community 6 - "WorktreesPane.tsx"
Cohesion: 0.20
Nodes (22): plural(), SwitchBox(), Icon(), Badges(), baseOf(), Detail(), dirOf(), Field() (+14 more)

### Community 7 - "git_tests.rs"
Cohesion: 0.09
Nodes (98): append_reflog(), assert_whole_file(), canon(), canon_s(), clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict() (+90 more)

### Community 8 - "package.json"
Cohesion: 0.06
Nodes (39): dependencies, react@^18.3.1, react-dom@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, devDependencies, @biomejs/biome@2.6.10 (+31 more)

### Community 9 - "motion.ts"
Cohesion: 0.13
Nodes (15): glidePlan(), glideRows(), ms(), rows(), Seen, still(), timing(), tok() (+7 more)

### Community 10 - "history.rs"
Cohesion: 0.22
Nodes (12): Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast, forecast() (+4 more)

### Community 11 - "GitResult"
Cohesion: 0.17
Nodes (35): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+27 more)

### Community 12 - "tests.rs"
Cohesion: 0.18
Nodes (33): as_you(), command_log(), as_you_restores_nyct_after_it_returns_even_when_nested(), as_you_restores_nyct_when_the_closure_panics(), branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_keeps_write_output_and_repo(), command_log_marks_writes_inside_as_you_and_reads_outside_as_nyct() (+25 more)

### Community 13 - "config.rs"
Cohesion: 0.23
Nodes (16): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+8 more)

### Community 14 - "worktrees.rs"
Cohesion: 0.15
Nodes (21): branch_line(), commits(), entries(), Entry, exact_tag(), folder_name(), Inside, inside() (+13 more)

### Community 15 - "SettingsModal.tsx"
Cohesion: 0.17
Nodes (36): AccountsPane(), AppChoice(), AppearancePane(), Choice(), CommitsPane(), DataPane(), EDITORS, fail() (+28 more)

### Community 16 - "rules"
Cohesion: 0.06
Nodes (38): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, css (+30 more)

### Community 17 - "git.rs"
Cohesion: 0.07
Nodes (27): base(), By, Nyct, You, clean_err(), exec(), format_args(), is_write() (+19 more)

### Community 18 - "Icon.tsx"
Cohesion: 0.15
Nodes (16): react, CtxMenuBox(), MenuList(), open, Tone, IconName, ICONS, isIconName() (+8 more)

### Community 19 - "SchemePicker.tsx"
Cohesion: 0.23
Nodes (14): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), osDark() (+6 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.19
Nodes (18): current_branch(), error_first(), delete_remote_branch(), push_remote(), push_tags(), Remote, remote_add(), remote_op() (+10 more)

### Community 22 - "Actions.tsx"
Cohesion: 0.20
Nodes (14): Actions(), ActionsBox(), marked(), dialogOpen(), Action, ActionGroup, actionList(), matchActions() (+6 more)

### Community 23 - "repos.ts"
Cohesion: 0.22
Nodes (12): Blocked, blockedFiles(), bumpRecent(), lowerFirst(), newRepo(), NOTICE_MS, readRecent(), RECENT_MAX (+4 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.30
Nodes (14): Change, default_branch(), Head, open(), Ref, refs(), RepoInfo, Snapshot (+6 more)

### Community 27 - "submodules.rs"
Cohesion: 0.26
Nodes (11): count(), Declared, declared(), gitlinks(), Inside, inside(), status_lines(), Submodule (+3 more)

### Community 28 - "themes.ts"
Cohesion: 0.24
Nodes (14): alpha(), BuiltinId, contrast(), fit(), Ghostty, hex(), lum(), mix() (+6 more)

### Community 29 - "themes.test.ts"
Cohesion: 0.20
Nodes (9): BUILTIN, DEFAULT_SCHEME, SCHEMES, contrast(), css, DARK_BLOCK, DECLARED, lum() (+1 more)

### Community 30 - "folds.ts"
Cohesion: 0.24
Nodes (8): Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold(), TREES, deepFreeze()

### Community 31 - "tabSlide.ts"
Cohesion: 0.12
Nodes (19): ghost(), installModalExit(), Os, OS, Box, installTabSlide(), measure(), pass() (+11 more)

### Community 32 - "look.ts"
Cohesion: 0.27
Nodes (9): MONO_FALLBACK, MONO_FONTS, stack(), UI_FALLBACK, UI_FONTS, applyLook(), LookPeek, schemeKeys (+1 more)

### Community 33 - "WorktreeInfo.ts"
Cohesion: 0.47
Nodes (3): WorktreeCommit, WorktreeFile, WorktreeInfo

### Community 34 - "look.test.ts"
Cohesion: 0.33
Nodes (3): dataset, root, style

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
Cohesion: 0.08
Nodes (55): zustand, Commit, CommitDetail, Snapshot, Submodule, BranchesPane(), Group, indent() (+47 more)

### Community 41 - "useStore"
Cohesion: 0.16
Nodes (26): App(), Pane(), start(), BranchSwitch(), ChangesPane(), LogBar(), CtxHost(), DiscardDialog() (+18 more)

### Community 44 - "tabGroups.test.ts"
Cohesion: 0.15
Nodes (23): collapsedHeads(), first(), flatten(), focusGroups(), groupHeadOf(), groupHeads(), groupTabs(), heads() (+15 more)

### Community 45 - "stash.rs"
Cohesion: 0.36
Nodes (9): stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files(), stash_ref(), stash_restore() (+1 more)

### Community 46 - "add.ts"
Cohesion: 0.16
Nodes (21): Probe, AddItem, AddPlan, norm(), planAdd(), forget(), relocate(), colourOf() (+13 more)

### Community 47 - "SubmodulesPane.tsx"
Cohesion: 0.23
Nodes (17): BlockedByEdits(), letterOf(), read(), plural(), Letter, Badges(), Between, GROUP_LABEL (+9 more)

### Community 48 - "Home.tsx"
Cohesion: 0.14
Nodes (17): Facts, Home(), Name(), OP, plural(), showInSuperproject(), activityDays(), activityLevel() (+9 more)

### Community 50 - "blocking"
Cohesion: 0.07
Nodes (20): blocking(), commit_detail(), conflict_sides(), diff_commit(), diff_worktree(), forecast(), git_tool(), home_heads() (+12 more)

### Community 58 - "serialize"
Cohesion: 0.43
Nodes (4): FontList, list_fonts(), named_mono(), scan()

### Community 60 - "conflicts.rs"
Cohesion: 0.39
Nodes (8): abs_path(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with(), union(), op_state()

### Community 74 - "AddRepo.tsx"
Cohesion: 0.29
Nodes (19): AddForm(), AddRepo(), and(), ColourPick(), DropOverlay(), ListDialog(), norm(), shown() (+11 more)

### Community 75 - "CommandLog.tsx"
Cohesion: 0.08
Nodes (48): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Fixed, Removed, [Unreleased] (+40 more)

### Community 77 - "ChangesPane.tsx"
Cohesion: 0.07
Nodes (55): AskRow, baseOf(), Changes(), dirOf(), File, fileOf(), FileRow(), FolderCheck() (+47 more)

### Community 78 - "Strip.tsx"
Cohesion: 0.15
Nodes (19): arrange(), Drag, INERT, inOrder(), Kind, layoutLeft(), logos, Press (+11 more)

### Community 79 - "platform.ts"
Cohesion: 0.18
Nodes (7): isMac, keyParts(), KEYS, lastSep(), MODS, ORDER, OsCopy

## Knowledge Gaps
- **3 isolated node(s):** `nyct`, `You`, `Nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 332 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `useStore` connect `useStore` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `WorktreesPane.tsx`, `store.ts`, `AddRepo.tsx`, `CommandLog.tsx`, `ChangesPane.tsx`, `Strip.tsx`, `SubmodulesPane.tsx`, `Home.tsx`, `SettingsModal.tsx`, `Icon.tsx`, `SchemePicker.tsx`, `add.ts`, `Actions.tsx`, `repos.ts`?**
  _High betweenness centrality (0.040) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `s()` (e.g. with `home_heads_gives_a_submodule_its_parent_and_remote()` and `home_heads_keeps_the_order_and_count_of_the_roots()`) actually correct?**
  _`s()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `nyct`, `You`, `Nyct` to the rest of the system?**
  _3 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `BranchDialogs.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.12050739957716702 - nodes in this community are weakly interconnected._
- **Why does `GitResult` connect `GitResult` to `commands.rs`, `history.rs`, `config.rs`, `stash.rs`, `worktrees.rs`, `git.rs`, `blocking`, `remotes.rs`, `repo.rs`, `submodules.rs`, `conflicts.rs`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0987012987012987 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Icon.tsx` to `BranchDialogs.tsx`, `HistoryPane.tsx`, `WorktreesPane.tsx`, `package.json`, `useStore`, `AddRepo.tsx`, `store.ts`, `CommandLog.tsx`, `ChangesPane.tsx`, `Strip.tsx`, `SubmodulesPane.tsx`, `Home.tsx`, `SettingsModal.tsx`, `add.ts`, `SchemePicker.tsx`, `Actions.tsx`, `tabSlide.ts`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._