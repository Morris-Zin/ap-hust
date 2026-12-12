//! Supabase JWT verification. Supports asymmetric signing keys via JWKS
//! (current Supabase default) and the legacy shared HS256 secret.
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use axum::{extract::FromRequestParts, http::request::Parts};
use jsonwebtoken::{decode, decode_header, jwk::JwkSet, Algorithm, DecodingKey, Validation};
use serde::Deserialize;
use sha2::{Digest, Sha256};
use tokio::sync::RwLock;
use uuid::Uuid;

use crate::{error::AppError, AppState};

#[derive(Debug, Deserialize)]
struct Claims {
    sub: Uuid,
    email: Option<String>,
    exp: u64,
}

/// An authenticated caller.
#[derive(Debug, Clone)]
pub struct User {
    pub id: Uuid,
    pub email: Option<String>,
}

/// A caller who may or may not be signed in.
pub struct MaybeUser(pub Option<User>);

pub struct Verifier {
    jwks_url: String,
    secret: Option<DecodingKey>,
    http: reqwest::Client,
    /// Decoded signing keys by kid, and when they were fetched.
    keys: RwLock<KeyState>,
    /// Tokens already verified: sha256(token) -> (user, exp). Verifying an
    /// ES256 signature costs far more CPU than the rest of a typical request,
    /// and each student sends the same token hundreds of times an hour.
    verified: Mutex<HashMap<[u8; 32], (User, u64)>>,
}

#[derive(Default)]
struct KeyState {
    keys: HashMap<String, Arc<DecodingKey>>,
    fetched_at: Option<Instant>,
    tried_at: Option<Instant>,
}

const JWKS_TTL: Duration = Duration::from_secs(600);
const JWKS_MIN_REFRESH: Duration = Duration::from_secs(30);
/// About 100 bytes each; bounded well above 20k concurrent students.
const MAX_VERIFIED: usize = 100_000;

fn now_secs() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

impl Verifier {
    pub fn new(supabase_url: &str, secret: Option<&str>, http: reqwest::Client) -> Arc<Self> {
        Arc::new(Self {
            jwks_url: format!("{}/auth/v1/.well-known/jwks.json", supabase_url.trim_end_matches('/')),
            secret: secret.and_then(|s| DecodingKey::from_secret(s.as_bytes()).ok()),
            http,
            keys: RwLock::new(KeyState::default()),
            verified: Mutex::new(HashMap::new()),
        })
    }

    async fn key(&self, kid: &str, force: bool) -> Option<Arc<DecodingKey>> {
        let usable = |k: &KeyState| {
            let fresh = k.fetched_at.is_some_and(|t| t.elapsed() < JWKS_TTL);
            let throttled = k.tried_at.is_some_and(|t| t.elapsed() < JWKS_MIN_REFRESH);
            (fresh && !force) || throttled
        };
        {
            let k = self.keys.read().await;
            if usable(&k) {
                return k.keys.get(kid).cloned();
            }
        }
        let mut k = self.keys.write().await;
        // Another request may have refreshed while we waited for the lock.
        if usable(&k) {
            return k.keys.get(kid).cloned();
        }
        k.tried_at = Some(Instant::now());
        let fetched = async { self.http.get(&self.jwks_url).send().await?.error_for_status()?.json::<JwkSet>().await }.await;
        match fetched {
            Ok(set) => {
                k.keys = set
                    .keys
                    .iter()
                    .filter_map(|j| Some((j.common.key_id.clone()?, Arc::new(DecodingKey::from_jwk(j).ok()?))))
                    .collect();
                k.fetched_at = k.tried_at;
            }
            // Keep the old keys; retry after the throttle window.
            Err(e) => tracing::warn!(error = %e, "jwks fetch failed"),
        }
        k.keys.get(kid).cloned()
    }

    pub async fn verify(&self, token: &str) -> Result<User, AppError> {
        let digest: [u8; 32] = Sha256::digest(token.as_bytes()).into();
        let now = now_secs();
        if let Some((user, exp)) = self.verified.lock().unwrap_or_else(|e| e.into_inner()).get(&digest)
            && *exp > now
        {
            return Ok(user.clone());
        }

        let header = decode_header(token).map_err(|_| AppError::Unauthorized)?;
        let key = if header.alg == Algorithm::HS256 {
            Arc::new(self.secret.clone().ok_or(AppError::Unauthorized)?)
        } else {
            let kid = header.kid.as_deref().ok_or(AppError::Unauthorized)?;
            match self.key(kid, false).await {
                Some(k) => k,
                // Key rotation: refetch once.
                None => self.key(kid, true).await.ok_or(AppError::Unauthorized)?,
            }
        };
        let mut v = Validation::new(header.alg);
        v.set_audience(&["authenticated"]);
        let data = decode::<Claims>(token, &key, &v).map_err(|_| AppError::Unauthorized)?;
        let user = User { id: data.claims.sub, email: data.claims.email };

        let mut m = self.verified.lock().unwrap_or_else(|e| e.into_inner());
        if m.len() >= MAX_VERIFIED {
            m.retain(|_, (_, exp)| *exp > now);
            if m.len() >= MAX_VERIFIED {
                m.clear();
            }
        }
        m.insert(digest, (user.clone(), data.claims.exp));
        Ok(user)
    }
}

fn bearer(parts: &Parts) -> Option<&str> {
    parts
        .headers
        .get(axum::http::header::AUTHORIZATION)?
        .to_str()
        .ok()?
        .strip_prefix("Bearer ")
}

impl FromRequestParts<AppState> for User {
    type Rejection = AppError;
    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        let token = bearer(parts).ok_or(AppError::Unauthorized)?;
        state.verifier.verify(token).await
    }
}

impl FromRequestParts<AppState> for MaybeUser {
    type Rejection = AppError;
    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        match bearer(parts) {
            None => Ok(MaybeUser(None)),
            Some(t) => state.verifier.verify(t).await.map(|u| MaybeUser(Some(u))),
        }
    }
}

/// Request locale from Accept-Language: "my" (Burmese) or "en".
pub struct Lang(pub &'static str);

impl<S: Send + Sync> FromRequestParts<S> for Lang {
    type Rejection = std::convert::Infallible;
    async fn from_request_parts(parts: &mut Parts, _: &S) -> Result<Self, Self::Rejection> {
        let my = parts
            .headers
            .get(axum::http::header::ACCEPT_LANGUAGE)
            .and_then(|v| v.to_str().ok())
            .map(|v| v.trim_start().to_ascii_lowercase().starts_with("my"))
            .unwrap_or(false);
        Ok(Lang(if my { "my" } else { "en" }))
    }
}
