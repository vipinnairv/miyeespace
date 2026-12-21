-- =============================================================================
-- IIMA Ventures · Seed data: 5 on-demand shared spaces
-- Credit costs and capacities are PLACEHOLDERS: confirm with the facility team.
-- Approval gate: meeting rooms and telephone booths auto-approve;
-- boardroom, conference hall and courtyard need admin approval.
-- =============================================================================
insert into public.spaces (name, category, capacity, hourly_credit_cost, requires_approval, is_active)
values
  ('Meeting Room A',             'MEETING_ROOM',      8,   1.00, false, true),
  ('Telephone Booth 1',          'TELEPHONE_BOOTH',   1,   0.50, false, true),
  ('CIIE Boardroom',             'BOARDROOM',         16,  4.00, true,  true),
  ('90-Seater Conference Hall',  'CONFERENCE_HALL',   90, 12.00, true,  true),
  ('Courtyard (3,500 sq. ft.)',  'COURTYARD',         150, 15.00, true,  true)
on conflict (name) do nothing;
