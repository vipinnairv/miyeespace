#!/usr/bin/env bash
# Rebuild supabase/setup.sql: clean-up header + all migrations + seed, in order.
# Run from the repo root after changing any migration or the seed.
set -euo pipefail
out=supabase/setup.sql
head=$(sed -n '1,/^-- END HEADER$/p' "$out" | sed '$d')
{
  printf '%s\n-- END HEADER\n' "$head"
  for f in supabase/migrations/*.sql supabase/seed.sql; do
    printf '\n-- ===== %s =====\n' "$f"
    cat "$f"
  done
} > "$out.tmp"
mv "$out.tmp" "$out"
echo "Wrote $out"
