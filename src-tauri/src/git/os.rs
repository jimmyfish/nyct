//! Files in the OS: show in Finder, open in the editor, open a terminal. Not git commands, so not in the log.

use std::ffi::OsStr;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use super::config::which;
use super::{abs_path, clean_err, GitResult};

fn os_run(program: &OsStr, args: &[&OsStr], check: bool) -> GitResult<()> {
    let name = program.to_string_lossy();
    let out = Command::new(program).args(args).stdin(Stdio::null()).output().map_err(|e| format!("could not start {name}: {e}"))?;
    if check && !out.status.success() {
        return Err(clean_err(&out.stderr, &out.stdout));
    }
    Ok(())
}

/// Shows the file in Finder, Explorer or the Linux file manager.
pub fn reveal(repo: &str, path: &str) -> GitResult<()> {
    let abs = abs_path(repo, path);
    // a deleted file can still be shown by its folder
    let target = if abs.exists() { abs } else { abs.parent().map(Path::to_path_buf).unwrap_or(abs) };
    if cfg!(target_os = "macos") {
        os_run("open".as_ref(), &["-R".as_ref(), target.as_os_str()], true)
    } else if cfg!(windows) {
        let mut arg = std::ffi::OsString::from("/select,");
        arg.push(target.as_os_str());
        // explorer exits 1 even when it works
        os_run("explorer".as_ref(), &[arg.as_os_str()], false)
    } else {
        let dir = if target.is_dir() { target.clone() } else { target.parent().map(Path::to_path_buf).unwrap_or(target) };
        os_run("xdg-open".as_ref(), &[dir.as_os_str()], true)
    }
}

/// VS Code's `code` command: on PATH, or inside the app on macOS (an app started from Finder has a short PATH).
fn code_cli() -> Option<PathBuf> {
    which("code").or_else(|| {
        let mac = PathBuf::from("/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code");
        (cfg!(target_os = "macos") && mac.is_file()).then_some(mac)
    })
}

/// Opens the file in VS Code at `line` (1-based) when its `code` command is there; otherwise in the file's default
/// app, which cannot take a line.
pub fn open_file(repo: &str, path: &str, line: Option<u32>) -> GitResult<()> {
    let abs = abs_path(repo, path);
    if !abs.exists() {
        return Err(format!("{path} is not on disk."));
    }
    if let Some(code) = code_cli() {
        let mut at = abs.clone().into_os_string();
        if let Some(n) = line {
            at.push(format!(":{n}"));
        }
        return os_run(code.as_os_str(), &["-g".as_ref(), at.as_os_str()], true);
    }
    if cfg!(target_os = "macos") {
        os_run("open".as_ref(), &[abs.as_os_str()], true)
    } else if cfg!(windows) {
        os_run("cmd".as_ref(), &["/C".as_ref(), "start".as_ref(), "".as_ref(), abs.as_os_str()], true)
    } else {
        os_run("xdg-open".as_ref(), &[abs.as_os_str()], true)
    }
}

/// A terminal window in the repository's folder.
pub fn open_terminal(repo: &str) -> GitResult<()> {
    let dir = Path::new(repo);
    if !dir.is_dir() {
        return Err(format!("{repo} is not a folder on disk."));
    }
    if cfg!(target_os = "macos") {
        os_run("open".as_ref(), &["-a".as_ref(), "Terminal".as_ref(), dir.as_os_str()], true)
    } else if cfg!(windows) {
        Command::new("cmd").args(["/C", "start", "", "cmd"]).current_dir(dir).spawn().map(|_| ()).map_err(|e| format!("could not start a terminal: {e}"))
    } else {
        // the terminal stays open after this returns: start it, do not wait for it
        Command::new("x-terminal-emulator").current_dir(dir).spawn().map(|_| ()).map_err(|e| format!("could not start a terminal: {e}"))
    }
}
