-- =============================================================================
-- MiyeeSpace · Tenant profile and lease, KYC documents, security deposits,
-- credit / discount terms, consumption, credit & debit notes and payments
--
-- * Startups gain company KYC fields (PAN, TAN, CIN, contacts), lease terms
--   (lock-in, notice, deposit, agreement registration, handover) and a lease
--   approval stamp that clears itself when the lease terms change.
-- * Allotments can escalate their rent by a percentage on a schedule.
-- * Security deposit schedule: what is due, what has been received or refunded.
-- * Document checklist per startup with uploads in a private bucket.
-- * Credit terms: extra free credits for a date range, or a discount % / flat
--   rupee discount on rent or meeting-room invoices.
-- * Consumption: one-time charges per month. Bookings beyond free credits are
--   pushed here, and the usage invoice is built from it.
-- * Manual invoices, credit notes and debit notes, each with its own number series.
-- * Payments (with TDS) against invoices, and a balance per invoice.
-- * Rooms: who may book them (startups, outside parties) and a colour.
-- Safe to run more than once.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Startups: company KYC and lease terms
-- -----------------------------------------------------------------------------
alter table public.startups
  add column if not exists alias                text,
  add column if not exists pan                  text,
  add column if not exists tan                  text,
  add column if not exists cin                  text,
  add column if not exists contact_phone        text,
  add column if not exists accounting_poc       text,
  add column if not exists collection_poc       text,
  add column if not exists city                 text,
  add column if not exists pincode              text,
  add column if not exists cc_emails            text,
  add column if not exists bcc_emails           text,
  add column if not exists invoice_terms        text,
  add column if not exists poc_name             text,
  add column if not exists poc_email            text,
  add column if not exists poc_job_title        text,
  add column if not exists poc_phone            text,
  add column if not exists poc_alt_phone        text,
  -- Lease
  add column if not exists tenant_status        text not null default 'ACTIVE',
  add column if not exists unit_type            text,
  add column if not exists space_type           text,
  add column if not exists lock_in_months       numeric(5,1),
  add column if not exists lock_in_end          date,
  add column if not exists notice_days          integer,
  add column if not exists notice_date          date,
  add column if not exists payment_due_day      integer,
  add column if not exists rent_free_days       integer,
  add column if not exists security_deposit     numeric(14,2),
  add column if not exists deposit_months       numeric(5,1),
  add column if not exists handover_date        date,
  add column if not exists actual_handover_date date,
  add column if not exists agreement_signed     boolean not null default false,
  add column if not exists agreement_registered boolean not null default false,
  add column if not exists agreement_reg_no     text,
  add column if not exists agreement_reg_date   date,
  add column if not exists stamp_duty           numeric(12,2),
  add column if not exists po_number            text,
  add column if not exists source               text,
  add column if not exists lease_approved_at    timestamptz,
  add column if not exists lease_approved_by    uuid references public.users(id) on delete set null,
  -- ID of the company in the software the data was imported from
  add column if not exists external_ref         text;

alter table public.startups drop constraint if exists startups_tenant_status_check;
alter table public.startups add constraint startups_tenant_status_check
  check (tenant_status in ('ACTIVE', 'ON_NOTICE', 'EXITED'));
alter table public.startups drop constraint if exists startups_lease_numbers_check;
alter table public.startups add constraint startups_lease_numbers_check check (
  (lock_in_months is null or lock_in_months between 0 and 240) and
  (notice_days is null or notice_days between 0 and 365) and
  (payment_due_day is null or payment_due_day between 1 and 31) and
  (rent_free_days is null or rent_free_days between 0 and 365) and
  (security_deposit is null or security_deposit >= 0) and
  (deposit_months is null or deposit_months between 0 and 60) and
  (stamp_duty is null or stamp_duty >= 0)
);
create unique index if not exists startups_org_external_ref_key
  on public.startups (org_id, external_ref) where external_ref is not null;

-- Startups already running are taken as approved; new ones wait for an admin.
do $$
begin
  if not exists (select 1 from public.startups where lease_approved_at is not null) then
    update public.startups set lease_approved_at = now() where lease_approved_at is null;
  end if;
end $$;

-- Changing lease terms clears the approval; approving stamps who did it.
create or replace function public.startups_lease_approval()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.lease_approved_at is not null then
      new.lease_approved_by := auth.uid();
    end if;
    return new;
  end if;
  if new.lease_approved_at is distinct from old.lease_approved_at then
    new.lease_approved_by := case when new.lease_approved_at is null then null else auth.uid() end;
  elsif (new.contract_start, new.contract_end, new.lock_in_months, new.lock_in_end, new.notice_days,
         new.payment_due_day, new.rent_free_days, new.security_deposit, new.deposit_months)
        is distinct from
        (old.contract_start, old.contract_end, old.lock_in_months, old.lock_in_end, old.notice_days,
         old.payment_due_day, old.rent_free_days, old.security_deposit, old.deposit_months) then
    new.lease_approved_at := null;
    new.lease_approved_by := null;
  end if;
  return new;
end $$;
drop trigger if exists startups_lease_approval on public.startups;
create trigger startups_lease_approval before insert or update on public.startups
  for each row execute function public.startups_lease_approval();

-- -----------------------------------------------------------------------------
-- 2. Rent escalation on allotments
-- -----------------------------------------------------------------------------
alter table public.allotments
  add column if not exists escalation_pct          numeric(5,2) not null default 0,
  add column if not exists escalation_start        date,
  add column if not exists escalation_every_months integer not null default 12;
alter table public.allotments drop constraint if exists allotments_escalation_check;
alter table public.allotments add constraint allotments_escalation_check check (
  escalation_pct between 0 and 100 and escalation_every_months between 0 and 120
);

-- -----------------------------------------------------------------------------
-- 3. Security deposit schedule
-- -----------------------------------------------------------------------------
create table if not exists public.deposit_entries (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizations(id) on delete cascade,
  startup_id     uuid not null references public.startups(id) on delete cascade,
  kind           text not null default 'COLLECT' check (kind in ('COLLECT', 'REFUND')),
  due_date       date not null,
  amount         numeric(14,2) not null check (amount > 0),
  received       boolean not null default false,
  received_date  date,
  description    text check (description is null or length(description) <= 300),
  created_at     timestamptz not null default now(),
  constraint deposit_received_date check (received or received_date is null)
);
create index if not exists deposit_entries_startup_idx on public.deposit_entries (startup_id, due_date);

-- -----------------------------------------------------------------------------
-- 4. Documents: types, a checklist per startup, uploaded files
-- -----------------------------------------------------------------------------
create table if not exists public.document_types (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  name        text not null check (length(trim(name)) between 2 and 80),
  category    text not null default 'KYC' check (category in ('KYC', 'LEGAL', 'INCUBATION', 'OTHER')),
  required    boolean not null default true,   -- applies to every startup unless marked not applicable
  renewable   boolean not null default false,  -- has a validity date to track
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  constraint document_types_name_unique unique (org_id, name)
);

create table if not exists public.startup_documents (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references public.organizations(id) on delete cascade,
  startup_id        uuid not null references public.startups(id) on delete cascade,
  document_type_id  uuid not null references public.document_types(id) on delete cascade,
  applicable        boolean not null default true,
  expected_date     date,
  valid_until       date,
  verified_at       timestamptz,
  verified_by       uuid references public.users(id) on delete set null,
  note              text check (note is null or length(note) <= 300),
  updated_at        timestamptz not null default now(),
  constraint startup_documents_unique unique (startup_id, document_type_id)
);

create table if not exists public.document_files (
  id                   uuid primary key default gen_random_uuid(),
  org_id               uuid not null references public.organizations(id) on delete cascade,
  startup_id           uuid not null references public.startups(id) on delete cascade,
  startup_document_id  uuid not null references public.startup_documents(id) on delete cascade,
  path                 text not null unique,
  file_name            text not null check (length(file_name) between 1 and 200),
  mime_type            text,
  size_bytes           integer not null default 0 check (size_bytes >= 0),
  uploaded_by          uuid references public.users(id) on delete set null,
  created_at           timestamptz not null default now()
);
create index if not exists document_files_doc_idx on public.document_files (startup_document_id);

create or replace function public.add_default_document_types(p_org uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.document_types (org_id, name, category, required, renewable, sort_order)
  values
    (p_org, 'Agreement',                        'LEGAL',      true,  true,  10),
    (p_org, 'Aadhaar of Directors',             'KYC',        true,  false, 20),
    (p_org, 'PAN Card of Directors',            'KYC',        true,  false, 30),
    (p_org, 'Company PAN Card',                 'KYC',        true,  false, 40),
    (p_org, 'Company Incorporation Certificate','KYC',        true,  false, 50),
    (p_org, 'GST Certificate',                  'KYC',        false, false, 60),
    (p_org, 'DPIIT Certificate',                'INCUBATION', false, false, 70),
    (p_org, 'Extension Letter',                 'LEGAL',      false, false, 80)
  on conflict (org_id, name) do nothing;
$$;
revoke execute on function public.add_default_document_types(uuid) from public, anon, authenticated;

create or replace function public.organizations_seed_document_types()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.add_default_document_types(new.id);
  return new;
end $$;
drop trigger if exists organizations_seed_document_types on public.organizations;
create trigger organizations_seed_document_types after insert on public.organizations
  for each row execute function public.organizations_seed_document_types();

do $$
declare o record;
begin
  for o in select id from public.organizations
           where not exists (select 1 from public.document_types d where d.org_id = organizations.id)
  loop
    perform public.add_default_document_types(o.id);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 5. Credit / discount terms
-- -----------------------------------------------------------------------------
create table if not exists public.credit_terms (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references public.organizations(id) on delete cascade,
  startup_id  uuid not null references public.startups(id) on delete cascade,
  -- CREDIT: free credits for the whole term (spread evenly over its months)
  -- DISCOUNT_PCT: % off the invoice it applies to; FLAT: rupees off each month
  kind        text not null check (kind in ('CREDIT', 'DISCOUNT_PCT', 'FLAT')),
  applies_to  text not null default 'USAGE' check (applies_to in ('USAGE', 'RENT', 'ALL')),
  start_month date not null check (start_month = date_trunc('month', start_month)::date),
  end_month   date not null check (end_month = date_trunc('month', end_month)::date),
  value       numeric(14,2) not null check (value > 0),
  remarks     text check (remarks is null or length(remarks) <= 300),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  constraint credit_terms_range check (end_month >= start_month),
  constraint credit_terms_pct check (kind <> 'DISCOUNT_PCT' or value <= 100),
  constraint credit_terms_credit_usage check (kind <> 'CREDIT' or applies_to = 'USAGE')
);
create index if not exists credit_terms_startup_idx on public.credit_terms (startup_id, start_month);

-- Ledger entries for a term carry its id, so each term posts once a month.
alter table public.credit_ledger add column if not exists credit_term_id uuid;
drop index if exists public.ledger_one_allocation_per_month;
create unique index if not exists ledger_one_base_allocation_per_month
  on public.credit_ledger (startup_id, period_month) where type = 'ALLOCATION' and credit_term_id is null;
create unique index if not exists ledger_one_term_allocation_per_month
  on public.credit_ledger (credit_term_id, period_month) where credit_term_id is not null;

-- Months a term covers, and its credits for one of them.
create or replace function public.term_months(p_start date, p_end date)
returns integer language sql immutable as $$
  select ((extract(year from p_end) - extract(year from p_start)) * 12
          + extract(month from p_end) - extract(month from p_start))::integer + 1
$$;

create or replace function public.startup_term_credits(p_startup_id uuid, p_month date)
returns numeric language sql stable set search_path = public as $$
  select coalesce(sum(round(t.value / public.term_months(t.start_month, t.end_month), 2)), 0)
  from public.credit_terms t
  where t.startup_id = p_startup_id and t.kind = 'CREDIT' and t.is_active
    and p_month between t.start_month and t.end_month
$$;
grant execute on function public.startup_term_credits(uuid, date) to authenticated;

-- The base allowance (seats or tier), as before.
create or replace function public.startup_base_credits(p_startup_id uuid, p_month date)
returns numeric language plpgsql stable set search_path = public as $$
declare
  v_startup public.startups;
  v_total   numeric := 0;
  v_seats   integer := 0;
  r         record;
begin
  select * into v_startup from public.startups where id = p_startup_id;
  if not found then return 0; end if;
  if not v_startup.credits_auto then return v_startup.monthly_credits; end if;

  for r in
    select p as property, sum(a.quantity * sp.seats)::integer as seats
    from public.allotments a
    join public.seat_plans sp on sp.id = a.seat_plan_id
    join public.properties p on p.id = sp.property_id
    where a.startup_id = p_startup_id
      and a.start_date <= (p_month + interval '1 month' - interval '1 day')::date
      and (a.end_date is null or a.end_date >= p_month)
    group by p.*
  loop
    v_seats := v_seats + r.seats;
    v_total := v_total + public.property_seat_credits(r.property, r.seats);
  end loop;
  return case when v_seats = 0 then v_startup.monthly_credits else v_total end;
end $$;
grant execute on function public.startup_base_credits(uuid, date) to authenticated;

-- All free credits for a month: base allowance plus credit terms.
create or replace function public.startup_month_credits(p_startup_id uuid, p_month date)
returns numeric language sql stable set search_path = public as $$
  select public.startup_base_credits(p_startup_id, p_month) + public.startup_term_credits(p_startup_id, p_month)
$$;
grant execute on function public.startup_month_credits(uuid, date) to authenticated;

create or replace function public.ensure_monthly_allocation(p_startup_id uuid, p_month date)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_startup public.startups;
  v_credits numeric;
  t         record;
begin
  select * into v_startup from public.startups where id = p_startup_id;
  if not found then
    raise exception 'startup % not found', p_startup_id;
  end if;
  if p_month > v_startup.contract_end
     or (p_month + interval '1 month' - interval '1 day')::date < v_startup.contract_start then
    return;
  end if;
  v_credits := public.startup_base_credits(p_startup_id, p_month);
  if v_credits > 0 then
    insert into public.credit_ledger (startup_id, amount, type, period_month, note)
    values (p_startup_id, v_credits, 'ALLOCATION', p_month, 'Monthly free credits')
    on conflict (startup_id, period_month) where type = 'ALLOCATION' and credit_term_id is null do nothing;
  end if;
  for t in
    select ct.id, round(ct.value / public.term_months(ct.start_month, ct.end_month), 2) as credits, ct.remarks
    from public.credit_terms ct
    where ct.startup_id = p_startup_id and ct.kind = 'CREDIT' and ct.is_active
      and p_month between ct.start_month and ct.end_month
  loop
    if t.credits > 0 then
      insert into public.credit_ledger (startup_id, amount, type, period_month, note, credit_term_id)
      values (p_startup_id, t.credits, 'ALLOCATION', p_month, coalesce('Credit term: ' || t.remarks, 'Credit term'), t.id)
      on conflict (credit_term_id, period_month) where credit_term_id is not null do nothing;
    end if;
  end loop;
end $$;
revoke execute on function public.ensure_monthly_allocation(uuid, date) from public, anon, authenticated;

-- Admins apply a term to the current month straight away.
create or replace function public.apply_credit_terms(p_startup_id uuid, p_month date)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin()
     or not exists (select 1 from public.startups where id = p_startup_id and org_id = public.current_org_id()) then
    raise exception 'admin only' using errcode = 'insufficient_privilege';
  end if;
  perform public.ensure_monthly_allocation(p_startup_id, p_month);
end $$;
revoke execute on function public.apply_credit_terms(uuid, date) from public, anon;
grant execute on function public.apply_credit_terms(uuid, date) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Invoices: manual invoices, credit and debit notes, number series
-- -----------------------------------------------------------------------------
alter table public.invoices drop constraint if exists invoices_invoice_type_check;
alter table public.invoices add constraint invoices_invoice_type_check
  check (invoice_type in ('CONTRACTED', 'USAGE', 'MANUAL', 'CREDIT_NOTE', 'DEBIT_NOTE'));
alter table public.invoices add column if not exists ref_invoice_id uuid references public.invoices(id) on delete restrict;
alter table public.invoices drop constraint if exists invoices_note_has_ref;
alter table public.invoices add constraint invoices_note_has_ref
  check (invoice_type not in ('CREDIT_NOTE', 'DEBIT_NOTE') or ref_invoice_id is not null);
-- One contracted and one usage invoice per startup per month; manual invoices and notes as many as needed.
drop index if exists public.invoices_one_per_month;
create unique index if not exists invoices_one_per_month_v2 on public.invoices (startup_id, invoice_type, service_month)
  where status <> 'CANCELLED' and invoice_type in ('CONTRACTED', 'USAGE');

alter table public.organizations
  add column if not exists credit_note_prefix text not null default 'CN',
  add column if not exists debit_note_prefix  text not null default 'DN',
  add column if not exists sac_code           text not null default '997212';
alter table public.organizations drop constraint if exists organizations_note_prefix_check;
alter table public.organizations add constraint organizations_note_prefix_check check (
  credit_note_prefix ~ '^[A-Za-z0-9-]{1,12}$' and debit_note_prefix ~ '^[A-Za-z0-9-]{1,12}$'
  and sac_code ~ '^[0-9]{4,8}$'
);
grant update (credit_note_prefix, debit_note_prefix, sac_code) on public.organizations to authenticated;

alter table public.invoice_counters add column if not exists series text not null default 'INV';
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'invoice_counters_pkey'
             and array_length(conkey, 1) = 2) then
    alter table public.invoice_counters drop constraint invoice_counters_pkey;
    alter table public.invoice_counters add constraint invoice_counters_pkey primary key (org_id, fy, series);
  end if;
end $$;

create or replace function public.issue_invoice(p_invoice_id uuid)
returns public.invoices
language plpgsql security definer set search_path = public as $$
declare
  v_inv    public.invoices;
  v_org    public.organizations;
  v_prefix text;
  v_series text;
  v_year   integer;
  v_fy     text;
  v_no     integer;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = 'insufficient_privilege';
  end if;
  select * into v_inv from public.invoices
  where id = p_invoice_id and org_id = public.current_org_id() and status = 'DRAFT'
  for update;
  if not found then
    raise exception 'invoice not found or already issued' using errcode = 'no_data_found';
  end if;
  if v_inv.ref_invoice_id is not null
     and not exists (select 1 from public.invoices r where r.id = v_inv.ref_invoice_id and r.status = 'ISSUED') then
    raise exception 'the original invoice must be issued first' using errcode = 'check_violation';
  end if;

  select * into v_org from public.organizations where id = v_inv.org_id;
  v_series := case v_inv.invoice_type when 'CREDIT_NOTE' then 'CN' when 'DEBIT_NOTE' then 'DN' else 'INV' end;
  v_prefix := case v_series when 'CN' then v_org.credit_note_prefix when 'DN' then v_org.debit_note_prefix
                            else v_org.invoice_prefix end;
  v_year := extract(year from v_inv.invoice_date)::integer;
  if extract(month from v_inv.invoice_date) < 4 then v_year := v_year - 1; end if;
  v_fy := v_year::text || '-' || lpad(((v_year + 1) % 100)::text, 2, '0');

  insert into public.invoice_counters (org_id, fy, series, last_no) values (v_inv.org_id, v_fy, v_series, 1)
  on conflict (org_id, fy, series) do update set last_no = public.invoice_counters.last_no + 1
  returning last_no into v_no;

  update public.invoices
     set status = 'ISSUED', invoice_no = v_prefix || '/' || v_fy || '/' || lpad(v_no::text, 4, '0'), issued_at = now()
   where id = p_invoice_id
  returning * into v_inv;
  return v_inv;
end $$;
revoke execute on function public.issue_invoice(uuid) from public, anon;
grant execute on function public.issue_invoice(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Consumption (one-time charges)
-- -----------------------------------------------------------------------------
create table if not exists public.consumptions (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  startup_id    uuid not null references public.startups(id) on delete cascade,
  month         date not null check (month = date_trunc('month', month)::date),
  revenue_head  text not null default 'Meeting Room Bookings' check (length(trim(revenue_head)) between 2 and 80),
  description   text not null check (length(description) between 1 and 300),
  quantity      numeric(12,2) not null default 1 check (quantity >= 0),
  unit_price    numeric(12,2) not null default 0 check (unit_price >= 0),
  amount        numeric(14,2) not null default 0 check (amount >= 0),
  source        text not null default 'MANUAL' check (source in ('BOOKING', 'MANUAL', 'IMPORT')),
  booking_id    uuid unique references public.bookings(id) on delete set null,
  external_ref  text,
  chargeable    boolean not null default true,
  invoice_id    uuid references public.invoices(id) on delete set null,
  created_by    uuid references public.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists consumptions_org_month_idx on public.consumptions (org_id, month);
create index if not exists consumptions_startup_idx on public.consumptions (startup_id, month);
create unique index if not exists consumptions_org_external_ref_key
  on public.consumptions (org_id, external_ref) where external_ref is not null;
drop trigger if exists consumptions_touch on public.consumptions;
create trigger consumptions_touch before update on public.consumptions
  for each row execute function public.touch_updated_at();

-- A charge on an issued invoice is final.
create or replace function public.consumptions_lock()
returns trigger language plpgsql as $$
begin
  if old.invoice_id is not null
     and exists (select 1 from public.invoices i where i.id = old.invoice_id and i.status = 'ISSUED') then
    raise exception 'this charge is on an issued invoice; raise a credit or debit note instead' using errcode = 'check_violation';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists consumptions_lock on public.consumptions;
create trigger consumptions_lock before update or delete on public.consumptions
  for each row execute function public.consumptions_lock();

-- Bring a month's bookings beyond free credits into consumption: add new ones,
-- refresh changed ones and drop cancelled ones, leaving invoiced charges alone.
-- Security invoker: runs with the admin's RLS.
create or replace function public.sync_booking_consumptions(p_month date)
returns integer language plpgsql set search_path = public as $$
declare
  v_org   uuid := public.current_org_id();
  v_count integer;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = 'insufficient_privilege';
  end if;

  delete from public.consumptions c
  where c.org_id = v_org and c.source = 'BOOKING' and c.month = p_month
    and (c.invoice_id is null or not exists (select 1 from public.invoices i where i.id = c.invoice_id and i.status = 'ISSUED'))
    and not exists (select 1 from public.v_overage_billable v
                    where v.booking_id = c.booking_id and v.overage_amount > 0);

  insert into public.consumptions (org_id, startup_id, month, revenue_head, description, quantity, unit_price,
                                   amount, source, booking_id, created_by)
  select v_org, v.startup_id, v.period_month, 'Meeting Room Bookings',
         'Booking: ' || v.space_name || ' ' ||
           to_char(v.starts_at at time zone 'Asia/Kolkata', 'DD-Mon-YYYY HH12:MI AM') || ' to ' ||
           to_char(v.ends_at at time zone 'Asia/Kolkata', 'HH12:MI AM') ||
           case when v.credits_used > 0 then ' (beyond free credits)' else '' end,
         v.overage_credits, v.rate_per_credit, v.overage_amount, 'BOOKING', v.booking_id, auth.uid()
  from public.v_overage_billable v
  join public.startups st on st.id = v.startup_id and st.org_id = v_org
  where v.period_month = p_month and v.overage_amount > 0
  on conflict (booking_id) do update
    set quantity = excluded.quantity, unit_price = excluded.unit_price, amount = excluded.amount,
        description = excluded.description, startup_id = excluded.startup_id, month = excluded.month
    where public.consumptions.invoice_id is null
       or not exists (select 1 from public.invoices i where i.id = public.consumptions.invoice_id and i.status = 'ISSUED');

  select count(*) into v_count from public.consumptions
  where org_id = v_org and month = p_month and source = 'BOOKING';
  return v_count;
end $$;
grant execute on function public.sync_booking_consumptions(date) to authenticated;

-- -----------------------------------------------------------------------------
-- 8. Payments
-- -----------------------------------------------------------------------------
create table if not exists public.payments (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations(id) on delete cascade,
  startup_id   uuid not null references public.startups(id) on delete restrict,
  invoice_id   uuid references public.invoices(id) on delete set null,
  received_on  date not null,
  amount       numeric(14,2) not null default 0 check (amount >= 0),
  tds_amount   numeric(14,2) not null default 0 check (tds_amount >= 0),
  mode         text not null default 'NEFT' check (mode in ('NEFT', 'RTGS', 'IMPS', 'UPI', 'CHEQUE', 'CASH', 'OTHER')),
  reference    text check (reference is null or length(reference) <= 100),
  note         text check (note is null or length(note) <= 300),
  created_by   uuid references public.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint payments_positive check (amount + tds_amount > 0)
);
create index if not exists payments_startup_idx on public.payments (startup_id, received_on);
create index if not exists payments_invoice_idx on public.payments (invoice_id);

-- Paid so far (payments + TDS + issued credit notes) and what is still due, per issued invoice.
create or replace view public.v_invoice_balances
with (security_invoker = true) as
select
  i.id as invoice_id,
  i.startup_id,
  i.total,
  coalesce((select sum(p.amount + p.tds_amount) from public.payments p where p.invoice_id = i.id), 0) as paid,
  coalesce((select sum(n.total) from public.invoices n
            where n.ref_invoice_id = i.id and n.invoice_type = 'CREDIT_NOTE' and n.status = 'ISSUED'), 0) as credited,
  i.total
    - coalesce((select sum(p.amount + p.tds_amount) from public.payments p where p.invoice_id = i.id), 0)
    - coalesce((select sum(n.total) from public.invoices n
                where n.ref_invoice_id = i.id and n.invoice_type = 'CREDIT_NOTE' and n.status = 'ISSUED'), 0) as balance
from public.invoices i
where i.status = 'ISSUED' and i.invoice_type <> 'CREDIT_NOTE';

-- -----------------------------------------------------------------------------
-- 9. Rooms: who may book, and a colour
-- -----------------------------------------------------------------------------
alter table public.spaces
  add column if not exists startups_can_book boolean not null default true,
  add column if not exists outsiders_allowed boolean not null default true,
  add column if not exists color             text;
alter table public.spaces drop constraint if exists spaces_color_check;
alter table public.spaces add constraint spaces_color_check check (color is null or color ~ '^#[0-9a-fA-F]{6}$');

create or replace function public.bookings_room_rules()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_space public.spaces;
  v_role  text;
begin
  select * into v_space from public.spaces where id = new.space_id;
  if new.external_name is not null and not v_space.outsiders_allowed then
    raise exception 'this room is not offered to outside parties' using errcode = 'check_violation';
  end if;
  select role::text into v_role from public.users where id = new.user_id;
  if v_role in ('FOUNDER', 'MEMBER') and not v_space.startups_can_book then
    raise exception 'this room is booked through the incubator team' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists bookings_room_rules on public.bookings;
create trigger bookings_room_rules before insert on public.bookings
  for each row execute function public.bookings_room_rules();

-- -----------------------------------------------------------------------------
-- 10. org_id from the startup, and RLS
-- -----------------------------------------------------------------------------
create or replace function public.org_from_startup()
returns trigger language plpgsql as $$
begin
  select org_id into new.org_id from public.startups where id = new.startup_id;
  if new.org_id is null then
    raise exception 'startup not found' using errcode = 'foreign_key_violation';
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['deposit_entries', 'startup_documents', 'document_files', 'credit_terms', 'consumptions', 'payments']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_org', t);
    execute format('create trigger %I before insert or update of startup_id on public.%I
                    for each row execute function public.org_from_startup()', t || '_org', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_all', t);
    execute format('create policy %I on public.%I for all to authenticated
                    using (public.is_admin() and org_id = public.current_org_id())
                    with check (public.is_admin() and org_id = public.current_org_id())', t || '_admin_all', t);
    execute format('drop policy if exists %I on public.%I', t || '_own_read', t);
    execute format('create policy %I on public.%I for select to authenticated
                    using (startup_id = public.current_startup_id() and public.current_app_role()::text = ''FOUNDER'')',
                   t || '_own_read', t);
  end loop;
end $$;

-- The startup's files must match its own checklist row.
create or replace function public.document_files_check()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.startup_documents d
                 where d.id = new.startup_document_id and d.startup_id = new.startup_id) then
    raise exception 'document belongs to another startup' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists document_files_check on public.document_files;
create trigger document_files_check before insert on public.document_files
  for each row execute function public.document_files_check();

create or replace function public.payments_check()
returns trigger language plpgsql as $$
begin
  if new.invoice_id is not null and not exists (
    select 1 from public.invoices i
    where i.id = new.invoice_id and i.startup_id = new.startup_id and i.status = 'ISSUED'
  ) then
    raise exception 'payments go against an issued invoice of the same startup' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists payments_check on public.payments;
create trigger payments_check before insert or update on public.payments
  for each row execute function public.payments_check();

-- Founders upload their own documents, while unverified.
drop policy if exists startup_documents_founder_insert on public.startup_documents;
create policy startup_documents_founder_insert on public.startup_documents
  for insert to authenticated
  with check (startup_id = public.current_startup_id() and public.current_app_role()::text = 'FOUNDER'
              and verified_at is null);
drop policy if exists document_files_founder_insert on public.document_files;
create policy document_files_founder_insert on public.document_files
  for insert to authenticated
  with check (startup_id = public.current_startup_id() and public.current_app_role()::text = 'FOUNDER'
              and uploaded_by = auth.uid()
              and exists (select 1 from public.startup_documents d where d.id = startup_document_id and d.verified_at is null));
drop policy if exists document_files_founder_delete on public.document_files;
create policy document_files_founder_delete on public.document_files
  for delete to authenticated
  using (startup_id = public.current_startup_id() and public.current_app_role()::text = 'FOUNDER'
         and uploaded_by = auth.uid()
         and exists (select 1 from public.startup_documents d where d.id = startup_document_id and d.verified_at is null));

-- Document types: everyone in the organisation reads, admins manage.
alter table public.document_types enable row level security;
drop policy if exists document_types_read_org on public.document_types;
create policy document_types_read_org on public.document_types
  for select to authenticated using (org_id = public.current_org_id());
drop policy if exists document_types_admin_write on public.document_types;
create policy document_types_admin_write on public.document_types
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

-- -----------------------------------------------------------------------------
-- 11. Private bucket for tenant documents (uploads and downloads go through the server)
-- -----------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit)
    values ('tenant-documents', 'tenant-documents', false, 10485760)
    on conflict (id) do nothing;
  end if;
end $$;
