//! Supabase JWT verification. Supports asymmetric signing keys via JWKS
//! (current Supabase default) and the legacy shared HS256 secret.
use std::{sync::Arc, time::{Duration, Instant}};

use axum::{extract::FromRequestParts, http::request::Parts};
use jsonwebtoken::{decode, decode_header, jwk::JwkSet, Algorithm, DecodingKey, Validation};
use serde::Deserialize;
use tokio::sync::RwLock;
use uuid::Uuid;

use crate::{error::AppError, AppState};

#[derive(Debug, Deserialize)]
struct Claims {
    sub: Uuid,
    email: Option<String>,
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
    jwks: RwLock<(Option<JwkSet>, Option<Instant>)>,
}

const JWKS_TTL: Duration = Duration::from_secs(600);
const JWKS_MIN_REFRESH: Duration = Duration::from_secs(30);

impl Verifier {
    pub fn new(supabase_url: &str, secret: Option<&str>, http: reqwest::Client) -> Arc<Self> {
        Arc::new(Self {
            jwks_url: format!("{}/auth/v1/.well-known/jwks.json", supabase_url.trim_end_matches('/')),
            secret: secret.and_then(|s| DecodingKey::from_secret(s.as_bytes()).ok()),
            http,
            jwks: RwLock::new((None, None)),
        })
    }

    async fn refresh(&self, force: bool) -> Option<JwkSet> {
        {
            let guard = self.jwks.read().await;
            if let (Some(set), Some(at)) = (&guard.0, guard.1) {
                let fresh = at.elapsed() < JWKS_TTL;
                let throttled = at.elapsed() < JWKS_MIN_REFRESH;
                if (fresh && !force) || throttled {
                    return Some(set.clone());
                }
            }
        }
        let fetched = async { self.http.get(&self.jwks_url).send().await?.error_for_status()?.json::<JwkSet>().await }.await;
        let mut guard = self.jwks.write().await;
        match fetched {
            Ok(set) => {
                *guard = (Some(set.clone()), Some(Instant::now()));
                Some(set)
            }
            Err(e) => {
                tracing::warn!(error = %e, "jwks fetch failed");
                guard.0.clone()
            }
        }
    }

    pub async fn verify(&self, token: &str) -> Result<User, AppError> {
        let header = decode_header(token).map_err(|_| AppError::Unauthorized)?;
        let key = if header.alg == Algorithm::HS256 {
            self.secret.clone().ok_or(AppError::Unauthorized)?
        } else {
            let kid = header.kid.as_deref().ok_or(AppError::Unauthorized)?;
            let mut jwk = self.refresh(false).await.and_then(|s| s.find(kid).cloned());
            if jwk.is_none() {
                // Key rotation: refetch once.
                jwk = self.refresh(true).await.and_then(|s| s.find(kid).cloned());
            }
            DecodingKey::from_jwk(&jwk.ok_or(AppError::Unauthorized)?).map_err(|_| AppError::Unauthorized)?
        };
        let mut v = Validation::new(header.alg);
        v.set_audience(&["authenticated"]);
        let data = decode::<Claims>(token, &key, &v).map_err(|_| AppError::Unauthorized)?;
        Ok(User { id: data.claims.sub, email: data.claims.email })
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
