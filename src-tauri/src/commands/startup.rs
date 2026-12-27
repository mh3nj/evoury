use crate::state::AppState;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::RwLock;
use tauri::image::Image;
use tauri::menu::{IsMenuItem, Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{App, AppHandle, Manager, State};

/// Transparent 32×32 alpha mask of the Evoury logomark (matches `src-tauri/icons/32x32.png`).
/// Only the alpha channel is stored; the RGB color is injected at runtime so the tray icon
/// can follow the active theme's `colors.logo` (default `#ef8093`).
const TRAY_ICON_SIZE: u32 = 32;
const TRAY_ICON_MASK: &[u8] = include_bytes!("../../icons/tray-mask-32.raw");
const DEFAULT_TRAY_COLOR: &str = "#ef8093";
const DEFAULT_TRAY_RGB: [u8; 3] = [0xef, 0x80, 0x93];

fn parse_hex_rgb(value: &str) -> Option<[u8; 3]> {
    let raw = value.trim().trim_start_matches('#');
    let expanded;
    let hex = if raw.len() == 3 {
        expanded = raw
            .chars()
            .flat_map(|c| [c, c])
            .collect::<String>();
        expanded.as_str()
    } else {
        raw
    };
    if hex.len() != 6 || !hex.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    let r = u8::from_str_radix(&hex[0..2], 16).ok()?;
    let g = u8::from_str_radix(&hex[2..4], 16).ok()?;
    let b = u8::from_str_radix(&hex[4..6], 16).ok()?;
    Some([r, g, b])
}

fn tray_icon_image(rgb: [u8; 3]) -> Image<'static> {
    let pixel_count = (TRAY_ICON_SIZE * TRAY_ICON_SIZE) as usize;
    let mut rgba = Vec::with_capacity(pixel_count * 4);
    for index in 0..pixel_count {
        // Defensive fallback: transparent pixel if the embedded mask were ever truncated.
        let alpha = TRAY_ICON_MASK.get(index).copied().unwrap_or(0);
        rgba.extend_from_slice(&[rgb[0], rgb[1], rgb[2], alpha]);
    }
    Image::new_owned(rgba, TRAY_ICON_SIZE, TRAY_ICON_SIZE)
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct StartupSettings {
    pub run_at_startup: bool,
    pub run_at_startup_in_tray: bool,
    pub close_to_tray: bool,
}

impl Default for StartupSettings {
    fn default() -> Self {
        StartupSettings {
            run_at_startup: false,
            run_at_startup_in_tray: false,
            close_to_tray: false,
        }
    }
}

impl StartupSettings {
    fn normalize(mut self) -> Self {
        if self.run_at_startup && self.run_at_startup_in_tray {
            self.run_at_startup_in_tray = false;
        }
        self
    }
}

pub struct StartupSettingsState(pub RwLock<StartupSettings>);

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    Ok(dir.join("startup-settings.json"))
}

fn load_startup_settings(app: &AppHandle) -> StartupSettings {
    let path = match settings_path(app) {
        Ok(p) => p,
        Err(_) => return StartupSettings::default(),
    };
    std::fs::read_to_string(&path)
        .ok()
        .and_then(|raw| serde_json::from_str::<StartupSettings>(&raw).ok())
        .map(StartupSettings::normalize)
        .unwrap_or_default()
}

fn save_startup_settings(app: &AppHandle, settings: &StartupSettings) -> Result<(), String> {
    let path = settings_path(app)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_vec_pretty(settings).map_err(|e| e.to_string())?;
    std::fs::write(path, json).map_err(|e| e.to_string())
}

fn apply_autostart(settings: &StartupSettings) -> Result<(), String> {
    let enabled = settings.run_at_startup || settings.run_at_startup_in_tray;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let args: Vec<String> = if settings.run_at_startup_in_tray {
        vec!["--tray".to_string()]
    } else {
        Vec::new()
    };
    let arg_refs: Vec<&str> = args.iter().map(String::as_str).collect();
    let mut builder = auto_launch::AutoLaunchBuilder::new();
    builder
        .set_app_name("Evoury")
        .set_app_path(&exe.to_string_lossy())
        .set_args(&arg_refs);
    let auto = builder.build().map_err(|e| e.to_string())?;
    if enabled {
        auto.enable().map_err(|e| e.to_string())?;
    } else if auto.is_enabled().unwrap_or(false) {
        auto.disable().map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

pub fn install_tray(app: &App) -> Result<(), String> {
    let menu = Menu::new(app).map_err(|e| e.to_string())?;
    let open = MenuItem::with_id(app, "open", "Open Evoury", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let quit = MenuItem::with_id(app, "quit", "Quit Evoury", true, None::<&str>)
        .map_err(|e| e.to_string())?;
    let items: [&dyn IsMenuItem<tauri::Wry>; 2] = [&open, &quit];
    menu.append_items(&items).map_err(|e| e.to_string())?;

    let default_rgb = parse_hex_rgb(DEFAULT_TRAY_COLOR).unwrap_or(DEFAULT_TRAY_RGB);
    let tray = TrayIconBuilder::with_id("evoury-tray")
        .icon(tray_icon_image(default_rgb))
        .menu(&menu)
        .tooltip("Evoury")
        .on_menu_event(|app_handle, event| match event.id.0.as_str() {
            "open" => show_main_window(app_handle),
            "quit" => app_handle.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                show_main_window(tray.app_handle());
            }
        });

    let tray = tray.build(app).map_err(|e| e.to_string())?;
    app.manage(tray);
    Ok(())
}

pub fn setup_startup(app: &mut App) -> Result<(), String> {
    let handle = app.handle().clone();
    let settings = load_startup_settings(&handle);
    if let Err(err) = apply_autostart(&settings) {
        eprintln!("Evoury autostart apply failed: {err}");
    }
    app.manage(StartupSettingsState(RwLock::new(settings.clone())));
    install_tray(app)?;
    if std::env::args().any(|arg| arg == "--tray") {
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.hide();
        }
    }
    Ok(())
}

#[tauri::command]
pub fn set_tray_color(app: AppHandle, color: String) -> Result<(), String> {
    let rgb = parse_hex_rgb(&color)
        .ok_or_else(|| format!("Invalid tray color: {color} (expected #RRGGBB)"))?;
    if let Some(tray) = app.tray_by_id("evoury-tray") {
        tray.set_icon(Some(tray_icon_image(rgb)))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn get_startup_settings(app: AppHandle) -> StartupSettings {
    app.state::<StartupSettingsState>()
        .0
        .read()
        .unwrap_or_else(|poison| poison.into_inner())
        .clone()
}

#[tauri::command]
pub fn set_startup_settings(
    app: AppHandle,
    settings: StartupSettings,
) -> Result<StartupSettings, String> {
    let settings = settings.normalize();
    save_startup_settings(&app, &settings)?;
    apply_autostart(&settings)?;
    *app.state::<StartupSettingsState>()
        .0
        .write()
        .unwrap_or_else(|poison| poison.into_inner()) = settings.clone();
    Ok(settings)
}

#[tauri::command]
pub fn cleanup_demo_data(state: State<AppState>) -> Result<usize, String> {
    state.db.cleanup_demo_data().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn reset_workspace(state: State<AppState>) -> Result<usize, String> {
    state.db.clear_workspace().map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tray_mask_matches_declared_dimensions() {
        assert_eq!(
            TRAY_ICON_MASK.len(),
            (TRAY_ICON_SIZE * TRAY_ICON_SIZE) as usize
        );
        assert_eq!(TRAY_ICON_MASK.iter().filter(|&&a| a > 0).count(), 704);
    }

    #[test]
    fn parses_theme_logo_colors() {
        assert_eq!(parse_hex_rgb("#ef8093"), Some([0xef, 0x80, 0x93]));
        assert_eq!(parse_hex_rgb("EF8093"), Some([0xef, 0x80, 0x93]));
        assert_eq!(parse_hex_rgb("#f83"), Some([0xff, 0x88, 0x33]));
        assert_eq!(parse_hex_rgb("  #1D1D1F "), Some([0x1d, 0x1d, 0x1f]));
        assert_eq!(parse_hex_rgb("rgba(1,2,3,0.5)"), None);
        assert_eq!(parse_hex_rgb("#12345"), None);
        assert_eq!(parse_hex_rgb(""), None);
    }

    #[test]
    fn builds_transparent_rgba_tray_icon() {
        let image = tray_icon_image([0xef, 0x80, 0x93]);
        assert_eq!(image.width(), TRAY_ICON_SIZE);
        assert_eq!(image.height(), TRAY_ICON_SIZE);
        let rgba = image.rgba();
        assert_eq!(rgba.len(), (TRAY_ICON_SIZE * TRAY_ICON_SIZE * 4) as usize);
        // Padding pixels are fully transparent, glyph pixels carry the theme color.
        assert_eq!(&rgba[0..4], &[0xef, 0x80, 0x93, 0]);
        let glyph = rgba.chunks_exact(4).find(|px| px[3] > 0).unwrap();
        assert_eq!(&glyph[..3], &[0xef, 0x80, 0x93]);
    }
}
