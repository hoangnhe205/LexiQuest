import { ENCOUNTERS } from '../data/gameData';
import type {
  ChapterId,
  ListeningChallenge,
  ReadingChallenge,
  TacticalHeroClassId,
} from '../types/game';

// ============================================================================
// HẰNG SỐ & KIỂU DỮ LIỆU PHÒNG ĐẤU THỜI GIAN THỰC (1V1 & CO-OP BOSS)
// ============================================================================

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 4;

export const REALTIME_ROUND_COUNT = 10;
export const REALTIME_ROUND_SECONDS = 12;
export const REALTIME_ROUND_MS = REALTIME_ROUND_SECONDS * 1000;

export const REALTIME_REWARD_GOLD = 100;
export const REALTIME_REWARD_SHARDS = 3;
export const REALTIME_DAILY_REWARD_LIMIT = 3;

export const COOP_SYNERGY_MULTIPLIER = 1.6;
export const PVP_SLOWER_COUNTER_FACTOR = 0.55;

export type RealtimeCefrBand = 'A1-A2' | 'A2-B1' | 'B1-B2';
export type RealtimeRoomMode = 'pvp_1v1' | 'coop_boss';

export interface RealtimePlayerInfo {
  id: string;
  name: string;
  heroClass: TacticalHeroClassId;
  level: number;
  atk: number;
  maxHp: number;
  ready: boolean;
  isHost: boolean;
}

export interface RealtimeMatchQuestion {
  id: string;
  skill: 'reading' | 'listening';
  cefrBand: RealtimeCefrBand;
  passage?: string;
  clueSubstring?: string;
  audioText?: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanationVi: string;
  focusWord: string;
  focusMeaningVi: string;
}

export interface PlayerRoundAnswer {
  selectedIndex: number | null;
  isCorrect: boolean;
  responseTimeMs: number;
}

export interface PvpRoundResolution {
  firstStriker: 'p1' | 'p2' | 'tie' | 'none';
  p1Correct: boolean;
  p2Correct: boolean;
  p1SpeedMultiplier: number;
  p2SpeedMultiplier: number;
  damageToP1: number;
  damageToP2: number;
  summaryVi: string;
}

export interface CoopRoundResolution {
  isSynergyStrike: boolean;
  synergyMultiplier: number;
  nextSharedCombo: number;
  p1Correct: boolean;
  p2Correct: boolean;
  p1Damage: number;
  p2Damage: number;
  totalDamageToBoss: number;
  bossAoeTriggered: boolean;
  bossDamageToP1: number;
  bossDamageToP2: number;
  summaryVi: string;
}

export interface CoopBossProfile {
  nameVi: string;
  subtitleEn: string;
  sprite: 'obsidian_dragon' | 'chronos' | 'slime_king';
  maxHp: number;
  atk: number;
}

// ============================================================================
// PRNG MULBERRY32 & SINH MÃ PHÒNG
// ============================================================================

/**
 * Bộ sinh số giả ngẫu nhiên Mulberry32 xác định (deterministic) trong [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Sinh mã phòng 4 ký tự in hoa dễ đọc (loại bỏ O/0/I/1).
 */
export function generateRoomCode(
  randomFn: () => number = Math.random
): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const idx = Math.floor(randomFn() * ROOM_CODE_ALPHABET.length);
    const safeIdx = Math.max(0, Math.min(ROOM_CODE_ALPHABET.length - 1, idx));
    code += ROOM_CODE_ALPHABET[safeIdx];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(raw: string): boolean {
  const code = normalizeRoomCode(raw);
  return /^[A-HJ-NP-Z2-9]{4}$/.test(code);
}

// ============================================================================
// RÚT BỘ CÂU HỎI CỐ ĐỊNH THEO HẠT GIỐNG (MULBERRY32)
// ============================================================================

const CEFR_BAND_TO_CHAPTER: Record<RealtimeCefrBand, ChapterId> = {
  'A1-A2': 'meadow',
  'A2-B1': 'clockwork',
  'B1-B2': 'citadel',
};

function isMultipleChoiceChallenge(
  ch: unknown
): ch is ReadingChallenge | ListeningChallenge {
  if (!ch || typeof ch !== 'object') return false;
  const obj = ch as Partial<ReadingChallenge & ListeningChallenge>;
  return (
    (obj.skill === 'reading' || obj.skill === 'listening') &&
    Array.isArray(obj.options) &&
    obj.options.length >= 2 &&
    typeof obj.correctIndex === 'number' &&
    typeof obj.question === 'string'
  );
}

function collectBandQuestions(
  cefrBand: RealtimeCefrBand
): Array<ReadingChallenge | ListeningChallenge> {
  const targetChapter = CEFR_BAND_TO_CHAPTER[cefrBand] ?? 'meadow';
  const primary: Array<ReadingChallenge | ListeningChallenge> = [];
  const fallback: Array<ReadingChallenge | ListeningChallenge> = [];
  const seenKeys = new Set<string>();

  for (const encounter of ENCOUNTERS) {
    const pools = [
      encounter.normalPool,
      encounter.heavyPool,
      encounter.parryPool,
      encounter.dodgePool,
    ];
    for (const pool of pools) {
      for (const ch of pool) {
        if (!isMultipleChoiceChallenge(ch)) continue;
        const dedupKey = `${ch.skill}::${ch.question.trim().toLowerCase()}::${ch.focusWord.toLowerCase()}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        if (encounter.chapterId === targetChapter) {
          primary.push(ch);
        } else {
          fallback.push(ch);
        }
      }
    }
  }

  return primary.length >= REALTIME_ROUND_COUNT
    ? primary
    : [...primary, ...fallback];
}

/**
 * Dùng PRNG Mulberry32 rút đúng `count` (mặc định 10) câu hỏi trắc nghiệm
 * (Reading/Listening/Grammar) từ ENCOUNTERS theo CEFR band.
 * Cả 2 máy chỉ cần chung `(cefrBand, seed)` sẽ nhận bộ câu hỏi & thứ tự đáp án y hệt nhau.
 */
export function buildSeededMatchQuestions(
  cefrBand: RealtimeCefrBand,
  seed: number,
  count: number = REALTIME_ROUND_COUNT
): RealtimeMatchQuestion[] {
  const pool = collectBandQuestions(cefrBand);
  const rng = mulberry32(seed);
  const indices = Array.from({ length: pool.length }, (_, i) => i);

  // Fisher-Yates shuffle bằng Mulberry32
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const safeCount = Math.max(1, Math.min(count, indices.length));
  const picked = indices.slice(0, safeCount);

  return picked.map((poolIdx, orderIdx) => {
    const raw = pool[poolIdx];
    // Xáo trộn 4 đáp án bằng chính luồng PRNG để tránh đáp án đúng luôn nằm ở A
    const indexedOpts = raw.options.map((text, idx) => ({
      text,
      isCorrect: idx === raw.correctIndex,
    }));
    for (let i = indexedOpts.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [indexedOpts[i], indexedOpts[j]] = [indexedOpts[j], indexedOpts[i]];
    }
    const newCorrectIndex = Math.max(
      0,
      indexedOpts.findIndex((o) => o.isCorrect)
    );

    if (raw.skill === 'reading') {
      return {
        id: `rt_${seed}_${orderIdx}_${raw.id}`,
        skill: 'reading',
        cefrBand,
        passage: raw.passage,
        clueSubstring: raw.clueSubstring,
        question: raw.question,
        options: indexedOpts.map((o) => o.text),
        correctIndex: newCorrectIndex,
        explanationVi: raw.explanationVi,
        focusWord: raw.focusWord,
        focusMeaningVi: raw.focusMeaningVi,
      };
    }

    return {
      id: `rt_${seed}_${orderIdx}_${raw.id}`,
      skill: 'listening',
      cefrBand,
      audioText: raw.audioText,
      question: raw.question,
      options: indexedOpts.map((o) => o.text),
      correctIndex: newCorrectIndex,
      explanationVi: raw.explanationVi,
      focusWord: raw.focusWord,
      focusMeaningVi: raw.focusMeaningVi,
    };
  });
}

// ============================================================================
// GIẢI QUYẾT LƯỢT ĐẤU 1V1 & CO-OP BOSS
// ============================================================================

/**
 * Hệ số tốc độ trả lời từ 1.0x (chậm nhất) đến 1.35x (nhanh nhất).
 */
export function computeSpeedMultiplier(
  responseTimeMs: number,
  maxTimeMs: number = REALTIME_ROUND_MS
): number {
  const safeMax = Math.max(1000, maxTimeMs);
  const clamped = Number.isFinite(responseTimeMs)
    ? Math.max(0, Math.min(safeMax, responseTimeMs))
    : safeMax;
  const speedRatio = 1 - clamped / safeMax;
  return Number((1 + speedRatio * 0.35).toFixed(3));
}

/**
 * Tính kết quả 1 lượt đấu 1v1 thời gian thực:
 * - Người trả lời đúng nhanh hơn ra đòn trước với hệ số tốc độ 1.0x..1.35x.
 * - Nếu cả 2 cùng đúng: người nhanh hơn gây sát thương mạnh hơn, người chậm hơn phản đòn nhẹ (55%).
 * - Nếu sai hoặc hết giờ: mất lượt gây sát thương.
 */
export function resolvePvpRound(
  p1Answer: PlayerRoundAnswer,
  p2Answer: PlayerRoundAnswer,
  p1Atk: number,
  p2Atk: number
): PvpRoundResolution {
  const safeP1Atk = Math.max(10, Number.isFinite(p1Atk) ? p1Atk : 25);
  const safeP2Atk = Math.max(10, Number.isFinite(p2Atk) ? p2Atk : 25);

  const p1Correct = Boolean(p1Answer.isCorrect);
  const p2Correct = Boolean(p2Answer.isCorrect);
  const p1SpeedMultiplier = p1Correct
    ? computeSpeedMultiplier(p1Answer.responseTimeMs)
    : 0;
  const p2SpeedMultiplier = p2Correct
    ? computeSpeedMultiplier(p2Answer.responseTimeMs)
    : 0;

  if (p1Correct && p2Correct) {
    const t1 = Math.max(0, p1Answer.responseTimeMs);
    const t2 = Math.max(0, p2Answer.responseTimeMs);

    if (t1 < t2) {
      const damageToP2 = Math.max(8, Math.round(safeP1Atk * p1SpeedMultiplier));
      const damageToP1 = Math.max(
        4,
        Math.round(safeP2Atk * p2SpeedMultiplier * PVP_SLOWER_COUNTER_FACTOR)
      );
      return {
        firstStriker: 'p1',
        p1Correct: true,
        p2Correct: true,
        p1SpeedMultiplier,
        p2SpeedMultiplier,
        damageToP1,
        damageToP2,
        summaryVi: `P1 ra đòn nhanh hơn (${(t1 / 1000).toFixed(1)}s · ${p1SpeedMultiplier.toFixed(2)}x) gây ${damageToP2} ST; P2 phản đòn nhẹ ${damageToP1} ST.`,
      };
    }

    if (t2 < t1) {
      const damageToP1 = Math.max(8, Math.round(safeP2Atk * p2SpeedMultiplier));
      const damageToP2 = Math.max(
        4,
        Math.round(safeP1Atk * p1SpeedMultiplier * PVP_SLOWER_COUNTER_FACTOR)
      );
      return {
        firstStriker: 'p2',
        p1Correct: true,
        p2Correct: true,
        p1SpeedMultiplier,
        p2SpeedMultiplier,
        damageToP1,
        damageToP2,
        summaryVi: `P2 ra đòn nhanh hơn (${(t2 / 1000).toFixed(1)}s · ${p2SpeedMultiplier.toFixed(2)}x) gây ${damageToP1} ST; P1 phản đòn nhẹ ${damageToP2} ST.`,
      };
    }

    // Hòa chính xác mili-giây
    const damageToP2 = Math.max(8, Math.round(safeP1Atk * p1SpeedMultiplier));
    const damageToP1 = Math.max(8, Math.round(safeP2Atk * p2SpeedMultiplier));
    return {
      firstStriker: 'tie',
      p1Correct: true,
      p2Correct: true,
      p1SpeedMultiplier,
      p2SpeedMultiplier,
      damageToP1,
      damageToP2,
      summaryVi: `Cả 2 ra đòn cùng lúc! P1 gây ${damageToP2} ST và P2 gây ${damageToP1} ST.`,
    };
  }

  if (p1Correct && !p2Correct) {
    const damageToP2 = Math.max(8, Math.round(safeP1Atk * p1SpeedMultiplier));
    return {
      firstStriker: 'p1',
      p1Correct: true,
      p2Correct: false,
      p1SpeedMultiplier,
      p2SpeedMultiplier: 0,
      damageToP1: 0,
      damageToP2,
      summaryVi: `P1 chuẩn xác (${p1SpeedMultiplier.toFixed(2)}x) giáng ${damageToP2} ST! P2 mất lượt.`,
    };
  }

  if (!p1Correct && p2Correct) {
    const damageToP1 = Math.max(8, Math.round(safeP2Atk * p2SpeedMultiplier));
    return {
      firstStriker: 'p2',
      p1Correct: false,
      p2Correct: true,
      p1SpeedMultiplier: 0,
      p2SpeedMultiplier,
      damageToP1,
      damageToP2: 0,
      summaryVi: `P2 chuẩn xác (${p2SpeedMultiplier.toFixed(2)}x) giáng ${damageToP1} ST! P1 mất lượt.`,
    };
  }

  return {
    firstStriker: 'none',
    p1Correct: false,
    p2Correct: false,
    p1SpeedMultiplier: 0,
    p2SpeedMultiplier: 0,
    damageToP1: 0,
    damageToP2: 0,
    summaryVi: 'Cả 2 đều trả lời chưa chính xác — lượt này hòa, không ai gây sát thương!',
  };
}

/**
 * Tạo cấu hình Boss Co-op Siêu Khó theo CEFR band và tổng ATK của đội.
 */
export function buildCoopBossProfile(
  cefrBand: RealtimeCefrBand,
  p1Atk: number,
  p2Atk: number
): CoopBossProfile {
  const teamAtk = Math.max(40, (p1Atk || 25) + (p2Atk || 25));
  if (cefrBand === 'B1-B2') {
    return {
      nameVi: 'Hắc Long Cộng Hưởng · Malakor Apex',
      subtitleEn: 'Co-op Super Boss · B1–B2',
      sprite: 'obsidian_dragon',
      maxHp: Math.round(teamAtk * 10.5),
      atk: 34,
    };
  }
  if (cefrBand === 'A2-B1') {
    return {
      nameVi: 'Cự Thần Thời Không · Chronos Duo',
      subtitleEn: 'Co-op Super Boss · A2–B1',
      sprite: 'chronos',
      maxHp: Math.round(teamAtk * 9.5),
      atk: 28,
    };
  }
  return {
    nameVi: 'Vua Slime Cổ Ngữ Khổng Lồ',
    subtitleEn: 'Co-op Super Boss · A1–A2',
    sprite: 'slime_king',
    maxHp: Math.round(teamAtk * 8.5),
    atk: 24,
  };
}

/**
 * Tính kết quả 1 lượt đấu Co-op Boss:
 * - Cả 2 cùng đúng: tăng sharedCombo + 1 & kích hoạt Đòn Hợp Kích (1.6x sát thương).
 * - Chỉ 1 người đúng: gây sát thương đơn lẻ, reset sharedCombo về 0, người sai chịu phản đòn nhẹ.
 * - Cả 2 cùng sai: reset sharedCombo về 0 & Boss tung đòn diện rộng (AoE) lên cả 2.
 */
export function resolveCoopRound(
  p1Answer: PlayerRoundAnswer,
  p2Answer: PlayerRoundAnswer,
  p1Atk: number,
  p2Atk: number,
  bossAtk: number,
  sharedCombo: number
): CoopRoundResolution {
  const safeP1Atk = Math.max(10, Number.isFinite(p1Atk) ? p1Atk : 25);
  const safeP2Atk = Math.max(10, Number.isFinite(p2Atk) ? p2Atk : 25);
  const safeBossAtk = Math.max(10, Number.isFinite(bossAtk) ? bossAtk : 26);
  const safeCombo = Number.isFinite(sharedCombo)
    ? Math.max(0, Math.floor(sharedCombo))
    : 0;

  const p1Correct = Boolean(p1Answer.isCorrect);
  const p2Correct = Boolean(p2Answer.isCorrect);

  if (p1Correct && p2Correct) {
    const p1Raw = Math.max(
      8,
      Math.round(safeP1Atk * computeSpeedMultiplier(p1Answer.responseTimeMs))
    );
    const p2Raw = Math.max(
      8,
      Math.round(safeP2Atk * computeSpeedMultiplier(p2Answer.responseTimeMs))
    );
    const p1Damage = Math.round(p1Raw * COOP_SYNERGY_MULTIPLIER);
    const p2Damage = Math.round(p2Raw * COOP_SYNERGY_MULTIPLIER);
    const totalDamageToBoss = p1Damage + p2Damage;
    const nextSharedCombo = safeCombo + 1;

    return {
      isSynergyStrike: true,
      synergyMultiplier: COOP_SYNERGY_MULTIPLIER,
      nextSharedCombo,
      p1Correct: true,
      p2Correct: true,
      p1Damage,
      p2Damage,
      totalDamageToBoss,
      bossAoeTriggered: false,
      bossDamageToP1: 0,
      bossDamageToP2: 0,
      summaryVi: `ĐÒN HỢP KÍCH 1.6x! Combo chung x${nextSharedCombo} — cả đội giáng ${totalDamageToBoss} ST chí mạng lên Boss!`,
    };
  }

  if (p1Correct && !p2Correct) {
    const p1Damage = Math.max(
      8,
      Math.round(safeP1Atk * computeSpeedMultiplier(p1Answer.responseTimeMs))
    );
    const bossDamageToP2 = Math.max(6, Math.round(safeBossAtk * 0.55));
    return {
      isSynergyStrike: false,
      synergyMultiplier: 1,
      nextSharedCombo: 0,
      p1Correct: true,
      p2Correct: false,
      p1Damage,
      p2Damage: 0,
      totalDamageToBoss: p1Damage,
      bossAoeTriggered: false,
      bossDamageToP1: 0,
      bossDamageToP2,
      summaryVi: `P1 gây ${p1Damage} ST lên Boss. P2 lỡ nhịp chịu ${bossDamageToP2} ST (Combo chung bị ngắt).`,
    };
  }

  if (!p1Correct && p2Correct) {
    const p2Damage = Math.max(
      8,
      Math.round(safeP2Atk * computeSpeedMultiplier(p2Answer.responseTimeMs))
    );
    const bossDamageToP1 = Math.max(6, Math.round(safeBossAtk * 0.55));
    return {
      isSynergyStrike: false,
      synergyMultiplier: 1,
      nextSharedCombo: 0,
      p1Correct: false,
      p2Correct: true,
      p1Damage: 0,
      p2Damage,
      totalDamageToBoss: p2Damage,
      bossAoeTriggered: false,
      bossDamageToP1,
      bossDamageToP2: 0,
      summaryVi: `P2 gây ${p2Damage} ST lên Boss. P1 lỡ nhịp chịu ${bossDamageToP1} ST (Combo chung bị ngắt).`,
    };
  }

  // Cả 2 cùng sai -> Boss phản đòn diện rộng (AoE)
  const aoeDmg = Math.round(safeBossAtk);
  return {
    isSynergyStrike: false,
    synergyMultiplier: 0,
    nextSharedCombo: 0,
    p1Correct: false,
    p2Correct: false,
    p1Damage: 0,
    p2Damage: 0,
    totalDamageToBoss: 0,
    bossAoeTriggered: true,
    bossDamageToP1: aoeDmg,
    bossDamageToP2: aoeDmg,
    summaryVi: `Cả 2 đều sai! Boss gầm thét tung đòn diện rộng gây ${aoeDmg} ST lên toàn đội!`,
  };
}
