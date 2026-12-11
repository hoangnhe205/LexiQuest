import type { EncounterNode } from '../types/game';
import { apiUrl } from './apiConfig';

export interface WordLookupResult {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
}

export interface BossDialogueChoice {
  labelEn: string;
  subVi: string;
  effectType: 'pierce' | 'ward';
  effectSummaryVi: string;
}

export interface BossIntroDialogue {
  speakerTitleVi: string;
  quoteEn: string;
  quoteVi: string;
  choices: [BossDialogueChoice, BossDialogueChoice];
}

const wordLookupMemory = new Map<string, WordLookupResult>();

export async function lookupWordInBattle(
  rawWord: string,
  contextSentence: string
): Promise<WordLookupResult> {
  const clean = rawWord.replace(/[^a-zA-Z'-]/g, '').trim();
  const cacheKey = clean.toLowerCase();
  const cached = wordLookupMemory.get(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch(apiUrl('/api/ai/define-word'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ word: clean, contextSentence }),
    });
    const data = await res.json();
    if (res.ok && data?.meaningVi) {
      const result: WordLookupResult = {
        word: String(data.word || clean),
        phonetic: String(data.phonetic || ''),
        partOfSpeech: String(data.partOfSpeech || 'từ vựng'),
        meaningVi: String(data.meaningVi),
        exampleEn: String(data.exampleEn || contextSentence || clean),
      };
      wordLookupMemory.set(cacheKey, result);
      return result;
    }
  } catch {
    // Fallback trực tiếp nếu mất kết nối backend
  }

  const dictRes = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cacheKey)}`
  );
  if (!dictRes.ok) {
    throw new Error(`Không tìm thấy nghĩa cho từ "${clean}".`);
  }
  const dictJson = await dictRes.json();
  const entry = Array.isArray(dictJson) ? dictJson[0] : null;
  const meaning = entry?.meanings?.[0];
  const fallback: WordLookupResult = {
    word: entry?.word || clean,
    phonetic: entry?.phonetic || entry?.phonetics?.[0]?.text || '',
    partOfSpeech: meaning?.partOfSpeech || 'word',
    meaningVi:
      meaning?.definitions?.[0]?.definition || 'Từ vựng tiếng Anh trong ngữ cảnh.',
    exampleEn: meaning?.definitions?.[0]?.example || contextSentence || clean,
  };
  wordLookupMemory.set(cacheKey, fallback);
  return fallback;
}

export function getBossIntroDialogue(encounter: EncounterNode): BossIntroDialogue | null {
  if (encounter.kind !== 'boss') return null;

  if (encounter.sprite === 'slime_king') {
    return {
      speakerTitleVi: encounter.nameVi,
      quoteEn: 'My toxic mud will blur your eyes and swallow your vocabulary whole!',
      quoteVi: 'Bùn độc của ta sẽ làm mờ mắt ngươi và nuốt chửng vốn từ vựng của ngươi!',
      choices: [
        {
          labelEn: '"Your mud cannot hide the truth from a sharp mind!"',
          subVi: 'Đáp trả bản lĩnh (Đọc hiểu)',
          effectType: 'pierce',
          effectSummaryVi: 'Đòn phủ đầu: Trừ ngay 12% HP Boss!',
        },
        {
          labelEn: '"I will wipe away every stain and stand my ground."',
          subVi: 'Thủ thế vững vàng',
          effectType: 'ward',
          effectSummaryVi: 'Kết giới Hộ Thân: Hồi/cộng thêm +20 HP lá chắn!',
        },
      ],
    };
  }

  if (encounter.sprite === 'chronos') {
    return {
      speakerTitleVi: encounter.nameVi,
      quoteEn: 'Time bends to my will! Can your ears keep up with my accelerated speech?',
      quoteVi: 'Thời gian bẻ cong theo ý ta! Đôi tai ngươi có theo kịp tốc độ của ta không?',
      choices: [
        {
          labelEn: '"Speed means nothing when every syllable is clear to me!"',
          subVi: 'Khẳng định thính giác nhạy bén',
          effectType: 'pierce',
          effectSummaryVi: 'Đòn phủ đầu: Trừ ngay 12% HP Boss!',
        },
        {
          labelEn: '"I stay calm and measure every second carefully."',
          subVi: 'Tập trung tinh thần',
          effectType: 'ward',
          effectSummaryVi: 'Kết giới Thời Gian: +20 HP & tích sẵn +35% thanh Nộ!',
        },
      ],
    };
  }

  if (encounter.sprite === 'obsidian_dragon') {
    return {
      speakerTitleVi: encounter.nameVi,
      quoteEn: 'My obsidian scales deflect weak words. Forge a mighty sentence if you dare!',
      quoteVi: 'Vảy hắc diện của ta đánh bật mọi câu từ yếu ớt. Hãy rèn một câu đủ sức nặng nếu ngươi dám!',
      choices: [
        {
          labelEn: '"My words are sharper than dragonfire—watch your shield shatter!"',
          subVi: 'Tuyên chiến uy lực',
          effectType: 'pierce',
          effectSummaryVi: 'Phá giáp phủ đầu: Trừ 10% HP & phá ngay 1 Khiên Hắc Diện!',
        },
        {
          labelEn: '"I will endure your flames and strike when the time is right."',
          subVi: 'Phòng thủ kiên cường',
          effectType: 'ward',
          effectSummaryVi: 'Khiên Cổ Ngữ: +25 HP & tích sẵn +35% thanh Nộ!',
        },
      ],
    };
  }

  return {
    speakerTitleVi: encounter.nameVi,
    quoteEn: 'You have come far, traveler, but your journey ends before my throne!',
    quoteVi: 'Ngươi đã đi được khá xa đấy, nhưng hành trình của ngươi sẽ chấm dứt trước ngai vàng của ta!',
    choices: [
      {
        labelEn: '"I came here to conquer this trial, not to turn back!"',
        subVi: 'Phủ đầu khí thế',
        effectType: 'pierce',
        effectSummaryVi: 'Đòn phủ đầu: Trừ ngay 12% HP Boss!',
      },
      {
        labelEn: '"Prepare yourself—I am ready for every attack you unleash."',
        subVi: 'Vào thế phòng thủ',
        effectType: 'ward',
        effectSummaryVi: 'Hộ thể: +20 HP & tích sẵn +35% thanh Nộ!',
      },
    ],
  };
}