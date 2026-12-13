//! Branches and tags: switch, create, delete, rename, merge and rebase.

use super::{current_branch, no_dash, refuse_during_op, run, run_text, valid_branch, GitResult};

/// Switches branch; with `submodules`, then checks out each submodule's recorded commit
/// (`git submodule update --init --recursive`), as Settings > Submodules > Update on switch asks.
pub fn switch_branch(repo: &str, branch: &str, submodules: bool) -> GitResult<()> {
    no_dash("branch", branch)?;
    run(repo, &["switch", branch])?;
    if submodules {
        run_text(repo, &["submodule", "update", "--init", "--recursive"])
            .map_err(|e| format!("Switched to {branch}, but the submodules could not be updated: {e}"))?;
    }
    Ok(())
}

pub fn create_branch(repo: &str, name: &str, start: Option<&str>) -> GitResult<()> {
    valid_branch(repo, name)?;
    let mut a = vec!["switch", "-c", name];
    if let Some(s) = start.filter(|s| !s.is_empty()) {
        no_dash("start point", s)?;
        a.push(s);
    }
    run(repo, &a).map(|_| ())
}

pub fn delete_branch(repo: &str, name: &str, force: bool) -> GitResult<()> {
    no_dash("branch name", name)?;
    if current_branch(repo).as_deref() == Some(name) {
        return Err(format!("{name} is the current branch. Switch to another branch before deleting it."));
    }
    let flag = if force { "-D" } else { "-d" };
    run(repo, &["branch", flag, "--", name]).map(|_| ()).map_err(|e| if !force && e.contains("not fully merged") { format!("UNMERGED: {e}") } else { e })
}

pub fn rename_branch(repo: &str, old: &str, new: &str) -> GitResult<()> {
    no_dash("branch name", old)?;
    valid_branch(repo, new)?;
    run(repo, &["branch", "-m", old, new]).map(|_| ())
}

pub fn create_tag(repo: &str, name: &str, hash: &str, message: Option<&str>) -> GitResult<()> {
    let ok = !name.starts_with('-') && run(repo, &["check-ref-format", &format!("refs/tags/{name}")]).is_ok();
    if !ok {
        return Err(format!("{name} is not a valid tag name"));
    }
    no_dash("commit", hash)?;
    match message.filter(|m| !m.trim().is_empty()) {
        Some(m) => run(repo, &["tag", "-a", "-m", m, name, hash]),
        None => run(repo, &["tag", name, hash]),
    }
    .map(|_| ())
}

pub fn delete_tag(repo: &str, name: &str) -> GitResult<()> {
    no_dash("tag name", name)?;
    run(repo, &["tag", "-d", name]).map(|_| ())
}

pub fn merge(repo: &str, branch: &str) -> GitResult<String> {
    no_dash("branch", branch)?;
    run(repo, &["merge", "--no-edit", branch])
}

pub fn rebase(repo: &str, onto: &str) -> GitResult<String> {
    no_dash("branch", onto)?;
    refuse_during_op(repo, "rebase")?;
    run_text(repo, &["rebase", onto])
}
