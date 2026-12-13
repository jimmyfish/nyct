# Graph Report - nyct  (2026-12-13)

## Corpus Check
- 127 files · ~241,963 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 43 file(s) not represented in the graph (top: .css 35, (none) 4, .lock 1)
- WARNING: 43 of 213 files seen (20%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 1201 nodes · 3486 edges · 55 communities (44 shown, 11 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 127 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dadd4d10`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- repos.ts
- HistoryPane.tsx
- src/types.ts
- page.js
- commands.rs
- paths.rs
- path
- git_tests.rs
- package.json
- Icon.tsx
- useStore
- GitResult
- tests.rs
- config.rs
- react
- submodules.rs
- rules
- git.rs
- platform.ts
- fpRender
- tauri.conf.json
- remotes.rs
- Home.tsx
- applyLook
- ChangesPane.tsx
- compilerOptions
- repo.rs
- os.rs
- themes.ts
- stash.rs
- history.rs
- tabSlide.ts
- ms
- nyct
- menuHtml
- AGENTS.md
- default.json
- make-demo-repo.sh
- store.ts
- [Unreleased]
- dependencies
- CommandLog.tsx
- Snapshot.ts
- lib.rs
- Icon
- nyct

## God Nodes (most connected - your core abstractions)
1. `GitResult` - 97 edges
2. `useStore` - 89 edges
3. `blocking()` - 62 edges
4. `Icon()` - 61 edges
5. `commit_file()` - 32 edges
6. `Ask()` - 31 edges
7. `Changes()` - 31 edges
8. `react` - 31 edges
9. `sh()` - 30 edges
10. `errText()` - 29 edges

## Surprising Connections (you probably didn't know these)
- `Changed` --references--> `tilde()`  [INFERRED]
  CHANGELOG.md → src/lib/platform.ts
- `pairs()` --calls--> `splitRows()`  [EXTRACTED]
  tests/diff.test.ts → src/lib/diff.ts
- `diff_commit()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/history.rs → src-tauri/src/git.rs
- `submodule_record()` --references--> `GitResult`  [EXTRACTED]
  src-tauri/src/git/submodules.rs → src-tauri/src/git.rs
- `delete_branch()` --calls--> `current_branch()`  [INFERRED]
  src-tauri/src/git/branches.rs → src-tauri/src/git.rs

## Import Cycles
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git.rs`
- 2-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/conflicts.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/remotes.rs -> src-tauri/src/git/repo.rs -> src-tauri/src/git.rs`
- 3-file cycle: `src-tauri/src/git.rs -> src-tauri/src/git/os.rs -> src-tauri/src/git/config.rs -> src-tauri/src/git.rs`

## Communities (55 total, 11 thin omitted)

### Community 0 - "repos.ts"
Cohesion: 0.14
Nodes (20): Folds, FoldTree, isRecord(), pruneFolds(), readFolds(), setFold(), TREES, basename() (+12 more)

### Community 1 - "HistoryPane.tsx"
Cohesion: 0.05
Nodes (97): Ask(), BranchDialogs(), DeleteBranch(), DeleteRemoteBranch(), DeleteTag(), isHash(), KINDS, Merge() (+89 more)

### Community 2 - "src/types.ts"
Cohesion: 0.10
Nodes (17): @tauri-apps/api, Commit, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool (+9 more)

### Community 3 - "page.js"
Cohesion: 0.07
Nodes (26): ALL, caretId(), closeMenus(), drawPick(), FALLBACK, foldKey(), fonts, fp (+18 more)

### Community 4 - "commands.rs"
Cohesion: 0.05
Nodes (60): apply_patch(), blocking(), cherry_pick(), commit(), commit_detail(), conflict_sides(), create_branch(), create_tag() (+52 more)

### Community 5 - "paths.rs"
Cohesion: 0.09
Nodes (22): to(), abs_var(), APP_DIR, command_log_file(), config_dir(), data_paths(), DataPaths, ensure() (+14 more)

### Community 6 - "path"
Cohesion: 0.20
Nodes (8): FontList, list_fonts(), named_mono(), scan(), git_dir(), home_head(), home_heads(), HomeHead

### Community 7 - "git_tests.rs"
Cohesion: 0.18
Nodes (47): clean(), commit_file(), configure(), conflict_sides_then_resolve_with_clears_the_conflict(), discard_with_stash_first_keeps_everything_in_a_stash(), discard_without_stash_returns_none_and_leaves_stashes_alone(), fetch_with_prune_drops_a_branch_deleted_on_the_remote(), head_of() (+39 more)

### Community 8 - "package.json"
Cohesion: 0.09
Nodes (28): devDependencies, @biomejs/biome@2.6.10, @tauri-apps/cli@^2.0.0, @types/bun@latest, @types/react@^18.3.11, @types/react-dom@^18.3.1, typescript@^5.6.3, vite@^5.4.10 (+20 more)

### Community 9 - "Icon.tsx"
Cohesion: 0.20
Nodes (12): BranchSwitch(), plural(), SwitchBox(), Dialog(), onKey(), open, Tone, IconName (+4 more)

### Community 10 - "useStore"
Cohesion: 0.18
Nodes (23): App(), Pane(), start(), ChangesPane(), LogBar(), LogDrawer(), LogGrip(), dialogOpen() (+15 more)

### Community 11 - "GitResult"
Cohesion: 0.17
Nodes (34): create_branch(), create_tag(), delete_branch(), delete_tag(), merge(), rebase(), rename_branch(), switch_branch() (+26 more)

### Community 12 - "tests.rs"
Cohesion: 0.21
Nodes (29): COUNTER, SETUP, branch_tag_revert_and_cherry_pick_round_trip(), clean(), command_log_records_writes_and_reads(), commit_file(), configure(), COUNTER (+21 more)

### Community 13 - "config.rs"
Cohesion: 0.24
Nodes (15): ANYWHERE, get_bool(), git_tool(), GitTool, Identity, identity_get(), identity_set(), identity_unset_repo() (+7 more)

### Community 14 - "react"
Cohesion: 0.26
Nodes (11): react, CtxHost(), CtxMenuBox(), projColor(), projStyle(), repoMenu(), showInSuperproject(), Strip() (+3 more)

### Community 15 - "submodules.rs"
Cohesion: 0.26
Nodes (11): count(), Declared, declared(), gitlinks(), Inside, inside(), status_lines(), Submodule (+3 more)

### Community 16 - "rules"
Cohesion: 0.07
Nodes (28): assist, enabled, noCommaOperator, noImportantStyles, useOptionalChain, useExhaustiveDependencies, useJsxKeyInIterable, files (+20 more)

### Community 17 - "git.rs"
Cohesion: 0.09
Nodes (17): base(), command_log(), command_log(), config_get(), exec(), format_args(), is_write(), LOG (+9 more)

### Community 18 - "platform.ts"
Cohesion: 0.15
Nodes (10): ghost(), installModalExit(), isMac, KEYS, lastSep(), MODS, ORDER, Os (+2 more)

### Community 19 - "fpRender"
Cohesion: 0.26
Nodes (13): fpClose(), fpDrift(), fpFace(), fpFaces(), fpFamily(), fpInView(), fpItems(), fpMove() (+5 more)

### Community 20 - "tauri.conf.json"
Cohesion: 0.10
Nodes (20): app, macOSPrivateApi, security, windows, withGlobalTauri, build, beforeBuildCommand, beforeDevCommand (+12 more)

### Community 21 - "remotes.rs"
Cohesion: 0.23
Nodes (15): current_branch(), delete_remote_branch(), push_remote(), push_tags(), Remote, remote_add(), remote_op(), remote_remove() (+7 more)

### Community 22 - "Home.tsx"
Cohesion: 0.26
Nodes (8): Facts, Home(), Name(), OP, parentOf(), findRepos(), markMatch(), REPOS

### Community 23 - "applyLook"
Cohesion: 0.21
Nodes (12): applyLook(), byId(), closeThs(), drift(), keepActiveInView(), matches(), openThs(), peekActive() (+4 more)

### Community 24 - "ChangesPane.tsx"
Cohesion: 0.07
Nodes (54): AskRow, baseOf(), Changes(), dirOf(), File, fileOf(), FileRow(), FolderCheck() (+46 more)

### Community 25 - "compilerOptions"
Cohesion: 0.12
Nodes (16): compilerOptions, isolatedModules, jsx, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch (+8 more)

### Community 26 - "repo.rs"
Cohesion: 0.30
Nodes (14): Change, default_branch(), Head, open(), Ref, refs(), RepoInfo, Snapshot (+6 more)

### Community 27 - "os.rs"
Cohesion: 0.17
Nodes (15): abs_path(), clean_err(), which(), conflict_sides(), op_abort(), op_continue(), resolve(), resolve_with() (+7 more)

### Community 28 - "themes.ts"
Cohesion: 0.05
Nodes (84): SchemeChip(), SchemePicker(), Hl(), PickItem, SetPicker(), useBeside(), useDismiss(), AccountsPane() (+76 more)

### Community 29 - "stash.rs"
Cohesion: 0.36
Nodes (9): stash_apply(), stash_branch(), stash_bring_back(), stash_diff(), stash_drop(), stash_files(), stash_ref(), stash_restore() (+1 more)

### Community 30 - "history.rs"
Cohesion: 0.22
Nodes (13): Commit, commit_detail(), CommitDetail, diff_commit(), diff_worktree(), FileStat, Forecast, forecast() (+5 more)

### Community 31 - "tabSlide.ts"
Cohesion: 0.10
Nodes (26): react-dom@^18.3.1, react-dom, glidePlan(), glideRows(), ms(), rows(), Seen, still() (+18 more)

### Community 32 - "ms"
Cohesion: 0.29
Nodes (10): glide(), logOpen(), measure(), ms(), pass(), seenAt(), setSide(), still() (+2 more)

### Community 35 - "nyct"
Cohesion: 0.18
Nodes (10): Build, Design preview, Features, Getting started, nyct, Project layout, Requirements, Scripts (+2 more)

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
Cohesion: 0.12
Nodes (29): errText(), BranchActions, ChangesActions, changesActions(), HistoryActions, readOnce(), initial, mergeSettings() (+21 more)

### Community 41 - "[Unreleased]"
Cohesion: 0.25
Nodes (7): [0.1.0] - 2026-12-13, Added, Added, Changed, Changelog, Removed, [Unreleased]

### Community 43 - "dependencies"
Cohesion: 0.29
Nodes (7): dependencies, react@^18.3.1, @tauri-apps/api@^2.0.0, @tauri-apps/plugin-dialog@^2.0.0, zustand@^4.5.5, @tauri-apps/plugin-dialog, zustand

### Community 46 - "CommandLog.tsx"
Cohesion: 0.26
Nodes (11): calm(), Grip, grip, gripKey(), keep(), maxH(), setGrip(), startResize() (+3 more)

### Community 48 - "Snapshot.ts"
Cohesion: 0.24
Nodes (6): Change, Head, Ref, Snapshot, Stash, Worktree

### Community 50 - "Icon"
Cohesion: 0.23
Nodes (15): CommitLine(), CommitLock, plural(), MenuList(), Icon(), Rail(), OP_NOUN, OP_WORD (+7 more)

## Knowledge Gaps
- **1 isolated node(s):** `nyct`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 287 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `GitResult` connect `GitResult` to `commands.rs`, `config.rs`, `submodules.rs`, `git.rs`, `remotes.rs`, `repo.rs`, `os.rs`, `stash.rs`, `history.rs`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **What connects `nyct` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `repos.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.13846153846153847 - nodes in this community are weakly interconnected._
- **Why does `useStore` connect `useStore` to `repos.ts`, `HistoryPane.tsx`, `src/types.ts`, `store.ts`, `Icon.tsx`, `CommandLog.tsx`, `react`, `Icon`, `Home.tsx`, `ChangesPane.tsx`, `themes.ts`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `HistoryPane.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05039967484080748 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `HistoryPane.tsx`, `package.json`, `Icon.tsx`, `useStore`, `dependencies`, `CommandLog.tsx`, `Icon`, `platform.ts`, `Home.tsx`, `ChangesPane.tsx`, `themes.ts`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Should `src/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.10099573257467995 - nodes in this community are weakly interconnected._