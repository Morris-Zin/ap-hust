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

## Database

```bash
supabase db push          # applies supabase/migrations
psql "$DATABASE_URL" -f supabase/seed.sql
```

All sample questions are original and follow the official formats. Never add copyrighted exam material.

## Develop

```bash
# core
cd core && cp .env.example .env && cargo run

# web
cd web && cp .env.example .env.local && npm install && npm run dev
```
