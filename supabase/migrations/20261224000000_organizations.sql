-- =============================================================================
-- MiyeeSpace · Migration 0004 · Multi-tenant SaaS
--
--   SUPER_ADMIN ("Commander")  runs MiyeeSpace: enquiries, organisations
--   Organisation               an incubator / co-working space / campus
--     ADMIN                    the organisation's facility team
--     STAFF                    the organisation's own employees (book rooms, no credits)
--     Startups                 incubatees, with FOUNDERs and MEMBERs
--
-- Every space, startup, person, booking and billing rate carries org_id, and
-- every RLS policy is scoped to the caller's organisation.
--
-- New enum values are compared as text (role::text = 'STAFF') in this file:
-- Postgres refuses to use an enum value added in the same transaction.
-- =============================================================================

alter type public.user_role add value if not exists 'SUPER_ADMIN';
alter type public.user_role add value if not exists 'STAFF';

-- -----------------------------------------------------------------------------
-- 1. Organisations
-- -----------------------------------------------------------------------------
create table public.organizations (
  id                     uuid primary key default gen_random_uuid(),
  name                   text not null check (length(trim(name)) > 1),
  slug                   text not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$'),
  org_type               text not null default 'INCUBATOR'
                         check (org_type in ('INCUBATOR','ACCELERATOR','COWORKING','UNIVERSITY','CORPORATE','OTHER')),
  -- Login screen and statement branding
  logo_url               text,
  brand_color            text not null default '#0057d9' check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  tagline                text,
  login_message          text,
  address                text,
  city                   text,
  website                text,
  contact_email          text,
  contact_phone          text,
  -- Statements: 0 = GST-exempt (no tax lines)
  gst_rate               numeric(5,2) not null default 0 check (gst_rate between 0 and 28),
  gstin                  text,
  -- Default monthly free credits for each incubation tier
  credits_drawing_board  numeric(10,2) not null default 20 check (credits_drawing_board >= 0),
  credits_launchpad      numeric(10,2) not null default 40 check (credits_launchpad >= 0),
  credits_liftoff        numeric(10,2) not null default 80 check (credits_liftoff >= 0),
  is_active              boolean not null default true,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create trigger organizations_touch before update on public.organizations
  for each row execute function public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- 2. org_id on every tenant table (backfilled into a "Default organisation"
--    only if the database already holds data from before this migration)
-- -----------------------------------------------------------------------------
alter table public.spaces        add column org_id uuid references public.organizations(id) on delete cascade;
alter table public.startups      add column org_id uuid references public.organizations(id) on delete cascade;
alter table public.users         add column org_id uuid references public.organizations(id) on delete cascade;
alter table public.bookings      add column org_id uuid references public.organizations(id) on delete cascade;
alter table public.billing_rates add column org_id uuid references public.organizations(id) on delete cascade;

do $$
declare v_org uuid;
begin
  if exists (select 1 from public.spaces) or exists (select 1 from public.startups)
     or exists (select 1 from public.users) or exists (select 1 from public.billing_rates) then
    insert into public.organizations (name, slug) values ('Default organisation', 'default')
    returning id into v_org;
    update public.spaces        set org_id = v_org;
    update public.startups      set org_id = v_org;
    update public.users         set org_id = v_org;
    update public.bookings      set org_id = v_org;
    update public.billing_rates set org_id = v_org;
  end if;
end $$;

alter table public.spaces        alter column org_id set not null;
alter table public.startups      alter column org_id set not null;
alter table public.bookings      alter column org_id set not null;
alter table public.billing_rates alter column org_id set not null;

create index spaces_org_idx   on public.spaces (org_id);
create index startups_org_idx on public.startups (org_id);
create index users_org_idx    on public.users (org_id);
create index bookings_org_idx on public.bookings (org_id, starts_at);

-- Names are unique per organisation, not globally.
alter table public.spaces        drop constraint spaces_name_key;
alter table public.spaces        add constraint spaces_org_name_key unique (org_id, name);
alter table public.startups      drop constraint startups_name_key;
alter table public.startups      add constraint startups_org_name_key unique (org_id, name);
alter table public.billing_rates drop constraint billing_rates_effective_from_key;
alter table public.billing_rates add constraint billing_rates_org_month_key unique (org_id, effective_from);

-- Who belongs where:
--   SUPER_ADMIN    no organisation, no startup
--   ADMIN, STAFF   an organisation, no startup
--   FOUNDER/MEMBER an organisation and a startup
alter table public.users drop constraint users_role_startup;
alter table public.users add constraint users_role_scope check (
  (role::text = 'SUPER_ADMIN'          and org_id is null     and startup_id is null) or
  (role::text in ('ADMIN','STAFF')     and org_id is not null and startup_id is null) or
  (role::text in ('FOUNDER','MEMBER')  and org_id is not null and startup_id is not null)
);

-- Staff and admin bookings belong to the organisation, not to a startup.
alter table public.bookings alter column startup_id drop not null;

-- -----------------------------------------------------------------------------
-- 3. Consistency triggers: a person's org follows their startup; a cabin and
--    a booking's space must be in the same organisation.
-- -----------------------------------------------------------------------------
create or replace function public.users_before_write()
returns trigger language plpgsql as $$
begin
  if new.startup_id is not null then
    select org_id into new.org_id from public.startups where id = new.startup_id;
  end if;
  return new;
end $$;
create trigger users_before_write
  before insert or update on public.users
  for each row execute function public.users_before_write();

create or replace function public.org_tier_credits(p_org uuid, t public.incubation_tier)
returns numeric language sql stable security definer set search_path = public as $$
  select case t
    when 'DRAWING_BOARD' then credits_drawing_board
    when 'LAUNCHPAD'     then credits_launchpad
    when 'LIFTOFF'       then credits_liftoff
  end
  from public.organizations where id = p_org
$$;
grant execute on function public.org_tier_credits(uuid, public.incubation_tier) to authenticated;

create or replace function public.startups_before_write()
returns trigger language plpgsql as $$
begin
  if new.monthly_credits is null then
    new.monthly_credits := coalesce(public.org_tier_credits(new.org_id, new.tier),
                                    public.tier_default_credits(new.tier));
  end if;
  if new.cabin_assigned is not null and not exists (
    select 1 from public.spaces s
    where s.id = new.cabin_assigned and not s.is_bookable and s.org_id = new.org_id
  ) then
    raise exception 'cabin_assigned must be a long-term space (workstation, cubicle or cabin)'
      using errcode = 'check_violation';
  end if;
  return new;
end $$;

create or replace function public.bookings_before_insert()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.users u
    where u.id = new.user_id and u.is_active and u.org_id = new.org_id
      and u.startup_id is not distinct from new.startup_id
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

-- -----------------------------------------------------------------------------
-- 4. Auth helpers
-- -----------------------------------------------------------------------------
create or replace function public.current_org_id()
returns uuid language sql stable security definer set search_path = public as $$
  select org_id from public.users where id = auth.uid() and is_active
$$;

-- is_admin() keeps its meaning: an admin of the caller's own organisation.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.users u
    join public.organizations o on o.id = u.org_id
    where u.id = auth.uid() and u.is_active and u.role::text = 'ADMIN' and o.is_active
  )
$$;

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where id = auth.uid() and is_active and role::text = 'SUPER_ADMIN')
$$;
grant execute on function public.current_org_id() to authenticated;
grant execute on function public.is_super_admin() to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Booking functions, now organisation-aware
-- -----------------------------------------------------------------------------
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
  v_status   public.booking_status;
  v_booking  public.bookings;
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
  if p_end <= p_start then
    raise exception 'end time must be after start time' using errcode = 'check_violation';
  end if;
  if p_start < now() then
    raise exception 'cannot book in the past' using errcode = 'check_violation';
  end if;

  -- Organisation staff and admins: no credits. Admins approve their own requests.
  if v_user.startup_id is null then
    v_status := case
      when not v_space.requires_approval then 'AUTO_APPROVED'
      when v_user.role::text = 'ADMIN'   then 'APPROVED'
      else 'PENDING_APPROVAL' end::public.booking_status;
    insert into public.bookings (org_id, space_id, startup_id, user_id, during, purpose, av_requirements,
                                 status, credits_used, overage_credits)
    values (v_user.org_id, p_space_id, null, v_user.id, tstzrange(p_start, p_end, '[)'), p_purpose,
            coalesce(p_av_requirements, '{}'::jsonb), v_status, 0, 0)
    returning * into v_booking;
    return v_booking;
  end if;

  -- Startups: free credits first, then overage (founders) or refusal (members).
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

  if v_user.role::text = 'MEMBER' and v_cost > v_balance then
    raise exception 'insufficient credits: % needed, % available. Ask your founder to book this.', v_cost, v_balance
      using errcode = 'check_violation';
  end if;

  insert into public.bookings (org_id, space_id, startup_id, user_id, during, purpose, av_requirements,
                               status, credits_used, overage_credits)
  values (v_user.org_id, p_space_id, v_user.startup_id, v_user.id, tstzrange(p_start, p_end, '[)'), p_purpose,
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
   where id = p_booking_id and status = 'PENDING_APPROVAL' and org_id = public.current_org_id()
  returning * into v_booking;
  if not found then
    raise exception 'booking not found or not pending' using errcode = 'no_data_found';
  end if;
  if not p_approve then
    perform public.refund_booking_credits(v_booking, 'Rejected by admin');
  end if;
  return v_booking;
end $$;

create or replace function public.cancel_booking(p_booking_id uuid, p_reason text default null)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  v_booking  public.bookings;
  v_is_admin boolean := public.is_admin();
begin
  select * into v_booking from public.bookings
  where id = p_booking_id and org_id = public.current_org_id() for update;
  if not found then
    raise exception 'booking not found' using errcode = 'no_data_found';
  end if;
  if not (
    v_is_admin
    or v_booking.user_id = auth.uid()
    or (public.current_app_role()::text = 'FOUNDER' and v_booking.startup_id = public.current_startup_id())
  ) then
    raise exception 'not allowed to cancel this booking' using errcode = 'insufficient_privilege';
  end if;
  if v_booking.status not in ('AUTO_APPROVED', 'PENDING_APPROVAL', 'APPROVED') then
    raise exception 'booking is already %', v_booking.status using errcode = 'check_violation';
  end if;
  if not v_is_admin and lower(v_booking.during) <= now() then
    raise exception 'bookings that have started can only be cancelled by an admin' using errcode = 'check_violation';
  end if;
  update public.bookings
     set status = 'CANCELLED', admin_note = coalesce(p_reason, admin_note)
   where id = p_booking_id
  returning * into v_booking;
  perform public.refund_booking_credits(v_booking, coalesce(p_reason, 'Cancelled'));
  return v_booking;
end $$;

-- Busy times: only for the caller's own organisation's spaces.
create or replace view public.v_space_busy_slots as
select b.space_id, lower(b.during) as starts_at, upper(b.during) as ends_at, b.status
from public.bookings b
where b.status in ('AUTO_APPROVED', 'PENDING_APPROVAL', 'APPROVED')
  and upper(b.during) > now() - interval '1 day'
  and b.org_id = public.current_org_id();

-- Overage rate in force for a month, for the caller's organisation.
create or replace function public.overage_rate(p_month date)
returns numeric language sql stable set search_path = public as $$
  select inr_per_credit from public.billing_rates
  where effective_from <= p_month and org_id = public.current_org_id()
  order by effective_from desc
  limit 1
$$;

-- -----------------------------------------------------------------------------
-- 6. Row Level Security, scoped by organisation
-- -----------------------------------------------------------------------------
drop policy startups_admin_all on public.startups;
create policy startups_admin_all on public.startups
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

drop policy users_admin_all on public.users;
create policy users_admin_all on public.users
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id() and role::text <> 'SUPER_ADMIN');

drop policy users_update_self on public.users;
create policy users_update_self on public.users
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_app_role()
              and startup_id is not distinct from public.current_startup_id()
              and org_id is not distinct from public.current_org_id());

drop policy spaces_read_all on public.spaces;
create policy spaces_read_org on public.spaces
  for select to authenticated using (org_id = public.current_org_id());
drop policy spaces_admin_write on public.spaces;
create policy spaces_admin_write on public.spaces
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

drop policy bookings_read on public.bookings;
create policy bookings_read on public.bookings
  for select to authenticated
  using ((public.is_admin() and org_id = public.current_org_id())
         or startup_id = public.current_startup_id()
         or user_id = auth.uid());
drop policy bookings_admin_write on public.bookings;
create policy bookings_admin_write on public.bookings
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

drop policy ledger_read on public.credit_ledger;
create policy ledger_read on public.credit_ledger
  for select to authenticated
  using (startup_id = public.current_startup_id()
         or (public.is_admin() and exists (
               select 1 from public.startups s where s.id = startup_id and s.org_id = public.current_org_id())));
drop policy ledger_admin_insert on public.credit_ledger;
create policy ledger_admin_insert on public.credit_ledger
  for insert to authenticated
  with check (public.is_admin() and exists (
               select 1 from public.startups s where s.id = startup_id and s.org_id = public.current_org_id()));

drop policy billing_rates_read on public.billing_rates;
create policy billing_rates_read on public.billing_rates
  for select to authenticated using (org_id = public.current_org_id());
drop policy billing_rates_admin_write on public.billing_rates;
create policy billing_rates_admin_write on public.billing_rates
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

alter table public.organizations enable row level security;
create policy organizations_read on public.organizations
  for select to authenticated using (id = public.current_org_id() or public.is_super_admin());
-- Org admins edit their own branding, GST and tier credits; name, slug and
-- status are changed by the Commander (server side, service role).
create policy organizations_admin_update on public.organizations
  for update to authenticated
  using (public.is_admin() and id = public.current_org_id())
  with check (public.is_admin() and id = public.current_org_id());
revoke update on public.organizations from authenticated;
grant update (logo_url, brand_color, tagline, login_message, address, city, website, contact_email,
              contact_phone, gst_rate, gstin, credits_drawing_board, credits_launchpad, credits_liftoff)
  on public.organizations to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Enquiries ("Request access" form) and startup join requests.
--    Public forms insert through the server (service role); nobody inserts directly.
-- -----------------------------------------------------------------------------
create table public.enquiries (
  id               uuid primary key default gen_random_uuid(),
  org_name         text not null,
  org_type         text not null check (org_type in ('INCUBATOR','ACCELERATOR','COWORKING','UNIVERSITY','CORPORATE','OTHER')),
  city             text,
  website          text,
  contact_name     text not null,
  designation      text,
  email            text not null,
  phone            text,
  startups_count   integer check (startups_count >= 0),
  staff_count      integer check (staff_count >= 0),
  rooms_count      integer check (rooms_count >= 0),
  message          text,
  status           text not null default 'NEW' check (status in ('NEW','CONTACTED','CONVERTED','DECLINED')),
  organization_id  uuid references public.organizations(id) on delete set null,
  created_at       timestamptz not null default now()
);
alter table public.enquiries enable row level security;
create policy enquiries_super_admin on public.enquiries
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

create table public.join_requests (
  id             uuid primary key default gen_random_uuid(),
  org_id         uuid not null references public.organizations(id) on delete cascade,
  startup_name   text not null,
  founder_name   text not null,
  email          text not null,
  phone          text,
  website        text,
  team_size      integer check (team_size >= 0),
  message        text,
  status         text not null default 'PENDING' check (status in ('PENDING','APPROVED','DECLINED')),
  startup_id     uuid references public.startups(id) on delete set null,
  reviewed_by    uuid references public.users(id),
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now()
);
create index join_requests_org_idx on public.join_requests (org_id, status);
alter table public.join_requests enable row level security;
create policy join_requests_admin on public.join_requests
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

-- -----------------------------------------------------------------------------
-- 8. Public bucket for organisation logos (uploads go through the server).
-- -----------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('org-logos', 'org-logos', true, 1048576, array['image/png','image/jpeg','image/webp','image/svg+xml'])
    on conflict (id) do nothing;
  end if;
end $$;

-- -----------------------------------------------------------------------------
-- 9. Starter rooms for a new organisation (the Commander ticks "add starter
--    rooms"). Costs and capacities are placeholders the org admin edits.
-- -----------------------------------------------------------------------------
create or replace function public.add_starter_spaces(p_org uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.spaces (org_id, name, category, capacity, hourly_credit_cost, requires_approval, is_active)
  values
    (p_org, 'Meeting Room A',            'MEETING_ROOM',      8,  1.00, false, true),
    (p_org, 'Telephone Booth 1',         'TELEPHONE_BOOTH',   1,  0.50, false, true),
    (p_org, 'Boardroom',                 'BOARDROOM',        16,  4.00, true,  true),
    (p_org, 'Conference Hall',           'CONFERENCE_HALL',  90, 12.00, true,  true),
    (p_org, 'Courtyard',                 'COURTYARD',       150, 15.00, true,  true)
  on conflict (org_id, name) do nothing
$$;
revoke execute on function public.add_starter_spaces(uuid) from public, anon, authenticated;
