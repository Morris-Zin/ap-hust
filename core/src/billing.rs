//! Stripe subscriptions: Checkout, Customer Portal and webhooks.
//! Talks to the Stripe REST API directly to avoid a heavy SDK.
use axum::{body::Bytes, extract::State, http::{HeaderMap, StatusCode}, Json};
use chrono::{DateTime, Utc};
use hmac::{Hmac, KeyInit, Mac};
use serde::Deserialize;
use serde_json::{json, Value};
use sha2::Sha256;
use uuid::Uuid;

use crate::{auth::User, error::{AppError, AppResult}, AppState};

const API: &str = "https://api.stripe.com/v1";
const SIGNATURE_TOLERANCE_SECS: i64 = 300;

fn key(s: &AppState) -> AppResult<&str> {
    s.cfg.stripe_secret_key.as_deref().ok_or(AppError::Unavailable("billing is not configured"))
}

async fn stripe_post(s: &AppState, path: &str, form: &[(&str, String)]) -> AppResult<Value> {
    let res = s.http.post(format!("{API}{path}")).bearer_auth(key(s)?).form(form).send().await.map_err(anyhow::Error::from)?;
    let status = res.status();
    let body: Value = res.json().await.map_err(anyhow::Error::from)?;
    if !status.is_success() {
        return Err(anyhow::anyhow!("stripe {path} failed: {status} {}", body["error"]["message"]).into());
    }
    Ok(body)
}

async fn stripe_get(s: &AppState, path: &str) -> AppResult<Value> {
    let res = s.http.get(format!("{API}{path}")).bearer_auth(key(s)?).send().await.map_err(anyhow::Error::from)?;
    let status = res.status();
    let body: Value = res.json().await.map_err(anyhow::Error::from)?;
    if !status.is_success() {
        return Err(anyhow::anyhow!("stripe {path} failed: {status}").into());
    }
    Ok(body)
}

/// Find or create the Stripe customer for a user.
async fn customer_id(s: &AppState, user: &User) -> AppResult<String> {
    let existing: Option<Option<String>> = sqlx::query_scalar("select stripe_customer_id from subscriptions where user_id = $1")
        .bind(user.id)
        .fetch_optional(&s.db)
        .await?;
    if let Some(Some(id)) = existing {
        return Ok(id);
    }
    let mut form = vec![("metadata[user_id]", user.id.to_string())];
    if let Some(e) = &user.email {
        form.push(("email", e.clone()));
    }
    let c = stripe_post(s, "/customers", &form).await?;
    let id = c["id"].as_str().ok_or_else(|| anyhow::anyhow!("stripe customer without id"))?.to_string();
    sqlx::query(
        "insert into subscriptions (user_id, stripe_customer_id) values ($1, $2)
         on conflict (user_id) do update set stripe_customer_id = excluded.stripe_customer_id, updated_at = now()",
    )
    .bind(user.id)
    .bind(&id)
    .execute(&s.db)
    .await?;
    Ok(id)
}

#[derive(Deserialize)]
pub struct CheckoutBody {
    plan: String,
}

pub async fn checkout(State(s): State<AppState>, user: User, Json(b): Json<CheckoutBody>) -> AppResult<Json<Value>> {
    let price = match b.plan.as_str() {
        "pro_monthly" => s.cfg.price_pro_monthly.clone(),
        "pro_yearly" => s.cfg.price_pro_yearly.clone(),
        _ => return Err(AppError::BadRequest("plan must be pro_monthly or pro_yearly".into())),
    }
    .ok_or(AppError::Unavailable("billing is not configured"))?;
    let customer = customer_id(&s, &user).await?;
    let web = s.cfg.public_web_url.trim_end_matches('/');
    let session = stripe_post(
        &s,
        "/checkout/sessions",
        &[
            ("mode", "subscription".into()),
            ("customer", customer),
            ("client_reference_id", user.id.to_string()),
            ("line_items[0][price]", price),
            ("line_items[0][quantity]", "1".into()),
            ("allow_promotion_codes", "true".into()),
            ("subscription_data[metadata][user_id]", user.id.to_string()),
            ("success_url", format!("{web}/dashboard/?upgraded=1")),
            ("cancel_url", format!("{web}/pricing/")),
        ],
    )
    .await?;
    Ok(Json(json!({ "url": session["url"] })))
}

pub async fn portal(State(s): State<AppState>, user: User) -> AppResult<Json<Value>> {
    let customer = customer_id(&s, &user).await?;
    let web = s.cfg.public_web_url.trim_end_matches('/');
    let session = stripe_post(&s, "/billing_portal/sessions", &[("customer", customer), ("return_url", format!("{web}/dashboard/"))]).await?;
    Ok(Json(json!({ "url": session["url"] })))
}

/// Verify a `Stripe-Signature` header (`t=...,v1=...`) against the raw body.
pub fn verify_signature(secret: &str, header: &str, body: &[u8], now: i64) -> bool {
    let mut ts: Option<i64> = None;
    let mut sigs: Vec<&str> = Vec::new();
    for part in header.split(',') {
        match part.split_once('=') {
            Some(("t", v)) => ts = v.parse().ok(),
            Some(("v1", v)) => sigs.push(v),
            _ => {}
        }
    }
    let Some(ts) = ts else { return false };
    if (now - ts).abs() > SIGNATURE_TOLERANCE_SECS {
        return false;
    }
    sigs.iter().any(|sig| {
        let Ok(expected) = hex::decode(sig) else { return false };
        let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).expect("hmac accepts any key");
        mac.update(ts.to_string().as_bytes());
        mac.update(b".");
        mac.update(body);
        mac.verify_slice(&expected).is_ok() // constant time
    })
}

fn ts(v: &Value) -> Option<DateTime<Utc>> {
    v.as_i64().and_then(|t| DateTime::from_timestamp(t, 0))
}

/// Write a Stripe subscription object to our table.
async fn sync_subscription(s: &AppState, sub: &Value) -> AppResult<()> {
    let customer = sub["customer"].as_str().ok_or_else(|| anyhow::anyhow!("subscription without customer"))?;
    let status = sub["status"].as_str().unwrap_or("incomplete");
    let item = &sub["items"]["data"][0];
    let price = item["price"]["id"].as_str();
    // Newer API versions moved the period to the subscription item.
    let period_end = ts(&item["current_period_end"]).or_else(|| ts(&sub["current_period_end"]));
    let paid = matches!(status, "active" | "trialing" | "past_due");
    let user_id = sub["metadata"]["user_id"].as_str().and_then(|v| v.parse::<Uuid>().ok());

    let updated = sqlx::query(
        "update subscriptions set stripe_subscription_id = $2, plan = $3::plan, status = $4, price_id = $5,
                current_period_end = $6, cancel_at_period_end = $7, updated_at = now()
          where stripe_customer_id = $1",
    )
    .bind(customer)
    .bind(sub["id"].as_str())
    .bind(if paid { "pro" } else { "free" })
    .bind(status)
    .bind(price)
    .bind(period_end)
    .bind(sub["cancel_at_period_end"].as_bool().unwrap_or(false))
    .execute(&s.db)
    .await?
    .rows_affected();

    if updated == 0 {
        // Customer created outside our checkout: link it through metadata.
        if let Some(uid) = user_id {
            sqlx::query(
                "insert into subscriptions (user_id, stripe_customer_id, stripe_subscription_id, plan, status, price_id, current_period_end, cancel_at_period_end)
                 values ($1, $2, $3, $4::plan, $5, $6, $7, $8)
                 on conflict (user_id) do update set stripe_customer_id = excluded.stripe_customer_id,
                   stripe_subscription_id = excluded.stripe_subscription_id, plan = excluded.plan, status = excluded.status,
                   price_id = excluded.price_id, current_period_end = excluded.current_period_end,
                   cancel_at_period_end = excluded.cancel_at_period_end, updated_at = now()",
            )
            .bind(uid)
            .bind(customer)
            .bind(sub["id"].as_str())
            .bind(if paid { "pro" } else { "free" })
            .bind(status)
            .bind(price)
            .bind(period_end)
            .bind(sub["cancel_at_period_end"].as_bool().unwrap_or(false))
            .execute(&s.db)
            .await?;
        } else {
            tracing::warn!(customer, "subscription for unknown customer");
        }
    }
    Ok(())
}

pub async fn webhook(State(s): State<AppState>, headers: HeaderMap, body: Bytes) -> AppResult<StatusCode> {
    let secret = s.cfg.stripe_webhook_secret.as_deref().ok_or(AppError::Unavailable("billing is not configured"))?;
    let sig = headers.get("stripe-signature").and_then(|v| v.to_str().ok()).unwrap_or("");
    if !verify_signature(secret, sig, &body, Utc::now().timestamp()) {
        return Err(AppError::BadRequest("bad signature".into()));
    }
    let event: Value = serde_json::from_slice(&body).map_err(|_| AppError::BadRequest("bad payload".into()))?;
    let id = event["id"].as_str().ok_or_else(|| AppError::BadRequest("event without id".into()))?;
    let obj = &event["data"]["object"];

    // Idempotency: record the event first; a duplicate delivery is acknowledged and skipped.
    let mut tx = s.db.begin().await?;
    let fresh = sqlx::query("insert into stripe_events (id) values ($1) on conflict do nothing")
        .bind(id)
        .execute(&mut *tx)
        .await?
        .rows_affected()
        == 1;
    if !fresh {
        return Ok(StatusCode::OK);
    }

    match event["type"].as_str().unwrap_or("") {
        "checkout.session.completed" => {
            if let Some(sub_id) = obj["subscription"].as_str() {
                let sub = stripe_get(&s, &format!("/subscriptions/{sub_id}")).await?;
                sync_subscription(&s, &sub).await?;
            }
        }
        "customer.subscription.created" | "customer.subscription.updated" | "customer.subscription.deleted" => {
            sync_subscription(&s, obj).await?;
        }
        other => tracing::debug!(event = other, "ignored stripe event"),
    }
    // Commit the event id only after handling succeeded, so Stripe retries failures.
    tx.commit().await?;
    // Plans may have changed: drop cached entitlements (rare, and cheap to rebuild).
    s.cache.pro.clear();
    Ok(StatusCode::OK)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sign(secret: &str, t: i64, body: &[u8]) -> String {
        let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).unwrap();
        mac.update(format!("{t}.").as_bytes());
        mac.update(body);
        format!("t={t},v1={}", hex::encode(mac.finalize().into_bytes()))
    }

    #[test]
    fn signature_roundtrip() {
        let body = br#"{"id":"evt_1"}"#;
        let h = sign("whsec_test", 1_000, body);
        assert!(verify_signature("whsec_test", &h, body, 1_010));
        assert!(!verify_signature("whsec_other", &h, body, 1_010));
        assert!(!verify_signature("whsec_test", &h, b"{}", 1_010));
        assert!(!verify_signature("whsec_test", &h, body, 2_000)); // too old
        assert!(!verify_signature("whsec_test", "garbage", body, 1_000));
    }
}
