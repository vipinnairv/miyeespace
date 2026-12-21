-- =============================================================================
-- IIMA Ventures (CIIE Initiatives) · Incubation & Workspace Booking
-- Migration 0001 · Core schema, conflict prevention, credit engine, RLS
-- Target: Supabase (PostgreSQL 15+)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 0. Extensions
-- -----------------------------------------------------------------------------
create extension if not exists btree_gist;   -- lets "space_id WITH =" live in a GiST index
create extension if not exists pgcrypto;     -- gen_random_uuid()

-- -----------------------------------------------------------------------------
-- 1. Enumerated types
-- -----------------------------------------------------------------------------
create type public.user_role as enum ('ADMIN', 'FOUNDER', 'MEMBER');

create type public.incubation_tier as enum ('DRAWING_BOARD', 'LAUNCHPAD', 'LIFTOFF');

create type public.space_category as enum (
  -- Long-term allocations (assigned to a startup, never booked by the hour)
  'DEDICATED_WORKSTATION',   -- up to 4 seats
  'OPEN_CUBICLE',            -- up to 6 seats
  'ENCLOSED_CABIN',          -- 6–12 seats
  -- On-demand shared spaces (bookable)
  'MEETING_ROOM',
  'TELEPHONE_BOOTH',
  'BOARDROOM',
  'CONFERENCE_HALL',         -- 90-seater
  'COURTYARD'                -- 3,500+ sq. ft.
);

create type public.booking_status as enum (
  'AUTO_APPROVED',      -- Meeting rooms, telephone booths
  'PENDING_APPROVAL',   -- Boardroom, conference hall, courtyard: waiting for admin
  'APPROVED',           -- Admin approved a pending booking
  'REJECTED',           -- Admin rejected; credits refunded
  'CANCELLED'           -- Cancelled by booker or admin; credits refunded
);

create type public.ledger_type as enum ('ALLOCATION', 'DEDUCTION', 'REFUND');

-- Monthly credit periods are computed in IST, not UTC.
create or replace function public.ist_month(ts timestamptz)
returns date language sql immutable as $$
  select date_trunc('month', ts at time zone 'Asia/Kolkata')::date
$$;

-- Default monthly free credits per tier. PLACEHOLDER VALUES: confirm with IIMA Ventures.
create or replace function public.tier_default_credits(t public.incubation_tier)
returns numeric language sql immutable as $$
  select case t
    when 'DRAWING_BOARD' then 20
    when 'LAUNCHPAD'     then 40
    when 'LIFTOFF'       then 80
  end::numeric
$$;

-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------

-- 2.1 spaces (created first: startups.cabin_assigned references it)
create table public.spaces (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null unique,
  category            public.space_category not null,
  capacity            integer not null check (capacity > 0),
  hourly_credit_cost  numeric(8,2) not null default 0 check (hourly_credit_cost >= 0),
  requires_approval   boolean not null default false,
  is_active           boolean not null default true,
  -- Derived: only on-demand categories can be booked by the hour.
  is_bookable         boolean generated always as (
                        category in ('MEETING_ROOM','TELEPHONE_BOOTH','BOARDROOM',
                                     'CONFERENCE_HALL','COURTYARD')
                      ) stored,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  -- Seat limits for long-term allocations
  constraint spaces_capacity_by_category check (
    case category
      when 'DEDICATED_WORKSTATION' then capacity <= 4
      when 'OPEN_CUBICLE'          then capacity <= 6
      when 'ENCLOSED_CABIN'        then capacity between 6 and 12
      else true
    end
  )
);

-- 2.2 startups
create table public.startups (
  id               uuid primary key default gen_random_uuid(),
  name             text not null unique,
  tier             public.incubation_tier not null default 'DRAWING_BOARD',
  cabin_assigned   uuid references public.spaces(id) on delete set null,
  monthly_credits  numeric(10,2) not null check (monthly_credits >= 0),
  contract_start   date not null,
  contract_end     date not null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint startups_contract_window check (contract_end >= contract_start)
);

-- One long-term space can be allocated to only one startup at a time.
create unique index startups_cabin_assigned_uniq
  on public.startups (cabin_assigned) where cabin_assigned is not null;

-- 2.3 users (profile rows; id = auth.users.id)
create table public.users (
  id          uuid primary key references auth.users(id) on delete cascade,
  startup_id  uuid references public.startups(id) on delete cascade,
  full_name   text not null,
  email       text not null unique,
  role        public.user_role not null default 'MEMBER',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Admins belong to IIMA Ventures; founders and members belong to a startup.
  constraint users_role_startup check (
    (role = 'ADMIN' and startup_id is null) or
    (role <> 'ADMIN' and startup_id is not null)
  )
);
create index users_startup_idx on public.users (startup_id);

-- 2.4 bookings
create table public.bookings (
  id               uuid primary key default gen_random_uuid(),
  space_id         uuid not null references public.spaces(id) on delete restrict,
  startup_id       uuid not null references public.startups(id) on delete cascade,
  user_id          uuid not null references public.users(id) on delete restrict,
  during           tstzrange not null,
  purpose          text not null check (length(trim(purpose)) > 0),
  av_requirements  jsonb not null default '{"av": false, "mic": false, "projector": false}'::jsonb,
  status           public.booking_status not null,
  credits_used     numeric(10,2) not null default 0 check (credits_used >= 0),   -- total cost of the booking
  overage_credits  numeric(10,2) not null default 0 check (overage_credits >= 0), -- part not covered by free credits
  is_overage       boolean generated always as (overage_credits > 0) stored,     -- true = OVERAGE_BILLABLE
  reviewed_by      uuid references public.users(id),
  reviewed_at      timestamptz,
  admin_note       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint bookings_during_valid check (
    not isempty(during)
    and lower_inc(during) and not upper_inc(during)          -- canonical [start, end)
    and not lower_inf(during) and not upper_inf(during)
    and upper(during) - lower(during) <= interval '24 hours'
  ),
  constraint bookings_overage_le_cost check (overage_credits <= credits_used),
  constraint bookings_av_is_object check (jsonb_typeof(av_requirements) = 'object'),

  -- CONFLICT PREVENTION: two live bookings of the same space cannot overlap.
  -- Half-open [) ranges mean 10:00–11:00 and 11:00–12:00 do NOT collide.
  -- Rejected/cancelled bookings release the slot.
  constraint bookings_no_overlap exclude using gist (
    space_id with =,
    during   with &&
  ) where (status in ('AUTO_APPROVED', 'PENDING_APPROVAL', 'APPROVED'))
);
create index bookings_startup_idx on public.bookings (startup_id, lower(during));
create index bookings_status_idx  on public.bookings (status) where status = 'PENDING_APPROVAL';

-- 2.5 credit_ledger (append-only)
-- Signed amounts: ALLOCATION > 0, DEDUCTION < 0, REFUND > 0.
-- Balance for a month = sum(amount) for that startup and period_month.
create table public.credit_ledger (
  id            uuid primary key default gen_random_uuid(),
  startup_id    uuid not null references public.startups(id) on delete cascade,
  booking_id    uuid references public.bookings(id) on delete set null,
  amount        numeric(10,2) not null,
  type          public.ledger_type not null,
  period_month  date not null,              -- 1st of the IST month the entry counts against
  note          text,
  created_at    timestamptz not null default now(),

  constraint ledger_sign check (
    (type = 'ALLOCATION' and amount >  0 and booking_id is null) or
    (type = 'DEDUCTION'  and amount <  0 and booking_id is not null) or
    (type = 'REFUND'     and amount >  0 and booking_id is not null)
  ),
  constraint ledger_period_is_month_start check (period_month = date_trunc('month', period_month)::date)
);
create index ledger_startup_period_idx on public.credit_ledger (startup_id, period_month);
-- One allocation per startup per month (makes monthly top-ups idempotent).
create unique index ledger_one_allocation_per_month
  on public.credit_ledger (startup_id, period_month) where type = 'ALLOCATION';
-- At most one deduction and one refund per booking.
create unique index ledger_one_deduction_per_booking
  on public.credit_ledger (booking_id) where type = 'DEDUCTION';
create unique index ledger_one_refund_per_booking
  on public.credit_ledger (booking_id) where type = 'REFUND';

-- -----------------------------------------------------------------------------
-- 3. Integrity triggers
-- -----------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger spaces_touch   before update on public.spaces   for each row execute function public.touch_updated_at();
create trigger startups_touch before update on public.startups for each row execute function public.touch_updated_at();
create trigger users_touch    before update on public.users    for each row execute function public.touch_updated_at();
create trigger bookings_touch before update on public.bookings for each row execute function public.touch_updated_at();

-- Startups: default monthly_credits from tier; cabin_assigned must be a long-term space.
create or replace function public.startups_before_write()
returns trigger language plpgsql as $$
begin
  if new.monthly_credits is null then
    new.monthly_credits := public.tier_default_credits(new.tier);
  end if;
  if new.cabin_assigned is not null and exists (
    select 1 from public.spaces s where s.id = new.cabin_assigned and s.is_bookable
  ) then
    raise exception 'cabin_assigned must be a long-term space (workstation, cubicle or cabin)'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger startups_before_write
  before insert or update on public.startups
  for each row execute function public.startups_before_write();

-- Bookings: user must belong to the startup; space must be bookable and active.
create or replace function public.bookings_before_insert()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.users u where u.id = new.user_id and u.startup_id = new.startup_id) then
    raise exception 'user does not belong to this startup' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.spaces s where s.id = new.space_id and s.is_bookable and s.is_active) then
    raise exception 'space is not an active on-demand space' using errcode = 'check_violation';
  end if;
  return new;
end $$;

create trigger bookings_before_insert
  before insert on public.bookings
  for each row execute function public.bookings_before_insert();

-- Ledger is append-only.
create or replace function public.ledger_block_mutation()
returns trigger language plpgsql as $$
begin
  raise exception 'credit_ledger is append-only; post a REFUND or adjustment instead';
end $$;

create trigger ledger_no_update before update or delete on public.credit_ledger
  for each row execute function public.ledger_block_mutation();

-- -----------------------------------------------------------------------------
-- 4. Auth helpers (used by RLS and RPCs)
-- -----------------------------------------------------------------------------

create or replace function public.current_app_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.users where id = auth.uid()
$$;

create or replace function public.current_startup_id()
returns uuid language sql stable security definer set search_path = public as $$
  select startup_id from public.users where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() = 'ADMIN', false)
$$;

-- -----------------------------------------------------------------------------
-- 5. Credit engine
-- -----------------------------------------------------------------------------

-- Post the month's ALLOCATION if it is missing and the contract covers that month.
-- Idempotent: safe to call from bookings and from a monthly pg_cron job.
create or replace function public.ensure_monthly_allocation(p_startup_id uuid, p_month date)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_startup public.startups;
begin
  select * into v_startup from public.startups where id = p_startup_id;
  if not found then
    raise exception 'startup % not found', p_startup_id;
  end if;

  if v_startup.monthly_credits > 0
     and p_month <= v_startup.contract_end
     and (p_month + interval '1 month' - interval '1 day')::date >= v_startup.contract_start then
    insert into public.credit_ledger (startup_id, amount, type, period_month, note)
    values (p_startup_id, v_startup.monthly_credits, 'ALLOCATION', p_month,
            'Monthly allowance · ' || v_startup.tier::text)
    on conflict (startup_id, period_month) where type = 'ALLOCATION' do nothing;
  end if;
end $$;

-- Security invoker: callers only see balances that credit_ledger RLS lets them see.
create or replace function public.credit_balance(p_startup_id uuid, p_month date)
returns numeric language sql stable set search_path = public as $$
  select coalesce(sum(amount), 0)
  from public.credit_ledger
  where startup_id = p_startup_id and period_month = p_month
$$;

-- Book a space for the calling user's startup.
--  * Approval gate: requires_approval spaces start as PENDING_APPROVAL, others AUTO_APPROVED.
--  * Credits are deducted immediately (pending bookings hold their credits; refunded on reject).
--  * If free credits run out: FOUNDER bookings go through flagged as overage (is_overage);
--    MEMBER bookings are refused ("within startup credit limits").
--  * Overlaps are rejected by the bookings_no_overlap constraint (SQLSTATE 23P01).
create or replace function public.create_booking(
  p_space_id        uuid,
  p_start           timestamptz,
  p_end             timestamptz,
  p_purpose         text,
  p_av_requirements jsonb default '{"av": false, "mic": false, "projector": false}'::jsonb
)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_user     public.users;
  v_space    public.spaces;
  v_month    date := public.ist_month(p_start);
  v_hours    numeric;
  v_cost     numeric(10,2);
  v_balance  numeric(10,2);
  v_covered  numeric(10,2);
  v_booking  public.bookings;
begin
  select * into v_user from public.users where id = auth.uid();
  if not found or v_user.startup_id is null then
    raise exception 'only startup founders and members can book spaces' using errcode = 'insufficient_privilege';
  end if;

  select * into v_space from public.spaces where id = p_space_id;
  if not found or not v_space.is_bookable or not v_space.is_active then
    raise exception 'space is not available for booking' using errcode = 'check_violation';
  end if;

  if p_end <= p_start then
    raise exception 'end time must be after start time' using errcode = 'check_violation';
  end if;
  if p_start < now() then
    raise exception 'cannot book in the past' using errcode = 'check_violation';
  end if;

  -- Serialize credit math per startup so two concurrent bookings cannot spend the same credits.
  perform 1 from public.startups where id = v_user.startup_id for update;
  if not exists (
    select 1 from public.startups
    where id = v_user.startup_id and (p_start at time zone 'Asia/Kolkata')::date between contract_start and contract_end
  ) then
    raise exception 'booking date is outside the incubation contract' using errcode = 'check_violation';
  end if;

  perform public.ensure_monthly_allocation(v_user.startup_id, v_month);

  v_hours   := extract(epoch from (p_end - p_start)) / 3600.0;
  v_cost    := round(v_hours * v_space.hourly_credit_cost, 2);
  v_balance := greatest(public.credit_balance(v_user.startup_id, v_month), 0);
  v_covered := least(v_cost, v_balance);

  if v_user.role = 'MEMBER' and v_cost > v_balance then
    raise exception 'insufficient credits: % needed, % available. Ask your founder to book this.', v_cost, v_balance
      using errcode = 'check_violation';
  end if;

  insert into public.bookings (space_id, startup_id, user_id, during, purpose, av_requirements,
                               status, credits_used, overage_credits)
  values (p_space_id, v_user.startup_id, v_user.id, tstzrange(p_start, p_end, '[)'), p_purpose,
          coalesce(p_av_requirements, '{}'::jsonb),
          case when v_space.requires_approval then 'PENDING_APPROVAL' else 'AUTO_APPROVED' end::public.booking_status,
          v_cost, v_cost - v_covered)
  returning * into v_booking;

  if v_covered > 0 then
    insert into public.credit_ledger (startup_id, booking_id, amount, type, period_month, note)
    values (v_user.startup_id, v_booking.id, -v_covered, 'DEDUCTION', v_month, v_space.name);
  end if;

  return v_booking;
end $$;

-- Internal: refund whatever free credits a booking consumed.
create or replace function public.refund_booking_credits(p_booking public.bookings, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_deducted numeric(10,2);
begin
  select -amount into v_deducted
  from public.credit_ledger where booking_id = p_booking.id and type = 'DEDUCTION';

  if coalesce(v_deducted, 0) > 0 then
    insert into public.credit_ledger (startup_id, booking_id, amount, type, period_month, note)
    values (p_booking.startup_id, p_booking.id, v_deducted, 'REFUND',
            public.ist_month(lower(p_booking.during)), p_note)
    on conflict (booking_id) where type = 'REFUND' do nothing;
  end if;
end $$;

-- Admin: approve or reject a PENDING_APPROVAL booking.
create or replace function public.review_booking(p_booking_id uuid, p_approve boolean, p_note text default null)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings;
begin
  if not public.is_admin() then
    raise exception 'admin only' using errcode = 'insufficient_privilege';
  end if;

  update public.bookings
     set status      = case when p_approve then 'APPROVED' else 'REJECTED' end::public.booking_status,
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         admin_note  = p_note
   where id = p_booking_id and status = 'PENDING_APPROVAL'
  returning * into v_booking;

  if not found then
    raise exception 'booking not found or not pending' using errcode = 'no_data_found';
  end if;

  if not p_approve then
    perform public.refund_booking_credits(v_booking, 'Rejected by admin');
  end if;
  return v_booking;
end $$;

-- Booker, their founder, or an admin cancels an upcoming booking; credits are refunded.
create or replace function public.cancel_booking(p_booking_id uuid, p_reason text default null)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_booking public.bookings;
  v_role    public.user_role := public.current_app_role();
begin
  select * into v_booking from public.bookings where id = p_booking_id for update;
  if not found then
    raise exception 'booking not found' using errcode = 'no_data_found';
  end if;

  if not (
    v_role = 'ADMIN'
    or v_booking.user_id = auth.uid()
    or (v_role = 'FOUNDER' and v_booking.startup_id = public.current_startup_id())
  ) then
    raise exception 'not allowed to cancel this booking' using errcode = 'insufficient_privilege';
  end if;

  if v_booking.status not in ('AUTO_APPROVED', 'PENDING_APPROVAL', 'APPROVED') then
    raise exception 'booking is already %', v_booking.status using errcode = 'check_violation';
  end if;
  if v_role <> 'ADMIN' and lower(v_booking.during) <= now() then
    raise exception 'bookings that have started can only be cancelled by an admin' using errcode = 'check_violation';
  end if;

  update public.bookings
     set status = 'CANCELLED', admin_note = coalesce(p_reason, admin_note)
   where id = p_booking_id
  returning * into v_booking;

  perform public.refund_booking_credits(v_booking, coalesce(p_reason, 'Cancelled'));
  return v_booking;
end $$;

-- -----------------------------------------------------------------------------
-- 6. Reporting views (security_invoker: they obey the caller's RLS)
-- -----------------------------------------------------------------------------

-- Monthly credit position per startup.
create or replace view public.v_monthly_credit_summary
with (security_invoker = true) as
select
  l.startup_id,
  s.name                                                     as startup_name,
  s.tier,
  l.period_month,
  coalesce(sum(l.amount) filter (where l.type = 'ALLOCATION'), 0)  as allocated,
  coalesce(-sum(l.amount) filter (where l.type = 'DEDUCTION'), 0)  as deducted,
  coalesce(sum(l.amount) filter (where l.type = 'REFUND'), 0)      as refunded,
  coalesce(sum(l.amount), 0)                                       as balance
from public.credit_ledger l
join public.startups s on s.id = l.startup_id
group by l.startup_id, s.name, s.tier, l.period_month;

-- Overage-billable bookings for statements (GST-exempt: no tax columns).
create or replace view public.v_overage_billable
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
  u.full_name                            as booked_by
from public.bookings b
join public.startups st on st.id = b.startup_id
join public.spaces   sp on sp.id = b.space_id
join public.users    u  on u.id  = b.user_id
where b.is_overage and b.status in ('AUTO_APPROVED', 'APPROVED');

-- Availability calendar for everyone: busy slots only, no startup names or purposes.
-- Deliberately NOT security_invoker, so it shows every startup's live bookings.
create or replace view public.v_space_busy_slots as
select b.space_id, lower(b.during) as starts_at, upper(b.during) as ends_at, b.status
from public.bookings b
where b.status in ('AUTO_APPROVED', 'PENDING_APPROVAL', 'APPROVED')
  and upper(b.during) > now() - interval '1 day';
revoke all on public.v_space_busy_slots from anon;
grant select on public.v_space_busy_slots to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Row Level Security
-- -----------------------------------------------------------------------------
alter table public.startups      enable row level security;
alter table public.users         enable row level security;
alter table public.spaces        enable row level security;
alter table public.bookings      enable row level security;
alter table public.credit_ledger enable row level security;

-- startups
create policy startups_admin_all on public.startups
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy startups_read_own on public.startups
  for select to authenticated using (id = public.current_startup_id());

-- users
create policy users_admin_all on public.users
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy users_read_team on public.users
  for select to authenticated
  using (id = auth.uid() or startup_id = public.current_startup_id());
create policy users_update_self on public.users
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_app_role() and startup_id is not distinct from public.current_startup_id());
-- Founders manage their own team's MEMBER rows (invites run server-side with the service role).
create policy users_founder_manage_members on public.users
  for update to authenticated
  using (public.current_app_role() = 'FOUNDER' and startup_id = public.current_startup_id() and role = 'MEMBER')
  with check (startup_id = public.current_startup_id() and role = 'MEMBER');
create policy users_founder_remove_members on public.users
  for delete to authenticated
  using (public.current_app_role() = 'FOUNDER' and startup_id = public.current_startup_id() and role = 'MEMBER');

-- spaces
create policy spaces_read_all on public.spaces
  for select to authenticated using (true);
create policy spaces_admin_write on public.spaces
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- bookings: own startup or admin; other startups' slots come from v_space_busy_slots.
-- Writes go through the RPCs above.
create policy bookings_read on public.bookings
  for select to authenticated
  using (public.is_admin() or startup_id = public.current_startup_id());
create policy bookings_admin_write on public.bookings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- credit_ledger: own startup or admin; writes only via RPCs or admin.
create policy ledger_read on public.credit_ledger
  for select to authenticated
  using (public.is_admin() or startup_id = public.current_startup_id());
create policy ledger_admin_insert on public.credit_ledger
  for insert to authenticated with check (public.is_admin());

-- RPC exposure
revoke execute on function public.refund_booking_credits(public.bookings, text) from public, anon, authenticated;
revoke execute on function public.ensure_monthly_allocation(uuid, date)        from public, anon, authenticated;
grant  execute on function public.create_booking(uuid, timestamptz, timestamptz, text, jsonb) to authenticated;
grant  execute on function public.review_booking(uuid, boolean, text)                         to authenticated;
grant  execute on function public.cancel_booking(uuid, text)                                  to authenticated;
grant  execute on function public.credit_balance(uuid, date)                                  to authenticated;

-- Monthly allowance job. Enable pg_cron in the Supabase dashboard first.
-- Runs daily at 00:05 IST; ensure_monthly_allocation is idempotent, so only the
-- first run of each month posts anything. Bookings also allocate lazily.
-- select cron.schedule('monthly-credit-allocation', '35 18 * * *', $$
--   select public.ensure_monthly_allocation(id, public.ist_month(now()))
--   from public.startups
--   where (now() at time zone 'Asia/Kolkata')::date between contract_start and contract_end
-- $$);
