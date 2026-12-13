//! Remotes: fetch, pull and push with Settings > Sync's options, tags, remote branches, and the remotes themselves.

use serde::{Deserialize, Serialize};

use super::repo::remote_names;
use super::{config_get, current_branch, no_dash, run, run_text, upstream, GitResult};

// rebase: pull rebases (else merges); prune: fetch drops remote branches that are gone; tags: push sends the tags
// that point into the pushed commits; force: push with --force-with-lease
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct RemoteOpts {
    pub rebase: bool,
    pub prune: bool,
    pub tags: bool,
    pub force: bool,
}

#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Remote {
    pub name: String,
    pub fetch_url: String,
    pub push_url: String,
}

/// The remote to push to: the branch's pushRemote, remote.pushDefault, origin, or the first remote.
fn push_remote(repo: &str, branch: Option<&str>) -> GitResult<String> {
    if let Some(b) = branch {
        if let Some(r) = config_get(repo, &format!("branch.{b}.pushRemote")) {
            return Ok(r);
        }
    }
    if let Some(r) = config_get(repo, "remote.pushDefault") {
        return Ok(r);
    }
    let list = remote_names(repo);
    if list.iter().any(|r| r == "origin") {
        return Ok("origin".into());
    }
    list.into_iter().next().ok_or_else(|| "This repository has no remote to push to.".to_string())
}

/// op: fetch | pull | push. Returns git's output (stdout and stderr together).
pub fn remote_op(repo: &str, op: &str, opts: &RemoteOpts) -> GitResult<String> {
    match op {
        "fetch" => {
            let mut a = vec!["fetch", "--all"];
            if opts.prune {
                a.push("--prune")
            }
            run_text(repo, &a)
        }
        "pull" => {
            if opts.rebase {
                run_text(repo, &["pull", "--rebase"])
            } else {
                run_text(repo, &["pull", "--no-rebase", "--no-edit"])
            }
        }
        "push" => {
            let mut a = vec!["push"];
            if opts.tags {
                a.push("--follow-tags")
            }
            if opts.force {
                a.push("--force-with-lease")
            }
            if upstream(repo).is_some() {
                return run_text(repo, &a);
            }
            let branch = current_branch(repo).ok_or("You are not on a branch, so there is nothing to push.")?;
            let target = push_remote(repo, Some(&branch))?;
            a.extend(["-u", target.as_str(), "HEAD"]);
            run_text(repo, &a)
        }
        _ => Err(format!("unknown operation {op}")),
    }
}

pub fn push_tags(repo: &str) -> GitResult<String> {
    let branch = current_branch(repo);
    let target = push_remote(repo, branch.as_deref())?;
    run_text(repo, &["push", &target, "--tags"])
}

/// `origin/feat/x` deletes `feat/x` on `origin`.
pub fn delete_remote_branch(repo: &str, name: &str) -> GitResult<()> {
    let list = remote_names(repo);
    // longest match first, so a remote named "a/b" wins over "a"
    let mut sorted: Vec<&String> = list.iter().collect();
    sorted.sort_by_key(|r| std::cmp::Reverse(r.len()));
    let (remote, branch) = sorted
        .iter()
        .find_map(|r| name.strip_prefix(r.as_str()).and_then(|b| b.strip_prefix('/')).map(|b| (r.as_str(), b)))
        .ok_or_else(|| format!("{name} does not name a branch on a known remote."))?;
    if branch.is_empty() || branch == "HEAD" {
        return Err(format!("{name} is not a remote branch."));
    }
    run_text(repo, &["push", remote, "--delete", branch]).map(|_| ())
}

/// The remotes and their URLs, from `git remote -v` (a push URL that is not set is the fetch URL).
pub fn remotes_list(repo: &str) -> GitResult<Vec<Remote>> {
    let out = run(repo, &["remote", "-v"])?;
    let mut v: Vec<Remote> = vec![];
    for l in out.lines() {
        // origin\thttps://host/x.git (fetch)
        let Some((name, rest)) = l.split_once('\t') else { continue };
        let Some((url, kind)) = rest.rsplit_once(' ') else { continue };
        let i = match v.iter().position(|r| r.name == name) {
            Some(i) => i,
            None => {
                v.push(Remote { name: name.into(), fetch_url: String::new(), push_url: String::new() });
                v.len() - 1
            }
        };
        match kind {
            "(fetch)" => v[i].fetch_url = url.into(),
            "(push)" => v[i].push_url = url.into(),
            _ => {}
        }
    }
    Ok(v)
}

fn valid_remote(name: &str, url: Option<&str>) -> GitResult<()> {
    if name.trim().is_empty() || name.contains(char::is_whitespace) {
        return Err(format!("{name} is not a valid remote name"));
    }
    no_dash("remote name", name)?;
    if let Some(u) = url {
        if u.trim().is_empty() {
            return Err("Enter the remote's URL.".into());
        }
        no_dash("URL", u)?;
    }
    Ok(())
}

pub fn remote_add(repo: &str, name: &str, url: &str) -> GitResult<()> {
    valid_remote(name, Some(url))?;
    run(repo, &["remote", "add", name, url.trim()]).map(|_| ())
}

pub fn remote_set_url(repo: &str, name: &str, url: &str) -> GitResult<()> {
    valid_remote(name, Some(url))?;
    run(repo, &["remote", "set-url", name, url.trim()]).map(|_| ())
}

pub fn remote_remove(repo: &str, name: &str) -> GitResult<()> {
    valid_remote(name, None)?;
    run(repo, &["remote", "remove", name]).map(|_| ())
}
