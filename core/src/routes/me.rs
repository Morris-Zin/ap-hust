use std::collections::BTreeMap;

use axum::{extract::State, Json};
use chrono::{DateTime, NaiveDate, Utc};
use serde_json::Value;
use uuid::Uuid;

use crate::{
    auth::User,
    error::{AppError, AppResult},
    models::{AttemptSummary, BandPoint, ExamProgress, Me, MeUpdate, Progress, SectionProgress},
    AppState,
};

#[derive(sqlx::FromRow)]
struct MeRow {
    display_name: Option<String>,
    target_exam: Option<String>,
    target_band: Option<f64>,
    locale: String,
    plan: Option<String>,
    status: Option<String>,
    current_period_end: Option<DateTime<Utc>>,
    active: Option<bool>,
}

async fn load(s: &AppState, user: &User) -> AppResult<Me> {
    let q = || {
        sqlx::query_as::<_, MeRow>(
            "select p.display_name, p.target_exam, p.target_band, p.locale,
                    s.plan::text as plan, s.status, s.current_period_end,
                    (s.plan = 'pro' and s.status in ('active', 'trialing', 'past_due')
                      and (s.current_period_end is null or s.current_period_end > now())) as active
               from profiles p left join subscriptions s on s.user_id = p.id
              where p.id = $1",
        )
        .bind(user.id)
    };
    let r = match q().fetch_optional(&s.db).await? {
        Some(r) => r,
        None => {
            // Profiles are created by a trigger on sign-up; this covers users created before it existed.
            sqlx::query("insert into profiles (id) values ($1) on conflict (id) do nothing")
                .bind(user.id)
                .execute(&s.db)
                .await?;
            q().fetch_one(&s.db).await?
        }
    };
    Ok(Me {
        id: user.id,
        email: user.email.clone(),
        display_name: r.display_name,
        plan: if r.active.unwrap_or(false) { r.plan.unwrap_or_else(|| "free".into()) } else { "free".into() },
        subscription_status: r.status,
        current_period_end: r.current_period_end,
        target_exam: r.target_exam,
        target_band: r.target_band,
        locale: r.locale,
    })
}

pub async fn get(State(s): State<AppState>, user: User) -> AppResult<Json<Me>> {
    Ok(Json(load(&s, &user).await?))
}

pub async fn update(State(s): State<AppState>, user: User, Json(b): Json<MeUpdate>) -> AppResult<Json<Me>> {
    if let Some(l) = &b.locale
        && l != "en" && l != "my" {
            return Err(AppError::BadRequest("locale must be en or my".into()));
        }
    if let Some(Some(e)) = &b.target_exam
        && !["ielts", "sat", "hsk"].contains(&e.as_str()) {
            return Err(AppError::BadRequest("unknown exam".into()));
        }
    if let Some(n) = &b.display_name
        && n.chars().count() > 80 {
            return Err(AppError::BadRequest("display_name is too long".into()));
        }
    load(&s, &user).await?; // ensure the profile row exists
    sqlx::query(
        "update profiles set
            display_name = coalesce($2, display_name),
            target_exam  = case when $3 then $4 else target_exam end,
            target_band  = case when $5 then $6 else target_band end,
            locale       = coalesce($7, locale)
          where id = $1",
    )
    .bind(user.id)
    .bind(b.display_name.as_deref().map(str::trim))
    .bind(b.target_exam.is_some())
    .bind(b.target_exam.clone().flatten())
    .bind(b.target_band.is_some())
    .bind(b.target_band.flatten())
    .bind(b.locale.as_deref())
    .execute(&s.db)
    .await?;
    Ok(Json(load(&s, &user).await?))
}

#[derive(sqlx::FromRow)]
struct SummaryRow {
    id: Uuid,
    test_id: Uuid,
    test_title: String,
    exam_id: String,
    kind: String,
    status: String,
    submitted_at: Option<DateTime<Utc>>,
    band: Option<f64>,
    raw: f32,
    max: f32,
}

pub async fn attempts(State(s): State<AppState>, user: User) -> AppResult<Json<Vec<AttemptSummary>>> {
    let rows: Vec<SummaryRow> = sqlx::query_as(
        "select a.id, a.test_id, t.title as test_title, t.exam_id, t.kind::text as kind, a.status::text as status,
                a.submitted_at, a.band, a.raw, a.max
           from attempts a join tests t on t.id = a.test_id
          where a.user_id = $1 order by a.started_at desc limit 100",
    )
    .bind(user.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(
        rows.into_iter()
            .map(|r| AttemptSummary {
                id: r.id,
                test_id: r.test_id,
                test_title: r.test_title,
                exam_id: r.exam_id,
                kind: r.kind,
                status: r.status,
                submitted_at: r.submitted_at,
                band: r.band,
                raw: r.raw,
                max: r.max,
            })
            .collect(),
    ))
}

#[derive(sqlx::FromRow)]
struct DoneRow {
    exam_id: String,
    submitted_at: DateTime<Utc>,
    minutes: f64,
    band: Option<f64>,
    sections: Value,
}

/// Consecutive days with practice, ending today or yesterday.
pub fn streak(mut days: Vec<NaiveDate>, today: NaiveDate) -> i64 {
    days.sort_unstable();
    days.dedup();
    let mut expect = today;
    if days.last() != Some(&today) {
        expect = today.pred_opt().unwrap_or(today);
    }
    let mut n = 0;
    for d in days.iter().rev() {
        if *d == expect {
            n += 1;
            expect = expect.pred_opt().unwrap_or(expect);
        } else if *d < expect {
            break;
        }
    }
    n
}

pub async fn progress(State(s): State<AppState>, user: User) -> AppResult<Json<Progress>> {
    let rows: Vec<DoneRow> = sqlx::query_as(
        "select t.exam_id, a.submitted_at,
                least(extract(epoch from a.submitted_at - a.started_at) / 60.0, t.duration_minutes)::float8 as minutes,
                a.band, a.sections
           from attempts a join tests t on t.id = a.test_id
          where a.user_id = $1 and a.status <> 'in_progress' and a.submitted_at > now() - interval '1 year'
          order by a.submitted_at",
    )
    .bind(user.id)
    .fetch_all(&s.db)
    .await?;

    let today = Utc::now().date_naive();
    let streak_days = streak(rows.iter().map(|r| r.submitted_at.date_naive()).collect(), today);
    let minutes_practised = rows.iter().map(|r| r.minutes.max(0.0)).sum::<f64>().round() as i64;

    let mut by_exam: BTreeMap<String, Vec<BandPoint>> = BTreeMap::new();
    let mut by_section: BTreeMap<(String, String), (f64, f64, i64)> = BTreeMap::new();
    for r in &rows {
        if let Some(b) = r.band {
            by_exam.entry(r.exam_id.clone()).or_default().push(BandPoint { date: r.submitted_at.date_naive().to_string(), band: b });
        }
        for sec in r.sections.as_array().into_iter().flatten() {
            // Skip sections still waiting on rubric scoring.
            if sec["band"].is_null() {
                continue;
            }
            let (Some(name), Some(raw), Some(max)) = (sec["section"].as_str(), sec["raw"].as_f64(), sec["max"].as_f64()) else { continue };
            let e = by_section.entry((r.exam_id.clone(), name.to_string())).or_insert((0.0, 0.0, 0));
            e.0 += raw;
            e.1 += max;
            e.2 += 1;
        }
    }

    Ok(Json(Progress {
        streak_days,
        attempts_count: rows.len() as i64,
        minutes_practised,
        by_exam: by_exam
            .into_iter()
            .map(|(exam_id, history)| ExamProgress {
                latest_band: history.last().map(|p| p.band),
                best_band: history.iter().map(|p| p.band).reduce(f64::max),
                exam_id,
                history,
            })
            .collect(),
        by_section: by_section
            .into_iter()
            .map(|((exam_id, section), (raw, max, attempts))| SectionProgress {
                exam_id,
                section,
                accuracy: if max > 0.0 { raw / max } else { 0.0 },
                attempts,
            })
            .collect(),
    }))
}

#[cfg(test)]
mod tests {
    use super::streak;
    use chrono::NaiveDate;

    fn d(s: &str) -> NaiveDate {
        s.parse().unwrap()
    }

    #[test]
    fn streak_counts_back_from_today_or_yesterday() {
        let today = d("2026-12-11");
        assert_eq!(streak(vec![d("2026-12-11"), d("2026-12-10"), d("2026-12-08")], today), 2);
        assert_eq!(streak(vec![d("2026-12-10"), d("2026-12-09")], today), 2);
        assert_eq!(streak(vec![d("2026-12-09")], today), 0);
        assert_eq!(streak(vec![], today), 0);
    }
}
