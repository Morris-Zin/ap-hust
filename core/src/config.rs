use std::env;

#[derive(Clone, Debug)]
pub struct Config {
    pub database_url: String,
    pub bind_addr: String,
    pub cors_origins: Vec<String>,
    pub supabase_url: String,
    pub jwt_secret: Option<String>,
    pub stripe_secret_key: Option<String>,
    pub stripe_webhook_secret: Option<String>,
    pub price_pro_monthly: Option<String>,
    pub price_pro_yearly: Option<String>,
    pub public_web_url: String,
    pub db_max_connections: u32,
    pub static_dir: Option<String>,
    /// Autosave write-behind interval; None writes every save straight through.
    pub autosave_flush: Option<std::time::Duration>,
}

fn opt(key: &str) -> Option<String> {
    env::var(key).ok().filter(|v| !v.trim().is_empty())
}

impl Config {
    pub fn from_env() -> anyhow::Result<Self> {
        Ok(Self {
            database_url: opt("DATABASE_URL").ok_or_else(|| anyhow::anyhow!("DATABASE_URL is required"))?,
            bind_addr: opt("BIND_ADDR").unwrap_or_else(|| "0.0.0.0:8080".into()),
            cors_origins: opt("CORS_ORIGINS")
                .unwrap_or_else(|| "http://localhost:3000".into())
                .split(',')
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect(),
            supabase_url: opt("SUPABASE_URL").unwrap_or_else(|| "http://localhost:54321".into()),
            jwt_secret: opt("SUPABASE_JWT_SECRET"),
            stripe_secret_key: opt("STRIPE_SECRET_KEY"),
            stripe_webhook_secret: opt("STRIPE_WEBHOOK_SECRET"),
            price_pro_monthly: opt("STRIPE_PRICE_PRO_MONTHLY"),
            price_pro_yearly: opt("STRIPE_PRICE_PRO_YEARLY"),
            public_web_url: opt("PUBLIC_WEB_URL").unwrap_or_else(|| "http://localhost:3000".into()),
            db_max_connections: opt("DB_MAX_CONNECTIONS").and_then(|v| v.parse().ok()).unwrap_or(10),
            static_dir: opt("STATIC_DIR"),
            autosave_flush: match opt("AUTOSAVE_FLUSH_MS").map(|v| v.parse::<u64>()) {
                None => Some(std::time::Duration::from_millis(1000)),
                Some(Ok(0)) => None,
                Some(Ok(ms)) => Some(std::time::Duration::from_millis(ms.min(10_000))),
                Some(Err(_)) => anyhow::bail!("AUTOSAVE_FLUSH_MS must be a number of milliseconds"),
            },
        })
    }
}
