-- ============================================================================
-- LEXIQUEST DATABASE SCHEMA, ROW LEVEL SECURITY (RLS) & RPC FUNCTIONS
-- Hệ quản trị: PostgreSQL (Supabase)
-- ============================================================================

-- 1. Bảng lưu tiến độ đám mây của người chơi (Cloud Save)
CREATE TABLE IF NOT EXISTS public.hero_saves (
  hero_id TEXT PRIMARY KEY,
  hero_name TEXT NOT NULL DEFAULT 'Hiệp Sĩ Học Giả',
  level INT NOT NULL DEFAULT 1 CHECK (level >= 1),
  xp INT NOT NULL DEFAULT 0 CHECK (xp >= 0),
  gold INT NOT NULL DEFAULT 0 CHECK (gold >= 0),
  shards INT NOT NULL DEFAULT 0 CHECK (shards >= 0),
  tower_best_floor INT NOT NULL DEFAULT 1,
  guild_code TEXT NULL,
  save_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Bảng Bang hội đua XP tuần (Guilds)
CREATE TABLE IF NOT EXISTS public.guilds (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  leader_id TEXT NOT NULL,
  weekly_xp BIGINT NOT NULL DEFAULT 0 CHECK (weekly_xp >= 0),
  member_count INT NOT NULL DEFAULT 1 CHECK (member_count >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Bảng Thành viên Bang hội
CREATE TABLE IF NOT EXISTS public.guild_members (
  guild_code TEXT NOT NULL REFERENCES public.guilds(code) ON DELETE CASCADE,
  hero_id TEXT NOT NULL,
  hero_name TEXT NOT NULL,
  hero_level INT NOT NULL DEFAULT 1,
  weekly_xp_contributed BIGINT NOT NULL DEFAULT 0 CHECK (weekly_xp_contributed >= 0),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (guild_code, hero_id)
);

-- 4. Bảng Kèo Thách Đấu qua Link chia sẻ (PvP Challenge Links)
CREATE TABLE IF NOT EXISTS public.pvp_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id TEXT NOT NULL,
  creator_name TEXT NOT NULL,
  target_score INT NOT NULL CHECK (target_score >= 0),
  cefr_level TEXT NOT NULL DEFAULT 'A2',
  challenge_seed JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Bảng Xếp Hạng Hầm Ngục Ngày (Daily Dungeon Runs)
CREATE TABLE IF NOT EXISTS public.daily_dungeon_runs (
  player_id TEXT NOT NULL,
  run_date TEXT NOT NULL,
  player_name TEXT NOT NULL,
  score INT NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 50000),
  max_combo INT NOT NULL DEFAULT 0 CHECK (max_combo >= 0),
  clear_time_ms INT NOT NULL CHECK (clear_time_ms >= 8000),
  loadout_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (player_id, run_date)
);

-- 6. Bảng Xếp Hạng Tháp Vô Tận Hàng Tuần (Weekly Tower Leaderboard)
CREATE TABLE IF NOT EXISTS public.tower_leaderboard (
  player_id TEXT NOT NULL,
  week_key TEXT NOT NULL,
  player_name TEXT NOT NULL,
  highest_floor INT NOT NULL DEFAULT 1 CHECK (highest_floor >= 1),
  hero_level INT NOT NULL DEFAULT 1 CHECK (hero_level >= 1),
  loadout_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (player_id, week_key)
);

-- 7. Bảng Đấu Trường Bóng Ma Async PvP (PvP Ghosts)
CREATE TABLE IF NOT EXISTS public.pvp_ghosts (
  sync_code TEXT PRIMARY KEY,
  player_name TEXT NOT NULL,
  hero_class TEXT NOT NULL DEFAULT 'duelist',
  level INT NOT NULL DEFAULT 1 CHECK (level >= 1 AND level <= 99),
  combat_power INT NOT NULL DEFAULT 100 CHECK (combat_power >= 1 AND combat_power <= 5000),
  rating INT NOT NULL DEFAULT 1000 CHECK (rating >= 800),
  wins INT NOT NULL DEFAULT 0 CHECK (wins >= 0),
  losses INT NOT NULL DEFAULT 0 CHECK (losses >= 0),
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Bảng Chợ Hầm Ngục Cộng Đồng (Community Dungeons)
CREATE TABLE IF NOT EXISTS public.community_dungeons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_name TEXT NOT NULL,
  dungeon_title TEXT NOT NULL,
  boss_name TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  words JSONB NOT NULL DEFAULT '[]'::jsonb,
  likes_count INT NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  plays_count INT NOT NULL DEFAULT 0 CHECK (plays_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Bảng World Boss Toàn Server Hàng Tuần (Global Raid Boss)
CREATE TABLE IF NOT EXISTS public.global_raid_boss (
  week_key TEXT PRIMARY KEY,
  boss_name TEXT NOT NULL,
  max_hp INT NOT NULL DEFAULT 250000 CHECK (max_hp > 0),
  current_hp INT NOT NULL DEFAULT 250000 CHECK (current_hp >= 0),
  participants_count INT NOT NULL DEFAULT 0 CHECK (participants_count >= 0),
  top_contributors JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Bảng Bang Hội Học Tập (Study Guilds - Đợt 10)
CREATE TABLE IF NOT EXISTS public.study_guilds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 32),
  motto TEXT NOT NULL DEFAULT '' CHECK (char_length(motto) <= 80),
  emblem TEXT NOT NULL DEFAULT 'shield',
  invite_code TEXT NOT NULL UNIQUE,
  leader_sync_code TEXT NOT NULL,
  member_count INT NOT NULL DEFAULT 1 CHECK (member_count >= 0),
  max_members INT NOT NULL DEFAULT 20 CHECK (max_members >= 1),
  weekly_points INT NOT NULL DEFAULT 0 CHECK (weekly_points >= 0),
  week_key TEXT NOT NULL,
  guild_streak INT NOT NULL DEFAULT 1 CHECK (guild_streak >= 0),
  last_active_date TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bảng thành viên Bang Hội Học Tập (guild_members cho Study Guilds)
-- Lưu ý: nếu DB đang dùng bảng guild_members cũ, bổ sung các cột cho Study Guilds:
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS guild_id UUID REFERENCES public.study_guilds(id) ON DELETE CASCADE;
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS sync_code TEXT;
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS player_name TEXT;
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS hero_class TEXT DEFAULT 'duelist';
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS level INT DEFAULT 1;
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'member';
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS weekly_contribution INT DEFAULT 0;
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS week_key TEXT;
ALTER TABLE public.guild_members ADD COLUMN IF NOT EXISTS last_checkin_date TEXT;

CREATE INDEX IF NOT EXISTS idx_study_guilds_weekly_points ON public.study_guilds (weekly_points DESC, guild_streak DESC);
CREATE INDEX IF NOT EXISTS idx_study_guilds_invite_code ON public.study_guilds (invite_code);
CREATE INDEX IF NOT EXISTS idx_guild_members_study_sync ON public.guild_members (sync_code);
CREATE INDEX IF NOT EXISTS idx_guild_members_study_guild ON public.guild_members (guild_id, weekly_contribution DESC);

-- Index tối ưu truy vấn Bảng xếp hạng Tháp Vô Tận, Hầm Ngục Ngày & Bang hội
CREATE INDEX IF NOT EXISTS idx_hero_saves_tower_best ON public.hero_saves (tower_best_floor DESC, level DESC);
CREATE INDEX IF NOT EXISTS idx_guilds_weekly_xp ON public.guilds (weekly_xp DESC);
CREATE INDEX IF NOT EXISTS idx_daily_dungeon_runs_rank ON public.daily_dungeon_runs (run_date, score DESC, clear_time_ms ASC);
CREATE INDEX IF NOT EXISTS idx_tower_leaderboard_week_rank ON public.tower_leaderboard (week_key, highest_floor DESC, updated_at ASC);
CREATE INDEX IF NOT EXISTS idx_pvp_ghosts_rating ON public.pvp_ghosts (rating DESC, wins DESC);
CREATE INDEX IF NOT EXISTS idx_community_dungeons_likes ON public.community_dungeons (likes_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_dungeons_recent ON public.community_dungeons (created_at DESC);

-- 11. Bảng Kho Đồ Bang Hội (Guild Vault - Đợt 15)
CREATE TABLE IF NOT EXISTS public.guild_vault_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guild_id UUID NOT NULL REFERENCES public.study_guilds(id) ON DELETE CASCADE,
  donor_code TEXT NOT NULL,
  donor_name TEXT NOT NULL,
  item_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  rarity TEXT NOT NULL CHECK (rarity IN ('basic', 'intermediate', 'advanced', 'epic')),
  borrower_code TEXT NULL,
  borrower_name TEXT NULL,
  borrowed_until TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Bảng Đột Kích Boss Riêng Của Bang (Guild Raid Bosses - Đợt 15)
CREATE TABLE IF NOT EXISTS public.guild_raid_bosses (
  guild_id UUID NOT NULL REFERENCES public.study_guilds(id) ON DELETE CASCADE,
  week_key TEXT NOT NULL,
  boss_name TEXT NOT NULL,
  max_hp INT NOT NULL DEFAULT 80000 CHECK (max_hp > 0),
  current_hp INT NOT NULL DEFAULT 80000 CHECK (current_hp >= 0),
  contributors JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (guild_id, week_key)
);

-- 13. Bảng Cốt Truyện Cộng Đồng (Community Stories - Đợt 15)
CREATE TABLE IF NOT EXISTS public.community_stories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_code TEXT NOT NULL,
  author_name TEXT NOT NULL,
  title_vi TEXT NOT NULL CHECK (char_length(title_vi) BETWEEN 4 AND 60),
  cefr_level TEXT NOT NULL CHECK (cefr_level IN ('A1-A2', 'A2-B1', 'B1-B2')),
  frames JSONB NOT NULL DEFAULT '[]'::jsonb,
  boss_name TEXT NOT NULL,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  likes_count INT NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  plays_count INT NOT NULL DEFAULT 0 CHECK (plays_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_guild_vault_items_guild ON public.guild_vault_items (guild_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_guild_vault_items_borrower ON public.guild_vault_items (guild_id, borrower_code, borrowed_until);
CREATE INDEX IF NOT EXISTS idx_guild_raid_bosses_week ON public.guild_raid_bosses (guild_id, week_key);
CREATE INDEX IF NOT EXISTS idx_community_stories_likes ON public.community_stories (likes_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_stories_recent ON public.community_stories (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_community_stories_cefr ON public.community_stories (cefr_level, likes_count DESC);

-- 14. Bảng Từ Vựng Bắt Từ Web qua Chrome Extension (Captured Words - Đợt 30)
CREATE TABLE IF NOT EXISTS public.captured_words (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_code TEXT NOT NULL,
  word TEXT NOT NULL,
  context_sentence TEXT,
  source_url TEXT,
  source_title TEXT,
  meaning_hint TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'mastered')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_captured_words_sync_status
  ON public.captured_words (sync_code, status, created_at DESC);

-- 15. Bảng Phiên Đấu Trường Lớp Học & Bài Nộp Học Viên (Classroom Arena - Đợt 31)
CREATE TABLE IF NOT EXISTS public.classroom_sessions (
  room_code TEXT PRIMARY KEY,
  host_token TEXT NOT NULL,
  title TEXT NOT NULL,
  boss_name TEXT NOT NULL,
  boss_archetype TEXT NOT NULL,
  boss_max_hp INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'active', 'finished')),
  current_question_index INTEGER NOT NULL DEFAULT 0,
  question_started_at TIMESTAMPTZ,
  questions JSONB NOT NULL,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.classroom_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code TEXT NOT NULL REFERENCES public.classroom_sessions(room_code) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  knight_class TEXT NOT NULL DEFAULT 'duelist',
  question_index INTEGER NOT NULL,
  chosen_index INTEGER NOT NULL,
  is_correct BOOLEAN NOT NULL,
  damage_dealt INTEGER NOT NULL DEFAULT 0,
  response_ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_classroom_submissions_room_student_question UNIQUE (room_code, student_id, question_index)
);

CREATE INDEX IF NOT EXISTS idx_classroom_submissions_room_question
  ON public.classroom_submissions (room_code, question_index);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.hero_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guilds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pvp_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_dungeon_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tower_leaderboard ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pvp_ghosts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_dungeons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.global_raid_boss ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.captured_words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classroom_submissions ENABLE ROW LEVEL SECURITY;

-- Policy cho phép đọc bảng xếp hạng công khai và cập nhật bản ghi hợp lệ
CREATE POLICY "Public read leaderboard" ON public.hero_saves FOR SELECT USING (true);
CREATE POLICY "Upsert own save" ON public.hero_saves FOR INSERT WITH CHECK (length(hero_id) >= 4);
CREATE POLICY "Update own save" ON public.hero_saves FOR UPDATE USING (length(hero_id) >= 4);
CREATE POLICY "Public read daily dungeon runs" ON public.daily_dungeon_runs FOR SELECT USING (true);
CREATE POLICY "Public read tower leaderboard" ON public.tower_leaderboard FOR SELECT USING (true);
CREATE POLICY "Public read pvp ghosts" ON public.pvp_ghosts FOR SELECT USING (true);
CREATE POLICY "Public read community dungeons" ON public.community_dungeons FOR SELECT USING (true);
CREATE POLICY "Public read global raid boss" ON public.global_raid_boss FOR SELECT USING (true);
DROP POLICY IF EXISTS "Public read captured words" ON public.captured_words;
CREATE POLICY "Public read captured words" ON public.captured_words FOR SELECT USING (true);
DROP POLICY IF EXISTS "Insert valid captured words" ON public.captured_words;
CREATE POLICY "Insert valid captured words" ON public.captured_words FOR INSERT WITH CHECK (char_length(sync_code) = 6 AND char_length(trim(word)) BETWEEN 1 AND 80);
DROP POLICY IF EXISTS "Update own captured words" ON public.captured_words;
CREATE POLICY "Update own captured words" ON public.captured_words FOR UPDATE USING (char_length(sync_code) = 6) WITH CHECK (status IN ('pending', 'mastered'));
DROP POLICY IF EXISTS "Public read classroom submissions" ON public.classroom_submissions;
CREATE POLICY "Public read classroom submissions" ON public.classroom_submissions FOR SELECT USING (true);

-- ============================================================================
-- STORED FUNCTION (RPC): Cộng điểm XP tuần cho Bang hội an toàn (Atomic Update)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.increment_guild_weekly_xp(
  p_guild_code TEXT,
  p_hero_id TEXT,
  p_xp_delta INT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$ BEGIN IF p_xp_delta <= 0 OR p_xp_delta > 5000 THEN RAISE EXCEPTION 'Giá trị XP cộng thêm không hợp lệ: \%', p_xp_delta; END IF;    UPDATE public.guild_members SET weekly_xp_contributed = weekly_xp_contributed + p_xp_delta WHERE guild_code = p_guild_code AND hero_id = p_hero_id;    IF FOUND THEN UPDATE public.guilds SET weekly_xp = weekly_xp + p_xp_delta WHERE code = p_guild_code; END IF; END; $$;

-- ============================================================================
-- CÁC TRUY VẤN SQL KIỂM TRA TOÀN VẸN DỮ LIỆU (QA & AUDIT QUERIES)
-- ============================================================================
-- Kiểm tra đối chiếu tổng XP của Bang hội có khớp với tổng đóng góp của từng thành viên không
SELECT
  g.code,
  g.name,
  g.weekly_xp AS guild_total_xp,
  COALESCE(SUM(m.weekly_xp_contributed), 0) AS members_sum_xp,
  (g.weekly_xp - COALESCE(SUM(m.weekly_xp_contributed), 0)) AS discrepancy
FROM public.guilds g
LEFT JOIN public.guild_members m ON g.code = m.guild_code
GROUP BY g.code, g.name, g.weekly_xp;
