export function buildDailyActivitySeed() {
  const activity = {};
  const today = new Date();
  const fmt = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  for (let offset = 83; offset >= 0; offset -= 1) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    d.setDate(d.getDate() - offset);
    if (offset < 14) {
      // 14-day active streak right up to today with rich intensity variation
      activity[fmt(d)] = [3, 6, 12, 8, 14, 5, 11, 9, 4, 15, 7, 10, 6, 13][
        13 - offset
      ];
    } else if (offset % 5 !== 0) {
      activity[fmt(d)] = ((83 - offset) % 13) + 1;
    }
  }
  return activity;
}

export function buildShowcaseHeroSave() {
  const clearedMeadow = Array.from(
    { length: 36 },
    (_, i) => `meadow-stage-${i + 1}`
  );
  const clearedIds = [...clearedMeadow, 'clockwork-stage-1', 'clockwork-stage-2'];

  const showcaseGear = [
    {
      id: 'gacha_leg_wordbreaker',
      nameVi: 'Thánh Kiếm Phá Ngữ — Wordbreaker',
      slot: 'weapon',
      rarity: 'legendary',
      setId: 'mythic',
      upgradeLevel: 5,
      baseAtk: 68,
      baseHp: 135,
      baseDef: 30,
      perkLabelVi:
        '+75% sát thương Chí Mạng Viết & Trọng Kích, hồi 28 HP mỗi chuỗi 2 đúng, +35% Vàng',
      perk: {
        writingCritBonus: 0.75,
        comboHeal: 28,
        extraGoldPercent: 0.35,
      },
    },
    {
      id: 'gacha_epic_weapon_02',
      nameVi: 'Thương Nhật Thực Cổ Tự',
      slot: 'weapon',
      rarity: 'epic',
      setId: 'obsidian',
      upgradeLevel: 4,
      baseAtk: 40,
      baseHp: 82,
      baseDef: 19,
      perkLabelVi: '+40% sát thương Chí Mạng Viết & +22% Vàng chiến thắng',
      perk: { writingCritBonus: 0.4, extraGoldPercent: 0.22 },
    },
    {
      id: 'gacha_epic_weapon_04',
      nameVi: 'Quyền Trượng Long Mực',
      slot: 'weapon',
      rarity: 'epic',
      setId: 'obsidian',
      upgradeLevel: 4,
      baseAtk: 41,
      baseHp: 85,
      baseDef: 19,
      perkLabelVi: '+44% sát thương Viết câu & Soi Manh Mối Đọc miễn phí',
      perk: { writingCritBonus: 0.44, highlightReadingClue: true },
    },
    {
      id: 'gacha_leg_crown_of_lexiconia',
      nameVi: 'Vương Miện Toàn Tri — Crown of Lexiconia',
      slot: 'helm',
      rarity: 'legendary',
      setId: 'mythic',
      upgradeLevel: 4,
      baseAtk: 56,
      baseHp: 160,
      baseDef: 38,
      perkLabelVi:
        'Nghe Chậm 0.75x & Soi Manh Mối miễn phí, giảm 60% sát thương khi sai, hồi 32 HP mỗi chuỗi 2 đúng, +30% Vàng',
      perk: {
        slowAudioFree: true,
        highlightReadingClue: true,
        mistakeShieldPercent: 0.6,
        comboHeal: 32,
        extraGoldPercent: 0.3,
      },
    },
    {
      id: 'gacha_epic_armor_03',
      nameVi: 'Khải Giáp Phượng Hoàng Mực',
      slot: 'armor',
      rarity: 'epic',
      upgradeLevel: 4,
      baseAtk: 34,
      baseHp: 100,
      baseDef: 23,
      perkLabelVi: 'Hồi 20 HP mỗi chuỗi 2 đúng & +25% sát thương Viết',
      perk: { comboHeal: 20, writingCritBonus: 0.25 },
    },
    {
      id: 'gacha_epic_relic_01',
      nameVi: 'Cổ Thư Long Ngữ Tối Thượng',
      slot: 'relic',
      rarity: 'epic',
      setId: 'obsidian',
      upgradeLevel: 3,
      baseAtk: 36,
      baseHp: 86,
      baseDef: 20,
      perkLabelVi: 'Hồi 18 HP mỗi chuỗi 2 đúng & +32% sát thương Trọng Kích',
      perk: { comboHeal: 18, writingCritBonus: 0.32 },
    },
  ];

  return {
    heroClass: 'arcanist',
    level: 12,
    xp: 480,
    xpToNext: 620,
    baseMaxHp: 220,
    baseAtk: 42,
    baseDef: 16,
    gold: 2850,
    runeShards: 46,
    hintScrolls: 9,
    summonTickets: 12,
    tutorialCompleted: true,
    equipped: {
      weapon: 'gacha_leg_wordbreaker',
      helm: 'gacha_leg_crown_of_lexiconia',
      armor: 'gacha_epic_armor_03',
      relic: 'gacha_epic_relic_01',
    },
    inventory: showcaseGear,
    discoveredItemIds: showcaseGear.map((item) => item.id),
    clearedNodeIds: clearedIds,
    seenCutscenes: [
      'opening',
      'enter_meadow',
      'enter_clockwork',
      'enter_citadel',
    ],
    seenUnlockMilestones: [1, 2, 3],
    cursedQueue: [],
    lexicon: {
      resilient: {
        word: 'resilient',
        phonetic: '/rɪˈzɪliənt/',
        meaningVi: 'kiên cường, bền bỉ',
        exampleEn: 'The resilient scholar mastered every ancient rune.',
        chapterId: 'meadow',
        monsterSourceVi: 'Slime Âm Tiết',
        wrongCount: 0,
        correctCount: 6,
        masteryLevel: 3,
        nextReviewAt: Date.now() + 86400000,
        lastSeenAt: Date.now(),
      },
    },
    telemetry: {
      listening: { correct: 34, total: 40 },
      reading: { correct: 48, total: 52 },
      writing: { correct: 22, total: 26, totalScore: 2236 },
      speaking: { correct: 19, total: 25 },
      parrySuccess: 28,
      parryTotal: 32,
      dodgeSuccess: 18,
      dodgeTotal: 22,
      heavyHits: 24,
      purifiedCount: 9,
      currentStreak: 14,
      lastStudyDate: new Date().toISOString().slice(0, 10),
      syntaxBreaks: 7,
      writingHistory: [
        {
          id: 'w-sample-1',
          monsterNameVi: 'Rồng Malakor Cổ Ngữ',
          sentence:
            'Although the ancient gate remained sealed, the scholar deciphered every clue with patience.',
          correctedSentence:
            'Although the ancient gate remained sealed, the scholar deciphered every clue with patience.',
          score: 94,
          verdict: 'CRITICAL',
          feedbackVi: 'Câu phức mạch lạc, dùng liên từ nhượng bộ chính xác.',
          timestamp: Date.now() - 3600000,
        },
      ],
    },
    learningTelemetry: {
      skills: {
        listening: 82,
        speaking: 68,
        reading: 91,
        writing: 76,
      },
      dailyActivity: buildDailyActivitySeed(),
      roleplaySessionsCompleted: 6,
      lastUpdatedAt: new Date().toISOString(),
    },
    storyProgress: {
      completedChapters: ['ch1_gate_oath'],
      flags: { ch1_done: true },
      affinity: {
        aldric: 68,
        lyra: 74,
        vex: 52,
      },
      unlockedEndings: [],
    },
    clearedRoleplayScenarioIds: ['clockwork_merchant'],
    roleplaySessionsCompleted: 6,
    graphicsMode: 'spritesheet',
    parallaxEnabled: true,
    soundEnabled: false,
    bgmEnabled: false,
  };
}
