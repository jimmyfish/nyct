//! settings.toml. The frontend owns the shape (camelCase keys, missing = DEFAULT_SETTINGS); Rust stores it as it
//! comes and reads only data.logDays, to trim the command log on start.

use std::path::Path;

use serde_json::{Map, Value};

use crate::paths::{settings_file, write_atomic};

/// TOML has no null: drop them (a missing key is the default anyway).
pub fn strip_nulls(v: Value) -> Value {
    match v {
        Value::Object(m) => Value::Object(m.into_iter().filter(|(_, v)| !v.is_null()).map(|(k, v)| (k, strip_nulls(v))).collect::<Map<_, _>>()),
        Value::Array(a) => Value::Array(a.into_iter().filter(|v| !v.is_null()).map(strip_nulls).collect()),
        v => v,
    }
}

/// A TOML file as JSON; a missing file is {}.
pub fn read_toml(path: &Path) -> Result<Value, String> {
    let text = match std::fs::read_to_string(path) {
        Ok(t) => t,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Value::Object(Map::new())),
        Err(e) => return Err(format!("Could not read {}: {e}", path.display())),
    };
    let doc: toml::Table = toml::from_str(&text).map_err(|e| format!("{} is not valid TOML: {e}", path.display()))?;
    serde_json::to_value(doc).map_err(|e| e.to_string())
}

/// Writes `v` (a table) as TOML. A hand-edited file that does not parse is kept beside the new one, never silently
/// replaced.
pub fn write_toml(path: &Path, v: Value) -> Result<(), String> {
    let v = strip_nulls(v);
    if !v.is_object() {
        return Err(format!("{} must hold a table", path.display()));
    }
    let text = toml::to_string_pretty(&v).map_err(|e| format!("Could not write {}: {e}", path.display()))?;
    if path.exists() && read_toml(path).is_err() {
        let _ = std::fs::copy(path, path.with_extension("toml.unreadable"));
    }
    write_atomic(path, &text)
}

pub fn read_file() -> Result<Value, String> {
    read_toml(&settings_file()?)
}

/// Settings > Data: days the command log keeps; None when unset or not a number.
pub fn log_days(v: &Value) -> Option<u64> {
    v.get("data")?.get("logDays")?.as_f64().filter(|d| *d >= 0.0).map(|d| d as u64)
}

#[tauri::command]
pub async fn load_settings() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(read_file).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_settings(settings: Value) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || write_toml(&settings_file()?, settings)).await.map_err(|e| e.to_string())?
}
