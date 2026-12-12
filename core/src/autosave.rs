//! Write-behind autosave.
//!
//! Autosave is most of the API traffic during an exam: every student sends
//! their answers every few seconds. Writing each one straight to Postgres
//! costs a pooled connection, a round trip and a full jsonb row rewrite per
//! request, so a few thousand students exhaust a small pool.
//!
//! Instead, saves are checked against an in-memory record of open attempts
//! (owner and deadline), merged into a pending map, and flushed for all
//! attempts at once in a single UPDATE every `AUTOSAVE_FLUSH_MS` (default
//! 1000 ms). Repeated saves of one attempt within an interval become one row
//! write. Submitting or resuming an attempt takes its pending answers first,
//! so nothing acknowledged is ever lost by grading.
//!
//! Durability: the web client keeps its draft in localStorage and resends the
//! full answer set on every save and before submitting, so a crash loses at
//! most one interval that the next save restores. Pending answers are flushed
//! on graceful shutdown. With more than one machine, set
//! `AUTOSAVE_FLUSH_MS=0` to write through (the pre-batching behaviour).
use std::{
    collections::HashMap,
    sync::Mutex,
    time::Duration,
};

use chrono::{DateTime, Utc};
use serde_json::{Map, Value};
use uuid::Uuid;

use crate::error::{AppError, AppResult};

/// Answers saved shortly after the timer ends still count (network lag).
pub const GRACE_SECS: i64 = 120;
/// Rows per UPDATE statement when flushing.
const BATCH: usize = 1000;
/// Bound on buffered answers per attempt.
const MAX_PENDING_KEYS: usize = 1000;
/// Hard bound on tracked attempts; far above 20k concurrent students.
const MAX_OPEN: usize = 200_000;

struct Open {
    user_id: Uuid,
    /// expires_at + grace.
    deadline: DateTime<Utc>,
    pending: Option<Map<String, Value>>,
}

pub struct Autosave {
    open: Mutex<HashMap<Uuid, Open>>,
    /// Held while a flush writes, so a submit can wait for in-flight answers.
    flushing: tokio::sync::Mutex<()>,
    pub interval: Option<Duration>,
}

pub enum Saved {
    /// Buffered; will be flushed.
    Buffered,
    /// The attempt is not known in memory: the caller must look it up.
    Unknown(Map<String, Value>),
}

impl Autosave {
    pub fn new(interval: Option<Duration>) -> Self {
        Self { open: Mutex::new(HashMap::new()), flushing: tokio::sync::Mutex::new(()), interval }
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<Uuid, Open>> {
        self.open.lock().unwrap_or_else(|e| e.into_inner())
    }

    /// Record an open attempt so its saves need no database lookup.
    pub fn remember(&self, id: Uuid, user_id: Uuid, expires_at: DateTime<Utc>) {
        if self.interval.is_none() {
            return;
        }
        let mut m = self.lock();
        if m.len() >= MAX_OPEN && !m.contains_key(&id) {
            let now = Utc::now();
            m.retain(|_, o| o.deadline > now || o.pending.is_some());
            if m.len() >= MAX_OPEN {
                return; // Fall back to looking it up on each save.
            }
        }
        let deadline = expires_at + chrono::Duration::seconds(GRACE_SECS);
        m.entry(id).or_insert(Open { user_id, deadline, pending: None });
    }

    /// Buffer answers for a known open attempt.
    pub fn save(&self, id: Uuid, user_id: Uuid, answers: Map<String, Value>) -> AppResult<Saved> {
        let mut m = self.lock();
        let Some(o) = m.get_mut(&id) else { return Ok(Saved::Unknown(answers)) };
        if o.user_id != user_id {
            return Err(AppError::NotFound);
        }
        if o.deadline <= Utc::now() {
            return Err(AppError::Conflict("attempt is closed"));
        }
        let p = o.pending.get_or_insert_with(Map::new);
        p.extend(answers);
        // Keys are question ids; a real test has a few hundred at most.
        if p.len() > MAX_PENDING_KEYS {
            o.pending = None;
            return Err(AppError::BadRequest("too many answers".into()));
        }
        Ok(Saved::Buffered)
    }

    /// Pending answers for an attempt, without removing them.
    pub fn peek(&self, id: Uuid) -> Option<Map<String, Value>> {
        self.lock().get(&id).and_then(|o| o.pending.clone())
    }

    /// Stop tracking an attempt and return its unflushed answers. Waits for
    /// any flush in progress so answers it carries are already in the row.
    pub async fn take(&self, id: Uuid) -> Option<Map<String, Value>> {
        let _g = self.flushing.lock().await;
        self.lock().remove(&id).and_then(|o| o.pending)
    }

    /// Write all pending answers. Returns the number of attempts written.
    pub async fn flush(&self, db: &sqlx::PgPool) -> usize {
        let _g = self.flushing.lock().await;
        let batch: Vec<(Uuid, Map<String, Value>)> = {
            let mut m = self.lock();
            let now = Utc::now();
            // Forget attempts that are long past their deadline.
            m.retain(|_, o| o.pending.is_some() || o.deadline + chrono::Duration::hours(1) > now);
            m.iter_mut().filter_map(|(id, o)| o.pending.take().map(|p| (*id, p))).collect()
        };
        let total = batch.len();
        let mut chunks = batch.into_iter().peekable();
        while chunks.peek().is_some() {
            let chunk: Vec<(Uuid, Map<String, Value>)> = chunks.by_ref().take(BATCH).collect();
            let ids: Vec<Uuid> = chunk.iter().map(|c| c.0).collect();
            let deltas: Vec<Value> = chunk.iter().map(|c| Value::Object(c.1.clone())).collect();
            let r = sqlx::query(
                "update attempts a set answers = a.answers || v.delta
                   from unnest($1::uuid[], $2::jsonb[]) as v(id, delta)
                  where a.id = v.id and a.status = 'in_progress'",
            )
            .bind(&ids)
            .bind(&deltas)
            .execute(db)
            .await;
            if let Err(e) = r {
                tracing::error!(error = %e, rows = chunk.len(), "autosave flush failed; will retry");
                // Put the answers back under anything newer that arrived meanwhile.
                let mut m = self.lock();
                for (id, old) in chunk {
                    if let Some(o) = m.get_mut(&id) {
                        let mut merged = old;
                        if let Some(newer) = o.pending.take() {
                            merged.extend(newer);
                        }
                        o.pending = Some(merged);
                    }
                }
            }
        }
        total
    }

    /// Flush on a timer until the process stops.
    pub async fn run(self: std::sync::Arc<Self>, db: sqlx::PgPool) {
        let Some(every) = self.interval else { return };
        let mut tick = tokio::time::interval(every);
        tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        loop {
            tick.tick().await;
            self.flush(&db).await;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn answers(v: Value) -> Map<String, Value> {
        v.as_object().unwrap().clone()
    }

    #[tokio::test]
    async fn buffers_merges_and_checks_owner_and_deadline() {
        let a = Autosave::new(Some(Duration::from_secs(1)));
        let (id, me, other) = (Uuid::new_v4(), Uuid::new_v4(), Uuid::new_v4());
        assert!(matches!(a.save(id, me, answers(json!({"q1": "A"}))).unwrap(), Saved::Unknown(_)));

        a.remember(id, me, Utc::now() + chrono::Duration::minutes(30));
        assert!(matches!(a.save(id, me, answers(json!({"q1": "A", "q2": "B"}))).unwrap(), Saved::Buffered));
        assert!(matches!(a.save(id, me, answers(json!({"q2": "C"}))).unwrap(), Saved::Buffered));
        assert!(matches!(a.save(id, other, answers(json!({"q1": "D"}))), Err(AppError::NotFound)));
        assert_eq!(a.peek(id).unwrap(), answers(json!({"q1": "A", "q2": "C"})));

        assert_eq!(a.take(id).await.unwrap(), answers(json!({"q1": "A", "q2": "C"})));
        assert!(a.peek(id).is_none());

        let late = Uuid::new_v4();
        a.remember(late, me, Utc::now() - chrono::Duration::seconds(GRACE_SECS + 1));
        assert!(matches!(a.save(late, me, answers(json!({"q1": "A"}))), Err(AppError::Conflict(_))));
    }
}
