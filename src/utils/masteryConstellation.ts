import type { HeroSaveState } from '../types/game';
import { GRAMMAR_SCROLLS } from '../data/grammarScrolls';

export type ConstellationClusterId =
  | 'vocab_core'
  | 'listening_audio'
  | 'speaking_pronunciation'
  | 'writing_expression'
  | 'grammar_precision'
  | 'applied_career';

export type ConstellationStarRank = 'dim' | 'spark' | 'radiant' | 'astral';

export type ConstellationRecommendedAction =
  | 'flashcard'
  | 'podcast'
  | 'shadowing'
  | 'scroll_debugger'
  | 'roleplay'
  | 'cefr_exam';

export interface MasteryCluster {
  id: ConstellationClusterId;
  nameVi: string;
  shortLabelVi: string;
  score: number; // 0..100
  rank: ConstellationStarRank;
  metricsSummaryVi: string;
  adviceVi: string;
  recommendedAction: ConstellationRecommendedAction;
  actionLabelVi: string;
  accentColor: string;
}

export interface MasteryConstellationResult {
  overallMastery: number; // 0..100
  clusters: MasteryCluster[];
  strongestCluster: MasteryCluster;
  weakestCluster: MasteryCluster;
}

export const STAR_RANK_META: Record<
  ConstellationStarRank,
  { labelVi: string; color: string; glowOpacity: number }
> = {
  dim: { labelVi: 'Mờ Nhạt', color: '#64748b', glowOpacity: 0.25 },
  spark: { labelVi: 'Tia Sáng', color: '#38bdf8', glowOpacity: 0.55 },
  radiant: { labelVi: 'Rực Rỡ', color: '#f59e0b', glowOpacity: 0.8 },
  astral: { labelVi: 'Tinh Tú', color: '#c084fc', glowOpacity: 1 },
};

function clamp100(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function resolveStarRank(score: number): ConstellationStarRank {
  if (score >= 85) return 'astral';
  if (score >= 60) return 'radiant';
  if (score >= 30) return 'spark';
  return 'dim';
}

export function computeMasteryConstellation(
  hero: HeroSaveState
): MasteryConstellationResult {
  const lexiconEntries = Object.values(hero.lexicon ?? {});
  const vocabCount = lexiconEntries.length;
  const cursedCount = Array.isArray(hero.cursedQueue) ? hero.cursedQueue.length : 0;
  const purifiedCount = hero.telemetry?.purifiedCount ?? 0;

  // 1. Từ Vựng Cốt Lõi (lexicon + tỷ lệ sạch cursedQueue)
  const vocabVolumeScore = Math.min(70, (vocabCount / 60) * 70);
  const cleanRatio =
    vocabCount + cursedCount > 0
      ? Math.max(0, 1 - cursedCount / Math.max(1, vocabCount + cursedCount))
      : vocabCount === 0 && cursedCount === 0
        ? 0
        : 0;
  const vocabCleanScore = vocabCount > 0 ? cleanRatio * 20 : 0;
  const vocabPurifyBonus = Math.min(10, purifiedCount * 2);
  const vocabScore = clamp100(vocabVolumeScore + vocabCleanScore + vocabPurifyBonus);

  // 2. Nghe & Phản Xạ (telemetry.listening + độ chính xác + CEFR listening)
  const listenTotal = hero.telemetry?.listening?.total ?? 0;
  const listenCorrect = hero.telemetry?.listening?.correct ?? 0;
  const listenAcc = listenTotal > 0 ? listenCorrect / listenTotal : 0;
  const latestCefr = hero.cefrExamHistory?.[0];
  const cefrListen = latestCefr?.skillScores?.listening ?? 0;
  const listenVolume = Math.min(45, (listenTotal / 30) * 45);
  const listenQuality = listenTotal > 0 ? listenAcc * 45 : 0;
  const listenCefrBonus = Math.min(10, (cefrListen / 100) * 10);
  const listeningScore = clamp100(listenVolume + listenQuality + listenCefrBonus);

  // 3. Phát Âm & Nói (telemetry.speaking + pronunciationStats avg + roleplaySessionsCompleted)
  const speakTotal = hero.telemetry?.speaking?.total ?? 0;
  const speakCorrect = hero.telemetry?.speaking?.correct ?? 0;
  const speakAcc = speakTotal > 0 ? speakCorrect / speakTotal : 0;
  const pronStats = hero.pronunciationStats;
  const pronSessions = pronStats?.sessionsCompleted ?? 0;
  const pronAvg =
    pronSessions > 0 ? (pronStats?.totalScore ?? 0) / pronSessions : 0;
  const roleplaySessions = hero.roleplaySessionsCompleted ?? 0;

  const speakBattlePart =
    Math.min(20, (speakTotal / 15) * 20) + (speakTotal > 0 ? speakAcc * 15 : 0);
  const pronPart =
    pronSessions > 0
      ? Math.min(15, pronSessions * 3) + (pronAvg / 100) * 35
      : 0;
  const roleplayPart = Math.min(15, roleplaySessions * 5);
  const speakingScore = clamp100(speakBattlePart + pronPart + roleplayPart);

  // 4. Viết & Diễn Đạt (telemetry.writing + điểm Writing trong cefrExamHistory)
  const writeTotal = hero.telemetry?.writing?.total ?? 0;
  const writeAvg =
    writeTotal > 0 ? (hero.telemetry?.writing?.totalScore ?? 0) / writeTotal : 0;
  const cefrWrite = latestCefr?.skillScores?.writing ?? 0;
  const writeVolume = Math.min(35, (writeTotal / 20) * 35);
  const writeQuality = writeTotal > 0 ? (writeAvg / 100) * 45 : 0;
  const writeCefrBonus = Math.min(20, (cefrWrite / 100) * 20);
  const writingScore = clamp100(writeVolume + writeQuality + writeCefrBonus);

  // 5. Ngữ Pháp & Sửa Lỗi (grammarDebugStats + syntaxBreaks + điểm Grammar CEFR)
  const dbgStats = hero.grammarDebugStats;
  const clearedScrollCount = new Set(dbgStats?.clearedScrollIds ?? []).size;
  const dbgFixed = dbgStats?.totalFixedBugs ?? 0;
  const dbgAttempts = dbgStats?.totalAttempts ?? 0;
  const dbgAcc = dbgAttempts > 0 ? Math.min(1, dbgFixed / dbgAttempts) : 0;
  const syntaxBreaks = hero.telemetry?.syntaxBreaks ?? 0;
  const cefrGrammar = latestCefr?.skillScores?.grammar ?? 0;

  const scrollCoverage = Math.min(
    45,
    (clearedScrollCount / Math.max(1, GRAMMAR_SCROLLS.length)) * 45
  );
  const scrollPrecision = dbgAttempts > 0 ? dbgAcc * 25 : 0;
  const syntaxPart = Math.min(15, syntaxBreaks * 1.5);
  const grammarCefrBonus = Math.min(15, (cefrGrammar / 100) * 15);
  const grammarScore = clamp100(
    scrollCoverage + scrollPrecision + syntaxPart + grammarCefrBonus
  );

  // 6. Thực Chiến & Thi Cử (cefrExamHistory, goalTrack, unwrittenIslandsCleared, labyrinthClears)
  const cefrExamsCount = hero.cefrExamHistory?.length ?? 0;
  const bestCefrOverall = (hero.cefrExamHistory ?? []).reduce(
    (max, item) => Math.max(max, item.overallScore ?? 0),
    0
  );
  const goalDays = hero.goalTrack?.completedDays?.length ?? 0;
  const unwrittenClears = hero.unwrittenIslandsCleared ?? 0;
  const labClears = hero.labyrinthClears ?? 0;

  const cefrPart =
    cefrExamsCount > 0 ? Math.min(40, (bestCefrOverall / 100) * 35 + 5) : 0;
  const goalPart = Math.min(30, (goalDays / 15) * 30);
  const endgamePart = Math.min(30, unwrittenClears * 6 + labClears * 8);
  const appliedScore = clamp100(cefrPart + goalPart + endgamePart);

  const clusters: MasteryCluster[] = [
    {
      id: 'vocab_core',
      nameVi: 'Từ Vựng Cốt Lõi',
      shortLabelVi: 'Từ Vựng',
      score: vocabScore,
      rank: resolveStarRank(vocabScore),
      metricsSummaryVi: `${vocabCount} từ trong Sổ Từ Vựng · ${cursedCount} từ bị nguyền cần thanh tẩy`,
      adviceVi:
        'Ôn Flashcard Blitz & SRS trong Sổ Từ Vựng để giữ trí nhớ dài hạn và xóa sạch Từ Bị Nguyền.',
      recommendedAction: 'flashcard',
      actionLabelVi: 'Mở Sổ Từ Vựng & Flashcard →',
      accentColor: '#10b981',
    },
    {
      id: 'listening_audio',
      nameVi: 'Nghe & Phản Xạ',
      shortLabelVi: 'Nghe',
      score: listeningScore,
      rank: resolveStarRank(listeningScore),
      metricsSummaryVi:
        listenTotal > 0
          ? `${listenCorrect}/${listenTotal} câu nghe chuẩn (${Math.round(listenAcc * 100)}%)`
          : 'Chưa có nhiều lượt nghe phản xạ trong trận đấu',
      adviceVi:
        'Bật Đài Nghe Rảnh Tay (Podcast) để tắm tai tiếng Anh liên tục và tăng tốc độ phản xạ nghe.',
      recommendedAction: 'podcast',
      actionLabelVi: 'Mở Đài Podcast Nghe Rảnh Tay →',
      accentColor: '#38bdf8',
    },
    {
      id: 'speaking_pronunciation',
      nameVi: 'Phát Âm & Nói',
      shortLabelVi: 'Phát Âm',
      score: speakingScore,
      rank: resolveStarRank(speakingScore),
      metricsSummaryVi: `${pronSessions} lượt Shadowing AI (TB ${Math.round(pronAvg)}đ) · ${roleplaySessions} phiên nhập vai · ${speakTotal} lần Voice`,
      adviceVi:
        'Vào Phòng Luyện Shadowing & Soi Phát Âm AI để chỉnh âm cuối, trọng âm và ngữ điệu tự nhiên.',
      recommendedAction: 'shadowing',
      actionLabelVi: 'Mở Phòng Luyện Shadowing AI →',
      accentColor: '#c084fc',
    },
    {
      id: 'writing_expression',
      nameVi: 'Viết & Diễn Đạt',
      shortLabelVi: 'Viết',
      score: writingScore,
      rank: resolveStarRank(writingScore),
      metricsSummaryVi:
        writeTotal > 0
          ? `${writeTotal} câu Trọng Kích Viết (TB ${Math.round(writeAvg)}đ)${cefrWrite ? ` · CEFR Writing ${cefrWrite}đ` : ''}`
          : 'Chưa có nhiều dữ liệu luyện viết câu & hội thoại thực chiến',
      adviceVi:
        'Ghé Quán Trọ AI luyện diễn đạt câu hoàn chỉnh qua 5 lượt hội thoại thực chiến cùng NPC.',
      recommendedAction: 'roleplay',
      actionLabelVi: 'Mở Quán Trọ Hội Thoại AI →',
      accentColor: '#f43f5e',
    },
    {
      id: 'grammar_precision',
      nameVi: 'Ngữ Pháp & Sửa Lỗi',
      shortLabelVi: 'Ngữ Pháp',
      score: grammarScore,
      rank: resolveStarRank(grammarScore),
      metricsSummaryVi: `Thanh tẩy ${clearedScrollCount}/${GRAMMAR_SCROLLS.length} Cuộn Sớ (${Math.round(dbgAcc * 100)}% chính xác) · ${syntaxBreaks} phá giáp cú pháp`,
      adviceVi:
        'Vào Thợ Săn Lỗi Ngữ Pháp (Scroll Debugger) để săn các bẫy thì, giới từ, từ loại và hòa hợp chủ-vị.',
      recommendedAction: 'scroll_debugger',
      actionLabelVi: 'Mở Thợ Săn Lỗi Ngữ Pháp →',
      accentColor: '#f59e0b',
    },
    {
      id: 'applied_career',
      nameVi: 'Thực Chiến & Thi Cử',
      shortLabelVi: 'Thực Chiến',
      score: appliedScore,
      rank: resolveStarRank(appliedScore),
      metricsSummaryVi: `${cefrExamsCount} lần thi CEFR · ${goalDays}/30 ngày Lộ Trình · ${labClears} lần phá Mê Cung`,
      adviceVi:
        'Thử sức bài thi chuẩn hóa Sát Hạch CEFR 5 kỹ năng để đo trình độ tổng thể và nhận Chứng Chỉ PNG.',
      recommendedAction: 'cefr_exam',
      actionLabelVi: 'Mở Phòng Sát Hạch CEFR →',
      accentColor: '#22d3ee',
    },
  ];

  const overallMastery = clamp100(
    clusters.reduce((acc, c) => acc + c.score, 0) / clusters.length
  );

  let strongestCluster = clusters[0];
  let weakestCluster = clusters[0];
  for (const cluster of clusters) {
    if (cluster.score > strongestCluster.score) {
      strongestCluster = cluster;
    }
    if (cluster.score < weakestCluster.score) {
      weakestCluster = cluster;
    }
  }

  return {
    overallMastery,
    clusters,
    strongestCluster,
    weakestCluster,
  };
}
