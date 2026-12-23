-- =============================================================================
-- MiyeeSpace · Reports: how many of each seat plan a building has
-- Optional. With it, the Occupancy report shows occupied / vacant units and %.
-- =============================================================================
alter table public.seat_plans
  add column if not exists units_total integer check (units_total is null or units_total between 0 and 10000);

comment on column public.seat_plans.units_total is
  'How many of this plan the building has (e.g. 40 workstations, 3 cabins). Null = not tracked.';
