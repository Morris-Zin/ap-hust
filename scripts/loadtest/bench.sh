#!/usr/bin/env bash
# Runs the core against local Postgres (through a ~2 ms RTT proxy, like a
# Supabase pooler in the same region) with the core pinned to one CPU, like a
# Fly shared-cpu-1x machine. Prints load results, core RSS/CPU and DB load.
#
#   CORE=../../core/target/release/ap_core USERS=20000 CONNS=2000 ./bench.sh
# Needs: Postgres with shim.sql, the migrations, seed.sql and fixture.sql
# applied, reachable at PGURL (default postgres://postgres@127.0.0.1:5432/aphust).
set -euo pipefail
cd "$(dirname "$0")"
CORE=${CORE:-../../core/target/release/ap_core}
LT=${LT:-./target/release/loadtest}
PGURL=${PGURL:-postgres://postgres@127.0.0.1:5432/aphust}
USERS=${USERS:-20000} CONNS=${CONNS:-$USERS} RAMP=${RAMP:-60} DURATION=${DURATION:-120}
SAVE_EVERY=${SAVE_EVERY:-10} DELAY_MS=${DELAY_MS:-0.5}
CORE_CPUS=${CORE_CPUS:-0} LT_CPUS=${LT_CPUS:-2,3}

psql -q "$PGURL" -c "truncate attempts; select pg_stat_reset(); select pg_stat_reset_shared('wal');" >/dev/null
pids=()
cleanup() { kill "${pids[@]}" 2>/dev/null || true; wait 2>/dev/null || true; }
trap cleanup EXIT
taskset -c "$LT_CPUS" "$LT" jwks --listen 127.0.0.1:9999 2>/dev/null & pids+=($!)
taskset -c "$LT_CPUS" "$LT" lag --listen 127.0.0.1:6432 --upstream 127.0.0.1:5432 --delay-ms "$DELAY_MS" 2>/dev/null & pids+=($!)
sleep 0.5
DATABASE_URL="${PGURL/5432/6432}" SUPABASE_URL=http://127.0.0.1:9999 BIND_ADDR=127.0.0.1:8080 \
  WORKER_THREADS=${WORKER_THREADS:-2} DB_MAX_CONNECTIONS=${DB_MAX_CONNECTIONS:-10} RUST_LOG=${RUST_LOG:-warn} \
  taskset -c "$CORE_CPUS" "$CORE" > /tmp/core.log 2>&1 & core=$!; pids+=($core)
sleep 1
idle_rss=$(awk '/VmRSS/{print $2}' /proc/$core/status)

# Sample core RSS and CPU every second.
( peak=0; prev=$(awk '{print $14+$15}' /proc/$core/stat); : > /tmp/core.samples
  while kill -0 $core 2>/dev/null; do sleep 1
    rss=$(awk '/VmRSS/{print $2}' /proc/$core/status 2>/dev/null || echo 0)
    cur=$(awk '{print $14+$15}' /proc/$core/stat 2>/dev/null || echo $prev)
    echo "$rss $((cur-prev))" >> /tmp/core.samples; prev=$cur
  done ) & pids+=($!)

# DB counters cover the steady state only.
( sleep "$RAMP"; psql -q "$PGURL" -c "select pg_stat_reset(); select pg_stat_reset_shared('wal');" >/dev/null ) & pids+=($!)
taskset -c "$LT_CPUS" "$LT" run --target 127.0.0.1:8080 --users "$USERS" --conns "$CONNS" \
  --ramp "$RAMP" --duration "$DURATION" --save-every "$SAVE_EVERY"

tail -n "$DURATION" /tmp/core.samples | awk -v idle="$idle_rss" '
  { if ($1>peak) peak=$1; cpu+=$2; n++ }
  END { printf "core: idle RSS %.1f MB, peak RSS %.1f MB, avg CPU %.0f%% of one core (steady state)\n", idle/1024, peak/1024, cpu/n }'
psql -At "$PGURL" -c "select 'postgres: ' || round((xact_commit+xact_rollback)/${DURATION}.0) || ' txn/s, ' || round(tup_updated/${DURATION}.0) || ' row updates/s' from pg_stat_database where datname = current_database()"
psql -At "$PGURL" -c "select 'postgres WAL: ' || pg_size_pretty(wal_bytes) || ' total, ' || wal_records || ' records' from pg_stat_wal"
grep -ciE "error|panic" /tmp/core.log | sed 's/^/core log error lines: /'
