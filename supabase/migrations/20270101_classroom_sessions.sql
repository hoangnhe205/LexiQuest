-- Idempotent migration for Classroom Arena (Batch 31 - Real-Time RPG Classroom Mode)
create table if not exists public.classroom_sessions (
  room_code text primary key,
  host_token text not null,
  title text not null,
  boss_name text not null,
  boss_archetype text not null,
  boss_max_hp integer not null,
  status text not null default 'lobby' check (status in ('lobby', 'active', 'finished')),
  current_question_index integer not null default 0,
  question_started_at timestamptz,
  questions jsonb not null,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.classroom_submissions (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.classroom_sessions(room_code) on delete cascade,
  student_id text not null,
  student_name text not null,
  knight_class text not null default 'duelist',
  question_index integer not null,
  chosen_index integer not null,
  is_correct boolean not null,
  damage_dealt integer not null default 0,
  response_ms integer not null default 0,
  created_at timestamptz not null default now(),
  constraint uq_classroom_submissions_room_student_question unique (room_code, student_id, question_index)
);

create index if not exists idx_classroom_submissions_room_question
  on public.classroom_submissions (room_code, question_index);

-- Enable Row Level Security (server accesses via service_role; blocks direct anon dumping of host_token & correctIndex)
alter table public.classroom_sessions enable row level security;
alter table public.classroom_submissions enable row level security;

drop policy if exists "Public read classroom submissions" on public.classroom_submissions;
create policy "Public read classroom submissions"
  on public.classroom_submissions
  for select
  using (true);
