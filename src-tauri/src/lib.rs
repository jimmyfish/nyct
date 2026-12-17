mod cli;
mod fonts;
mod git;
mod paths;
mod settings;
mod workspace;

#[cfg(test)]
mod cli_tests;
#[cfg(test)]
mod git_tests;
#[cfg(test)]
mod tests;

use std::path::Path;

use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::{Emitter, Manager};

pub use git::dump_mock;

/// commands.log in the state folder, trimmed to Settings > Data's days, from here on.
fn open_command_log() {
    let days = settings::read_file().ok().and_then(|v| settings::log_days(&v)).filter(|d| *d > 0);
    match paths::command_log_file() {
        Ok(path) => git::open_log_file(&path, days),
        Err(e) => eprintln!("nyct: no command log file: {e}"),
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // first, so a second launch (`nyct .`) hands its folder over and quits before anything else starts
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            if let Some(p) = cli::path_arg(&argv, Path::new(&cwd)) {
                let _ = app.emit("open-repo", p);
            }
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            open_command_log();
            let item = |id: &str, label: &str, accel: Option<&str>| {
                let mut b = MenuItemBuilder::with_id(id, label);
                if let Some(a) = accel { b = b.accelerator(a) }
                b.build(app)
            };
            let app_menu = SubmenuBuilder::new(app, "nyct")
                .item(&PredefinedMenuItem::about(app, Some("About nyct"), None)?)
                .separator()
                .item(&PredefinedMenuItem::hide(app, None)?)
                .item(&PredefinedMenuItem::hide_others(app, None)?)
                .separator()
                .item(&PredefinedMenuItem::quit(app, None)?)
                .build()?;
            let file = SubmenuBuilder::new(app, "File")
                .item(&item("open", "Open Repository…", Some("CmdOrCtrl+O"))?)
                .separator()
                .item(&PredefinedMenuItem::close_window(app, None)?)
                .build()?;
            let edit = SubmenuBuilder::new(app, "Edit")
                .item(&PredefinedMenuItem::undo(app, None)?)
                .item(&PredefinedMenuItem::redo(app, None)?)
                .separator()
                .item(&PredefinedMenuItem::cut(app, None)?)
                .item(&PredefinedMenuItem::copy(app, None)?)
                .item(&PredefinedMenuItem::paste(app, None)?)
                .item(&PredefinedMenuItem::select_all(app, None)?)
                .build()?;
            let view = SubmenuBuilder::new(app, "View")
                .item(&item("changes", "Changes", Some("CmdOrCtrl+1"))?)
                .item(&item("history", "History", Some("CmdOrCtrl+2"))?)
                .item(&item("graph", "Graph", Some("CmdOrCtrl+4"))?)
                .item(&item("log", "Command Log", Some("CmdOrCtrl+J"))?)
                .separator()
                .item(&item("actions", "Actions…", Some("CmdOrCtrl+Shift+P"))?)
                .item(&item("filter", "Find in History", Some("CmdOrCtrl+F"))?)
                .separator()
                .item(&item("refresh", "Refresh", Some("CmdOrCtrl+R"))?)
                .build()?;
            let branch = SubmenuBuilder::new(app, "Branch")
                .item(&item("branch", "Switch Branch…", Some("CmdOrCtrl+B"))?)
                .item(&item("new-branch", "New Branch…", Some("CmdOrCtrl+Shift+N"))?)
                .separator()
                .item(&item("merge", "Merge into Current Branch…", Some("CmdOrCtrl+Shift+M"))?)
                .item(&item("rebase", "Rebase Current Branch onto…", None)?)
                .separator()
                .item(&item("delete-branch", "Delete Branch…", None)?)
                .build()?;
            let repo = SubmenuBuilder::new(app, "Repository")
                .item(&item("fetch", "Fetch All", Some("CmdOrCtrl+Shift+F"))?)
                .item(&item("pull", "Pull", Some("CmdOrCtrl+Alt+Down"))?)
                .item(&item("push", "Push", Some("CmdOrCtrl+Alt+Up"))?)
                .item(&item("tags", "Push Tags", None)?)
                .separator()
                .item(&item("commit", "Commit", Some("CmdOrCtrl+Enter"))?)
                .item(&item("undo-commit", "Undo Last Commit", None)?)
                .item(&item("stash", "Stash All Changes…", None)?)
                .build()?;
            let window = SubmenuBuilder::new(app, "Window")
                .item(&PredefinedMenuItem::minimize(app, None)?)
                .item(&PredefinedMenuItem::maximize(app, None)?)
                .item(&PredefinedMenuItem::fullscreen(app, None)?)
                .build()?;
            let menu = MenuBuilder::new(app).items(&[&app_menu, &file, &edit, &view, &branch, &repo, &window]).build()?;
            app.set_menu(menu)?;
            app.on_menu_event(|app, event| {
                let _ = app.emit("menu", event.id().0.clone());
            });
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.set_focus();
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            git::commands::initial_repo,
            git::commands::git_tool,
            git::commands::command_log,
            git::commands::clear_log,
            git::commands::reveal,
            git::commands::open_url,
            git::commands::open_file,
            git::commands::open_terminal,
            git::commands::repo_open,
            git::commands::repo_snapshot,
            git::commands::home_heads,
            git::commands::repo_probe,
            git::commands::repo_log,
            git::commands::commit_detail,
            git::commands::diff_commit,
            git::commands::diff_worktree,
            git::commands::lineage,
            git::commands::forecast,
            git::commands::stage,
            git::commands::unstage,
            git::commands::apply_patch,
            git::commands::commit,
            git::commands::reword,
            git::commands::undo_commit,
            git::commands::discard,
            git::commands::revert,
            git::commands::cherry_pick,
            git::commands::reset,
            git::commands::switch_branch,
            git::commands::create_branch,
            git::commands::delete_branch,
            git::commands::rename_branch,
            git::commands::delete_remote_branch,
            git::commands::create_tag,
            git::commands::delete_tag,
            git::commands::push_tags,
            git::commands::merge,
            git::commands::rebase,
            git::commands::remote_op,
            git::commands::remotes_list,
            git::commands::remote_add,
            git::commands::remote_set_url,
            git::commands::remote_remove,
            git::commands::resolve,
            git::commands::conflict_sides,
            git::commands::resolve_with,
            git::commands::op_abort,
            git::commands::op_continue,
            git::commands::stash_push,
            git::commands::stash_files,
            git::commands::stash_diff,
            git::commands::stash_apply,
            git::commands::stash_restore,
            git::commands::stash_drop,
            git::commands::stash_branch,
            git::commands::submodule_list,
            git::commands::submodule_record,
            git::commands::submodule_update,
            git::commands::worktree_list,
            git::commands::worktree_add,
            git::commands::worktree_remove,
            git::commands::worktree_lock,
            git::commands::worktree_unlock,
            git::commands::worktree_prune,
            git::commands::worktree_repair,
            git::commands::identity_get,
            git::commands::identity_set,
            git::commands::identity_unset_repo,
            git::commands::ignore_read,
            git::commands::ignore_write,
            git::commands::ignore_add,
            settings::load_settings,
            settings::save_settings,
            workspace::load_workspace,
            workspace::save_workspace,
            paths::data_paths,
            fonts::list_fonts,
            cli::cli_status,
            cli::cli_install,
            cli::cli_remove,
        ])
        .run(tauri::generate_context!())
        .expect("nyct failed to start");
}
