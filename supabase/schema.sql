create extension if not exists pgcrypto;

create table if not exists world_state (
  id text primary key default 'main' check (id = 'main'),
  gdp numeric not null,
  cost_of_living numeric not null,
  fertility_rate numeric not null,
  employment_rate numeric not null,
  public_sentiment numeric not null,
  social_trust numeric not null,
  city_pressure_fields jsonb not null default '{}',
  last_tick_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists towns (
  id text primary key,
  name text not null,
  zone text not null,
  description text not null,
  population_weight numeric not null,
  gdp numeric not null,
  cost_of_living numeric not null,
  fertility_rate numeric not null,
  employment_rate numeric not null,
  public_sentiment numeric not null,
  social_trust numeric not null,
  pressure_fields jsonb not null default '{}',
  profile_tags jsonb not null default '[]',
  visual_state text not null default 'stable',
  latest_event text,
  updated_at timestamptz not null default now()
);

create table if not exists agents (
  id text primary key,
  name text not null,
  age int not null,
  town_id text not null references towns(id) on delete cascade,
  zone text not null,
  archetype text not null,
  occupation text not null,
  household_type text not null,
  income numeric not null,
  savings numeric not null,
  stress numeric not null,
  happiness numeric not null,
  trust numeric not null,
  attention_budget numeric not null,
  memory_window int not null default 6,
  spotlight_score numeric not null default 0,
  beliefs jsonb not null,
  relationships jsonb not null default '[]',
  memory jsonb not null default '[]',
  influence_factor int not null,
  updated_at timestamptz not null default now()
);

create table if not exists policies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  type text not null check (type in ('policy', 'intervention')),
  target_scope text not null check (target_scope in ('town', 'multiTown', 'global')),
  town_ids jsonb not null default '[]',
  status text not null check (status in ('pending', 'passed', 'vetoed', 'applied')),
  support_count int not null default 0,
  veto_count int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  applied_at timestamptz
);

create table if not exists events (
  id uuid primary key default gen_random_uuid(),
  event_type text not null,
  title text not null,
  description text not null,
  source_type text not null,
  severity text not null default 'info',
  town_id text references towns(id) on delete set null,
  agent_id text references agents(id) on delete set null,
  policy_id uuid references policies(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists policy_votes (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references policies(id) on delete cascade,
  vote_type text not null check (vote_type in ('support', 'veto')),
  session_id text not null,
  created_at timestamptz not null default now(),
  unique(policy_id, session_id)
);

create table if not exists policy_evaluations (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references policies(id) on delete cascade,
  plausibility int not null check (plausibility between 1 and 5),
  memory_consistency int not null check (memory_consistency between 1 and 5),
  second_order_effects int not null check (second_order_effects between 1 and 5),
  equity_impact int not null check (equity_impact between 1 and 5),
  economic_impact int not null check (economic_impact between 1 and 5),
  social_trust_impact int not null check (social_trust_impact between 1 and 5),
  verdict text not null,
  risk text not null,
  surprising_effect text not null,
  affected_town_highlight text not null,
  created_at timestamptz not null default now()
);

create table if not exists flipbook_frames (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references policies(id) on delete cascade,
  frame_index int not null,
  frame_type text not null check (frame_type in ('before', 'impact', 'medium_term')),
  prompt text not null,
  image_url text,
  caption text not null,
  created_at timestamptz not null default now(),
  unique(policy_id, frame_index)
);

create index if not exists events_created_at_idx on events(created_at desc);
create index if not exists events_town_id_idx on events(town_id);
create index if not exists policies_status_expires_at_idx on policies(status, expires_at);
create index if not exists agents_town_id_idx on agents(town_id);
create index if not exists policy_votes_policy_id_idx on policy_votes(policy_id);

alter table world_state enable row level security;
alter table towns enable row level security;
alter table agents enable row level security;
alter table policies enable row level security;
alter table events enable row level security;
alter table policy_votes enable row level security;
alter table policy_evaluations enable row level security;
alter table flipbook_frames enable row level security;

drop policy if exists "public read world" on world_state;
drop policy if exists "public read towns" on towns;
drop policy if exists "public read agents" on agents;
drop policy if exists "public read policies" on policies;
drop policy if exists "public read events" on events;
drop policy if exists "public read evals" on policy_evaluations;
drop policy if exists "public read frames" on flipbook_frames;

create policy "public read world" on world_state for select using (true);
create policy "public read towns" on towns for select using (true);
create policy "public read agents" on agents for select using (true);
create policy "public read policies" on policies for select using (true);
create policy "public read events" on events for select using (true);
create policy "public read evals" on policy_evaluations for select using (true);
create policy "public read frames" on flipbook_frames for select using (true);

grant usage on schema public to anon, authenticated, service_role;

grant select on
  world_state,
  towns,
  agents,
  policies,
  events,
  policy_votes,
  policy_evaluations,
  flipbook_frames
to anon, authenticated;

grant all on
  world_state,
  towns,
  agents,
  policies,
  events,
  policy_votes,
  policy_evaluations,
  flipbook_frames
to service_role;

do $$
begin
  alter publication supabase_realtime add table events;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table towns;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table world_state;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table policies;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table policy_evaluations;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;
