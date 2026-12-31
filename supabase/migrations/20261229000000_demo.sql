-- Public demo: one organisation anyone can try from the "Try demo" button.
-- The app builds the demo's rows (all made-up sample data) and hands them to
-- demo_reset in one call, which replaces the previous demo in one transaction.
-- Only the server (service role) can call these functions.

-- Replace the demo organisation with the rows in p_payload, unless it is
-- younger than p_max_age (several visitors arriving together reset it once).
-- p_payload holds one array of rows per table, plus "auth_users" (the demo's
-- sign-in accounts: kept between resets, created when missing, no password)
-- and "live_bookings" (bookings charged against free credits the way the app
-- does it; short keys keep the payload small: s space, k startup, u user,
-- a start, b end, p purpose, t status, x outside party).
create or replace function public.demo_reset(p_slug text, p_payload jsonb, p_max_age interval)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old   uuid;
  v_t     text;
  v_cols  text;
  v_rows  jsonb;
  b       jsonb;
  v_space public.spaces;
  v_rate  numeric(10,2);
  v_cost  numeric(10,2);
  v_month date;
  v_bal   numeric(10,2);
  v_cov   numeric(10,2);
  v_id    uuid;
  v_start timestamptz;
  v_end   timestamptz;
  v_tables text[] := array['properties', 'spaces', 'startups', 'users', 'seat_plans', 'buildings', 'floors', 'units',
    'seats', 'allotments', 'allotment_seats', 'document_types', 'startup_documents', 'document_files', 'credit_terms', 'deposit_entries',
    'bookings', 'invoices', 'invoice_counters', 'consumptions', 'payments', 'join_requests'];
begin
  perform pg_advisory_xact_lock(hashtext('miyeespace-demo-reset'));
  select id into v_old from public.organizations
  where slug = p_slug and created_at > now() - p_max_age;
  if found then
    return false;
  end if;
  if (p_payload -> 'organizations' -> 0 ->> 'slug') is distinct from p_slug then
    raise exception 'demo payload is for another organisation';
  end if;

  -- 1. Remove the old demo. Triggers (and the cascades they run) are off, so
  --    issued invoices, the credit ledger and consumption can go too.
  set local session_replication_role = replica;
  select id into v_old from public.organizations where slug = p_slug;
  if v_old is not null then
    delete from public.credit_ledger where startup_id in (select id from public.startups where org_id = v_old);
    foreach v_t in array array['payments', 'consumptions', 'invoice_counters', 'invoices', 'bookings', 'join_requests',
      'deposit_entries', 'credit_terms', 'document_files', 'startup_documents', 'document_types', 'allotment_seats',
      'allotments', 'seats', 'units', 'floors', 'buildings', 'seat_plans', 'users', 'startups', 'spaces', 'properties'] loop
      execute format('delete from public.%I where org_id = $1', v_t) using v_old;
    end loop;
    update public.enquiries set organization_id = null where organization_id = v_old;
    delete from public.organizations where id = v_old;
  end if;

  -- Sign-in accounts. They have no password: the demo signs in with a one-time link.
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  select '00000000-0000-0000-0000-000000000000', (u ->> 'id')::uuid, 'authenticated', 'authenticated',
         lower(u ->> 'email'), '', now(), '{"provider":"email","providers":["email"]}'::jsonb,
         jsonb_build_object('full_name', u ->> 'full_name'), now(), now(), '', '', '', ''
  from jsonb_array_elements(coalesce(p_payload -> 'auth_users', '[]'::jsonb)) u
  where not exists (select 1 from auth.users x where x.id = (u ->> 'id')::uuid or lower(x.email) = lower(u ->> 'email'));
  insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
  select (u ->> 'id'), (u ->> 'id')::uuid,
         jsonb_build_object('sub', u ->> 'id', 'email', lower(u ->> 'email'), 'email_verified', true), 'email', now(), now()
  from jsonb_array_elements(coalesce(p_payload -> 'auth_users', '[]'::jsonb)) u
  where exists (select 1 from auth.users x where x.id = (u ->> 'id')::uuid)
    and not exists (select 1 from auth.identities i where i.user_id = (u ->> 'id')::uuid and i.provider = 'email');

  -- 2. The organisation itself, without the starter rooms and document types
  --    a new organisation gets (the payload has its own).
  select string_agg(quote_ident(k), ', ') into v_cols from jsonb_object_keys(p_payload -> 'organizations' -> 0) k;
  execute format('insert into public.organizations (%s) select %s from jsonb_populate_recordset(null::public.organizations, $1)',
                 v_cols, v_cols) using p_payload -> 'organizations';
  set local session_replication_role = origin;

  -- 3. Every other table, in an order that satisfies the foreign keys and the
  --    checks in the triggers. Only the columns the rows name are written, so
  --    the rest take their defaults.
  foreach v_t in array v_tables loop
    v_rows := p_payload -> v_t;
    continue when v_rows is null or jsonb_array_length(v_rows) = 0;
    select string_agg(quote_ident(k), ', ') into v_cols from jsonb_object_keys(v_rows -> 0) k;
    execute format('insert into public.%I (%s) select %s from jsonb_populate_recordset(null::public.%I, $1)',
                   v_t, v_cols, v_cols, v_t) using v_rows;
  end loop;

  -- 4. This month's bookings: free credits first, then billed, as create_booking does.
  for b in select * from jsonb_array_elements(coalesce(p_payload -> 'live_bookings', '[]'::jsonb)) order by value ->> 'a' loop
    select * into v_space from public.spaces where id = (b ->> 's')::uuid;
    select credit_value into v_rate from public.properties where id = v_space.property_id;
    v_start := (b ->> 'a')::timestamptz;
    v_end := (b ->> 'b')::timestamptz;
    v_month := public.ist_month(v_start);
    v_cost := round(extract(epoch from (v_end - v_start)) / 3600.0 * v_space.hourly_credit_cost, 2);
    v_id := coalesce(null::uuid, gen_random_uuid());
    if b ->> 'x' is not null then
      insert into public.bookings (id, org_id, space_id, user_id, during, purpose, status, rate_per_credit, amount, external_name)
      values (v_id, v_space.org_id, v_space.id, (b ->> 'u')::uuid, tstzrange(v_start, v_end, '[)'), b ->> 'p',
              (b ->> 't')::public.booking_status, 0,
              round(extract(epoch from (v_end - v_start)) / 3600.0 * v_space.external_hourly_rate, 2), b ->> 'x');
    elsif b ->> 'k' is null then
      insert into public.bookings (id, org_id, space_id, user_id, during, purpose, status, rate_per_credit, amount)
      values (v_id, v_space.org_id, v_space.id, (b ->> 'u')::uuid, tstzrange(v_start, v_end, '[)'), b ->> 'p',
              (b ->> 't')::public.booking_status, v_rate, round(v_cost * v_rate, 2));
    else
      perform public.ensure_monthly_allocation((b ->> 'k')::uuid, v_month);
      v_bal := greatest(public.credit_balance((b ->> 'k')::uuid, v_month), 0);
      v_cov := case when b ->> 't' in ('CANCELLED', 'REJECTED') then 0 else least(v_cost, v_bal) end;
      insert into public.bookings (id, org_id, space_id, startup_id, user_id, during, purpose, status, credits_used,
                                   overage_credits, rate_per_credit, amount)
      values (v_id, v_space.org_id, v_space.id, (b ->> 'k')::uuid, (b ->> 'u')::uuid,
              tstzrange(v_start, v_end, '[)'), b ->> 'p', (b ->> 't')::public.booking_status,
              case when b ->> 't' in ('CANCELLED', 'REJECTED') then 0 else v_cost end,
              case when b ->> 't' in ('CANCELLED', 'REJECTED') then 0 else v_cost - v_cov end,
              v_rate, round(v_cost * v_rate, 2));
      if v_cov > 0 then
        insert into public.credit_ledger (startup_id, booking_id, amount, type, period_month, note)
        values ((b ->> 'k')::uuid, v_id, -v_cov, 'DEDUCTION', v_month, v_space.name);
      end if;
    end if;
  end loop;
  return true;
end
$$;

revoke execute on function public.demo_reset(text, jsonb, interval) from public, anon, authenticated;
grant execute on function public.demo_reset(text, jsonb, interval) to service_role;
