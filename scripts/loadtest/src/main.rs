//! Realistic practice-traffic load test for the AP Hust core.
//!
//! Every virtual user (VU) is a signed-in student with its own keep-alive
//! connection and its own ES256 Supabase-style token. It opens the catalogue,
//! starts the 40-question reading mock, autosaves answers every few seconds
//! while "thinking", submits, then looks at the dashboard and starts again.
//!
//!   loadtest run   --target 127.0.0.1:8080 --users 20000 --ramp 60 --duration 180 --save-every 10
//!   loadtest jwks  --listen 127.0.0.1:9999            (serves the signing key's JWKS)
//!   loadtest lag   --listen 127.0.0.1:6432 --upstream 127.0.0.1:5432 --delay-ms 1
use std::{
    collections::HashMap,
    convert::Infallible,
    net::SocketAddr,
    sync::{atomic::{AtomicU64, Ordering::Relaxed}, Arc, Mutex},
    time::{Duration, Instant},
};

use anyhow::{anyhow, Context, Result};
use bytes::Bytes;
use hdrhistogram::Histogram;
use http_body_util::{BodyExt, Full};
use hyper::{body::Incoming, Request, Response};
use hyper_util::rt::TokioIo;
use jsonwebtoken::{Algorithm, EncodingKey, Header};
use p256::{pkcs8::{EncodePrivateKey, LineEnding}, SecretKey};
use rand::{Rng, SeedableRng};
use serde_json::json;
use tokio::{io::{AsyncReadExt, AsyncWriteExt}, net::{TcpListener, TcpStream}};

const TEST_ID: &str = "00000000-0000-4000-8000-00000000f001";
const KID: &str = "loadtest-key";

fn arg(args: &[String], name: &str, default: &str) -> String {
    args.iter().position(|a| a == name).and_then(|i| args.get(i + 1)).cloned().unwrap_or_else(|| default.to_string())
}

/// Deterministic key so `jwks` and `run` agree without sharing files.
fn key() -> SecretKey {
    let mut seed = [7u8; 32];
    seed[0] = 1;
    SecretKey::from_slice(&seed).expect("valid scalar")
}

fn user_id(i: u64) -> String {
    format!("00000000-0000-4000-a000-{:012x}", i)
}

#[tokio::main]
async fn main() -> Result<()> {
    let args: Vec<String> = std::env::args().collect();
    match args.get(1).map(String::as_str) {
        Some("jwks") => jwks(arg(&args, "--listen", "127.0.0.1:9999").parse()?).await,
        Some("lag") => lag(
            arg(&args, "--listen", "127.0.0.1:6432").parse()?,
            arg(&args, "--upstream", "127.0.0.1:5432"),
            Duration::from_micros((arg(&args, "--delay-ms", "1").parse::<f64>()? * 1000.0) as u64),
        )
        .await,
        Some("run") => run(&args).await,
        Some("token") => {
            let n: u64 = arg(&args, "--user", "1").parse()?;
            println!("{}", token(n)?);
            Ok(())
        }
        _ => Err(anyhow!("usage: loadtest run|jwks|lag [options]")),
    }
}

/// A Supabase-style access token for load-test user `n`, valid for two hours.
fn token(n: u64) -> Result<String> {
    let enc = EncodingKey::from_ec_pem(key().to_pkcs8_pem(LineEnding::LF)?.as_bytes())?;
    let mut header = Header::new(Algorithm::ES256);
    header.kid = Some(KID.into());
    let exp = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH)?.as_secs() + 7200;
    Ok(jsonwebtoken::encode(
        &header,
        &json!({ "sub": user_id(n), "email": format!("lt{n}@example.test"), "aud": "authenticated", "role": "authenticated", "exp": exp }),
        &enc,
    )?)
}

// ---------------------------------------------------------------- JWKS server

async fn jwks(addr: SocketAddr) -> Result<()> {
    let pubjwk: serde_json::Value = serde_json::from_str(&key().public_key().to_jwk_string())?;
    let mut k = pubjwk.as_object().unwrap().clone();
    k.insert("kid".into(), json!(KID));
    k.insert("alg".into(), json!("ES256"));
    k.insert("use".into(), json!("sig"));
    let body = Bytes::from(serde_json::to_vec(&json!({ "keys": [k] }))?);
    let listener = TcpListener::bind(addr).await?;
    eprintln!("jwks on http://{addr}/auth/v1/.well-known/jwks.json");
    loop {
        let (s, _) = listener.accept().await?;
        let body = body.clone();
        tokio::spawn(async move {
            let svc = hyper::service::service_fn(move |_r: Request<Incoming>| {
                let b = body.clone();
                async move { Ok::<_, Infallible>(Response::new(Full::new(b))) }
            });
            let _ = hyper::server::conn::http1::Builder::new().serve_connection(TokioIo::new(s), svc).await;
        });
    }
}

// ---------------------------------------------------------------- latency proxy

/// Adds a fixed one-way delay in each direction, keeping byte order, to make a
/// local Postgres behave like a pooler a couple of milliseconds away.
async fn lag(addr: SocketAddr, upstream: String, delay: Duration) -> Result<()> {
    let listener = TcpListener::bind(addr).await?;
    eprintln!("lag proxy {addr} -> {upstream}, +{delay:?} each way");
    loop {
        let (client, _) = listener.accept().await?;
        let upstream = upstream.clone();
        tokio::spawn(async move {
            let Ok(server) = TcpStream::connect(&upstream).await else { return };
            let _ = client.set_nodelay(true);
            let _ = server.set_nodelay(true);
            let (cr, cw) = client.into_split();
            let (sr, sw) = server.into_split();
            tokio::spawn(pipe(cr, sw, delay));
            tokio::spawn(pipe(sr, cw, delay));
        });
    }
}

async fn pipe(mut r: tokio::net::tcp::OwnedReadHalf, mut w: tokio::net::tcp::OwnedWriteHalf, delay: Duration) {
    let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel::<(Instant, Vec<u8>)>();
    tokio::spawn(async move {
        while let Some((at, buf)) = rx.recv().await {
            tokio::time::sleep_until((at + delay).into()).await;
            if w.write_all(&buf).await.is_err() {
                break;
            }
        }
    });
    let mut buf = vec![0u8; 16 * 1024];
    loop {
        match r.read(&mut buf).await {
            Ok(0) | Err(_) => break,
            Ok(n) => {
                if tx.send((Instant::now(), buf[..n].to_vec())).is_err() {
                    break;
                }
            }
        }
    }
}

// ---------------------------------------------------------------- load run

#[derive(Default)]
struct Stats {
    hist: Mutex<HashMap<&'static str, Histogram<u64>>>,
    ok: AtomicU64,
    err: AtomicU64,
    errors: Mutex<HashMap<String, u64>>,
}

impl Stats {
    fn record(&self, name: &'static str, us: u64, ok: bool, what: impl FnOnce() -> String) {
        let mut h = self.hist.lock().unwrap();
        h.entry(name).or_insert_with(|| Histogram::new_with_bounds(1, 120_000_000, 3).unwrap()).saturating_record(us);
        drop(h);
        if ok {
            self.ok.fetch_add(1, Relaxed);
        } else {
            self.err.fetch_add(1, Relaxed);
            *self.errors.lock().unwrap().entry(what()).or_default() += 1;
        }
    }
}

struct Conn {
    target: String,
    sender: Option<hyper::client::conn::http1::SendRequest<Full<Bytes>>>,
    connects: u64,
}

impl Conn {
    async fn send(&mut self, req: Request<Full<Bytes>>) -> Result<(u16, Bytes)> {
        if self.sender.as_ref().is_none_or(|s| s.is_closed()) {
            let stream = TcpStream::connect(&self.target).await.context("connect")?;
            stream.set_nodelay(true)?;
            let (sender, conn) = hyper::client::conn::http1::handshake(TokioIo::new(stream)).await?;
            tokio::spawn(conn);
            self.sender = Some(sender);
            self.connects += 1;
        }
        let s = self.sender.as_mut().unwrap();
        s.ready().await?;
        let res = s.send_request(req).await?;
        let status = res.status().as_u16();
        let body = res.into_body().collect().await?.to_bytes();
        Ok((status, body))
    }
}

struct Vu {
    conn: Arc<tokio::sync::Mutex<Conn>>,
    token: String,
    host: String,
    stats: Arc<Stats>,
}

impl Vu {
    async fn call(&mut self, name: &'static str, method: &str, path: &str, body: Option<serde_json::Value>, auth: bool) -> Option<Bytes> {
        let mut b = Request::builder()
            .method(method)
            .uri(path)
            .header("host", &self.host)
            .header("accept-language", "en");
        // Like a browser for content; JSON we need to read back stays plain.
        if method == "GET" {
            b = b.header("accept-encoding", "br, gzip");
        }
        if auth {
            b = b.header("authorization", format!("Bearer {}", self.token));
        }
        let body = match body {
            Some(v) => {
                b = b.header("content-type", "application/json");
                Full::new(Bytes::from(serde_json::to_vec(&v).unwrap()))
            }
            None => Full::new(Bytes::new()),
        };
        let t = Instant::now();
        let mut conn = self.conn.lock().await;
        let r = conn.send(b.body(body).unwrap()).await;
        if r.is_err() {
            conn.sender = None;
        }
        drop(conn);
        let us = t.elapsed().as_micros() as u64;
        match r {
            Ok((status, bytes)) if status < 400 => {
                self.stats.record(name, us, true, String::new);
                Some(bytes)
            }
            Ok((status, bytes)) => {
                self.stats.record(name, us, false, || format!("{name} {status} {}", String::from_utf8_lossy(&bytes[..bytes.len().min(80)])));
                None
            }
            Err(e) => {
                self.stats.record(name, us, false, || format!("{name} {e}"));
                None
            }
        }
    }
}

async fn run(args: &[String]) -> Result<()> {
    let target = arg(args, "--target", "127.0.0.1:8080");
    let users: u64 = arg(args, "--users", "1000").parse()?;
    let ramp = Duration::from_secs(arg(args, "--ramp", "30").parse()?);
    let duration = Duration::from_secs(arg(args, "--duration", "120").parse()?);
    let save_every: f64 = arg(args, "--save-every", "10").parse()?;
    let saves_per_exam: u32 = arg(args, "--saves-per-exam", "20").parse()?;
    let first_user: u64 = arg(args, "--first-user", "1").parse()?;
    // Connections to the core. Default: one per user (worst case). In production
    // Fly's proxy pools users onto far fewer upstream connections.
    let nconns: u64 = arg(args, "--conns", &users.to_string()).parse()?;
    let conns: Vec<_> = (0..nconns)
        .map(|_| Arc::new(tokio::sync::Mutex::new(Conn { target: target.clone(), sender: None, connects: 0 })))
        .collect();

    let stats = Arc::new(Stats::default());
    let started = Instant::now();
    let deadline = started + ramp + duration;
    let measure_from = started + ramp;
    let mut tasks = Vec::with_capacity(users as usize);
    eprintln!("{users} users, ramp {ramp:?}, steady {duration:?}, autosave every ~{save_every}s");

    for i in 0..users {
        let n = first_user + i;
        let token = token(n)?;
        let mut vu = Vu {
            conn: conns[(i % nconns) as usize].clone(),
            token,
            host: target.clone(),
            stats: stats.clone(),
        };
        let offset = ramp.mul_f64(i as f64 / users as f64);
        tasks.push(tokio::spawn(async move {
            tokio::time::sleep(offset).await;
            let mut rng = rand::rngs::StdRng::seed_from_u64(n);
            let think = |rng: &mut rand::rngs::StdRng, mean: f64| Duration::from_secs_f64(rng.gen_range(0.5 * mean..1.5 * mean));
            while Instant::now() < deadline {
                // Landing on the practice page.
                vu.call("GET /exams", "GET", "/v1/exams", None, false).await;
                vu.call("GET /exams/ielts/tests", "GET", "/v1/exams/ielts/tests", None, true).await;
                vu.call("GET /tests/:id", "GET", &format!("/v1/tests/{TEST_ID}"), None, true).await;
                let Some(started) = vu.call("POST /attempts", "POST", "/v1/attempts", Some(json!({ "test_id": TEST_ID })), true).await else {
                    tokio::time::sleep(think(&mut rng, save_every)).await;
                    continue;
                };
                let attempt: serde_json::Value = serde_json::from_slice(&started).unwrap_or_default();
                let aid = attempt["id"].as_str().unwrap_or_default().to_string();
                // Answering: debounced autosaves while the student works. Like
                // the web client, each save sends the full answer set so far.
                let mut answers = serde_json::Map::new();
                for _ in 0..saves_per_exam {
                    tokio::time::sleep(think(&mut rng, save_every)).await;
                    if Instant::now() >= deadline {
                        return;
                    }
                    for _ in 0..rng.gen_range(1..=3) {
                        let q = format!("00000000-0000-4000-9000-{:012x}", answers.len() + 1);
                        answers.insert(q, json!(["A", "B", "C", "D"][rng.gen_range(0..4)]));
                    }
                    vu.call("PUT /attempts/:id/answers", "PUT", &format!("/v1/attempts/{aid}/answers"), Some(json!({ "answers": answers })), true).await;
                }
                vu.call("POST /attempts/:id/submit", "POST", &format!("/v1/attempts/{aid}/submit"), None, true).await;
                // Dashboard after the result.
                vu.call("GET /me", "GET", "/v1/me", None, true).await;
                vu.call("GET /me/progress", "GET", "/v1/me/progress", None, true).await;
                vu.call("GET /me/attempts", "GET", "/v1/me/attempts", None, true).await;
                tokio::time::sleep(think(&mut rng, save_every)).await;
            }
        }));
    }

    // Reset counters when the ramp ends so the report covers steady state only.
    let s2 = stats.clone();
    let reporter = tokio::spawn(async move {
        tokio::time::sleep_until(measure_from.into()).await;
        s2.hist.lock().unwrap().clear();
        s2.ok.store(0, Relaxed);
        s2.err.store(0, Relaxed);
        s2.errors.lock().unwrap().clear();
        let mut last = 0;
        loop {
            tokio::time::sleep(Duration::from_secs(10)).await;
            let now = s2.ok.load(Relaxed) + s2.err.load(Relaxed);
            eprintln!("  {:>5.0}s  {:>7.0} req/s  errors {}", measure_from.elapsed().as_secs_f64(), (now - last) as f64 / 10.0, s2.err.load(Relaxed));
            last = now;
        }
    });

    for t in tasks {
        let _ = t.await;
    }
    let mut connects = 0;
    for c in &conns {
        connects += c.lock().await.connects;
    }
    reporter.abort();
    let secs = duration.as_secs_f64();
    let ok = stats.ok.load(Relaxed);
    let err = stats.err.load(Relaxed);
    println!("\n== steady state over {secs:.0}s with {users} concurrent users on {nconns} connections ({connects} TCP connects)");
    println!("total {:.0} req/s, {} ok, {} errors ({:.3}%)", (ok + err) as f64 / secs, ok, err, 100.0 * err as f64 / (ok + err).max(1) as f64);
    println!("{:<28} {:>9} {:>9} {:>8} {:>8} {:>8} {:>8}", "endpoint", "count", "req/s", "p50 ms", "p95 ms", "p99 ms", "max ms");
    let hist = stats.hist.lock().unwrap();
    let mut names: Vec<_> = hist.keys().copied().collect();
    names.sort();
    for n in names {
        let h = &hist[n];
        let ms = |q: f64| h.value_at_quantile(q) as f64 / 1000.0;
        println!("{:<28} {:>9} {:>9.0} {:>8.2} {:>8.2} {:>8.2} {:>8.1}", n, h.len(), h.len() as f64 / secs, ms(0.5), ms(0.95), ms(0.99), h.max() as f64 / 1000.0);
    }
    let errs = stats.errors.lock().unwrap();
    let mut e: Vec<_> = errs.iter().collect();
    e.sort_by(|a, b| b.1.cmp(a.1));
    for (k, v) in e.iter().take(8) {
        println!("  error x{v}: {k}");
    }
    Ok(())
}
