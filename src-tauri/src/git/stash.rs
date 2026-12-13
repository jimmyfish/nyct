//! Stashes: save, list their files and diffs (the untracked part included), apply, restore, drop, and branch.

use super::history::parse_numstat;
use super::repo::stashes;
use super::{rev, run, valid_branch, FileStat, GitResult};

/// `git stash push`; the new stash's hash, or None when there was nothing to save.
pub(super) fn push_raw(repo: &str, message: &str, paths: &[String], untracked: bool) -> GitResult<Option<String>> {
    let before = rev(repo, "refs/stash");
    let mut a = vec!["stash", "push"];
    if untracked {
        a.push("--include-untracked")
    }
    if !message.trim().is_empty() {
        a.extend(["-m", message]);
    }
    if !paths.is_empty() {
        a.push("--");
        a.extend(paths.iter().map(String::as_str));
    }
    run(repo, &a)?;
    let after = rev(repo, "stash@{0}");
    Ok(if after.is_some() && after != before { after } else { None })
}

/// Saves changes as a stash (paths empty = everything; `untracked` takes new files too). Returns its hash.
pub fn stash_push(repo: &str, message: &str, paths: &[String], untracked: bool) -> GitResult<String> {
    push_raw(repo, message, paths, untracked)?.ok_or_else(|| "There are no changes to stash.".to_string())
}

fn stash_ref(repo: &str, hash: &str) -> GitResult<String> {
    stashes(repo)
        .into_iter()
        .find(|s| s.hash == hash || (hash.len() >= 7 && s.hash.starts_with(hash)))
        .map(|s| s.name)
        .ok_or_else(|| "That stash no longer exists.".to_string())
}

/// The stash's untracked files live in its third parent, a commit with no parent of its own.
fn untracked_part(repo: &str, hash: &str) -> Option<String> {
    rev(repo, &format!("{hash}^3"))
}

/// The stash's files: tracked changes against the commit it was made on, then the untracked files.
pub fn stash_files(repo: &str, hash: &str) -> GitResult<Vec<FileStat>> {
    stash_ref(repo, hash)?;
    let mut files = parse_numstat(&run(repo, &["diff", "--numstat", "-M", &format!("{hash}^1"), hash])?);
    if let Some(u) = untracked_part(repo, hash) {
        files.extend(parse_numstat(&run(repo, &["diff-tree", "-r", "--root", "--numstat", "--no-commit-id", &u])?));
    }
    Ok(files)
}

pub fn stash_diff(repo: &str, hash: &str, path: &str) -> GitResult<String> {
    stash_ref(repo, hash)?;
    let tracked = run(repo, &["diff", "-M", &format!("{hash}^1"), hash, "--", path])?;
    if !tracked.trim().is_empty() {
        return Ok(tracked);
    }
    match untracked_part(repo, hash) {
        Some(u) => run(repo, &["diff-tree", "-p", "-r", "--root", "--no-commit-id", &u, "--", path]),
        None => Ok(tracked),
    }
}

fn stash_bring_back(repo: &str, hash: &str, verb: &str) -> GitResult<()> {
    let name = stash_ref(repo, hash)?;
    match run(repo, &["stash", verb, "--index", &name]) {
        Ok(_) => Ok(()),
        Err(e) if e.to_lowercase().contains("without --index") || e.contains("Conflicts in index") => run(repo, &["stash", verb, &name]).map(|_| ()),
        Err(e) => Err(e),
    }
}

/// Pops the stash. On a conflict git keeps the entry, and its text comes back.
pub fn stash_restore(repo: &str, hash: &str) -> GitResult<()> {
    stash_bring_back(repo, hash, "pop")
}

pub fn stash_apply(repo: &str, hash: &str) -> GitResult<()> {
    stash_bring_back(repo, hash, "apply")
}

pub fn stash_drop(repo: &str, hash: &str) -> GitResult<()> {
    let name = stash_ref(repo, hash)?;
    run(repo, &["stash", "drop", &name]).map(|_| ())
}

/// A new branch at the commit the stash was made on, with the stash applied there; git drops the stash when it
/// applies cleanly.
pub fn stash_branch(repo: &str, hash: &str, name: &str) -> GitResult<()> {
    valid_branch(repo, name)?;
    let r = stash_ref(repo, hash)?;
    run(repo, &["stash", "branch", name, &r]).map(|_| ())
}
