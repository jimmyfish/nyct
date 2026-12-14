//! Repository and global settings git keeps: the commit identity and signing, .gitignore, and the git nyct runs.

use std::path::PathBuf;

use serde::Serialize;

use super::{run, run_code, GitResult};

/// Where the global config is read from: any folder outside a repository will do.
const ANYWHERE: &str = "/";

// scope: where name and email come from, "local" (this repository's own config), "global" (~/.gitconfig or the
// system's) or "none"; sign: commit.gpgsign
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Identity {
    pub name: Option<String>,
    pub email: Option<String>,
    pub scope: String,
    pub sign: bool,
}

/// `git config <scope> --get key`; None when unset or empty.
fn get(dir: &str, scope: Option<&str>, key: &str) -> Option<String> {
    let mut a = vec!["config"];
    a.extend(scope);
    a.extend(["--get", key]);
    let (code, out) = run_code(dir, &a).ok()?;
    let v = out.trim();
    (code == 0 && !v.is_empty()).then(|| v.to_string())
}

fn get_bool(dir: &str, scope: Option<&str>, key: &str) -> Option<bool> {
    let mut a = vec!["config"];
    a.extend(scope);
    a.extend(["--type=bool", "--get", key]);
    let (code, out) = run_code(dir, &a).ok()?;
    (code == 0).then(|| out.trim() == "true")
}

/// The identity commits get. `repo` None reads the global one.
pub fn identity_get(repo: Option<&str>) -> GitResult<Identity> {
    match repo {
        Some(r) => {
            let name = get(r, None, "user.name");
            let email = get(r, None, "user.email");
            let own = get(r, Some("--local"), "user.name").is_some() || get(r, Some("--local"), "user.email").is_some();
            let scope = if own { "local" } else if name.is_some() || email.is_some() { "global" } else { "none" };
            Ok(Identity { name, email, scope: scope.into(), sign: get_bool(r, None, "commit.gpgsign").unwrap_or(false) })
        }
        None => {
            let name = get(ANYWHERE, Some("--global"), "user.name");
            let email = get(ANYWHERE, Some("--global"), "user.email");
            let scope = if name.is_some() || email.is_some() { "global" } else { "none" };
            Ok(Identity { name, email, scope: scope.into(), sign: get_bool(ANYWHERE, Some("--global"), "commit.gpgsign").unwrap_or(false) })
        }
    }
}

/// `git config <scope> --unset key`; exit 5 (nothing to unset) is fine.
fn unset(dir: &str, scope: &str, key: &str) -> GitResult<()> {
    let (code, _) = run_code(dir, &["config", scope, "--unset", key])?;
    if code == 0 || code == 5 {
        Ok(())
    } else {
        Err(format!("Could not unset {key} (git config exited {code})."))
    }
}

/// Sets name, email and signing for the repository (`repo` Some) or globally (None). An empty name or email unsets
/// it. In a repository, signing that matches the global setting is unset rather than repeated.
pub fn identity_set(repo: Option<&str>, name: &str, email: &str, sign: bool) -> GitResult<()> {
    let (dir, scope) = match repo {
        Some(r) => (r, "--local"),
        None => (ANYWHERE, "--global"),
    };
    for (key, value) in [("user.name", name.trim()), ("user.email", email.trim())] {
        if value.is_empty() {
            unset(dir, scope, key)?;
        } else {
            run(dir, &["config", scope, key, value])?;
        }
    }
    let inherited = repo.map(|r| get_bool(r, Some("--global"), "commit.gpgsign").unwrap_or(false));
    if inherited == Some(sign) {
        unset(dir, scope, "commit.gpgsign")
    } else {
        run(dir, &["config", scope, "commit.gpgsign", if sign { "true" } else { "false" }]).map(|_| ())
    }
}

/// Drops the repository's own user.name and user.email, so the global ones apply.
pub fn identity_unset_repo(repo: &str) -> GitResult<()> {
    unset(repo, "--local", "user.name")?;
    unset(repo, "--local", "user.email")
}

fn ignore_file(repo: &str) -> PathBuf {
    std::path::Path::new(repo).join(".gitignore")
}

/// The .gitignore at the repository's root; "" when there is none.
pub fn ignore_read(repo: &str) -> GitResult<String> {
    match std::fs::read_to_string(ignore_file(repo)) {
        Ok(t) => Ok(t),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(String::new()),
        Err(e) => Err(format!("Could not read .gitignore: {e}")),
    }
}

pub fn ignore_write(repo: &str, text: &str) -> GitResult<()> {
    std::fs::write(ignore_file(repo), text).map_err(|e| format!("Could not write .gitignore: {e}"))
}

/// Appends one pattern to .gitignore, unless it is already there.
pub fn ignore_add(repo: &str, pattern: &str) -> GitResult<()> {
    let pattern = pattern.trim();
    if pattern.is_empty() {
        return Err("Enter a pattern to ignore.".into());
    }
    let mut text = ignore_read(repo)?;
    if text.lines().any(|l| l.trim() == pattern) {
        return Ok(());
    }
    if !text.is_empty() && !text.ends_with('\n') {
        text.push('\n');
    }
    text.push_str(pattern);
    text.push('\n');
    ignore_write(repo, &text)
}

// path: the git executable nyct runs; version: as `git --version` says it, without "git version "
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct GitTool {
    pub path: String,
    pub version: String,
}

/// The first `name` on PATH, as Command::new finds it.
pub(super) fn which(name: &str) -> Option<PathBuf> {
    let exe = if cfg!(windows) { format!("{name}.exe") } else { name.to_string() };
    std::env::split_paths(&std::env::var_os("PATH")?).map(|d| d.join(&exe)).find(|p| p.is_file())
}

pub fn git_tool() -> GitResult<GitTool> {
    let version = run(ANYWHERE, &["--version"])?.trim().trim_start_matches("git version ").to_string();
    let path = which("git").map(|p| p.to_string_lossy().into_owned()).unwrap_or_else(|| "git".into());
    Ok(GitTool { path, version })
}
