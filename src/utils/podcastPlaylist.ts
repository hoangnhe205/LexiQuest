import type { CustomDungeonDeck, HeroSaveState } from '../types/game';
import { getTopWeakWords } from './learningAnalytics';

export type PodcastSource = 'cursed' | 'weakest' | 'lexicon' | 'custom_dungeons';

export interface PodcastTrack {
  id: string;
  word: string;
  phonetic: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi?: string;
  sourceLabelVi: string;
  isFallback?: boolean;
}

export const CUSTOM_DECK_STORAGE_KEY = 'lexiquest_custom_deck_dungeons_v1';

export const PODCAST_SOURCE_META: ReadonlyArray<{
  id: PodcastSource;
  labelVi: string;
  shortDescVi: string;
}> = [
  {
    id: 'cursed',
    labelVi: 'Từ Bị Nguyền',
    shortDescVi: 'Ôn lại các từ đang bị nguyền trong hàng chờ thanh tẩy',
  },
  {
    id: 'weakest',
    labelVi: 'Hay Sai Nhất',
    shortDescVi: 'Ưu tiên các từ có tỷ lệ trả lời sai cao nhất của bạn',
  },
  {
    id: 'lexicon',
    labelVi: 'Toàn Bộ Sổ Từ',
    shortDescVi: 'Phát lần lượt kho từ vựng bạn đã mở khóa qua các trận đấu',
  },
  {
    id: 'custom_dungeons',
    labelVi: 'Hầm Ngục AI',
    shortDescVi: 'Gom từ vựng từ các Hầm Ngục AI đã lưu trên thiết bị',
  },
];

/**
 * Bộ 10 từ mẫu CEFR (A2–B2) dự phòng để người chơi mới có thể trải nghiệm
 * Chế độ Nghe Rảnh Tay ngay lập tức khi kho từ vựng còn trống.
 */
export const FALLBACK_CEFR_TRACKS: readonly PodcastTrack[] = [
  {
    id: 'fallback_resilient',
    word: 'resilient',
    phonetic: '/rɪˈzɪl.jənt/',
    meaningVi: 'kiên cường, bền bỉ, nhanh hồi phục',
    exampleEn: 'A resilient knight learns from every mistake and rises stronger.',
    exampleVi: 'Một hiệp sĩ kiên cường học từ mọi sai lầm và đứng dậy mạnh mẽ hơn.',
    sourceLabelVi: 'Mẫu CEFR B2',
    isFallback: true,
  },
  {
    id: 'fallback_clarify',
    word: 'clarify',
    phonetic: '/ˈklær.ɪ.faɪ/',
    meaningVi: 'làm rõ, giải thích minh bạch',
    exampleEn: 'Could you clarify the deadline for this project?',
    exampleVi: 'Bạn có thể làm rõ hạn chót cho dự án này không?',
    sourceLabelVi: 'Mẫu CEFR B1',
    isFallback: true,
  },
  {
    id: 'fallback_negotiate',
    word: 'negotiate',
    phonetic: '/nɪˈɡəʊ.ʃi.eɪt/',
    meaningVi: 'đàm phán, thương lượng',
    exampleEn: 'We need to negotiate a fair price with the merchant.',
    exampleVi: 'Chúng ta cần thương lượng một mức giá hợp lý với thương nhân.',
    sourceLabelVi: 'Mẫu CEFR B1',
    isFallback: true,
  },
  {
    id: 'fallback_efficient',
    word: 'efficient',
    phonetic: '/ɪˈfɪʃ.ənt/',
    meaningVi: 'hiệu quả, tối ưu công sức',
    exampleEn: 'Listening while commuting is an efficient way to review vocabulary.',
    exampleVi: 'Nghe lúc di chuyển là một cách hiệu quả để ôn từ vựng.',
    sourceLabelVi: 'Mẫu CEFR B1',
    isFallback: true,
  },
  {
    id: 'fallback_collaborate',
    word: 'collaborate',
    phonetic: '/kəˈlæb.ə.reɪt/',
    meaningVi: 'hợp tác, cộng tác cùng nhau',
    exampleEn: 'Guild members collaborate to defeat the weekly world boss.',
    exampleVi: 'Các thành viên bang hội hợp tác để đánh bại Boss Thế Giới hàng tuần.',
    sourceLabelVi: 'Mẫu CEFR B2',
    isFallback: true,
  },
  {
    id: 'fallback_consistent',
    word: 'consistent',
    phonetic: '/kənˈsɪs.tənt/',
    meaningVi: 'kiên định, đều đặn, nhất quán',
    exampleEn: 'Consistent daily practice beats cramming before an exam.',
    exampleVi: 'Luyện tập đều đặn mỗi ngày luôn hiệu quả hơn học nhồi nhét trước kỳ thi.',
    sourceLabelVi: 'Mẫu CEFR B2',
    isFallback: true,
  },
  {
    id: 'fallback_itinerary',
    word: 'itinerary',
    phonetic: '/aɪˈtɪn.ər.ər.i/',
    meaningVi: 'lịch trình chuyến đi, hành trình',
    exampleEn: 'Please check the travel itinerary before boarding the train.',
    exampleVi: 'Vui lòng kiểm tra lịch trình chuyến đi trước khi lên tàu.',
    sourceLabelVi: 'Mẫu CEFR B2',
    isFallback: true,
  },
  {
    id: 'fallback_deadline',
    word: 'deadline',
    phonetic: '/ˈded.laɪn/',
    meaningVi: 'hạn chót hoàn thành công việc',
    exampleEn: 'The team finished the report two hours ahead of the deadline.',
    exampleVi: 'Cả nhóm đã hoàn thành báo cáo sớm hơn hạn chót hai tiếng.',
    sourceLabelVi: 'Mẫu CEFR A2',
    isFallback: true,
  },
  {
    id: 'fallback_implement',
    word: 'implement',
    phonetic: '/ˈɪm.plɪ.ment/',
    meaningVi: 'triển khai, áp dụng vào thực tế',
    exampleEn: 'Engineers will implement the new audio feature this afternoon.',
    exampleVi: 'Các kỹ sư sẽ triển khai tính năng âm thanh mới vào chiều nay.',
    sourceLabelVi: 'Mẫu CEFR B2',
    isFallback: true,
  },
  {
    id: 'fallback_perspective',
    word: 'perspective',
    phonetic: '/pəˈspek.tɪv/',
    meaningVi: 'góc nhìn, quan điểm',
    exampleEn: 'Reading ancient diaries gave the scholar a fresh perspective.',
    exampleVi: 'Đọc những trang nhật ký cổ đã mang lại cho học giả một góc nhìn mới mẻ.',
    sourceLabelVi: 'Mẫu CEFR B2',
    isFallback: true,
  },
];

function cloneFallbackTracks(): PodcastTrack[] {
  return FALLBACK_CEFR_TRACKS.map((track) => ({ ...track }));
}

export function loadCustomDungeonsFromStorage(): CustomDungeonDeck[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CUSTOM_DECK_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (d): d is CustomDungeonDeck =>
        Boolean(d && typeof d === 'object' && Array.isArray(d.words))
    );
  } catch {
    return [];
  }
}

function normalizeWordKey(word: string): string {
  return word.trim().toLowerCase().replace(/\s+/g, ' ');
}

function dedupeTracks(rawTracks: PodcastTrack[]): PodcastTrack[] {
  const seen = new Set<string>();
  const out: PodcastTrack[] = [];

  for (const track of rawTracks) {
    const cleanWord = track.word.trim();
    if (!cleanWord) continue;
    const key = normalizeWordKey(cleanWord);
    if (seen.has(key)) continue;
    seen.add(key);

    out.push({
      ...track,
      word: cleanWord,
      phonetic: track.phonetic.trim(),
      meaningVi: track.meaningVi.trim() || 'Chưa có nghĩa tiếng Việt',
      exampleEn:
        track.exampleEn.trim() ||
        `Practice using the word "${cleanWord}" in a sentence.`,
      exampleVi: track.exampleVi?.trim() || undefined,
    });
  }

  return out;
}

/**
 * Xây dựng danh sách phát Nghe Rảnh Tay (Audio Podcast) từ nguồn chỉ định,
 * tự động khử trùng lặp từ vựng và rơi về bộ 10 từ mẫu CEFR nếu nguồn rỗng.
 */
export function buildPodcastPlaylist(
  hero: HeroSaveState,
  source: PodcastSource,
  customDungeons?: unknown[]
): PodcastTrack[] {
  const lexicon = hero.lexicon ?? {};
  const collected: PodcastTrack[] = [];

  if (source === 'cursed') {
    for (const item of hero.cursedQueue ?? []) {
      const word = item.word?.trim() || item.challenge?.focusWord?.trim() || '';
      if (!word) continue;
      const lexMatch = lexicon[word.toLowerCase()];
      collected.push({
        id: `cursed_${item.id || normalizeWordKey(word)}`,
        word,
        phonetic: item.challenge?.focusPhonetic || lexMatch?.phonetic || '',
        meaningVi:
          item.meaningVi ||
          item.challenge?.focusMeaningVi ||
          lexMatch?.meaningVi ||
          '',
        exampleEn: item.challenge?.exampleEn || lexMatch?.exampleEn || '',
        sourceLabelVi: 'Từ Bị Nguyền',
      });
    }
  } else if (source === 'weakest') {
    const weakStats = getTopWeakWords(lexicon, 40);
    for (const stat of weakStats) {
      collected.push({
        id: `weak_${stat.key}`,
        word: stat.entry.word,
        phonetic: stat.entry.phonetic || '',
        meaningVi: stat.entry.meaningVi,
        exampleEn: stat.entry.exampleEn,
        sourceLabelVi: `Sai ${stat.wrongRatePct}%`,
      });
    }
  } else if (source === 'lexicon') {
    const entries = Object.entries(lexicon).sort(
      (a, b) => (b[1]?.lastSeenAt ?? 0) - (a[1]?.lastSeenAt ?? 0)
    );
    for (const [key, entry] of entries) {
      if (!entry?.word) continue;
      collected.push({
        id: `lex_${key}`,
        word: entry.word,
        phonetic: entry.phonetic || '',
        meaningVi: entry.meaningVi,
        exampleEn: entry.exampleEn,
        sourceLabelVi: entry.monsterSourceVi || 'Sổ Từ Vựng',
      });
    }
  } else if (source === 'custom_dungeons') {
    const decks = Array.isArray(customDungeons)
      ? customDungeons
      : loadCustomDungeonsFromStorage();

    for (const rawDeck of decks) {
      if (!rawDeck || typeof rawDeck !== 'object') continue;
      const deck = rawDeck as Partial<CustomDungeonDeck> & {
        words?: Array<{
          word?: string;
          ipa?: string;
          phonetic?: string;
          meaningVi?: string;
          exampleEn?: string;
          exampleVi?: string;
        }>;
      };
      const deckTitle =
        typeof deck.dungeonTitle === 'string' && deck.dungeonTitle.trim()
          ? deck.dungeonTitle.trim()
          : 'Hầm Ngục AI';
      if (!Array.isArray(deck.words)) continue;

      for (let i = 0; i < deck.words.length; i += 1) {
        const w = deck.words[i];
        if (!w || typeof w.word !== 'string' || !w.word.trim()) continue;
        collected.push({
          id: `custom_${deck.id ?? 'deck'}_${i}_${normalizeWordKey(w.word)}`,
          word: w.word,
          phonetic: w.ipa || w.phonetic || '',
          meaningVi: w.meaningVi || '',
          exampleEn: w.exampleEn || '',
          exampleVi: w.exampleVi,
          sourceLabelVi: deckTitle,
        });
      }
    }
  }

  const deduped = dedupeTracks(collected);
  if (deduped.length === 0) {
    return cloneFallbackTracks();
  }
  return deduped;
}

export function isFallbackPlaylist(tracks: readonly PodcastTrack[]): boolean {
  return tracks.length > 0 && tracks.every((t) => Boolean(t.isFallback));
}
