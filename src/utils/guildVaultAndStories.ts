import { ARTWORK } from '../data/gameData';
import type { CutsceneDefinition, CutsceneFrame } from '../data/cutscenes';
import {
  normalizeGearRarity,
  type BorrowedGuildItemState,
  type ChapterId,
  type CommunityStoryCefrLevel,
  type CommunityStoryDraft,
  type CommunityStoryFrame,
  type CommunityStoryQuestion,
  type CommunityStoryRecord,
  type EncounterNode,
  type GearItem,
  type GearSlot,
  type GuildRaidBossInfo,
  type GuildRaidContributorInfo,
  type HeroSaveState,
  type LexiconEntry,
  type ReadingChallenge,
  type SpriteType,
  type WritingChallenge,
} from '../types/game';
import { ensureForgeFields } from './forgeSystem';

// ============================================================================
// HẰNG SỐ ĐỢT 15
// ============================================================================

export const GUILD_VAULT_MAX_ITEMS = 30;
export const GUILD_VAULT_BORROW_DURATION_MS = 24 * 60 * 60 * 1000;

export const GUILD_VAULT_DONATION_POINTS: Record<
  'basic' | 'intermediate' | 'advanced' | 'epic',
  number
> = {
  basic: 10,
  intermediate: 15,
  advanced: 25,
  epic: 35,
};

export const GUILD_RAID_MAX_HP = 80000;
export const GUILD_RAID_DAILY_ATTACK_LIMIT = 2;
export const GUILD_RAID_ROUNDS = 8;
export const GUILD_RAID_MAX_DAMAGE = 12000;
export const GUILD_RAID_CHEST_REWARD = {
  gold: 250,
  runeShards: 10,
  summonTickets: 2,
} as const;

export const COMMUNITY_STORY_FIRST_CLEAR_REWARD = {
  gold: 80,
  runeShards: 3,
} as const;

export const COMMUNITY_STORY_TITLE_MIN = 4;
export const COMMUNITY_STORY_TITLE_MAX = 60;
export const COMMUNITY_STORY_MIN_FRAMES = 2;
export const COMMUNITY_STORY_MAX_FRAMES = 5;
export const COMMUNITY_STORY_MIN_QUESTIONS = 5;
export const COMMUNITY_STORY_MAX_QUESTIONS = 8;

const GEAR_SLOTS: readonly GearSlot[] = ['weapon', 'helm', 'armor', 'relic'];

// ============================================================================
// 1. KHO ĐỒ BANG HỘI — TÍNH CHỈ SỐ ĐỒ MƯỢN & QUY TẮC QUYÊN GÓP
// ============================================================================

/**
 * Kiểm tra món trang bị mượn từ Kho Bang có còn hiệu lực tại thời điểm `nowMs` hay không.
 */
export function isBorrowedGuildItemActive(
  borrowed: BorrowedGuildItemState | null | undefined,
  nowMs: number = Date.now()
): borrowed is BorrowedGuildItemState {
  if (!borrowed || !borrowed.item) return false;
  if (typeof borrowed.expiresAt !== 'number' || !Number.isFinite(borrowed.expiresAt)) {
    return false;
  }
  return nowMs < borrowed.expiresAt;
}

/**
 * Trả về bản đồ 4 ô trang bị hiệu lực dùng để tính chỉ số chiến đấu & Set Bonus:
 * - Luôn giữ nguyên `hero.inventory` và `hero.equipped` (không xóa hay ghi đè đồ gốc).
 * - Nếu `hero.borrowedGuildItem` còn hạn (`nowMs < expiresAt`), tạm áp dụng món đồ mượn vào đúng slot tương ứng.
 * - Tự động bỏ qua nếu món đồ mượn đã hết hạn.
 */
export function getEffectiveEquippedGear(
  hero: Pick<HeroSaveState, 'equipped' | 'inventory' | 'borrowedGuildItem'>,
  nowMs: number = Date.now()
): Record<GearSlot, GearItem | null> {
  const result: Record<GearSlot, GearItem | null> = {
    weapon: null,
    helm: null,
    armor: null,
    relic: null,
  };

  for (const slot of GEAR_SLOTS) {
    const equippedId = hero.equipped?.[slot];
    if (!equippedId) continue;
    const owned = hero.inventory?.find((g) => g.id === equippedId) ?? null;
    result[slot] = owned;
  }

  if (isBorrowedGuildItemActive(hero.borrowedGuildItem, nowMs)) {
    const borrowedSlot = hero.borrowedGuildItem.item.slot;
    if (GEAR_SLOTS.includes(borrowedSlot)) {
      result[borrowedSlot] = ensureForgeFields({
        ...hero.borrowedGuildItem.item,
        rarity: normalizeGearRarity(hero.borrowedGuildItem.item.rarity),
      });
    }
  }

  return result;
}

/**
 * Trả về số điểm cống hiến nhận được khi quyên góp vật phẩm vào Kho Bang,
 * hoặc `null` nếu độ hiếm không được phép (VD: 'legendary').
 */
export function getGuildVaultDonationPoints(
  rawRarity?: string | null
): number | null {
  const normalized = normalizeGearRarity(rawRarity);
  if (normalized === 'legendary') return null;
  return GUILD_VAULT_DONATION_POINTS[normalized] ?? null;
}

/**
 * Kiểm duyệt 1 trang bị trong túi có thể quyên góp vào Kho Đồ Bang hay không.
 */
export function canDonateItemToGuildVault(
  item: GearItem,
  equippedMap?: Record<GearSlot, string | null>
): { allowed: boolean; points: number; reasonVi?: string } {
  if (equippedMap && equippedMap[item.slot] === item.id) {
    return {
      allowed: false,
      points: 0,
      reasonVi: 'Hãy tháo trang bị này trước khi quyên góp vào Kho Bang.',
    };
  }
  const points = getGuildVaultDonationPoints(item.rarity);
  if (points === null) {
    return {
      allowed: false,
      points: 0,
      reasonVi: 'Không thể quyên góp trang bị Huyền Thoại (Legendary) vào Kho Bang.',
    };
  }
  return { allowed: true, points };
}

/**
 * Định dạng thời gian còn lại của món đồ mượn (VD: "23g 15p" hoặc "Đã hết hạn").
 */
export function formatBorrowTimeRemainingVi(
  expiresAtMs: number | null | undefined,
  nowMs: number = Date.now()
): string {
  if (typeof expiresAtMs !== 'number' || !Number.isFinite(expiresAtMs)) {
    return 'Đã hết hạn';
  }
  const diffMs = expiresAtMs - nowMs;
  if (diffMs <= 0) return 'Đã hết hạn';
  const totalMinutes = Math.ceil(diffMs / (60 * 1000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `Còn ${minutes}p`;
  return `Còn ${hours}g ${minutes}p`;
}

// ============================================================================
// 2. ĐỘT KÍCH BOSS BANG HỘI — TRỪ MÁU & CỘNG DỒN SÁT THƯƠNG
// ============================================================================

export function getRemainingGuildRaidAttacksToday(
  hero: Pick<HeroSaveState, 'guildRaidAttackDate' | 'guildRaidAttacksToday'>,
  todayDateKey: string
): number {
  const usedToday =
    hero.guildRaidAttackDate === todayDateKey
      ? Math.max(0, Math.floor(hero.guildRaidAttacksToday ?? 0))
      : 0;
  return Math.max(0, GUILD_RAID_DAILY_ATTACK_LIMIT - usedToday);
}

/**
 * Hàm thuần áp dụng 1 lượt sát thương lên Boss Đột Kích Bang:
 * - `currentHp` không bao giờ âm (dừng tại `0`).
 * - Cộng dồn sát thương cho cùng `syncCode` và sắp xếp `contributors` giảm dần theo `totalDamage`.
 */
export function applyGuildRaidDamage(
  raid: GuildRaidBossInfo,
  attack: { syncCode: string; playerName: string; damageDealt: number },
  nowIso: string = new Date().toISOString()
): {
  nextRaid: GuildRaidBossInfo;
  playerTotalDamage: number;
} {
  const safeDamage = Math.max(
    1,
    Math.min(GUILD_RAID_MAX_DAMAGE, Math.round(attack.damageDealt))
  );
  const nextCurrentHp = Math.max(0, Math.round(raid.currentHp) - safeDamage);
  const normalizedCode = attack.syncCode.trim().toUpperCase();

  const contributors: GuildRaidContributorInfo[] = (raid.contributors ?? []).map(
    (c) => ({ ...c })
  );
  const idx = contributors.findIndex(
    (c) => c.syncCode.trim().toUpperCase() === normalizedCode
  );
  let playerTotalDamage = safeDamage;

  if (idx >= 0) {
    const existing = contributors[idx];
    playerTotalDamage = existing.totalDamage + safeDamage;
    contributors[idx] = {
      ...existing,
      playerName: attack.playerName.trim() || existing.playerName,
      totalDamage: playerTotalDamage,
      attacksCount: existing.attacksCount + 1,
      updatedAt: nowIso,
    };
  } else {
    contributors.push({
      syncCode: normalizedCode,
      playerName: attack.playerName.trim() || 'Hiệp Sĩ',
      totalDamage: safeDamage,
      attacksCount: 1,
      updatedAt: nowIso,
    });
  }

  contributors.sort((a, b) => {
    if (b.totalDamage !== a.totalDamage) return b.totalDamage - a.totalDamage;
    if (b.attacksCount !== a.attacksCount) return b.attacksCount - a.attacksCount;
    return a.syncCode.localeCompare(b.syncCode);
  });

  return {
    nextRaid: {
      ...raid,
      currentHp: nextCurrentHp,
      contributors,
      updatedAt: nowIso,
    },
    playerTotalDamage,
  };
}

// ============================================================================
// 3. CỐT TRUYỆN CỘNG ĐỒNG — KIỂM DUYỆT BẢN THẢO & DỰNG CUTSCENE / TRẬN BOSS
// ============================================================================

export interface StoryDraftValidationResult {
  valid: boolean;
  errors: string[];
  firstError?: string;
}

/**
 * Kiểm duyệt biểu mẫu Sáng Tác Cốt Truyện trước khi gửi lên máy chủ:
 * - `titleVi`: 4..60 ký tự
 * - `bossName`: 2..60 ký tự
 * - `frames`: 2..5 khung thoại đủ `speaker`, `textEn`, `textVi` không rỗng
 * - `questions`: 5..8 câu hỏi đủ `word`, `meaningVi`, `options[4]` không rỗng và `correctIndex` thuộc 0..3
 */
export function validateStoryDraft(
  draft: Partial<CommunityStoryDraft> | null | undefined
): StoryDraftValidationResult {
  const errors: string[] = [];

  if (!draft || typeof draft !== 'object') {
    return {
      valid: false,
      errors: ['Bản thảo cốt truyện không hợp lệ.'],
      firstError: 'Bản thảo cốt truyện không hợp lệ.',
    };
  }

  const titleVi = typeof draft.titleVi === 'string' ? draft.titleVi.trim() : '';
  if (
    titleVi.length < COMMUNITY_STORY_TITLE_MIN ||
    titleVi.length > COMMUNITY_STORY_TITLE_MAX
  ) {
    errors.push(
      `Tiêu đề cốt truyện phải dài từ ${COMMUNITY_STORY_TITLE_MIN} đến ${COMMUNITY_STORY_TITLE_MAX} ký tự.`
    );
  }

  const bossName = typeof draft.bossName === 'string' ? draft.bossName.trim() : '';
  if (bossName.length < 2 || bossName.length > 60) {
    errors.push('Tên Boss phải dài từ 2 đến 60 ký tự.');
  }

  const frames = Array.isArray(draft.frames) ? draft.frames : [];
  if (
    frames.length < COMMUNITY_STORY_MIN_FRAMES ||
    frames.length > COMMUNITY_STORY_MAX_FRAMES
  ) {
    errors.push(
      `Cần có từ ${COMMUNITY_STORY_MIN_FRAMES} đến ${COMMUNITY_STORY_MAX_FRAMES} khung thoại.`
    );
  } else {
    frames.forEach((frame, idx) => {
      const speaker = typeof frame?.speaker === 'string' ? frame.speaker.trim() : '';
      const textEn = typeof frame?.textEn === 'string' ? frame.textEn.trim() : '';
      const textVi = typeof frame?.textVi === 'string' ? frame.textVi.trim() : '';
      if (!speaker || !textEn || !textVi) {
        errors.push(
          `Khung thoại #${idx + 1} cần điền đủ tên nhân vật, lời thoại tiếng Anh và bản dịch tiếng Việt.`
        );
      }
    });
  }

  const questions = Array.isArray(draft.questions) ? draft.questions : [];
  if (
    questions.length < COMMUNITY_STORY_MIN_QUESTIONS ||
    questions.length > COMMUNITY_STORY_MAX_QUESTIONS
  ) {
    errors.push(
      `Cần có từ ${COMMUNITY_STORY_MIN_QUESTIONS} đến ${COMMUNITY_STORY_MAX_QUESTIONS} câu hỏi.`
    );
  } else {
    questions.forEach((q, idx) => {
      const word = typeof q?.word === 'string' ? q.word.trim() : '';
      const meaningVi = typeof q?.meaningVi === 'string' ? q.meaningVi.trim() : '';
      if (!word || !meaningVi) {
        errors.push(`Câu hỏi #${idx + 1} đang thiếu từ vựng tiếng Anh hoặc nghĩa tiếng Việt.`);
      }
      if (!Array.isArray(q?.options) || q.options.length !== 4) {
        errors.push(`Câu hỏi #${idx + 1} phải có đủ 4 đáp án lựa chọn.`);
      } else if (
        q.options.some((opt) => typeof opt !== 'string' || opt.trim().length === 0)
      ) {
        errors.push(`Câu hỏi #${idx + 1} có đáp án đang bị bỏ trống.`);
      }
      const correctIdx = Number(q?.correctIndex);
      if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx > 3) {
        errors.push(`Câu hỏi #${idx + 1} có đáp án đúng không hợp lệ (0–3).`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    firstError: errors[0],
  };
}

function getThemeForCefr(cefrLevel: CommunityStoryCefrLevel): {
  chapterId: ChapterId;
  backdropUrl: string;
  sprite: SpriteType;
  maxHp: number;
  atk: number;
  parryTimeSec: number;
  dodgeTimeSec: number;
} {
  switch (cefrLevel) {
    case 'A1-A2':
      return {
        chapterId: 'meadow',
        backdropUrl: ARTWORK.meadowBackdrop,
        sprite: 'slime_king',
        maxHp: 145,
        atk: 14,
        parryTimeSec: 16,
        dodgeTimeSec: 12,
      };
    case 'B1-B2':
      return {
        chapterId: 'citadel',
        backdropUrl: ARTWORK.citadelBackdrop,
        sprite: 'obsidian_dragon',
        maxHp: 225,
        atk: 22,
        parryTimeSec: 13,
        dodgeTimeSec: 9,
      };
    case 'A2-B1':
    default:
      return {
        chapterId: 'clockwork',
        backdropUrl: ARTWORK.clockworkBackdrop,
        sprite: 'chronos',
        maxHp: 185,
        atk: 18,
        parryTimeSec: 14,
        dodgeTimeSec: 10,
      };
  }
}

/**
 * Chuyển các khung thoại tác giả viết thành mảng `CutsceneFrame[]` phát trong `CutsceneOverlay`.
 */
export function buildCustomCutsceneFrames(
  frames: CommunityStoryFrame[],
  cefrLevel: CommunityStoryCefrLevel = 'A2-B1'
): CutsceneFrame[] {
  const theme = getThemeForCefr(cefrLevel);
  return frames.map((f, idx) => {
    const role: 'narrator' | 'hero' | 'boss' =
      f.speakerRole ??
      (idx === frames.length - 1 ? 'boss' : idx === 0 ? 'narrator' : 'hero');
    return {
      speakerName: f.speaker.trim() || 'Người Dẫn Chuyện',
      speakerRole: role,
      portraitUrl: role === 'hero' ? ARTWORK.heroPortrait : undefined,
      portraitSprite: role === 'boss' ? theme.sprite : undefined,
      textEn: f.textEn.trim(),
      textVi: f.textVi.trim(),
      effect: role === 'boss' ? 'shake' : idx === frames.length - 1 ? 'flash' : 'none',
    };
  });
}

export function buildCommunityStoryCutscene(
  story: Pick<CommunityStoryRecord, 'titleVi' | 'authorName' | 'cefrLevel' | 'frames'>
): CutsceneDefinition {
  const theme = getThemeForCefr(story.cefrLevel);
  return {
    id: 'opening',
    titleVi: story.titleVi,
    chapterLabel: `Cốt Truyện Cộng Đồng · ${story.cefrLevel} · Tác giả: ${story.authorName}`,
    backdropUrl: theme.backdropUrl,
    frames: buildCustomCutsceneFrames(story.frames, story.cefrLevel),
  };
}

/**
 * Chuyển cốt truyện cộng đồng thành `EncounterNode` để chiến đấu trực tiếp trong `BattleArena`.
 */
export function buildCommunityStoryEncounter(
  story: CommunityStoryRecord,
  alreadyCleared = false
): EncounterNode {
  const theme = getThemeForCefr(story.cefrLevel);
  const baseId = `community_story_${story.id}`;

  const toReadingChallenge = (
    q: CommunityStoryQuestion,
    idx: number,
    tier: 'normal' | 'parry' | 'dodge',
    prefix: string
  ): ReadingChallenge => {
    const passage =
      q.exampleEn && q.exampleEn.trim().length > 0
        ? q.exampleEn.trim()
        : `In "${story.titleVi}", the word "${q.word}" unlocks the ancient seal.`;
    return {
      id: `${baseId}_${tier}_${idx}`,
      skill: 'reading',
      tier,
      focusWord: q.word,
      focusMeaningVi: q.meaningVi,
      exampleEn: passage,
      passage,
      clueSubstring: q.word,
      question: `${prefix} "${q.word}" có nghĩa tiếng Việt là gì?`,
      options: [...q.options],
      correctIndex: q.correctIndex,
      explanationVi: `"${q.word}" có nghĩa là "${q.meaningVi}".`,
    };
  };

  const normalPool = story.questions.map((q, idx) =>
    toReadingChallenge(q, idx, 'normal', 'Trong cốt truyện này, từ')
  );
  const half = Math.max(1, Math.floor(story.questions.length / 2));
  const parryPool = [
    ...story.questions.slice(half),
    ...story.questions.slice(0, half),
  ].map((q, idx) => toReadingChallenge(q, idx, 'parry', 'ĐỠ ĐÒN! Từ'));
  const dodgePool = [...story.questions]
    .reverse()
    .map((q, idx) => toReadingChallenge(q, idx, 'dodge', 'NÉ ĐÒN! Chọn nghĩa của'));

  const heavyPool: WritingChallenge[] = story.questions.map((q, idx) => ({
    id: `${baseId}_heavy_${idx}`,
    skill: 'writing',
    tier: 'heavy',
    focusWord: q.word,
    focusMeaningVi: q.meaningVi,
    exampleEn:
      q.exampleEn || `I will use "${q.word}" to defeat ${story.bossName}.`,
    promptVi: `Trọng Kích Cốt Truyện: Viết 1 câu tiếng Anh có chứa từ "${q.word}" (${q.meaningVi}) để phá giáp ${story.bossName}!`,
    targetKeywords: [q.word],
    sampleAnswer:
      q.exampleEn || `The hero uses ${q.word} to protect the village.`,
  }));

  return {
    id: baseId,
    chapterId: theme.chapterId,
    stageNumber: 1,
    nameVi: story.bossName,
    subtitleEn: `${story.titleVi} · ${story.cefrLevel} · by ${story.authorName}`,
    kind: 'boss',
    sprite: theme.sprite,
    cefrLevel: story.cefrLevel,
    maxHp: theme.maxHp,
    atk: theme.atk,
    recommendedLevel:
      story.cefrLevel === 'B1-B2' ? 5 : story.cefrLevel === 'A2-B1' ? 3 : 1,
    rewardXp: alreadyCleared ? 40 : 95,
    rewardGold: alreadyCleared ? 20 : COMMUNITY_STORY_FIRST_CLEAR_REWARD.gold,
    rewardShards: alreadyCleared ? 1 : COMMUNITY_STORY_FIRST_CLEAR_REWARD.runeShards,
    lootPoolIds: [],
    isRepeatable: true,
    isAiGenerated: false,
    parryTimeSec: theme.parryTimeSec,
    dodgeTimeSec: theme.dodgeTimeSec,
    normalPool,
    heavyPool,
    parryPool,
    dodgePool,
  };
}

const FALLBACK_STORY_VOCAB: Array<{
  word: string;
  meaningVi: string;
  exampleEn: string;
}> = [
  {
    word: 'courage',
    meaningVi: 'lòng dũng cảm',
    exampleEn: 'The young knight showed great courage before the dragon.',
  },
  {
    word: 'ancient',
    meaningVi: 'cổ đại, xưa cũ',
    exampleEn: 'They discovered an ancient library hidden under the meadow.',
  },
  {
    word: 'whisper',
    meaningVi: 'lời thì thầm',
    exampleEn: 'A soft whisper guided the scholar through the dark corridor.',
  },
  {
    word: 'protect',
    meaningVi: 'bảo vệ',
    exampleEn: 'Our guild swore to protect the living words of Lexiconia.',
  },
  {
    word: 'journey',
    meaningVi: 'cuộc hành trình',
    exampleEn: 'Every great journey begins with a single honest word.',
  },
  {
    word: 'harmony',
    meaningVi: 'sự hòa hợp',
    exampleEn: 'Music and language returned in harmony across the town.',
  },
];

const FALLBACK_DISTRACTORS_VI = [
  'bỏ cuộc giữa chừng',
  'đóng băng vĩnh viễn',
  'lạc đường trong sương',
  'phá hủy cầu gỗ',
  'ngủ quên suốt đêm',
  'cơn bão cát lớn',
  'chiếc chìa khóa gỉ sét',
  'ngọn núi lửa tắt',
];

/**
 * Nạp nhanh 5–6 câu hỏi từ Sổ Từ Vựng Cá Nhân (`hero.lexicon`),
 * tự bù từ mẫu nếu Sổ Từ Vựng chưa đủ 5 từ.
 */
export function buildQuestionsFromLexicon(
  lexicon: Record<string, LexiconEntry>,
  targetCount = 6
): { questions: CommunityStoryQuestion[]; fromLexiconCount: number } {
  const safeCount = Math.max(
    COMMUNITY_STORY_MIN_QUESTIONS,
    Math.min(COMMUNITY_STORY_MAX_QUESTIONS, targetCount)
  );
  const entries = Object.values(lexicon ?? {})
    .filter((e) => e && e.word?.trim() && e.meaningVi?.trim())
    .sort((a, b) => (b.lastSeenAt ?? 0) - (a.lastSeenAt ?? 0));

  const picked: Array<{ word: string; meaningVi: string; exampleEn: string }> = [];
  const seen = new Set<string>();

  for (const e of entries) {
    if (picked.length >= safeCount) break;
    const key = e.word.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    picked.push({
      word: e.word.trim(),
      meaningVi: e.meaningVi.trim(),
      exampleEn:
        e.exampleEn?.trim() ||
        `We recall "${e.word.trim()}" during this guild adventure.`,
    });
  }

  const fromLexiconCount = picked.length;

  for (const fb of FALLBACK_STORY_VOCAB) {
    if (picked.length >= safeCount) break;
    if (seen.has(fb.word.toLowerCase())) continue;
    seen.add(fb.word.toLowerCase());
    picked.push(fb);
  }

  const allMeaningsPool = [
    ...entries.map((e) => e.meaningVi.trim()),
    ...FALLBACK_STORY_VOCAB.map((f) => f.meaningVi),
    ...FALLBACK_DISTRACTORS_VI,
  ];

  const questions: CommunityStoryQuestion[] = picked.map((item, idx) => {
    const distractors: string[] = [];
    for (const candidate of allMeaningsPool) {
      if (distractors.length >= 3) break;
      if (
        candidate &&
        candidate.toLowerCase() !== item.meaningVi.toLowerCase() &&
        !distractors.some((d) => d.toLowerCase() === candidate.toLowerCase())
      ) {
        distractors.push(candidate);
      }
    }
    while (distractors.length < 3) {
      distractors.push(`Phương án khác #${distractors.length + 1}`);
    }

    const correctIndex = idx % 4;
    const opts = [...distractors];
    opts.splice(correctIndex, 0, item.meaningVi);

    return {
      word: item.word,
      meaningVi: item.meaningVi,
      options: [opts[0], opts[1], opts[2], opts[3]],
      correctIndex,
      exampleEn: item.exampleEn,
    };
  });

  return { questions, fromLexiconCount };
}
