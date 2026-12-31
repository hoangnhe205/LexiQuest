export type TargetLanguageCode = 'en' | 'ja' | 'zh' | 'custom';

export type SpeechLocale = 'en-US' | 'ja-JP' | 'zh-CN';

export type ScriptSystem = 'latin' | 'kana-kanji' | 'hanzi-pinyin';

export type LanguagePackSkillType = 'vocab' | 'grammar' | 'reading' | 'listening';

export interface LanguagePackItem {
  id: string;
  levelTag: string;
  skillType: LanguagePackSkillType;
  prompt: string;
  nativeText: string;
  readingHint?: string;
  meaningVi: string;
  meaningEn: string;
  options: string[];
  correctIndex: number;
  exampleNative?: string;
  exampleReading?: string;
  exampleTranslationVi?: string;
  exampleTranslationEn?: string;
  audioText?: string;
}

export interface LanguagePackManifest {
  id: string;
  targetLang: TargetLanguageCode;
  speechLocale: SpeechLocale;
  scriptSystem: ScriptSystem;
  nameVi: string;
  nameEn: string;
  nativeName: string;
  badge: string;
  levels: string[];
  descriptionVi: string;
  descriptionEn: string;
  isBuiltIn: boolean;
  itemCount: number;
}

export type LanguagePackData = LanguagePackManifest & {
  items: LanguagePackItem[];
};

export interface LanguagePackProgress {
  packId: string;
  battlesCompleted: number;
  battlesWon: number;
  masteredItemIds: string[];
  seenItemIds: string[];
  totalCorrect: number;
  totalAnswered: number;
  lastPlayedAt: number;
}

export interface LanguagePackEncounterMeta {
  packId: string;
  targetLang: TargetLanguageCode;
  speechLocale: SpeechLocale;
  scriptSystem: ScriptSystem;
  levelTag: string;
  packNameVi: string;
  packNameEn: string;
  nativeName: string;
  badge: string;
  showReadingHintDefault?: boolean;
}
