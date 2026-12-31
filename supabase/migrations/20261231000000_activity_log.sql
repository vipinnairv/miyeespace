-- =============================================================================
-- MiyeeSpace · Activity log
-- Who changed what, and when, on money, contracts, people and settings.
-- Written by triggers, so every route into the database is covered. Admins read
-- their own organisation's log; nobody can edit it through the app.
-- Safe to run more than once.
-- =============================================================================
create table if not exists public.activity_log (
  id           bigint generated always as identity primary key,
  org_id       uuid not null references public.organizations(id) on delete cascade,
  at           timestamptz not null default now(),
  actor_id     uuid,             -- null: done by the app itself (adding a sign-in, for example)
  actor_name   text,             -- copied, so it survives the person leaving
  action       text not null check (action in ('ADDED', 'CHANGED', 'REMOVED')),
  entity       text not null,    -- table name
  entity_id    uuid,
  startup_id   uuid,
  startup_name text,
  label        text,
  -- {"column": [old, new]}; [null, null] means "changed", for details not copied here
  changes      jsonb not null default '{}'::jsonb
);
create index if not exists activity_log_org_at on public.activity_log (org_id, at desc, id desc);

alter table public.activity_log enable row level security;
drop policy if exists activity_log_admin_read on public.activity_log;
create policy activity_log_admin_read on public.activity_log
  for select to authenticated
  using (org_id = (select public.current_org_id()) and (select public.is_admin()));
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;

create or replace function public.log_activity()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_old   jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) else '{}'::jsonb end;
  v_new   jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) else '{}'::jsonb end;
  v_row   jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_uid   uuid := auth.uid();
  v_org   uuid := (case when tg_table_name = 'organizations' then v_row ->> 'id' else v_row ->> 'org_id' end)::uuid;
  v_slug  text;
  v_startup uuid;
  v_changes jsonb := '{}'::jsonb;
  -- Bookkeeping columns that say nothing to a reader
  v_skip  constant text[] := array['id', 'org_id', 'created_at', 'updated_at', 'created_by', 'set_by', 'startup_id', 'invoice_id',
    'booking_id', 'external_ref', 'lines', 'lease_approved_by', 'reviewed_by', 'reviewed_at', 'verified_by', 'logo_url',
    'seat_plan_id', 'property_id', 'document_type_id', 'cabin_assigned', 'issued_at'];
  -- Personal and company identifiers: the log says they changed, not what they are
  v_private constant text[] := array['pan', 'tan', 'cin', 'gstin', 'email', 'contact_phone', 'contact_email', 'billing_email', 'billing_address',
    'bill_to_address', 'bill_to_gstin', 'cc_emails', 'bcc_emails', 'poc_name', 'poc_email', 'poc_phone', 'poc_alt_phone',
    'accounting_poc', 'collection_poc', 'address'];
  k text;
begin
  -- Deleting a whole organisation removes its rows too: nothing left to log against.
  select slug into v_slug from public.organizations where id = v_org;
  if not found then return null; end if;
  -- The daily rebuild of the public demo is not somebody's activity.
  if v_uid is null and v_slug = 'demo-incubator' then return null; end if;

  -- Drafts are remade freely; the log starts when an invoice is issued.
  if tg_table_name = 'invoices'
     and coalesce(v_old ->> 'status', 'DRAFT') = 'DRAFT' and coalesce(v_new ->> 'status', 'DRAFT') = 'DRAFT' then
    return null;
  end if;
  -- Charges copied from bookings are refreshed by the app; people's own entries are logged.
  if tg_table_name = 'consumptions' and v_row ->> 'source' = 'BOOKING'
     and not (tg_op = 'UPDATE' and v_old -> 'chargeable' is distinct from v_new -> 'chargeable') then
    return null;
  end if;
  -- Bookings: only decisions and cancellations.
  if tg_table_name = 'bookings'
     and (tg_op <> 'UPDATE' or v_old -> 'status' = v_new -> 'status') then
    return null;
  end if;

  if tg_op = 'UPDATE' then
    for k in select key from jsonb_object_keys(v_new) key loop
      if k = any (v_skip) or v_old -> k is not distinct from v_new -> k then continue; end if;
      v_changes := v_changes || jsonb_build_object(k,
        case when k = any (v_private) then '[null, null]'::jsonb else jsonb_build_array(v_old -> k, v_new -> k) end);
    end loop;
    if v_changes = '{}'::jsonb then return null; end if;
  end if;

  v_startup := (case when tg_table_name = 'startups' then v_row ->> 'id' else v_row ->> 'startup_id' end)::uuid;
  insert into public.activity_log (org_id, actor_id, actor_name, action, entity, entity_id, startup_id, startup_name, label, changes)
  values (
    v_org, v_uid,
    (select full_name from public.users where id = v_uid),
    case tg_op when 'INSERT' then 'ADDED' when 'DELETE' then 'REMOVED' else 'CHANGED' end,
    tg_table_name, (v_row ->> 'id')::uuid, v_startup,
    case when tg_table_name = 'startups' then v_row ->> 'name' else (select name from public.startups where id = v_startup) end,
    left(case tg_table_name
      when 'invoices'        then v_row ->> 'invoice_no'
      when 'payments'        then concat_ws(' ', '₹' || (v_row ->> 'amount'), 'on', v_row ->> 'received_on', v_row ->> 'reference')
      when 'deposit_entries' then concat_ws(' ', '₹' || (v_row ->> 'amount'), 'due', v_row ->> 'due_date')
      when 'allotments'      then concat_ws(' ', v_row ->> 'quantity', '×', (select name from public.seat_plans where id = (v_row ->> 'seat_plan_id')::uuid),
                                            'at ₹' || (v_row ->> 'monthly_price'))
      when 'credit_terms'    then concat_ws(' ', v_row ->> 'kind', v_row ->> 'value')
      when 'consumptions'    then concat_ws(' ', v_row ->> 'description', '₹' || (v_row ->> 'amount'))
      when 'users'           then concat_ws(' ', v_row ->> 'full_name', '(' || lower(v_row ->> 'role') || ')')
      when 'bookings'        then concat_ws(' ', (select name from public.spaces where id = (v_row ->> 'space_id')::uuid),
                                            to_char((v_row ->> 'starts_at')::timestamptz at time zone 'Asia/Kolkata', 'DD-MM-YYYY HH24:MI'))
      else v_row ->> 'name'
    end, 200),
    v_changes);
  return null;
exception when others then
  -- A problem with the log must never stop an invoice or a payment.
  raise warning 'activity log: %', sqlerrm;
  return null;
end $$;
revoke all on function public.log_activity() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['invoices', 'payments', 'deposit_entries', 'allotments', 'credit_terms', 'consumptions',
    'startups', 'users', 'seat_plans', 'properties', 'bookings'] loop
    execute format('drop trigger if exists %I on public.%I', 'zz_log_activity', t);
    execute format('create trigger zz_log_activity after insert or update or delete on public.%I for each row execute function public.log_activity()', t);
  end loop;
  drop trigger if exists zz_log_activity on public.organizations;
  create trigger zz_log_activity after update on public.organizations for each row execute function public.log_activity();
end $$;

-- The demo rebuild deletes its organisation with triggers (and so cascades) switched
-- off. ALWAYS makes this one run even then, so old demo activity goes with it.
create or replace function public.clear_activity_log()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.activity_log where org_id = old.id;
  return null;
end $$;
revoke all on function public.clear_activity_log() from public, anon, authenticated;
drop trigger if exists zz_clear_activity_log on public.organizations;
create trigger zz_clear_activity_log after delete on public.organizations for each row execute function public.clear_activity_log();
alter table public.organizations enable always trigger zz_clear_activity_log;
