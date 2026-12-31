-- Run by tests/database.sh after the migrations and the demo data. Everything here is rolled back.
begin;

-- Every table has Row Level Security, and no rule asks "who is this?" once per row.
do $$ begin
  assert not exists (select 1 from pg_tables where schemaname = 'public' and not rowsecurity), 'a table has no Row Level Security';
  assert not exists (select 1 from pg_policies where schemaname = 'public'
    and coalesce(qual, '') || ' ' || coalesce(with_check, '') ~ '(?<!SELECT )(is_admin|is_super_admin|current_org_id|current_app_role|current_startup_id|auth\.uid)\(\)'),
    'an access rule calls a function per row: wrap it in (select ...)';
end $$;

-- A second organisation, and people to act as.
insert into auth.users (id, email) values ('00000000-0000-4000-8000-000000000002', 'other@example.com');
insert into public.organizations (id, name, slug, org_type) values ('00000000-0000-4000-8000-0000000000aa', 'Other Hub', 'other-hub', 'INCUBATOR');
insert into public.users (id, full_name, email, role, org_id)
values ('00000000-0000-4000-8000-000000000002', 'Other Admin', 'other@example.com', 'ADMIN', '00000000-0000-4000-8000-0000000000aa');
create temp table who as
  select (select id from public.organizations where slug = 'demo-incubator') as org,
         (select u.id from public.users u join public.organizations o on o.id = u.org_id where o.slug = 'demo-incubator' and u.role = 'ADMIN' order by u.email limit 1) as admin,
         (select id from public.users where role = 'FOUNDER' order by email limit 1) as founder,
         '00000000-0000-4000-8000-000000000002'::uuid as other;
grant select on who to authenticated;
create function pg_temp.act_as(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;

do $$ begin assert (select count(*) from public.activity_log where org_id = (select org from who)) = 0, 'building the demo was logged'; end $$;

-- ---- The admin makes changes
select pg_temp.act_as(admin) from who \g /dev/null
set local role authenticated;
do $$
declare v_startup uuid; v_payment uuid; v_draft uuid; v_n bigint; r public.activity_log;
begin
  select id into v_startup from public.startups order by name limit 1;
  insert into public.payments (org_id, startup_id, amount, received_on) values ((select org from who), v_startup, 500, current_date) returning id into v_payment;
  select * into r from public.activity_log order by id desc limit 1;
  assert r.action = 'ADDED' and r.entity = 'payments' and r.entity_id = v_payment and r.startup_id = v_startup and r.label like '₹500%', 'payment not logged';
  assert r.actor_id = (select admin from who) and r.actor_name is not null, 'wrong person logged';

  update public.payments set amount = 600 where id = v_payment;
  select * into r from public.activity_log order by id desc limit 1;
  assert r.action = 'CHANGED' and (r.changes -> 'amount' ->> 0)::numeric = 500 and (r.changes -> 'amount' ->> 1)::numeric = 600, 'old and new amount not logged';
  delete from public.payments where id = v_payment;
  assert (select action from public.activity_log order by id desc limit 1) = 'REMOVED', 'removal not logged';

  -- Private details: that they changed, not what they are
  update public.startups set pan = 'ZZZZZ9999Z' where id = v_startup;
  assert (select changes -> 'pan' from public.activity_log order by id desc limit 1) = '[null, null]'::jsonb, 'PAN copied into the log';
  assert not exists (select 1 from public.activity_log where changes::text like '%ZZZZZ9999Z%'), 'PAN copied into the log';

  -- Saving without changing anything, and drafts, are not activity; issuing is
  select count(*) into v_n from public.activity_log;
  update public.startups set name = name where id = v_startup;
  insert into public.invoices (org_id, startup_id, invoice_type, service_month, status, invoice_date, due_date, bill_to_name, lines, net_amount, total)
  values ((select org from who), v_startup, 'MANUAL', date_trunc('month', current_date), 'DRAFT', current_date, current_date, 'Test', '[]', 100, 100) returning id into v_draft;
  assert (select count(*) from public.activity_log) = v_n, 'a draft or an empty save was logged';
  perform public.issue_invoice(v_draft);
  select * into r from public.activity_log order by id desc limit 1;
  assert r.entity = 'invoices' and r.changes -> 'status' = '["DRAFT", "ISSUED"]'::jsonb and r.label is not null, 'issuing an invoice not logged';
end $$;

-- Nobody can rewrite the log
do $$
declare q text;
begin
  foreach q in array array['delete from public.activity_log', 'update public.activity_log set actor_name = ''x''',
    'insert into public.activity_log (org_id, action, entity) select org, ''ADDED'', ''users'' from who', 'truncate public.activity_log'] loop
    begin
      execute q;
      raise exception 'allowed: %', q using errcode = 'assert_failure';
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;

-- ---- A founder: own startup only, no log
select pg_temp.act_as(founder) from who \g /dev/null
do $$ begin
  assert (select count(*) from public.activity_log) = 0, 'a founder can read the log';
  assert (select count(distinct id) from public.startups) = 1, 'a founder can see other startups';
  assert (select count(*) from public.invoices where status <> 'ISSUED') = 0, 'a founder can see drafts';
end $$;

-- ---- Another organisation's admin: nothing of the first one's
select pg_temp.act_as(other) from who \g /dev/null
do $$
declare t text; v_n bigint;
begin
  for t in select c.table_name from information_schema.columns c join pg_tables p on p.schemaname = 'public' and p.tablename = c.table_name
           where c.table_schema = 'public' and c.column_name = 'org_id' and c.table_name <> 'invoice_counters' loop
    execute format('select count(*) from public.%I where org_id = (select org from who)', t) into v_n;
    assert v_n = 0, 'another organisation can read ' || t;
  end loop;
  assert (select count(*) from public.v_space_busy_slots) = 0, 'another organisation can see busy times';
  update public.startups set name = 'x' where org_id = (select org from who);
  get diagnostics v_n = row_count;
  assert v_n = 0, 'another organisation can change startups';
end $$;

-- ---- Deleting an organisation takes its log with it
reset role;
delete from public.users where org_id = '00000000-0000-4000-8000-0000000000aa';
delete from public.organizations where id = '00000000-0000-4000-8000-0000000000aa';
do $$ begin assert not exists (select 1 from public.activity_log where org_id = '00000000-0000-4000-8000-0000000000aa'), 'log outlives its organisation'; end $$;
rollback;
