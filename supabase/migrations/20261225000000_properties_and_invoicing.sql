-- =============================================================================
-- MiyeeSpace · Migration 0005 · Properties, seat allotments, rupee pricing,
-- booking on behalf of startups and outside parties, and monthly invoices.
--
--   Property     a building or campus with its own credit value (₹ per credit)
--                and its own free-credit rule (hours per seat, or seat bands)
--   Seat plan    something a startup rents monthly in a property
--                ("North Star 22 seater", ₹1,54,000; "Workstation", ₹6,000)
--   Allotment    a startup renting N of a seat plan from a date
--   Free credits each month = the property's rule applied to the seats a
--                startup rents there; use beyond that is billed at the
--                property's credit value
--   Invoice      monthly CONTRACTED (seat rent) and USAGE (beyond free credits)
--                drafts, numbered when issued
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Properties
-- -----------------------------------------------------------------------------
create table public.properties (
  id                uuid primary key default gen_random_uuid(),
  org_id            uuid not null references public.organizations(id) on delete cascade,
  name              text not null check (length(trim(name)) > 1),
  address           text,
  -- ₹ value of one credit (one hour of a standard meeting room)
  credit_value      numeric(10,2) not null default 500 check (credit_value >= 0),
  -- How a startup's monthly free credits follow the seats it rents here
  credit_rule       text not null default 'PER_SEAT' check (credit_rule in ('PER_SEAT', 'SEAT_BANDS')),
  credits_per_seat  numeric(6,2) not null default 2 check (credits_per_seat >= 0),
  -- [{"upto": 2, "credits": 4}, ..., {"upto": null, "credits": 15}], ascending; null = no upper limit
  credit_bands      jsonb not null default
    '[{"upto":2,"credits":4},{"upto":4,"credits":5},{"upto":6,"credits":6},{"upto":8,"credits":8},{"upto":10,"credits":10},{"upto":null,"credits":15}]'::jsonb
    check (jsonb_typeof(credit_bands) = 'array'),
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint properties_org_name_key unique (org_id, name)
);
create index properties_org_idx on public.properties (org_id);
create trigger properties_touch before update on public.properties
  for each row execute function public.touch_updated_at();

-- Every organisation starts with one property; admins rename it or add more.
create or replace function public.organizations_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.properties (org_id, name, address)
  values (new.id, 'Main campus', nullif(concat_ws(', ', new.address, new.city), ''));
  return new;
end $$;
create trigger organizations_after_insert
  after insert on public.organizations
  for each row execute function public.organizations_after_insert();

-- Existing organisations: one property, priced at their latest overage rate if they set one.
insert into public.properties (org_id, name, address, credit_value)
select o.id, 'Main campus', nullif(concat_ws(', ', o.address, o.city), ''),
       coalesce(
         (select r.inr_per_credit from public.billing_rates r
           where r.org_id = o.id
           order by r.effective_from desc limit 1),
         500)
from public.organizations o
where not exists (select 1 from public.properties p where p.org_id = o.id);

-- -----------------------------------------------------------------------------
-- 2. Spaces: property, location, description, photos, rupee prices
-- -----------------------------------------------------------------------------
alter table public.spaces
  add column property_id          uuid references public.properties(id) on delete restrict,
  add column location             text,
  add column description          text,
  add column photo_urls           text[] not null default '{}' check (cardinality(photo_urls) <= 6),
  -- Outside parties (not incubatees) pay rupees, not credits
  add column external_hourly_rate numeric(10,2) check (external_hourly_rate >= 0),
  add column external_min_hours   numeric(4,1) check (external_min_hours > 0),
  -- Halls and lawns: day rates, shown on the room card
  add column full_day_price       numeric(12,2) check (full_day_price >= 0),
  add column half_day_price       numeric(12,2) check (half_day_price >= 0);

update public.spaces s
   set property_id = (select p.id from public.properties p where p.org_id = s.org_id order by p.created_at limit 1);
alter table public.spaces alter column property_id set not null;
create index spaces_property_idx on public.spaces (property_id);

create or replace function public.spaces_before_write()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.properties p where p.id = new.property_id and p.org_id = new.org_id) then
    raise exception 'property belongs to another organisation' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger spaces_before_write
  before insert or update on public.spaces
  for each row execute function public.spaces_before_write();

-- Starter rooms go into the organisation's first property.
create or replace function public.add_starter_spaces(p_org uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.spaces (org_id, property_id, name, category, capacity, hourly_credit_cost, requires_approval, is_active)
  select p_org, p.id, v.name, v.category::public.space_category, v.capacity, v.cost, v.approval, true
  from (select id from public.properties where org_id = p_org order by created_at limit 1) p
  cross join (values
    ('Meeting Room A',    'MEETING_ROOM',      8,  1.00, false),
    ('Telephone Booth 1', 'TELEPHONE_BOOTH',   1,  0.50, false),
    ('Boardroom',         'BOARDROOM',        16,  4.00, true),
    ('Conference Hall',   'CONFERENCE_HALL',  90, 12.00, true),
    ('Courtyard',         'COURTYARD',       150, 15.00, true)
  ) as v(name, category, capacity, cost, approval)
  on conflict (org_id, name) do nothing
$$;
revoke execute on function public.add_starter_spaces(uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Startups: tenant and billing details; free credits from seats
-- -----------------------------------------------------------------------------
alter table public.startups
  add column tenant_code      text check (tenant_code is null or length(trim(tenant_code)) between 1 and 30),
  add column legal_name       text,
  add column billing_address  text,
  add column gstin            text,
  add column state            text,
  add column billing_email    text,
  -- true: free credits follow allotted seats (monthly_credits is the fallback
  -- when nothing is allotted); false: monthly_credits is used as typed
  add column credits_auto     boolean not null default true;
create unique index startups_org_tenant_code_key on public.startups (org_id, lower(tenant_code))
  where tenant_code is not null;

-- -----------------------------------------------------------------------------
-- 4. Seat plans and allotments
-- -----------------------------------------------------------------------------
create table public.seat_plans (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizations(id) on delete cascade,
  property_id    uuid not null references public.properties(id) on delete cascade,
  name           text not null check (length(trim(name)) > 1),
  seats          integer not null check (seats > 0),
  monthly_price  numeric(12,2) not null check (monthly_price >= 0),
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint seat_plans_property_name_key unique (property_id, name)
);
create index seat_plans_org_idx on public.seat_plans (org_id);
create trigger seat_plans_touch before update on public.seat_plans
  for each row execute function public.touch_updated_at();

create or replace function public.seat_plans_before_write()
returns trigger language plpgsql as $$
begin
  select org_id into new.org_id from public.properties where id = new.property_id;
  return new;
end $$;
create trigger seat_plans_before_write
  before insert or update on public.seat_plans
  for each row execute function public.seat_plans_before_write();

create table public.allotments (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizations(id) on delete cascade,
  startup_id     uuid not null references public.startups(id) on delete cascade,
  seat_plan_id   uuid not null references public.seat_plans(id) on delete restrict,
  quantity       integer not null default 1 check (quantity > 0),
  -- ₹ per unit per month; starts at the plan's price, can be negotiated
  monthly_price  numeric(12,2) not null check (monthly_price >= 0),
  start_date     date not null,
  end_date       date,
  note           text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint allotments_dates check (end_date is null or end_date >= start_date)
);
create index allotments_startup_idx on public.allotments (startup_id);
create index allotments_org_idx on public.allotments (org_id);
create trigger allotments_touch before update on public.allotments
  for each row execute function public.touch_updated_at();

create or replace function public.allotments_before_write()
returns trigger language plpgsql as $$
begin
  select org_id into new.org_id from public.startups where id = new.startup_id;
  if not exists (select 1 from public.seat_plans p where p.id = new.seat_plan_id and p.org_id = new.org_id) then
    raise exception 'seat plan belongs to another organisation' using errcode = 'check_violation';
  end if;
  return new;
end $$;
create trigger allotments_before_write
  before insert or update on public.allotments
  for each row execute function public.allotments_before_write();

-- -----------------------------------------------------------------------------
-- 5. Free credits from seats
-- -----------------------------------------------------------------------------
create or replace function public.property_seat_credits(p_property public.properties, p_seats integer)
returns numeric language sql immutable as $$
  select case
    when p_seats <= 0 then 0
    when p_property.credit_rule = 'PER_SEAT' then p_property.credits_per_seat * p_seats
    else coalesce((
      select (b->>'credits')::numeric
      from jsonb_array_elements(p_property.credit_bands) with ordinality as t(b, n)
      where b->>'upto' is null or (b->>'upto')::numeric >= p_seats
      order by n
      limit 1
    ), 0)
  end
$$;

-- A startup's free credits for a month. Security invoker: RLS applies.
create or replace function public.startup_month_credits(p_startup_id uuid, p_month date)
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

  -- Nothing rented (e.g. a virtual incubatee): fall back to the tier allowance.
  return case when v_seats = 0 then v_startup.monthly_credits else v_total end;
end $$;
grant execute on function public.startup_month_credits(uuid, date) to authenticated;

create or replace function public.ensure_monthly_allocation(p_startup_id uuid, p_month date)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_startup public.startups;
  v_credits numeric;
begin
  select * into v_startup from public.startups where id = p_startup_id;
  if not found then
    raise exception 'startup % not found', p_startup_id;
  end if;
  if p_month > v_startup.contract_end
     or (p_month + interval '1 month' - interval '1 day')::date < v_startup.contract_start then
    return;
  end if;
  v_credits := public.startup_month_credits(p_startup_id, p_month);
  if v_credits > 0 then
    insert into public.credit_ledger (startup_id, amount, type, period_month, note)
    values (p_startup_id, v_credits, 'ALLOCATION', p_month, 'Monthly free credits')
    on conflict (startup_id, period_month) where type = 'ALLOCATION' do nothing;
  end if;
end $$;
revoke execute on function public.ensure_monthly_allocation(uuid, date) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 6. Bookings: rupee value, booking on behalf of a startup or an outside party
-- -----------------------------------------------------------------------------
alter table public.bookings
  add column rate_per_credit numeric(10,2) not null default 0 check (rate_per_credit >= 0),
  add column amount          numeric(12,2) not null default 0 check (amount >= 0),
  add column external_name   text,
  add constraint bookings_external_no_startup check (external_name is null or startup_id is null);

update public.bookings b
   set rate_per_credit = p.credit_value,
       amount = round(extract(epoch from (upper(b.during) - lower(b.during))) / 3600.0 * s.hourly_credit_cost * p.credit_value, 2)
  from public.spaces s join public.properties p on p.id = s.property_id
 where s.id = b.space_id;

-- The booker is active in the organisation and either belongs to the startup,
-- or is an admin / staff member booking for the organisation, an outside
-- party or one of the organisation's startups.
create or replace function public.bookings_before_insert()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.users u
    where u.id = new.user_id and u.is_active and u.org_id = new.org_id
      and (u.startup_id is not distinct from new.startup_id
           or (u.startup_id is null and u.role::text in ('ADMIN', 'STAFF')
               and (new.startup_id is null
                    or exists (select 1 from public.startups st where st.id = new.startup_id and st.org_id = new.org_id))))
  ) then
    raise exception 'your account is not active on this startup' using errcode = 'check_violation';
  end if;
  if not exists (
    select 1 from public.spaces s
    where s.id = new.space_id and s.is_bookable and s.is_active and s.org_id = new.org_id
  ) then
    raise exception 'space is not an active on-demand space' using errcode = 'check_violation';
  end if;
  return new;
end $$;

drop function public.create_booking(uuid, timestamptz, timestamptz, text, jsonb);
create function public.create_booking(
  p_space_id        uuid,
  p_start           timestamptz,
  p_end             timestamptz,
  p_purpose         text,
  p_av_requirements jsonb default '{"av": false, "mic": false, "projector": false}'::jsonb,
  p_startup_id      uuid default null,   -- admin/staff booking for a startup
  p_external_name   text default null    -- admin/staff booking for an outside party
)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_user     public.users;
  v_space    public.spaces;
  v_rate     numeric(10,2);
  v_target   uuid;
  v_month    date := public.ist_month(p_start);
  v_hours    numeric;
  v_cost     numeric(10,2);
  v_balance  numeric(10,2);
  v_covered  numeric(10,2);
  v_status   public.booking_status;
  v_booking  public.bookings;
  v_external text := nullif(trim(p_external_name), '');
begin
  select u.* into v_user
  from public.users u join public.organizations o on o.id = u.org_id
  where u.id = auth.uid() and u.is_active and o.is_active;
  if not found or v_user.role::text = 'SUPER_ADMIN' then
    raise exception 'your account cannot book spaces' using errcode = 'insufficient_privilege';
  end if;

  select * into v_space from public.spaces where id = p_space_id and org_id = v_user.org_id;
  if not found or not v_space.is_bookable or not v_space.is_active then
    raise exception 'space is not available for booking' using errcode = 'check_violation';
  end if;
  select credit_value into v_rate from public.properties where id = v_space.property_id;
  if p_end <= p_start then
    raise exception 'end time must be after start time' using errcode = 'check_violation';
  end if;
  if p_start < now() then
    raise exception 'cannot book in the past' using errcode = 'check_violation';
  end if;
  v_hours := extract(epoch from (p_end - p_start)) / 3600.0;
  v_cost  := round(v_hours * v_space.hourly_credit_cost, 2);

  -- Who the booking is for
  if v_user.startup_id is not null then
    if (p_startup_id is not null and p_startup_id <> v_user.startup_id) or v_external is not null then
      raise exception 'you can only book for your own startup' using errcode = 'insufficient_privilege';
    end if;
    v_target := v_user.startup_id;
  elsif v_external is not null then
    v_target := null;
  elsif p_startup_id is not null then
    if not exists (select 1 from public.startups where id = p_startup_id and org_id = v_user.org_id) then
      raise exception 'startup not found' using errcode = 'check_violation';
    end if;
    v_target := p_startup_id;
  end if;

  v_status := case
    when not v_space.requires_approval then 'AUTO_APPROVED'
    when v_user.role::text = 'ADMIN'   then 'APPROVED'
    else 'PENDING_APPROVAL' end::public.booking_status;

  -- Outside party: rupees at the external rate, no credits.
  if v_external is not null then
    if v_space.external_hourly_rate is null then
      raise exception 'this space has no rate for outside bookings yet; set one in Space inventory'
        using errcode = 'check_violation';
    end if;
    if v_space.external_min_hours is not null and v_hours < v_space.external_min_hours then
      raise exception 'outside bookings of this space are for at least % hours', v_space.external_min_hours
        using errcode = 'check_violation';
    end if;
    insert into public.bookings (org_id, space_id, startup_id, user_id, during, purpose, av_requirements,
                                 status, credits_used, overage_credits, rate_per_credit, amount, external_name)
    values (v_user.org_id, p_space_id, null, v_user.id, tstzrange(p_start, p_end, '[)'), p_purpose,
            coalesce(p_av_requirements, '{}'::jsonb), v_status, 0, 0, 0,
            round(v_hours * v_space.external_hourly_rate, 2), v_external)
    returning * into v_booking;
    return v_booking;
  end if;

  -- The organisation's own team: no credits, value shown for reference.
  if v_target is null then
    insert into public.bookings (org_id, space_id, startup_id, user_id, during, purpose, av_requirements,
                                 status, credits_used, overage_credits, rate_per_credit, amount)
    values (v_user.org_id, p_space_id, null, v_user.id, tstzrange(p_start, p_end, '[)'), p_purpose,
            coalesce(p_av_requirements, '{}'::jsonb), v_status, 0, 0, v_rate, round(v_cost * v_rate, 2))
    returning * into v_booking;
    return v_booking;
  end if;

  -- A startup: free credits first, then billed (members are refused instead).
  perform 1 from public.startups where id = v_target for update;
  if not exists (
    select 1 from public.startups
    where id = v_target and (p_start at time zone 'Asia/Kolkata')::date between contract_start and contract_end
  ) then
    raise exception 'booking date is outside the incubation contract' using errcode = 'check_violation';
  end if;

  perform public.ensure_monthly_allocation(v_target, v_month);
  v_balance := greatest(public.credit_balance(v_target, v_month), 0);
  v_covered := least(v_cost, v_balance);

  if v_user.role::text = 'MEMBER' and v_cost > v_balance then
    raise exception 'insufficient credits: % needed, % available. Ask your founder to book this.', v_cost, v_balance
      using errcode = 'check_violation';
  end if;

  if v_user.startup_id is not null then
    v_status := case when v_space.requires_approval then 'PENDING_APPROVAL' else 'AUTO_APPROVED' end::public.booking_status;
  end if;

  insert into public.bookings (org_id, space_id, startup_id, user_id, during, purpose, av_requirements,
                               status, credits_used, overage_credits, rate_per_credit, amount)
  values (v_user.org_id, p_space_id, v_target, v_user.id, tstzrange(p_start, p_end, '[)'), p_purpose,
          coalesce(p_av_requirements, '{}'::jsonb), v_status, v_cost, v_cost - v_covered, v_rate,
          round(v_cost * v_rate, 2))
  returning * into v_booking;

  if v_covered > 0 then
    insert into public.credit_ledger (startup_id, booking_id, amount, type, period_month, note)
    values (v_target, v_booking.id, -v_covered, 'DEDUCTION', v_month, v_space.name);
  end if;
  return v_booking;
end $$;
grant execute on function public.create_booking(uuid, timestamptz, timestamptz, text, jsonb, uuid, text) to authenticated;

-- Busy times for the calendar: the caller's organisation, no names or purposes.
drop view public.v_space_busy_slots;
create view public.v_space_busy_slots as
select b.id, b.space_id, lower(b.during) as starts_at, upper(b.during) as ends_at, b.status
from public.bookings b
where b.status in ('AUTO_APPROVED', 'PENDING_APPROVAL', 'APPROVED')
  and b.org_id = public.current_org_id();
revoke all on public.v_space_busy_slots from anon;
grant select on public.v_space_busy_slots to authenticated;

-- Billable use beyond free credits, priced at each booking's credit value.
drop view public.v_overage_billable;
create view public.v_overage_billable
with (security_invoker = true) as
select
  b.id                                   as booking_id,
  b.startup_id,
  st.name                                as startup_name,
  public.ist_month(lower(b.during))      as period_month,
  sp.name                                as space_name,
  sp.category,
  lower(b.during)                        as starts_at,
  upper(b.during)                        as ends_at,
  b.credits_used,
  b.overage_credits,
  u.full_name                            as booked_by,
  b.rate_per_credit,
  round(b.overage_credits * b.rate_per_credit, 2) as overage_amount
from public.bookings b
join public.startups st on st.id = b.startup_id
join public.spaces   sp on sp.id = b.space_id
join public.users    u  on u.id  = b.user_id
where b.is_overage and b.status in ('AUTO_APPROVED', 'APPROVED');

-- The per-organisation overage rate is replaced by each property's credit value.
drop function if exists public.overage_rate(date);
drop table if exists public.billing_rates;

-- -----------------------------------------------------------------------------
-- 7. Invoices
-- -----------------------------------------------------------------------------
alter table public.organizations
  add column invoice_prefix      text not null default 'INV' check (invoice_prefix ~ '^[A-Za-z0-9-]{1,12}$'),
  add column payment_terms_days  integer not null default 4 check (payment_terms_days between 0 and 90),
  add column state               text;
grant update (invoice_prefix, payment_terms_days, state) on public.organizations to authenticated;

create table public.invoices (
  id               uuid primary key default gen_random_uuid(),
  org_id           uuid not null references public.organizations(id) on delete cascade,
  startup_id       uuid not null references public.startups(id) on delete restrict,
  invoice_type     text not null check (invoice_type in ('CONTRACTED', 'USAGE')),
  service_month    date not null check (service_month = date_trunc('month', service_month)::date),
  invoice_no       text,
  status           text not null default 'DRAFT' check (status in ('DRAFT', 'ISSUED', 'CANCELLED')),
  invoice_date     date not null,
  due_date         date not null,
  -- Billing details copied from the startup when the draft is made
  tenant_code      text,
  bill_to_name     text not null,
  bill_to_address  text,
  bill_to_gstin    text,
  place_of_supply  text,
  -- [{"description": "...", "quantity": 1, "rate": 6000, "amount": 6000}]
  lines            jsonb not null default '[]'::jsonb check (jsonb_typeof(lines) = 'array'),
  net_amount       numeric(14,2) not null default 0,
  cgst             numeric(14,2) not null default 0,
  sgst             numeric(14,2) not null default 0,
  igst             numeric(14,2) not null default 0,
  total            numeric(14,2) not null default 0,
  notes            text,
  created_by       uuid references public.users(id),
  issued_at        timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint invoices_due_after check (due_date >= invoice_date),
  constraint invoices_number_when_issued check (status = 'DRAFT' or invoice_no is not null)
);
create unique index invoices_one_per_month on public.invoices (startup_id, invoice_type, service_month)
  where status <> 'CANCELLED';
create unique index invoices_org_number_key on public.invoices (org_id, invoice_no) where invoice_no is not null;
create index invoices_org_month_idx on public.invoices (org_id, service_month);
create trigger invoices_touch before update on public.invoices
  for each row execute function public.touch_updated_at();

create table public.invoice_counters (
  org_id  uuid not null references public.organizations(id) on delete cascade,
  fy      text not null,
  last_no integer not null default 0,
  primary key (org_id, fy)
);

-- Issue a draft: give it the next number for its financial year (April–March),
-- e.g. INV/2026-27/0001. Only admins of the invoice's organisation.
create or replace function public.issue_invoice(p_invoice_id uuid)
returns public.invoices
language plpgsql security definer set search_path = public as $$
declare
  v_inv    public.invoices;
  v_prefix text;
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

  select invoice_prefix into v_prefix from public.organizations where id = v_inv.org_id;
  v_year := extract(year from v_inv.invoice_date)::integer;
  if extract(month from v_inv.invoice_date) < 4 then v_year := v_year - 1; end if;
  v_fy := v_year::text || '-' || lpad(((v_year + 1) % 100)::text, 2, '0');

  insert into public.invoice_counters (org_id, fy, last_no) values (v_inv.org_id, v_fy, 1)
  on conflict (org_id, fy) do update set last_no = public.invoice_counters.last_no + 1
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
-- 8. Row Level Security
-- -----------------------------------------------------------------------------
alter table public.properties       enable row level security;
alter table public.seat_plans       enable row level security;
alter table public.allotments       enable row level security;
alter table public.invoices         enable row level security;
alter table public.invoice_counters enable row level security;  -- no policies: only issue_invoice() writes

-- Staff book on behalf of startups, so they see their organisation's startups.
create policy startups_staff_read on public.startups
  for select to authenticated
  using (org_id = public.current_org_id() and public.current_app_role()::text = 'STAFF');

create policy properties_read_org on public.properties
  for select to authenticated using (org_id = public.current_org_id());
create policy properties_admin_write on public.properties
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

create policy seat_plans_read_org on public.seat_plans
  for select to authenticated using (org_id = public.current_org_id());
create policy seat_plans_admin_write on public.seat_plans
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

create policy allotments_read on public.allotments
  for select to authenticated
  using ((public.is_admin() and org_id = public.current_org_id()) or startup_id = public.current_startup_id());
create policy allotments_admin_write on public.allotments
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

create policy invoices_admin_all on public.invoices
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());
-- Founders see their startup's issued invoices.
create policy invoices_founder_read on public.invoices
  for select to authenticated
  using (status = 'ISSUED' and startup_id = public.current_startup_id()
         and public.current_app_role()::text = 'FOUNDER');

-- -----------------------------------------------------------------------------
-- 9. Public bucket for room photos (uploads go through the server).
-- -----------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('space-photos', 'space-photos', true, 2097152, array['image/png','image/jpeg','image/webp'])
    on conflict (id) do nothing;
  end if;
end $$;
