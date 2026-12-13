//! Worktrees: every checkout of the repository with its branch, files not committed, upstream and the commits not on
//! the base branch; adding one, removing it (stashing its files first or not), locking, pruning and repairing.

use std::path::Path;

use serde::Serialize;

use super::{abs_path, no_dash, run, stash_push, valid_branch, GitResult};

// xy: porcelain v1 status letters ("??", " M", "A ", "R "), path: relative to the worktree
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct WorktreeFile {
    pub xy: String,
    pub path: String,
}

// time: unix seconds; hash: full
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct WorktreeCommit {
    pub hash: String,
    pub author: String,
    pub time: u64,
    pub subject: String,
}

// path: absolute, as `git worktree list` prints it; main: the first in the list; current: the worktree `repo` is;
// head: None when unborn; branch: None when detached; tag: detached on a tag; locked: Some("") when locked without a
// reason; prunable: git's reason when the folder is gone (files then empty, last None); files: at most 500;
// on_remote: upstream set, or the branch is under refs/remotes; not_on_base: newest first, at most 100
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct WorktreeInfo {
    pub path: String,
    pub main: bool,
    pub current: bool,
    pub head: Option<String>,
    pub branch: Option<String>,
    pub tag: Option<String>,
    pub locked: Option<String>,
    pub prunable: Option<String>,
    pub files: Vec<WorktreeFile>,
    pub upstream: Option<String>,
    pub ahead: u32,
    pub behind: u32,
    pub on_remote: bool,
    pub last: Option<WorktreeCommit>,
    pub not_on_base: Vec<WorktreeCommit>,
}

const MAX_FILES: usize = 500;
const MAX_NOT_ON_BASE: &str = "--max-count=100";
const LOG_FORMAT: &str = "--format=%H%x1f%an%x1f%at%x1f%s%x1e";

/// One block of `git worktree list --porcelain`.
#[derive(Default)]
struct Entry {
    path: String,
    head: Option<String>,
    branch: Option<String>,
    bare: bool,
    locked: Option<String>,
    prunable: Option<String>,
}

fn entries(repo: &str) -> GitResult<Vec<Entry>> {
    let out = run(repo, &["worktree", "list", "--porcelain"])?;
    let mut v: Vec<Entry> = vec![];
    for l in out.lines() {
        if let Some(p) = l.strip_prefix("worktree ") {
            v.push(Entry { path: p.into(), ..Default::default() });
            continue;
        }
        let Some(e) = v.last_mut() else { continue };
        // `locked` and `prunable` come with or without a reason; `detached` needs nothing, branch stays None
        let (key, value) = l.split_once(' ').unwrap_or((l, ""));
        match key {
            // an unborn branch shows as all zeros
            "HEAD" if value.bytes().any(|b| b != b'0') => e.head = Some(value.into()),
            "branch" => e.branch = Some(value.strip_prefix("refs/heads/").unwrap_or(value).into()),
            "bare" => e.bare = true,
            "locked" => e.locked = Some(value.into()),
            "prunable" => e.prunable = Some(value.into()),
            _ => {}
        }
    }
    Ok(v)
}

/// Same folder, through symlinks (/tmp and /private/tmp on macOS); a folder that is gone compares as written.
fn same_path(a: &str, b: &str) -> bool {
    match (std::fs::canonicalize(a), std::fs::canonicalize(b)) {
        (Ok(x), Ok(y)) => x == y,
        _ => Path::new(a) == Path::new(b),
    }
}

fn folder_name(path: &str) -> String {
    Path::new(path).file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| path.to_string())
}

/// What a worktree's own `git status` says: its files and how its branch stands against the upstream.
#[derive(Default)]
struct Inside {
    files: Vec<WorktreeFile>,
    upstream: Option<String>,
    upstream_gone: bool,
    ahead: u32,
    behind: u32,
}

fn inside(dir: &str) -> GitResult<Inside> {
    // -z keeps paths unquoted; --branch adds the `## ` line with the upstream
    let out = run(dir, &["--no-optional-locks", "status", "--porcelain=v1", "--branch", "-uall", "-z"])?;
    let mut i = Inside::default();
    let mut it = out.split('\0');
    while let Some(e) = it.next() {
        if let Some(h) = e.strip_prefix("## ") {
            branch_line(h, &mut i);
            continue;
        }
        // `XY path`; never trim, X is a space for a change that is not staged
        let (Some(xy), Some(path)) = (e.get(..2), e.get(3..)) else { continue };
        // a rename or copy is followed by the path it came from
        if xy.chars().any(|c| c == 'R' || c == 'C') {
            it.next();
        }
        if i.files.len() < MAX_FILES && !path.is_empty() {
            i.files.push(WorktreeFile { xy: xy.into(), path: path.into() });
        }
    }
    Ok(i)
}

/// `main...origin/main [ahead 1, behind 2]`, `HEAD (no branch)`, `No commits yet on main`, `x...origin/x [gone]`.
fn branch_line(h: &str, i: &mut Inside) {
    let (name, track) = match h.rfind(" [") {
        Some(p) if h.ends_with(']') => (&h[..p], &h[p + 2..h.len() - 1]),
        _ => (h, ""),
    };
    // a branch name cannot hold "..", so the first "..." splits branch from upstream
    if let Some((_, up)) = name.split_once("...") {
        i.upstream = Some(up.into());
    }
    for t in track.split(", ") {
        if let Some(n) = t.strip_prefix("ahead ") {
            i.ahead = n.parse().unwrap_or(0)
        } else if let Some(n) = t.strip_prefix("behind ") {
            i.behind = n.parse().unwrap_or(0)
        } else if t == "gone" {
            i.upstream_gone = true
        }
    }
}

/// `git log` with `args` (a range or `-1 <hash>`); empty when git can't read it.
fn commits(repo: &str, args: &[&str]) -> Vec<WorktreeCommit> {
    let mut a = vec!["log", LOG_FORMAT];
    a.extend_from_slice(args);
    run(repo, &a)
        .unwrap_or_default()
        .split('\x1e')
        .filter_map(|r| {
            let f: Vec<&str> = r.trim_start_matches('\n').splitn(4, '\x1f').collect();
            if f.len() < 4 {
                return None;
            }
            Some(WorktreeCommit { hash: f[0].into(), author: f[1].into(), time: f[2].parse().unwrap_or(0), subject: f[3].into() })
        })
        .collect()
}

fn exact_tag(repo: &str, hash: &str) -> Option<String> {
    run(repo, &["describe", "--tags", "--exact-match", hash]).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

/// Every worktree in git's order, the main one first. Commits are read in `repo`: all worktrees share its objects.
pub fn worktree_list(repo: &str, base: Option<&str>) -> GitResult<Vec<WorktreeInfo>> {
    let list = entries(repo)?;
    let remote_refs: Vec<String> =
        run(repo, &["for-each-ref", "--format=%(refname)", "refs/remotes"]).unwrap_or_default().lines().map(String::from).collect();
    // a base that looks like an option would be read as one
    let base = base.filter(|b| !b.is_empty() && !b.starts_with('-'));
    let mut v = vec![];
    for (n, e) in list.into_iter().enumerate() {
        if e.bare {
            continue;
        }
        let gone = e.prunable.is_some() || !Path::new(&e.path).exists();
        let mut w = WorktreeInfo {
            path: e.path.clone(),
            main: n == 0,
            current: same_path(&e.path, repo),
            head: e.head,
            branch: e.branch,
            tag: None,
            locked: e.locked,
            prunable: e.prunable,
            files: vec![],
            upstream: None,
            ahead: 0,
            behind: 0,
            on_remote: false,
            last: None,
            not_on_base: vec![],
        };
        if let (None, Some(h)) = (&w.branch, &w.head) {
            w.tag = exact_tag(repo, h);
        }
        let mut upstream_gone = false;
        if !gone {
            // one worktree that git cannot read leaves its own fields empty, never the whole list
            if let Ok(i) = inside(&e.path) {
                w.files = i.files;
                w.upstream = i.upstream;
                w.ahead = i.ahead;
                w.behind = i.behind;
                upstream_gone = i.upstream_gone;
            }
            if let Some(h) = &w.head {
                w.last = commits(repo, &["-1", h.as_str()]).into_iter().next();
                if let Some(b) = base {
                    let range = format!("{b}..{h}");
                    w.not_on_base = commits(repo, &[MAX_NOT_ON_BASE, range.as_str()]);
                }
            }
        }
        // pushed without -u still counts; an upstream deleted on the remote does not
        let pushed = w.branch.as_deref().is_some_and(|b| {
            remote_refs.iter().any(|r| r.strip_prefix("refs/remotes/").and_then(|s| s.split_once('/')).is_some_and(|(_, rb)| rb == b))
        });
        w.on_remote = (w.upstream.is_some() && !upstream_gone) || pushed;
        v.push(w);
    }
    Ok(v)
}

/// `mode` is "branch" (an existing local branch), "new" (a new branch `target` from `start`, HEAD when None) or
/// "detach" (a tag or commit). Returns the new worktree's absolute path.
pub fn worktree_add(repo: &str, path: &str, mode: &str, target: &str, start: Option<&str>) -> GitResult<String> {
    if path.trim().is_empty() {
        return Err("Choose a folder for the worktree.".into());
    }
    let dir = abs_path(repo, path);
    // symlink_metadata also sees a link that points nowhere, which git would refuse too
    if dir.symlink_metadata().is_ok() {
        return Err(format!("{path} already exists. Pick another folder."));
    }
    let target = target.trim();
    if target.is_empty() {
        return Err("Choose a branch, tag or commit.".into());
    }
    let dir_s = dir.to_string_lossy().into_owned();
    match mode {
        "branch" => {
            no_dash("branch name", target)?;
            run(repo, &["worktree", "add", &dir_s, target])?;
        }
        "new" => {
            valid_branch(repo, target)?;
            let start = start.map(str::trim).filter(|s| !s.is_empty()).unwrap_or("HEAD");
            no_dash("start point", start)?;
            run(repo, &["worktree", "add", "-b", target, &dir_s, start])?;
        }
        "detach" => {
            no_dash("tag or commit", target)?;
            run(repo, &["worktree", "add", "--detach", &dir_s, target])?;
        }
        _ => return Err(format!("{mode} is not a way to add a worktree")),
    }
    Ok(dir_s)
}

/// Removes a worktree's folder and git's record of it; the branch stays. Files not committed are stashed first
/// (returns the stash's hash) or thrown away with --force.
pub fn worktree_remove(repo: &str, path: &str, stash_first: bool) -> GitResult<Option<String>> {
    let name = folder_name(path);
    if same_path(path, repo) {
        return Err(format!("{name} is open in this window. Open another worktree to remove it."));
    }
    if let Some(e) = entries(repo)?.into_iter().find(|e| same_path(&e.path, path)) {
        match e.locked.as_deref() {
            Some("") => return Err(format!("{name} is locked. Unlock it first.")),
            Some(reason) => return Err(format!("{name} is locked: {reason}. Unlock it first.")),
            None => {}
        }
    }
    // a folder that is gone has nothing left to keep; git drops the record
    let dirty = Path::new(path).exists() && !run(path, &["--no-optional-locks", "status", "--porcelain=v1"])?.trim().is_empty();
    if !dirty {
        run(repo, &["worktree", "remove", path])?;
        return Ok(None);
    }
    if !stash_first {
        run(repo, &["worktree", "remove", "--force", path])?;
        return Ok(None);
    }
    let hash = stash_push(path, &format!("nyct: removed worktree {name}"), &[], true)?;
    // refs/stash is shared by every worktree, so the files stay under Stashes even when the removal fails
    run(repo, &["worktree", "remove", path]).map_err(|e| format!("{e}\nIts files were stashed first: they are under Stashes."))?;
    Ok(Some(hash))
}

/// An empty reason locks without one.
pub fn worktree_lock(repo: &str, path: &str, reason: &str) -> GitResult<()> {
    let reason = reason.trim();
    if reason.is_empty() {
        run(repo, &["worktree", "lock", path]).map(|_| ())
    } else {
        run(repo, &["worktree", "lock", "--reason", reason, path]).map(|_| ())
    }
}

pub fn worktree_unlock(repo: &str, path: &str) -> GitResult<()> {
    run(repo, &["worktree", "unlock", path]).map(|_| ())
}

/// Drops the records of worktrees whose folders are gone (locked ones stay).
pub fn worktree_prune(repo: &str) -> GitResult<()> {
    run(repo, &["worktree", "prune"]).map(|_| ())
}

/// `path` is the folder's new location, after it was moved by hand.
pub fn worktree_repair(repo: &str, path: &str) -> GitResult<()> {
    run(repo, &["worktree", "repair", path]).map(|_| ())
}
