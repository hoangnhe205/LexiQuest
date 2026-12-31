-- Idempotent migration for Web Captured Words (Batch 30 - Chrome Extension Companion)
create table if not exists public.captured_words (
  id uuid primary key default gen_random_uuid(),
  sync_code text not null,
  word text not null,
  context_sentence text,
  source_url text,
  source_title text,
  meaning_hint text,
  status text not null default 'pending' check (status in ('pending', 'mastered')),
  created_at timestamptz not null default now()
);

create index if not exists idx_captured_words_sync_status
  on public.captured_words (sync_code, status, created_at desc);

alter table public.captured_words enable row level security;

drop policy if exists "Public read captured words" on public.captured_words;
create policy "Public read captured words"
  on public.captured_words
  for select
  using (true);

drop policy if exists "Insert valid captured words" on public.captured_words;
create policy "Insert valid captured words"
  on public.captured_words
  for insert
  with check (
    char_length(sync_code) = 6
    and char_length(trim(word)) between 1 and 80
  );

drop policy if exists "Update own captured words" on public.captured_words;
create policy "Update own captured words"
  on public.captured_words
  for update
  using (char_length(sync_code) = 6)
  with check (status in ('pending', 'mastered'));
