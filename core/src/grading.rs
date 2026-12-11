//! Scoring. Pure functions so they are cheap and easy to test.
use serde_json::Value;
use std::collections::BTreeMap;

use crate::models::SectionScore;

/// A question with its answer key, as loaded for grading.
pub struct KeyedQuestion {
    pub qtype: String,
    pub section: String,
    pub answer: Value,
    pub points: f32,
}

pub struct Graded {
    pub correct: Option<bool>,
    pub points: f32,
}

/// Rubric-graded types: scored later by the writing/speaking assessor.
pub fn is_rubric(qtype: &str) -> bool {
    matches!(qtype, "essay" | "speaking")
}

fn norm(s: &str) -> String {
    s.split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .trim_matches(|c: char| c.is_ascii_punctuation() && c != '%' && c != '$')
        .to_lowercase()
}

fn as_str(v: &Value) -> Option<&str> {
    v.as_str()
}

/// Grade one objective question. `response` is whatever the client saved.
pub fn grade(q: &KeyedQuestion, response: Option<&Value>) -> Graded {
    if is_rubric(&q.qtype) {
        return Graded { correct: None, points: 0.0 };
    }
    let Some(resp) = response.filter(|v| !v.is_null()) else {
        return Graded { correct: Some(false), points: 0.0 };
    };
    match q.qtype.as_str() {
        "multi_select" => {
            let want: Vec<String> = q.answer.as_array().map(|a| a.iter().filter_map(as_str).map(norm).collect()).unwrap_or_default();
            let got: Vec<String> = resp.as_array().map(|a| a.iter().filter_map(as_str).map(norm).collect()).unwrap_or_default();
            if want.is_empty() {
                return Graded { correct: Some(false), points: 0.0 };
            }
            let hits = got.iter().filter(|g| want.contains(g)).count() as f32;
            let misses = got.iter().filter(|g| !want.contains(g)).count() as f32;
            let frac = ((hits - misses) / want.len() as f32).max(0.0);
            let exact = hits as usize == want.len() && misses == 0.0;
            Graded { correct: Some(exact), points: q.points * frac }
        }
        "gap_fill" | "short_answer" => {
            // Answer is a list of accepted variants (or a single string).
            let got = resp.as_str().map(norm).unwrap_or_default();
            let ok = match &q.answer {
                Value::Array(a) => a.iter().filter_map(as_str).any(|v| norm(v) == got),
                Value::String(s) => norm(s) == got,
                _ => false,
            } && !got.is_empty();
            Graded { correct: Some(ok), points: if ok { q.points } else { 0.0 } }
        }
        _ => {
            // mcq, matching, tfng, ynng: one key.
            let ok = matches!((resp.as_str(), q.answer.as_str()), (Some(a), Some(b)) if norm(a) == norm(b));
            Graded { correct: Some(ok), points: if ok { q.points } else { 0.0 } }
        }
    }
}

// ---------------------------------------------------------------- band / score conversion

/// IELTS Academic Reading, raw /40 -> band (commonly published approximation).
const IELTS_READING: [(u32, f64); 14] = [
    (39, 9.0), (37, 8.5), (35, 8.0), (33, 7.5), (30, 7.0), (27, 6.5), (23, 6.0),
    (19, 5.5), (15, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5),
];
/// IELTS Listening, raw /40 -> band.
const IELTS_LISTENING: [(u32, f64); 14] = [
    (39, 9.0), (37, 8.5), (35, 8.0), (32, 7.5), (30, 7.0), (26, 6.5), (23, 6.0),
    (18, 5.5), (16, 5.0), (13, 4.5), (10, 4.0), (8, 3.5), (6, 3.0), (4, 2.5),
];

fn lookup(table: &[(u32, f64)], raw40: u32) -> f64 {
    table.iter().find(|(min, _)| raw40 >= *min).map(|(_, b)| *b).unwrap_or(if raw40 > 0 { 2.0 } else { 0.0 })
}

/// IELTS rounds the overall band to the nearest half band (.25 and .75 round up).
pub fn ielts_round(avg: f64) -> f64 {
    let whole = avg.floor();
    let frac = avg - whole;
    if frac < 0.25 { whole } else if frac < 0.75 { whole + 0.5 } else { whole + 1.0 }
}

/// Section score for an exam. Returns the IELTS band, SAT section score (200-800)
/// or HSK section score (0-100). None when the section is not scorable yet.
pub fn section_score(exam: &str, section: &str, raw: f32, max: f32) -> Option<f64> {
    if max <= 0.0 {
        return None;
    }
    let ratio = (raw / max).clamp(0.0, 1.0) as f64;
    match exam {
        "ielts" => {
            let raw40 = (ratio * 40.0).round() as u32;
            match section {
                "reading" => Some(lookup(&IELTS_READING, raw40)),
                "listening" => Some(lookup(&IELTS_LISTENING, raw40)),
                // Writing and speaking are rubric scored out of 9 per task.
                _ => Some(ielts_round(ratio * 9.0)),
            }
        }
        "sat" => Some(((200.0 + 600.0 * ratio) / 10.0).round() * 10.0),
        "hsk" => Some((100.0 * ratio).round()),
        _ => None,
    }
}

/// Overall result for the attempt from its section scores.
pub fn overall(exam: &str, sections: &[SectionScore]) -> Option<f64> {
    let scores: Vec<f64> = sections.iter().filter_map(|s| s.band).collect();
    if scores.is_empty() || scores.len() != sections.len() {
        return None;
    }
    match exam {
        "ielts" => Some(ielts_round(scores.iter().sum::<f64>() / scores.len() as f64)),
        // SAT total (400-1600 when both sections) and HSK total (/300) are sums.
        "sat" | "hsk" => Some(scores.iter().sum()),
        _ => None,
    }
}

/// Sum raw/max per section, keeping first-seen section order.
pub fn tally(exam: &str, items: &[(String, f32, f32, bool)]) -> Vec<SectionScore> {
    let mut order: Vec<String> = Vec::new();
    let mut acc: BTreeMap<String, (f32, f32, bool)> = BTreeMap::new();
    for (section, pts, max, pending) in items {
        if !acc.contains_key(section) {
            order.push(section.clone());
        }
        let e = acc.entry(section.clone()).or_insert((0.0, 0.0, false));
        e.0 += pts;
        e.1 += max;
        e.2 |= pending;
    }
    order
        .into_iter()
        .map(|s| {
            let (raw, max, pending) = acc[&s];
            let band = if pending { None } else { section_score(exam, &s, raw, max) };
            SectionScore { section: s, raw, max, band }
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn q(qtype: &str, answer: Value) -> KeyedQuestion {
        KeyedQuestion { qtype: qtype.into(), section: "reading".into(), answer, points: 1.0 }
    }

    #[test]
    fn single_key_is_case_insensitive() {
        let k = q("tfng", json!("NOT GIVEN"));
        assert_eq!(grade(&k, Some(&json!("not given"))).correct, Some(true));
        assert_eq!(grade(&k, Some(&json!("FALSE"))).correct, Some(false));
        assert_eq!(grade(&k, None).correct, Some(false));
    }

    #[test]
    fn gap_fill_accepts_variants_and_ignores_spacing() {
        let k = q("gap_fill", json!(["weeks", "few weeks"]));
        assert_eq!(grade(&k, Some(&json!("  Weeks. "))).points, 1.0);
        assert_eq!(grade(&k, Some(&json!("few   weeks"))).points, 1.0);
        assert_eq!(grade(&k, Some(&json!("months"))).points, 0.0);
        assert_eq!(grade(&k, Some(&json!(""))).correct, Some(false));
    }

    #[test]
    fn multi_select_partial_credit_with_penalty() {
        let mut k = q("multi_select", json!(["A", "C"]));
        k.points = 2.0;
        assert_eq!(grade(&k, Some(&json!(["A", "C"]))).points, 2.0);
        assert_eq!(grade(&k, Some(&json!(["A"]))).points, 1.0);
        assert_eq!(grade(&k, Some(&json!(["A", "B"]))).points, 0.0);
    }

    #[test]
    fn essays_are_pending() {
        let k = q("essay", Value::Null);
        assert_eq!(grade(&k, Some(&json!("text"))).correct, None);
    }

    #[test]
    fn ielts_bands() {
        assert_eq!(section_score("ielts", "reading", 30.0, 40.0), Some(7.0));
        assert_eq!(section_score("ielts", "listening", 30.0, 40.0), Some(7.0));
        assert_eq!(section_score("ielts", "reading", 10.0, 10.0), Some(9.0));
        assert_eq!(ielts_round(6.25), 6.5);
        assert_eq!(ielts_round(6.125), 6.0);
        assert_eq!(ielts_round(6.75), 7.0);
    }

    #[test]
    fn sat_and_hsk_totals() {
        assert_eq!(section_score("sat", "math", 22.0, 44.0), Some(500.0));
        let s = vec![
            SectionScore { section: "reading_writing".into(), raw: 0.0, max: 1.0, band: Some(650.0) },
            SectionScore { section: "math".into(), raw: 0.0, max: 1.0, band: Some(700.0) },
        ];
        assert_eq!(overall("sat", &s), Some(1350.0));
    }

    #[test]
    fn pending_section_blocks_overall() {
        let t = tally("ielts", &[("reading".into(), 1.0, 1.0, false), ("writing".into(), 0.0, 9.0, true)]);
        assert_eq!(t[1].band, None);
        assert_eq!(overall("ielts", &t), None);
    }
}
