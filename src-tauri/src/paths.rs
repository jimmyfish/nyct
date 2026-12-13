//! Where nyct keeps its files, in folders that are easy to find, back up and remove.
//! - config (settings.toml, repositories.toml): `~/.config/nyct`; `$XDG_CONFIG_HOME/nyct` on Linux when that is
//!   set and absolute; `%APPDATA%\nyct` on Windows.
//! - state (commands.log): `~/.local/state/nyct`; `$XDG_STATE_HOME/nyct` on Linux when set and absolute;
//!   `%LOCALAPPDATA%\nyct` on Windows.
//!
//! On unix both folders are created 0700: repository paths and command lines are private to the user.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use serde::Serialize;

const APP_DIR: &str = "nyct";

/// An environment variable as an absolute path; unset, empty or relative is None.
fn abs_var(key: &str) -> Option<PathBuf> {
    std::env::var_os(key).map(PathBuf::from).filter(|p| p.is_absolute())
}

fn home() -> Result<PathBuf, String> {
    abs_var(if cfg!(windows) { "USERPROFILE" } else { "HOME" }).ok_or_else(|| "cannot find the home folder".into())
}

/// Creates `dir` (0700 on unix) when it is not there yet.
fn ensure(dir: PathBuf) -> Result<PathBuf, String> {
    if !dir.exists() {
        std::fs::create_dir_all(&dir).map_err(|e| format!("Could not create {}: {e}", dir.display()))?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&dir, std::fs::Permissions::from_mode(0o700));
        }
    }
    Ok(dir)
}

pub fn config_dir() -> Result<PathBuf, String> {
    let root = if cfg!(windows) {
        abs_var("APPDATA").ok_or("cannot find the AppData folder (APPDATA is not set to an absolute path)")?
    } else if cfg!(target_os = "linux") {
        match abs_var("XDG_CONFIG_HOME") {
            Some(x) => x,
            None => home()?.join(".config"),
        }
    } else {
        home()?.join(".config")
    };
    ensure(root.join(APP_DIR))
}

pub fn state_dir() -> Result<PathBuf, String> {
    let root = if cfg!(windows) {
        abs_var("LOCALAPPDATA").ok_or("cannot find the local AppData folder (LOCALAPPDATA is not set to an absolute path)")?
    } else if cfg!(target_os = "linux") {
        match abs_var("XDG_STATE_HOME") {
            Some(x) => x,
            None => home()?.join(".local").join("state"),
        }
    } else {
        home()?.join(".local").join("state")
    };
    ensure(root.join(APP_DIR))
}

/// Writes through a temp file and a rename, so a crash never leaves half a file. Each write has a temp file of its
/// own (the process and a count), in the same folder so the rename stays on one volume.
pub fn write_atomic(path: &Path, contents: &str) -> Result<(), String> {
    static WRITES: AtomicU64 = AtomicU64::new(0);
    let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    let tmp = path.with_file_name(format!(".{name}.{}.{}.tmp", std::process::id(), WRITES.fetch_add(1, Ordering::Relaxed)));
    let written = std::fs::write(&tmp, contents)
        .map_err(|e| format!("Could not write {}: {e}", tmp.display()))
        .and_then(|()| std::fs::rename(&tmp, path).map_err(|e| format!("Could not write {}: {e}", path.display())));
    if written.is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
    written
}

// Settings > Data on this Mac: the files nyct writes
#[derive(Serialize, Clone, Debug)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct DataPaths {
    pub settings: String,
    pub repositories: String,
    pub command_log: String,
}

pub fn settings_file() -> Result<PathBuf, String> {
    Ok(config_dir()?.join("settings.toml"))
}

pub fn workspace_file() -> Result<PathBuf, String> {
    Ok(config_dir()?.join("repositories.toml"))
}

pub fn command_log_file() -> Result<PathBuf, String> {
    Ok(state_dir()?.join("commands.log"))
}

#[tauri::command]
pub fn data_paths() -> Result<DataPaths, String> {
    let s = |p: PathBuf| p.to_string_lossy().into_owned();
    Ok(DataPaths { settings: s(settings_file()?), repositories: s(workspace_file()?), command_log: s(command_log_file()?) })
}
