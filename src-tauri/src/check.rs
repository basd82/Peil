use serde_json::Value;

const FILTER: &str =
    "service.state.soft_state!=0&service.state.soft_state!=99&service.active_checks_enabled=y";

fn accepted(reply: &Value) -> bool {
    reply["status"] == "success"
        && reply["data"].as_array().is_some_and(|notes| {
            !notes.is_empty() && notes.iter().all(|note| note["type"] == "success")
        })
}

#[tauri::command]
pub async fn check_all(base: String, user: String, password: Option<String>) -> Result<(), String> {
    let password = match password {
        Some(p) => p,
        None => super::credential(&base, &user)?
            .get_password()
            .map_err(|_| "Meld opnieuw aan bij Icinga.")?,
    };
    let client = reqwest::Client::builder()
        .https_only(true)
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|_| "Kan geen verbinding voorbereiden.")?;
    let reply = client
        .post(format!("{base}/icingadb/services/check-now?{FILTER}"))
        .basic_auth(user, Some(password))
        .header("Accept", "application/json")
        .header("Content-Type", "application/x-www-form-urlencoded")
        .body("btn_submit=1")
        .send()
        .await
        .map_err(|_| "Geen antwoord. Controleer in Icinga of de opdracht is ontvangen.")?;
    match reply.status().as_u16() {
        401 => return Err("Meld opnieuw aan bij Icinga.".into()),
        403 => return Err("Geen toestemming voor hercontroles op deze server.".into()),
        200..=299 => (),
        code => return Err(format!("Check All niet bevestigd (HTTP {code}).")),
    }
    let data: Value = reply
        .json()
        .await
        .map_err(|_| "Icinga gaf geen geldige JSON-bevestiging.")?;
    if !accepted(&data) {
        return Err(
            "Hercontrole niet volledig bevestigd. Controleer de opdracht in Icinga.".into(),
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn only_accept_confirmed_success() {
        assert!(accepted(
            &json!({"status":"success","data":[{"type":"success"}]})
        ));
        for reply in [
            json!({"status":"success","data":[{"type":"success"},{"type":"error"}]}),
            json!({"status":"success","data":[]}),
            json!({"status":"fail"}),
            json!(null),
        ] {
            assert!(!accepted(&reply));
        }
    }
}
