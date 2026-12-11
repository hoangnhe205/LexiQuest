import { describe, expect, it } from 'vitest';
import { GACHA_CATALOG_300, LEGENDARY_GACHA_ITEMS } from '../../data/gachaCatalog300';
import { GEAR_CATALOG } from '../../data/gameData';
import type {
  GachaRarity,
  GearItem,
  HeroSaveState,
  KnightAnimState,
  WeaponArchetype,
} from '../../types/game';
import {
  computeStageLayout,
  drawAmbientAtmosphere,
  resolveStageAtmosphere,
  TARGET_STAGE_INTERNAL_HEIGHT,
} from '../../components/BattlePixelStage';
import {
  drawKnightOnFrame,
  getKnightPoseTransform,
  makeSelectiveOutline,
  resolveKnightVisualLoadout,
} from '../knightPixelRenderer';
import {
  clearPixelFrame,
  compositeFrameToRgba,
  createPixelFrame,
  createPixelFx,
  presentFrameToCanvas,
} from '../pixelfxAdapter';
import {
  loadPixelFxModule,
  PIXELFX_ID_SET,
  PIXELFX_IDS,
} from '../pixelfxRegistry';
import {
  applyFastBattleTiming,
  CROWN_OF_LEXICONIA_PALETTE,
  getWeaponTypeElementLabelVi,
  resolveCombatVfxSpec,
  resolveWeaponArchetype,
  resolveWeaponPalette,
  WEAPON_ARCHETYPES,
  WORDBREAKER_PALETTE,
  type CombatVfxAction,
} from '../weaponVfxCatalog';

const HEX6_RE = /^#[0-9a-f]{6}$/i;

function makeDummyWeapon(overrides: Partial<GearItem> = {}): GearItem {
  return {
    id: 'test_weapon',
    nameVi: 'Kiếm Thử Nghiệm',
    slot: 'weapon',
    rarity: 'basic',
    upgradeLevel: 0,
    baseAtk: 10,
    baseHp: 0,
    baseDef: 0,
    perkLabelVi: '',
    perk: {},
    ...overrides,
  };
}

describe('Đợt 16: Hệ thống pixelfx 32 hiệu ứng, 7 chủng loại vũ khí & Hiệp Sĩ Pixel 4 lớp', () => {
  it('1. Đăng ký đúng 32 hiệu ứng cốt lõi duy nhất trong pixelfxRegistry', () => {
    expect(PIXELFX_IDS).toHaveLength(32);
    expect(PIXELFX_ID_SET.size).toBe(32);
    expect(PIXELFX_ID_SET.has('melee/sword-slash')).toBe(true);
    expect(PIXELFX_ID_SET.has('melee/heavy-cleave')).toBe(true);
    expect(PIXELFX_ID_SET.has('arcane/magic-circle-cast')).toBe(true);
    expect(PIXELFX_ID_SET.has('holy/holy-smite')).toBe(true);
    expect(PIXELFX_ID_SET.has('holy/healing-ring')).toBe(true);
    expect(PIXELFX_ID_SET.has('impacts/critical-hit')).toBe(true);
    expect(PIXELFX_ID_SET.has('pickups/chest-open')).toBe(true);
    expect(PIXELFX_ID_SET.has('ui/confetti')).toBe(true);
  });

  it('2. resolveWeaponArchetype phủ đủ cả 7 chủng loại trên kho gachaCatalog300 và tất định 100%', () => {
    const gachaWeapons = GACHA_CATALOG_300.filter((item) => item.slot === 'weapon');
    expect(gachaWeapons.length).toBeGreaterThanOrEqual(70);

    const found = new Set<WeaponArchetype>();
    for (const weapon of gachaWeapons) {
      const first = resolveWeaponArchetype(weapon);
      const second = resolveWeaponArchetype(weapon);
      expect(first).toBe(second);
      expect(WEAPON_ARCHETYPES).toContain(first);
      found.add(first);
    }

    for (const archetype of WEAPON_ARCHETYPES) {
      expect(found.has(archetype)).toBe(true);
    }
  });

  it('3. resolveWeaponArchetype ưu tiên đúng từ khóa chủng loại và trường weaponType', () => {
    expect(resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Kiếm Bản Cổ Đại' }))).toBe(
      'greatsword'
    );
    expect(resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Dao Găm Sắc Lẹm' }))).toBe(
      'dagger'
    );
    expect(resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Búa Chiến Hắc Diện' }))).toBe(
      'hammer'
    );
    expect(resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Lưỡi Hái Bóng Đêm' }))).toBe(
      'scythe'
    );
    expect(resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Cung Tinh Vân' }))).toBe(
      'bow'
    );
    expect(resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Nỏ Băng Hà' }))).toBe('bow');
    expect(resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Quyền Trượng Hỏa Long' }))).toBe(
      'staff'
    );
    expect(resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Sách Phép Cổ Ngữ' }))).toBe(
      'staff'
    );
    expect(
      resolveWeaponArchetype(makeDummyWeapon({ nameVi: 'Kiếm Bút', weaponType: 'hammer' }))
    ).toBe('hammer');
  });

  it('4. resolveWeaponPalette trả về mảng 6 mã hex hợp lệ cho cả 5 bậc hiếm', () => {
    const rarities: GachaRarity[] = [
      'basic',
      'intermediate',
      'advanced',
      'epic',
      'legendary',
    ];

    for (const rarity of rarities) {
      const item = makeDummyWeapon({
        id: `sample_${rarity}`,
        nameVi: `Kiếm ${rarity}`,
        rarity,
      });
      const pal = resolveWeaponPalette(item);
      expect(pal).toHaveLength(6);
      for (const hexColor of pal) {
        expect(hexColor).toMatch(HEX6_RE);
      }
    }
  });

  it('5. resolveWeaponPalette cấp bảng màu riêng biệt cho Wordbreaker và Crown of Lexiconia', () => {
    const wordbreaker = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_wordbreaker'
    )!;
    const crown = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_crown_of_lexiconia'
    )!;

    const wbPal = resolveWeaponPalette(wordbreaker);
    const crPal = resolveWeaponPalette(crown);

    expect(wbPal).toEqual(WORDBREAKER_PALETTE);
    expect(crPal).toEqual(CROWN_OF_LEXICONIA_PALETTE);
    expect(wbPal).not.toEqual(crPal);
  });

  it('6. resolveCombatVfxSpec ánh xạ riêng từng chủng loại vũ khí cho Đánh Thường & Trọng Kích', () => {
    const normalFronts = new Set<string>();
    const heavyFronts = new Set<string>();

    for (const archetype of WEAPON_ARCHETYPES) {
      const w = makeDummyWeapon({ weaponType: archetype });
      const normalSpec = resolveCombatVfxSpec({ action: 'normal', weapon: w });
      const heavySpec = resolveCombatVfxSpec({ action: 'heavy', weapon: w });

      normalFronts.add(normalSpec.frontFxId);
      heavyFronts.add(heavySpec.frontFxId);

      if (archetype === 'bow' || archetype === 'staff') {
        expect(normalSpec.projectile).toBe(true);
        expect(heavySpec.projectile).toBe(true);
      }
      expect(heavySpec.hitStopSec).toBeGreaterThan(normalSpec.hitStopSec);
    }

    expect(normalFronts.size).toBe(7);
    expect(heavyFronts.size).toBe(7);
  });

  it('7. resolveCombatVfxSpec tạo combo 3 lớp cho Wordbreaker và Crown of Lexiconia', () => {
    const wordbreaker = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_wordbreaker'
    )!;
    const crown = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_crown_of_lexiconia'
    )!;

    const wbHeavy = resolveCombatVfxSpec({
      action: 'heavy',
      weapon: wordbreaker,
    });
    expect(wbHeavy.backFxId).toBe('arcane/magic-circle-cast');
    expect(wbHeavy.frontFxId).toBe('melee/heavy-cleave');
    expect(wbHeavy.impactFxId).toBe('holy/holy-smite');
    expect(wbHeavy.palette).toEqual(WORDBREAKER_PALETTE);
    expect(wbHeavy.hitStopSec).toBeGreaterThanOrEqual(0.12);

    const crownChant = resolveCombatVfxSpec({
      action: 'voice_chant',
      helm: crown,
      heroClass: 'arcanist',
    });
    expect(crownChant.backFxId).toBe('holy/halo');
    expect(crownChant.frontFxId).toBe('arcane/arcane-missiles');
    expect(crownChant.impactFxId).toBe('holy/healing-ring');
    expect(crownChant.palette).toEqual(CROWN_OF_LEXICONIA_PALETTE);
  });

  it('8. resolveCombatVfxSpec gán riêng chiêu cho 3 Chức Nghiệp (voice_chant) và 4 Linh Thú (ultimate)', () => {
    const duelistChant = resolveCombatVfxSpec({
      action: 'voice_chant',
      heroClass: 'duelist',
    });
    const arcanistChant = resolveCombatVfxSpec({
      action: 'voice_chant',
      heroClass: 'arcanist',
    });
    const scholarChant = resolveCombatVfxSpec({
      action: 'voice_chant',
      heroClass: 'scholar',
    });
    expect(
      new Set([
        duelistChant.frontFxId,
        arcanistChant.frontFxId,
        scholarChant.frontFxId,
      ]).size
    ).toBe(3);

    const companionIds = ['ink_drake', 'chrono_owl', 'lexi_fox', 'azure_slime'];
    const ultFronts = companionIds.map(
      (companionId) =>
        resolveCombatVfxSpec({
          action: 'ultimate',
          companionId,
        }).frontFxId
    );
    expect(new Set(ultFronts).size).toBe(4);
  });

  it('9. Mọi fxId từ resolveCombatVfxSpec đều thuộc danh sách 32 hiệu ứng đã đăng ký', () => {
    const actions: CombatVfxAction[] = [
      'normal',
      'heavy',
      'voice_chant',
      'parry',
      'ultimate',
      'skill_break',
      'enemy_attack',
      'heal',
    ];
    const sampleItems = [
      ...GEAR_CATALOG.filter((i) => i.slot === 'weapon'),
      ...GACHA_CATALOG_300.filter((i) => i.slot === 'weapon'),
    ];

    for (const weapon of sampleItems) {
      for (const action of actions) {
        const spec = resolveCombatVfxSpec({ action, weapon });
        expect(PIXELFX_ID_SET.has(spec.frontFxId)).toBe(true);
        if (spec.backFxId) {
          expect(PIXELFX_ID_SET.has(spec.backFxId)).toBe(true);
        }
        if (spec.impactFxId) {
          expect(PIXELFX_ID_SET.has(spec.impactFxId)).toBe(true);
        }
      }
    }
  });

  it('10. getKnightPoseTransform tính tọa độ, góc vung tay và hiệu ứng khác biệt cho đủ 6 trạng thái', () => {
    const states: KnightAnimState[] = [
      'idle',
      'windup',
      'slash',
      'cast',
      'parry',
      'hurt',
    ];
    const poses = Object.fromEntries(
      states.map((s) => [s, getKnightPoseTransform(s, 0.35)])
    ) as Record<KnightAnimState, ReturnType<typeof getKnightPoseTransform>>;

    // Góc vung vũ khí của windup (kéo lùi âm sâu) khác hoàn toàn slash (vung tới) và hurt (ngửa ra sau)
    expect(poses.windup.weaponAngleRad).toBeLessThan(-1.0);
    expect(poses.slash.bodyOffsetX).toBeGreaterThan(poses.idle.bodyOffsetX);
    expect(poses.slash.handOffsetX).toBeGreaterThan(poses.windup.handOffsetX);
    expect(poses.cast.handOffsetY).toBeLessThan(poses.idle.handOffsetY);
    expect(poses.cast.castGlow).toBeGreaterThan(0.5);
    expect(poses.parry.shieldRaise).toBeGreaterThan(0.5);
    expect(poses.hurt.bodyOffsetX).toBeLessThan(0);
    expect(poses.hurt.hitFlashAlpha).toBeGreaterThan(0);

    // Kiểm tra chữ ký tư thế duy nhất cho cả 6 trạng thái
    const signatures = new Set(
      states.map((s) => {
        const p = poses[s];
        return `${p.bodyOffsetX.toFixed(2)}|${p.handOffsetY.toFixed(2)}|${p.weaponAngleRad.toFixed(2)}|${p.shieldRaise.toFixed(2)}|${p.hitFlashAlpha.toFixed(2)}`;
      })
    );
    expect(signatures.size).toBe(6);
  });

  it('11. resolveKnightVisualLoadout phản ánh áo choàng theo Chức Nghiệp, Vương Miện Toàn Tri và đồ mượn Kho Bang', () => {
    const crown = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_crown_of_lexiconia'
    )!;
    const wordbreaker = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_wordbreaker'
    )!;

    const mockHero: Pick<
      HeroSaveState,
      'equipped' | 'inventory' | 'borrowedGuildItem' | 'heroClass' | 'preferredAuraId'
    > = {
      heroClass: 'arcanist',
      preferredAuraId: 'auto',
      equipped: {
        weapon: null,
        helm: crown.id,
        armor: null,
        relic: null,
      },
      inventory: [crown],
      borrowedGuildItem: {
        vaultItemId: 'vault_1',
        guildId: 'guild_1',
        item: wordbreaker,
        expiresAt: Date.now() + 3600_000,
      },
    };

    const loadout = resolveKnightVisualLoadout(mockHero);
    expect(loadout.capeColor).toBe('#7c3aed');
    expect(loadout.isCrownHelm).toBe(true);
    expect(loadout.isWordbreaker).toBe(true);
    expect(loadout.weaponArchetype).toBe('greatsword');
    expect(loadout.auraId).toBe('mythic_gold');
  });

  it('12. drawKnightOnFrame vẽ thành công cả 7 chủng loại vũ khí lên FrameBuffer', () => {
    const frame = createPixelFrame(96, 80);

    for (const archetype of WEAPON_ARCHETYPES) {
      clearPixelFrame(frame);
      const loadout = resolveKnightVisualLoadout(null, {
        weapon: makeDummyWeapon({ weaponType: archetype, rarity: 'epic' }),
        heroClass: 'duelist',
      });
      drawKnightOnFrame(frame, {
        x: 42,
        groundY: 68,
        anim: 'slash',
        phase: 0.4,
        loadout,
      });

      const nonEmptyPixels = frame.color.reduce(
        (acc, px) => (px !== 0 ? acc + 1 : acc),
        0
      );
      expect(nonEmptyPixels).toBeGreaterThan(150);
    }
  });

  it('13. applyFastBattleTiming nhân đúng 1.6x tốc độ dt và giảm 50% hitStopSec khi bật fastBattleMode', () => {
    const normal = applyFastBattleTiming(0.016, 0.14, false);
    expect(normal.dt).toBeCloseTo(0.016, 6);
    expect(normal.hitStopSec).toBeCloseTo(0.14, 6);

    const fast = applyFastBattleTiming(0.016, 0.14, true);
    expect(fast.dt).toBeCloseTo(0.016 * 1.6, 6);
    expect(fast.hitStopSec).toBeCloseTo(0.07, 6);
  });

  it('14. pixelfxAdapter và loadPixelFxModule chạy an toàn không throw lỗi trong môi trường không có ImageData', async () => {
    const originalImageData = (globalThis as Record<string, unknown>).ImageData;
    try {
      (globalThis as Record<string, unknown>).ImageData = undefined;

      const frame = createPixelFrame(64, 64);
      const mod = await loadPixelFxModule('melee/sword-slash');
      expect(mod).not.toBeNull();

      const fx = createPixelFx(mod!, {
        x: 32,
        y: 48,
        palette: WORDBREAKER_PALETTE,
      });
      fx.update(0.08);
      fx.draw(frame, 'back');
      fx.draw(frame, 'front');

      const rgba = compositeFrameToRgba(frame);
      expect(rgba).toBeInstanceOf(Uint8ClampedArray);
      expect(rgba.length).toBe(64 * 64 * 4);

      const presentedNull = presentFrameToCanvas(null, frame, rgba);
      expect(presentedNull).toBe(false);

      const fakeCtx = {
        putImageData: () => {
          throw new Error('jsdom mock');
        },
      } as unknown as CanvasRenderingContext2D;
      expect(() => presentFrameToCanvas(fakeCtx, frame, rgba)).not.toThrow();
      expect(presentFrameToCanvas(fakeCtx, frame, rgba)).toBe(false);
    } finally {
      (globalThis as Record<string, unknown>).ImageData = originalImageData;
    }
  });

  it('15. getWeaponTypeElementLabelVi sinh nhãn tiếng Việt chuẩn cho vũ khí', () => {
    const wordbreaker = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_wordbreaker'
    )!;
    expect(getWeaponTypeElementLabelVi(wordbreaker)).toBe(
      'Trọng Kiếm · Thánh Ngữ'
    );

    const fireStaff = makeDummyWeapon({
      nameVi: 'Quyền Trượng Hỏa Ngữ',
      rarity: 'epic',
    });
    expect(getWeaponTypeElementLabelVi(fireStaff)).toBe('Pháp Trượng · Hỏa');
  });

  it('16. Cả 32 hiệu ứng trong pixelfxRegistry đều nạp động thành công và khởi tạo FxInstance hợp lệ', async () => {
    const mods = await Promise.all(
      PIXELFX_IDS.map(async (id) => ({ id, mod: await loadPixelFxModule(id) }))
    );
    for (const { id, mod } of mods) {
      expect(mod, `Module ${id} phải nạp được`).not.toBeNull();
      const fx = createPixelFx(mod!, { x: 48, y: 48, seed: 3 });
      expect(() => fx.update(0.03)).not.toThrow();
    }
  });

  it('17. Đợt 18: computeStageLayout nâng độ phân giải nội bộ mịn (~400x176) chống Mixels và giữ tỷ lệ mục tiêu', () => {
    const desktop = computeStageLayout(880, 305);
    expect(desktop.h).toBe(TARGET_STAGE_INTERNAL_HEIGHT);
    expect(desktop.w).toBeGreaterThanOrEqual(400);
    expect(desktop.pc).toBeLessThanOrEqual(2.15);
    expect(desktop.heroX / desktop.w).toBeCloseTo(0.165, 2);
    expect(desktop.targetX / desktop.w).toBeCloseTo(0.845, 2);
    expect(desktop.heroX).toBeLessThan(desktop.targetX);

    const compact = computeStageLayout(704, 308);
    expect(compact.w).toBeGreaterThanOrEqual(400);
    expect(compact.h).toBeGreaterThanOrEqual(170);

    const mobile = computeStageLayout(360, 275);
    expect(mobile.w).toBeGreaterThanOrEqual(160);
    expect(mobile.h).toBeGreaterThanOrEqual(140);
    expect(mobile.heroX).toBeLessThan(mobile.targetX);
  });

  it('18. Đợt 18: resolveStageAtmosphere và drawAmbientAtmosphere hỗ trợ đủ 3 chương (10–14 hạt sáng)', () => {
    const meadow = resolveStageAtmosphere('meadow');
    const clockwork = resolveStageAtmosphere(2);
    const citadel = resolveStageAtmosphere('citadel');

    expect(meadow.motion).toBe('firefly');
    expect(clockwork.motion).toBe('dust');
    expect(citadel.motion).toBe('ember');

    for (const theme of [meadow, clockwork, citadel]) {
      expect(theme.particleCount).toBeGreaterThanOrEqual(10);
      expect(theme.particleCount).toBeLessThanOrEqual(14);
      expect(theme.rimColor).toMatch(HEX6_RE);

      const frame = createPixelFrame(400, 176);
      expect(() =>
        drawAmbientAtmosphere(frame, 165, 1.25, theme, false)
      ).not.toThrow();
      const litPixels = frame.color.reduce((acc, px) => (px !== 0 ? acc + 1 : acc), 0);
      expect(litPixels).toBeGreaterThanOrEqual(theme.particleCount);
    }
  });

  it('19. Đợt 18: Hiệp Sĩ ~34x46 px dùng Selective Outlining (không viền đen tuyền #000) và vẽ mượt Crown of Lexiconia', () => {
    expect(makeSelectiveOutline(0xff000000)).not.toBe(0xff000000);

    const crown = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_crown_of_lexiconia'
    )!;
    const wordbreaker = LEGENDARY_GACHA_ITEMS.find(
      (i) => i.id === 'gacha_leg_wordbreaker'
    )!;
    const frame = createPixelFrame(96, 80);
    const states: KnightAnimState[] = [
      'idle',
      'windup',
      'slash',
      'cast',
      'parry',
      'hurt',
    ];

    for (const anim of states) {
      clearPixelFrame(frame);
      const loadout = resolveKnightVisualLoadout(null, {
        weapon: wordbreaker,
        helm: crown,
        heroClass: 'scholar',
      });
      expect(() =>
        drawKnightOnFrame(frame, {
          x: 44,
          groundY: 68,
          anim,
          phase: 0.45,
          loadout,
          rimColor: '#fde68a',
        })
      ).not.toThrow();

      let nonEmpty = 0;
      let pureBlack = 0;
      for (let i = 0; i < frame.color.length; i += 1) {
        const px = frame.color[i];
        if (px !== 0) {
          nonEmpty += 1;
          if (px === 0xff000000) pureBlack += 1;
        }
      }
      expect(nonEmpty).toBeGreaterThan(280);
      expect(pureBlack).toBe(0);
    }
  });
});
