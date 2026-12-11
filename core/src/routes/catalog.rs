use std::sync::Arc;

use axum::{extract::{Path, State}, Json};
use serde_json::Value;
use uuid::Uuid;

use crate::{
    auth::{Lang, MaybeUser},
    error::{AppError, AppResult},
    models::{Exam, Part, Question, Section, TestContent, TestSummary},
    routes::is_pro,
    AppState,
};

pub async fn exams(State(s): State<AppState>, Lang(lang): Lang) -> AppResult<Json<Arc<Vec<Exam>>>> {
    if let Some(v) = s.cache.exams(lang).await {
        return Ok(Json(v));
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
    let out = Arc::new(out);
    s.cache.put_exams(lang, out.clone()).await;
    Ok(Json(out))
}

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
    best_band: Option<f64>,
}

pub async fn tests(State(s): State<AppState>, MaybeUser(u): MaybeUser, Path(exam): Path<String>) -> AppResult<Json<Vec<TestSummary>>> {
    let uid = u.as_ref().map(|u| u.id);
    let pro = is_pro(&s.db, uid).await?;
    let rows: Vec<TestRow> = sqlx::query_as(
        "select t.id, t.exam_id, t.title, t.kind::text as kind, t.section, t.tier::text as tier, t.duration_minutes,
                (select count(*) from questions q join test_parts p on p.id = q.part_id where p.test_id = t.id) as question_count,
                (select max(a.band) from attempts a where a.test_id = t.id and a.user_id = $2 and a.band is not null) as best_band
           from tests t
          where t.exam_id = $1 and t.published
          order by t.sort, t.created_at",
    )
    .bind(&exam)
    .bind(uid)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|r| TestSummary {
                locked: r.tier == "pro" && !pro,
                id: r.id,
                exam_id: r.exam_id,
                title: r.title,
                kind: r.kind,
                section: r.section,
                tier: r.tier,
                duration_minutes: r.duration_minutes,
                question_count: r.question_count,
                best_band: r.best_band,
            })
            .collect(),
    ))
}

/// Check the caller may take this test. Returns its tier.
pub async fn check_access(s: &AppState, user: Option<Uuid>, test_id: Uuid) -> AppResult<()> {
    let tier: Option<String> = sqlx::query_scalar("select tier::text from tests where id = $1 and published")
        .bind(test_id)
        .fetch_optional(&s.db)
        .await?;
    match tier.as_deref() {
        None => Err(AppError::NotFound),
        Some("pro") if !is_pro(&s.db, user).await? => Err(AppError::Forbidden("this test needs AP Hust Pro")),
        _ => Ok(()),
    }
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

pub async fn load_test(s: &AppState, id: Uuid, lang: &'static str) -> AppResult<Arc<TestContent>> {
    if let Some(t) = s.cache.test(id, lang).await {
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
    let t = Arc::new(TestContent { id, exam_id, title, kind, tier, duration_minutes, parts });
    s.cache.put_test(id, lang, t.clone()).await;
    Ok(t)
}

pub async fn test(State(s): State<AppState>, MaybeUser(u): MaybeUser, Lang(lang): Lang, Path(id): Path<Uuid>) -> AppResult<Json<Arc<TestContent>>> {
    check_access(&s, u.map(|u| u.id), id).await?;
    Ok(Json(load_test(&s, id, lang).await?))
}
