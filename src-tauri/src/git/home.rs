//! What Home shows for each recently opened repository: the branch, a detached HEAD, a merge or rebase under way,
//! and whether it has submodules. Read from files in the git dir, so no git process runs and nothing is logged.

use std::fs;
use std::path::{Path, PathBuf};

use serde::Serialize;

/// What Home shows for one repository, read from files in its git dir: no git process runs.
// root: echoed back as given; exists: root is a folder and its git dir resolves; branch: the branch HEAD names, also
// when it is unborn; detached: the first 7 characters of the hash HEAD holds; op: "merge" or "rebase" (rebase wins);
// submodules: <root>/.gitmodules exists
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct HomeHead {
    pub root: String,
    pub exists: bool,
    pub branch: Option<String>,
    pub detached: Option<String>,
    pub op: Option<String>,
    pub submodules: bool,
}

/// One entry per root, in the order given. A root that is gone or not a repository comes back with `exists: false`.
pub fn home_heads(roots: &[String]) -> Vec<HomeHead> {
    roots.iter().map(|r| home_head(r)).collect()
}

fn home_head(root: &str) -> HomeHead {
    let missing = HomeHead { root: root.to_string(), exists: false, branch: None, detached: None, op: None, submodules: false };
    let path = Path::new(root);
    if !path.is_dir() {
        return missing;
    }
    let Some(git_dir) = git_dir(path) else { return missing };
    let Ok(head) = fs::read_to_string(git_dir.join("HEAD")) else { return missing };
    let head = head.trim();
    let (branch, detached) = match head.strip_prefix("ref:") {
        // an unborn branch still names itself here
        Some(r) => (r.trim().strip_prefix("refs/heads/").map(String::from), None),
        None if head.len() >= 7 && head.chars().all(|c| c.is_ascii_hexdigit()) => (None, Some(head[..7].to_string())),
        None => (None, None),
    };
    let op = if git_dir.join("rebase-merge").is_dir() || git_dir.join("rebase-apply").is_dir() {
        Some("rebase".to_string())
    } else if git_dir.join("MERGE_HEAD").is_file() {
        Some("merge".to_string())
    } else {
        None
    };
    HomeHead { root: root.to_string(), exists: true, branch, detached, op, submodules: path.join(".gitmodules").exists() }
}

/// `<root>/.git` when it is a folder; the path in it when it is a `gitdir: <path>` file (a submodule or a linked
/// worktree), taken relative to the root when it is not absolute.
fn git_dir(root: &Path) -> Option<PathBuf> {
    let dot_git = root.join(".git");
    if dot_git.is_dir() {
        return Some(dot_git);
    }
    let text = fs::read_to_string(&dot_git).ok()?;
    let target = text.trim().strip_prefix("gitdir:")?.trim();
    if target.is_empty() {
        return None;
    }
    let p = Path::new(target);
    let dir = if p.is_absolute() { p.to_path_buf() } else { root.join(p) };
    dir.is_dir().then_some(dir)
}
