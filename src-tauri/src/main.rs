// Timrå Drills - Tauri backend: native file dialogs and file I/O.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use base64::{engine::general_purpose::STANDARD, Engine as _};
use serde::Serialize;
use std::path::PathBuf;
use tauri::Manager;

#[derive(Serialize)]
struct OpenedFile {
    path: String,
    content: String,
}

/// Documents\Timrå Drills - created on first use and used as default folder.
fn drills_dir(app: &tauri::AppHandle) -> Option<PathBuf> {
    let dir = app.path().document_dir().ok()?.join("Timrå Drills");
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir)
}

#[tauri::command]
async fn save_drill_dialog(
    app: tauri::AppHandle,
    default_name: String,
    content: String,
) -> Result<Option<String>, String> {
    let mut dlg = rfd::AsyncFileDialog::new()
        .set_title("Save drill")
        .add_filter("Timrå drill", &["drill", "json"])
        .set_file_name(default_name);
    if let Some(d) = drills_dir(&app) {
        dlg = dlg.set_directory(d);
    }
    match dlg.save_file().await {
        Some(h) => {
            let p = h.path().to_path_buf();
            std::fs::write(&p, content).map_err(|e| e.to_string())?;
            Ok(Some(p.to_string_lossy().into_owned()))
        }
        None => Ok(None),
    }
}

#[tauri::command]
async fn write_text_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(&path, content).map_err(|e| e.to_string())
}

#[tauri::command]
async fn open_drill_dialog(app: tauri::AppHandle) -> Result<Option<OpenedFile>, String> {
    let mut dlg = rfd::AsyncFileDialog::new()
        .set_title("Open drill")
        .add_filter("Timrå drill", &["drill", "json"]);
    if let Some(d) = drills_dir(&app) {
        dlg = dlg.set_directory(d);
    }
    match dlg.pick_file().await {
        Some(h) => {
            let p = h.path().to_path_buf();
            let content = std::fs::read_to_string(&p).map_err(|e| e.to_string())?;
            Ok(Some(OpenedFile {
                path: p.to_string_lossy().into_owned(),
                content,
            }))
        }
        None => Ok(None),
    }
}

#[tauri::command]
async fn save_png_dialog(
    app: tauri::AppHandle,
    default_name: String,
    data_base64: String,
) -> Result<Option<String>, String> {
    let raw = data_base64
        .split_once(',')
        .map(|(_, b)| b)
        .unwrap_or(&data_base64);
    let bytes = STANDARD.decode(raw).map_err(|e| e.to_string())?;
    let mut dlg = rfd::AsyncFileDialog::new()
        .set_title("Export PNG")
        .add_filter("PNG image", &["png"])
        .set_file_name(default_name);
    if let Some(d) = drills_dir(&app) {
        dlg = dlg.set_directory(d);
    }
    match dlg.save_file().await {
        Some(h) => {
            let p = h.path().to_path_buf();
            std::fs::write(&p, bytes).map_err(|e| e.to_string())?;
            Ok(Some(p.to_string_lossy().into_owned()))
        }
        None => Ok(None),
    }
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            save_drill_dialog,
            write_text_file,
            open_drill_dialog,
            save_png_dialog
        ])
        .run(tauri::generate_context!())
        .expect("error while running Timrå Drills");
}
