use std::{
    collections::HashMap,
    sync::{LazyLock, Mutex},
};
type Cache = Mutex<HashMap<(String, String), String>>;
static CACHE: LazyLock<Cache> = LazyLock::new(Default::default);
fn read(
    cache: &Cache,
    base: &str,
    user: &str,
    fetch: impl FnOnce() -> Result<String, String>,
) -> Result<String, String> {
    let mut map = cache.lock().map_err(|_| "Sessie niet beschikbaar")?;
    let key = (base.to_owned(), user.to_owned());
    if let Some(value) = map.get(&key) {
        return Ok(value.clone());
    }
    let value = fetch()?;
    map.insert(key, value.clone());
    Ok(value)
}
pub fn password(base: &str, user: &str, input: Option<String>) -> Result<String, String> {
    if let Some(p) = input {
        return Ok(p);
    }
    read(&CACHE, base, user, || {
        super::credential(base, user)?
            .get_password()
            .map_err(|_| "Geen toegang tot het opgeslagen wachtwoord. Meld opnieuw aan.".into())
    })
}
pub fn update(base: String, user: String, value: Option<String>) {
    let mut map = CACHE.lock().unwrap_or_else(|e| e.into_inner());
    let key = (base, user);
    if let Some(p) = value {
        map.insert(key, p);
    } else {
        map.remove(&key);
    }
}
#[test]
fn read_once_per_server_and_account() {
    let map = Cache::default();
    let calls = std::cell::Cell::new(0);
    let fetch = || {
        calls.set(calls.get() + 1);
        Ok("test".into())
    };
    for _ in 0..5 {
        read(&map, "a", "u", fetch).unwrap();
    }
    assert_eq!(calls.get(), 1);
    read(&map, "b", "u", fetch).unwrap();
    read(&map, "a", "v", fetch).unwrap();
    assert_eq!(calls.get(), 3);
}
