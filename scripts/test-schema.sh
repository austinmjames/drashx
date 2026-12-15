#!/usr/bin/env bash
# Applies the core migration to a throwaway local database and runs the RLS smoke test.
# Requires PostgreSQL 16 with a "main" cluster (the package default on Debian/Ubuntu).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="drashx_schema_test"

if command -v pg_ctlcluster >/dev/null 2>&1; then
  # start exits non-zero when the cluster is already up; that is not a failure.
  sudo pg_ctlcluster 16 main start >/dev/null 2>&1 || true
fi

PSQL=(psql -v ON_ERROR_STOP=1)
if ! psql -d postgres -c "select 1" >/dev/null 2>&1; then
  PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)
fi

"${PSQL[@]}" -d postgres -c "drop database if exists ${DB};"
"${PSQL[@]}" -d postgres -c "create database ${DB};"
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/auth_stub.sql"
for migration in "$ROOT"/supabase/migrations/*.sql; do
  "${PSQL[@]}" -d "$DB" -f "$migration"
done
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/rls_smoke.sql"
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/project_english.sql"
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/commentary_rls.sql"
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/chapter_intro_articles.sql"
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/public_profile_drafts.sql"
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/unified_introduction_scopes.sql"
"${PSQL[@]}" -d "$DB" -f "$ROOT/supabase/tests/project_progress.sql"
echo "Schema and RLS smoke test passed."
