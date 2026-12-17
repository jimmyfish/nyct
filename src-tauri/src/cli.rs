//! The `nyct` terminal command, off by default like VS Code's `code`. Installing it symlinks /usr/local/bin/nyct to
//! the script bundled at Contents/Resources/bin/nyct; `nyct .` then launches a second nyct, which the single-instance
//! plugin hands to the running one as an "open-repo" event (see lib.rs).

use std::path::{Path, PathBuf};

use serde::Serialize;
use tauri::{AppHandle, Manager};

#[derive(Serialize, Clone, Debug, PartialEq)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(rename_all = "lowercase")]
pub enum CliState {
    Off,
    On,
    Taken,
}

#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct Cli {
    pub state: CliState,
    pub path: String,
    pub target: Option<String>,
}

pub const CLI_LINK: &str = "/usr/local/bin/nyct";

/// The first argument after argv[0] that is not a flag (macOS can add `-psn_…`), made absolute against cwd:
/// canonicalized when it exists, else joined, so `nyct .` names the folder rather than wherever nyct runs.
pub fn path_arg(argv: &[String], cwd: &Path) -> Option<String> {
    let arg = argv.iter().skip(1).find(|a| !a.starts_with('-'))?;
    let joined = cwd.join(arg);
    let abs = std::fs::canonicalize(&joined).unwrap_or(joined);
    Some(abs.to_string_lossy().into_owned())
}

/// What is at `link`, read from the filesystem only: Off when nothing is there, On when it is a symlink to `script`,
/// Taken when anything else is (another program's nyct, a regular file, a dangling link).
pub fn status_of(link: &Path, script: &Path) -> Cli {
    let path = link.to_string_lossy().into_owned();
    let Ok(meta) = std::fs::symlink_metadata(link) else {
        return Cli { state: CliState::Off, path, target: None };
    };
    if !meta.file_type().is_symlink() {
        return Cli { state: CliState::Taken, path, target: None };
    }
    let target = std::fs::read_link(link).ok().map(|t| t.to_string_lossy().into_owned());
    let ours = match (std::fs::canonicalize(link), std::fs::canonicalize(script)) {
        (Ok(a), Ok(b)) => a == b,
        _ => false,
    };
    Cli { state: if ours { CliState::On } else { CliState::Taken }, path, target }
}

/// The bundled script, at Contents/Resources/bin/nyct (tauri.conf.json's bundle.resources).
fn script(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().resource_dir().map_err(|e| e.to_string())?.join("bin/nyct"))
}

async fn blocking<T: Send + 'static>(f: impl FnOnce() -> Result<T, String> + Send + 'static) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(f).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn cli_status(app: AppHandle) -> Result<Cli, String> {
    let script = script(&app)?;
    blocking(move || Ok(status_of(Path::new(CLI_LINK), &script))).await
}

#[tauri::command]
pub async fn cli_install(app: AppHandle, replace: bool) -> Result<Cli, String> {
    let script = script(&app)?;
    blocking(move || install(&script, replace)).await
}

#[tauri::command]
pub async fn cli_remove(app: AppHandle) -> Result<Cli, String> {
    let script = script(&app)?;
    blocking(move || remove(&script)).await
}

#[cfg(not(target_os = "macos"))]
fn install(_script: &Path, _replace: bool) -> Result<Cli, String> {
    Err("The nyct command is macOS-only for now.".into())
}

#[cfg(not(target_os = "macos"))]
fn remove(_script: &Path) -> Result<Cli, String> {
    Err("The nyct command is macOS-only for now.".into())
}

#[cfg(target_os = "macos")]
fn install(script: &Path, replace: bool) -> Result<Cli, String> {
    let link = Path::new(CLI_LINK);
    let now = status_of(link, script);
    match now.state {
        CliState::On => return Ok(now),
        CliState::Taken if !replace => return Err(format!("Another program called nyct is at {CLI_LINK}.")),
        _ => {}
    }
    match link_directly(link, script) {
        Ok(()) => {}
        // /usr/local/bin is root's on a fresh Mac: ask for an administrator password, as VS Code does
        Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied || e.kind() == std::io::ErrorKind::NotFound => {
            let cmd = format!("\"mkdir -p /usr/local/bin && ln -sfn \" & {} & \" \" & {}", quoted(&script.to_string_lossy()), quoted(CLI_LINK));
            as_admin(&cmd)?;
        }
        Err(e) => return Err(e.to_string()),
    }
    Ok(status_of(link, script))
}

#[cfg(target_os = "macos")]
fn remove(script: &Path) -> Result<Cli, String> {
    let link = Path::new(CLI_LINK);
    if status_of(link, script).state != CliState::On {
        return Err(format!("{CLI_LINK} is not nyct's."));
    }
    match std::fs::remove_file(link) {
        Ok(()) => {}
        Err(e) if e.kind() == std::io::ErrorKind::PermissionDenied => as_admin(&format!("\"rm -f \" & {}", quoted(CLI_LINK)))?,
        Err(e) => return Err(e.to_string()),
    }
    Ok(status_of(link, script))
}

/// Without a password: works when the user owns /usr/local/bin (Homebrew on Intel Macs).
#[cfg(target_os = "macos")]
fn link_directly(link: &Path, script: &Path) -> std::io::Result<()> {
    if let Some(dir) = link.parent() {
        std::fs::create_dir_all(dir)?;
    }
    if std::fs::symlink_metadata(link).is_ok() {
        std::fs::remove_file(link)?;
    }
    std::os::unix::fs::symlink(script, link)
}

/// An AppleScript string literal holding `s`.
#[cfg(target_os = "macos")]
fn applescript_str(s: &str) -> String {
    format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\""))
}

/// `s` as a shell-quoted AppleScript expression, so a path with spaces or quotes stays one word.
#[cfg(target_os = "macos")]
fn quoted(s: &str) -> String {
    format!("quoted form of {}", applescript_str(s))
}

/// Runs the shell command that the AppleScript expression `cmd` builds, as root, after the system password prompt.
/// Cancelling the prompt is "cancelled", so the window can say nothing rather than show an error.
#[cfg(target_os = "macos")]
fn as_admin(cmd: &str) -> Result<(), String> {
    let out = std::process::Command::new("/usr/bin/osascript")
        .arg("-e")
        .arg(format!("do shell script {cmd} with administrator privileges"))
        .output()
        .map_err(|e| e.to_string())?;
    if out.status.success() {
        return Ok(());
    }
    let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
    if err.contains("-128") || err.contains("User canceled") {
        return Err("cancelled".into());
    }
    Err(err)
}
