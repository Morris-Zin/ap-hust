use std::sync::Arc;

use axum::{extract::{Path, State}, http::HeaderMap, response::Response, Json};
use serde_json::Value;
use uuid::Uuid;

use crate::{
    auth::{Lang, MaybeUser},
    cache::{Key, Prepared, TestEntry, TestKeys},
    error::{AppError, AppResult},
    models::{Exam, Part, Question, Section, TestContent, TestSummary},
    routes::is_pro,
    AppState,
};

pub async fn exams(State(s): State<AppState>, Lang(lang): Lang, headers: HeaderMap) -> AppResult<Response> {
    if let Some(p) = s.cache.exams.get(&lang) {
        return Ok(p.respond(&headers, PUBLIC_CONTENT));
    }
    let rows: Vec<(String, String, String)> = sqlx::query_as(
        "select id, coalesce(i18n->$1->>'name', name), coalesce(i18n->$1->>'description', description)
           from exams order by sort",
    )
    .bind(lang)
    .fetch_all(&s.db)
    .await?;
    let secs: Vec<(String, String, String, i16)> = sqlx::query_as(
        "select exam_id, slug, coalesce(i18n->$1->>'name', name), duration_minutes
           from exam_sections order by exam_id, sort",
    )
    .bind(lang)
    .fetch_all(&s.db)
    .await?;
    let out: Vec<Exam> = rows
        .into_iter()
        .map(|(id, name, description)| Exam {
            sections: secs
                .iter()
                .filter(|x| x.0 == id)
                .map(|x| Section { slug: x.1.clone(), name: x.2.clone(), duration_minutes: x.3 })
                .collect(),
            id,
            name,
            description,
        })
        .collect();
    let p = Arc::new(Prepared::new(&out));
    s.cache.exams.put(lang, p.clone());
    Ok(p.respond(&headers, PUBLIC_CONTENT))
}

/// Public catalogue: browsers and CDNs may keep it briefly, then revalidate by ETag.
const PUBLIC_CONTENT: &str = "public, max-age=60, stale-while-revalidate=300";
/// Test content may be Pro-only: only the browser may keep it.
const PRIVATE_CONTENT: &str = "private, max-age=300";

#[derive(sqlx::FromRow)]
struct TestRow {
    id: Uuid,
    exam_id: String,
    title: String,
    kind: String,
    section: Option<String>,
    tier: String,
    duration_minutes: i16,
    question_count: i64,
}

pub async fn tests(State(s): State<AppState>, MaybeUser(u): MaybeUser, Path(exam): Path<String>) -> AppResult<Json<Vec<TestSummary>>> {
    let list = match s.cache.lists.get(&exam) {
        Some(l) => l,
        None => {
            let rows: Vec<TestRow> = sqlx::query_as(
                "select t.id, t.exam_id, t.title, t.kind::text as kind, t.section, t.tier::text as tier, t.duration_minutes,
                        (select count(*) from questions q join test_parts p on p.id = q.part_id where p.test_id = t.id) as question_count
                   from tests t
                  where t.exam_id = $1 and t.published
                  order by t.sort, t.created_at",
            )
            .bind(&exam)
            .fetch_all(&s.db)
            .await?;
            let l: Arc<Vec<TestSummary>> = Arc::new(
                rows.into_iter()
                    .map(|r| TestSummary {
                        locked: false,
                        id: r.id,
                        exam_id: r.exam_id,
                        title: r.title,
                        kind: r.kind,
                        section: r.section,
                        tier: r.tier,
                        duration_minutes: r.duration_minutes,
                        question_count: r.question_count,
                        best_band: None,
                    })
                    .collect(),
            );
            // Unknown exam ids are not cached, so the map cannot be filled with junk keys.
            if !l.is_empty() {
                s.cache.lists.put(exam.clone(), l.clone());
            }
            l
        }
    };

    // Signed in: Pro status and best scores in one round trip (Pro is cached).
    let uid = u.as_ref().map(|u| u.id);
    let cached_pro = uid.and_then(|id| s.cache.pro.get(&id));
    let (pro, best): (bool, Vec<(Uuid, f64)>) = match uid {
        None => (false, Vec::new()),
        Some(uid) => {
            let rows: Vec<(Option<Uuid>, Option<f64>, Option<bool>)> = sqlx::query_as(
                "select test_id, max(band), null::bool from attempts
                  where user_id = $1 and status <> 'in_progress' and band is not null group by test_id
                 union all
                 select null, null, (select plan = 'pro' and status in ('active', 'trialing', 'past_due')
                                      and (current_period_end is null or current_period_end > now())
                                       from subscriptions where user_id = $1)
                  where not $2",
            )
            .bind(uid)
            .bind(cached_pro.is_some())
            .fetch_all(&s.db)
            .await?;
            let pro = match cached_pro {
                Some(p) => p,
                None => {
                    let p = rows.iter().find(|r| r.0.is_none()).and_then(|r| r.2).unwrap_or(false);
                    s.cache.pro.put(uid, p);
                    p
                }
            };
            (pro, rows.into_iter().filter_map(|r| Some((r.0?, r.1?))).collect())
        }
    };
    Ok(Json(
        list.iter()
            .map(|t| TestSummary {
                locked: t.tier == "pro" && !pro,
                best_band: best.iter().find(|b| b.0 == t.id).map(|b| b.1),
                ..t.clone()
            })
            .collect(),
    ))
}

/// Check the caller may take this test, and return it (from cache).
pub async fn check_access(s: &AppState, user: Option<Uuid>, test_id: Uuid, lang: &'static str) -> AppResult<Arc<TestEntry>> {
    let t = load_test(s, test_id, lang).await?;
    if t.tier == "pro" && !is_pro(s, user).await? {
        return Err(AppError::Forbidden("this test needs AP Hust Pro"));
    }
    Ok(t)
}

#[derive(sqlx::FromRow)]
struct PartRow {
    id: Uuid,
    section: String,
    sort: i16,
    title: String,
    instructions: String,
    passage: Option<String>,
    audio_url: Option<String>,
    transcript: Option<String>,
    groups: Option<Value>,
}

#[derive(sqlx::FromRow)]
struct QRow {
    id: Uuid,
    part_id: Uuid,
    number: i16,
    qtype: String,
    prompt: String,
    options: Option<Value>,
    min_words: Option<i16>,
    max_words: Option<i16>,
    points: i16,
}

pub async fn load_test(s: &AppState, id: Uuid, lang: &'static str) -> AppResult<Arc<TestEntry>> {
    if let Some(t) = s.cache.tests.get(&(id, lang)) {
        return Ok(t);
    }
    let (exam_id, title, kind, tier, duration_minutes): (String, String, String, String, i16) = sqlx::query_as(
        "select exam_id, title, kind::text, tier::text, duration_minutes from tests where id = $1 and published",
    )
    .bind(id)
    .fetch_optional(&s.db)
    .await?
    .ok_or(AppError::NotFound)?;
    let parts: Vec<PartRow> = sqlx::query_as(
        "select id, section, sort, title, instructions, passage, audio_url, transcript, groups
           from test_parts where test_id = $1 order by sort",
    )
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    let qs: Vec<QRow> = sqlx::query_as(
        "select q.id, q.part_id, q.number, q.qtype::text as qtype, q.prompt, q.options, q.min_words, q.max_words, q.points
           from questions q join test_parts p on p.id = q.part_id
          where p.test_id = $1 order by p.sort, q.number",
    )
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    let parts = parts
        .into_iter()
        .map(|p| Part {
            questions: qs
                .iter()
                .filter(|q| q.part_id == p.id)
                .map(|q| Question {
                    id: q.id,
                    number: q.number,
                    qtype: q.qtype.clone(),
                    prompt: q.prompt.clone(),
                    options: q.options.clone(),
                    min_words: q.min_words,
                    max_words: q.max_words,
                    points: q.points,
                })
                .collect(),
            id: p.id,
            section: p.section,
            order: p.sort,
            title: p.title,
            instructions: p.instructions,
            passage: p.passage,
            audio_url: p.audio_url,
            transcript: p.transcript,
            groups: p.groups,
        })
        .collect();
    let content = TestContent { id, exam_id, title, kind, tier: tier.clone(), duration_minutes, parts };
    let t = Arc::new(TestEntry { tier, duration_minutes, body: Prepared::new(&content) });
    s.cache.tests.put((id, lang), t.clone());
    Ok(t)
}

/// Answer keys for grading and review. Never sent before submission.
/// Pass the connection of an open transaction to avoid taking a second one.
pub async fn load_keys(s: &AppState, test_id: Uuid, conn: Option<&mut sqlx::PgConnection>) -> AppResult<Arc<TestKeys>> {
    if let Some(k) = s.cache.keys.get(&test_id) {
        return Ok(k);
    }
    let k = Arc::new(match conn {
        Some(c) => fetch_keys(c, test_id).await?,
        None => fetch_keys(&mut *s.db.acquire().await?, test_id).await?,
    });
    s.cache.keys.put(test_id, k.clone());
    Ok(k)
}

async fn fetch_keys(c: &mut sqlx::PgConnection, test_id: Uuid) -> AppResult<TestKeys> {
    let exam_id: String = sqlx::query_scalar("select exam_id from tests where id = $1")
        .bind(test_id)
        .fetch_optional(&mut *c)
        .await?
        .ok_or(AppError::NotFound)?;
    type KeyRow = (Uuid, String, String, Option<Value>, i16, Option<String>, Value);
    let rows: Vec<KeyRow> = sqlx::query_as(
        "select q.id, q.qtype::text, p.section, q.answer, q.points, q.explanation, q.explanation_i18n
           from questions q join test_parts p on p.id = q.part_id
          where p.test_id = $1 order by p.sort, q.number",
    )
    .bind(test_id)
    .fetch_all(&mut *c)
    .await?;
    let keys = rows
        .into_iter()
        .map(|(id, qtype, section, answer, points, explanation, explanation_i18n)| Key {
            id,
            qtype,
            section,
            answer: answer.unwrap_or(Value::Null),
            points: points as f32,
            explanation,
            explanation_i18n,
        })
        .collect();
    Ok(TestKeys { exam_id, keys })
}

pub async fn test(
    State(s): State<AppState>,
    MaybeUser(u): MaybeUser,
    Lang(lang): Lang,
    Path(id): Path<Uuid>,
    headers: HeaderMap,
) -> AppResult<Response> {
    let t = check_access(&s, u.map(|u| u.id), id, lang).await?;
    Ok(t.body.respond(&headers, PRIVATE_CONTENT))
}
