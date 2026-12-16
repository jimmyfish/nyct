//! Submodules: each one's recorded commit, checked-out commit, branch and how far apart they are; recording a
//! submodule's commit in the superproject and checking out the recorded one.

use std::collections::HashMap;

use serde::Serialize;

use super::{abs_path, has_head, run, run_code, run_text, GitResult};

// recorded: the commit the superproject's index records; head: the commit checked out inside; state: ok | moved |
// new | uninit | missing | conflict; ahead/behind: commits at head not in recorded and the reverse; dirty: changed
// files inside; unpushed/behind_upstream: against the submodule branch's upstream
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Submodule {
    pub path: String,
    pub name: String,
    pub url: Option<String>,
    pub recorded: Option<String>,
    pub head: Option<String>,
    pub branch: Option<String>,
    pub state: String,
    pub ahead: u32,
    pub behind: u32,
    pub dirty: u32,
    pub unpushed: u32,
    pub behind_upstream: u32,
    pub upstream: Option<String>,
}

/// One entry of .gitmodules.
#[derive(Default)]
struct Declared {
    name: String,
    path: Option<String>,
    url: Option<String>,
}

/// .gitmodules in declaration order; empty when the file is not there.
fn declared(repo: &str) -> Vec<Declared> {
    // no file, no git call: a repository without submodules leaves no failed line in the command log
    if !abs_path(repo, ".gitmodules").exists() {
        return vec![];
    }
    // exit 1: no matching key
    let out = run_code(repo, &["config", "-f", ".gitmodules", "--get-regexp", r"^submodule\..*\.(path|url)$"]).map(|(_, o)| o).unwrap_or_default();
    let mut v: Vec<Declared> = vec![];
    for l in out.lines() {
        let Some((key, value)) = l.split_once(' ') else { continue };
        let Some((name, field)) = key.strip_prefix("submodule.").and_then(|k| k.rsplit_once('.')) else { continue };
        let i = match v.iter().position(|d| d.name == name) {
            Some(i) => i,
            None => {
                v.push(Declared { name: name.into(), ..Default::default() });
                v.len() - 1
            }
        };
        match field {
            "path" => v[i].path = Some(value.into()),
            "url" => v[i].url = Some(value.into()),
            _ => {}
        }
    }
    v
}

/// Gitlinks (mode 160000) as `<mode> <hash> <stage>\t<path>` (ls-files -s) or `<mode> commit <hash>\t<path>` (ls-tree):
/// path to (hash, stage).
fn gitlinks(out: &str) -> HashMap<String, (String, String)> {
    out.lines()
        .filter_map(|l| {
            let (meta, path) = l.split_once('\t')?;
            let f: Vec<&str> = meta.split(' ').collect();
            if f.first() != Some(&"160000") || f.len() < 3 {
                return None;
            }
            // ls-tree's second field is the object type; its hash is third and it has no stage
            let (hash, stage) = if f[1] == "commit" { (f[2], "0") } else { (f[1], f[2]) };
            Some((path.to_string(), (hash.to_string(), stage.to_string())))
        })
        .collect()
}

/// What's checked out in a submodule's folder, read with its own `git status`.
#[derive(Default)]
struct Inside {
    head: Option<String>,
    branch: Option<String>,
    upstream: Option<String>,
    unpushed: u32,
    behind_upstream: u32,
    dirty: u32,
}

fn inside(dir: &str) -> GitResult<Inside> {
    let out = run(dir, &["--no-optional-locks", "status", "--porcelain=v2", "--branch"])?;
    let mut i = Inside::default();
    for l in out.lines() {
        if let Some(h) = l.strip_prefix("# branch.") {
            let (k, v) = h.split_once(' ').unwrap_or((h, ""));
            match k {
                "oid" if v != "(initial)" => i.head = Some(v.into()),
                "head" if v != "(detached)" => i.branch = Some(v.into()),
                "upstream" => i.upstream = Some(v.into()),
                "ab" => {
                    for t in v.split(' ') {
                        if let Some(n) = t.strip_prefix('+') {
                            i.unpushed = n.parse().unwrap_or(0)
                        }
                        if let Some(n) = t.strip_prefix('-') {
                            i.behind_upstream = n.parse().unwrap_or(0)
                        }
                    }
                }
                _ => {}
            }
        } else if !l.is_empty() && !l.starts_with('#') {
            i.dirty += 1;
        }
    }
    Ok(i)
}

fn count(dir: &str, range: &str) -> u32 {
    run(dir, &["rev-list", "--count", range]).ok().and_then(|s| s.trim().parse().ok()).unwrap_or(0)
}

/// `git submodule status` (this level only): path to (prefix, hash). The prefix is ' ', '-' (not checked out), '+'
/// (checked out commit differs from the index) or 'U' (conflict).
fn status_lines(repo: &str) -> HashMap<String, (char, String)> {
    let out = run_code(repo, &["submodule", "status"]).map(|(_, o)| o).unwrap_or_default();
    out.lines()
        .filter_map(|l| {
            let mut chars = l.chars();
            let prefix = chars.next()?;
            let (hash, rest) = chars.as_str().split_once(' ')?;
            // `path (describe)`; the describe part is not always there
            let path = match rest.rfind(" (") {
                Some(i) if rest.ends_with(')') => &rest[..i],
                _ => rest,
            };
            Some((path.to_string(), (prefix, hash.to_string())))
        })
        .collect()
}

pub fn submodule_list(repo: &str) -> GitResult<Vec<Submodule>> {
    let decl = declared(repo);
    let paths: Vec<String> = decl.iter().filter_map(|d| d.path.clone()).collect();
    if paths.is_empty() {
        return Ok(vec![]);
    }
    let mut a = vec!["ls-files", "--stage", "--"];
    a.extend(paths.iter().map(String::as_str));
    let index = gitlinks(&run(repo, &a)?);
    let committed = if has_head(repo) {
        let mut a = vec!["ls-tree", "HEAD", "--"];
        a.extend(paths.iter().map(String::as_str));
        gitlinks(&run(repo, &a).unwrap_or_default())
    } else {
        HashMap::new()
    };
    let status = status_lines(repo);
    let mut list = vec![];
    for d in &decl {
        let Some(path) = d.path.clone() else { continue };
        let staged = index.get(&path);
        let in_head = committed.get(&path).map(|(h, _)| h.clone());
        let conflict = staged.is_some_and(|(_, stage)| stage != "0") || status.get(&path).is_some_and(|(p, _)| *p == 'U');
        let recorded = match staged {
            Some((h, stage)) if stage == "0" => Some(h.clone()),
            _ => in_head.clone(),
        };
        let dir = abs_path(repo, &path);
        let dir_s = dir.to_string_lossy().into_owned();
        let checked_out = dir.join(".git").exists();
        let mut s = Submodule {
            path: path.clone(),
            name: d.name.clone(),
            url: d.url.clone(),
            recorded: recorded.clone(),
            head: None,
            branch: None,
            state: String::new(),
            ahead: 0,
            behind: 0,
            dirty: 0,
            unpushed: 0,
            behind_upstream: 0,
            upstream: None,
        };
        // one submodule that git cannot read leaves its own fields empty, never the whole list
        if checked_out {
            match inside(&dir_s) {
                Ok(i) => {
                    s.head = i.head;
                    s.branch = i.branch;
                    s.upstream = i.upstream;
                    s.unpushed = i.unpushed;
                    s.behind_upstream = i.behind_upstream;
                    s.dirty = i.dirty;
                }
                Err(_) => s.head = status.get(&path).filter(|(p, _)| *p != '-').map(|(_, h)| h.clone()),
            }
            if let (Some(h), Some(r)) = (&s.head, &recorded) {
                if h != r {
                    s.ahead = count(&dir_s, &format!("{r}..{h}"));
                    s.behind = count(&dir_s, &format!("{h}..{r}"));
                }
            }
        }
        s.state = if conflict {
            "conflict"
        } else if recorded.is_some() && !dir.exists() {
            "missing"
        } else if !checked_out {
            "uninit"
        } else if in_head.is_none() {
            "new"
        } else if s.head.is_some() && s.head != recorded {
            "moved"
        } else {
            "ok"
        }
        .into();
        list.push(s);
    }
    Ok(list)
}

/// Stages each submodule's checked-out commit in the superproject.
pub fn submodule_record(repo: &str, paths: &[String]) -> GitResult<()> {
    if paths.is_empty() {
        return Err("Choose at least one submodule.".into());
    }
    run(repo, &super::args_with(&["add", "--"], paths)).map(|_| ())
}

/// Checks out the recorded commit in each (cloning it first when it is not there yet).
pub fn submodule_update(repo: &str, paths: &[String]) -> GitResult<()> {
    run_text(repo, &super::args_with(&["submodule", "update", "--init", "--"], paths)).map(|_| ())
}
