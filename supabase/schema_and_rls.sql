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

-- Index tối ưu truy vấn Bảng xếp hạng Tháp Vô Tận, Hầm Ngục Ngày & Bang hội
CREATE INDEX IF NOT EXISTS idx_hero_saves_tower_best ON public.hero_saves (tower_best_floor DESC, level DESC);
CREATE INDEX IF NOT EXISTS idx_guilds_weekly_xp ON public.guilds (weekly_xp DESC);
CREATE INDEX IF NOT EXISTS idx_daily_dungeon_runs_rank ON public.daily_dungeon_runs (run_date, score DESC, clear_time_ms ASC);
CREATE INDEX IF NOT EXISTS idx_tower_leaderboard_week_rank ON public.tower_leaderboard (week_key, highest_floor DESC, updated_at ASC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.hero_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guilds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guild_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pvp_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_dungeon_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tower_leaderboard ENABLE ROW LEVEL SECURITY;

-- Policy cho phép đọc bảng xếp hạng công khai và cập nhật bản ghi hợp lệ
CREATE POLICY "Public read leaderboard" ON public.hero_saves FOR SELECT USING (true);
CREATE POLICY "Upsert own save" ON public.hero_saves FOR INSERT WITH CHECK (length(hero_id) >= 4);
CREATE POLICY "Update own save" ON public.hero_saves FOR UPDATE USING (length(hero_id) >= 4);
CREATE POLICY "Public read daily dungeon runs" ON public.daily_dungeon_runs FOR SELECT USING (true);
CREATE POLICY "Public read tower leaderboard" ON public.tower_leaderboard FOR SELECT USING (true);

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
