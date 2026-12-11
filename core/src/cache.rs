//! Tiny in-process cache for catalogue data that rarely changes.
//! Bounded and time-limited so memory stays flat.
use std::{collections::HashMap, sync::Arc, time::{Duration, Instant}};

use tokio::sync::RwLock;
use uuid::Uuid;

use crate::models::{Exam, TestContent};

const TTL: Duration = Duration::from_secs(300);
const MAX_TESTS: usize = 128;

type Entry<T> = (Instant, Arc<T>);

#[derive(Default)]
pub struct Cache {
    exams: RwLock<HashMap<&'static str, Entry<Vec<Exam>>>>,
    tests: RwLock<HashMap<(Uuid, &'static str), Entry<TestContent>>>,
}

impl Cache {
    pub async fn exams(&self, lang: &'static str) -> Option<Arc<Vec<Exam>>> {
        self.exams.read().await.get(lang).filter(|(t, _)| t.elapsed() < TTL).map(|(_, v)| v.clone())
    }
    pub async fn put_exams(&self, lang: &'static str, v: Arc<Vec<Exam>>) {
        self.exams.write().await.insert(lang, (Instant::now(), v));
    }
    pub async fn test(&self, id: Uuid, lang: &'static str) -> Option<Arc<TestContent>> {
        self.tests.read().await.get(&(id, lang)).filter(|(t, _)| t.elapsed() < TTL).map(|(_, v)| v.clone())
    }
    pub async fn put_test(&self, id: Uuid, lang: &'static str, v: Arc<TestContent>) {
        let mut m = self.tests.write().await;
        if m.len() >= MAX_TESTS {
            m.retain(|_, (t, _)| t.elapsed() < TTL);
            if m.len() >= MAX_TESTS {
                m.clear();
            }
        }
        m.insert((id, lang), (Instant::now(), v));
    }
}
