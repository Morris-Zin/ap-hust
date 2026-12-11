use axum::{extract::{Path, State}, http::StatusCode, Json};
use chrono::{DateTime, Duration, Utc};
use serde::Deserialize;
use serde_json::{json, Map, Value};
use uuid::Uuid;

use crate::{
    auth::{Lang, User},
    error::{AppError, AppResult},
    grading::{self, KeyedQuestion},
    models::{AttemptResult, QuestionResult, StartedAttempt},
    routes::catalog::check_access,
    AppState,
};

/// Answers saved shortly after the timer ends still count (network lag).
const GRACE_SECS: i64 = 120;
const MAX_ANSWERS: usize = 400;

#[derive(Deserialize)]
pub struct StartBody {
    test_id: Uuid,
}

pub async fn start(State(s): State<AppState>, user: User, Json(b): Json<StartBody>) -> AppResult<Json<StartedAttempt>> {
    check_access(&s, Some(user.id), b.test_id).await?;

    // Resume the open attempt if there is one; close it if its time is up.
    let open: Option<(Uuid, DateTime<Utc>, DateTime<Utc>, Value)> = sqlx::query_as(
        "select id, started_at, expires_at, answers from attempts
          where user_id = $1 and test_id = $2 and status = 'in_progress'",
    )
    .bind(user.id)
    .bind(b.test_id)
    .fetch_optional(&s.db)
    .await?;
    if let Some((id, started_at, expires_at, answers)) = open {
        if expires_at + Duration::seconds(GRACE_SECS) > Utc::now() {
            return Ok(Json(StartedAttempt { id, test_id: b.test_id, started_at, expires_at, answers }));
        }
        grade_attempt(&s, user.id, id).await?;
    }

    let (id, started_at, expires_at): (Uuid, DateTime<Utc>, DateTime<Utc>) = sqlx::query_as(
        "insert into attempts (user_id, test_id, expires_at)
         select $1, t.id, now() + make_interval(mins => t.duration_minutes) from tests t where t.id = $2
         on conflict (user_id, test_id) where status = 'in_progress' do update set answers = attempts.answers
         returning id, started_at, expires_at",
    )
    .bind(user.id)
    .bind(b.test_id)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(StartedAttempt { id, test_id: b.test_id, started_at, expires_at, answers: json!({}) }))
}

#[derive(Deserialize)]
pub struct SaveBody {
    answers: Map<String, Value>,
}

/// Autosave: merges the given answers into the attempt.
pub async fn save(State(s): State<AppState>, user: User, Path(id): Path<Uuid>, Json(b): Json<SaveBody>) -> AppResult<StatusCode> {
    if b.answers.len() > MAX_ANSWERS {
        return Err(AppError::BadRequest("too many answers".into()));
    }
    let done = sqlx::query(
        "update attempts set answers = answers || $3
          where id = $1 and user_id = $2 and status = 'in_progress'
            and expires_at + make_interval(secs => $4) > now()",
    )
    .bind(id)
    .bind(user.id)
    .bind(Value::Object(b.answers))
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
    let mut tx = s.db.begin().await?;
    let row: Option<(Uuid, String, Value, String)> = sqlx::query_as(
        "select a.test_id, a.status::text, a.answers, t.exam_id
           from attempts a join tests t on t.id = a.test_id
          where a.id = $1 and a.user_id = $2 for update of a",
    )
    .bind(id)
    .bind(user_id)
    .fetch_optional(&mut *tx)
    .await?;
    let (test_id, status, answers, exam) = row.ok_or(AppError::NotFound)?;
    if status != "in_progress" {
        return Ok(());
    }

    let keyed: Vec<(Uuid, String, String, Option<Value>, i16)> = sqlx::query_as(
        "select q.id, q.qtype::text, p.section, q.answer, q.points
           from questions q join test_parts p on p.id = q.part_id
          where p.test_id = $1 order by p.sort, q.number",
    )
    .bind(test_id)
    .fetch_all(&mut *tx)
    .await?;

    let mut results = Vec::with_capacity(keyed.len());
    let mut items = Vec::with_capacity(keyed.len());
    let mut pending = false;
    for (qid, qtype, section, answer, points) in keyed {
        let kq = KeyedQuestion { qtype, section, answer: answer.unwrap_or(Value::Null), points: points as f32 };
        let response = answers.get(qid.to_string());
        let g = grading::grade(&kq, response);
        let rubric = grading::is_rubric(&kq.qtype);
        // Unanswered rubric questions score zero rather than waiting on the assessor.
        let waiting = rubric && response.is_some_and(|r| !r.is_null());
        pending |= waiting;
        items.push((kq.section.clone(), g.points, kq.points, waiting));
        results.push(QuestionResult {
            question_id: qid,
            response: response.cloned().unwrap_or(Value::Null),
            correct: g.correct,
            points_awarded: g.points,
            correct_answer: Value::Null, // filled in at read time
            explanation: None,
            feedback: None,
        });
    }
    let sections = grading::tally(&exam, &items);
    let band = grading::overall(&exam, &sections);
    let raw: f32 = sections.iter().map(|x| x.raw).sum();
    let max: f32 = sections.iter().map(|x| x.max).sum();

    sqlx::query(
        "update attempts set status = $2::attempt_status, submitted_at = now(), raw = $3, max = $4,
                band = $5, sections = $6, results = $7
          where id = $1",
    )
    .bind(id)
    .bind(if pending { "submitted" } else { "graded" })
    .bind(raw)
    .bind(max)
    .bind(band)
    .bind(serde_json::to_value(&sections).map_err(anyhow::Error::from)?)
    .bind(serde_json::to_value(&results).map_err(anyhow::Error::from)?)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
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
        let keys: Vec<(Uuid, Option<Value>, Option<String>)> = sqlx::query_as(
            "select q.id, q.answer, coalesce(q.explanation_i18n->>$2, q.explanation)
               from questions q join test_parts p on p.id = q.part_id where p.test_id = $1",
        )
        .bind(a.test_id)
        .bind(lang)
        .fetch_all(&s.db)
        .await?;
        if let Some(arr) = questions.as_array_mut() {
            for r in arr.iter_mut() {
                let qid = r.get("question_id").and_then(|v| v.as_str()).and_then(|v| v.parse::<Uuid>().ok());
                if let Some((_, ans, expl)) = keys.iter().find(|k| Some(k.0) == qid) {
                    r["correct_answer"] = ans.clone().unwrap_or(Value::Null);
                    r["explanation"] = expl.clone().map(Value::String).unwrap_or(Value::Null);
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
