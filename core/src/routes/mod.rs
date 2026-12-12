pub mod attempts;
pub mod catalog;
pub mod me;

use uuid::Uuid;

use crate::{error::AppResult, AppState};

/// True when the user has an active Pro subscription. Cached briefly; the
/// cache is cleared whenever a Stripe webhook changes a subscription.
pub async fn is_pro(s: &AppState, user: Option<Uuid>) -> AppResult<bool> {
    let Some(uid) = user else { return Ok(false) };
    if let Some(p) = s.cache.pro.get(&uid) {
        return Ok(p);
    }
    let pro: Option<bool> = sqlx::query_scalar(
        "select plan = 'pro' and status in ('active', 'trialing', 'past_due')
                and (current_period_end is null or current_period_end > now())
           from subscriptions where user_id = $1",
    )
    .bind(uid)
    .fetch_optional(&s.db)
    .await?;
    let pro = pro.unwrap_or(false);
    s.cache.pro.put(uid, pro);
    Ok(pro)
}
