//! The git commands the app calls (src/lib/api.ts). Each runs its git work on a blocking thread, off the async
//! runtime's workers.

use super::{GitResult, RemoteOpts};
use crate::git;

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> GitResult<T> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(|e| e.to_string())?
}

// An action you took runs through yours, so the command log credits its git commands to you; reads stay blocking.
async fn yours<T: Send + 'static>(f: impl FnOnce() -> GitResult<T> + Send + 'static) -> Result<T, String> {
    blocking(move || git::as_you(f)).await
}

// ---------- app ----------

/// The repository named on the command line (made absolute, so `nyct .` works) or in NYCT_REPO, if any.
#[tauri::command]
pub fn initial_repo() -> Option<String> {
    let argv: Vec<String> = std::env::args().collect();
    crate::cli::path_arg(&argv, &std::env::current_dir().unwrap_or_default()).or_else(|| std::env::var("NYCT_REPO").ok())
}

#[tauri::command]
pub async fn git_tool() -> Result<git::GitTool, String> {
    blocking(git::git_tool).await
}

#[tauri::command]
pub fn command_log() -> Vec<git::LogEntry> {
    git::command_log()
}

#[tauri::command]
pub fn clear_log(repo: Option<String>) {
    git::clear_log(repo.as_deref())
}

#[tauri::command]
pub async fn reveal(repo: String, path: String) -> Result<(), String> {
    blocking(move || git::reveal(&repo, &path)).await
}

#[tauri::command]
pub async fn open_url(url: String) -> Result<(), String> {
    blocking(move || git::open_url(&url)).await
}

#[tauri::command]
pub async fn open_file(repo: String, path: String, line: Option<u32>) -> Result<(), String> {
    blocking(move || git::open_file(&repo, &path, line)).await
}

#[tauri::command]
pub async fn open_terminal(repo: String) -> Result<(), String> {
    blocking(move || git::open_terminal(&repo)).await
}

// ---------- repository ----------

#[tauri::command]
pub async fn repo_open(path: String) -> Result<git::RepoInfo, String> {
    blocking(move || git::open(&path)).await
}

#[tauri::command]
pub async fn repo_snapshot(repo: String) -> Result<git::Snapshot, String> {
    blocking(move || git::snapshot(&repo)).await
}

/// Home's tiles: each root's branch, detached HEAD and operation in progress, read from files without running git.
#[tauri::command]
pub async fn home_heads(roots: Vec<String>) -> Result<Vec<git::HomeHead>, String> {
    blocking(move || Ok(git::home_heads(&roots))).await
}

/// What each dropped or picked folder holds (its repository root, superproject, branch, remote), read from files.
#[tauri::command]
pub async fn repo_probe(paths: Vec<String>) -> Result<Vec<git::Probe>, String> {
    blocking(move || Ok(git::repo_probe(&paths))).await
}

#[tauri::command]
pub async fn repo_log(repo: String, limit: u32) -> Result<Vec<git::Commit>, String> {
    blocking(move || git::log(&repo, limit)).await
}

#[tauri::command]
pub async fn commit_detail(repo: String, hash: String) -> Result<git::CommitDetail, String> {
    blocking(move || git::commit_detail(&repo, &hash)).await
}

#[tauri::command]
pub async fn diff_commit(repo: String, hash: String, path: String) -> Result<String, String> {
    blocking(move || git::diff_commit(&repo, &hash, &path)).await
}

#[tauri::command]
pub async fn diff_worktree(repo: String, path: String, staged: bool, untracked: bool, context: Option<u32>) -> Result<String, String> {
    blocking(move || git::diff_worktree(&repo, &path, staged, untracked, context)).await
}

#[tauri::command]
pub async fn lineage(repo: String, sel: String, base: String) -> Result<git::Lineage, String> {
    blocking(move || git::lineage(&repo, &sel, &base)).await
}

#[tauri::command]
pub async fn forecast(repo: String, ours: String, theirs: String) -> Result<git::Forecast, String> {
    blocking(move || git::forecast(&repo, &ours, &theirs)).await
}

// ---------- changes and commits ----------

#[tauri::command]
pub async fn stage(repo: String, paths: Vec<String>) -> Result<(), String> {
    yours(move || git::stage(&repo, &paths)).await
}

#[tauri::command]
pub async fn unstage(repo: String, paths: Vec<String>) -> Result<(), String> {
    yours(move || git::unstage(&repo, &paths)).await
}

#[tauri::command]
pub async fn apply_patch(repo: String, patch: String, reverse: bool) -> Result<(), String> {
    yours(move || git::apply_patch(&repo, &patch, reverse)).await
}

#[tauri::command]
pub async fn commit(repo: String, message: String, amend: bool) -> Result<String, String> {
    yours(move || git::commit(&repo, &message, amend)).await
}

#[tauri::command]
pub async fn reword(repo: String, hash: String, message: String) -> Result<String, String> {
    yours(move || git::reword(&repo, &hash, &message)).await
}

#[tauri::command]
pub async fn undo_commit(repo: String) -> Result<String, String> {
    yours(move || git::undo_commit(&repo)).await
}

#[tauri::command]
pub async fn discard(repo: String, paths: Vec<String>, stash_first: bool) -> Result<Option<String>, String> {
    yours(move || git::discard(&repo, &paths, stash_first)).await
}

#[tauri::command]
pub async fn revert(repo: String, hash: String) -> Result<String, String> {
    yours(move || git::revert(&repo, &hash)).await
}

#[tauri::command]
pub async fn cherry_pick(repo: String, hash: String) -> Result<String, String> {
    yours(move || git::cherry_pick(&repo, &hash)).await
}

#[tauri::command]
pub async fn reset(repo: String, hash: String, mode: String) -> Result<Option<String>, String> {
    yours(move || git::reset(&repo, &hash, &mode)).await
}

// ---------- branches, tags and remotes ----------

#[tauri::command]
pub async fn switch_branch(repo: String, branch: String, submodules: bool) -> Result<(), String> {
    yours(move || git::switch_branch(&repo, &branch, submodules)).await
}

#[tauri::command]
pub async fn create_branch(repo: String, name: String, start: Option<String>) -> Result<(), String> {
    yours(move || git::create_branch(&repo, &name, start.as_deref())).await
}

#[tauri::command]
pub async fn delete_branch(repo: String, name: String, force: bool) -> Result<(), String> {
    yours(move || git::delete_branch(&repo, &name, force)).await
}

#[tauri::command]
pub async fn rename_branch(repo: String, old: String, new: String) -> Result<(), String> {
    yours(move || git::rename_branch(&repo, &old, &new)).await
}

#[tauri::command]
pub async fn delete_remote_branch(repo: String, name: String) -> Result<(), String> {
    yours(move || git::delete_remote_branch(&repo, &name)).await
}

#[tauri::command]
pub async fn create_tag(repo: String, name: String, hash: String, message: Option<String>) -> Result<(), String> {
    yours(move || git::create_tag(&repo, &name, &hash, message.as_deref())).await
}

#[tauri::command]
pub async fn delete_tag(repo: String, name: String) -> Result<(), String> {
    yours(move || git::delete_tag(&repo, &name)).await
}

#[tauri::command]
pub async fn push_tags(repo: String) -> Result<String, String> {
    yours(move || git::push_tags(&repo)).await
}

#[tauri::command]
pub async fn merge(repo: String, branch: String) -> Result<String, String> {
    yours(move || git::merge(&repo, &branch)).await
}

#[tauri::command]
pub async fn rebase(repo: String, onto: String) -> Result<String, String> {
    yours(move || git::rebase(&repo, &onto)).await
}

#[tauri::command]
pub async fn remote_op(repo: String, op: String, opts: RemoteOpts, background: Option<bool>) -> Result<String, String> {
    let run = move || git::remote_op(&repo, &op, &opts);
    // the fetch timer passes background: nyct fetched, not you
    if background == Some(true) { blocking(run).await } else { yours(run).await }
}

#[tauri::command]
pub async fn remotes_list(repo: String) -> Result<Vec<git::Remote>, String> {
    blocking(move || git::remotes_list(&repo)).await
}

#[tauri::command]
pub async fn remote_add(repo: String, name: String, url: String) -> Result<(), String> {
    yours(move || git::remote_add(&repo, &name, &url)).await
}

#[tauri::command]
pub async fn remote_set_url(repo: String, name: String, url: String) -> Result<(), String> {
    yours(move || git::remote_set_url(&repo, &name, &url)).await
}

#[tauri::command]
pub async fn remote_remove(repo: String, name: String) -> Result<(), String> {
    yours(move || git::remote_remove(&repo, &name)).await
}

// ---------- merge, rebase and conflicts ----------

#[tauri::command]
pub async fn resolve(repo: String, path: String, side: String) -> Result<(), String> {
    yours(move || git::resolve(&repo, &path, &side)).await
}

#[tauri::command]
pub async fn conflict_sides(repo: String, path: String) -> Result<(String, String, String), String> {
    blocking(move || git::conflict_sides(&repo, &path)).await
}

#[tauri::command]
pub async fn resolve_with(repo: String, path: String, text: String) -> Result<(), String> {
    yours(move || git::resolve_with(&repo, &path, &text)).await
}

#[tauri::command]
pub async fn op_abort(repo: String) -> Result<(), String> {
    yours(move || git::op_abort(&repo)).await
}

#[tauri::command]
pub async fn op_continue(repo: String) -> Result<(), String> {
    yours(move || git::op_continue(&repo)).await
}

// ---------- stashes ----------

#[tauri::command]
pub async fn stash_push(repo: String, message: String, paths: Vec<String>, untracked: bool) -> Result<String, String> {
    yours(move || git::stash_push(&repo, &message, &paths, untracked)).await
}

#[tauri::command]
pub async fn stash_files(repo: String, hash: String) -> Result<Vec<git::FileStat>, String> {
    blocking(move || git::stash_files(&repo, &hash)).await
}

#[tauri::command]
pub async fn stash_diff(repo: String, hash: String, path: String) -> Result<String, String> {
    blocking(move || git::stash_diff(&repo, &hash, &path)).await
}

#[tauri::command]
pub async fn stash_apply(repo: String, hash: String) -> Result<(), String> {
    yours(move || git::stash_apply(&repo, &hash)).await
}

#[tauri::command]
pub async fn stash_restore(repo: String, hash: String) -> Result<(), String> {
    yours(move || git::stash_restore(&repo, &hash)).await
}

#[tauri::command]
pub async fn stash_drop(repo: String, hash: String) -> Result<(), String> {
    yours(move || git::stash_drop(&repo, &hash)).await
}

#[tauri::command]
pub async fn stash_branch(repo: String, hash: String, name: String) -> Result<(), String> {
    yours(move || git::stash_branch(&repo, &hash, &name)).await
}

// ---------- submodules ----------

#[tauri::command]
pub async fn submodule_list(repo: String) -> Result<Vec<git::Submodule>, String> {
    blocking(move || git::submodule_list(&repo)).await
}

#[tauri::command]
pub async fn submodule_record(repo: String, paths: Vec<String>) -> Result<(), String> {
    yours(move || git::submodule_record(&repo, &paths)).await
}

#[tauri::command]
pub async fn submodule_update(repo: String, paths: Vec<String>) -> Result<(), String> {
    yours(move || git::submodule_update(&repo, &paths)).await
}

// ---------- worktrees ----------

#[tauri::command]
pub async fn worktree_list(repo: String, base: Option<String>) -> Result<Vec<git::WorktreeInfo>, String> {
    blocking(move || git::worktree_list(&repo, base.as_deref())).await
}

#[tauri::command]
pub async fn worktree_add(repo: String, path: String, mode: String, target: String, start: Option<String>) -> Result<String, String> {
    yours(move || git::worktree_add(&repo, &path, &mode, &target, start.as_deref())).await
}

#[tauri::command]
pub async fn worktree_remove(repo: String, path: String, stash_first: bool) -> Result<Option<String>, String> {
    yours(move || git::worktree_remove(&repo, &path, stash_first)).await
}

#[tauri::command]
pub async fn worktree_lock(repo: String, path: String, reason: String) -> Result<(), String> {
    yours(move || git::worktree_lock(&repo, &path, &reason)).await
}

#[tauri::command]
pub async fn worktree_unlock(repo: String, path: String) -> Result<(), String> {
    yours(move || git::worktree_unlock(&repo, &path)).await
}

#[tauri::command]
pub async fn worktree_prune(repo: String) -> Result<(), String> {
    yours(move || git::worktree_prune(&repo)).await
}

#[tauri::command]
pub async fn worktree_repair(repo: String, path: String) -> Result<(), String> {
    yours(move || git::worktree_repair(&repo, &path)).await
}

// ---------- identity and repository settings ----------

#[tauri::command]
pub async fn identity_get(repo: Option<String>) -> Result<git::Identity, String> {
    blocking(move || git::identity_get(repo.as_deref())).await
}

#[tauri::command]
pub async fn identity_set(repo: Option<String>, name: String, email: String, sign: bool) -> Result<(), String> {
    yours(move || git::identity_set(repo.as_deref(), &name, &email, sign)).await
}

#[tauri::command]
pub async fn identity_unset_repo(repo: String) -> Result<(), String> {
    yours(move || git::identity_unset_repo(&repo)).await
}

#[tauri::command]
pub async fn ignore_read(repo: String) -> Result<String, String> {
    blocking(move || git::ignore_read(&repo)).await
}

#[tauri::command]
pub async fn ignore_write(repo: String, text: String) -> Result<(), String> {
    yours(move || git::ignore_write(&repo, &text)).await
}

#[tauri::command]
pub async fn ignore_add(repo: String, pattern: String) -> Result<(), String> {
    yours(move || git::ignore_add(&repo, &pattern)).await
}
