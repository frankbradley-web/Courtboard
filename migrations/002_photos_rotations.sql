alter table players
  add column if not exists photo_data text not null default '';

create table if not exists rotations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references team (id) on delete cascade,
  name text not null,
  system text not null default '5-1',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists rotations_team_idx on rotations (team_id, created_at desc);

create table if not exists rotation_slots (
  id uuid primary key default gen_random_uuid(),
  rotation_id uuid not null references rotations (id) on delete cascade,
  court_position integer not null,
  player_id uuid references players (id) on delete set null,
  unique (rotation_id, court_position)
);

create index if not exists rotation_slots_rotation_idx on rotation_slots (rotation_id);
