create table if not exists team (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  pin_salt text not null,
  pin_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references team (id) on delete cascade,
  name text not null,
  jersey_number integer,
  position text not null default 'OH',
  status text not null default 'active',
  notes text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists players_team_sort_idx on players (team_id, sort_order, name);

create table if not exists practices (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references team (id) on delete cascade,
  title text not null,
  practice_date date not null,
  start_time text not null default '',
  location text not null default '',
  focus text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists practices_team_date_idx on practices (team_id, practice_date desc);

create table if not exists drills (
  id uuid primary key default gen_random_uuid(),
  practice_id uuid not null references practices (id) on delete cascade,
  name text not null,
  duration_minutes integer not null default 10,
  details text not null default '',
  sort_order integer not null default 0
);

create index if not exists drills_practice_sort_idx on drills (practice_id, sort_order);
