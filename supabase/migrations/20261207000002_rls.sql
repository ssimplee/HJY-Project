-- Row Level Security (design-specs.md §4.1)
-- Rule of thumb: clients only READ their own data. Anything that sets priority, creates
-- requests or reserves items goes through the server (service role / security definer
-- functions), so a family can never edit its own priority tier or grab items directly.

create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('staff','admin')
  );
$$;

alter table public.schools       enable row level security;
alter table public.hubs          enable row level security;
alter table public.profiles      enable row level security;
alter table public.children      enable row level security;
alter table public.uniform_items enable row level security;
alter table public.requests      enable row level security;
alter table public.reservations  enable row level security;
alter table public.notifications enable row level security;

-- Reference data: any signed-in user can read.
create policy "read schools" on public.schools for select to authenticated using (true);
create policy "read hubs"    on public.hubs    for select to authenticated using (true);

-- Profiles: own row only. No client writes (server uses the service role).
create policy "read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());

-- Children: families manage their own; staff can read.
create policy "family manages own children" on public.children
  for all to authenticated
  using (family_id = auth.uid())
  with check (family_id = auth.uid());
create policy "staff read children" on public.children
  for select to authenticated using (public.is_staff());

-- Uniform items: staff only. Families browse through the catalogue view below.
create policy "staff manage items" on public.uniform_items
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- Requests: families read their own (created by the server); staff read + update.
create policy "family reads own requests" on public.requests
  for select to authenticated
  using (exists (select 1 from public.children c
                 where c.id = requests.child_id and c.family_id = auth.uid()));
create policy "staff read requests" on public.requests
  for select to authenticated using (public.is_staff());
create policy "staff update requests" on public.requests
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- Reservations: families read their own; staff read + update.
create policy "family reads own reservations" on public.reservations
  for select to authenticated
  using (exists (select 1 from public.requests r
                 join public.children c on c.id = r.child_id
                 where r.id = reservations.request_id and c.family_id = auth.uid()));
create policy "staff read reservations" on public.reservations
  for select to authenticated using (public.is_staff());
create policy "staff update reservations" on public.reservations
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- Notifications: own only; may only flip the "read" flag. Staff can create them.
create policy "read own notifications" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "mark own notifications read" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "staff create notifications" on public.notifications
  for insert to authenticated with check (public.is_staff());
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

-- Anonymous visitors get nothing from these tables.
revoke all on all tables in schema public from anon;

-- Catalogue: what families may see of available stock. No scanner, no AI output.
create view public.catalogue as
  select i.id, i.school_id, s.name as school_name, i.item_type, i.gender,
         i.size_label, i.size_rank, i.condition, i.defects, i.photo_paths,
         i.priority_hold_until as held_for_priority_until
  from public.uniform_items i
  left join public.schools s on s.id = i.school_id
  where i.status = 'available';

-- Family directory for staff handover: name + tier only, empty for non-staff.
create view public.family_directory as
  select p.id, p.display_name, p.priority_tier
  from public.profiles p
  where p.role = 'family' and public.is_staff();

revoke all on public.catalogue, public.family_directory from anon;
grant select on public.catalogue, public.family_directory to authenticated;
