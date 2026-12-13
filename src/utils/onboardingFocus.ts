import { ENCOUNTERS } from '../data/gameData';
import type { HeroSaveState } from '../types/game';

export type RecommendedActionId =
  | 'purify_cursed'
  | 'campaign_next'
  | 'open_gacha';

export interface RecommendedNextAction {
  id: RecommendedActionId;
  icon: string;
  badgeVi: string;
  badgeEn: string;
  titleVi: string;
  titleEn: string;
  descriptionVi: string;
  descriptionEn: string;
  ctaVi: string;
  ctaEn: string;
  accentClass: string;
  showInTownBanner: boolean;
  clearedCount: number;
  cursedCount: number;
  nextStageNumber: number;
}

/**
 * Pure onboarding focus helper for the first 3 minutes of play:
 * - >= 3 cursed words -> prioritize Shadow Mimic SRS purification
 * - < 3 cleared stages -> focus on clearing the next campaign stage toward Milestone 1
 * - >= 3 cleared stages and Gacha not yet pulled (or early tickets unused) -> open Summon Altar & Canvas visuals
 * - Otherwise -> continue campaign (banner stays visible until Lv > 3 and >= 8 cleared stages)
 */
export function getNextRecommendedAction(
  hero: HeroSaveState
): RecommendedNextAction {
  const clearedCount = new Set(
    Array.isArray(hero.clearedNodeIds) ? hero.clearedNodeIds : []
  ).size;
  const cursedCount = Array.isArray(hero.cursedQueue)
    ? hero.cursedQueue.length
    : 0;
  const level =
    typeof hero.level === 'number' && Number.isFinite(hero.level)
      ? Math.max(1, Math.floor(hero.level))
      : 1;
  const gachaTotalPulls =
    typeof hero.gachaTotalPulls === 'number' && Number.isFinite(hero.gachaTotalPulls)
      ? Math.max(0, Math.floor(hero.gachaTotalPulls))
      : 0;
  const summonTickets =
    typeof hero.summonTickets === 'number' && Number.isFinite(hero.summonTickets)
      ? Math.max(0, Math.floor(hero.summonTickets))
      : 0;

  const totalStages = Math.max(1, ENCOUNTERS.length);
  const nextStageNumber = Math.min(clearedCount + 1, totalStages);

  if (cursedCount >= 3) {
    return {
      id: 'purify_cursed',
      icon: '👻',
      badgeVi: `${cursedCount} TỪ BỊ NGUYỀN`,
      badgeEn: `${cursedCount} CURSED WORDS`,
      titleVi: 'Thanh tẩy Quái Bóng Tối SRS',
      titleEn: 'Purify Shadow Mimic (SRS Review)',
      descriptionVi: `Bạn đang có ${cursedCount} từ từng trả lời sai trong Hàng Chờ SRS. Đánh Quái Bóng Tối để ôn nhanh và nhận thưởng thanh tẩy!`,
      descriptionEn: `You have ${cursedCount} missed words waiting in your SRS queue. Challenge the Shadow Mimic now to lock them in and earn bonus loot!`,
      ctaVi: '👻 Thanh Tẩy Ngay →',
      ctaEn: '👻 Purify Now →',
      accentClass: 'border-violet-400/80 bg-gradient-to-r from-[#1a1530] via-[#221b3f] to-[#14192a]',
      showInTownBanner: true,
      clearedCount,
      cursedCount,
      nextStageNumber,
    };
  }

  if (clearedCount < 3) {
    const remainingToUnlock = 3 - clearedCount;
    return {
      id: 'campaign_next',
      icon: '⚔️',
      badgeVi: `ẢI ${nextStageNumber}/${totalStages} · CẤP ${level}`,
      badgeEn: `STAGE ${nextStageNumber}/${totalStages} · LV.${level}`,
      titleVi: `Tiếp tục Chiến Dịch — Đánh Ải ${nextStageNumber}`,
      titleEn: `Continue Campaign — Clear Stage ${nextStageNumber}`,
      descriptionVi: `Vượt thêm ${remainingToUnlock} ải nữa để mở khóa Lò Rèn, Đài Triệu Hồi 300 Cổ Vật Gacha & Hầm Ngục Tài Liệu!`,
      descriptionEn: `Clear ${remainingToUnlock} more stage(s) to unlock the Forge, 300-Relic Gacha Altar & Real-Doc Dungeon!`,
      ctaVi: `⚔️ Đánh Ải ${nextStageNumber} →`,
      ctaEn: `⚔️ Fight Stage ${nextStageNumber} →`,
      accentClass: 'border-amber-400/80 bg-gradient-to-r from-[#1f1a14] via-[#292116] to-[#14192a]',
      showInTownBanner: true,
      clearedCount,
      cursedCount,
      nextStageNumber,
    };
  }

  if (gachaTotalPulls === 0 || (clearedCount <= 5 && summonTickets > 0)) {
    return {
      id: 'open_gacha',
      icon: '🎟️',
      badgeVi: summonTickets > 0 ? `${summonTickets} VÉ TRIỆU HỒI` : 'ĐÃ MỞ GACHA',
      badgeEn: summonTickets > 0 ? `${summonTickets} SUMMON TICKETS` : 'GACHA UNLOCKED',
      titleVi: 'Mở Đài Triệu Hồi & Thử Ngoại Trang Mới',
      titleEn: 'Open Summon Altar & Try Live Equipment Visuals',
      descriptionVi:
        summonTickets > 0
          ? `Bạn vừa mở khóa Mốc 1 và đang có ${summonTickets} Vé Triệu Hồi! Hãy quay 300 Cổ Vật Gacha và mặc trang bị để xem thay đổi trực tiếp trên Canvas.`
          : 'Đài Triệu Hồi 300 Cổ Vật đã mở! Ghé xem kho Cổ Vật Gacha hoặc rèn đồ mới để thay đổi ngoại trang Hiệp Sĩ trên Canvas.',
      descriptionEn:
        summonTickets > 0
          ? `Milestone 1 is unlocked and you have ${summonTickets} Summon Ticket(s)! Pull from 300 Gacha Relics and equip gear to see live Canvas visuals.`
          : 'The 300-Relic Summon Altar is now open! Check your Gacha relics or equip gear to customize your Knight on Canvas.',
      ctaVi: '✨ Mở Đài Triệu Hồi →',
      ctaEn: '✨ Open Summon Altar →',
      accentClass: 'border-sky-400/80 bg-gradient-to-r from-[#131d32] via-[#172640] to-[#14192a]',
      showInTownBanner: true,
      clearedCount,
      cursedCount,
      nextStageNumber,
    };
  }

  return {
    id: 'campaign_next',
    icon: '🧭',
    badgeVi: `ẢI ${nextStageNumber}/${totalStages} · CẤP ${level}`,
    badgeEn: `STAGE ${nextStageNumber}/${totalStages} · LV.${level}`,
    titleVi: `Tiến tới Ải ${nextStageNumber} Chiến Dịch`,
    titleEn: `Advance to Campaign Stage ${nextStageNumber}`,
    descriptionVi:
      clearedCount < 8
        ? `Còn ${8 - clearedCount} ải nữa sẽ mở Quảng Trường Học Giả (Đền Chức Nghiệp, LexiPass, Shadowing AI & Biên Niên Sử).`
        : 'Tiếp tục chinh phục 108 ải chiến dịch hoặc thử sức các đấu trường mới trong Thị Trấn.',
    descriptionEn:
      clearedCount < 8
        ? `${8 - clearedCount} more stage(s) to unlock the Scholar Plaza (Class Temple, LexiPass, AI Shadowing & Story Chronicles).`
        : 'Keep conquering the 108-stage campaign or explore Town Hub arenas.',
    ctaVi: `⚔️ Đánh Ải ${nextStageNumber} →`,
    ctaEn: `⚔️ Fight Stage ${nextStageNumber} →`,
    accentClass: 'border-emerald-400/75 bg-gradient-to-r from-[#132220] via-[#172c28] to-[#14192a]',
    showInTownBanner: level <= 3 || clearedCount < 8,
    clearedCount,
    cursedCount,
    nextStageNumber,
  };
}
