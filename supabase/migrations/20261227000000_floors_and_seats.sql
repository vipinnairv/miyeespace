-- =============================================================================
-- MiyeeSpace · Floors, units and seats, and the Floor Map
--
-- Property (campus) → Building → Floor → Unit (a group, e.g. "Workstations")
-- → Seat (one desk, cabin or room). Each floor can carry a plan image, and
-- each seat a position on it. Allotments can name the exact seats a startup
-- holds; one seat can never be allotted to two startups for the same days.
-- Safe to run more than once.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------
create table if not exists public.buildings (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations(id) on delete cascade,
  property_id  uuid not null references public.properties(id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 80),
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now(),
  constraint buildings_name_unique unique (property_id, name)
);
create index if not exists buildings_org_idx on public.buildings (org_id);

create table if not exists public.floors (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations(id) on delete cascade,
  building_id  uuid not null references public.buildings(id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 40),
  level        integer not null default 0 check (level between -10 and 200),
  plan_url     text,
  plan_width   integer check (plan_width is null or plan_width > 0),
  plan_height  integer check (plan_height is null or plan_height > 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint floors_name_unique unique (building_id, name)
);
create index if not exists floors_org_idx on public.floors (org_id);

create table if not exists public.units (
  id           uuid primary key default gen_random_uuid(),
  org_id       uuid not null references public.organizations(id) on delete cascade,
  floor_id     uuid not null references public.floors(id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 80),
  color        text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  description  text check (description is null or length(description) <= 300),
  created_at   timestamptz not null default now(),
  constraint units_name_unique unique (floor_id, name)
);
create index if not exists units_org_idx on public.units (org_id);

create table if not exists public.seats (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  floor_id      uuid not null references public.floors(id) on delete cascade,
  unit_id       uuid not null references public.units(id) on delete cascade,
  name          text not null check (length(trim(name)) between 1 and 60),
  -- DESK = dedicated desk, CABIN = private cabin, ROOM = shared meeting / board room
  kind          text not null default 'DESK' check (kind in ('DESK', 'CABIN', 'ROOM', 'OTHER')),
  seat_plan_id  uuid references public.seat_plans(id) on delete set null,
  space_id      uuid references public.spaces(id) on delete set null,
  capacity      integer not null default 1 check (capacity between 0 and 500),
  area_sqft     numeric(10,2) check (area_sqft is null or area_sqft >= 0),
  is_active     boolean not null default true,
  description   text check (description is null or length(description) <= 300),
  -- Position on the floor plan, as % of the image (null = not placed yet)
  pos_x         numeric(6,3) check (pos_x is null or pos_x between 0 and 100),
  pos_y         numeric(6,3) check (pos_y is null or pos_y between 0 and 100),
  pos_w         numeric(6,3) check (pos_w is null or pos_w between 0.2 and 100),
  pos_h         numeric(6,3) check (pos_h is null or pos_h between 0.2 and 100),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint seats_name_unique unique (floor_id, name)
);
create index if not exists seats_org_idx on public.seats (org_id);
create index if not exists seats_unit_idx on public.seats (unit_id);
create index if not exists seats_plan_idx on public.seats (seat_plan_id);

create table if not exists public.allotment_seats (
  allotment_id  uuid not null references public.allotments(id) on delete cascade,
  seat_id       uuid not null references public.seats(id) on delete cascade,
  org_id        uuid not null references public.organizations(id) on delete cascade,
  during        daterange not null,
  primary key (allotment_id, seat_id),
  constraint allotment_seats_no_overlap exclude using gist (seat_id with =, during with &&)
);
create index if not exists allotment_seats_org_idx on public.allotment_seats (org_id);

comment on table public.seats is 'One desk, cabin or room on a floor. Allotted to startups through allotment_seats.';
comment on table public.allotment_seats is 'The exact seats an allotment holds. A seat cannot be in two allotments on the same day.';

-- -----------------------------------------------------------------------------
-- 2. Triggers: organisation comes from the parent; links must stay in one org
-- -----------------------------------------------------------------------------
drop trigger if exists floors_touch on public.floors;
create trigger floors_touch before update on public.floors
  for each row execute function public.touch_updated_at();
drop trigger if exists seats_touch on public.seats;
create trigger seats_touch before update on public.seats
  for each row execute function public.touch_updated_at();

create or replace function public.buildings_before_write()
returns trigger language plpgsql as $$
begin
  select org_id into new.org_id from public.properties where id = new.property_id;
  new.name := trim(new.name);
  return new;
end $$;
drop trigger if exists buildings_before_write on public.buildings;
create trigger buildings_before_write before insert or update on public.buildings
  for each row execute function public.buildings_before_write();

create or replace function public.floors_before_write()
returns trigger language plpgsql as $$
begin
  select org_id into new.org_id from public.buildings where id = new.building_id;
  new.name := trim(new.name);
  return new;
end $$;
drop trigger if exists floors_before_write on public.floors;
create trigger floors_before_write before insert or update on public.floors
  for each row execute function public.floors_before_write();

create or replace function public.units_before_write()
returns trigger language plpgsql as $$
begin
  select org_id into new.org_id from public.floors where id = new.floor_id;
  new.name := trim(new.name);
  return new;
end $$;
drop trigger if exists units_before_write on public.units;
create trigger units_before_write before insert or update on public.units
  for each row execute function public.units_before_write();

create or replace function public.seats_before_write()
returns trigger language plpgsql as $$
declare
  v_property uuid;
begin
  select u.org_id, u.floor_id, b.property_id into new.org_id, new.floor_id, v_property
  from public.units u
  join public.floors f on f.id = u.floor_id
  join public.buildings b on b.id = f.building_id
  where u.id = new.unit_id;
  new.name := trim(new.name);
  if new.seat_plan_id is not null and not exists (
    select 1 from public.seat_plans p where p.id = new.seat_plan_id and p.property_id = v_property
  ) then
    raise exception 'seat plan belongs to another property' using errcode = 'check_violation';
  end if;
  if new.space_id is not null and not exists (
    select 1 from public.spaces s where s.id = new.space_id and s.org_id = new.org_id
  ) then
    raise exception 'room belongs to another organisation' using errcode = 'check_violation';
  end if;
  -- A seat already allotted keeps its seat plan (the rent depends on it).
  if tg_op = 'UPDATE' and new.seat_plan_id is distinct from old.seat_plan_id and exists (
    select 1 from public.allotment_seats a
    where a.seat_id = new.id
      and (upper_inf(a.during) or upper(a.during) > (now() at time zone 'Asia/Kolkata')::date)
  ) then
    raise exception 'seat is allotted; end the allotment before changing its seat plan' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists seats_before_write on public.seats;
create trigger seats_before_write before insert or update on public.seats
  for each row execute function public.seats_before_write();

-- The seat's dates always follow its allotment.
create or replace function public.allotment_seats_before_write()
returns trigger language plpgsql as $$
declare
  v_allot public.allotments;
  v_seat  public.seats;
begin
  select * into v_allot from public.allotments where id = new.allotment_id;
  select * into v_seat from public.seats where id = new.seat_id;
  if v_seat.id is null or v_seat.org_id <> v_allot.org_id then
    raise exception 'seat belongs to another organisation' using errcode = 'check_violation';
  end if;
  if v_seat.seat_plan_id is distinct from v_allot.seat_plan_id then
    raise exception 'seat % is not on the chosen seat plan', v_seat.name using errcode = 'check_violation';
  end if;
  new.org_id := v_allot.org_id;
  new.during := daterange(v_allot.start_date, v_allot.end_date, '[]');
  return new;
end $$;
drop trigger if exists allotment_seats_before_write on public.allotment_seats;
create trigger allotment_seats_before_write before insert or update on public.allotment_seats
  for each row execute function public.allotment_seats_before_write();

create or replace function public.allotments_sync_seats()
returns trigger language plpgsql as $$
begin
  update public.allotment_seats
     set during = daterange(new.start_date, new.end_date, '[]')
   where allotment_id = new.id;
  return null;
end $$;
drop trigger if exists allotments_sync_seats on public.allotments;
create trigger allotments_sync_seats
  after update of start_date, end_date on public.allotments
  for each row execute function public.allotments_sync_seats();

-- -----------------------------------------------------------------------------
-- 3. Allot named seats in one step (all or nothing)
-- -----------------------------------------------------------------------------
create or replace function public.allot_seats(
  p_startup_id     uuid,
  p_seat_plan_id   uuid,
  p_seat_ids       uuid[],
  p_monthly_price  numeric,
  p_start          date,
  p_end            date default null,
  p_note           text default null
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid;
  v_n  integer := coalesce(array_length(p_seat_ids, 1), 0);
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = 'insufficient_privilege';
  end if;
  if v_n = 0 then
    raise exception 'pick at least one seat' using errcode = 'check_violation';
  end if;
  insert into public.allotments (org_id, startup_id, seat_plan_id, quantity, monthly_price, start_date, end_date, note)
  values (public.current_org_id(), p_startup_id, p_seat_plan_id, v_n, p_monthly_price, p_start, p_end, nullif(trim(p_note), ''))
  returning id into v_id;
  insert into public.allotment_seats (allotment_id, seat_id, org_id, during)
  select v_id, s, public.current_org_id(), daterange(p_start, p_end, '[]')
  from unnest(p_seat_ids) as s;
  return v_id;
end $$;
grant execute on function public.allot_seats(uuid, uuid, uuid[], numeric, date, date, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Who sits where on a floor, on a date. Admins and staff see names;
--    founders and members see their own startup and "Occupied" for others.
-- -----------------------------------------------------------------------------
create or replace function public.floor_occupancy(p_floor_id uuid, p_date date)
returns table (seat_id uuid, startup_id uuid, startup_name text, is_mine boolean, start_date date, end_date date)
language sql stable security definer set search_path = public as $$
  select a.seat_id,
         case when public.current_app_role()::text in ('ADMIN', 'STAFF') or al.startup_id = public.current_startup_id()
              then al.startup_id end,
         case when public.current_app_role()::text in ('ADMIN', 'STAFF') or al.startup_id = public.current_startup_id()
              then st.name end,
         al.startup_id = public.current_startup_id(),
         al.start_date,
         al.end_date
  from public.allotment_seats a
  join public.seats se on se.id = a.seat_id
  join public.allotments al on al.id = a.allotment_id
  join public.startups st on st.id = al.startup_id
  where se.floor_id = p_floor_id
    and se.org_id = public.current_org_id()
    and a.during @> p_date
$$;
grant execute on function public.floor_occupancy(uuid, date) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Row-level security
-- -----------------------------------------------------------------------------
alter table public.buildings       enable row level security;
alter table public.floors          enable row level security;
alter table public.units           enable row level security;
alter table public.seats           enable row level security;
alter table public.allotment_seats enable row level security;

do $$
declare t text;
begin
  foreach t in array array['buildings', 'floors', 'units', 'seats'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read_org', t);
    execute format('create policy %I on public.%I for select to authenticated using (org_id = public.current_org_id())',
                   t || '_read_org', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin_write', t);
    execute format('create policy %I on public.%I for all to authenticated
                    using (public.is_admin() and org_id = public.current_org_id())
                    with check (public.is_admin() and org_id = public.current_org_id())',
                   t || '_admin_write', t);
  end loop;
end $$;

drop policy if exists allotment_seats_read on public.allotment_seats;
create policy allotment_seats_read on public.allotment_seats
  for select to authenticated
  using ((public.is_admin() and org_id = public.current_org_id())
         or exists (select 1 from public.allotments al
                    where al.id = allotment_id and al.startup_id = public.current_startup_id()));
drop policy if exists allotment_seats_admin_write on public.allotment_seats;
create policy allotment_seats_admin_write on public.allotment_seats
  for all to authenticated
  using (public.is_admin() and org_id = public.current_org_id())
  with check (public.is_admin() and org_id = public.current_org_id());

-- -----------------------------------------------------------------------------
-- 6. Public bucket for floor plan images (uploads go through the server)
-- -----------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('floor-plans', 'floor-plans', true, 5242880, array['image/png','image/jpeg','image/webp'])
    on conflict (id) do nothing;
  end if;
end $$;
