//! Reading history: the log, a commit's files and diffs, the working tree's diffs, how a commit relates to a base
//! branch, and a merge predicted without touching the working tree.

use serde::Serialize;

use super::{has_head, run, run_code, GitResult};

#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Commit {
    pub hash: String,
    pub parents: Vec<String>,
    pub author: String,
    pub email: String,
    pub time: i64,
    pub subject: String,
}

pub fn log(repo: &str, limit: u32) -> GitResult<Vec<Commit>> {
    let n = format!("-n{limit}");
    // branches, remotes, tags and HEAD; --all would drag refs/stash into the graph
    let mut args = vec!["log", "--branches", "--remotes", "--tags", "--topo-order", &n, "--format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%s%x1e"];
    if has_head(repo) {
        args.insert(4, "HEAD")
    }
    let out = run(repo, &args)?;
    Ok(out
        .split('\x1e')
        .filter_map(|rec| {
            let rec = rec.trim_start_matches('\n');
            let f: Vec<&str> = rec.split('\x1f').collect();
            if f.len() < 6 {
                return None;
            }
            Some(Commit {
                hash: f[0].into(),
                parents: f[1].split(' ').filter(|s| !s.is_empty()).map(String::from).collect(),
                author: f[2].into(),
                email: f[3].into(),
                time: f[4].parse().unwrap_or(0),
                subject: f[5].into(),
            })
        })
        .collect())
}

// add and del are null for a binary file
#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct FileStat {
    pub path: String,
    pub add: Option<u32>,
    pub del: Option<u32>,
}

#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct CommitDetail {
    pub body: String,
    pub committer: String,
    pub files: Vec<FileStat>,
}

/// `git diff --numstat` lines as FileStats.
pub(super) fn parse_numstat(out: &str) -> Vec<FileStat> {
    out.lines()
        .filter_map(|l| {
            let mut it = l.splitn(3, '\t');
            let a = it.next()?;
            let d = it.next()?;
            let p = it.next()?;
            Some(FileStat { path: p.into(), add: a.parse().ok(), del: d.parse().ok() })
        })
        .collect()
}

pub fn commit_detail(repo: &str, hash: &str) -> GitResult<CommitDetail> {
    let meta = run(repo, &["show", "-s", "--format=%b%x1f%cn", hash])?;
    let (body, committer) = meta.rsplit_once('\x1f').map(|(b, c)| (b.trim().to_string(), c.trim().to_string())).unwrap_or_default();
    let stat = run(repo, &["show", "--format=", "--numstat", "-M", "--diff-merges=first-parent", hash])?;
    Ok(CommitDetail { body, committer, files: parse_numstat(&stat) })
}

pub fn diff_commit(repo: &str, hash: &str, path: &str) -> GitResult<String> {
    run(repo, &["show", "--format=", "-M", "--diff-merges=first-parent", hash, "--", path])
}

/// `context`: lines of context around each hunk (`-U<n>`); `None` keeps git's default of 3.
pub fn diff_worktree(repo: &str, path: &str, staged: bool, untracked: bool, context: Option<u32>) -> GitResult<String> {
    // a huge n gives the whole file as context, for the full-file view
    let unified = context.map(|n| format!("-U{n}"));
    let mut args: Vec<&str> = vec!["diff"];
    if untracked {
        args.push("--no-index");
    } else if staged {
        args.push("--cached");
    }
    if let Some(u) = &unified {
        args.push(u);
    }
    if untracked {
        args.extend(["--", "/dev/null", path]);
        // --no-index exits 1 when the files differ, which is the expected case
        let (_, out) = run_code(repo, &args)?;
        return Ok(out);
    }
    args.extend(["--", path]);
    run(repo, &args)
}

#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Lineage {
    pub ahead: Vec<String>,
    pub behind: Vec<String>,
    pub ahead_count: u32,
    pub behind_count: u32,
    pub merge_base: Option<String>,
    pub first_tag: Option<String>,
}

pub fn lineage(repo: &str, sel: &str, base_ref: &str) -> GitResult<Lineage> {
    let list = |range: String| -> Vec<String> { run(repo, &["rev-list", "--max-count=2000", &range]).unwrap_or_default().lines().map(String::from).collect() };
    let count = |range: String| -> u32 { run(repo, &["rev-list", "--count", &range]).ok().and_then(|s| s.trim().parse().ok()).unwrap_or(0) };
    let ahead = list(format!("{base_ref}..{sel}"));
    let behind = list(format!("{sel}..{base_ref}"));
    let merge_base = run(repo, &["merge-base", base_ref, sel]).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
    let first_tag = run(repo, &["tag", "--contains", sel, "--sort=creatordate"]).ok().and_then(|s| s.lines().next().map(String::from));
    Ok(Lineage { ahead_count: count(format!("{base_ref}..{sel}")), behind_count: count(format!("{sel}..{base_ref}")), ahead, behind, merge_base, first_tag })
}

#[derive(Serialize, Clone)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Forecast {
    pub clean: bool,
    pub conflicts: Vec<String>,
    pub incoming: u32,
    pub up_to_date: bool,
}

/// Predicts a merge of `theirs` into `ours` with `git merge-tree`, which touches neither the index nor the working
/// tree.
pub fn forecast(repo: &str, ours: &str, theirs: &str) -> GitResult<Forecast> {
    let incoming = run(repo, &["rev-list", "--count", &format!("{ours}..{theirs}")])?.trim().parse().unwrap_or(0);
    if incoming == 0 {
        return Ok(Forecast { clean: true, conflicts: vec![], incoming, up_to_date: true });
    }
    let (code, out) = run_code(repo, &["merge-tree", "--write-tree", "--name-only", "--no-messages", ours, theirs])?;
    match code {
        0 => Ok(Forecast { clean: true, conflicts: vec![], incoming, up_to_date: false }),
        1 => {
            let mut files: Vec<String> = out.lines().skip(1).filter(|l| !l.is_empty()).map(String::from).collect();
            files.dedup();
            Ok(Forecast { clean: false, conflicts: files, incoming, up_to_date: false })
        }
        _ => Err(format!("git merge-tree could not predict this merge (exit {code})")),
    }
}
