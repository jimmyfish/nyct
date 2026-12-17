import { invoke } from "@tauri-apps/api/core";
import type { Cli, Commit, CommitDetail, DataPaths, FileStat, FontList, Forecast, GitTool, HomeHead, Identity, Lineage, LogEntry, Probe, Remote, RemoteOpts, RepoInfo, Settings, Snapshot, Submodule, Workspace, WorktreeInfo } from "../types";

/** Every Tauri command, typed. Rust errors arrive as strings (git's own error text). `repo` is a repository root. */
export const api = {
  // ---------- app ----------
  /** the repository named on the command line or in NYCT_REPO, if any, as an absolute path */
  initialRepo: () => invoke<string | null>("initial_repo"),
  /** settings.toml as the frontend wrote it; {} the first time */
  loadSettings: () => invoke<Partial<Settings>>("load_settings"),
  saveSettings: (settings: Settings) => invoke<void>("save_settings", { settings }),
  /** repositories.toml: Home's list and the open tabs */
  loadWorkspace: () => invoke<Partial<Workspace>>("load_workspace"),
  saveWorkspace: (workspace: Workspace) => invoke<void>("save_workspace", { workspace }),
  dataPaths: () => invoke<DataPaths>("data_paths"),
  /** installed font families, all and monospaced, for Settings > Appearance */
  listFonts: () => invoke<FontList>("list_fonts"),
  /** the git nyct runs and its version */
  gitTool: () => invoke<GitTool>("git_tool"),
  /** the nyct terminal command: off, on (path links to this app) or taken (another program is at path) */
  cliStatus: () => invoke<Cli>("cli_status"),
  /** links path to the app's script; macOS asks for the password. replace: overwrite a taken path. Rejects with
   *  "cancelled" when the password prompt is cancelled */
  cliInstall: (replace: boolean) => invoke<Cli>("cli_install", { replace }),
  cliRemove: () => invoke<Cli>("cli_remove"),
  commandLog: () => invoke<LogEntry[]>("command_log"),
  /** repo: only what ran there; null, everything */
  clearLog: (repo: string | null) => invoke<void>("clear_log", { repo }),
  /** reveal a path (relative to repo, "" for the repo itself) in Finder */
  reveal: (repo: string, path: string) => invoke<void>("reveal", { repo, path }),
  /** open an http(s) link in the default browser (a pull request a push offers, a link in git's output) */
  openUrl: (url: string) => invoke<void>("open_url", { url }),
  /** open in the editor from Settings > Tools; line is 1-based */
  openFile: (repo: string, path: string, line?: number) => invoke<void>("open_file", { repo, path, line: line ?? null }),
  openTerminal: (repo: string) => invoke<void>("open_terminal", { repo }),

  // ---------- repository ----------
  open: (path: string) => invoke<RepoInfo>("repo_open", { path }),
  snapshot: (repo: string) => invoke<Snapshot>("repo_snapshot", { repo }),
  /** Home's tiles: each root's branch, merge or rebase and submodules, read from .git files (no git process) */
  homeHeads: (roots: string[]) => invoke<HomeHead[]>("home_heads", { roots }),
  /** what each path holds: its repository root (nearest at or above it), superproject, branch, remote; file reads only */
  probe: (paths: string[]) => invoke<Probe[]>("repo_probe", { paths }),
  log: (repo: string, limit = 2000) => invoke<Commit[]>("repo_log", { repo, limit }),
  detail: (repo: string, hash: string) => invoke<CommitDetail>("commit_detail", { repo, hash }),
  diffCommit: (repo: string, hash: string, path: string) => invoke<string>("diff_commit", { repo, hash, path }),
  /** context: lines of context around each change; absent, git's default. FULL_CONTEXT reads the whole file */
  diffWorktree: (repo: string, path: string, staged: boolean, untracked: boolean, context?: number) => invoke<string>("diff_worktree", { repo, path, staged, untracked, context: context ?? null }),
  lineage: (repo: string, sel: string, base: string) => invoke<Lineage>("lineage", { repo, sel, base }),
  forecast: (repo: string, ours: string, theirs: string) => invoke<Forecast>("forecast", { repo, ours, theirs }),

  // ---------- changes and commits ----------
  stage: (repo: string, paths: string[]) => invoke<void>("stage", { repo, paths }),
  unstage: (repo: string, paths: string[]) => invoke<void>("unstage", { repo, paths }),
  /** a patch built from picked lines (lib/diff.ts buildPatch), applied to the index; reverse takes it out */
  applyPatch: (repo: string, patch: string, reverse: boolean) => invoke<void>("apply_patch", { repo, patch, reverse }),
  /** message is the summary, a blank line, then the description; returns the new hash */
  commit: (repo: string, message: string, amend = false) => invoke<string>("commit", { repo, message, amend }),
  /** a new message for a commit not pushed yet (HEAD or older); returns HEAD's new hash */
  reword: (repo: string, hash: string, message: string) => invoke<string>("reword", { repo, hash, message }),
  undoCommit: (repo: string) => invoke<string>("undo_commit", { repo }),
  /** discards local changes; with stashFirst true they're saved as a stash first. Returns the stash hash, if any */
  discard: (repo: string, paths: string[], stashFirst: boolean) => invoke<string | null>("discard", { repo, paths, stashFirst }),
  revert: (repo: string, hash: string) => invoke<string>("revert", { repo, hash }),
  cherryPick: (repo: string, hash: string) => invoke<string>("cherry_pick", { repo, hash }),
  /** mode: soft | mixed | hard; returns a stash hash when hard saved local changes first */
  reset: (repo: string, hash: string, mode: "soft" | "mixed" | "hard") => invoke<string | null>("reset", { repo, hash, mode }),

  // ---------- branches, tags and remotes ----------
  switchBranch: (repo: string, branch: string, submodules: boolean) => invoke<void>("switch_branch", { repo, branch, submodules }),
  createBranch: (repo: string, name: string, start: string | null = null) => invoke<void>("create_branch", { repo, name, start }),
  deleteBranch: (repo: string, name: string, force: boolean) => invoke<void>("delete_branch", { repo, name, force }),
  renameBranch: (repo: string, old: string, name: string) => invoke<void>("rename_branch", { repo, old, new: name }),
  deleteRemoteBranch: (repo: string, name: string) => invoke<void>("delete_remote_branch", { repo, name }),
  createTag: (repo: string, name: string, hash: string, message: string | null = null) => invoke<void>("create_tag", { repo, name, hash, message }),
  deleteTag: (repo: string, name: string) => invoke<void>("delete_tag", { repo, name }),
  pushTags: (repo: string) => invoke<string>("push_tags", { repo }),
  merge: (repo: string, branch: string) => invoke<string>("merge", { repo, branch }),
  rebase: (repo: string, onto: string) => invoke<string>("rebase", { repo, onto }),
  /** op: fetch | pull | push. Returns git's output */
  /** background: the fetch timer's run, logged as nyct's own; anything else is the user's */
  remote: (repo: string, op: "fetch" | "pull" | "push", opts: RemoteOpts, background = false) =>
    invoke<string>("remote_op", { repo, op, opts, background }),
  remotes: (repo: string) => invoke<Remote[]>("remotes_list", { repo }),
  remoteAdd: (repo: string, name: string, url: string) => invoke<void>("remote_add", { repo, name, url }),
  remoteSetUrl: (repo: string, name: string, url: string) => invoke<void>("remote_set_url", { repo, name, url }),
  remoteRemove: (repo: string, name: string) => invoke<void>("remote_remove", { repo, name }),

  // ---------- merge, rebase and conflicts ----------
  /** side: ours | theirs | both | mark (mark: take the file as it is in the working tree) */
  resolve: (repo: string, path: string, side: "ours" | "theirs" | "both" | "mark") => invoke<void>("resolve", { repo, path, side }),
  /** the three versions of a conflicted file: base, ours, theirs ("" when a side has none) */
  conflictSides: (repo: string, path: string) => invoke<[string, string, string]>("conflict_sides", { repo, path }),
  /** writes a file's resolved text and stages it */
  resolveWith: (repo: string, path: string, text: string) => invoke<void>("resolve_with", { repo, path, text }),
  opAbort: (repo: string) => invoke<void>("op_abort", { repo }),
  opContinue: (repo: string) => invoke<void>("op_continue", { repo }),

  // ---------- stashes ----------
  /** paths empty = everything; untracked takes new files too. Returns the stash's hash */
  stashPush: (repo: string, message: string, paths: string[], untracked: boolean) => invoke<string>("stash_push", { repo, message, paths, untracked }),
  stashFiles: (repo: string, hash: string) => invoke<FileStat[]>("stash_files", { repo, hash }),
  stashDiff: (repo: string, hash: string, path: string) => invoke<string>("stash_diff", { repo, hash, path }),
  /** apply and keep the stash */
  stashApply: (repo: string, hash: string) => invoke<void>("stash_apply", { repo, hash }),
  /** apply, then delete the stash */
  stashRestore: (repo: string, hash: string) => invoke<void>("stash_restore", { repo, hash }),
  stashDrop: (repo: string, hash: string) => invoke<void>("stash_drop", { repo, hash }),
  stashBranch: (repo: string, hash: string, name: string) => invoke<void>("stash_branch", { repo, hash, name }),

  // ---------- submodules ----------
  submodules: (repo: string) => invoke<Submodule[]>("submodule_list", { repo }),
  /** stage each submodule's current commit in the superproject (git add <path>) */
  submoduleRecord: (repo: string, paths: string[]) => invoke<void>("submodule_record", { repo, paths }),
  /** check out the recorded commit in each (git submodule update --init) */
  submoduleUpdate: (repo: string, paths: string[]) => invoke<void>("submodule_update", { repo, paths }),

  // ---------- worktrees ----------
  /** every worktree, main first; base: the branch each one's "Not on <base>" commits are counted against */
  worktrees: (repo: string, base: string | null) => invoke<WorktreeInfo[]>("worktree_list", { repo, base }),
  /** mode branch: check out an existing branch; new: create target from start (HEAD when null); detach: a tag or
   *  commit. path is absolute; returns it */
  worktreeAdd: (repo: string, path: string, mode: "branch" | "new" | "detach", target: string, start: string | null = null) =>
    invoke<string>("worktree_add", { repo, path, mode, target, start }),
  /** with stashFirst true, files not committed are stashed first; returns the stash hash, if any. The branch stays */
  worktreeRemove: (repo: string, path: string, stashFirst: boolean) => invoke<string | null>("worktree_remove", { repo, path, stashFirst }),
  /** reason "" locks it without one */
  worktreeLock: (repo: string, path: string, reason: string) => invoke<void>("worktree_lock", { repo, path, reason }),
  worktreeUnlock: (repo: string, path: string) => invoke<void>("worktree_unlock", { repo, path }),
  /** forgets the worktrees whose folders are gone */
  worktreePrune: (repo: string) => invoke<void>("worktree_prune", { repo }),
  /** path: the folder's new location */
  worktreeRepair: (repo: string, path: string) => invoke<void>("worktree_repair", { repo, path }),

  // ---------- identity and repository settings ----------
  /** repo null reads the global identity; scope says where name and email came from */
  identity: (repo: string | null) => invoke<Identity>("identity_get", { repo }),
  setIdentity: (repo: string | null, name: string, email: string, sign: boolean) => invoke<void>("identity_set", { repo, name, email, sign }),
  /** drops the repository's own user.name and user.email, so the global ones apply */
  unsetRepoIdentity: (repo: string) => invoke<void>("identity_unset_repo", { repo }),
  ignoreRead: (repo: string) => invoke<string>("ignore_read", { repo }),
  ignoreWrite: (repo: string, text: string) => invoke<void>("ignore_write", { repo, text }),
  /** appends one pattern to .gitignore (Ignore this file) */
  ignoreAdd: (repo: string, pattern: string) => invoke<void>("ignore_add", { repo, pattern }),
};

/** a thrown value as text: Rust sends strings, JS throws Errors */
export const errText = (e: unknown) => (typeof e === "string" ? e : e instanceof Error ? e.message : String(e));
