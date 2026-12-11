#!/usr/bin/env bash
# Run the whole stack locally: Supabase (Docker), the Rust core and the web app.
# Needs Docker, Node 22+ and Rust (rustup.rs). Ctrl+C stops the core and web;
# `npx supabase stop` stops the database.
set -euo pipefail
cd "$(dirname "$0")/.."

npx --yes supabase start            # Postgres + Auth on :54321/:54322, applies migrations and seed
eval "$(npx --yes supabase status -o env | sed 's/^/export /')"

export DATABASE_URL="${DB_URL}"
export SUPABASE_URL="${API_URL}"
export SUPABASE_JWT_SECRET="${JWT_SECRET:-}"
export CORS_ORIGINS="http://localhost:3000"

(cd core && cargo run --release) &
CORE=$!
trap 'kill $CORE 2>/dev/null' EXIT

cd web
[ -d node_modules ] || npm install
NEXT_PUBLIC_API_URL="http://localhost:8080" \
NEXT_PUBLIC_SUPABASE_URL="${API_URL}" \
NEXT_PUBLIC_SUPABASE_ANON_KEY="${ANON_KEY}" \
npm run dev
