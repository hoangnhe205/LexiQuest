import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import type {
  CommunityStoryDraft,
  GearItem,
  GuildRaidBossInfo,
  HeroSaveState,
} from '../../types/game';
import {
  applyGuildRaidDamage,
  buildQuestionsFromLexicon,
  canDonateItemToGuildVault,
  getEffectiveEquippedGear,
  getGuildVaultDonationPoints,
  getRemainingGuildRaidAttacksToday,
  GUILD_RAID_MAX_HP,
  validateStoryDraft,
} from '../guildVaultAndStories';
import { computeHeroStats } from '../stats';
import { computeActiveSetBonuses } from '../tacticalBuild';
import {
  applyGuildRaidAttackState,
  createInitialGuildRaidBoss,
  validateCommunityStoryPayload,
  validateGuildRaidAttackPayload,
  validateGuildVaultDonatePayload,
} from '../../server/guildVaultAndStories';

function makeGear(overrides: Partial<GearItem> = {}): GearItem {
  return {
    id: 'test_weapon_1',
    nameVi: 'Kiếm Thép Thử Nghiệm',
    slot: 'weapon',
    rarity: 'advanced',
    setId: 'clockwork',
    upgradeLevel: 2,
    baseAtk: 30,
    baseHp: 40,
    baseDef: 5,
    perkLabelVi: '+10% Vàng',
    perk: { extraGoldPercent: 0.1 },
    ...overrides,
  };
}

function makeHero(overrides: Partial<HeroSaveState> = {}): HeroSaveState {
  const baseWeapon = makeGear({
    id: 'weapon_wooden_quill',
    nameVi: 'Kiếm Bút Chì Gỗ',
    slot: 'weapon',
    rarity: 'basic',
    setId: 'scholar',
    upgradeLevel: 0,
    baseAtk: 8,
    baseHp: 10,
    baseDef: 1,
    perk: {},
  });
  const baseHelm = makeGear({
    id: 'helm_echo_visor',
    nameVi: 'Kính Tiếng Vang',
    slot: 'helm',
    rarity: 'intermediate',
    setId: 'clockwork',
    upgradeLevel: 0,
    baseAtk: 4,
    baseHp: 20,
    baseDef: 3,
    perk: {},
  });

  return {
    ...INITIAL_HERO_STATE,
    inventory: [baseWeapon, baseHelm],
    equipped: {
      weapon: baseWeapon.id,
      helm: baseHelm.id,
      armor: null,
      relic: null,
    },
    borrowedGuildItem: null,
    ...overrides,
  };
}

function makeValidStoryDraft(
  overrides: Partial<CommunityStoryDraft> = {}
): CommunityStoryDraft {
  return {
    titleVi: 'Bí Ẩn Thư Viện Cổ Ngữ',
    cefrLevel: 'A2-B1',
    bossName: 'Hộ Vệ Thư Viện Azrael',
    frames: [
      {
        speaker: 'Người Dẫn Chuyện',
        speakerRole: 'narrator',
        textEn: 'The moon shines over the forgotten archive of Lexiconia.',
        textVi: 'Ánh trăng chiếu rọi xuống kho lưu trữ bị lãng quên của Lexiconia.',
      },
      {
        speaker: 'Hộ Vệ Thư Viện Azrael',
        speakerRole: 'boss',
        textEn: 'Prove your vocabulary mastery before claiming the ancient key!',
        textVi: 'Hãy chứng minh vốn từ vựng trước khi chạm vào chiếc chìa khóa cổ!',
      },
    ],
    questions: Array.from({ length: 5 }, (_, idx) => ({
      word: `word${idx + 1}`,
      meaningVi: `nghĩa ${idx + 1}`,
      options: [
        `nghĩa ${idx + 1}`,
        `sai A ${idx + 1}`,
        `sai B ${idx + 1}`,
        `sai C ${idx + 1}`,
      ] as [string, string, string, string],
      correctIndex: 0,
      exampleEn: `This is example sentence number ${idx + 1}.`,
    })),
    ...overrides,
  };
}

describe('Đợt 15 — Kho Đồ Bang Hội (getEffectiveEquippedGear & Quy Tắc Quyên Góp)', () => {
  it('1. getEffectiveEquippedGear áp dụng đúng trang bị mượn vào slot khi còn hạn (nowMs < expiresAt) và không làm mất đồ gốc', () => {
    const borrowedWeapon = makeGear({
      id: 'guild_epic_clockwork_blade',
      nameVi: 'Thanh Kiếm Đồng Hồ Sử Thi',
      slot: 'weapon',
      rarity: 'epic',
      setId: 'clockwork',
      upgradeLevel: 3,
      baseAtk: 42,
      baseHp: 60,
      baseDef: 6,
    });

    const nowMs = 1_700_000_000_000;
    const hero = makeHero({
      borrowedGuildItem: {
        vaultItemId: 'vault-001',
        guildId: 'guild-001',
        item: borrowedWeapon,
        expiresAt: nowMs + 60 * 60 * 1000,
      },
    });

    const effective = getEffectiveEquippedGear(hero, nowMs);
    expect(effective.weapon?.id).toBe('guild_epic_clockwork_blade');
    expect(effective.helm?.id).toBe('helm_echo_visor');

    // Không làm mất hoặc sửa đồ gốc trong inventory & equipped
    expect(hero.equipped.weapon).toBe('weapon_wooden_quill');
    expect(hero.inventory.some((g) => g.id === 'weapon_wooden_quill')).toBe(true);
    expect(hero.inventory.some((g) => g.id === 'guild_epic_clockwork_blade')).toBe(false);
  });

  it('2. getEffectiveEquippedGear tự bỏ qua đồ mượn khi đã hết hạn (nowMs >= expiresAt) và khôi phục đồ gốc', () => {
    const borrowedWeapon = makeGear({
      id: 'guild_expired_blade',
      slot: 'weapon',
      rarity: 'epic',
      baseAtk: 50,
    });

    const expiresAt = 1_700_000_000_000;
    const hero = makeHero({
      borrowedGuildItem: {
        vaultItemId: 'vault-002',
        guildId: 'guild-001',
        item: borrowedWeapon,
        expiresAt,
      },
    });

    const effectiveAtExactExpiry = getEffectiveEquippedGear(hero, expiresAt);
    expect(effectiveAtExactExpiry.weapon?.id).toBe('weapon_wooden_quill');

    const effectiveAfterExpiry = getEffectiveEquippedGear(hero, expiresAt + 5000);
    expect(effectiveAfterExpiry.weapon?.id).toBe('weapon_wooden_quill');
  });

  it('3. Trang bị mượn còn hạn tự động cộng chỉ số chiến đấu (computeHeroStats) và kích Set Bonus 2/4 (computeActiveSetBonuses)', () => {
    const baseHero = makeHero();
    const baseStats = computeHeroStats(baseHero);
    const baseSets = computeActiveSetBonuses(baseHero);
    expect(baseSets.counts.clockwork).toBe(1);

    const borrowedClockworkWeapon = makeGear({
      id: 'weapon_silver_fountain',
      slot: 'weapon',
      rarity: 'epic',
      setId: 'clockwork',
      upgradeLevel: 2,
      baseAtk: 40,
      baseHp: 50,
      baseDef: 5,
    });

    const heroWithBorrow = makeHero({
      borrowedGuildItem: {
        vaultItemId: 'vault-003',
        guildId: 'guild-001',
        item: borrowedClockworkWeapon,
        expiresAt: Date.now() + 12 * 60 * 60 * 1000,
      },
    });

    const boostedStats = computeHeroStats(heroWithBorrow);
    const boostedSets = computeActiveSetBonuses(heroWithBorrow);

    expect(boostedStats.atk).toBeGreaterThan(baseStats.atk);
    expect(boostedStats.maxHp).toBeGreaterThan(baseStats.maxHp);
    expect(boostedSets.counts.clockwork).toBe(2);
    expect(
      boostedSets.activeTiers.some(
        (t) => t.setId === 'clockwork' && t.piecesRequired === 2
      )
    ).toBe(true);
  });

  it('4. Tính đúng điểm cống hiến Kho Đồ Bang theo độ hiếm (basic..epic) và chặn quyên góp đồ legendary', () => {
    expect(getGuildVaultDonationPoints('basic')).toBe(10);
    expect(getGuildVaultDonationPoints('common')).toBe(10);
    expect(getGuildVaultDonationPoints('intermediate')).toBe(15);
    expect(getGuildVaultDonationPoints('advanced')).toBe(25);
    expect(getGuildVaultDonationPoints('rare')).toBe(25);
    expect(getGuildVaultDonationPoints('epic')).toBe(35);
    expect(getGuildVaultDonationPoints('legendary')).toBeNull();

    const legItem = makeGear({ id: 'gacha_leg_01', rarity: 'legendary' });
    const legCheck = canDonateItemToGuildVault(legItem);
    expect(legCheck.allowed).toBe(false);
    expect(legCheck.points).toBe(0);

    const serverLegCheck = validateGuildVaultDonatePayload({
      syncCode: 'HERO99',
      playerName: 'Hiệp Sĩ',
      item: legItem,
    });
    expect(serverLegCheck.valid).toBe(false);

    const epicItem = makeGear({ id: 'epic_armor_1', slot: 'armor', rarity: 'epic' });
    const epicCheck = canDonateItemToGuildVault(epicItem);
    expect(epicCheck.allowed).toBe(true);
    expect(epicCheck.points).toBe(35);
  });

  it('5. Chặn quyên góp trang bị đang được mặc trên người', () => {
    const hero = makeHero();
    const equippedWeapon = hero.inventory[0];
    const check = canDonateItemToGuildVault(equippedWeapon, hero.equipped);
    expect(check.allowed).toBe(false);
    expect(check.reasonVi).toContain('tháo');
  });
});

describe('Đợt 15 — Trình Tạo Cốt Truyện Cộng Đồng (validateStoryDraft & Lexicon Autofill)', () => {
  it('6. validateStoryDraft chấp nhận bản thảo hợp lệ (2–5 khung thoại, 5–8 câu hỏi đủ 4 đáp án)', () => {
    const draft = makeValidStoryDraft();
    const res = validateStoryDraft(draft);
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);

    const serverCheck = validateCommunityStoryPayload({
      authorCode: 'AUTHOR1',
      authorName: 'Tác Giả A',
      ...draft,
    });
    expect(serverCheck.valid).toBe(true);
  });

  it('7. validateStoryDraft từ chối bản thảo tiêu đề quá ngắn (< 4 ký tự) hoặc tên Boss quá ngắn', () => {
    const shortTitleRes = validateStoryDraft(
      makeValidStoryDraft({ titleVi: 'ABC' })
    );
    expect(shortTitleRes.valid).toBe(false);
    expect(shortTitleRes.errors.some((e) => e.includes('Tiêu đề'))).toBe(true);

    const shortBossRes = validateStoryDraft(
      makeValidStoryDraft({ bossName: 'A' })
    );
    expect(shortBossRes.valid).toBe(false);
    expect(shortBossRes.errors.some((e) => e.includes('Tên Boss'))).toBe(true);
  });

  it('8. validateStoryDraft từ chối bản thảo thiếu khung thoại (< 2) hoặc khung thoại trống EN/VI', () => {
    const tooFewFrames = validateStoryDraft(
      makeValidStoryDraft({
        frames: [
          {
            speaker: 'Narrator',
            textEn: 'Only one line.',
            textVi: 'Chỉ có một dòng.',
          },
        ],
      })
    );
    expect(tooFewFrames.valid).toBe(false);

    const emptyTextEn = validateStoryDraft(
      makeValidStoryDraft({
        frames: [
          { speaker: 'Narrator', textEn: '   ', textVi: 'Có tiếng Việt' },
          { speaker: 'Boss', textEn: 'Ready?', textVi: 'Sẵn sàng chưa?' },
        ],
      })
    );
    expect(emptyTextEn.valid).toBe(false);
  });

  it('9. validateStoryDraft từ chối bản thảo thiếu câu hỏi (< 5), đáp án trống hoặc correctIndex ngoài 0..3', () => {
    const valid = makeValidStoryDraft();
    const tooFewQ = validateStoryDraft({
      ...valid,
      questions: valid.questions.slice(0, 4),
    });
    expect(tooFewQ.valid).toBe(false);

    const emptyOptQ = validateStoryDraft({
      ...valid,
      questions: valid.questions.map((q, i) =>
        i === 0 ? { ...q, options: ['A', '', 'C', 'D'] } : q
      ),
    });
    expect(emptyOptQ.valid).toBe(false);

    const badIndexQ = validateStoryDraft({
      ...valid,
      questions: valid.questions.map((q, i) =>
        i === 0 ? { ...q, correctIndex: 5 } : q
      ),
    });
    expect(badIndexQ.valid).toBe(false);
  });

  it('10. buildQuestionsFromLexicon nạp câu hỏi từ Từ Điển Cá Nhân và tự bù đủ câu hợp lệ', () => {
    const { questions, fromLexiconCount } = buildQuestionsFromLexicon(
      {
        resilient: {
          word: 'resilient',
          phonetic: '/rɪˈzɪl.jənt/',
          meaningVi: 'kiên cường',
          exampleEn: 'She is very resilient.',
          chapterId: 'meadow',
          monsterSourceVi: 'Slime',
          correctCount: 3,
          wrongCount: 0,
          lastSeenAt: 1000,
        },
        eloquent: {
          word: 'eloquent',
          phonetic: '/ˈel.ə.kwənt/',
          meaningVi: 'hùng biện',
          exampleEn: 'An eloquent speaker.',
          chapterId: 'citadel',
          monsterSourceVi: 'Malakor',
          correctCount: 2,
          wrongCount: 1,
          lastSeenAt: 2000,
        },
      },
      6
    );

    expect(fromLexiconCount).toBe(2);
    expect(questions).toHaveLength(6);
    expect(questions[0].word).toBe('eloquent');
    expect(questions[1].word).toBe('resilient');
    for (const q of questions) {
      expect(q.options).toHaveLength(4);
      expect(q.options[q.correctIndex]).toBe(q.meaningVi);
    }
  });
});

describe('Đợt 15 — Đột Kích Boss Bang Hội (Trừ Máu, Cộng Dồn Sát Thương & Giới Hạn Ngày)', () => {
  it('11. Trừ máu Boss Bang dừng chính xác ở 0 (không bao giờ âm) và cộng dồn sát thương cùng thành viên', () => {
    const initialRaid: GuildRaidBossInfo = {
      guildId: 'guild-xyz',
      weekKey: '2026-W50',
      bossName: 'Cự Long Cổ Ngữ Bang Hội · Ignis',
      bossSubtitle: 'Guild Raid Boss',
      bossSprite: 'obsidian_dragon',
      maxHp: GUILD_RAID_MAX_HP,
      currentHp: 10000,
      contributors: [],
      updatedAt: '2026-12-10T00:00:00.000Z',
    };

    // Lượt 1: Alice gây 4500 DMG
    const step1 = applyGuildRaidDamage(
      initialRaid,
      { syncCode: 'ALICE1', playerName: 'Alice', damageDealt: 4500 },
      '2026-12-10T01:00:00.000Z'
    );
    expect(step1.nextRaid.currentHp).toBe(5500);
    expect(step1.playerTotalDamage).toBe(4500);

    // Lượt 2: Bob gây 5000 DMG -> Bob vượt lên #1
    const step2 = applyGuildRaidDamage(
      step1.nextRaid,
      { syncCode: 'BOB002', playerName: 'Bob', damageDealt: 5000 },
      '2026-12-10T02:00:00.000Z'
    );
    expect(step2.nextRaid.currentHp).toBe(500);
    expect(step2.nextRaid.contributors[0].syncCode).toBe('BOB002');
    expect(step2.nextRaid.contributors[1].syncCode).toBe('ALICE1');

    // Lượt 3: Alice gây 3200 DMG (vượt quá 500 HP còn lại) -> currentHp dừng ở 0 và Alice cộng dồn lên 7700 DMG đứng #1
    const step3 = applyGuildRaidDamage(
      step2.nextRaid,
      { syncCode: 'alice1', playerName: 'Alice', damageDealt: 3200 },
      '2026-12-10T03:00:00.000Z'
    );
    expect(step3.nextRaid.currentHp).toBe(0);
    expect(step3.playerTotalDamage).toBe(7700);
    expect(step3.nextRaid.contributors).toHaveLength(2);
    expect(step3.nextRaid.contributors[0]).toMatchObject({
      syncCode: 'ALICE1',
      totalDamage: 7700,
      attacksCount: 2,
    });
  });

  it('12. Server Guild Raid helper & validator kiểm duyệt đúng ngưỡng 1..12000 và giới hạn 2 lượt/ngày', () => {
    expect(
      validateGuildRaidAttackPayload({
        syncCode: 'HERO1',
        playerName: 'Minh',
        damageDealt: 0,
      }).valid
    ).toBe(false);

    expect(
      validateGuildRaidAttackPayload({
        syncCode: 'HERO1',
        playerName: 'Minh',
        damageDealt: 12001,
      }).valid
    ).toBe(false);

    expect(
      validateGuildRaidAttackPayload({
        syncCode: 'HERO1',
        playerName: 'Minh',
        damageDealt: 12000,
      }).valid
    ).toBe(true);

    const serverRaid = createInitialGuildRaidBoss('guild-1', '2026-W50');
    expect(serverRaid.maxHp).toBe(80000);
    expect(serverRaid.currentHp).toBe(80000);
    const afterServerHit = applyGuildRaidAttackState(serverRaid, {
      syncCode: 'HERO1',
      playerName: 'Minh',
      damageDealt: 9500,
    });
    expect(afterServerHit.nextState.currentHp).toBe(70500);

    expect(
      getRemainingGuildRaidAttacksToday(
        { guildRaidAttackDate: '2026-12-11', guildRaidAttacksToday: 1 },
        '2026-12-11'
      )
    ).toBe(1);
    expect(
      getRemainingGuildRaidAttacksToday(
        { guildRaidAttackDate: '2026-12-11', guildRaidAttacksToday: 2 },
        '2026-12-11'
      )
    ).toBe(0);
    expect(
      getRemainingGuildRaidAttacksToday(
        { guildRaidAttackDate: '2026-12-10', guildRaidAttacksToday: 2 },
        '2026-12-11'
      )
    ).toBe(2);
  });
});
