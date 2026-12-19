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
    send(
        format!("{base}/icingadb/services/check-now?{FILTER}"),
        base,
        user,
        password,
        vec![("btn_submit", "1")],
    )
    .await
}

#[tauri::command]
pub async fn object_action(
    base: String,
    user: String,
    password: Option<String>,
    target: Value,
) -> Result<(), String> {
    let field = |k: &str| target[k].as_str().unwrap_or("");
    let host = field("host");
    let service = field("name");
    let action = field("action");
    if host.is_empty() {
        return Err("Host ontbreekt".into());
    }
    let obj = if service.is_empty() {
        "host"
    } else {
        "service"
    };
    let mut data = vec![("btn_submit", "1")];
    match action {
        "check-now" => (),
        "acknowledge" | "schedule-downtime" => {
            if field("comment").trim().is_empty() {
                return Err("Commentaar ontbreekt".into());
            }
            data.push(("comment", field("comment")));
            if action == "schedule-downtime" {
                if field("start").is_empty() || field("end") <= field("start") {
                    return Err("Controleer begin en einde".into());
                }
                data.extend([
                    ("start", field("start")),
                    ("end", field("end")),
                    ("child_options", "0"),
                    ("flexible", "0"),
                ]);
                if service.is_empty() {
                    data.push(("all_services", "0"));
                }
            } else {
                data.extend([("notify", "0"), ("sticky", "0"), ("persistent", "0")]);
            }
        }
        _ => return Err("Onbekende actie".into()),
    }
    let mut url = reqwest::Url::parse(&format!("{base}/icingadb/{obj}/{action}"))
        .map_err(|_| "Ongeldig adres")?;
    if service.is_empty() {
        url.query_pairs_mut().append_pair("name", host);
    } else {
        url.query_pairs_mut()
            .append_pair("name", service)
            .append_pair("host.name", host);
    }
    send(url.to_string(), base, user, password, data).await
}

async fn send(
    url: String,
    base: String,
    user: String,
    password: Option<String>,
    data: Vec<(&str, &str)>,
) -> Result<(), String> {
    let password = super::session::password(&base, &user, password)?;
    let client = reqwest::Client::builder()
        .https_only(true)
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(30))
        .build()
        .map_err(|_| "Kan geen verbinding voorbereiden.")?;
    let reply = client
        .post(url)
        .basic_auth(user, Some(password))
        .header("Accept", "application/json")
        .header("Content-Type", "application/x-www-form-urlencoded")
        .form(&data)
        .send()
        .await
        .map_err(|_| "Geen antwoord. Controleer in Icinga of de opdracht is ontvangen.")?;
    match reply.status().as_u16() {
        401 => return Err("Meld opnieuw aan bij Icinga.".into()),
        403 => return Err("Geen toestemming voor deze actie op deze server.".into()),
        200..=299 => (),
        code => return Err(format!("Opdracht niet bevestigd (HTTP {code}).")),
    }
    let data: Value = reply
        .json()
        .await
        .map_err(|_| "Icinga gaf geen geldige JSON-bevestiging.")?;
    if !accepted(&data) {
        return Err("Opdracht niet volledig bevestigd. Controleer de opdracht in Icinga.".into());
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
