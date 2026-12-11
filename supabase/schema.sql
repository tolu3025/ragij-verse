-- Run this SQL once in your Supabase Dashboard -> SQL Editor
-- Project: https://blmnrwzdchwjfxzrajpu.supabase.co

create table if not exists public.verse_profiles (
  learner_id text primary key,
  nickname text not null default 'Explorer',
  campus text,
  path text,
  age_band text,
  xp integer not null default 0,
  badges jsonb not null default '[]'::jsonb,
  completed jsonb not null default '{}'::jsonb,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.verse_events (
  id bigserial primary key,
  learner_id text not null,
  path text,
  age_band text,
  type text not null,
  props jsonb not null default '{}'::jsonb,
  at timestamptz not null default now(),
  received_at timestamptz not null default now()
);

create index if not exists verse_events_learner_idx on public.verse_events (learner_id);
create index if not exists verse_events_type_idx on public.verse_events (type);
create index if not exists verse_events_at_idx on public.verse_events (at desc);

alter table public.verse_profiles enable row level security;
alter table public.verse_events enable row level security;

-- Prototype policies allowing anon read/write for learner progress & analytics
drop policy if exists "Allow anon upsert verse_profiles" on public.verse_profiles;
create policy "Allow anon upsert verse_profiles"
  on public.verse_profiles for all
  using (true)
  with check (true);

drop policy if exists "Allow anon insert/read verse_events" on public.verse_events;
create policy "Allow anon insert/read verse_events"
  on public.verse_events for all
  using (true)
  with check (true);
