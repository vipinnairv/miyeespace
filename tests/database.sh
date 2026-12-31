#!/usr/bin/env bash
# Database tests on a throwaway database: every migration, then the rules that
# keep one organisation's data away from another's, and the activity log.
# Needs a Postgres 15+ server reached through the usual PGHOST / PGPORT / PGUSER.
set -euo pipefail
cd "$(dirname "$0")/.."
db="miyeespace_test_$$"
run() { psql -d "$db" -qAt -v ON_ERROR_STOP=1 "$@"; }
export PGOPTIONS="-c client_min_messages=warning"
createdb "$db"
trap 'dropdb --if-exists "$db"' EXIT

run -f tests/supabase-stub.sql
for f in supabase/migrations/*.sql; do run -f "$f"; done
run -f supabase/upgrade-activity.sql   # a live site runs this file; it must be safe to repeat
npx tsx --conditions=react-server tests/make-demo-sql.ts | run -f - > /dev/null
run -f tests/database.sql
# Somebody tries the demo, then it is rebuilt: their activity goes with the old one.
run -c "select set_config('request.jwt.claim.sub', (select id::text from public.users where role = 'ADMIN' order by email limit 1), false); update public.startups set city = 'Testville'" > /dev/null
[ "$(run -c 'select count(*) > 0 from public.activity_log')" = t ] || { echo "demo visitor's change was not logged"; exit 1; }
npx tsx --conditions=react-server tests/make-demo-sql.ts | run -f - > /dev/null
run -c "do \$\$ begin assert (select count(*) from public.activity_log where org_id not in (select id from public.organizations)) = 0, 'old demo activity is left behind'; end \$\$"
echo "Database tests passed"
