//! What Home shows for each recently opened repository: the branch, a detached HEAD, a merge or rebase under way,
//! whether it has submodules, and when commits were made lately (the repo's and its submodules' HEAD reflogs). Read
//! from files in the git dir, so no git process runs and nothing is logged.
//! Also what a dropped or picked folder holds before it is added (`repo_probe`), read the same way.

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use serde::Serialize;

/// What Home shows for one repository, read from files in its git dir: no git process runs.
// root: echoed back as given; exists: root is a folder and its git dir resolves; branch: the branch HEAD names, also
// when it is unborn; detached: the first 7 characters of the hash HEAD holds; op: "merge" or "rebase" (rebase wins);
// submodules: <root>/.gitmodules exists; remote: the url of [remote "origin"] in the repo's own config, else the
// first remote's; parent: the superproject's working tree when root is a submodule; activity: unix seconds of every
// `commit` line in the HEAD reflog of the repo and of each checked-out submodule under it (nested too), newer than
// 78 days, in no order
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct HomeHead {
    pub root: String,
    pub exists: bool,
    pub branch: Option<String>,
    pub detached: Option<String>,
    pub op: Option<String>,
    pub submodules: bool,
    pub remote: Option<String>,
    pub parent: Option<String>,
    pub activity: Vec<i64>,
}

/// What a dropped or picked folder holds, read from files: no git process runs.
// path: echoed back as given; root: the nearest folder at or above path with a .git, canonicalized so it matches
// `git rev-parse --show-toplevel`, None when there is no repository; parent, branch, remote: as in HomeHead;
// submodules: <root>/.gitmodules exists
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Probe {
    pub path: String,
    pub root: Option<String>,
    pub parent: Option<String>,
    pub branch: Option<String>,
    pub remote: Option<String>,
    pub submodules: bool,
    /// the dropped folder relative to root ("src/deep", '/'-separated), when it lies inside root; None at root itself.
    /// Worked out after canonicalizing, so a path through a symlink (/tmp vs /private/tmp) still compares right
    pub inside: Option<String>,
}

/// One entry per root, in the order given. A root that is gone or not a repository comes back with `exists: false`.
pub fn home_heads(roots: &[String]) -> Vec<HomeHead> {
    roots.iter().map(|r| home_head(r)).collect()
}

fn home_head(root: &str) -> HomeHead {
    let missing = HomeHead {
        root: root.to_string(),
        exists: false,
        branch: None,
        detached: None,
        op: None,
        submodules: false,
        remote: None,
        parent: None,
        activity: Vec::new(),
    };
    let path = Path::new(root);
    if !path.is_dir() {
        return missing;
    }
    let Some(git_dir) = git_dir(path) else { return missing };
    let Some((branch, detached)) = read_head(&git_dir) else { return missing };
    let op = if git_dir.join("rebase-merge").is_dir() || git_dir.join("rebase-apply").is_dir() {
        Some("rebase".to_string())
    } else if git_dir.join("MERGE_HEAD").is_file() {
        Some("merge".to_string())
    } else {
        None
    };
    HomeHead {
        root: root.to_string(),
        exists: true,
        branch,
        detached,
        op,
        submodules: path.join(".gitmodules").exists(),
        remote: remote_url(&git_dir),
        parent: superproject(&git_dir),
        activity: activity(path, &git_dir),
    }
}

/// How far back `activity` looks: 11 weeks and one day, so the oldest local day of the grid is whole.
const ACTIVITY_SECS: i64 = 78 * 86400;

/// Unix seconds of the recent commits in the repo's HEAD reflog and in those of every checked-out submodule under it.
fn activity(root: &Path, git_dir: &Path) -> Vec<i64> {
    let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0);
    let since = now - ACTIVITY_SECS;
    let mut seen = HashSet::new();
    let mut out = Vec::new();
    collect_activity(root, git_dir, since, &mut seen, &mut out);
    out
}

/// Adds one repository's recent commit times, then walks into the submodules its `.gitmodules` lists. A git dir
/// already seen is skipped, so nothing counts twice and a loop cannot recurse forever.
fn collect_activity(root: &Path, dir: &Path, since: i64, seen: &mut HashSet<PathBuf>, out: &mut Vec<i64>) {
    let key = fs::canonicalize(dir).unwrap_or_else(|_| dir.to_path_buf());
    if !seen.insert(key) {
        return;
    }
    let text = fs::read_to_string(dir.join("logs").join("HEAD")).unwrap_or_default();
    out.extend(text.lines().filter_map(commit_time).filter(|t| *t > since));
    for sub in submodule_paths(root) {
        let sub_root = root.join(sub);
        // a submodule that is not checked out has no git dir
        if let Some(sub_git) = git_dir(&sub_root) {
            collect_activity(&sub_root, &sub_git, since, seen, out);
        }
    }
}

/// The unix seconds of a reflog line whose message starts with `commit` (`commit:`, `commit (initial):`,
/// `commit (amend):`, `commit (merge):`). None for any other line or one that does not parse.
fn commit_time(line: &str) -> Option<i64> {
    let (head, message) = line.split_once('\t')?;
    if !message.starts_with("commit") {
        return None;
    }
    // `<old> <new> <name> <<email>> <seconds> <+hhmm>`: the seconds are second to last
    let mut fields = head.split_whitespace().rev();
    fields.next()?;
    fields.next()?.parse().ok()
}

/// The `path = <p>` values in `<root>/.gitmodules`, relative to root. Empty when there is no such file.
fn submodule_paths(root: &Path) -> Vec<String> {
    let text = fs::read_to_string(root.join(".gitmodules")).unwrap_or_default();
    text.lines()
        .filter_map(|line| line.trim().split_once('='))
        .filter(|(key, _)| key.trim().eq_ignore_ascii_case("path"))
        .map(|(_, value)| unquote(value.trim()))
        .filter(|p| !p.is_empty())
        .collect()
}

/// One entry per path, in the order given. A path with no repository at or above it comes back with `root: None`.
pub fn repo_probe(paths: &[String]) -> Vec<Probe> {
    paths.iter().map(|p| probe(p)).collect()
}

fn probe(path: &str) -> Probe {
    let none = Probe { path: path.to_string(), root: None, parent: None, branch: None, remote: None, submodules: false, inside: None };
    let Ok(start) = fs::canonicalize(path) else { return none };
    // a dropped file stands for the folder it is in
    let start = if start.is_dir() { start } else { start.parent().map(Path::to_path_buf).unwrap_or(start) };
    let Some((root, git_dir)) = start.ancestors().find_map(|a| git_dir(a).map(|g| (a.to_path_buf(), g))) else {
        return none;
    };
    Probe {
        path: path.to_string(),
        root: Some(root.to_string_lossy().into_owned()),
        parent: superproject(&git_dir),
        branch: read_head(&git_dir).and_then(|(b, _)| b),
        remote: remote_url(&git_dir),
        submodules: root.join(".gitmodules").exists(),
        inside: start.strip_prefix(&root).ok().filter(|r| !r.as_os_str().is_empty()).map(|r| r.components().map(|c| c.as_os_str().to_string_lossy().into_owned()).collect::<Vec<_>>().join("/")),
    }
}

/// The branch HEAD names (also when it is unborn) and the first 7 characters of a detached hash. None when HEAD
/// cannot be read.
fn read_head(git_dir: &Path) -> Option<(Option<String>, Option<String>)> {
    let head = fs::read_to_string(git_dir.join("HEAD")).ok()?;
    let head = head.trim();
    Some(match head.strip_prefix("ref:") {
        // an unborn branch still names itself here
        Some(r) => (r.trim().strip_prefix("refs/heads/").map(String::from), None),
        None if head.len() >= 7 && head.chars().all(|c| c.is_ascii_hexdigit()) => (None, Some(head[..7].to_string())),
        None => (None, None),
    })
}

/// The git dir that holds the shared files (config, refs): the one a linked worktree's `commondir` names, else the
/// git dir itself.
fn common_dir(git_dir: &Path) -> PathBuf {
    let Ok(text) = fs::read_to_string(git_dir.join("commondir")) else { return git_dir.to_path_buf() };
    let p = Path::new(text.trim());
    if p.as_os_str().is_empty() {
        return git_dir.to_path_buf();
    }
    if p.is_absolute() { p.to_path_buf() } else { git_dir.join(p) }
}

/// The url of `[remote "origin"]` in the repo's config, else the first remote's url that has one.
fn remote_url(git_dir: &Path) -> Option<String> {
    let text = fs::read_to_string(common_dir(git_dir).join("config")).ok()?;
    let mut remote: Option<String> = None;
    let mut first: Option<String> = None;
    for line in text.lines() {
        let line = line.trim();
        if line.starts_with('[') {
            remote = remote_section(line);
            continue;
        }
        let Some(name) = &remote else { continue };
        let Some((key, value)) = line.split_once('=') else { continue };
        if !key.trim().eq_ignore_ascii_case("url") {
            continue;
        }
        let url = unquote(value.trim());
        if name == "origin" {
            return Some(url);
        }
        first.get_or_insert(url);
    }
    first
}

/// The remote's name when a config line opens a `[remote "<name>"]` section.
fn remote_section(line: &str) -> Option<String> {
    let inner = line.strip_prefix('[')?.split(']').next()?.trim();
    let (kind, rest) = inner.split_once(char::is_whitespace)?;
    if !kind.eq_ignore_ascii_case("remote") {
        return None;
    }
    let name = rest.trim().strip_prefix('"')?.strip_suffix('"')?;
    Some(name.to_string())
}

/// A config value without its surrounding double quotes and with no trailing comment.
fn unquote(value: &str) -> String {
    if let Some(inner) = value.strip_prefix('"').and_then(|v| v.split_once('"')).map(|(v, _)| v) {
        return inner.to_string();
    }
    let value = value.split([';', '#']).next().unwrap_or(value).trim();
    value.to_string()
}

/// The superproject's working tree, canonicalized, when the git dir sits under another git dir's `modules` folder
/// (`<super>/.git/modules/<name>`, also nested as `.../modules/<a>/modules/<b>`). None for any other repository.
fn superproject(git_dir: &Path) -> Option<String> {
    let git_dir = fs::canonicalize(common_dir(git_dir)).ok()?;
    // the nearest `modules` folder whose parent is a git dir; a submodule's name may hold slashes
    let owner = git_dir
        .ancestors()
        .skip(1)
        .find(|a| a.file_name().is_some_and(|n| n == "modules") && a.parent().is_some_and(|p| p.join("HEAD").is_file()))?
        .parent()?;
    let tree = core_worktree(owner)
        .or_else(|| owner.file_name().is_some_and(|n| n == ".git").then(|| owner.parent().map(Path::to_path_buf)).flatten())?;
    fs::canonicalize(tree).ok().map(|t| t.to_string_lossy().into_owned())
}

/// `core.worktree` from a git dir's config, taken relative to the git dir when it is not absolute.
fn core_worktree(git_dir: &Path) -> Option<PathBuf> {
    let text = fs::read_to_string(git_dir.join("config")).ok()?;
    let mut in_core = false;
    for line in text.lines() {
        let line = line.trim();
        if line.starts_with('[') {
            in_core = line.strip_prefix('[').and_then(|l| l.split(']').next()).is_some_and(|s| s.trim().eq_ignore_ascii_case("core"));
            continue;
        }
        if !in_core {
            continue;
        }
        let Some((key, value)) = line.split_once('=') else { continue };
        if key.trim().eq_ignore_ascii_case("worktree") {
            let p = PathBuf::from(unquote(value.trim()));
            return Some(if p.is_absolute() { p } else { git_dir.join(p) });
        }
    }
    None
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
