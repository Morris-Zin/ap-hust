//! API types. Mirrors web/src/lib/types.ts; keep the two in sync.
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use uuid::Uuid;

#[derive(Serialize, Clone)]
pub struct Section {
    pub slug: String,
    pub name: String,
    pub duration_minutes: i16,
}

#[derive(Serialize, Clone)]
pub struct Exam {
    pub id: String,
    pub name: String,
    pub description: String,
    pub sections: Vec<Section>,
}

#[derive(Serialize, Clone)]
pub struct TestSummary {
    pub id: Uuid,
    pub exam_id: String,
    pub title: String,
    pub kind: String,
    pub section: Option<String>,
    pub tier: String,
    pub duration_minutes: i16,
    pub question_count: i64,
    pub locked: bool,
    pub best_band: Option<f64>,
}

#[derive(Serialize, Clone)]
pub struct Question {
    pub id: Uuid,
    pub number: i16,
    pub qtype: String,
    pub prompt: String,
    pub options: Option<Value>,
    pub min_words: Option<i16>,
    pub max_words: Option<i16>,
    pub points: i16,
}

#[derive(Serialize, Clone)]
pub struct Part {
    pub id: Uuid,
    pub section: String,
    pub order: i16,
    pub title: String,
    pub instructions: String,
    pub passage: Option<String>,
    pub audio_url: Option<String>,
    pub transcript: Option<String>,
    pub groups: Option<Value>,
    pub questions: Vec<Question>,
}

#[derive(Serialize, Clone)]
pub struct TestContent {
    pub id: Uuid,
    pub exam_id: String,
    pub title: String,
    pub kind: String,
    pub tier: String,
    pub duration_minutes: i16,
    pub parts: Vec<Part>,
}

#[derive(Serialize)]
pub struct StartedAttempt {
    pub id: Uuid,
    pub test_id: Uuid,
    pub started_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
    pub answers: Value,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SectionScore {
    pub section: String,
    pub raw: f32,
    pub max: f32,
    pub band: Option<f64>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct QuestionResult {
    pub question_id: Uuid,
    pub response: Value,
    pub correct: Option<bool>,
    pub points_awarded: f32,
    pub correct_answer: Value,
    pub explanation: Option<String>,
    pub feedback: Option<Value>,
}

#[derive(Serialize)]
pub struct AttemptResult {
    pub id: Uuid,
    pub test_id: Uuid,
    pub status: String,
    pub started_at: DateTime<Utc>,
    pub submitted_at: Option<DateTime<Utc>>,
    pub raw: f32,
    pub max: f32,
    pub band: Option<f64>,
    pub sections: Value,
    pub questions: Value,
}

#[derive(Serialize)]
pub struct AttemptSummary {
    pub id: Uuid,
    pub test_id: Uuid,
    pub test_title: String,
    pub exam_id: String,
    pub kind: String,
    pub status: String,
    pub submitted_at: Option<DateTime<Utc>>,
    pub band: Option<f64>,
    pub raw: f32,
    pub max: f32,
}

#[derive(Serialize)]
pub struct Me {
    pub id: Uuid,
    pub email: Option<String>,
    pub display_name: Option<String>,
    pub plan: String,
    pub subscription_status: Option<String>,
    pub current_period_end: Option<DateTime<Utc>>,
    pub target_exam: Option<String>,
    pub target_band: Option<f64>,
    pub locale: String,
}

#[derive(Deserialize)]
pub struct MeUpdate {
    pub display_name: Option<String>,
    #[serde(default, deserialize_with = "double_option")]
    pub target_exam: Option<Option<String>>,
    #[serde(default, deserialize_with = "double_option")]
    pub target_band: Option<Option<f64>>,
    pub locale: Option<String>,
}

/// Distinguishes "field absent" (None) from "field: null" (Some(None)).
fn double_option<'de, T, D>(de: D) -> Result<Option<Option<T>>, D::Error>
where
    T: Deserialize<'de>,
    D: serde::Deserializer<'de>,
{
    Option::<T>::deserialize(de).map(Some)
}

#[derive(Serialize)]
pub struct BandPoint {
    pub date: String,
    pub band: f64,
}

#[derive(Serialize)]
pub struct ExamProgress {
    pub exam_id: String,
    pub latest_band: Option<f64>,
    pub best_band: Option<f64>,
    pub history: Vec<BandPoint>,
}

#[derive(Serialize)]
pub struct SectionProgress {
    pub exam_id: String,
    pub section: String,
    pub accuracy: f64,
    pub attempts: i64,
}

#[derive(Serialize)]
pub struct Progress {
    pub streak_days: i64,
    pub attempts_count: i64,
    pub minutes_practised: i64,
    pub by_exam: Vec<ExamProgress>,
    pub by_section: Vec<SectionProgress>,
}
