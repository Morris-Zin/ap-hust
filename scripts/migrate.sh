#!/usr/bin/env bash
# Apply supabase/migrations/*.sql in order, once each, then seed an empty catalogue.
# Usage: DATABASE_URL=... scripts/migrate.sh
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL is required}"
cd "$(dirname "$0")/.."
PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" -c "create table if not exists public._migrations (name text primary key, applied_at timestamptz not null default now());
                 alter table public._migrations enable row level security;"

for f in supabase/migrations/*.sql; do
  name=$(basename "$f")
  done=$("${PSQL[@]}" -tAc "select 1 from public._migrations where name = '$name'")
  if [ -z "$done" ]; then
    echo "applying $name"
    "${PSQL[@]}" -1 -f "$f" -c "insert into public._migrations (name) values ('$name')"
  fi
done

if [ -z "$("${PSQL[@]}" -tAc "select 1 from exams limit 1")" ]; then
  echo "seeding catalogue"
  "${PSQL[@]}" -1 -f supabase/seed.sql
fi
echo "database up to date"
