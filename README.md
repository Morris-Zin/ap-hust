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

## Develop

```bash
# core
cd core && cp .env.example .env && cargo run

# web
cd web && cp .env.example .env.local && npm install && npm run dev
```
