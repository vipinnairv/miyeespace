-- Expose the booking range as plain columns so the app can filter and sort
-- through PostgREST (.gte("ends_at", ...), .order("starts_at")) without parsing ranges.
-- NOT NULL is safe: bookings_during_valid guarantees finite, non-empty ranges.
alter table public.bookings
  add column starts_at timestamptz generated always as (lower(during)) stored not null,
  add column ends_at   timestamptz generated always as (upper(during)) stored not null,
  alter column is_overage set not null;

create index bookings_starts_at_idx on public.bookings (starts_at);
