//! In-process caches for data that is read on every request but rarely changes:
//! catalogue and test content (kept pre-serialised and pre-compressed), answer
//! keys, and Pro entitlements. Every map is bounded and time-limited so memory
//! stays flat however many users are online.
use std::{
    collections::HashMap,
    hash::Hash,
    io::Write,
    sync::{Arc, RwLock},
    time::{Duration, Instant},
};

use axum::{
    body::Body,
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
};
use bytes::Bytes;
use serde::Serialize;
use serde_json::Value;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::models::TestSummary;

/// Catalogue and test content: changes only when content is published.
pub const CONTENT_TTL: Duration = Duration::from_secs(300);
/// Pro status: short, and cleared on every Stripe webhook.
pub const ENTITLEMENT_TTL: Duration = Duration::from_secs(60);

/// A bounded map whose entries expire after `ttl`.
pub struct TtlMap<K, V> {
    map: RwLock<HashMap<K, (Instant, V)>>,
    ttl: Duration,
    cap: usize,
}

impl<K: Eq + Hash, V: Clone> TtlMap<K, V> {
    pub fn new(ttl: Duration, cap: usize) -> Self {
        Self { map: RwLock::new(HashMap::new()), ttl, cap }
    }
    pub fn get(&self, k: &K) -> Option<V> {
        let m = self.map.read().unwrap_or_else(|e| e.into_inner());
        m.get(k).filter(|(t, _)| t.elapsed() < self.ttl).map(|(_, v)| v.clone())
    }
    pub fn put(&self, k: K, v: V) {
        let mut m = self.map.write().unwrap_or_else(|e| e.into_inner());
        if m.len() >= self.cap {
            let ttl = self.ttl;
            m.retain(|_, (t, _)| t.elapsed() < ttl);
            if m.len() >= self.cap {
                m.clear();
            }
        }
        m.insert(k, (Instant::now(), v));
    }
    pub fn clear(&self) {
        self.map.write().unwrap_or_else(|e| e.into_inner()).clear();
    }
}

/// A JSON body serialised once and compressed once, served with an ETag.
/// Clients that already have it get a body-less 304.
pub struct Prepared {
    json: Bytes,
    br: Bytes,
    gzip: Bytes,
    etag: HeaderValue,
}

impl Prepared {
    pub fn new<T: Serialize + ?Sized>(v: &T) -> Self {
        let json = serde_json::to_vec(v).unwrap_or_else(|_| b"null".to_vec());
        let etag = format!("\"{}\"", hex::encode(&Sha256::digest(&json)[..12]));
        let mut br = Vec::with_capacity(json.len() / 4);
        {
            let mut w = brotli::CompressorWriter::new(&mut br, 4096, 9, 22);
            let _ = w.write_all(&json);
        }
        let mut gz = flate2::write::GzEncoder::new(Vec::with_capacity(json.len() / 3), flate2::Compression::best());
        let _ = gz.write_all(&json);
        Self {
            gzip: Bytes::from(gz.finish().unwrap_or_default()),
            br: Bytes::from(br),
            json: Bytes::from(json),
            etag: HeaderValue::from_str(&etag).unwrap_or(HeaderValue::from_static("\"0\"")),
        }
    }

    /// Respond with the smallest encoding the client accepts.
    pub fn respond(&self, req: &HeaderMap, cache_control: &'static str) -> Response {
        let mut res = if req.get(header::IF_NONE_MATCH).is_some_and(|v| v == self.etag) {
            StatusCode::NOT_MODIFIED.into_response()
        } else {
            let accept = req.get(header::ACCEPT_ENCODING).and_then(|v| v.to_str().ok()).unwrap_or("");
            let (body, enc) = if accept.contains("br") {
                (self.br.clone(), Some("br"))
            } else if accept.contains("gzip") {
                (self.gzip.clone(), Some("gzip"))
            } else {
                (self.json.clone(), None)
            };
            let mut r = Response::new(Body::from(body));
            let h = r.headers_mut();
            h.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json"));
            // Also tells the compression layer to leave the body alone.
            if let Some(enc) = enc {
                h.insert(header::CONTENT_ENCODING, HeaderValue::from_static(enc));
            }
            r
        };
        let h = res.headers_mut();
        h.insert(header::ETAG, self.etag.clone());
        h.insert(header::CACHE_CONTROL, HeaderValue::from_static(cache_control));
        h.insert(header::VARY, HeaderValue::from_static("accept-encoding, accept-language"));
        res
    }
}

/// What access checks and attempts need to know about a published test.
pub struct TestEntry {
    pub tier: String,
    pub duration_minutes: i16,
    pub body: Prepared,
}

/// One answer key, with its explanation in every language.
#[derive(Clone)]
pub struct Key {
    pub id: Uuid,
    pub qtype: String,
    pub section: String,
    pub answer: Value,
    pub points: f32,
    pub explanation: Option<String>,
    pub explanation_i18n: Value,
}

impl Key {
    pub fn explanation(&self, lang: &str) -> Option<String> {
        self.explanation_i18n.get(lang).and_then(|v| v.as_str()).map(str::to_string).or_else(|| self.explanation.clone())
    }
}

pub struct TestKeys {
    pub exam_id: String,
    pub keys: Vec<Key>,
}

pub struct Cache {
    pub exams: TtlMap<&'static str, Arc<Prepared>>,
    pub tests: TtlMap<(Uuid, &'static str), Arc<TestEntry>>,
    pub keys: TtlMap<Uuid, Arc<TestKeys>>,
    /// Test lists per exam without the per-user fields.
    pub lists: TtlMap<String, Arc<Vec<TestSummary>>>,
    pub pro: TtlMap<Uuid, bool>,
}

impl Default for Cache {
    fn default() -> Self {
        Self {
            exams: TtlMap::new(CONTENT_TTL, 8),
            tests: TtlMap::new(CONTENT_TTL, 512),
            keys: TtlMap::new(CONTENT_TTL, 512),
            lists: TtlMap::new(CONTENT_TTL, 16),
            pro: TtlMap::new(ENTITLEMENT_TTL, 100_000),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Read;

    #[test]
    fn prepared_serves_each_encoding_and_304() {
        let p = Prepared::new(&serde_json::json!({ "hello": "world".repeat(50) }));
        let mut h = HeaderMap::new();
        h.insert(header::ACCEPT_ENCODING, HeaderValue::from_static("gzip, br"));
        let r = p.respond(&h, "no-cache");
        assert_eq!(r.headers()[header::CONTENT_ENCODING], "br");
        let mut out = Vec::new();
        brotli::Decompressor::new(&p.br[..], 4096).read_to_end(&mut out).unwrap();
        assert_eq!(out, p.json);
        let mut out = Vec::new();
        flate2::read::GzDecoder::new(&p.gzip[..]).read_to_end(&mut out).unwrap();
        assert_eq!(out, p.json);

        h.insert(header::IF_NONE_MATCH, p.etag.clone());
        assert_eq!(p.respond(&h, "no-cache").status(), StatusCode::NOT_MODIFIED);
    }

    #[test]
    fn ttl_map_is_bounded() {
        let m = TtlMap::new(Duration::from_secs(60), 3);
        for i in 0..10 {
            m.put(i, i);
        }
        assert!(m.map.read().unwrap().len() <= 3);
        assert_eq!(m.get(&9), Some(9));
    }
}
