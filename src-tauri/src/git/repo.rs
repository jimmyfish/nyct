//! Opening a repository and the snapshot every pane reads: HEAD, changes, refs, stashes, worktrees and the
//! operation in progress.

use std::path::{Path, PathBuf};

use serde::Serialize;

use super::{run, GitResult};

#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct RepoInfo {
    pub root: String,
    pub name: String,
}

pub fn open(path: &str) -> GitResult<RepoInfo> {
    let root = run(path, &["rev-parse", "--show-toplevel"])?.trim().to_string();
    let name = Path::new(&root).file_name().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| root.clone());
    Ok(RepoInfo { root, name })
}

#[derive(Serialize, Default, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Head {
    pub branch: Option<String>,
    pub hash: Option<String>,
    pub upstream: Option<String>,
    pub ahead: u32,
    pub behind: u32,
    pub unborn: bool,
}

// kind: local | remote | tag
#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Ref {
    pub name: String,
    pub kind: String,
    pub hash: String,
    pub upstream: Option<String>,
    pub track: String,
}

// time: unix seconds
#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Stash {
    pub name: String,
    pub subject: String,
    pub hash: String,
    pub time: u64,
}

#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Worktree {
    pub path: String,
    pub branch: Option<String>,
}

// kind: tracked | untracked | conflict
#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Change {
    pub path: String,
    pub orig: Option<String>,
    pub x: String,
    pub y: String,
    pub kind: String,
}

// op: "merge" | "rebase" | "cherry-pick" | "revert" while one is in progress; op_message: MERGE_MSG without comment
// lines, when git left one
#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Snapshot {
    pub head: Head,
    pub refs: Vec<Ref>,
    pub stashes: Vec<Stash>,
    pub worktrees: Vec<Worktree>,
    pub changes: Vec<Change>,
    pub default_branch: Option<String>,
    pub op: Option<String>,
    pub op_message: Option<String>,
    pub remotes: Vec<String>,
}

pub fn snapshot(repo: &str) -> GitResult<Snapshot> {
    let (head, changes) = status(repo)?;
    let refs = refs(repo)?;
    let stashes = stashes(repo);
    let worktrees = worktrees(repo);
    let default_branch = default_branch(repo, &refs);
    let (op, op_message) = op_state(repo);
    let remotes = remote_names(repo);
    Ok(Snapshot { head, refs, stashes, worktrees, changes, default_branch, op, op_message, remotes })
}

pub(super) fn stashes(repo: &str) -> Vec<Stash> {
    run(repo, &["stash", "list", "--format=%gd%x1f%H%x1f%ct%x1f%s"])
        .unwrap_or_default()
        .lines()
        .filter_map(|l| {
            let f: Vec<&str> = l.splitn(4, '\x1f').collect();
            if f.len() < 4 {
                return None;
            }
            Some(Stash { name: f[0].into(), hash: f[1].into(), time: f[2].parse().unwrap_or(0), subject: f[3].into() })
        })
        .collect()
}

pub(super) fn remote_names(repo: &str) -> Vec<String> {
    run(repo, &["remote"]).unwrap_or_default().lines().map(str::trim).filter(|s| !s.is_empty()).map(String::from).collect()
}

/// The operation in progress, if any, and the message git prepared for it.
pub fn op_state(repo: &str) -> (Option<String>, Option<String>) {
    let names = ["rebase-merge", "rebase-apply", "MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "MERGE_MSG"];
    let mut args = vec!["rev-parse"];
    for n in names {
        args.push("--git-path");
        args.push(n);
    }
    let Ok(out) = run(repo, &args) else { return (None, None) };
    let paths: Vec<PathBuf> = out
        .lines()
        .map(|p| {
            let p = Path::new(p);
            if p.is_relative() {
                Path::new(repo).join(p)
            } else {
                p.to_path_buf()
            }
        })
        .collect();
    if paths.len() < names.len() {
        return (None, None);
    }
    let op = if paths[0].exists() || paths[1].exists() {
        Some("rebase")
    } else if paths[2].exists() {
        Some("merge")
    } else if paths[3].exists() {
        Some("cherry-pick")
    } else if paths[4].exists() {
        Some("revert")
    } else {
        None
    };
    let message = std::fs::read_to_string(&paths[5])
        .ok()
        .map(|m| m.lines().filter(|l| !l.starts_with('#')).collect::<Vec<_>>().join("\n").trim().to_string());
    (op.map(String::from), message)
}

/// HEAD and the changed files, from `git status --porcelain=v2`.
pub fn status(repo: &str) -> GitResult<(Head, Vec<Change>)> {
    let out = run(repo, &["--no-optional-locks", "status", "--porcelain=v2", "--branch", "-z", "--untracked-files=all"])?;
    let mut head = Head::default();
    let mut changes = Vec::new();
    let mut parts = out.split('\0').peekable();
    while let Some(rec) = parts.next() {
        if rec.is_empty() {
            continue;
        }
        if let Some(h) = rec.strip_prefix("# branch.") {
            let (k, v) = h.split_once(' ').unwrap_or((h, ""));
            match k {
                "oid" => {
                    if v == "(initial)" {
                        head.unborn = true
                    } else {
                        head.hash = Some(v.into())
                    }
                }
                "head" => {
                    if v != "(detached)" {
                        head.branch = Some(v.into())
                    }
                }
                "upstream" => head.upstream = Some(v.into()),
                "ab" => {
                    for t in v.split(' ') {
                        if let Some(n) = t.strip_prefix('+') {
                            head.ahead = n.parse().unwrap_or(0)
                        }
                        if let Some(n) = t.strip_prefix('-') {
                            head.behind = n.parse().unwrap_or(0)
                        }
                    }
                }
                _ => {}
            }
            continue;
        }
        match &rec[..1] {
            "1" => {
                let f: Vec<&str> = rec.splitn(9, ' ').collect();
                if f.len() == 9 {
                    let xy = f[1];
                    changes.push(Change { path: f[8].into(), orig: None, x: xy[..1].into(), y: xy[1..2].into(), kind: "tracked".into() });
                }
            }
            "2" => {
                let f: Vec<&str> = rec.splitn(10, ' ').collect();
                let orig = parts.next().map(|s| s.to_string());
                if f.len() == 10 {
                    let xy = f[1];
                    changes.push(Change { path: f[9].into(), orig, x: xy[..1].into(), y: xy[1..2].into(), kind: "tracked".into() });
                }
            }
            "u" => {
                let f: Vec<&str> = rec.splitn(11, ' ').collect();
                if f.len() == 11 {
                    changes.push(Change { path: f[10].into(), orig: None, x: "U".into(), y: "U".into(), kind: "conflict".into() });
                }
            }
            // an untracked repository inside this one comes back as "name/": it is one entry, never a folder, and the
            // tree would otherwise draw a folder and a row under the same key
            "?" => changes.push(Change { path: rec[2..].trim_end_matches('/').into(), orig: None, x: "?".into(), y: "?".into(), kind: "untracked".into() }),
            _ => {}
        }
    }
    Ok((head, changes))
}

fn refs(repo: &str) -> GitResult<Vec<Ref>> {
    let out = run(
        repo,
        &[
            "for-each-ref",
            "--format=%(refname)%1f%(objectname)%1f%(*objectname)%1f%(upstream:short)%1f%(upstream:track,nobracket)",
            "refs/heads",
            "refs/remotes",
            "refs/tags",
        ],
    )?;
    let mut v = Vec::new();
    for l in out.lines() {
        let f: Vec<&str> = l.split('\x1f').collect();
        if f.len() < 5 {
            continue;
        }
        let (kind, name) = if let Some(n) = f[0].strip_prefix("refs/heads/") {
            ("local", n)
        } else if let Some(n) = f[0].strip_prefix("refs/remotes/") {
            ("remote", n)
        } else if let Some(n) = f[0].strip_prefix("refs/tags/") {
            ("tag", n)
        } else {
            continue;
        };
        if kind == "remote" && name.ends_with("/HEAD") {
            continue;
        }
        // annotated tags point at the tag object; the peeled id is the commit
        let hash = if !f[2].is_empty() { f[2] } else { f[1] };
        v.push(Ref {
            name: name.into(),
            kind: kind.into(),
            hash: hash.into(),
            upstream: if f[3].is_empty() { None } else { Some(f[3].into()) },
            track: f[4].into(),
        });
    }
    Ok(v)
}

fn worktrees(repo: &str) -> Vec<Worktree> {
    let out = run(repo, &["worktree", "list", "--porcelain"]).unwrap_or_default();
    let mut v = Vec::new();
    let mut cur: Option<Worktree> = None;
    for l in out.lines() {
        if let Some(p) = l.strip_prefix("worktree ") {
            if let Some(w) = cur.take() {
                v.push(w)
            }
            cur = Some(Worktree { path: p.into(), branch: None });
        } else if let Some(b) = l.strip_prefix("branch refs/heads/") {
            if let Some(w) = cur.as_mut() {
                w.branch = Some(b.into())
            }
        }
    }
    if let Some(w) = cur {
        v.push(w)
    }
    v
}

fn default_branch(repo: &str, refs: &[Ref]) -> Option<String> {
    if let Ok(s) = run(repo, &["symbolic-ref", "--short", "refs/remotes/origin/HEAD"]) {
        let s = s.trim().trim_start_matches("origin/").to_string();
        if refs.iter().any(|r| r.kind == "local" && r.name == s) {
            return Some(s);
        }
    }
    ["main", "master", "trunk", "develop"].iter().find(|n| refs.iter().any(|r| r.kind == "local" && r.name == **n)).map(|s| s.to_string())
}
