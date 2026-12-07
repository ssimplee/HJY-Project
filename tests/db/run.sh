#!/usr/bin/env bash
# Runs migrations + seed + supabase/tests/*.test.sql on a throwaway plain Postgres.
# Use this where Docker isn't available (e.g. CI). With Docker, prefer `npm run test:db`.
# Requires Postgres server binaries (initdb, pg_ctl, psql) on PATH or PG_BIN.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PG_BIN="${PG_BIN:-$(dirname "$(command -v initdb || ls /usr/lib/postgresql/*/bin/initdb | tail -1)")}"
TMP="$(mktemp -d)"; PORT="${PGTEST_PORT:-54399}"
# Postgres refuses to run as root, so drop to the postgres user when needed.
if [ "$(id -u)" = "0" ]; then chown postgres "$TMP"; run() { su postgres -s /bin/bash -c "$*"; }
else run() { bash -c "$*"; }; fi
cleanup() { run "$PG_BIN/pg_ctl -D $TMP/data -m immediate stop" >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT

run "$PG_BIN/initdb -D $TMP/data -U postgres -A trust" >/dev/null
run "$PG_BIN/pg_ctl -D $TMP/data -o '-p $PORT -k $TMP' -l $TMP/log start -w" >/dev/null
PSQL=(psql -h "$TMP" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" -f "$ROOT/tests/db/supabase_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f"; done
"${PSQL[@]}" -f "$ROOT/supabase/seed.sql"
"${PSQL[@]}" -f "$ROOT/tests/db/pgtap_shim.sql"

FAIL=0
for t in "$ROOT"/supabase/tests/*.test.sql; do
  echo "# $(basename "$t")"
  OUT="$(grep -viE 'create extension .*pgtap' "$t" | "${PSQL[@]}" -t -A 2>&1)" || FAIL=1
  echo "$OUT" | grep -E '^(ok|not ok|1\.\.|#)|ERROR' || true
  echo "$OUT" | grep -qE '^not ok|ERROR' && FAIL=1
done
[ "$FAIL" = "0" ] && echo "ALL DB TESTS PASSED" || { echo "DB TESTS FAILED"; exit 1; }
