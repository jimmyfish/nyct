//! Thin layer over the git CLI. Every call runs `git -C <repo>` with prompts off, and returns stdout or git's own
//! error text. Every git process goes through `exec`, which records it in the command log the UI shows (and in
//! commands.log in the state folder).
//! - repo: open, the snapshot (status, refs, stashes, worktrees, the operation in progress)
//! - history: log, a commit's files and diffs, lineage and the merge forecast
//! - changes: stage, patches, commit, reword, undo, discard, revert, cherry-pick, reset
//! - branches: switch, branches, tags, merge, rebase
//! - remotes: fetch, pull, push, the remotes themselves
//! - stash, conflicts, submodules
//! - worktrees: each checkout's files, upstream and commits not on the base; add, remove, lock, prune, repair
//! - config: identity, .gitignore, the git nyct runs
//! - os: files in the OS (reveal, open in the editor, a terminal); not git, so not logged
//! - home: what Home shows for each recent repository, read from files in its git dir; no git process runs
//! - commands: what the app calls
//! - mock: `nyct --dump-mock`, for the Hallmark preview's demo data
//!
//! Every function is re-exported here, so callers write `git::name`.

use std::cell::Cell;
use std::collections::VecDeque;
use std::fs::File;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Command, Output, Stdio};
use std::sync::Mutex;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use serde::Serialize;

mod branches;
mod changes;
pub mod commands;
mod config;
mod conflicts;
mod history;
mod home;
mod mock;
mod os;
mod remotes;
mod repo;
mod stash;
mod submodules;
mod worktrees;

pub use branches::*;
pub use changes::*;
pub use config::*;
pub use conflicts::*;
pub use history::*;
pub use home::*;
pub use mock::*;
pub use os::*;
pub use remotes::*;
pub use repo::*;
pub use stash::*;
pub use submodules::*;
pub use worktrees::*;

pub type GitResult<T> = Result<T, String>;

// ---------- command log ----------

const LOG_CAP: usize = 400;

/// The most characters of a write command's output a log entry keeps. A push or a pull prints a few lines; this is
/// room for a long rebase or merge report without letting one command fill the log.
const OUT_CAP: usize = 16_384;

// at: unix milliseconds when the command started; args: `git <args>` without the `-C <repo> -c core.quotepath=off`
// prefix; code: the exit code, -1 when git could not start or was killed; ms: duration; write: the command changes
// repository or remote state; error: the first 400 characters of stderr when it failed; repo: the repository path
// the command ran in; by: who started it (see By); out: what a write command printed (stdout, then stderr, capped at OUT_CAP characters), so the
// log can show it when a row is opened, such as the pull-request link a push prints. Reads keep no output: it is
// what the app shows anyway, and it would fill the log.
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct LogEntry {
    pub at: u64,
    pub args: String,
    pub code: i32,
    pub ms: u64,
    pub write: bool,
    pub error: Option<String>,
    pub repo: String,
    pub by: By,
    pub out: Option<String>,
}

/// Who started a git command: you, through one of your actions, or nyct by itself (refreshing the screen, the Home
/// probes, the fetch timer). The log shows it so a command you did not ask for is never a mystery.
#[derive(Serialize, Clone, Copy, Debug, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub enum By {
    You,
    Nyct,
}

thread_local! {
    // Git runs on the thread that calls exec, so a mark set on that thread follows every command it starts.
    static BY: Cell<By> = const { Cell::new(By::Nyct) };
}

/// Runs f with every git command it starts marked as yours. The previous mark comes back afterwards, also when f
/// panics, so a blocking thread the runtime reuses never carries a stale mark into nyct's own work.
pub fn as_you<T>(f: impl FnOnce() -> T) -> T {
    struct Restore(By);
    impl Drop for Restore {
        fn drop(&mut self) {
            BY.with(|by| by.set(self.0));
        }
    }
    let _restore = Restore(BY.with(|by| by.replace(By::You)));
    f()
}

/// Newest entry first.
static LOG: Mutex<VecDeque<LogEntry>> = Mutex::new(VecDeque::new());

/// commands.log, open for appending once the app has started (tests never open it).
static LOG_FILE: Mutex<Option<File>> = Mutex::new(None);

pub fn command_log() -> Vec<LogEntry> {
    LOG.lock().map(|l| l.iter().cloned().collect()).unwrap_or_default()
}

/// Empties the log shown in the app: the entries that ran in `repo`, or every entry when None. commands.log on disk
/// keeps them.
pub fn clear_log(repo: Option<&str>) {
    if let Ok(mut l) = LOG.lock() {
        match repo {
            Some(r) => l.retain(|e| e.repo != r),
            None => l.clear(),
        }
    }
}

/// Opens `path` for the command log, first dropping lines older than `keep_days` (None keeps all). One JSON object
/// per line: the LogEntry, which carries the repository it ran in.
pub fn open_log_file(path: &Path, keep_days: Option<u64>) {
    if let (Some(days), Ok(text)) = (keep_days, std::fs::read_to_string(path)) {
        let cutoff = now_ms().saturating_sub(days.saturating_mul(86_400_000));
        let at = |l: &str| serde_json::from_str::<serde_json::Value>(l).ok().and_then(|v| v.get("at")?.as_u64());
        let kept: Vec<&str> = text.lines().filter(|l| at(l).is_some_and(|a| a >= cutoff)).collect();
        if kept.len() != text.lines().count() {
            let body = if kept.is_empty() { String::new() } else { kept.join("\n") + "\n" };
            let _ = crate::paths::write_atomic(path, &body);
        }
    }
    match std::fs::OpenOptions::new().create(true).append(true).open(path) {
        Ok(f) => {
            if let Ok(mut slot) = LOG_FILE.lock() {
                *slot = Some(f);
            }
        }
        Err(e) => eprintln!("nyct: could not open {}: {e}", path.display()),
    }
}

fn record(entry: LogEntry) {
    if let Ok(mut file) = LOG_FILE.lock() {
        if let Some(f) = file.as_mut() {
            if let Ok(line) = serde_json::to_string(&entry) {
                let _ = writeln!(f, "{line}");
            }
        }
    }
    if let Ok(mut l) = LOG.lock() {
        l.push_front(entry);
        l.truncate(LOG_CAP);
    }
}

/// What a command printed: stdout, then stderr, each without trailing whitespace, joined by a newline. Only leading
/// newlines are stripped, since git starts some lines with a space (` ! [rejected]`). None when nothing was printed;
/// longer than OUT_CAP characters, the rest is cut and the cut is said.
pub(crate) fn printed(stdout: &[u8], stderr: &[u8]) -> Option<String> {
    let parts = [String::from_utf8_lossy(stdout), String::from_utf8_lossy(stderr)];
    let text = parts.iter().map(|p| p.trim_end()).filter(|p| !p.is_empty()).collect::<Vec<_>>().join("\n");
    let text = text.trim_end().trim_start_matches('\n');
    if text.is_empty() {
        return None;
    }
    let total = text.chars().count();
    if total <= OUT_CAP {
        return Some(text.to_string());
    }
    let kept: String = text.chars().take(OUT_CAP).collect();
    Some(format!("{kept}\n… cut: {} more characters", total - OUT_CAP))
}

fn format_args(args: &[&str]) -> String {
    let mut s = String::from("git");
    for a in args {
        s.push(' ');
        if a.contains(char::is_whitespace) || a.is_empty() {
            s.push('"');
            s.push_str(&a.replace('"', "\\\""));
            s.push('"');
        } else {
            s.push_str(a);
        }
    }
    s
}

/// Whether a git invocation changes repository or remote state.
pub fn is_write(args: &[&str]) -> bool {
    // skip global options such as --no-optional-locks
    let mut it = args.iter().copied().skip_while(|a| a.starts_with('-'));
    let Some(sub) = it.next() else { return false };
    let rest: Vec<&str> = it.collect();
    match sub {
        "commit" | "switch" | "checkout" | "merge" | "push" | "pull" | "fetch" | "apply" | "add" | "restore" | "reset"
        | "revert" | "rm" | "mv" | "rebase" | "cherry-pick" | "clean" | "update-ref" | "commit-tree" => true,
        "stash" => !matches!(rest.first().copied(), Some("list") | Some("show")),
        // creating or deleting a tag; listing and --contains are reads
        "tag" => !rest.is_empty() && !rest.iter().any(|a| matches!(*a, "-l" | "--list" | "--contains" | "--points-at" | "--merged" | "--no-merged")),
        "branch" => {
            let flags = ["-d", "-D", "--delete", "-m", "-M", "--move", "-c", "-C", "--copy", "-f", "--force", "-u", "--set-upstream-to",
                "--unset-upstream", "--track", "--no-track"];
            let list = ["--list", "-l", "--show-current", "-a", "--all", "-r", "--remotes", "--contains", "--merged", "--no-merged"];
            if rest.iter().any(|a| list.contains(a)) {
                return false;
            }
            rest.iter().any(|a| flags.contains(a) || a.starts_with("--set-upstream-to=") || !a.starts_with('-'))
        }
        // `git remote` and `git remote -v` list; add, remove, set-url and the rest change the config
        "remote" => rest.iter().find(|a| !a.starts_with('-')).is_some_and(|a| *a != "show" && *a != "get-url"),
        "submodule" => !matches!(rest.iter().find(|a| !a.starts_with('-')).copied(), None | Some("status") | Some("summary")),
        // add, remove, lock, unlock, prune, repair and move change worktrees; list only reads them
        "worktree" => !matches!(rest.iter().find(|a| !a.starts_with('-')).copied(), None | Some("list")),
        "config" => {
            if rest.iter().any(|a| a.starts_with("--get") || matches!(*a, "--list" | "-l")) {
                return false;
            }
            if rest.iter().any(|a| a.starts_with("--unset") || matches!(*a, "--add" | "--replace-all" | "--rename-section" | "--remove-section")) {
                return true;
            }
            // `config key value` sets; `config key` reads. -f and --file take a value of their own.
            let mut positional = 0;
            let mut skip = false;
            for a in &rest {
                if skip {
                    skip = false;
                } else if matches!(*a, "-f" | "--file" | "--blob" | "--type") {
                    skip = true;
                } else if !a.starts_with('-') {
                    positional += 1;
                }
            }
            positional >= 2
        }
        _ => false,
    }
}

fn now_ms() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Starts one git process, waits for it, and logs it. The only place nyct spawns git.
fn exec(repo: &str, args: &[&str], input: Option<&str>, env: &[(&str, &str)]) -> GitResult<Output> {
    let at = now_ms();
    let started = Instant::now();
    let mut cmd = base(repo);
    cmd.args(args).envs(env.iter().copied()).stdout(Stdio::piped()).stderr(Stdio::piped());
    if input.is_some() {
        cmd.stdin(Stdio::piped());
    }
    let result = (|| -> std::io::Result<Output> {
        let mut child = cmd.spawn()?;
        if let Some(text) = input {
            // a failed write means git exited early; its stderr says why
            let _ = child.stdin.take().expect("piped stdin").write_all(text.as_bytes());
        }
        child.wait_with_output()
    })();
    let ms = started.elapsed().as_millis() as u64;
    let write = is_write(args);
    let (code, error, out) = match &result {
        Ok(out) => {
            let code = out.status.code().unwrap_or(-1);
            let error = (code != 0).then(|| String::from_utf8_lossy(&out.stderr).trim().chars().take(400).collect());
            (code, error, if write { printed(&out.stdout, &out.stderr) } else { None })
        }
        Err(e) => (-1, Some(format!("could not start git: {e}")), None),
    };
    record(LogEntry { at, args: format_args(args), code, ms, write, error, repo: repo.to_string(), by: BY.with(Cell::get), out });
    result.map_err(|e| format!("could not start git: {e}"))
}

fn base(repo: &str) -> Command {
    let mut c = Command::new("git");
    c.arg("-C")
        .arg(repo)
        .arg("-c")
        .arg("core.quotepath=off")
        .env("GIT_TERMINAL_PROMPT", "0")
        .env("GIT_EDITOR", "true")
        .env("LC_ALL", "C")
        .stdin(Stdio::null());
    c
}

fn stdout_or_err(out: Output) -> GitResult<String> {
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).into_owned())
    } else {
        Err(clean_err(&out.stderr, &out.stdout))
    }
}

/// Runs git and returns stdout; a non-zero exit becomes git's stderr.
pub fn run(repo: &str, args: &[&str]) -> GitResult<String> {
    stdout_or_err(exec(repo, args, None, &[])?)
}

/// Runs git and hands back (exit code, stdout) without treating non-zero as failure.
pub fn run_code(repo: &str, args: &[&str]) -> GitResult<(i32, String)> {
    let out = exec(repo, args, None, &[])?;
    Ok((out.status.code().unwrap_or(-1), String::from_utf8_lossy(&out.stdout).into_owned()))
}

fn run_stdin(repo: &str, args: &[&str], input: &str) -> GitResult<String> {
    stdout_or_err(exec(repo, args, Some(input), &[])?)
}

/// run_stdin with extra environment (a rewritten commit's author).
fn run_env(repo: &str, args: &[&str], input: &str, env: &[(&str, &str)]) -> GitResult<String> {
    stdout_or_err(exec(repo, args, Some(input), env)?)
}

/// Runs git and returns its combined stdout and stderr, success or not.
fn run_text(repo: &str, args: &[&str]) -> GitResult<String> {
    let out = exec(repo, args, None, &[])?;
    let text = format!("{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr)).trim().to_string();
    if out.status.success() {
        Ok(text)
    } else {
        Err(error_first(&text))
    }
}

/// Moves git's reason (from the first `error:` or `fatal:` line on) ahead of the progress lines before it, so a
/// toast that shows only the first few lines shows why it failed, not "Updating a..b" and "From host:repo".
pub(crate) fn error_first(text: &str) -> String {
    let lines: Vec<&str> = text.lines().collect();
    match lines.iter().position(|l| l.starts_with("error:") || l.starts_with("fatal:")) {
        Some(0) | None => text.to_string(),
        Some(i) => [&lines[i..], &lines[..i]].concat().join("\n"),
    }
}

fn clean_err(stderr: &[u8], stdout: &[u8]) -> String {
    let e = String::from_utf8_lossy(stderr).trim().to_string();
    if e.is_empty() {
        String::from_utf8_lossy(stdout).trim().to_string()
    } else {
        e
    }
}

// ---------- helpers the submodules share ----------

fn rev(repo: &str, spec: &str) -> Option<String> {
    run(repo, &["rev-parse", "--verify", "-q", spec]).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn has_head(repo: &str) -> bool {
    rev(repo, "HEAD").is_some()
}

fn current_branch(repo: &str) -> Option<String> {
    run(repo, &["symbolic-ref", "--short", "-q", "HEAD"]).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn upstream(repo: &str) -> Option<String> {
    run(repo, &["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn config_get(repo: &str, key: &str) -> Option<String> {
    run(repo, &["config", "--get", key]).ok().map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn no_dash(what: &str, s: &str) -> GitResult<()> {
    if s.starts_with('-') {
        Err(format!("{s} is not a valid {what}"))
    } else {
        Ok(())
    }
}

fn refuse_during_op(repo: &str, action: &str) -> GitResult<()> {
    match op_state(repo).0 {
        Some(op) => Err(format!("A {op} is in progress. Finish or abort it before you {action}.")),
        None => Ok(()),
    }
}

fn valid_branch(repo: &str, name: &str) -> GitResult<()> {
    let ok = !name.starts_with('-') && run(repo, &["check-ref-format", "--branch", name]).is_ok();
    if ok {
        Ok(())
    } else {
        Err(format!("{name} is not a valid branch name"))
    }
}

fn abs_path(repo: &str, path: &str) -> PathBuf {
    let p = Path::new(path);
    if p.is_absolute() {
        p.to_path_buf()
    } else {
        Path::new(repo).join(p)
    }
}

fn args_with<'a>(head: &[&'a str], paths: &'a [String]) -> Vec<&'a str> {
    let mut a = head.to_vec();
    a.extend(paths.iter().map(String::as_str));
    a
}
