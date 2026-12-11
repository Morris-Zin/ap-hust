pub mod attempts;
pub mod catalog;
pub mod me;

use uuid::Uuid;

use crate::error::AppResult;

/// True when the user has an active Pro subscription.
pub async fn is_pro(db: &sqlx::PgPool, user: Option<Uuid>) -> AppResult<bool> {
    let Some(uid) = user else { return Ok(false) };
    let pro: Option<bool> = sqlx::query_scalar(
        "select plan = 'pro' and status in ('active', 'trialing', 'past_due')
                and (current_period_end is null or current_period_end > now())
           from subscriptions where user_id = $1",
    )
    .bind(uid)
    .fetch_optional(db)
    .await?;
    Ok(pro.unwrap_or(false))
}
