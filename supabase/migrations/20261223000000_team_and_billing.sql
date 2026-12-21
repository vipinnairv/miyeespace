-- =============================================================================
-- Phase 2 · Team deactivation and overage billing rates
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Deactivate users instead of deleting them (bookings keep their history).
-- -----------------------------------------------------------------------------
alter table public.users add column is_active boolean not null default true;

-- Inactive users resolve to no role / no startup, so every RLS policy denies them.
create or replace function public.current_app_role()
returns public.user_role language sql stable security definer set search_path = public as $$
  select role from public.users where id = auth.uid() and is_active
$$;

create or replace function public.current_startup_id()
returns uuid language sql stable security definer set search_path = public as $$
  select startup_id from public.users where id = auth.uid() and is_active
$$;

-- Bookings: user must be active and belong to the startup; space must be bookable and active.
create or replace function public.bookings_before_insert()
returns trigger language plpgsql as $$
begin
  if not exists (
    select 1 from public.users u
    where u.id = new.user_id and u.startup_id = new.startup_id and u.is_active
  ) then
    raise exception 'your account is not active on this startup' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.spaces s where s.id = new.space_id and s.is_bookable and s.is_active) then
    raise exception 'space is not an active on-demand space' using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- Founders can only (de)activate or rename MEMBER rows of their own startup; they can't
-- move people between startups or promote them. Replaces the Phase 1 policy.
drop policy if exists users_founder_manage_members on public.users;
create policy users_founder_manage_members on public.users
  for update to authenticated
  using (public.current_app_role() = 'FOUNDER' and startup_id = public.current_startup_id() and role = 'MEMBER')
  with check (startup_id = public.current_startup_id() and role = 'MEMBER');

-- Hard deletes are for admins only (founders deactivate instead).
drop policy if exists users_founder_remove_members on public.users;

-- -----------------------------------------------------------------------------
-- 2. Overage billing rate (INR per credit), effective by month.
--    A history table means past statements keep the rate they were billed at.
--    IIMA Ventures / CIIE is GST-exempt: amounts are plain, no tax lines.
-- -----------------------------------------------------------------------------
create table public.billing_rates (
  id              uuid primary key default gen_random_uuid(),
  effective_from  date not null unique
                  check (effective_from = date_trunc('month', effective_from)::date),
  inr_per_credit  numeric(10,2) not null check (inr_per_credit >= 0),
  set_by          uuid references public.users(id),
  created_at      timestamptz not null default now()
);

alter table public.billing_rates enable row level security;
create policy billing_rates_read on public.billing_rates
  for select to authenticated using (true);
create policy billing_rates_admin_write on public.billing_rates
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Rate in force for a month: the latest one that took effect on or before it.
create or replace function public.overage_rate(p_month date)
returns numeric language sql stable set search_path = public as $$
  select inr_per_credit from public.billing_rates
  where effective_from <= p_month
  order by effective_from desc
  limit 1
$$;
grant execute on function public.overage_rate(date) to authenticated;
