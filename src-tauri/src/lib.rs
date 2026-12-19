#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod check;
mod session;
#[cfg(desktop)]
use tauri::{
    menu::MenuBuilder,
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

#[tauri::command]
async fn status(
    base: String,
    user: String,
    password: Option<String>,
    db: bool,
    remember: bool,
) -> Result<Vec<serde_json::Value>, String> {
    let supplied = password.is_some();
    let password = session::password(&base, &user, password)?;
    let client = reqwest::Client::builder()
        .https_only(true)
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?;
    let mut result = Vec::new();
    for obj in ["host", "service"] {
        let path = if db { "icingadb" } else { "monitoring/list" };
        let mut columns = if db {
            vec!["host.name".to_string()]
        } else {
            vec!["host_name".to_string()]
        };
        if obj == "service" {
            if db {
                columns.push("service.active_checks_enabled".into());
            }
            columns.push(
                if db {
                    "service.name"
                } else {
                    "service_description"
                }
                .into(),
            )
        }
        if db {
            for key in ["soft_state", "output", "is_acknowledged", "in_downtime"] {
                columns.push(format!("{obj}.state.{key}"))
            }
        } else {
            for key in ["state", "output", "acknowledged", "in_downtime"] {
                columns.push(format!("{obj}_{key}"))
            }
        }
        let response = client
            .get(format!("{base}/{path}/{obj}s"))
            .query(&[("format", "json"), ("columns", &columns.join(","))])
            .basic_auth(&user, Some(&password))
            .header("Accept", "application/json")
            .send()
            .await
            .map_err(|_| "Verbinding mislukt. Controleer het adres en TLS.")?;
        if !response.status().is_success() {
            return Err(format!("Icinga HTTP {}", response.status()));
        }
        result.push(
            response
                .json()
                .await
                .map_err(|_| "Geen JSON ontvangen. Controleer Basic Auth.")?,
        );
    }
    if supplied && remember {
        credential(&base, &user)?
            .set_password(&password)
            .map_err(|_| "Opslaan in de sleutelhanger is mislukt.")?;
    }
    if supplied && remember {
        session::update(base, user, Some(password));
    }
    Ok(result)
}

fn credential(base: &str, user: &str) -> Result<keyring::Entry, String> {
    let id = serde_json::json!([base, user]).to_string();
    keyring::Entry::new("net.dikkenberg.peil", &id).map_err(|_| "Sleutelhanger niet beschikbaar".into())
}

#[tauri::command]
async fn forget(base: String, user: String) -> Result<(), String> {
    session::update(base.clone(), user.clone(), None);
    match credential(&base, &user)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        _ => Err("Wachtwoord kon niet worden verwijderd".into()),
    }
}

#[cfg(desktop)]
#[tauri::command]
fn startup(app: tauri::AppHandle, enabled: Option<bool>) -> Result<bool, String> {
    use tauri_plugin_autostart::ManagerExt;
    let manager = app.autolaunch();
    if let Some(on) = enabled {
        (if on {
            manager.enable()
        } else {
            manager.disable()
        })
        .map_err(|e| e.to_string())?;
    }
    manager.is_enabled().map_err(|e| e.to_string())
}

#[cfg(desktop)]
#[tauri::command]
fn indicator(app: tauri::AppHandle, level: u8, count: usize) {
    if let Some(tray) = app.tray_by_id("peil") {
        #[cfg(target_os = "macos")]
        let _ = tray.set_title(Some(if level > 3 {
            format!("{count}?")
        } else {
            count.to_string()
        }));
        let rgb = match level {
            0 => [34, 197, 125],
            1 => [255, 174, 28],
            2 => [244, 62, 81],
            3 => [162, 99, 245],
            _ => [150, 160, 174],
        };
        let mut bytes = Vec::new();
        for y in -16..16 {
            for x in -16..16 {
                bytes.extend_from_slice(&rgb);
                bytes.push(if x * x + y * y < 170 { 255 } else { 0 });
            }
        }
        let _ = tray.set_icon(Some(tauri::image::Image::new_owned(bytes, 32, 32)));
        let _ = tray.set_tooltip(Some(if level > 3 {
            "Peil · Status onvolledig".into()
        } else {
            format!("Peil · {count} problemen")
        }));
    }
}
#[cfg(desktop)]
fn show(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}
#[tauri::command]
async fn sound(critical: bool) -> Result<bool, String> {
    #[cfg(target_os = "macos")]
    {
        let file = if critical { "Sosumi" } else { "Ping" };
        let result = std::process::Command::new("/usr/bin/afplay")
            .arg(format!("/System/Library/Sounds/{file}.aiff"))
            .status()
            .map_err(|_| "Geluid kon niet starten")?;
        return Ok(result.success());
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = critical;
        Ok(false)
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(mobile)]
    let builder =
        builder
            .plugin(tauri_plugin_opener::init())
            .invoke_handler(tauri::generate_handler![
                sound,
                check::check_all,
                check::object_action,
                status,
                forget
            ]);
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_autostart::Builder::new()
                .arg("--hidden")
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            sound,
            check::check_all,
            check::object_action,
            status,
            indicator,
            startup,
            forget
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            if !std::env::args().any(|a| a == "--hidden") {
                show(app.handle());
            }
            let menu = MenuBuilder::new(app)
                .text("open", "Open Peil")
                .text("quit", "Stop Peil")
                .build()?;
            TrayIconBuilder::with_id("peil")
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if matches!(
                        event,
                        TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        }
                    ) {
                        show(tray.app_handle())
                    }
                })
                .build(app)?;
            Ok(())
        })
        .on_window_event(|w, e| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = e {
                api.prevent_close();
                let _ = w.hide();
            }
        });
    builder
        .run(tauri::generate_context!())
        .expect("Peil kon niet starten");
}
