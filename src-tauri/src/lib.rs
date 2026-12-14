//! Penwright iPad shell.
//! File access uses `tauri-plugin-scoped-storage` (security-scoped bookmarks).
//! Live PDF preview runs in-process via `typst` + `typst-pdf` (zero subprocesses,
//! zero network) using an in-memory project mirror plus bundled fonts & packages.

mod typst_world;

use std::sync::Arc;
use tauri::{Manager, State};
use typst_world::{CompileResponse, FilePayload, SharedTypstEngine, TypstEngine};

#[tauri::command]
fn typst_sync_files(
    engine: State<'_, SharedTypstEngine>,
    files: Vec<FilePayload>,
) -> Result<usize, String> {
    engine.sync_files(files)
}

#[tauri::command]
fn typst_update_file(
    engine: State<'_, SharedTypstEngine>,
    rel: String,
    text: Option<String>,
    base64: Option<String>,
) -> Result<(), String> {
    engine.update_file(rel, text, base64)
}

#[tauri::command]
fn typst_remove_file(
    engine: State<'_, SharedTypstEngine>,
    rel: String,
) -> Result<(), String> {
    engine.remove_file(rel)
}

#[tauri::command]
fn typst_clear_files(engine: State<'_, SharedTypstEngine>) -> Result<(), String> {
    engine.clear_files()
}

#[tauri::command]
async fn typst_compile(
    engine: State<'_, SharedTypstEngine>,
    root_rel: String,
) -> Result<CompileResponse, String> {
    let engine = Arc::clone(engine.inner());
    tauri::async_runtime::spawn_blocking(move || engine.compile(&root_rel))
        .await
        .map_err(|e| format!("Typst compile task failed: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_scoped_storage::init())
        .setup(|app| {
            let resource_dir = app.path().resource_dir().ok();
            app.manage(Arc::new(TypstEngine::new(resource_dir)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            typst_sync_files,
            typst_update_file,
            typst_remove_file,
            typst_clear_files,
            typst_compile,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Penwright iPad");
}
