-- PassDown core schema (design-specs.md §4)

create type public.user_role          as enum ('family','staff','admin');
create type public.priority_tier      as enum ('P1','P2','P3');
create type public.item_type          as enum ('shirt','blouse','shorts','pants','skirt','pinafore',
                                               'pe_top','pe_bottom','shoes','socks');
create type public.gender_fit         as enum ('boy','girl','unisex');
create type public.condition_grade    as enum ('A','B','C');
create type public.item_status        as enum ('pending_review','available','reserved','collected','delivered','rejected');
create type public.request_status     as enum ('open','partially_filled','filled','completed','cancelled');
create type public.fulfilment         as enum ('collect','deliver');
create type public.reservation_status as enum ('reserved','ready','collected','dispatched','delivered','expired','cancelled');

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  level text not null check (level in ('primary','secondary','jc')),
  colour_notes text
);

create table public.hubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  opening_hours text,
  contact text
);

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role public.user_role not null default 'family',
  display_name text,
  student_email text,
  priority_tier public.priority_tier,      -- null until the Singpass mock is done
  income_band text check (income_band in ('low','mid','high')),
  is_fas boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.children (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.profiles(id) on delete cascade,
  nickname text not null,
  school_id uuid not null references public.schools(id),
  level text not null check (level ~ '^(P[1-6]|S[1-5]|JC[1-2])$'),
  gender public.gender_fit not null,
  height_cm int check (height_cm between 90 and 210),
  shoe_size numeric check (shoe_size between 1 and 15)
);

-- Anonymous donations: there is deliberately no donor column.
create table public.uniform_items (
  id uuid primary key default gen_random_uuid(),
  hub_id uuid not null references public.hubs(id),
  school_id uuid references public.schools(id),   -- null = general item (shoes, socks)
  item_type public.item_type,
  gender public.gender_fit,
  size_label text,
  size_rank int,
  condition public.condition_grade,
  defects text[] not null default '{}',
  photo_paths text[] not null,
  ai_raw jsonb,
  ai_confidence numeric check (ai_confidence between 0 and 1),
  privacy_flags text[] not null default '{}',
  priority_hold_until timestamptz,
  status public.item_status not null default 'pending_review',
  scanned_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);
create index uniform_items_match_idx
  on public.uniform_items (status, school_id, item_type, gender, size_rank);

create table public.requests (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children(id) on delete cascade,
  needs jsonb not null check (jsonb_typeof(needs) = 'array'),
  priority_tier public.priority_tier not null,
  fulfilment public.fulfilment not null default 'collect',
  delivery_address text,
  collection_code text unique,
  status public.request_status not null default 'open',
  created_at timestamptz not null default now(),
  constraint delivery_needs_address check (fulfilment = 'collect' or delivery_address is not null or status = 'completed')
);
create index requests_waitlist_idx on public.requests (status, priority_tier, created_at);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  item_id uuid not null unique references public.uniform_items(id),
  hub_id uuid not null references public.hubs(id),
  pickup_by date,
  status public.reservation_status not null default 'reserved',
  reason text not null,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Every new auth user gets a family profile. Role is never taken from user metadata,
-- so nobody can sign themselves up as staff. Staff are promoted by scripts/seed-users.ts.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, student_email, display_name)
  values (
    new.id,
    'family',
    case when new.email ~* '@students\.edu\.sg$' then new.email end,
    split_part(new.email, '@', 1)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
