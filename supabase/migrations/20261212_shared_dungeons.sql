-- Idempotent migration for Shared Real-Document Dungeons (Batch 24)
create table if not exists public.shared_dungeons (
  code text primary key,
  title text not null,
  boss_name text not null,
  boss_archetype text not null,
  difficulty text not null,
  ui_language text not null default 'vi',
  author_name text not null default 'Scholar',
  payload jsonb not null,
  play_count integer not null default 0,
  leaderboard jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_shared_dungeons_created_at
  on public.shared_dungeons (created_at desc);

alter table public.shared_dungeons enable row level security;

drop policy if exists "Public read shared dungeons" on public.shared_dungeons;
create policy "Public read shared dungeons"
  on public.shared_dungeons
  for select
  using (true);
