-- Newer Supabase cloud projects don't give the API roles table access by default (local Supabase does),
-- so grant it explicitly. Row Level Security still decides WHICH rows each user sees; these grants
-- only let the API roles reach the tables at all. `anon` (signed-out visitors) still gets nothing.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Keep the stricter rules from earlier migrations:
-- families may only flip the "read" flag on their notifications,
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;
-- and views are read-only.
revoke insert, update, delete on public.catalogue, public.family_directory, public.stock_gaps, public.impact_metrics
  from authenticated, service_role;

-- Tables added by future migrations get the same access automatically.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;
