# Load test

Simulates students practising: each virtual user has its own Supabase-style
ES256 token, opens the catalogue and the test list, loads a 40-question
reading mock, starts an attempt, autosaves its full answer set every few
seconds (like the web client), submits, then opens the dashboard and repeats.

`bench.sh` runs the release core pinned to **one CPU** (like a Fly
`shared-cpu-1x`), talking to Postgres through a small proxy that adds about
**3 ms round trip** (a pooler in the same region is 1 to 3 ms), and prints
latency per endpoint, core RSS and CPU, and Postgres load.

```bash
# Postgres 16 with the Supabase stand-in, schema, seed and 20k test users
createdb aphust
for f in scripts/loadtest/shim.sql supabase/migrations/*.sql supabase/seed.sql scripts/loadtest/fixture.sql; do
  psql -d aphust -v ON_ERROR_STOP=1 -f "$f"; done
(cd core && cargo build --release) && (cd scripts/loadtest && cargo build --release)

USERS=20000 CONNS=200  scripts/loadtest/bench.sh   # Fly's proxy pools users onto few connections
USERS=20000 CONNS=2000 scripts/loadtest/bench.sh   # worst case: many open connections
SAVE_EVERY=1 CONNS=500 scripts/loadtest/bench.sh   # 10x autosave rate, to find the ceiling
```

Knobs: `USERS`, `CONNS`, `RAMP`, `DURATION` (seconds), `SAVE_EVERY` (mean
seconds between autosaves), `DELAY_MS` (one-way DB delay), `DB_MAX_CONNECTIONS`,
`WORKER_THREADS`, `CORE_CPUS`. The machine needs a file-descriptor limit above
`CONNS` + 100.

Recorded runs are in `results/`.
