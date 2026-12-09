/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useState } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import { AchievementsModal } from './components/AchievementsModal';
import { AnalyticsView } from './components/AnalyticsView';
import { BattleArena, type BattleCompletionPayload } from './components/BattleArena';
import { CampForgeView } from './components/CampForgeView';
import { ClassSelectModal } from './components/ClassSelectModal';
import { CloudSyncModal } from './components/CloudSyncModal';
import { CompanionModal } from './components/CompanionModal';
import { CustomDungeonModal } from './components/CustomDungeonModal';
import { DailyQuestsModal } from './components/DailyQuestsModal';
import { EndlessTowerModal } from './components/EndlessTowerModal';
import { GhostArenaModal } from './components/GhostArenaModal';
import { GuildModal } from './components/GuildModal';
import { LexiconView } from './components/LexiconView';
import { TavernModal } from './components/TavernModal';
import { TitleScreen } from './components/TitleScreen';
import { TopBar } from './components/TopBar';
import { rollBattleGemDrop } from './utils/forgeSystem';
import {
  TowerEventModal,
  type TowerEventResolution,
} from './components/TowerEventModal';
import { TownHubView } from './components/TownHubView';
import { WorldBossModal } from './components/WorldBossModal';
import { WorldMapView } from './components/WorldMapView';
import { ENCOUNTERS, INITIAL_HERO_STATE, TUTORIAL_ENCOUNTER } from './data/gameData';
import type {
  ChapterId,
  CompanionId,
  EncounterNode,
  GameView,
  GearItem,
  HeroClassId,
  HeroSaveState,
} from './types/game';
import {
  buildWorldBossEncounter,
  getSavedPlayerName,
  submitWorldBossDamage,
} from './utils/community';
import {
  countClaimableAchievements,
  type AchievementDefinition,
} from './utils/companionsAndAchievements';
import {
  countClaimableDailyQuests,
  ensureDailyState,
  type DailyQuestDef,
} from './utils/dailyQuests';
import {
  buildTowerEncounter,
  rollTowerMysteryEvent,
  shouldTriggerTowerEvent,
  type TowerMysteryEvent,
} from './utils/endlessTower';
import { contributeGuildXp, type GuildChestTier } from './utils/social';
import { bgm, sfx, type BgmTheme } from './utils/sound';
import { calculateNextSrs, type SrsRating } from './utils/srs';
import {
  buildShadowMimicEncounter,
  canUnlockSkill,
  computeHeroStats,
  getAvailableSkillPoints,
  getUpgradeCost,
  HERO_CLASSES,
} from './utils/stats';

const STORAGE_KEY = 'lexiquest_save_v2';
const CUSTOM_CLEARED_KEY = 'lexiquest_custom_cleared_v1';

function loadHeroState(): { hero: HeroSaveState; hasSaved: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { hero: INITIAL_HERO_STATE, hasSaved: false };
    const parsed = JSON.parse(raw) as Partial<HeroSaveState>;
    return {
      hero: {
        ...INITIAL_HERO_STATE,
        ...parsed,
        equipped: {
          ...INITIAL_HERO_STATE.equipped,
          ...(parsed.equipped ?? {}),
        },
        telemetry: {
          ...INITIAL_HERO_STATE.telemetry,
          ...(parsed.telemetry ?? {}),
        },
        unlockedSkills: parsed.unlockedSkills ?? {},
        towerRunAugments: parsed.towerRunAugments ?? [],
        towerCurrentFloor: parsed.towerCurrentFloor ?? 0,
        bgmEnabled: parsed.bgmEnabled ?? true,
        bgmVolume: parsed.bgmVolume ?? 0.35,
        companionId: parsed.companionId,
        claimedAchievementIds: parsed.claimedAchievementIds ?? [],
        equippedTitleId: parsed.equippedTitleId ?? null,
        guildCode: parsed.guildCode ?? null,
        guildChestClaims: parsed.guildChestClaims ?? {},
      },
      hasSaved: true,
    };
  } catch {
    return { hero: INITIAL_HERO_STATE, hasSaved: false };
  }
}

function loadCustomCleared(): string[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CLEARED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const initial = loadHeroState();
  const [hero, setHero] = useState<HeroSaveState>(initial.hero);
  const [gemDropToast, setGemDropToast] = useState<string | null>(null);
  const [hasSavedProgress, setHasSavedProgress] = useState<boolean>(
    initial.hasSaved &&
      (initial.hero.clearedNodeIds.length > 0 ||
        initial.hero.xp > 0 ||
        initial.hero.tutorialCompleted)
  );
  const [view, setView] = useState<GameView>('TITLE');
  const [selectedChapter, setSelectedChapter] = useState<ChapterId>('meadow');
  const [activeEncounter, setActiveEncounter] = useState<EncounterNode | null>(null);
  const [towerStartHp, setTowerStartHp] = useState<number | undefined>(undefined);
  const [battleSessionKey, setBattleSessionKey] = useState(0);
  const [showClassModal, setShowClassModal] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [dailyModalOpen, setDailyModalOpen] = useState(false);
  const [towerModalOpen, setTowerModalOpen] = useState(false);
  const [pendingTowerEvent, setPendingTowerEvent] = useState<{
    nextFloor: number;
    carriedHp: number;
    maxHp: number;
    event: TowerMysteryEvent;
  } | null>(null);
  const [customDungeonModalOpen, setCustomDungeonModalOpen] = useState(false);
  const [tavernModalOpen, setTavernModalOpen] = useState(false);
  const [worldBossModalOpen, setWorldBossModalOpen] = useState(false);
  const [ghostArenaModalOpen, setGhostArenaModalOpen] = useState(false);
  const [companionModalOpen, setCompanionModalOpen] = useState(false);
  const [achievementsModalOpen, setAchievementsModalOpen] = useState(false);
  const [guildModalOpen, setGuildModalOpen] = useState(false);
  const [incomingChallengeCode, setIncomingChallengeCode] = useState<string | null>(
    null
  );
  const [incomingGuildCode, setIncomingGuildCode] = useState<string | null>(null);
  const [worldBossPlayerName, setWorldBossPlayerName] = useState(() =>
    getSavedPlayerName()
  );
  const [lastWorldBossNotice, setLastWorldBossNotice] = useState<string | null>(
    null
  );
  const [customClearedIds, setCustomClearedIds] = useState<string[]>(() =>
    loadCustomCleared()
  );

  // Tự động đọc link chia sẻ ?challenge=XXXXXX hoặc ?guild=XXXXXX
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const chCode = params.get('challenge')?.trim().toUpperCase();
    const gCode = params.get('guild')?.trim().toUpperCase();

    if (chCode && chCode.length === 6) {
      setIncomingChallengeCode(chCode);
      setView('TOWN');
      setGhostArenaModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (gCode && gCode.length === 6) {
      setIncomingGuildCode(gCode);
      setView('TOWN');
      setGuildModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const currentBgmTheme: BgmTheme =
    view === 'BATTLE' && activeEncounter
      ? activeEncounter.id.startsWith('tower_floor_')
        ? 'tower'
        : activeEncounter.chapterId
      : selectedChapter;

  const isBgmEnabled = hero.bgmEnabled ?? true;
  const currentBgmVolume = hero.bgmVolume ?? 0.35;

  useEffect(() => {
    const shouldPlay = isBgmEnabled && view !== 'TITLE';
    bgm.play(currentBgmTheme, shouldPlay, currentBgmVolume);
  }, [currentBgmTheme, isBgmEnabled, currentBgmVolume, view]);

  useEffect(() => {
    const unlock = () => {
      if ((hero.bgmEnabled ?? true) && view !== 'TITLE') {
        bgm.play(currentBgmTheme, true, hero.bgmVolume ?? 0.35);
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [currentBgmTheme, hero.bgmEnabled, hero.bgmVolume, view]);

  useEffect(() => {
    return () => bgm.stop();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(hero));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [hero]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_CLEARED_KEY, JSON.stringify(customClearedIds));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }, [customClearedIds]);

  const handleStartTowerFloor = (floor: number, resetRun = false) => {
    sfx.click(hero.soundEnabled);
    if (resetRun) {
      setHero((prev) => ({
        ...prev,
        towerRunAugments: [],
        towerCurrentFloor: 0,
      }));
    }
    setTowerStartHp(undefined);
    const towerNode = buildTowerEncounter(floor, ENCOUNTERS);
    setActiveEncounter(towerNode);
    setBattleSessionKey((k) => k + 1);
    setTowerModalOpen(false);
    setView('BATTLE');
  };

  const handleAdvanceTowerFloor = (
    nextFloor: number,
    pickedAugmentId: string,
    carriedHp: number
  ) => {
    sfx.augmentPick(hero.soundEnabled);
    const clearedFloor = nextFloor - 1;
    const nextAugments = [...(hero.towerRunAugments ?? []), pickedAugmentId];

    setHero((prev) => ({
      ...prev,
      towerRunAugments: nextAugments,
      towerCurrentFloor: clearedFloor,
    }));

    if (shouldTriggerTowerEvent(clearedFloor)) {
      const nextStats = computeHeroStats(hero, nextAugments);
      setPendingTowerEvent({
        nextFloor,
        carriedHp: Math.min(nextStats.maxHp, carriedHp),
        maxHp: nextStats.maxHp,
        event: rollTowerMysteryEvent(clearedFloor, nextAugments),
      });
      setActiveEncounter(null);
      setView('TOWN');
      return;
    }

    setTowerStartHp(carriedHp);
    const towerNode = buildTowerEncounter(nextFloor, ENCOUNTERS);
    setActiveEncounter(towerNode);
    setBattleSessionKey((k) => k + 1);
    setView('BATTLE');
  };

  const handleCompleteTowerEvent = (res: TowerEventResolution) => {
    sfx.click(hero.soundEnabled);
    setHero((prev) => ({
      ...prev,
      gold: Math.max(0, prev.gold + res.goldDelta),
      runeShards: Math.max(0, prev.runeShards + res.shardsDelta),
      hintScrolls: Math.max(0, prev.hintScrolls + res.scrollsDelta),
      towerRunAugments: res.gainedAugmentId
        ? [...(prev.towerRunAugments ?? []), res.gainedAugmentId]
        : prev.towerRunAugments,
    }));
    setPendingTowerEvent(null);
    setTowerStartHp(res.finalHp);
    const towerNode = buildTowerEncounter(res.nextFloor, ENCOUNTERS);
    setActiveEncounter(towerNode);
    setBattleSessionKey((k) => k + 1);
    setView('BATTLE');
  };

  const handleStartWorldBossRaid = (playerName: string) => {
    sfx.heavyCharge(hero.soundEnabled);
    setWorldBossPlayerName(playerName);
    setLastWorldBossNotice(null);
    setTowerStartHp(undefined);
    const bossNode = buildWorldBossEncounter(ENCOUNTERS);
    setActiveEncounter(bossNode);
    setBattleSessionKey((k) => k + 1);
    setWorldBossModalOpen(false);
    setView('BATTLE');
  };

  const handleArenaReward = (gold: number, xp: number) => {
    if (hero.guildCode && xp > 0) {
      contributeGuildXp(
        hero.guildCode,
        getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`,
        hero.level,
        xp
      ).catch(() => {});
    }

    setHero((prev) => {
      let nextLevel = prev.level;
      let nextXp = prev.xp + xp;
      let nextXpToNext = prev.xpToNext;
      while (nextXp >= nextXpToNext) {
        nextXp -= nextXpToNext;
        nextLevel += 1;
        nextXpToNext = Math.round(nextXpToNext * 1.35);
      }
      return {
        ...prev,
        level: nextLevel,
        xp: nextXp,
        xpToNext: nextXpToNext,
        gold: prev.gold + gold,
      };
    });
  };

  const handleGuildChanged = (guildCode: string | null) => {
    sfx.levelUp(hero.soundEnabled);
    setHero((prev) => ({ ...prev, guildCode }));
  };

  const handleClaimGuildChest = (weekKey: string, tier: GuildChestTier) => {
    sfx.lootDrop(hero.soundEnabled);
    setHero((prev) => {
      const prevClaims = prev.guildChestClaims ?? {};
      const weekList = prevClaims[weekKey] ?? [];
      if (weekList.includes(tier.id)) return prev;
      return {
        ...prev,
        gold: prev.gold + tier.rewardGold,
        runeShards: prev.runeShards + tier.rewardShards,
        guildChestClaims: {
          ...prevClaims,
          [weekKey]: [...weekList, tier.id],
        },
      };
    });
  };

  const handleTavernPurchaseOrReward = (
    goldDelta: number,
    shardsDelta: number,
    scrollsDelta: number
  ) => {
    sfx.lootDrop(hero.soundEnabled);
    setHero((prev) => ({
      ...prev,
      gold: Math.max(0, prev.gold + goldDelta),
      runeShards: Math.max(0, prev.runeShards + shardsDelta),
      hintScrolls: Math.max(0, prev.hintScrolls + scrollsDelta),
    }));
  };

  const handleSelectCompanion = (companionId: CompanionId) => {
    sfx.levelUp(hero.soundEnabled);
    setHero((prev) => ({ ...prev, companionId }));
  };

  const handleClaimAchievement = (ach: AchievementDefinition) => {
    sfx.levelUp(hero.soundEnabled);
    setHero((prev) => {
      const claimed = prev.claimedAchievementIds ?? [];
      if (claimed.includes(ach.id)) return prev;
      return {
        ...prev,
        gold: prev.gold + ach.rewardGold,
        runeShards: prev.runeShards + ach.rewardShards,
        claimedAchievementIds: [...claimed, ach.id],
        equippedTitleId: prev.equippedTitleId ?? ach.id,
      };
    });
  };

  const handleEquipTitle = (achievementId: string | null) => {
    sfx.click(hero.soundEnabled);
    setHero((prev) => ({ ...prev, equippedTitleId: achievementId }));
  };

  const handleClaimDailyQuest = (quest: DailyQuestDef) => {
    setHero((prev) => {
      const daily = ensureDailyState(prev);
      if (daily.claimedIds.includes(quest.id)) return prev;
      return {
        ...prev,
        gold: prev.gold + quest.rewardGold,
        runeShards: prev.runeShards + quest.rewardShards,
        hintScrolls: prev.hintScrolls + quest.rewardScrolls,
        dailyState: {
          ...daily,
          claimedIds: [...daily.claimedIds, quest.id],
        },
      };
    });
  };

  const handleReviewSrsWord = (wordKey: string, rating: SrsRating) => {
    setHero((prev) => {
      const entry = prev.lexicon[wordKey];
      if (!entry) return prev;
      const daily = ensureDailyState(prev);
      const nextSrs = calculateNextSrs(entry.srs, rating);
      const rewardGold = rating === 'again' ? 0 : 5;
      const rewardXp = rating === 'good' || rating === 'easy' ? 8 : 0;
      return {
        ...prev,
        gold: prev.gold + rewardGold,
        xp: prev.xp + rewardXp,
        dailyState: {
          ...daily,
          srsReviewedToday: daily.srsReviewedToday + 1,
        },
        lexicon: {
          ...prev.lexicon,
          [wordKey]: {
            ...entry,
            srs: nextSrs,
            lastSeenAt: Date.now(),
          },
        },
      };
    });
  };

  const handleUnlockSkill = (skillId: string) => {
    setHero((prev) => {
      if (!canUnlockSkill(prev, skillId)) return prev;
      sfx.skillUnlock(prev.soundEnabled);
      const current = prev.unlockedSkills?.[skillId] ?? 0;
      return {
        ...prev,
        unlockedSkills: {
          ...(prev.unlockedSkills ?? {}),
          [skillId]: current + 1,
        },
      };
    });
  };

  const handleResetSkills = () => {
    sfx.click(hero.soundEnabled);
    setHero((prev) => ({
      ...prev,
      unlockedSkills: {},
    }));
  };

  const handleSelectClass = (classId: HeroClassId) => {
    sfx.levelUp(hero.soundEnabled);
    setHero((prev) => ({ ...prev, heroClass: classId }));
    setShowClassModal(false);
  };

  const startEncounter = (encounter: EncounterNode) => {
    sfx.click(hero.soundEnabled);
    setTowerStartHp(undefined);
    setActiveEncounter(encounter);
    setBattleSessionKey((k) => k + 1);
    setView('BATTLE');
  };

  const handleQuickBattle = () => {
    if (!hero.tutorialCompleted) {
      startEncounter(TUTORIAL_ENCOUNTER);
      return;
    }

    const shadow = buildShadowMimicEncounter(hero.cursedQueue);
    if (shadow) {
      startEncounter(shadow);
      return;
    }

    const nextUnlockedUncleared = ENCOUNTERS.find((node) => {
      const unlocked =
        !node.unlockRequirementId ||
        hero.clearedNodeIds.includes(node.unlockRequirementId);
      const cleared = hero.clearedNodeIds.includes(node.id);
      return unlocked && !cleared;
    });

    if (nextUnlockedUncleared) {
      setSelectedChapter(nextUnlockedUncleared.chapterId);
      startEncounter(nextUnlockedUncleared);
      return;
    }

    const fallback =
      ENCOUNTERS.find((n) => n.chapterId === selectedChapter) ?? ENCOUNTERS[0];
    startEncounter(fallback);
  };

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

    // Tự động đóng góp XP tuần cho Bang Hội khi thắng trận
    if (payload.victory && hero.guildCode && payload.xpGained > 0) {
      contributeGuildXp(
        hero.guildCode,
        getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`,
        hero.level,
        payload.xpGained
      ).catch(() => {});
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
    const isTowerWin = payload.encounter.id.startsWith('tower');
   const isBossWin =
     activeEncounter?.kind === 'boss' ||
     payload.encounter.id.includes('boss');
   const floorMatch = payload.encounter.id.match(/\d+/);
   const gemDrop =
     payload.xpGained > 0
       ? rollBattleGemDrop({
           encounterKind: isBossWin ? 'boss' : activeEncounter?.kind,
           towerFloor: isTowerWin ? Number(floorMatch?.[0] ?? 1) : null,
         })
       : null;

   if (gemDrop) {
     setGemDropToast(`Nhặt được ngọc khảm: ${gemDrop.labelVi}!`);
     setTimeout(() => setGemDropToast(null), 4000);
   }
    setHero((prev) => {

      const isTowerBattle = payload.encounter.id.startsWith('tower_floor_');
      const isWorldBossBattle = payload.encounter.id.startsWith('world_boss_');

      const stats = computeHeroStats(
        prev,
        isTowerBattle ? prev.towerRunAugments ?? [] : []
      );
      const bonusXp = Math.round(payload.xpGained * stats.perks.extraXpPercent);

      let nextLevel = prev.level;
      let nextXp = prev.xp + payload.xpGained + bonusXp;
      let nextXpToNext = prev.xpToNext;
      let leveledUp = false;

      while (nextXp >= nextXpToNext) {
        nextXp -= nextXpToNext;
        nextLevel += 1;
        nextXpToNext = Math.round(nextXpToNext * 1.35);
        leveledUp = true;
      }

      if (leveledUp) {
        sfx.levelUp(prev.soundEnabled);
      }

      const nextInventory = [...prev.inventory];
      let extraShardsFromDup = 0;
      if (payload.droppedItem) {
        const exists = nextInventory.some((i) => i.id === payload.droppedItem!.id);
        if (!exists) {
          nextInventory.push(payload.droppedItem);
        } else {
          extraShardsFromDup = 2;
        }
      }

      const isTutorialBattle = payload.encounter.kind === 'tutorial';

      const nextCleared =
        payload.victory &&
        !isTutorialBattle &&
        !isTowerBattle &&
        !isWorldBossBattle &&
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
        writingHistory: [...prev.telemetry.writingHistory],
        battlesWon: prev.telemetry.battlesWon + (payload.victory ? 1 : 0),
        purifiedCount:
          prev.telemetry.purifiedCount + payload.purifiedWordIds.length,
      };

      for (const turn of payload.turnResults) {
        const ch = turn.challenge;
        const wordKey = ch.focusWord.toLowerCase();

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
              id: `wlog-${Date.now()}-${Math.random()}`,
              monsterNameVi: payload.encounter.nameVi,
              sentence: turn.writtenSentence ?? '',
              correctedSentence: turn.writingEval.correctedSentence,
              score: turn.writingEval.score,
              verdict: turn.writingEval.verdict,
              feedbackVi: turn.writingEval.feedbackVi,
              timestamp: Date.now(),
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
                id: `cursed-${wordKey}-${Date.now()}`,
                word: ch.focusWord,
                meaningVi: ch.focusMeaningVi,
                chapterId: payload.encounter.chapterId,
                challenge: ch,
                addedAt: Date.now(),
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
          lastSeenAt: Date.now(),
          srs: existingLex?.srs,
        };
      }

      nextTelemetry.writingHistory = nextTelemetry.writingHistory.slice(0, 20);

      const floorNum = payload.encounter.stageNumber ?? 1;

      return {
        ...prev,
        level: nextLevel,
        gems: gemDrop ? [...(prev.gems ?? []), gemDrop.gem] : prev.gems ?? [],
        xp: nextXp,
        xpToNext: nextXpToNext,
        gold: prev.gold + payload.goldGained,
        runeShards: prev.runeShards + payload.shardsGained + extraShardsFromDup,
        tutorialCompleted:
          prev.tutorialCompleted || (isTutorialBattle && payload.victory),
        inventory: nextInventory,
        clearedNodeIds: nextCleared,
        lexicon: nextLexicon,
        cursedQueue: nextCursed,
        telemetry: nextTelemetry,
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
    });
  };

  const handleEquipItem = (item: GearItem) => {
    sfx.click(hero.soundEnabled);
    setHero((prev) => {
      const hasItem = prev.inventory.some((g) => g.id === item.id);
      return {
        ...prev,
        inventory: hasItem ? prev.inventory : [...prev.inventory, item],
        equipped: {
          ...prev.equipped,
          [item.slot]: item.id,
        },
      };
    });
  };

  const handleUpgradeItem = (itemId: string) => {
    setHero((prev) => {
      const target = prev.inventory.find((g) => g.id === itemId);
      if (!target || target.upgradeLevel >= 5) return prev;
      const cost = getUpgradeCost(target);
      if (prev.gold < cost.gold || prev.runeShards < cost.shards) return prev;

      sfx.lootDrop(prev.soundEnabled);
      return {
        ...prev,
        gold: prev.gold - cost.gold,
        runeShards: prev.runeShards - cost.shards,
        inventory: prev.inventory.map((g) =>
          g.id === itemId ? { ...g, upgradeLevel: g.upgradeLevel + 1 } : g
        ),
      };
    });
  };

  const handleCraftBlueprint = (blueprint: GearItem) => {
    const goldCost = blueprint.craftCostGold ?? 150;
    const shardCost = blueprint.craftCostShards ?? 5;
    setHero((prev) => {
      if (prev.gold < goldCost || prev.runeShards < shardCost) return prev;
      if (prev.inventory.some((g) => g.id === blueprint.id)) return prev;

      sfx.levelUp(prev.soundEnabled);
      const crafted = { ...blueprint, upgradeLevel: 0 };
      return {
        ...prev,
        gold: prev.gold - goldCost,
        runeShards: prev.runeShards - shardCost,
        inventory: [...prev.inventory, crafted],
        equipped: {
          ...prev.equipped,
          [crafted.slot]: crafted.id,
        },
      };
    });
  };

  const handleResetSave = () => {
    localStorage.removeItem(STORAGE_KEY);
    setHero(INITIAL_HERO_STATE);
    setHasSavedProgress(false);
    setSelectedChapter('meadow');
    setActiveEncounter(null);
    setTowerStartHp(undefined);
    setView('MAP');
  };

  const handleHuntShadowMimic = () => {
    const shadow = buildShadowMimicEncounter(hero.cursedQueue);
    if (shadow) {
      startEncounter(shadow);
    }
  };

  if (view === 'TITLE') {
    return (
      <TitleScreen
        hasProgress={hasSavedProgress}
        tutorialCompleted={hero.tutorialCompleted}
        heroLevel={hero.level}
        clearedCount={hero.clearedNodeIds.length}
        onStartTutorial={() => startEncounter(TUTORIAL_ENCOUNTER)}
        onStartMap={() => {
          sfx.click(hero.soundEnabled);
          setView('MAP');
        }}
        onResetAndStart={handleResetSave}
      />
    );
  }

  const availableSkillPts = getAvailableSkillPoints(hero);
  const claimableDailyCount = countClaimableDailyQuests(hero);
  const claimableAchCount = countClaimableAchievements(hero);

  return (
    <div className="min-h-screen bg-[#121624] text-slate-100 flex flex-col">
      <TopBar
        activeView={view}
        onNavigate={(next) => {
          sfx.click(hero.soundEnabled);
          setView(next);
        }}
        onQuickBattle={handleQuickBattle}
        onOpenCloudSync={() => setCloudModalOpen(true)}
        streakCount={hero.telemetry.currentStreak}
        claimableQuests={claimableDailyCount}
        townAlerts={claimableAchCount}
        onOpenDailyQuests={() => setDailyModalOpen(true)}
      />

      <main className="flex-1 pb-16">
        {view === 'MAP' && (
          <WorldMapView
            hero={hero}
            selectedChapter={selectedChapter}
            onSelectChapter={(ch) => {
              sfx.click(hero.soundEnabled);
              setSelectedChapter(ch);
            }}
            onStartEncounter={startEncounter}
            onToggleSound={() =>
              setHero((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
            }
            onNavigateForge={() => {
              sfx.click(hero.soundEnabled);
              setView('FORGE');
            }}
          />
        )}

        {view === 'TOWN' && (
          <TownHubView
            hero={hero}
            claimableQuests={claimableDailyCount}
            claimableAchievements={claimableAchCount}
            onOpenWorldBoss={() => {
              sfx.click(hero.soundEnabled);
              setWorldBossModalOpen(true);
            }}
            onOpenGhostArena={() => {
              sfx.click(hero.soundEnabled);
              setGhostArenaModalOpen(true);
            }}
            onOpenTower={() => {
              sfx.click(hero.soundEnabled);
              setTowerModalOpen(true);
            }}
            onOpenCustomDungeon={() => {
              sfx.click(hero.soundEnabled);
              setCustomDungeonModalOpen(true);
            }}
            onOpenTavern={() => {
              sfx.click(hero.soundEnabled);
              setTavernModalOpen(true);
            }}
            onOpenDailyQuests={() => {
              sfx.click(hero.soundEnabled);
              setDailyModalOpen(true);
            }}
            onOpenCloudSync={() => {
              sfx.click(hero.soundEnabled);
              setCloudModalOpen(true);
            }}
            onOpenCompanion={() => {
              sfx.click(hero.soundEnabled);
              setCompanionModalOpen(true);
            }}
            onOpenAchievements={() => {
              sfx.click(hero.soundEnabled);
              setAchievementsModalOpen(true);
            }}
            onOpenGuild={() => {
              sfx.click(hero.soundEnabled);
              setGuildModalOpen(true);
            }}
          />
        )}

        {view === 'BATTLE' && activeEncounter && (
          <BattleArena
            key={battleSessionKey}
            hero={hero}
            encounter={activeEncounter}
            activeTowerAugments={hero.towerRunAugments ?? []}
            initialHeroHp={towerStartHp}
            onComplete={handleBattleComplete}
            onAdvanceTowerFloor={handleAdvanceTowerFloor}
            onEquipItemImmediately={handleEquipItem}
            onSaveWordToLexicon={(entry) => {
              const wordKey = entry.word.toLowerCase();
              setHero((prev) => {
                const existing = prev.lexicon[wordKey];
                return {
                  ...prev,
                  lexicon: {
                    ...prev.lexicon,
                    [wordKey]: {
                      word: entry.word,
                      phonetic: entry.phonetic || existing?.phonetic || '',
                      meaningVi: entry.meaningVi,
                      exampleEn: entry.exampleEn,
                      chapterId: entry.chapterId,
                      monsterSourceVi: entry.monsterSourceVi,
                      correctCount: existing?.correctCount ?? 0,
                      wrongCount: existing?.wrongCount ?? 0,
                      lastSeenAt: Date.now(),
                      srs: existing?.srs,
                    },
                  },
                };
              });
            }}
            onSpendGold={(amount) =>
              setHero((prev) => ({
                ...prev,
                gold: Math.max(0, prev.gold - amount),
              }))
            }
            onRetreat={() => {
              sfx.click(hero.soundEnabled);
              if (activeEncounter.id.startsWith('world_boss_')) {
                setWorldBossModalOpen(true);
              }
              setView('MAP');
            }}
            onReplay={() => startEncounter(activeEncounter)}
          />
        )}

        {view === 'FORGE' && (
          <CampForgeView
            hero={hero}
            onEquip={handleEquipItem}
            onUpgrade={handleUpgradeItem}
            onCraft={handleCraftBlueprint}
            onUnlockSkill={handleUnlockSkill}
            onResetSkills={handleResetSkills}
            onUpdateGearItem={(updatedItem) =>
    setHero((prev) => ({
      ...prev,
      inventory: prev.inventory.map((g) => (g.id === updatedItem.id ? updatedItem : g)),
    }))
  }
  onUpdateGems={(nextGems) =>
    setHero((prev) => ({ ...prev, gems: nextGems }))
  }
  onSpendForgeResources={(goldCost, shardCost) =>
    setHero((prev) => ({
      ...prev,
      gold: Math.max(0, prev.gold - goldCost),
      runeShards: Math.max(0, prev.runeShards - shardCost),
    }))
  }
          />
        )}

        {view === 'LEXICON' && (
          <LexiconView
            hero={hero}
            onHuntShadowMimic={handleHuntShadowMimic}
            onReviewSrsWord={handleReviewSrsWord}
          />
        )}

        {view === 'ANALYTICS' && (
          <AnalyticsView
            hero={hero}
            onHuntShadowMimic={handleHuntShadowMimic}
            onResetSave={handleResetSave}
          />
        )}
      </main>

      {/* Floating Chiptune BGM & SFX Audio Bar (Bottom-Left) */}
      <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-full border border-slate-600/80 bg-[#181d2f]/95 px-3 py-1.5 text-xs text-slate-200 shadow-lg backdrop-blur">
        <button
          type="button"
          onClick={() =>
            setHero((prev) => ({ ...prev, bgmEnabled: !(prev.bgmEnabled ?? true) }))
          }
          title={isBgmEnabled ? 'Tắt nhạc nền Chiptune' : 'Bật nhạc nền Chiptune'}
          className={`flex items-center gap-1 font-semibold cursor-pointer ${
            isBgmEnabled ? 'text-amber-300' : 'text-slate-500'
          }`}
        >
          <Music className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">BGM</span>
        </button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          aria-label="Âm lượng nhạc nền"
          value={isBgmEnabled ? currentBgmVolume : 0}
          onChange={(e) => {
            const val = Number(e.target.value);
            setHero((prev) => ({
              ...prev,
              bgmEnabled: val > 0,
              bgmVolume: val,
            }));
          }}
          className="w-16 sm:w-20 accent-amber-400 cursor-pointer"
        />

        <button
          type="button"
          onClick={() =>
            setHero((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
          }
          title={hero.soundEnabled ? 'Tắt hiệu ứng SFX' : 'Bật hiệu ứng SFX'}
          className={`pl-1.5 border-l border-slate-600 cursor-pointer ${
            hero.soundEnabled ? 'text-sky-300' : 'text-slate-500'
          }`}
        >
          {hero.soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5" />
          ) : (
            <VolumeX className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Floating Class & Skill Points Shortcut (Bottom-Right) */}
      {view === 'MAP' && hero.heroClass && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
          {availableSkillPts > 0 && (
            <button
              type="button"
              onClick={() => {
                sfx.click(hero.soundEnabled);
                setView('FORGE');
              }}
              className="rounded-full border border-emerald-400 bg-emerald-950/90 px-3 py-2 text-xs font-bold text-emerald-300 shadow-lg hover:bg-emerald-900 cursor-pointer"
            >
              +{availableSkillPts} Điểm Kỹ Năng
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              sfx.click(hero.soundEnabled);
              setShowClassModal(true);
            }}
            className="flex items-center gap-2 rounded-full border border-slate-600 bg-[#181d2f]/95 px-4 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur hover:border-amber-400 cursor-pointer"
          >
            <span>Hệ phái:</span>
            <span style={{ color: HERO_CLASSES[hero.heroClass].accentColor }}>
              {HERO_CLASSES[hero.heroClass].nameVi}
            </span>
          </button>
        </div>
      )}

      {view === 'MAP' && (!hero.heroClass || showClassModal) && (
        <ClassSelectModal
          currentClass={hero.heroClass}
          onSelect={handleSelectClass}
          onClose={hero.heroClass ? () => setShowClassModal(false) : undefined}
        />
      )}

      {cloudModalOpen && (
        <CloudSyncModal
          hero={hero}
          onLoadHero={(loaded) => {
            setHero(loaded);
            setCloudModalOpen(false);
          }}
          onClose={() => setCloudModalOpen(false)}
        />
      )}

      {dailyModalOpen && (
        <DailyQuestsModal
          hero={hero}
          onClaimQuest={handleClaimDailyQuest}
          onClose={() => setDailyModalOpen(false)}
        />
      )}

      {towerModalOpen && (
        <EndlessTowerModal
          hero={hero}
          onStartFloor={handleStartTowerFloor}
          onClose={() => setTowerModalOpen(false)}
        />
      )}

      {pendingTowerEvent && (
        <TowerEventModal
          hero={hero}
          nextFloor={pendingTowerEvent.nextFloor}
          currentHp={pendingTowerEvent.carriedHp}
          maxHp={pendingTowerEvent.maxHp}
          event={pendingTowerEvent.event}
          onCompleteEvent={handleCompleteTowerEvent}
        />
      )}

      {customDungeonModalOpen && (
        <CustomDungeonModal
          clearedStageIds={customClearedIds}
          onStartEncounter={startEncounter}
          onClose={() => setCustomDungeonModalOpen(false)}
        />
      )}

      {tavernModalOpen && (
        <TavernModal
          hero={hero}
          onPurchaseOrReward={handleTavernPurchaseOrReward}
          onClose={() => setTavernModalOpen(false)}
        />
      )}

      {worldBossModalOpen && (
        <WorldBossModal
          hero={hero}
          lastRaidNotice={lastWorldBossNotice}
          onStartWorldBossRaid={handleStartWorldBossRaid}
          onClose={() => setWorldBossModalOpen(false)}
        />
      )}

      {ghostArenaModalOpen && (
        <GhostArenaModal
          hero={hero}
          initialChallengeCode={incomingChallengeCode}
          onClearInitialChallenge={() => setIncomingChallengeCode(null)}
          onArenaReward={handleArenaReward}
          onClose={() => setGhostArenaModalOpen(false)}
        />
      )}

      {guildModalOpen && (
        <GuildModal
          hero={hero}
          initialJoinCode={incomingGuildCode}
          onGuildChanged={handleGuildChanged}
          onClaimGuildChest={handleClaimGuildChest}
          onClearInitialCode={() => setIncomingGuildCode(null)}
          onClose={() => setGuildModalOpen(false)}
        />
      )}

      {companionModalOpen && (
        <CompanionModal
          hero={hero}
          onSelectCompanion={handleSelectCompanion}
          onClose={() => setCompanionModalOpen(false)}
        />
      )}

      {achievementsModalOpen && (
        <AchievementsModal
          hero={hero}
          onClaimAchievement={handleClaimAchievement}
          onEquipTitle={handleEquipTitle}
          onClose={() => setAchievementsModalOpen(false)}
        />
      )}
    </div>
  );
}