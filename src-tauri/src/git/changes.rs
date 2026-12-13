//! The index and commits: stage, picked-line patches, commit, reword, undo, discard, revert, cherry-pick, reset.
//! History edits refuse to rewrite commits a remote already has.

use std::collections::HashMap;
use std::path::Path;

use super::stash::push_raw;
use super::{current_branch, has_head, no_dash, refuse_during_op, rev, run, run_code, run_env, run_stdin, upstream, GitResult};

pub fn stage(repo: &str, paths: &[String]) -> GitResult<()> {
    run(repo, &super::args_with(&["add", "--"], paths)).map(|_| ())
}

pub fn unstage(repo: &str, paths: &[String]) -> GitResult<()> {
    let head: &[&str] = if has_head(repo) { &["restore", "--staged", "--"] } else { &["rm", "--cached", "-q", "--"] };
    run(repo, &super::args_with(head, paths)).map(|_| ())
}

/// Applies a patch of picked lines to the index; `reverse` takes it out.
pub fn apply_cached(repo: &str, patch: &str, reverse: bool) -> GitResult<()> {
    let mut a = vec!["apply", "--cached", "--recount", "--whitespace=nowarn"];
    if reverse {
        a.push("--reverse")
    }
    a.push("-");
    run_stdin(repo, &a, patch).map(|_| ())
}

/// The command's name for apply_cached.
pub fn apply_patch(repo: &str, patch: &str, reverse: bool) -> GitResult<()> {
    apply_cached(repo, patch, reverse)
}

pub fn commit(repo: &str, message: &str, amend: bool) -> GitResult<String> {
    let mut a = vec!["commit", "--cleanup=strip", "-F", "-"];
    if amend {
        a.push("--amend")
    }
    run_stdin(repo, &a, message)?;
    head_hash(repo)
}

fn head_hash(repo: &str) -> GitResult<String> {
    Ok(run(repo, &["rev-parse", "HEAD"])?.trim().to_string())
}

/// Whether a remote already has `hash`: Some(the remote branch) when the upstream, or failing that any
/// remote-tracking branch, contains it.
fn pushed_to(repo: &str, hash: &str) -> GitResult<Option<String>> {
    if let Some(up) = upstream(repo) {
        let (code, _) = run_code(repo, &["merge-base", "--is-ancestor", hash, "@{u}"])?;
        if code == 0 {
            return Ok(Some(up));
        }
    }
    let out = run(repo, &["for-each-ref", "--contains", hash, "--format=%(refname:short)", "refs/remotes"])?;
    Ok(out.lines().map(str::trim).find(|l| !l.is_empty() && !l.ends_with("/HEAD")).map(String::from))
}

/// A new message for a commit not pushed yet. HEAD is amended (`commit --amend --only`, the index left out). An older
/// commit and the commits after it are written again with `commit-tree` (same trees, authors and dates, new
/// messages only for the target), then the branch moves with `update-ref`: the trees do not change, so the index and
/// working tree are left exactly as they are. Returns HEAD's new hash.
pub fn reword(repo: &str, hash: &str, message: &str) -> GitResult<String> {
    no_dash("commit", hash)?;
    if message.trim().is_empty() {
        return Err("Write a commit message first.".into());
    }
    refuse_during_op(repo, "reword a commit")?;
    let target = rev(repo, &format!("{hash}^{{commit}}")).ok_or_else(|| format!("{hash} is not a commit"))?;
    let head = rev(repo, "HEAD").ok_or("There is no commit to reword yet.")?;
    let (code, _) = run_code(repo, &["merge-base", "--is-ancestor", &target, "HEAD"])?;
    if code != 0 {
        return Err("That commit is not on the current branch, so nyct cannot reword it from here.".into());
    }
    if let Some(remote) = pushed_to(repo, &target)? {
        return Err(format!("This commit is already on {remote}, so rewording it would rewrite shared history."));
    }
    if target == head {
        run_stdin(repo, &["commit", "--amend", "--only", "--cleanup=strip", "-F", "-"], message)?;
        return head_hash(repo);
    }
    let message = run_stdin(repo, &["stripspace", "--strip-comments"], message)?;
    let later = run(repo, &["rev-list", "--reverse", "--topo-order", "--ancestry-path", &format!("{target}..HEAD")])?;
    let mut moved: HashMap<String, String> = HashMap::new();
    for old in std::iter::once(target.as_str()).chain(later.lines().map(str::trim).filter(|l| !l.is_empty())) {
        let c = read_commit(repo, old)?;
        let parents: Vec<String> = c.parents.iter().map(|p| moved.get(p).cloned().unwrap_or_else(|| p.clone())).collect();
        let mut a = vec!["commit-tree", c.tree.as_str()];
        for p in &parents {
            a.push("-p");
            a.push(p);
        }
        a.extend(["-F", "-"]);
        let text = if old == target { message.as_str() } else { c.message.as_str() };
        let env = [("GIT_AUTHOR_NAME", c.author_name.as_str()), ("GIT_AUTHOR_EMAIL", c.author_email.as_str()), ("GIT_AUTHOR_DATE", c.author_date.as_str())];
        let new = run_env(repo, &a, text, &env)?.trim().to_string();
        moved.insert(old.to_string(), new);
    }
    let new_head = moved.get(&head).cloned().ok_or("Could not reword: HEAD was not rewritten.")?;
    let note = format!("nyct: reword {}", &target[..target.len().min(7)]);
    match current_branch(repo) {
        Some(b) => run(repo, &["update-ref", "-m", &note, &format!("refs/heads/{b}"), &new_head, &head])?,
        None => run(repo, &["update-ref", "--no-deref", "-m", &note, "HEAD", &new_head, &head])?,
    };
    Ok(new_head)
}

struct RawCommit {
    tree: String,
    parents: Vec<String>,
    author_name: String,
    author_email: String,
    /// git's raw date, `<unix seconds> <+zone>`
    author_date: String,
    message: String,
}

/// A commit object as `git cat-file commit` prints it: headers, a blank line, the message as written.
fn read_commit(repo: &str, hash: &str) -> GitResult<RawCommit> {
    let raw = run(repo, &["cat-file", "commit", hash])?;
    let (headers, message) = raw.split_once("\n\n").unwrap_or((raw.as_str(), ""));
    let mut c = RawCommit { tree: String::new(), parents: vec![], author_name: String::new(), author_email: String::new(), author_date: String::new(), message: message.to_string() };
    for h in headers.lines() {
        if let Some(t) = h.strip_prefix("tree ") {
            c.tree = t.trim().into();
        } else if let Some(p) = h.strip_prefix("parent ") {
            c.parents.push(p.trim().into());
        } else if let Some(a) = h.strip_prefix("author ") {
            // Name <email> 1700000000 +0100
            if let (Some(lt), Some(gt)) = (a.find('<'), a.rfind('>')) {
                c.author_name = a[..lt].trim().into();
                c.author_email = a[lt + 1..gt].into();
                c.author_date = a[gt + 1..].trim().into();
            }
        }
    }
    if c.tree.is_empty() || c.author_date.is_empty() {
        return Err(format!("Could not read commit {hash}."));
    }
    Ok(c)
}

pub fn undo_commit(repo: &str) -> GitResult<String> {
    refuse_during_op(repo, "undo a commit")?;
    if rev(repo, "HEAD").is_none() {
        return Err("There is no commit to undo yet.".into());
    }
    if rev(repo, "HEAD^").is_none() {
        return Err("This is the first commit in the repository, so there is no earlier commit to go back to.".into());
    }
    if let Some(up) = upstream(repo) {
        let (code, _) = run_code(repo, &["merge-base", "--is-ancestor", "HEAD", "@{u}"])?;
        if code == 0 {
            return Err(format!("This commit is already on {up}, so undoing it here would rewrite shared history. Use Revert instead."));
        }
    }
    let message = run(repo, &["log", "-1", "--format=%B", "HEAD"])?.trim_end().to_string();
    run(repo, &["reset", "--soft", "HEAD~1"])?;
    Ok(message)
}

fn truncate(s: &str, max: usize) -> String {
    if s.chars().count() <= max {
        return s.to_string();
    }
    let mut t: String = s.chars().take(max - 1).collect();
    t.push('…');
    t
}

/// Takes the files' changes out of the working tree and the index. With `stash_first` they are saved as a stash
/// first (so Discard can be undone) and that stash's hash comes back; without, staged and unstaged edits go back to
/// HEAD and new files are deleted.
pub fn discard(repo: &str, paths: &[String], stash_first: bool) -> GitResult<Option<String>> {
    if paths.is_empty() {
        return Err("Choose at least one file to discard.".into());
    }
    if stash_first {
        let names = paths
            .iter()
            .map(|p| Path::new(p).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| p.clone()))
            .collect::<Vec<_>>()
            .join(", ");
        let message = format!("nyct: discarded {}", truncate(&names, 120));
        let saved = push_raw(repo, &message, paths, true)?.ok_or_else(|| "Those files have no changes to discard.".to_string())?;
        return Ok(Some(saved));
    }
    let (_, changes) = super::status(repo)?;
    let mut untracked: Vec<String> = vec![];
    let mut tracked: Vec<String> = vec![];
    for c in changes.iter().filter(|c| paths.contains(&c.path)) {
        if c.kind == "untracked" {
            untracked.push(c.path.clone());
        } else {
            tracked.push(c.path.clone());
            // a staged rename: its old path comes back too
            if let Some(o) = &c.orig {
                tracked.push(o.clone());
            }
        }
    }
    if tracked.is_empty() && untracked.is_empty() {
        return Err("Those files have no changes to discard.".into());
    }
    if !tracked.is_empty() {
        if has_head(repo) {
            run(repo, &super::args_with(&["restore", "--source=HEAD", "--staged", "--worktree", "--"], &tracked))?;
        } else {
            // nothing committed yet: every tracked file is new
            run(repo, &super::args_with(&["rm", "-f", "-q", "--"], &tracked))?;
        }
    }
    if !untracked.is_empty() {
        run(repo, &super::args_with(&["clean", "-f", "-q", "--"], &untracked))?;
    }
    Ok(None)
}

fn parent_count(repo: &str, hash: &str) -> GitResult<usize> {
    let out = run(repo, &["rev-list", "--parents", "-n1", hash, "--"])?;
    Ok(out.split_whitespace().count().saturating_sub(1))
}

pub fn revert(repo: &str, hash: &str) -> GitResult<String> {
    no_dash("commit", hash)?;
    if parent_count(repo, hash)? > 1 {
        return Err("nyct cannot revert a merge commit yet.".into());
    }
    run(repo, &["revert", "--no-edit", hash])?;
    head_hash(repo)
}

pub fn cherry_pick(repo: &str, hash: &str) -> GitResult<String> {
    no_dash("commit", hash)?;
    if parent_count(repo, hash)? > 1 {
        return Err("nyct cannot cherry-pick a merge commit yet.".into());
    }
    run(repo, &["cherry-pick", hash])?;
    head_hash(repo)
}

/// Moves the current branch to `hash`. A hard reset first stashes uncommitted work and returns that stash's hash, so
/// nothing is lost.
pub fn reset(repo: &str, hash: &str, mode: &str) -> GitResult<Option<String>> {
    no_dash("commit", hash)?;
    let flag = match mode {
        "soft" => "--soft",
        "mixed" => "--mixed",
        "hard" => "--hard",
        _ => return Err(format!("unknown reset mode {mode}")),
    };
    refuse_during_op(repo, "reset")?;
    let target = rev(repo, &format!("{hash}^{{commit}}")).ok_or_else(|| format!("{hash} is not a commit"))?;
    let mut saved = None;
    if mode == "hard" {
        let dirty = !run(repo, &["--no-optional-locks", "status", "--porcelain", "--untracked-files=all"])?.trim().is_empty();
        if dirty {
            let short = &target[..target.len().min(7)];
            saved = Some(
                push_raw(repo, &format!("nyct: before reset to {short}"), &[], true)?.ok_or("Could not save your changes before the reset, so nothing was reset.")?,
            );
        }
    }
    run(repo, &["reset", flag, &target])?;
    Ok(saved)
}
