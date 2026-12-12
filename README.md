# AP Hust

Exam practice platform for IELTS, SAT and HSK: full timed mock exams, section drills, instant scoring and progress tracking, with a Pro subscription.

Built for extreme performance and a tiny hosting footprint.

| Folder | What | Notes |
| --- | --- | --- |
| `core/` | Rust API (Axum, sqlx, Postgres) | One small binary. Exams, attempts, scoring, entitlements, Stripe webhooks. |
| `web/` | Next.js UI, **static export** | No Node server in production. Deploy `web/out` to a CDN. |
| `supabase/` | Database migrations and seed | Supabase hosts Postgres and Auth. |

## Rules for `web/`

`web/` is built with `output: "export"`, so:

- No server actions, route handlers, `proxy.ts`/middleware, cookies or headers.
- Dynamic routes need `generateStaticParams`. For data-driven pages use query params instead, e.g. `/exam/?test=<id>`.
- All data comes from the Rust core through `web/src/lib/api.ts`. Types live in `web/src/lib/types.ts` and mirror `core/src/models.rs`.
- Auth runs in the browser with `web/src/lib/supabase.ts`; the access token is sent to the core as a bearer token.
- Keep the JS small: no heavy UI kits, prefer CSS over JS animation, lazy-load anything below the fold.

## Core API (`/v1`)

Send `Authorization: Bearer <supabase access token>` where needed and `Accept-Language: my` for Burmese labels.

| Method | Path | Auth | What |
| --- | --- | --- | --- |
| GET | `/exams` | none | Exams and sections (cached) |
| GET | `/exams/{id}/tests` | optional | Tests with `locked` and your `best_band` |
| GET | `/tests/{id}` | optional (Pro tests need Pro) | Test content, never includes answers |
| POST | `/attempts` `{test_id}` | yes | Start, or resume the open attempt |
| PUT | `/attempts/{id}/answers` `{answers}` | yes | Autosave (merges) |
| POST | `/attempts/{id}/submit` | yes | Grade and return the result |
| GET | `/attempts/{id}` | yes | Result with answer keys and explanations |
| GET / PATCH | `/me` | yes | Profile, plan, locale (`en` or `my`) |
| GET | `/me/attempts`, `/me/progress` | yes | History, streak, bands over time, section accuracy |
| POST | `/billing/checkout` `{plan}`, `/billing/portal` | yes | Stripe Checkout and Customer Portal URLs |
| POST | `/webhooks/stripe` | Stripe signature | Subscription sync (idempotent) |

Scoring: objective questions are graded instantly. IELTS Listening and Reading use the raw-score-to-band tables, SAT sections are scaled to 200 to 800, and HSK sections to 100. Essays and speaking are stored as `submitted` until rubric scoring runs.

Measured locally (release build): 8 MB binary, about 8 MB RSS at idle and 12 MB under load, roughly 95k requests per second on `/v1/exams` with a 0.9 ms p99.

### Scale: 20,000 students on one small machine

Load test (`scripts/loadtest`): 20,000 signed-in students taking timed exams, autosaving every ~10 s, submitting and opening the dashboard. Core pinned to one CPU, Postgres ~3 ms away.

| | Before | After |
| --- | --- | --- |
| Errors | 13% (DB pool timeouts) | 0 of 245,000 requests |
| Throughput | 1,029 req/s, never reached autosave | 2,046 req/s sustained |
| p50 / p99, autosave | n/a | 0.13 ms / 3.6 ms |
| p50 / p99, start attempt | 45 s / 84 s | 3.6 ms / 6 ms |
| p99, submit and grade | n/a | 97 ms |
| Core CPU | n/a | 10% of one core |
| Core memory | n/a | 8 MB idle, 66 MB peak (200 proxy connections), 148 MB with 2,000 |
| Postgres | pool exhausted | 39 transactions/s |

What makes it hold:

- **Write-behind autosave** (`core/src/autosave.rs`). Saves are checked against an in-memory list of open attempts and merged; every second one `UPDATE ... FROM unnest(...)` writes all of them. 2,000 saves/s cost Postgres about one transaction per second. Submit and resume take pending answers first, and the client resends its full answer set on each save, so a crash loses nothing that the next save does not restore. Run more than one machine? Set `AUTOSAVE_FLUSH_MS=0` to write through.
- **Token verification cache.** Verified JWTs are kept by SHA-256 until they expire, and JWKS keys are decoded once, so ES256 is checked once per token instead of on every request.
- **Content served pre-compressed.** Catalogue and test content are serialised and Brotli/gzip-compressed once, then served with an ETag (304 when unchanged). Pro status is cached for 60 s and cleared by every Stripe webhook; answer keys are cached for grading and review.
- **Fewer round trips.** No ping before each pooled query, start-or-resume is one upsert, the test list fetches Pro status and best scores in one query, submit grades without a transaction (guarded update) and `/me` no longer writes on every read.

Hosting: one Fly `shared-cpu-1x` with 256 MB is enough for 20,000 concurrent students, with 10x CPU headroom. `fly.toml` caps in-flight requests at 1,000 so bursts cannot push memory up. Postgres: Supabase's session pooler with `DB_MAX_CONNECTIONS=10`; at a 10x autosave rate (5,300 req/s) nothing failed but latency rose to seconds, with the core at 34% CPU: the ceiling is database round trips, so raise `DB_MAX_CONNECTIONS` or move closer to the database before the core needs more CPU.

## Database

```bash
supabase db push          # applies supabase/migrations
psql "$DATABASE_URL" -f supabase/seed.sql
```

All sample questions are original and follow the official formats. Never add copyrighted exam material.

## Play with it locally

**Quickest, no setup beyond Node:** the web app has a demo mode that runs entirely in the browser with sample IELTS tests and saves progress in local storage. It turns on when no API URL is set.

```bash
cd web && npm install && npm run dev     # open http://localhost:3000
```

To package that demo for hosting under a sub-path (for example a Claude artifact), run `scripts/build-demo.sh`.

**Full stack (real login, database, Rust core):** needs Docker, Node 22+ and Rust.

```bash
scripts/dev.sh                           # open http://localhost:3000
```

This starts a local Supabase (Postgres and Auth, with the migrations and seed applied), the Rust core on :8080 and the web app on :3000. Sign up with any email; confirmation is off locally. Local Supabase Studio is at http://localhost:54323. Stop the database with `npx supabase stop`.

## Deploy

Every push to `main` deploys to Fly.io (one 256 MB machine in Singapore serving the API and the static site) once these repo secrets exist: `FLY_API_TOKEN`, `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`. Without them the deploy job skips. `scripts/migrate.sh` applies migrations and seeds an empty database. Optional: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_YEARLY`; repo variables `FLY_APP` and `PUBLIC_WEB_URL`.
