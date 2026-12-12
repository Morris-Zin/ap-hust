//! AP Hust core API.
mod auth;
mod autosave;
mod billing;
mod cache;
mod config;
mod error;
mod grading;
mod models;
mod routes;

use std::{sync::Arc, time::Duration};

use axum::{extract::DefaultBodyLimit, http::{header, HeaderValue, Method}, routing::{get, post, put}, Router};
use sqlx::postgres::PgPoolOptions;
use tower_http::{
    compression::{
        predicate::{NotForContentType, Predicate, SizeAbove},
        CompressionLayer, CompressionLevel,
    },
    cors::CorsLayer,
    services::{ServeDir, ServeFile},
    trace::TraceLayer,
};

#[derive(Clone)]
pub struct AppState {
    pub db: sqlx::PgPool,
    pub cfg: Arc<config::Config>,
    pub verifier: Arc<auth::Verifier>,
    pub http: reqwest::Client,
    pub cache: Arc<cache::Cache>,
    pub autosave: Arc<autosave::Autosave>,
}

fn main() -> anyhow::Result<()> {
    let _ = dotenvy::dotenv();
    // A small, fixed number of worker threads keeps memory flat; the API is I/O bound.
    let workers = std::env::var("WORKER_THREADS").ok().and_then(|v| v.parse().ok()).unwrap_or(2);
    tokio::runtime::Builder::new_multi_thread()
        .worker_threads(workers)
        .thread_stack_size(256 * 1024)
        .enable_all()
        .build()?
        .block_on(run())
}

async fn run() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info,sqlx=warn".into()))
        .compact()
        .init();

    let cfg = Arc::new(config::Config::from_env()?);
    let db = PgPoolOptions::new()
        .max_connections(cfg.db_max_connections)
        .min_connections(1)
        // Skip the per-checkout ping: it doubles round trips to a remote pooler.
        // Broken connections still surface as errors and are replaced.
        .test_before_acquire(false)
        .idle_timeout(Duration::from_secs(300))
        .acquire_timeout(Duration::from_secs(5))
        .connect_lazy(&cfg.database_url)?;
    let http = reqwest::Client::builder().timeout(Duration::from_secs(15)).build()?;
    let state = AppState {
        verifier: auth::Verifier::new(&cfg.supabase_url, cfg.jwt_secret.as_deref(), http.clone()),
        cache: Arc::new(cache::Cache::default()),
        autosave: Arc::new(autosave::Autosave::new(cfg.autosave_flush)),
        db,
        http,
        cfg: cfg.clone(),
    };

    let flusher = tokio::spawn(state.autosave.clone().run(state.db.clone()));
    let (autosave, db) = (state.autosave.clone(), state.db.clone());

    let app = router(state);
    let listener = tokio::net::TcpListener::bind(&cfg.bind_addr).await?;
    tracing::info!(addr = %cfg.bind_addr, "listening");
    axum::serve(listener, app).with_graceful_shutdown(shutdown()).await?;

    // Write any answers still buffered before exiting.
    flusher.abort();
    let n = autosave.flush(&db).await;
    tracing::info!(attempts = n, "flushed autosave on shutdown");
    Ok(())
}

pub fn router(state: AppState) -> Router {
    let origins: Vec<HeaderValue> = state.cfg.cors_origins.iter().filter_map(|o| o.parse().ok()).collect();
    let cors = CorsLayer::new()
        .allow_origin(origins)
        .allow_methods([Method::GET, Method::POST, Method::PUT, Method::PATCH])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE, header::ACCEPT_LANGUAGE])
        .max_age(Duration::from_secs(86_400));

    use routes::{attempts, catalog, me};
    let api = Router::new()
        .route("/exams", get(catalog::exams))
        .route("/exams/{id}/tests", get(catalog::tests))
        .route("/tests/{id}", get(catalog::test))
        .route("/attempts", post(attempts::start))
        .route("/attempts/{id}", get(attempts::get))
        .route("/attempts/{id}/answers", put(attempts::save))
        .route("/attempts/{id}/submit", post(attempts::submit))
        .route("/me", get(me::get).patch(me::update))
        .route("/me/attempts", get(me::attempts))
        .route("/me/progress", get(me::progress))
        .route("/billing/checkout", post(billing::checkout))
        .route("/billing/portal", post(billing::portal))
        // Large, cacheable bodies (catalogue, test content) are pre-compressed in
        // `cache::Prepared`. Dynamic JSON is small: compress only bodies over
        // 1 KB, at the fastest level, which keeps per-request CPU and
        // compressor memory low under load.
        .layer(
            CompressionLayer::new()
                .br(true)
                .gzip(true)
                .quality(CompressionLevel::Fastest)
                .compress_when(SizeAbove::new(1024).and(NotForContentType::GRPC).and(NotForContentType::IMAGES).and(NotForContentType::SSE)),
        )
        .layer(cors);

    let static_dir = state.cfg.static_dir.clone();
    let mut app = Router::new()
        .route("/health", get(|| async { "ok" }))
        .nest("/v1", api)
        // Stripe calls this directly: no CORS, raw body for signature checks.
        .route("/webhooks/stripe", post(billing::webhook));

    // Serve the static web export from the same process: one machine, one URL.
    // Files are precompressed (.br/.gz) at build time, so serving costs no CPU.
    if let Some(dir) = static_dir {
        let files = ServeDir::new(&dir)
            .precompressed_br()
            .precompressed_gzip()
            .append_index_html_on_directories(true)
            .not_found_service(ServeFile::new(format!("{dir}/404.html")).precompressed_br().precompressed_gzip());
        app = app.fallback_service(files).layer(axum::middleware::map_response_with_state((), cache_headers));
    }

    app.layer(DefaultBodyLimit::max(256 * 1024))
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

/// Hashed build assets are immutable; pages revalidate so deploys show up at once.
async fn cache_headers(
    axum::extract::State(()): axum::extract::State<()>,
    uri: axum::http::Uri,
    mut res: axum::response::Response,
) -> axum::response::Response {
    let path = uri.path();
    if path.starts_with("/v1/") || path.starts_with("/webhooks/") || res.headers().contains_key(header::CACHE_CONTROL) {
        return res;
    }
    let value = if path.starts_with("/_next/static/") {
        "public, max-age=31536000, immutable"
    } else {
        "public, max-age=0, must-revalidate"
    };
    res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(value));
    res
}

async fn shutdown() {
    let ctrl_c = async { let _ = tokio::signal::ctrl_c().await; };
    #[cfg(unix)]
    let term = async {
        if let Ok(mut s) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            s.recv().await;
        }
    };
    #[cfg(not(unix))]
    let term = std::future::pending::<()>();
    tokio::select! { _ = ctrl_c => {}, _ = term => {} }
}
