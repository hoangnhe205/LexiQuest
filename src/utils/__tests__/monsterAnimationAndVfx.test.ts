import { describe, expect, it } from 'vitest';
import {
  drawMonsterOnFrame,
  getMonsterPoseTransform,
  MONSTER_ANIM_STATES,
  type MonsterAnimState,
} from '../monsterPixelRenderer';
import {
  isMonsterVfxRegistered,
  MONSTER_ARCHETYPES,
  resolveMonsterAttackVfx,
  resolveMonsterVisualProfile,
  type MonsterArchetype,
} from '../monsterVfxCatalog';
import { createPixelFrame } from '../pixelfxAdapter';
import { PIXELFX_ID_SET } from '../pixelfxRegistry';

const HEX = /^#[0-9a-f]{6}$/i;

describe('resolveMonsterVisualProfile', () => {
  const cases: Array<[string, { name: string; chapterId?: number }, MonsterArchetype]> = [
    ['Bù Nhìn', { name: 'Bù Nhìn Luyện Tập' }, 'dummy_golem'],
    ['Slime', { name: 'Slime Mực Xanh' }, 'slime'],
    ['Gelato', { name: 'Gelato Thạch' }, 'slime'],
    ['Đồng Hồ', { name: 'Cú Đồng Hồ Cổ' }, 'clockwork'],
    ['Chronos', { name: 'Chronos' }, 'clockwork'],
    ['Malakor', { name: 'Malakor' }, 'dragon_boss'],
    ['Rồng', { name: 'Rồng Hắc Diện' }, 'dragon_boss'],
    ['Bóng Ma', { name: 'Bóng Ma Sớ Nguyền' }, 'wraith'],
    ['Vệ Binh', { name: 'Vệ Binh Cổ Ngữ' }, 'undead_knight'],
    ['Kỵ Sĩ', { name: 'Kỵ Sĩ Mực' }, 'undead_knight'],
    ['Sói', { name: 'Sói Thảo Nguyên' }, 'beast'],
    ['Yêu Tinh', { name: 'Yêu Tinh Sách' }, 'beast'],
  ];

  it.each(cases)('nhận diện %s', (_label, enemy, expected) => {
    expect(resolveMonsterVisualProfile(enemy).archetype).toBe(expected);
  });

  it('nhận diện khuôn PvP Mirror', () => {
    expect(
      resolveMonsterVisualProfile({ id: 'pvp_mirror_1', name: 'Bóng Gương' }).archetype
    ).toBe('pvp_mirror');
  });

  it('tăng scale theo bậc quái', () => {
    const normal = resolveMonsterVisualProfile({ name: 'Slime' });
    const elite = resolveMonsterVisualProfile({ name: 'Slime', isElite: true });
    const boss = resolveMonsterVisualProfile({ name: 'Slime', isBoss: true });
    expect(normal.scale).toBe(1.0);
    expect(elite.scale).toBe(1.15);
    expect(boss.scale).toBe(1.35);
  });

  it('trả về 2 bảng màu 6 mã hex hợp lệ cho mọi khuôn', () => {
    for (const a of MONSTER_ARCHETYPES) {
      const profile = resolveMonsterVisualProfile({ id: a === 'pvp_mirror' ? 'pvp' : undefined });
      expect(profile.bodyPalette).toHaveLength(6);
      expect(profile.skillPalette).toHaveLength(6);
      [...profile.bodyPalette, ...profile.skillPalette].forEach((c) =>
        expect(c).toMatch(HEX)
      );
    }
  });

  it('dự phòng theo chương/bậc khi tên lạ', () => {
    expect(resolveMonsterVisualProfile({ name: '???', isBoss: true }).archetype).toBe(
      'dragon_boss'
    );
    expect(resolveMonsterVisualProfile({ name: '???', chapterId: 1 }).archetype).toBe('slime');
  });
});

describe('resolveMonsterAttackVfx', () => {
  const kinds = ['normal', 'heavy', 'boss_skill'] as const;

  it('luôn flip=true và dùng hiệu ứng đã đăng ký trong registry', () => {
    for (const a of MONSTER_ARCHETYPES) {
      const profile = resolveMonsterVisualProfile({
        id: a === 'pvp_mirror' ? 'pvp' : undefined,
        name:
          a === 'slime'
            ? 'Slime'
            : a === 'dummy_golem'
              ? 'Bù Nhìn'
              : a === 'beast'
                ? 'Sói'
                : a === 'clockwork'
                  ? 'Đồng Hồ'
                  : a === 'wraith'
                    ? 'Bóng Ma'
                    : a === 'undead_knight'
                      ? 'Vệ Binh'
                      : 'Rồng',
      });
      expect(profile.archetype).toBe(a);
      for (const k of kinds) {
        const vfx = resolveMonsterAttackVfx(profile, k);
        expect(vfx.flip).toBe(true);
        expect(['attack', 'cast']).toContain(vfx.anim);
        expect(vfx.palette).toHaveLength(6);
        expect(PIXELFX_ID_SET.has(vfx.frontFxId)).toBe(true);
        expect(PIXELFX_ID_SET.has(vfx.impactFxId)).toBe(true);
        if (vfx.backFxId) expect(PIXELFX_ID_SET.has(vfx.backFxId)).toBe(true);
        expect(isMonsterVfxRegistered(vfx)).toBe(true);
      }
    }
  });

  it('boss_skill luôn có magic-circle phía sau + chiêu diện rộng', () => {
    const area = new Set([
      'fire/fire-tornado',
      'ice/blizzard-vortex',
      'lightning/chain-lightning',
      'shadow/dark-explosion',
    ]);
    for (const name of ['Slime', 'Bù Nhìn', 'Sói', 'Chronos', 'Bóng Ma', 'Vệ Binh', 'Malakor']) {
      const vfx = resolveMonsterAttackVfx(
        resolveMonsterVisualProfile({ name, isBoss: true }),
        'boss_skill'
      );
      expect(vfx.backFxId).toBe('arcane/magic-circle-cast');
      expect(area.has(vfx.frontFxId)).toBe(true);
      expect(vfx.flip).toBe(true);
    }
  });

  it('đòn thường/nặng không có backFxId, heavy mạnh hơn normal', () => {
    const p = resolveMonsterVisualProfile({ name: 'Sói' });
    const n = resolveMonsterAttackVfx(p, 'normal');
    const h = resolveMonsterAttackVfx(p, 'heavy');
    expect(n.backFxId).toBeUndefined();
    expect(h.shakeAmp).toBeGreaterThan(n.shakeAmp);
    expect(h.hitStopSec).toBeGreaterThan(n.hitStopSec);
  });
});

describe('getMonsterPoseTransform', () => {
  const poseOf = (s: MonsterAnimState, p = 0.5, t = 1.3) =>
    getMonsterPoseTransform(s, p, t, 'dragon_boss');

  it('7 trạng thái cho tư thế khác biệt rõ ràng', () => {
    const keys = MONSTER_ANIM_STATES.map((s) => JSON.stringify(poseOf(s)));
    expect(new Set(keys).size).toBe(MONSTER_ANIM_STATES.length);
  });

  it('attack lao trái, hurt giật lùi phải + chớp trắng', () => {
    expect(poseOf('attack').offsetX).toBeLessThan(-5);
    const hurt = poseOf('hurt', 0.1);
    expect(hurt.offsetX).toBeGreaterThan(3);
    expect(hurt.hitFlashAlpha).toBeGreaterThan(0.35);
  });

  it('telegraph lùi phải + cảnh báo; stunned có sao; defeat mờ dần', () => {
    const tel = poseOf('telegraph');
    expect(tel.offsetX).toBeGreaterThan(0);
    expect(tel.telegraphGlow).toBeGreaterThan(0.4);
    expect(poseOf('stunned').showStars).toBe(true);
    expect(poseOf('idle').showStars).toBe(false);
    expect(poseOf('defeat', 0.9).alpha).toBeLessThan(0.2);
    expect(poseOf('defeat', 0.9).dissolve).toBeGreaterThan(0.5);
    expect(poseOf('cast').jawOpen).toBeGreaterThan(poseOf('idle').jawOpen);
  });

  it('idle xoay bánh răng theo timeSec và vỗ cánh', () => {
    const a = getMonsterPoseTransform('idle', 0, 0.5, 'clockwork');
    const b = getMonsterPoseTransform('idle', 0, 1.5, 'clockwork');
    expect(a.gearAngle).not.toBe(b.gearAngle);
    expect(a.wingFlap).not.toBe(b.wingFlap);
  });

  it('chịu được progress/timeSec không hợp lệ', () => {
    const p = getMonsterPoseTransform('attack', Number.NaN, Number.NaN, 'slime');
    expect(Number.isFinite(p.offsetX)).toBe(true);
  });
});

describe('drawMonsterOnFrame', () => {
  const archetypeNames: Record<MonsterArchetype, string> = {
    slime: 'Slime',
    dummy_golem: 'Bù Nhìn',
    beast: 'Sói',
    clockwork: 'Đồng Hồ',
    wraith: 'Bóng Ma',
    undead_knight: 'Vệ Binh',
    dragon_boss: 'Rồng',
    pvp_mirror: 'pvp mirror',
  };

  it('vẽ an toàn mọi khuôn x mọi trạng thái và ghi pixel vào buffer', () => {
    for (const a of MONSTER_ARCHETYPES) {
      const profile = resolveMonsterVisualProfile({
        name: archetypeNames[a],
        isBoss: a === 'dragon_boss',
      });
      expect(profile.archetype).toBe(a);
      for (const state of MONSTER_ANIM_STATES) {
        const frame = createPixelFrame(160, 100);
        expect(() =>
          drawMonsterOnFrame(frame, {
            x: 100,
            groundY: 90,
            state,
            progress: 0.4,
            timeSec: 0.8,
            profile,
          })
        ).not.toThrow();
        if (state !== 'defeat') {
          const touched =
            frame.color.some((v) => v !== 0) || frame.light.some((v) => v !== 0);
          expect(touched).toBe(true);
        }
      }
    }
  });

  it('Đợt 18: vẽ chi tiết chuẩn 16-bit/32-bit trên khung 400x176 kèm rimColor, không dùng đen tuyền #000', () => {
    const frame = createPixelFrame(400, 176);
    for (const a of MONSTER_ARCHETYPES) {
      frame.color.fill(0);
      frame.light.fill(0);
      const profile = resolveMonsterVisualProfile({
        name: archetypeNames[a],
        isBoss: a === 'dragon_boss' || a === 'slime',
      });
      expect(() =>
        drawMonsterOnFrame(frame, {
          x: 320,
          groundY: 165,
          state: a === 'dragon_boss' ? 'telegraph' : 'idle',
          progress: 0.5,
          timeSec: 1.2,
          profile,
          rimColor: '#e9b8ff',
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
      expect(nonEmpty).toBeGreaterThan(260);
      expect(pureBlack).toBe(0);
    }
  });
});
