-- Run in Supabase SQL Editor. Row Level Security keeps each learner's data private.
create table if not exists public.learning_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.learning_backups (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app_version text not null default '0.2.0',
  payload jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists learning_backups_user_created_idx on public.learning_backups(user_id, created_at desc);
alter table public.learning_profiles enable row level security;
alter table public.learning_backups enable row level security;
create policy "profile owner read/write" on public.learning_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "backup owner read" on public.learning_backups for select using (auth.uid() = user_id);
create policy "backup owner insert" on public.learning_backups for insert with check (auth.uid() = user_id);
