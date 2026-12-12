import type {
  ActiveCompanionDispatch,
  CompanionId,
  DispatchRouteId,
  GardenPlotSeed,
  GardenPlotStage,
  GardenSeedMode,
  HeroSaveState,
  ScholarEstateState,
} from '../types/game';
import {
  getCompanionLevel,
  getCompanionPassiveMultiplier,
} from './companionEvolution';
import {
  LEXI_PASS_MAX_XP,
  recordLexiPassProgress,
  syncLexiPassPeriod,
} from './lexiPass';

export const DEFAULT_UNLOCKED_PLOTS = 4;
export const MAX_GARDEN_PLOTS = 6;
export const DEFAULT_STARTER_ARCANE_DEW = 2;
export const MAX_BATTLE_ARCANE_DEW = 20;

/** Chi phí mở ô đất theo 0-based index (ô 5 = index 4 giá 200V, ô 6 = index 5 giá 400V) */
export const PLOT_UNLOCK_COSTS: Record<number, number> = {
  4: 200,
  5: 400,
};

export const SEED_DURATION_MS: Record<GardenSeedMode, number> = {
  quick: 15 * 60 * 1000, // 15 phút
  deep: 60 * 60 * 1000, // 60 phút (+35% thưởng)
};

export const HARVEST_RETRY_DELAY_MS = 5 * 60 * 1000; // 5 phút
export const DEEP_SEED_BONUS_MULTIPLIER = 1.35;
export const CURSED_SEED_BONUS_MULTIPLIER = 1.5;

export const BASE_HARVEST_GOLD = 40;
export const BASE_HARVEST_SHARDS = 2;
export const BASE_HARVEST_PASS_XP = 25;

export interface GardenWordCandidate {
  word: string;
  meaningVi: string;
  phonetic?: string;
  exampleEn?: string;
  isCursedSource: boolean;
  cursedWordId?: string;
  sourceType: 'cursed' | 'lexicon' | 'cefr';
  cefrTag?: string;
}

export interface DispatchRouteDefinition {
  id: DispatchRouteId;
  nameVi: string;
  subtitleVi: string;
  icon: string;
  accentColor: string;
  durationMs: number;
  durationLabelVi: string;
  baseGold: number;
  baseRuneShards: number;
  baseArcaneDew: number;
  baseSummonTickets: number;
}

export const DISPATCH_ROUTES: readonly DispatchRouteDefinition[] = [
  {
    id: 'ink_woods',
    nameVi: 'Rừng Mực Cổ Ngữ',
    subtitleVi: 'Trinh sát nhanh thu thập thảo dược Sương Cổ Ngữ & Vàng.',
    icon: '🌲',
    accentColor: '#34d399',
    durationMs: 30 * 60 * 1000, // 30 phút
    durationLabelVi: '30 phút',
    baseGold: 45,
    baseRuneShards: 2,
    baseArcaneDew: 1,
    baseSummonTickets: 0,
  },
  {
    id: 'clockwork_vault',
    nameVi: 'Kho Báu Đồng Hồ',
    subtitleVi: 'Khai phá hầm bánh răng cổ tìm Mảnh Cổ Ngữ & Vàng lớn.',
    icon: '⚙️',
    accentColor: '#fbbf24',
    durationMs: 2 * 60 * 60 * 1000, // 2 giờ
    durationLabelVi: '2 giờ',
    baseGold: 110,
    baseRuneShards: 4,
    baseArcaneDew: 2,
    baseSummonTickets: 0,
  },
  {
    id: 'obsidian_ruins',
    nameVi: 'Di Tích Hắc Diện',
    subtitleVi: 'Viễn chinh sâu mang về Cuộn Triệu Hồi, Sương & kho báu lớn.',
    icon: '🏰',
    accentColor: '#c084fc',
    durationMs: 6 * 60 * 60 * 1000, // 6 giờ
    durationLabelVi: '6 giờ',
    baseGold: 240,
    baseRuneShards: 8,
    baseArcaneDew: 3,
    baseSummonTickets: 1,
  },
] as const;

export const DISPATCH_ROUTES_BY_ID: Record<
  DispatchRouteId,
  DispatchRouteDefinition
> = {
  ink_woods: DISPATCH_ROUTES[0],
  clockwork_vault: DISPATCH_ROUTES[1],
  obsidian_ruins: DISPATCH_ROUTES[2],
};

/** Bộ từ mẫu CEFR A2–B2 dự phòng khi người chơi chưa có đủ từ trong Sổ Từ Vựng */
export const CEFR_GARDEN_SAMPLE_WORDS: readonly Omit<
  GardenWordCandidate,
  'isCursedSource' | 'sourceType'
>[] = [
  {
    word: 'resilient',
    meaningVi: 'kiên cường, mau phục hồi',
    phonetic: '/rɪˈzɪl.jənt/',
    exampleEn: 'Resilient learners treat mistakes as stepping stones.',
    cefrTag: 'B2',
  },
  {
    word: 'negotiate',
    meaningVi: 'đàm phán, thương lượng',
    phonetic: '/nəˈɡəʊ.ʃi.eɪt/',
    exampleEn: 'We need to negotiate a fair deadline with the client.',
    cefrTag: 'B1',
  },
  {
    word: 'implement',
    meaningVi: 'triển khai, thực thi',
    phonetic: '/ˈɪm.plɪ.ment/',
    exampleEn: 'The team will implement the new feature next week.',
    cefrTag: 'B2',
  },
  {
    word: 'consistent',
    meaningVi: 'nhất quán, kiên trì đều đặn',
    phonetic: '/kənˈsɪs.tənt/',
    exampleEn: 'Consistent daily practice builds lasting fluency.',
    cefrTag: 'B1',
  },
  {
    word: 'deadline',
    meaningVi: 'hạn chót hoàn thành',
    phonetic: '/ˈded.laɪn/',
    exampleEn: 'Please submit your report before the Friday deadline.',
    cefrTag: 'B1',
  },
  {
    word: 'collaborate',
    meaningVi: 'hợp tác, cộng tác',
    phonetic: '/kəˈlæb.ə.reɪt/',
    exampleEn: 'Engineers and designers collaborate closely on UI polish.',
    cefrTag: 'B2',
  },
  {
    word: 'efficient',
    meaningVi: 'hiệu quả, tối ưu công suất',
    phonetic: '/ɪˈfɪʃ.ənt/',
    exampleEn: 'Spaced repetition is an efficient way to remember words.',
    cefrTag: 'B1',
  },
  {
    word: 'clarify',
    meaningVi: 'làm rõ, giải thích rõ ràng',
    phonetic: '/ˈklær.ɪ.faɪ/',
    exampleEn: 'Could you clarify the main requirement for this task?',
    cefrTag: 'B2',
  },
  {
    word: 'schedule',
    meaningVi: 'lịch trình, sắp xếp thời gian',
    phonetic: '/ˈʃed.juːl/',
    exampleEn: 'Our study schedule includes listening every evening.',
    cefrTag: 'A2',
  },
  {
    word: 'evaluate',
    meaningVi: 'đánh giá, thẩm định',
    phonetic: '/ɪˈvæl.ju.eɪt/',
    exampleEn: 'We should evaluate the test results carefully.',
    cefrTag: 'B2',
  },
  {
    word: 'reliable',
    meaningVi: 'đáng tin cậy, ổn định',
    phonetic: '/rɪˈlaɪ.ə.bəl/',
    exampleEn: 'Always rely on reliable documentation when debugging.',
    cefrTag: 'B1',
  },
  {
    word: 'priority',
    meaningVi: 'sự ưu tiên hàng đầu',
    phonetic: '/praɪˈɒr.ə.ti/',
    exampleEn: 'Fixing critical security bugs is our top priority.',
    cefrTag: 'B1',
  },
  {
    word: 'adaptable',
    meaningVi: 'dễ thích nghi, linh hoạt',
    phonetic: '/əˈdæp.tə.bəl/',
    exampleEn: 'Adaptable professionals thrive in fast-changing teams.',
    cefrTag: 'B2',
  },
  {
    word: 'accomplish',
    meaningVi: 'hoàn thành xuất sắc, đạt được',
    phonetic: '/əˈkʌm.plɪʃ/',
    exampleEn: 'You can accomplish big goals through tiny daily habits.',
    cefrTag: 'B1',
  },
  {
    word: 'feedback',
    meaningVi: 'phản hồi, góp ý cải thiện',
    phonetic: '/ˈfiːd.bæk/',
    exampleEn: 'Constructive feedback helps speakers improve faster.',
    cefrTag: 'B1',
  },
  {
    word: 'strategy',
    meaningVi: 'chiến lược, phương án dài hạn',
    phonetic: '/ˈstræt.ə.dʒi/',
    exampleEn: 'A clear vocabulary strategy saves hours of study time.',
    cefrTag: 'B1',
  },
];

// ============================================================================
// State Creation & Normalization
// ============================================================================

export function createInitialScholarEstateState(): ScholarEstateState {
  return {
    unlockedPlots: DEFAULT_UNLOCKED_PLOTS,
    arcaneDew: DEFAULT_STARTER_ARCANE_DEW,
    plots: {},
    totalHarvests: 0,
    activeDispatches: {},
    totalDispatchesClaimed: 0,
  };
}

export function normalizeScholarEstateState(raw?: unknown): ScholarEstateState {
  const fallback = createInitialScholarEstateState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Partial<ScholarEstateState>;
  const unlockedPlots =
    typeof obj.unlockedPlots === 'number' && Number.isFinite(obj.unlockedPlots)
      ? Math.max(
          DEFAULT_UNLOCKED_PLOTS,
          Math.min(MAX_GARDEN_PLOTS, Math.floor(obj.unlockedPlots))
        )
      : DEFAULT_UNLOCKED_PLOTS;

  const arcaneDew =
    typeof obj.arcaneDew === 'number' && Number.isFinite(obj.arcaneDew)
      ? Math.max(0, Math.floor(obj.arcaneDew))
      : DEFAULT_STARTER_ARCANE_DEW;

  const plots: Record<number, GardenPlotSeed | null> = {};
  if (obj.plots && typeof obj.plots === 'object' && !Array.isArray(obj.plots)) {
    for (const [key, value] of Object.entries(obj.plots)) {
      const idx = Number(key);
      if (!Number.isInteger(idx) || idx < 0 || idx >= MAX_GARDEN_PLOTS) continue;
      if (
        value &&
        typeof value === 'object' &&
        typeof value.word === 'string' &&
        typeof value.meaningVi === 'string' &&
        typeof value.plantedAt === 'number' &&
        typeof value.readyAt === 'number'
      ) {
        plots[idx] = {
          plotIndex: idx,
          word: value.word,
          meaningVi: value.meaningVi,
          phonetic: typeof value.phonetic === 'string' ? value.phonetic : undefined,
          exampleEn: typeof value.exampleEn === 'string' ? value.exampleEn : undefined,
          mode: value.mode === 'deep' ? 'deep' : 'quick',
          plantedAt: value.plantedAt,
          readyAt: value.readyAt,
          isCursedSource: Boolean(value.isCursedSource),
          cursedWordId:
            typeof value.cursedWordId === 'string' ? value.cursedWordId : undefined,
        };
      }
    }
  }

  const activeDispatches: Record<string, ActiveCompanionDispatch> = {};
  if (
    obj.activeDispatches &&
    typeof obj.activeDispatches === 'object' &&
    !Array.isArray(obj.activeDispatches)
  ) {
    for (const [compId, value] of Object.entries(obj.activeDispatches)) {
      if (
        value &&
        typeof value === 'object' &&
        typeof value.companionId === 'string' &&
        typeof value.routeId === 'string' &&
        value.routeId in DISPATCH_ROUTES_BY_ID &&
        typeof value.startedAt === 'number' &&
        typeof value.endsAt === 'number'
      ) {
        activeDispatches[compId] = {
          companionId: value.companionId as CompanionId,
          routeId: value.routeId as DispatchRouteId,
          startedAt: value.startedAt,
          endsAt: value.endsAt,
        };
      }
    }
  }

  return {
    unlockedPlots,
    arcaneDew,
    plots,
    totalHarvests:
      typeof obj.totalHarvests === 'number' && Number.isFinite(obj.totalHarvests)
        ? Math.max(0, Math.floor(obj.totalHarvests))
        : 0,
    activeDispatches,
    totalDispatchesClaimed:
      typeof obj.totalDispatchesClaimed === 'number' &&
      Number.isFinite(obj.totalDispatchesClaimed)
        ? Math.max(0, Math.floor(obj.totalDispatchesClaimed))
        : 0,
  };
}

function getEstate(hero: HeroSaveState): ScholarEstateState {
  return hero.scholarEstate
    ? normalizeScholarEstateState(hero.scholarEstate)
    : createInitialScholarEstateState();
}

// ============================================================================
// SRS Garden Engine
// ============================================================================

export function getPlotUnlockCost(plotIndex: number): number | null {
  return PLOT_UNLOCK_COSTS[plotIndex] ?? null;
}

export function unlockGardenPlot(
  hero: HeroSaveState,
  plotIndex: number
): {
  ok: boolean;
  error?: string;
  costGold?: number;
  nextState: HeroSaveState;
} {
  const estate = getEstate(hero);
  if (plotIndex < DEFAULT_UNLOCKED_PLOTS || plotIndex >= MAX_GARDEN_PLOTS) {
    return { ok: false, error: 'Ô đất này không cần mở khóa thêm.', nextState: hero };
  }
  if (plotIndex < estate.unlockedPlots) {
    return { ok: false, error: 'Ô đất này đã được mở khóa rồi.', nextState: hero };
  }
  if (plotIndex > estate.unlockedPlots) {
    return {
      ok: false,
      error: `Hãy mở khóa Ô đất số ${estate.unlockedPlots + 1} trước.`,
      nextState: hero,
    };
  }

  const costGold = PLOT_UNLOCK_COSTS[plotIndex];
  if (typeof costGold !== 'number') {
    return { ok: false, error: 'Không tìm thấy giá mở khóa ô đất.', nextState: hero };
  }
  if (hero.gold < costGold) {
    return {
      ok: false,
      error: `Không đủ Vàng (cần ${costGold} Vàng, thiếu ${costGold - hero.gold} Vàng).`,
      costGold,
      nextState: hero,
    };
  }

  return {
    ok: true,
    costGold,
    nextState: {
      ...hero,
      gold: hero.gold - costGold,
      scholarEstate: {
        ...estate,
        unlockedPlots: estate.unlockedPlots + 1,
      },
    },
  };
}

export interface PlantSeedInput {
  word: string;
  meaningVi: string;
  phonetic?: string;
  exampleEn?: string;
  isCursedSource?: boolean;
  cursedWordId?: string;
}

export function plantWordSeed(
  hero: HeroSaveState,
  plotIndex: number,
  wordEntry: PlantSeedInput,
  mode: GardenSeedMode = 'quick',
  nowMs: number = Date.now()
): {
  ok: boolean;
  error?: string;
  seed?: GardenPlotSeed;
  nextState: HeroSaveState;
} {
  const estate = getEstate(hero);
  if (
    !Number.isInteger(plotIndex) ||
    plotIndex < 0 ||
    plotIndex >= MAX_GARDEN_PLOTS
  ) {
    return { ok: false, error: 'Vị trí ô đất không hợp lệ.', nextState: hero };
  }
  if (plotIndex >= estate.unlockedPlots) {
    return {
      ok: false,
      error: `Ô đất số ${plotIndex + 1} đang bị khóa.`,
      nextState: hero,
    };
  }
  if (estate.plots[plotIndex]) {
    return {
      ok: false,
      error: 'Ô đất này đang có hạt giống phát triển.',
      nextState: hero,
    };
  }

  const cleanWord = wordEntry.word?.trim();
  const cleanMeaning = wordEntry.meaningVi?.trim();
  if (!cleanWord || !cleanMeaning) {
    return { ok: false, error: 'Từ vựng gieo hạt không hợp lệ.', nextState: hero };
  }

  const durationMs = SEED_DURATION_MS[mode] ?? SEED_DURATION_MS.quick;
  const seed: GardenPlotSeed = {
    plotIndex,
    word: cleanWord,
    meaningVi: cleanMeaning,
    phonetic: wordEntry.phonetic?.trim() || undefined,
    exampleEn: wordEntry.exampleEn?.trim() || undefined,
    mode,
    plantedAt: nowMs,
    readyAt: nowMs + durationMs,
    isCursedSource: Boolean(wordEntry.isCursedSource),
    cursedWordId: wordEntry.cursedWordId,
  };

  return {
    ok: true,
    seed,
    nextState: {
      ...hero,
      scholarEstate: {
        ...estate,
        plots: {
          ...estate.plots,
          [plotIndex]: seed,
        },
      },
    },
  };
}

export function getPlotStage(
  plot: GardenPlotSeed,
  nowMs: number = Date.now()
): GardenPlotStage {
  if (nowMs >= plot.readyAt) return 'bloom';
  const totalMs = Math.max(1, plot.readyAt - plot.plantedAt);
  const elapsedMs = Math.max(0, nowMs - plot.plantedAt);
  return elapsedMs / totalMs >= 0.5 ? 'sprout' : 'seed';
}

export function getPlotGrowthPercent(
  plot: GardenPlotSeed,
  nowMs: number = Date.now()
): number {
  if (nowMs >= plot.readyAt) return 100;
  const totalMs = Math.max(1, plot.readyAt - plot.plantedAt);
  const elapsedMs = Math.max(0, nowMs - plot.plantedAt);
  return Math.max(0, Math.min(99, Math.round((elapsedMs / totalMs) * 100)));
}

export function acceleratePlotWithDew(
  hero: HeroSaveState,
  plotIndex: number,
  nowMs: number = Date.now()
): {
  ok: boolean;
  error?: string;
  nextState: HeroSaveState;
} {
  const estate = getEstate(hero);
  const plot = estate.plots[plotIndex];
  if (!plot) {
    return { ok: false, error: 'Ô đất này đang trống.', nextState: hero };
  }
  if (getPlotStage(plot, nowMs) === 'bloom') {
    return { ok: false, error: 'Hạt giống đã nở hoa sẵn sàng thu hoạch!', nextState: hero };
  }
  if (estate.arcaneDew < 1) {
    return {
      ok: false,
      error: 'Bạn đã hết Sương Cổ Ngữ! Thắng Chiến dịch, Mê Cung hoặc Daily Dungeon để nhận thêm.',
      nextState: hero,
    };
  }

  return {
    ok: true,
    nextState: {
      ...hero,
      scholarEstate: {
        ...estate,
        arcaneDew: estate.arcaneDew - 1,
        plots: {
          ...estate.plots,
          [plotIndex]: {
            ...plot,
            readyAt: nowMs,
          },
        },
      },
    },
  };
}

export interface HarvestRewards {
  gold: number;
  runeShards: number;
  passXp: number;
  purifiedCursed: boolean;
}

export function calculateHarvestRewards(plot: GardenPlotSeed): {
  gold: number;
  runeShards: number;
  passXp: number;
} {
  const modeMult = plot.mode === 'deep' ? DEEP_SEED_BONUS_MULTIPLIER : 1.0;
  const cursedMult = plot.isCursedSource ? CURSED_SEED_BONUS_MULTIPLIER : 1.0;
  return {
    gold: Math.round(BASE_HARVEST_GOLD * modeMult * cursedMult),
    runeShards: Math.round(BASE_HARVEST_SHARDS * modeMult * cursedMult),
    passXp: Math.round(BASE_HARVEST_PASS_XP * modeMult * cursedMult),
  };
}

export function resolveGardenHarvest(
  hero: HeroSaveState,
  plotIndex: number,
  isCorrect: boolean,
  nowMs: number = Date.now()
): {
  ok: boolean;
  error?: string;
  harvested: boolean;
  rewards?: HarvestRewards;
  retryReadyAt?: number;
  nextState: HeroSaveState;
} {
  const estate = getEstate(hero);
  const plot = estate.plots[plotIndex];
  if (!plot) {
    return {
      ok: false,
      error: 'Ô đất này đang trống.',
      harvested: false,
      nextState: hero,
    };
  }
  if (getPlotStage(plot, nowMs) !== 'bloom') {
    return {
      ok: false,
      error: 'Hạt giống chưa chín nở hoa để thu hoạch.',
      harvested: false,
      nextState: hero,
    };
  }

  if (!isCorrect) {
    const retryReadyAt = nowMs + HARVEST_RETRY_DELAY_MS;
    return {
      ok: true,
      harvested: false,
      retryReadyAt,
      nextState: {
        ...hero,
        scholarEstate: {
          ...estate,
          plots: {
            ...estate.plots,
            [plotIndex]: {
              ...plot,
              plantedAt: nowMs,
              readyAt: retryReadyAt,
            },
          },
        },
      },
    };
  }

  const baseReward = calculateHarvestRewards(plot);
  const wordLower = plot.word.trim().toLowerCase();

  let nextCursedQueue = hero.cursedQueue;
  let purifiedCursed = false;
  if (plot.isCursedSource) {
    const safeCursedQueue = Array.isArray(hero?.cursedQueue) ? hero.cursedQueue : [];
    const filtered = safeCursedQueue.filter((c) => {
      if (!c) return false;
      if (plot.cursedWordId && c.id === plot.cursedWordId) return false;
      return c.word.trim().toLowerCase() !== wordLower;
    });
    if (filtered.length < safeCursedQueue.length) {
      nextCursedQueue = filtered;
      purifiedCursed = true;
    }
  }

  const nowDate = new Date(nowMs);
  const syncedPass = syncLexiPassPeriod(hero.lexiPass, nowDate);
  const nextPlots = { ...estate.plots };
  delete nextPlots[plotIndex];

  const heroBeforeQuest: HeroSaveState = {
    ...hero,
    gold: hero.gold + baseReward.gold,
    runeShards: hero.runeShards + baseReward.runeShards,
    cursedQueue: nextCursedQueue,
    telemetry: purifiedCursed
      ? {
          ...hero.telemetry,
          purifiedCount: hero.telemetry.purifiedCount + 1,
        }
      : hero.telemetry,
    scholarEstate: {
      ...estate,
      plots: nextPlots,
      totalHarvests: estate.totalHarvests + 1,
    },
    lexiPass: {
      ...syncedPass,
      xp: Math.min(LEXI_PASS_MAX_XP, syncedPass.xp + baseReward.passXp),
    },
  };

  const nextState = recordLexiPassProgress(
    heroBeforeQuest,
    'garden_harvest',
    1,
    nowDate
  );

  return {
    ok: true,
    harvested: true,
    rewards: {
      ...baseReward,
      purifiedCursed,
    },
    nextState,
  };
}

/** Danh sách hạt giống đề xuất: ưu tiên Từ Bị Nguyền (1.5x), sau đó Sổ Từ Vựng, cuối cùng Bộ Mẫu CEFR */
export function getGardenSeedCandidates(
  hero: HeroSaveState
): GardenWordCandidate[] {
  const estate = getEstate(hero);
  const plantedWords = new Set(
    Object.values(estate.plots)
      .filter((p): p is GardenPlotSeed => Boolean(p))
      .map((p) => p.word.trim().toLowerCase())
  );

  const seen = new Set<string>();
  const list: GardenWordCandidate[] = [];

  for (const cursed of hero.cursedQueue ?? []) {
    const key = cursed.word.trim().toLowerCase();
    if (!key || seen.has(key) || plantedWords.has(key)) continue;
    seen.add(key);
    list.push({
      word: cursed.word,
      meaningVi: cursed.meaningVi,
      phonetic: cursed.challenge?.focusPhonetic,
      exampleEn: cursed.challenge?.exampleEn,
      isCursedSource: true,
      cursedWordId: cursed.id,
      sourceType: 'cursed',
    });
  }

  const lexiconEntries = Object.values(hero.lexicon ?? {}).sort(
    (a, b) => (b.wrongCount - a.wrongCount) || (a.lastSeenAt - b.lastSeenAt)
  );
  for (const lex of lexiconEntries) {
    const key = lex.word.trim().toLowerCase();
    if (!key || seen.has(key) || plantedWords.has(key)) continue;
    seen.add(key);
    list.push({
      word: lex.word,
      meaningVi: lex.meaningVi,
      phonetic: lex.phonetic,
      exampleEn: lex.exampleEn,
      isCursedSource: false,
      sourceType: 'lexicon',
    });
  }

  for (const sample of CEFR_GARDEN_SAMPLE_WORDS) {
    const key = sample.word.trim().toLowerCase();
    if (!key || seen.has(key) || plantedWords.has(key)) continue;
    seen.add(key);
    list.push({
      ...sample,
      isCursedSource: false,
      sourceType: 'cefr',
    });
  }

  return list;
}

export interface GardenHarvestQuiz {
  word: string;
  phonetic?: string;
  exampleEn?: string;
  options: string[];
  correctIndex: number;
}

/** Tạo câu hỏi trắc nghiệm 4 đáp án ngay trong modal khi thu hoạch 1 ô đất chín */
export function buildGardenHarvestQuiz(
  plot: GardenPlotSeed,
  hero: HeroSaveState
): GardenHarvestQuiz {
  const correctMeaning = plot.meaningVi.trim();
  const distractorPool: string[] = [];
  const seenMeanings = new Set<string>([correctMeaning.toLowerCase()]);

  for (const lex of Object.values(hero.lexicon ?? {})) {
    const m = lex.meaningVi?.trim();
    if (m && !seenMeanings.has(m.toLowerCase())) {
      seenMeanings.add(m.toLowerCase());
      distractorPool.push(m);
    }
  }
  for (const sample of CEFR_GARDEN_SAMPLE_WORDS) {
    const m = sample.meaningVi.trim();
    if (m && !seenMeanings.has(m.toLowerCase())) {
      seenMeanings.add(m.toLowerCase());
      distractorPool.push(m);
    }
  }

  // Deterministic pseudo-shuffle based on word + plantedAt so options don't jump during re-renders
  const seedBase =
    plot.word.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 0) +
    (plot.plantedAt % 997);
  const pickedDistractors: string[] = [];
  const poolCopy = [...distractorPool];
  let cursor = seedBase;
  while (pickedDistractors.length < 3 && poolCopy.length > 0) {
    cursor = (cursor * 31 + 13) % 100000;
    const idx = cursor % poolCopy.length;
    pickedDistractors.push(poolCopy.splice(idx, 1)[0]);
  }

  const options = [correctMeaning, ...pickedDistractors];
  // Shuffle final 4 options deterministically
  for (let i = options.length - 1; i > 0; i -= 1) {
    cursor = (cursor * 37 + 7) % 100000;
    const j = cursor % (i + 1);
    const tmp = options[i];
    options[i] = options[j];
    options[j] = tmp;
  }

  return {
    word: plot.word,
    phonetic: plot.phonetic,
    exampleEn: plot.exampleEn,
    options,
    correctIndex: options.indexOf(correctMeaning),
  };
}

// ============================================================================
// Companion Dispatch Engine (Đội Thám Hiểm Linh Thú Dự Bị)
// ============================================================================

export function startCompanionDispatch(
  hero: HeroSaveState,
  companionId: CompanionId,
  routeId: DispatchRouteId,
  nowMs: number = Date.now()
): {
  ok: boolean;
  error?: string;
  dispatch?: ActiveCompanionDispatch;
  nextState: HeroSaveState;
} {
  const owned = hero.ownedCompanions ?? [];
  if (!owned.includes(companionId)) {
    return {
      ok: false,
      error: 'Bạn chưa sở hữu Linh Thú này để cử đi thám hiểm.',
      nextState: hero,
    };
  }
  if (hero.equippedCompanion === companionId) {
    return {
      ok: false,
      error:
        'Linh Thú đang xuất trận không thể đi thám hiểm. Hãy đổi Linh Thú ở Đài Triệu Hồi trước!',
      nextState: hero,
    };
  }

  const route = DISPATCH_ROUTES_BY_ID[routeId];
  if (!route) {
    return {
      ok: false,
      error: 'Tuyến thám hiểm không hợp lệ.',
      nextState: hero,
    };
  }

  const estate = getEstate(hero);
  if (estate.activeDispatches[companionId]) {
    return {
      ok: false,
      error: 'Linh Thú này đang bận thám hiểm ở tuyến khác.',
      nextState: hero,
    };
  }

  const dispatch: ActiveCompanionDispatch = {
    companionId,
    routeId,
    startedAt: nowMs,
    endsAt: nowMs + route.durationMs,
  };

  return {
    ok: true,
    dispatch,
    nextState: {
      ...hero,
      scholarEstate: {
        ...estate,
        activeDispatches: {
          ...estate.activeDispatches,
          [companionId]: dispatch,
        },
      },
    },
  };
}

export interface DispatchRewardSummary {
  companionLevel: number;
  multiplier: number;
  gold: number;
  runeShards: number;
  arcaneDew: number;
  summonTickets: number;
}

export function previewCompanionDispatchRewards(
  hero: HeroSaveState,
  companionId: CompanionId,
  routeId: DispatchRouteId
): DispatchRewardSummary {
  const route = DISPATCH_ROUTES_BY_ID[routeId];
  const companionLevel = Math.max(1, getCompanionLevel(hero, companionId));
  const multiplier = getCompanionPassiveMultiplier(companionLevel);
  return {
    companionLevel,
    multiplier,
    gold: Math.round(route.baseGold * multiplier),
    runeShards: Math.round(route.baseRuneShards * multiplier),
    arcaneDew: Math.round(route.baseArcaneDew * multiplier),
    summonTickets: route.baseSummonTickets,
  };
}

export function claimCompanionDispatch(
  hero: HeroSaveState,
  companionId: CompanionId,
  nowMs: number = Date.now()
): {
  ok: boolean;
  error?: string;
  rewards?: DispatchRewardSummary;
  nextState: HeroSaveState;
} {
  const estate = getEstate(hero);
  const dispatch = estate.activeDispatches[companionId];
  if (!dispatch) {
    return {
      ok: false,
      error: 'Linh Thú này hiện không có chuyến thám hiểm nào.',
      nextState: hero,
    };
  }
  if (nowMs < dispatch.endsAt) {
    return {
      ok: false,
      error: 'Chuyến thám hiểm chưa hoàn tất.',
      nextState: hero,
    };
  }

  const rewards = previewCompanionDispatchRewards(
    hero,
    companionId,
    dispatch.routeId
  );

  const nextActiveDispatches = { ...estate.activeDispatches };
  delete nextActiveDispatches[companionId];

  return {
    ok: true,
    rewards,
    nextState: {
      ...hero,
      gold: hero.gold + rewards.gold,
      runeShards: hero.runeShards + rewards.runeShards,
      summonTickets: (hero.summonTickets ?? 0) + rewards.summonTickets,
      scholarEstate: {
        ...estate,
        arcaneDew: estate.arcaneDew + rewards.arcaneDew,
        activeDispatches: nextActiveDispatches,
        totalDispatchesClaimed: estate.totalDispatchesClaimed + 1,
      },
    },
  };
}

/**
 * Tự động tặng +1 Sương Cổ Ngữ khi thắng Chiến dịch / Mê Cung / Daily Dungeon
 * (tối đa tích trữ từ chiến trận là 20, không cắt giảm nếu người chơi đã nhận thưởng vượt quá 20).
 */
export function grantBattleArcaneDew(
  hero: HeroSaveState,
  amount = 1
): HeroSaveState {
  const safeAdd = Math.max(0, Math.floor(amount));
  if (safeAdd <= 0) return hero;
  const estate = getEstate(hero);
  if (estate.arcaneDew >= MAX_BATTLE_ARCANE_DEW) {
    return hero;
  }
  const nextDew = Math.min(MAX_BATTLE_ARCANE_DEW, estate.arcaneDew + safeAdd);
  if (nextDew === estate.arcaneDew) return hero;
  return {
    ...hero,
    scholarEstate: {
      ...estate,
      arcaneDew: nextDew,
    },
  };
}

export function countScholarEstateAlerts(
  hero: HeroSaveState,
  nowMs: number = Date.now()
): {
  readyPlots: number;
  readyDispatches: number;
  total: number;
} {
  const estate = getEstate(hero);
  let readyPlots = 0;
  for (const plot of Object.values(estate.plots)) {
    if (plot && getPlotStage(plot, nowMs) === 'bloom') {
      readyPlots += 1;
    }
  }

  let readyDispatches = 0;
  for (const dispatch of Object.values(estate.activeDispatches)) {
    if (dispatch && nowMs >= dispatch.endsAt) {
      readyDispatches += 1;
    }
  }

  return {
    readyPlots,
    readyDispatches,
    total: readyPlots + readyDispatches,
  };
}

export function formatRemainingDurationVi(remainingMs: number): string {
  const clamped = Math.max(0, remainingMs);
  if (clamped <= 0) return 'Sẵn sàng!';
  const totalSeconds = Math.ceil(clamped / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}g ${String(minutes).padStart(2, '0')}p`;
  }
  return `${minutes}p ${String(seconds).padStart(2, '0')}s`;
}
