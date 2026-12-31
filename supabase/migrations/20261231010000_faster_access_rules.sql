-- =============================================================================
-- MiyeeSpace · Faster access rules
-- The Row Level Security rules ask "which organisation, startup and role is
-- this person?". Written as plain function calls, Postgres asks again for every
-- row it reads. Wrapped in (select ...), it asks once per query. The rules
-- themselves stay exactly the same: who can see or change what does not change.
-- Safe to run more than once.
-- =============================================================================
do $$
declare
  p record;
  v_calls constant text := '(?<!SELECT )((public\.)?(is_admin|is_super_admin|current_org_id|current_app_role|current_startup_id)|auth\.uid)\(\)';
  v_using text;
  v_check text;
begin
  for p in select tablename, policyname, qual, with_check from pg_policies where schemaname = 'public' loop
    v_using := regexp_replace(p.qual, v_calls, '(SELECT \1())', 'g');
    v_check := regexp_replace(p.with_check, v_calls, '(SELECT \1())', 'g');
    if v_using is distinct from p.qual or v_check is distinct from p.with_check then
      execute format('alter policy %I on public.%I', p.policyname, p.tablename)
        || coalesce(' using (' || v_using || ')', '')
        || coalesce(' with check (' || v_check || ')', '');
    end if;
  end loop;
end $$;

-- Busy times (calendar, floor map): same change.
create or replace view public.v_space_busy_slots as
select b.id, b.space_id, lower(b.during) as starts_at, upper(b.during) as ends_at, b.status
from public.bookings b
where b.status in ('AUTO_APPROVED', 'PENDING_APPROVAL', 'APPROVED')
  and b.org_id = (select public.current_org_id());
