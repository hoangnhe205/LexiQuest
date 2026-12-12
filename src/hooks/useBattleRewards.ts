import type { Dispatch, SetStateAction } from 'react';
import type { BattleCompletionPayload } from '../components/BattleArena';
import {
  getUnlockedSecretCutscenes,
  pickNextDiaryDrop,
  type LoreDiaryEntry,
} from '../data/loreDiaries';
import type { GemItem } from '../types/forge';
import type { CutsceneId, HeroSaveState } from '../types/game';
import {
  getOrCreateCommunitySyncCode,
  getSavedPlayerName,
  submitWorldBossDamage,
} from '../utils/community';
import {
  buildLoadoutSnapshot,
  getEffectivePlayerName,
  getOrCreatePlayerId,
  submitDailyDungeonScore,
  submitWeeklyTowerRecord,
} from '../utils/dailyDungeonClient';
import { ensureForgeFields, rollBattleGemDrop } from '../utils/forgeSystem';
import { recordGoalTrackActivity } from '../utils/goalTrack';
import {
  normalizeLearningTelemetry,
  recordDailyLearningActivity,
  recordLearningActivity,
} from '../utils/learningAnalytics';
import { grantLexiPassXp, recordLexiPassProgress } from '../utils/lexiPass';
import { grantBattleArcaneDew } from '../utils/scholarEstate';
import { contributeGuildXp } from '../utils/social';
import { apiUrl } from '../utils/apiConfig';
import { playLevelUp } from '../utils/sfx8bit';
import { computeHeroStats } from '../utils/stats';

export interface BattleGemDropResult {
  gem: GemItem;
  labelVi: string;
}

export interface BattleDiaryDropResult {
  diary: LoreDiaryEntry;
  unlockedSecretCutsceneId: CutsceneId | null;
}

/**
 * Pure state transition helper: cập nhật XP/level, trang bị rớt, ngọc, mảnh nhật ký,
 * lexicon, cursedQueue, telemetry, Biển Vô Tự và tiến độ Tháp Vô Tận sau trận đấu.
 */
export function applyBattleRewardsToHero(
  prev: HeroSaveState,
  payload: BattleCompletionPayload,
  gemDrop: BattleGemDropResult | null
): {
  nextHero: HeroSaveState;
  leveledUp: boolean;
  summonTicketGained: number;
  summonTicketReasonVi: string | null;
  diaryDrop: BattleDiaryDropResult | null;
} {
  const isTowerBattle = payload.encounter.id.startsWith('tower_floor_');
  const isBossRushBattle = payload.encounter.id.startsWith('boss_rush_');
  const isLabyrinthBattle = payload.encounter.id.startsWith('labyrinth_');
  const isWorldBossBattle = payload.encounter.id.startsWith('world_boss_');
  const isDailyDungeon = payload.encounter.id.startsWith('daily_dungeon_');
  const isDocDungeonBattle = payload.encounter.id.startsWith('doc_dungeon_');
  const isCommunityStoryBattle =
    payload.encounter.id.startsWith('community_story_');
  const communityStoryId = isCommunityStoryBattle
    ? payload.encounter.id.replace('community_story_', '')
    : null;
  const communityStoryAlreadyCleared = Boolean(
    communityStoryId &&
      (prev.clearedCommunityStoryIds ?? []).includes(communityStoryId)
  );
  const dailyRunDate =
    payload.encounter.dailyRunDate ??
    (isDailyDungeon ? payload.encounter.id.replace('daily_dungeon_', '') : undefined);
  const dailyAlreadyRewarded =
    isDailyDungeon &&
    Boolean(dailyRunDate && prev.dailyDungeonState?.lastRewardedDate === dailyRunDate);

  let nextLevel = prev.level;
  let nextXp = prev.xp + payload.xpGained;
  let nextXpToNext = prev.xpToNext;
  let leveledUp = false;

  while (nextXp >= nextXpToNext) {
    nextXp -= nextXpToNext;
    nextLevel += 1;
    nextXpToNext = Math.round(nextXpToNext * 1.35);
    leveledUp = true;
  }

  const nextInventory = [...prev.inventory];
  let extraShardsFromDup = 0;
  if (payload.droppedItem) {
    const exists = nextInventory.some((i) => i.id === payload.droppedItem!.id);
    if (!exists) {
      nextInventory.push(ensureForgeFields({ ...payload.droppedItem }));
    } else {
      extraShardsFromDup = 2;
    }
  }

  const isTutorialBattle = payload.encounter.kind === 'tutorial';

  const nextCleared =
    payload.victory &&
    !isTutorialBattle &&
    !isTowerBattle &&
    !isBossRushBattle &&
    !isLabyrinthBattle &&
    !isWorldBossBattle &&
    !isDailyDungeon &&
    !isCommunityStoryBattle &&
    !payload.encounter.isAiGenerated &&
    payload.encounter.kind !== 'shadow_mimic' &&
    !prev.clearedNodeIds.includes(payload.encounter.id)
      ? [...prev.clearedNodeIds, payload.encounter.id]
      : prev.clearedNodeIds;

  const nextLexicon = { ...prev.lexicon };
  let nextCursed = prev.cursedQueue.filter(
    (c) => !payload.purifiedWordIds.includes(c.id)
  );

  const nextTelemetry = {
    ...prev.telemetry,
    listening: { ...prev.telemetry.listening },
    reading: { ...prev.telemetry.reading },
    writing: { ...prev.telemetry.writing },
    speaking: {
      correct:
        (prev.telemetry.speaking?.correct ?? 0) +
        (payload.speakingDelta?.correct ?? 0),
      total:
        (prev.telemetry.speaking?.total ?? 0) +
        (payload.speakingDelta?.total ?? 0),
    },
    syntaxBreaks:
      (prev.telemetry.syntaxBreaks ?? 0) + (payload.syntaxBreaksDelta ?? 0),
    writingHistory: [...prev.telemetry.writingHistory],
    battlesWon: prev.telemetry.battlesWon + (payload.victory ? 1 : 0),
    purifiedCount: prev.telemetry.purifiedCount + payload.purifiedWordIds.length,
  };

  const now = Date.now();
  const seenTurnWordKeys = new Set<string>();
  let battleCorrectCount = 0;
  let battleWrongCount = 0;
  for (const turn of payload.turnResults) {
    const ch = turn.challenge;
    const wordKey = ch.focusWord.toLowerCase();
    seenTurnWordKeys.add(wordKey);
    if (turn.correct) {
      battleCorrectCount += 1;
    } else {
      battleWrongCount += 1;
    }

    if (ch.skill === 'listening') {
      nextTelemetry.listening.total += 1;
      if (turn.correct) nextTelemetry.listening.correct += 1;
    } else if (ch.skill === 'reading') {
      nextTelemetry.reading.total += 1;
      if (turn.correct) nextTelemetry.reading.correct += 1;
    } else {
      nextTelemetry.writing.total += 1;
      if (turn.correct) nextTelemetry.writing.correct += 1;
      if (turn.writingEval) {
        nextTelemetry.writing.totalScore += turn.writingEval.score;
        nextTelemetry.writingHistory.unshift({
          id: `wlog-${now}-${Math.random()}`,
          monsterNameVi: payload.encounter.nameVi,
          sentence: turn.writtenSentence ?? '',
          correctedSentence: turn.writingEval.correctedSentence,
          score: turn.writingEval.score,
          verdict: turn.writingEval.verdict,
          feedbackVi: turn.writingEval.feedbackVi,
          timestamp: now,
        });
      }
    }

    if (turn.actionType === 'parry') {
      nextTelemetry.parryTotal += 1;
      if (turn.correct) nextTelemetry.parrySuccess += 1;
    } else if (turn.actionType === 'dodge') {
      nextTelemetry.dodgeTotal += 1;
      if (turn.correct) nextTelemetry.dodgeSuccess += 1;
    } else if (turn.actionType === 'heavy_attack' && turn.correct) {
      nextTelemetry.heavyHits += 1;
    }

    if (turn.correct) {
      nextTelemetry.currentStreak += 1;
      if (nextTelemetry.currentStreak > nextTelemetry.bestStreak) {
        nextTelemetry.bestStreak = nextTelemetry.currentStreak;
      }
    } else {
      nextTelemetry.currentStreak = 0;
      if (
        !isTutorialBattle &&
        !nextCursed.some((c) => c.word.toLowerCase() === wordKey) &&
        payload.encounter.kind !== 'shadow_mimic'
      ) {
        nextCursed = [
          ...nextCursed,
          {
            id: `cursed-${wordKey}-${now}`,
            word: ch.focusWord,
            meaningVi: ch.focusMeaningVi,
            chapterId: payload.encounter.chapterId,
            challenge: ch,
            addedAt: now,
          },
        ].slice(-12);
      }
    }

    const existingLex = nextLexicon[wordKey];
    nextLexicon[wordKey] = {
      word: ch.focusWord,
      phonetic: ch.focusPhonetic ?? existingLex?.phonetic ?? '',
      meaningVi: ch.focusMeaningVi,
      exampleEn: ch.exampleEn,
      chapterId: payload.encounter.chapterId,
      monsterSourceVi: payload.encounter.nameVi,
      correctCount: (existingLex?.correctCount ?? 0) + (turn.correct ? 1 : 0),
      wrongCount: (existingLex?.wrongCount ?? 0) + (turn.correct ? 0 : 1),
      lastSeenAt: now,
      srs: existingLex?.srs,
    };
  }

  // Khi thắng Hầm Ngục Tự Tạo AI, bảo đảm toàn bộ từ vựng trong bộ deck đều được nạp vào Sổ Từ Vựng
  let extraDeckWordsStudied = 0;
  if (
    payload.victory &&
    Array.isArray(payload.encounter.customDeckWords) &&
    payload.encounter.customDeckWords.length > 0
  ) {
    for (const deckWord of payload.encounter.customDeckWords) {
      const wordKey = deckWord.word.trim().toLowerCase();
      if (!wordKey || seenTurnWordKeys.has(wordKey)) continue;
      extraDeckWordsStudied += 1;
      const existingLex = nextLexicon[wordKey];
      nextLexicon[wordKey] = {
        word: deckWord.word,
        phonetic: deckWord.ipa || existingLex?.phonetic || '',
        meaningVi: deckWord.meaningVi,
        exampleEn: deckWord.exampleEn,
        chapterId: payload.encounter.chapterId,
        monsterSourceVi: payload.encounter.nameVi,
        correctCount: (existingLex?.correctCount ?? 0) + 1,
        wrongCount: existingLex?.wrongCount ?? 0,
        lastSeenAt: now,
        srs: existingLex?.srs,
      };
    }
  }

  const studiedInBattle = payload.turnResults.length + extraDeckWordsStudied;
  const nextLearningActivity = recordDailyLearningActivity(prev.learningActivity, {
    wordsStudied: Math.max(1, studiedInBattle),
    correctCount: battleCorrectCount + extraDeckWordsStudied,
    wrongCount: battleWrongCount,
    sessionsCount: 1,
  });

  nextTelemetry.writingHistory = nextTelemetry.writingHistory.slice(0, 20);

  const floorNum = payload.encounter.stageNumber ?? 1;

  const goldEarned =
    isDailyDungeon && dailyAlreadyRewarded
      ? 0
      : isCommunityStoryBattle && communityStoryAlreadyCleared
        ? Math.min(20, payload.goldGained)
        : payload.goldGained;
  const shardsEarned =
    isDailyDungeon && dailyAlreadyRewarded
      ? 0
      : isCommunityStoryBattle && communityStoryAlreadyCleared
        ? Math.min(1, payload.shardsGained)
        : payload.shardsGained;

  let nextDailyDungeonState = prev.dailyDungeonState;
  if (isDailyDungeon && payload.victory && dailyRunDate) {
    const prevSameDay = prev.dailyDungeonState?.bestScoreDate === dailyRunDate;
    const prevBestScore = prevSameDay ? (prev.dailyDungeonState?.bestScore ?? -1) : -1;
    const prevBestTime = prevSameDay
      ? (prev.dailyDungeonState?.bestClearTimeMs ?? Number.MAX_SAFE_INTEGER)
      : Number.MAX_SAFE_INTEGER;
    const newScore = payload.dailyDungeonScore ?? 0;
    const newTime = payload.clearTimeMs ?? 0;
    const isBetterDaily =
      newScore > prevBestScore ||
      (newScore === prevBestScore && newTime < prevBestTime);

    nextDailyDungeonState = {
      lastRewardedDate: dailyRunDate,
      bestScoreDate: dailyRunDate,
      bestScore: isBetterDaily ? newScore : prevBestScore,
      bestClearTimeMs: isBetterDaily ? newTime : prevBestTime,
    };
  }

  const isChapterBossFirstClear =
    payload.victory &&
    payload.encounter.kind === 'boss' &&
    !isTutorialBattle &&
    !isTowerBattle &&
    !isBossRushBattle &&
    !isLabyrinthBattle &&
    !isWorldBossBattle &&
    !isDailyDungeon &&
    !isCommunityStoryBattle &&
    !payload.encounter.isAiGenerated &&
    !prev.clearedNodeIds.includes(payload.encounter.id);

  const isDailyDungeonFirstClearToday =
    payload.victory && isDailyDungeon && !dailyAlreadyRewarded;

  const summonTicketGained =
    isChapterBossFirstClear || isDailyDungeonFirstClearToday ? 1 : 0;
  const summonTicketReasonVi = isChapterBossFirstClear
    ? 'Hạ Boss Chương lần đầu'
    : isDailyDungeonFirstClearToday
      ? 'Hoàn thành Hầm Ngục Ngày'
      : null;

  const isCustomAiDungeon =
    payload.encounter.id.startsWith('custom_dungeon_') ||
    Boolean(payload.encounter.isAiGenerated);

  const isMainCampaignBattle =
    !isTutorialBattle &&
    !isTowerBattle &&
    !isBossRushBattle &&
    !isLabyrinthBattle &&
    !isWorldBossBattle &&
    !isDailyDungeon &&
    !isCommunityStoryBattle &&
    !isCustomAiDungeon &&
    payload.encounter.kind !== 'shadow_mimic';

  const prevCollectedDiaryIds = prev.collectedDiaryIds ?? [];
  const prevSeenCutscenes = prev.seenCutscenes ?? [];
  let nextCollectedDiaryIds = prevCollectedDiaryIds;
  let nextSeenCutscenes = prevSeenCutscenes;
  let diaryDrop: BattleDiaryDropResult | null = null;

  if (
    payload.victory &&
    isMainCampaignBattle &&
    (payload.encounter.kind === 'elite' || payload.encounter.kind === 'boss')
  ) {
    const nextDiary = pickNextDiaryDrop(
      payload.encounter.chapterId,
      prevCollectedDiaryIds
    );
    if (nextDiary) {
      nextCollectedDiaryIds = [...prevCollectedDiaryIds, nextDiary.id];
      const prevSecrets = new Set(
        getUnlockedSecretCutscenes(prevCollectedDiaryIds)
      );
      const nextSecrets = getUnlockedSecretCutscenes(nextCollectedDiaryIds);
      const newlyUnlockedSecret =
        nextSecrets.find((id) => !prevSecrets.has(id)) ?? null;

      if (newlyUnlockedSecret && !nextSeenCutscenes.includes(newlyUnlockedSecret)) {
        nextSeenCutscenes = [...nextSeenCutscenes, newlyUnlockedSecret];
      }

      diaryDrop = {
        diary: nextDiary,
        unlockedSecretCutsceneId: newlyUnlockedSecret,
      };
    }
  }

  const nextUnwrittenIslandsCleared =
    payload.victory && isCustomAiDungeon
      ? (prev.unwrittenIslandsCleared ?? 0) + 1
      : (prev.unwrittenIslandsCleared ?? 0);

  const writingTurnsInBattle = payload.turnResults.filter(
    (t) => t.challenge.skill === 'writing'
  ).length;
  const fallbackVoiceTurns = payload.speakingDelta?.total ?? 0;
  const nextGoalTrack = recordGoalTrackActivity(prev.goalTrack, {
    battlesWon: payload.victory ? 1 : 0,
    writingOrVoiceCount: writingTurnsInBattle + fallbackVoiceTurns,
    reviewOrAiDungeonCount: payload.victory && isCustomAiDungeon ? 1 : 0,
  });

  // Đợt 25: Cập nhật Bản Đồ Năng Lực 4 Kỹ Năng theo các câu đã trả lời trong trận
  let nextLearningTelemetry = normalizeLearningTelemetry(
    prev.learningTelemetry,
    prev
  );
  const skillBuckets: Record<'reading' | 'listening' | 'writing', { totalScore: number; count: number }> = {
    reading: { totalScore: 0, count: 0 },
    listening: { totalScore: 0, count: 0 },
    writing: { totalScore: 0, count: 0 },
  };
  for (const turn of payload.turnResults) {
    if (turn.challenge.skill === 'reading') {
      skillBuckets.reading.count += 1;
      skillBuckets.reading.totalScore += turn.correct ? 92 : 35;
    } else if (turn.challenge.skill === 'listening') {
      skillBuckets.listening.count += 1;
      skillBuckets.listening.totalScore += turn.correct ? 92 : 35;
    } else if (turn.challenge.skill === 'writing') {
      skillBuckets.writing.count += 1;
      skillBuckets.writing.totalScore +=
        turn.writingEval?.score ?? (turn.correct ? 88 : 40);
    }
  }
  if (isDocDungeonBattle && skillBuckets.reading.count === 0) {
    skillBuckets.reading.count = 1;
    skillBuckets.reading.totalScore = payload.victory ? 88 : 50;
  }
  for (const sk of ['reading', 'listening', 'writing'] as const) {
    const bucket = skillBuckets[sk];
    if (bucket.count > 0) {
      nextLearningTelemetry = recordLearningActivity(nextLearningTelemetry, {
        skill: sk,
        score: Math.round(bucket.totalScore / bucket.count),
        units: bucket.count,
      });
    }
  }
  if ((payload.speakingDelta?.total ?? 0) > 0) {
    const speakScore = Math.round(
      ((payload.speakingDelta?.correct ?? 0) /
        Math.max(1, payload.speakingDelta?.total ?? 1)) *
        100
    );
    nextLearningTelemetry = recordLearningActivity(nextLearningTelemetry, {
      skill: 'speaking',
      score: speakScore,
      units: payload.speakingDelta?.total ?? 1,
    });
  }

  const nextHero: HeroSaveState = {
    ...prev,
    level: nextLevel,
    gems: gemDrop ? [...(prev.gems ?? []), gemDrop.gem] : prev.gems ?? [],
    xp: nextXp,
    xpToNext: nextXpToNext,
    gold: prev.gold + goldEarned,
    runeShards: prev.runeShards + shardsEarned + extraShardsFromDup,
    summonTickets: (prev.summonTickets ?? 0) + summonTicketGained,
    tutorialCompleted:
      prev.tutorialCompleted || (isTutorialBattle && payload.victory),
    inventory: nextInventory,
    clearedNodeIds: nextCleared,
    lexicon: nextLexicon,
    cursedQueue: nextCursed,
    telemetry: nextTelemetry,
    dailyDungeonState: nextDailyDungeonState,
    learningActivity: nextLearningActivity,
    learningTelemetry: nextLearningTelemetry,
    goalTrack: nextGoalTrack,
    collectedDiaryIds: nextCollectedDiaryIds,
    seenCutscenes: nextSeenCutscenes,
    unwrittenIslandsCleared: nextUnwrittenIslandsCleared,
    clearedCommunityStoryIds:
      payload.victory &&
      communityStoryId &&
      !(prev.clearedCommunityStoryIds ?? []).includes(communityStoryId)
        ? [...(prev.clearedCommunityStoryIds ?? []), communityStoryId]
        : prev.clearedCommunityStoryIds ?? [],
    towerBestFloor:
      payload.victory && isTowerBattle
        ? Math.max(prev.towerBestFloor ?? 0, floorNum)
        : prev.towerBestFloor,
    towerCurrentFloor: isTowerBattle
      ? payload.victory
        ? floorNum
        : 0
      : prev.towerCurrentFloor,
    towerRunAugments:
      isTowerBattle && !payload.victory ? [] : prev.towerRunAugments,
  };

  // Đợt 14: Thưởng +1 Sương Cổ Ngữ (tối đa 20) khi thắng Chiến dịch / Daily Dungeon & ghi nhận tiến độ LexiPass
  let enrichedHero = nextHero;
  if (payload.victory && (isMainCampaignBattle || isDailyDungeon)) {
    enrichedHero = grantBattleArcaneDew(enrichedHero, 1);
  }
  if (payload.victory && !isTutorialBattle) {
    enrichedHero = recordLexiPassProgress(enrichedHero, 'battle_win', 1);
  }
  if (payload.victory && isDocDungeonBattle) {
    enrichedHero = grantLexiPassXp(enrichedHero, 35);
  }
  const hasHeavyHit = payload.turnResults.some(
    (t) => t.actionType === 'heavy_attack' && t.correct
  );
  if (hasHeavyHit) {
    enrichedHero = recordLexiPassProgress(enrichedHero, 'skill_practice', 1);
  }
  if (payload.victory && (isDailyDungeon || isWorldBossBattle)) {
    enrichedHero = recordLexiPassProgress(enrichedHero, 'raid_or_daily', 1);
  }

  return {
    nextHero: enrichedHero,
    leveledUp,
    summonTicketGained,
    summonTicketReasonVi,
    diaryDrop,
  };
}

interface UseBattleRewardsParams {
  hero: HeroSaveState;
  setHero: Dispatch<SetStateAction<HeroSaveState>>;
  worldBossPlayerName: string;
  setHasSavedProgress: Dispatch<SetStateAction<boolean>>;
  setCustomClearedIds: Dispatch<SetStateAction<string[]>>;
  setLastWorldBossNotice: Dispatch<SetStateAction<string | null>>;
  setLastDailyDungeonNotice?: Dispatch<SetStateAction<string | null>>;
  setLastBattleGemDrop: Dispatch<SetStateAction<{ labelVi: string } | null>>;
  setLastBattleTicketReward?: Dispatch<
    SetStateAction<{ count: number; reasonVi: string } | null>
  >;
  setLastBattleDiaryDrop?: Dispatch<
    SetStateAction<BattleDiaryDropResult | null>
  >;
  setGemDropToast: Dispatch<SetStateAction<string | null>>;
}

export function useBattleRewards({
  hero,
  setHero,
  worldBossPlayerName,
  setHasSavedProgress,
  setCustomClearedIds,
  setLastWorldBossNotice,
  setLastDailyDungeonNotice,
  setLastBattleGemDrop,
  setLastBattleTicketReward,
  setLastBattleDiaryDrop,
  setGemDropToast,
}: UseBattleRewardsParams) {
  const handleBattleComplete = (payload: BattleCompletionPayload) => {
    setHasSavedProgress(true);

    if (
      payload.victory &&
      payload.encounter.id.startsWith('custom_dungeon_')
    ) {
      setCustomClearedIds((prev) =>
        prev.includes(payload.encounter.id)
          ? prev
          : [...prev, payload.encounter.id]
      );
    }

    // Tự động đóng góp XP tuần cho Bang Hội khi thắng trận (hệ thống cũ nếu có)
    if (payload.victory && hero.guildCode && payload.xpGained > 0) {
      contributeGuildXp(
        hero.guildCode,
        getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`,
        hero.level,
        payload.xpGained
      ).catch(() => {});
    }

    // Đợt 10: Tự động cống hiến nền +10 điểm cho Bang Hội Học Tập (Study Guilds) khi thắng trận hoặc Daily Dungeon
    if (payload.victory && hero.guildId && payload.encounter.kind !== 'tutorial') {
      const syncCode = getOrCreateCommunitySyncCode(hero.cloudSyncCode);
      fetch(apiUrl('/api/guilds/contribute'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          syncCode,
          points: 10,
          isCheckin: false,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const nextBuff = Number(data?.guild?.buffPercent);
          if (Number.isFinite(nextBuff) && nextBuff > 0) {
            setHero((prev) =>
              prev.guildId && prev.guildBuffPercent !== nextBuff
                ? { ...prev, guildBuffPercent: nextBuff }
                : prev
            );
          }
        })
        .catch(() => {});
    }

    if (payload.encounter.id.startsWith('world_boss_')) {
      const currentStats = computeHeroStats(hero);
      let dmgMultiplier = 0;
      for (const t of payload.turnResults) {
        if (!t.correct) continue;
        if (t.actionType === 'heavy_attack') dmgMultiplier += 24;
        else if (t.actionType === 'normal_attack') dmgMultiplier += 14;
        else if (t.actionType === 'parry') dmgMultiplier += 12;
        else dmgMultiplier += 8;
      }
      if (payload.victory) dmgMultiplier += 35;
      const raidDamage = Math.max(
        currentStats.atk * 6,
        Math.round(currentStats.atk * dmgMultiplier)
      );
      const nameToUse =
        worldBossPlayerName.trim() ||
        getSavedPlayerName() ||
        `HiệpSĩ_Lv${hero.level}`;
      submitWorldBossDamage(nameToUse, raidDamage, hero.level).then((res) => {
        setLastWorldBossNotice(res.message);
      });
    }

    const isTowerBattle = payload.encounter.id.startsWith('tower_floor_');
    const isBossRushBattle = payload.encounter.id.startsWith('boss_rush_');
    const isLabyrinthBattle = payload.encounter.id.startsWith('labyrinth_');
    const isDailyDungeon = payload.encounter.id.startsWith('daily_dungeon_');
  const isDocDungeonBattle = payload.encounter.id.startsWith('doc_dungeon_');
    const isBossBattle =
      payload.encounter.kind === 'boss' ||
      payload.encounter.id.includes('boss');
    const floorMatch = payload.encounter.id.match(/\d+/);
    const towerFloor = isTowerBattle
      ? (payload.encounter.stageNumber ?? Number(floorMatch?.[0] ?? 1))
      : null;

    // Tự động gửi điểm lên POST /api/daily-dungeon/submit khi hoàn thành Hầm Ngục Ngày
    if (payload.victory && isDailyDungeon) {
      const runDate =
        payload.encounter.dailyRunDate ??
        payload.encounter.id.replace('daily_dungeon_', '');
      const playerId = getOrCreatePlayerId();
      const playerName = getEffectivePlayerName(hero.level);
      const loadoutSnapshot = buildLoadoutSnapshot(hero);
      const score = payload.dailyDungeonScore ?? 0;
      const clearTimeMs = payload.clearTimeMs ?? 0;
      const maxCombo = payload.maxCombo ?? 0;

      submitDailyDungeonScore({
        playerId,
        playerName,
        runDate,
        score,
        maxCombo,
        clearTimeMs,
        loadoutSnapshot,
      }).then((res) => {
        setLastDailyDungeonNotice?.(res.message);
      });
    }

    // Tự động gửi kỷ lục lên POST /api/leaderboard/tower khi vượt tầng mới ở Tháp Vô Tận
    if (payload.victory && isTowerBattle && towerFloor !== null && towerFloor >= 1) {
      const playerId = getOrCreatePlayerId();
      const playerName = getEffectivePlayerName(hero.level);
      const loadoutSnapshot = buildLoadoutSnapshot(hero);
      submitWeeklyTowerRecord({
        playerId,
        playerName,
        highestFloor: towerFloor,
        heroLevel: hero.level,
        loadoutSnapshot,
      }).catch(() => {});
    }

    const gemDrop =
      payload.victory && payload.encounter.kind !== 'tutorial'
        ? rollBattleGemDrop({
            encounterKind: isBossBattle ? 'boss' : payload.encounter.kind,
            towerFloor,
          })
        : null;

    const dailyRunDate =
      payload.encounter.dailyRunDate ??
      (isDailyDungeon ? payload.encounter.id.replace('daily_dungeon_', '') : undefined);
    const dailyAlreadyRewarded =
      isDailyDungeon &&
      Boolean(dailyRunDate && hero.dailyDungeonState?.lastRewardedDate === dailyRunDate);
    const isChapterBossFirstClear =
      payload.victory &&
      payload.encounter.kind === 'boss' &&
      !isTowerBattle &&
      !isBossRushBattle &&
      !isLabyrinthBattle &&
      !payload.encounter.id.startsWith('world_boss_') &&
      !isDailyDungeon &&
      !payload.encounter.id.startsWith('community_story_') &&
      !payload.encounter.isAiGenerated &&
      !hero.clearedNodeIds.includes(payload.encounter.id);
    const isDailyDungeonFirstClearToday =
      payload.victory && isDailyDungeon && !dailyAlreadyRewarded;
    const ticketRewardInfo = isChapterBossFirstClear
      ? { count: 1, reasonVi: 'Hạ Boss Chương lần đầu' }
      : isDailyDungeonFirstClearToday
        ? { count: 1, reasonVi: 'Hoàn thành Hầm Ngục Ngày' }
        : null;

    const isCustomAiDungeon =
      payload.encounter.id.startsWith('custom_dungeon_') ||
      Boolean(payload.encounter.isAiGenerated);
    const isMainCampaignBattle =
      payload.encounter.kind !== 'tutorial' &&
      !isTowerBattle &&
      !isBossRushBattle &&
      !isLabyrinthBattle &&
      !payload.encounter.id.startsWith('world_boss_') &&
      !isDailyDungeon &&
      !payload.encounter.id.startsWith('community_story_') &&
      !isCustomAiDungeon &&
      payload.encounter.kind !== 'shadow_mimic';

    let previewDiaryDrop: BattleDiaryDropResult | null = null;
    if (
      payload.victory &&
      isMainCampaignBattle &&
      (payload.encounter.kind === 'elite' || payload.encounter.kind === 'boss')
    ) {
      const prevDiaryIds = hero.collectedDiaryIds ?? [];
      const nextDiary = pickNextDiaryDrop(
        payload.encounter.chapterId,
        prevDiaryIds
      );
      if (nextDiary) {
        const nextDiaryIds = [...prevDiaryIds, nextDiary.id];
        const prevSecrets = new Set(getUnlockedSecretCutscenes(prevDiaryIds));
        const nextSecrets = getUnlockedSecretCutscenes(nextDiaryIds);
        const unlockedSecretCutsceneId =
          nextSecrets.find((id) => !prevSecrets.has(id)) ?? null;
        previewDiaryDrop = {
          diary: nextDiary,
          unlockedSecretCutsceneId,
        };
      }
    }

    setLastBattleGemDrop(gemDrop ? { labelVi: gemDrop.labelVi } : null);
    setLastBattleTicketReward?.(ticketRewardInfo);
    setLastBattleDiaryDrop?.(previewDiaryDrop);
    if (previewDiaryDrop?.unlockedSecretCutsceneId) {
      setGemDropToast(
        `Đủ 3/3 Nhật Ký! Mở khóa Ký Ức Ẩn mới trong Thư Viện Ký Ức!`
      );
    } else if (previewDiaryDrop) {
      setGemDropToast(
        `Nhặt được Mảnh Nhật Ký: "${previewDiaryDrop.diary.titleVi}"!`
      );
    } else if (ticketRewardInfo && gemDrop) {
      setGemDropToast(
        `+${ticketRewardInfo.count} Cuộn Triệu Hồi (${ticketRewardInfo.reasonVi}) & Ngọc ${gemDrop.labelVi}!`
      );
    } else if (ticketRewardInfo) {
      setGemDropToast(
        `Nhận +${ticketRewardInfo.count} Cuộn Triệu Hồi (${ticketRewardInfo.reasonVi})!`
      );
    } else if (gemDrop) {
      setGemDropToast(`Nhặt được ngọc khảm: ${gemDrop.labelVi}!`);
    }

    setHero((prev) => {
      const { nextHero, leveledUp } = applyBattleRewardsToHero(
        prev,
        payload,
        gemDrop
      );
      if (leveledUp) {
        playLevelUp();
      }
      return nextHero;
    });
  };

  return { handleBattleComplete };
}
