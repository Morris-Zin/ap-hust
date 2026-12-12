use axum::{extract::{Path, State}, http::StatusCode, Json};
use chrono::{DateTime, Duration, Utc};
use serde::Deserialize;
use serde_json::{json, Map, Value};
use uuid::Uuid;

use std::collections::HashMap;

use crate::{
    auth::{Lang, User},
    autosave::{Saved, GRACE_SECS},
    cache::Key,
    error::{AppError, AppResult},
    grading::{self, KeyedQuestion},
    models::{AttemptResult, QuestionResult, StartedAttempt},
    routes::catalog::{check_access, load_keys},
    AppState,
};

const MAX_ANSWERS: usize = 400;

#[derive(Deserialize)]
pub struct StartBody {
    test_id: Uuid,
}

#[derive(sqlx::FromRow)]
struct OpenRow {
    id: Uuid,
    started_at: DateTime<Utc>,
    expires_at: DateTime<Utc>,
    answers: Value,
}

/// Start the test, or resume the open attempt. One query in the common case.
pub async fn start(State(s): State<AppState>, user: User, Json(b): Json<StartBody>) -> AppResult<Json<StartedAttempt>> {
    let test = check_access(&s, Some(user.id), b.test_id, "en").await?;
    for _ in 0..2 {
        let a: OpenRow = sqlx::query_as(
            "insert into attempts (user_id, test_id, expires_at) values ($1, $2, now() + make_interval(mins => $3))
             on conflict (user_id, test_id) where status = 'in_progress' do update set user_id = excluded.user_id
             returning id, started_at, expires_at, answers",
        )
        .bind(user.id)
        .bind(b.test_id)
        .bind(test.duration_minutes as i32)
        .fetch_one(&s.db)
        .await?;
        if a.expires_at + Duration::seconds(GRACE_SECS) > Utc::now() {
            s.autosave.remember(a.id, user.id, a.expires_at);
            let mut answers = a.answers;
            // Answers buffered since the last flush.
            if let (Some(pending), Some(obj)) = (s.autosave.peek(a.id), answers.as_object_mut()) {
                obj.extend(pending);
            }
            return Ok(Json(StartedAttempt { id: a.id, test_id: b.test_id, started_at: a.started_at, expires_at: a.expires_at, answers }));
        }
        // The open attempt's time is up: close it, then start a fresh one.
        grade_attempt(&s, user.id, a.id).await?;
    }
    Err(AppError::Conflict("could not start the attempt"))
}

#[derive(Deserialize)]
pub struct SaveBody {
    answers: Map<String, Value>,
}

/// Autosave: merges the given answers into the attempt. Buffered in memory and
/// written in batches (see `autosave`); no database work for a known attempt.
pub async fn save(State(s): State<AppState>, user: User, Path(id): Path<Uuid>, Json(b): Json<SaveBody>) -> AppResult<StatusCode> {
    if b.answers.len() > MAX_ANSWERS {
        return Err(AppError::BadRequest("too many answers".into()));
    }
    let answers = if s.autosave.interval.is_some() {
        match s.autosave.save(id, user.id, b.answers)? {
            Saved::Buffered => return Ok(StatusCode::NO_CONTENT),
            Saved::Unknown(a) => a,
        }
    } else {
        b.answers
    };

    if s.autosave.interval.is_some() {
        // First save of this attempt since the process started: look it up once.
        let row: Option<(Uuid, String, DateTime<Utc>)> =
            sqlx::query_as("select user_id, status::text, expires_at from attempts where id = $1")
                .bind(id)
                .fetch_optional(&s.db)
                .await?;
        let Some((owner, status, expires_at)) = row else { return Err(AppError::NotFound) };
        if owner != user.id {
            return Err(AppError::NotFound);
        }
        if status != "in_progress" || expires_at + Duration::seconds(GRACE_SECS) <= Utc::now() {
            return Err(AppError::Conflict("attempt is closed"));
        }
        s.autosave.remember(id, user.id, expires_at);
        if let Saved::Buffered = s.autosave.save(id, user.id, answers)? {
            return Ok(StatusCode::NO_CONTENT);
        }
        return Err(AppError::Unavailable("too many open attempts"));
    }

    // Write-through mode.
    let done = sqlx::query(
        "update attempts set answers = answers || $3
          where id = $1 and user_id = $2 and status = 'in_progress'
            and expires_at + make_interval(secs => $4) > now()",
    )
    .bind(id)
    .bind(user.id)
    .bind(Value::Object(answers))
    .bind(GRACE_SECS as f64)
    .execute(&s.db)
    .await?
    .rows_affected();
    if done == 0 {
        let exists: Option<String> = sqlx::query_scalar("select status::text from attempts where id = $1 and user_id = $2")
            .bind(id)
            .bind(user.id)
            .fetch_optional(&s.db)
            .await?;
        return Err(match exists {
            None => AppError::NotFound,
            Some(_) => AppError::Conflict("attempt is closed"),
        });
    }
    Ok(StatusCode::NO_CONTENT)
}

pub async fn submit(State(s): State<AppState>, user: User, lang: Lang, Path(id): Path<Uuid>) -> AppResult<Json<AttemptResult>> {
    grade_attempt(&s, user.id, id).await?;
    get(State(s), user, lang, Path(id)).await
}

/// Grade objective questions and store the result. Idempotent: a closed attempt is left as is.
pub async fn grade_attempt(s: &AppState, user_id: Uuid, id: Uuid) -> AppResult<()> {
    // Answers still buffered by autosave are graded and written with the result.
    let pending = s.autosave.take(id).await;
    // No transaction: the final UPDATE only applies while the attempt is still
    // open, so a concurrent submit of the same attempt is a no-op. Two round
    // trips instead of four matters with a remote database.
    let row: Option<(Uuid, String, Value)> =
        sqlx::query_as("select test_id, status::text, answers from attempts where id = $1 and user_id = $2")
            .bind(id)
            .bind(user_id)
            .fetch_optional(&s.db)
            .await?;
    let (test_id, status, mut answers) = row.ok_or(AppError::NotFound)?;
    if status != "in_progress" {
        return Ok(());
    }
    if let (Some(p), Some(obj)) = (pending, answers.as_object_mut()) {
        obj.extend(p);
    }
    let test = load_keys(s, test_id, None).await?;
    let exam = &test.exam_id;

    let mut results = Vec::with_capacity(test.keys.len());
    let mut items = Vec::with_capacity(test.keys.len());
    let mut pending = false;
    for k in &test.keys {
        let kq = KeyedQuestion { qtype: k.qtype.clone(), section: k.section.clone(), answer: k.answer.clone(), points: k.points };
        let response = answers.get(k.id.to_string());
        let g = grading::grade(&kq, response);
        let rubric = grading::is_rubric(&kq.qtype);
        // Unanswered rubric questions score zero rather than waiting on the assessor.
        let waiting = rubric && response.is_some_and(|r| !r.is_null());
        pending |= waiting;
        items.push((kq.section.clone(), g.points, kq.points, waiting));
        results.push(QuestionResult {
            question_id: k.id,
            response: response.cloned().unwrap_or(Value::Null),
            correct: g.correct,
            points_awarded: g.points,
            correct_answer: Value::Null, // filled in at read time
            explanation: None,
            feedback: None,
        });
    }
    let sections = grading::tally(exam, &items);
    let band = grading::overall(exam, &sections);
    let raw: f32 = sections.iter().map(|x| x.raw).sum();
    let max: f32 = sections.iter().map(|x| x.max).sum();

    sqlx::query(
        "update attempts set status = $2::attempt_status, submitted_at = now(), raw = $3, max = $4,
                band = $5, sections = $6, results = $7, answers = $8
          where id = $1 and status = 'in_progress'",
    )
    .bind(id)
    .bind(if pending { "submitted" } else { "graded" })
    .bind(raw)
    .bind(max)
    .bind(band)
    .bind(serde_json::to_value(&sections).map_err(anyhow::Error::from)?)
    .bind(serde_json::to_value(&results).map_err(anyhow::Error::from)?)
    .bind(&answers)
    .execute(&s.db)
    .await?;
    Ok(())
}

#[derive(sqlx::FromRow)]
struct AttemptRow {
    test_id: Uuid,
    status: String,
    started_at: DateTime<Utc>,
    submitted_at: Option<DateTime<Utc>>,
    raw: f32,
    max: f32,
    band: Option<f64>,
    sections: Value,
    results: Value,
}

pub async fn get(State(s): State<AppState>, user: User, Lang(lang): Lang, Path(id): Path<Uuid>) -> AppResult<Json<AttemptResult>> {
    let a: AttemptRow = sqlx::query_as(
        "select test_id, status::text as status, started_at, submitted_at, raw, max, band, sections, results
           from attempts where id = $1 and user_id = $2",
    )
    .bind(id)
    .bind(user.id)
    .fetch_optional(&s.db)
    .await?
    .ok_or(AppError::NotFound)?;

    let mut questions = a.results;
    if a.status != "in_progress" {
        // Attach answer keys and localised explanations only after submission.
        let test = load_keys(&s, a.test_id, None).await?;
        let keys: HashMap<Uuid, &Key> = test.keys.iter().map(|k| (k.id, k)).collect();
        if let Some(arr) = questions.as_array_mut() {
            for r in arr.iter_mut() {
                let qid = r.get("question_id").and_then(|v| v.as_str()).and_then(|v| v.parse::<Uuid>().ok());
                if let Some(k) = qid.and_then(|q| keys.get(&q)) {
                    r["correct_answer"] = k.answer.clone();
                    r["explanation"] = k.explanation(lang).map(Value::String).unwrap_or(Value::Null);
                }
            }
        }
    } else {
        questions = json!([]);
    }

    Ok(Json(AttemptResult {
        id,
        test_id: a.test_id,
        status: a.status,
        started_at: a.started_at,
        submitted_at: a.submitted_at,
        raw: a.raw,
        max: a.max,
        band: a.band,
        sections: a.sections,
        questions,
    }))
}
