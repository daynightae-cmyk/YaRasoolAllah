#!/usr/bin/env bash
# يشغّل على قاعدة مؤقتة محلية فقط
set -euo pipefail
cd "$(dirname "$0")/.."
DB=mihrab_test
run(){ su postgres -c "psql -q -v ON_ERROR_STOP=1 -d $DB" < "$1"; }
su postgres -c "dropdb --if-exists $DB && createdb $DB"
run tests/00_supabase_shim.sql
for f in sql/0*.sql; do echo "== $f"; run "$f"; done
echo "== tests"; run tests/01_rls_test.sql 2>&1 | grep -E 'PASS|FAIL|ERROR'
echo "== preflight on populated db (must fail)"
if run sql/000_preflight.sql >/dev/null 2>&1; then echo FAIL; exit 1; else echo PASS; fi
