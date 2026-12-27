//! SSRF-safe Rust AI proxy command supporting cloud allowlisted HTTPS APIs and local loopback LLMs.

use serde::{Deserialize, Serialize};
use url::Url;

const ALLOWED_CLOUD_HOSTS: &[&str] = &[
    "api.openai.com",
    "api.anthropic.com",
    "generativelanguage.googleapis.com",
    "api.x.ai",
    "api.deepseek.com",
    "openrouter.ai",
    "api.groq.com",
    "api.mistral.ai",
];

fn validate_endpoint(raw: &str) -> Result<Url, String> {
    let parsed = Url::parse(raw).map_err(|e| format!("Invalid URL: {e}"))?;
    let host = parsed.host_str().ok_or("Missing host")?.to_ascii_lowercase();
    let is_loopback = host == "localhost" || host == "127.0.0.1" || host == "::1";
    if is_loopback && (parsed.scheme() == "http" || parsed.scheme() == "https") {
        return Ok(parsed);
    }
    if parsed.scheme() != "https" {
        return Err("Cloud AI endpoints must use HTTPS".into());
    }
    if !ALLOWED_CLOUD_HOSTS.contains(&host.as_str()) {
        return Err(format!("Blocked non-allowlisted AI host: {host}"));
    }
    Ok(parsed)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiProxyRequest {
    pub endpoint: String,
    pub protocol: String, // "openai" | "anthropic"
    pub api_key: Option<String>,
    pub body: serde_json::Value,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AiProxyResponse {
    pub status: u16,
    pub data: serde_json::Value,
}

#[tauri::command]
pub async fn ai_chat_proxy(req: AiProxyRequest) -> Result<AiProxyResponse, String> {
    let url = validate_endpoint(&req.endpoint)?;
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(90))
        .build()
        .map_err(|e| e.to_string())?;

    let mut builder = client
        .post(url)
        .header("content-type", "application/json")
        .json(&req.body);

    if let Some(key) = req.api_key.as_deref().map(str::trim).filter(|k| !k.is_empty()) {
        if req.protocol == "anthropic" {
            builder = builder
                .header("x-api-key", key)
                .header("anthropic-version", "2023-06-01");
        } else {
            builder = builder.bearer_auth(key);
        }
    }

    let resp = builder.send().await.map_err(|e| e.to_string())?;
    let status = resp.status().as_u16();
    let data: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    Ok(AiProxyResponse { status, data })
}
