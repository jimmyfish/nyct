//! repositories.toml: Home's list of recent repositories and the open tabs. The frontend owns the shape (Workspace in
//! src/types.ts); Rust stores it as it comes. No passwords live here.

use serde_json::Value;

use crate::paths::workspace_file;
use crate::settings::{read_toml, write_toml};

#[tauri::command]
pub async fn load_workspace() -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(|| read_toml(&workspace_file()?)).await.map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn save_workspace(workspace: Value) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || write_toml(&workspace_file()?, workspace)).await.map_err(|e| e.to_string())?
}
