import { describe, expect, it } from 'vitest';
import { INITIAL_HERO_STATE } from '../../data/gameData';
import type { GearItem, HeroSaveState } from '../../types/game';
import {
  BGM_THEMES,
  BGM_URGENT_TEMPO_MULTIPLIER,
  createBgmEngine,
  type Bgm8BitTheme,
} from '../bgm8bit';
import { scoreCefrExam, type CefrExamAnswer } from '../cefrExam';
import { resolveHeroAura } from '../visualAura';
import { parseVocabImport } from '../vocabImporter';

function makeGear(
  id: string,
  slot: GearItem['slot'],
  rarity: GearItem['rarity'],
  setId?: GearItem['setId']
): GearItem {
  return {
    id,
    nameVi: id,
    slot,
    rarity,
    setId,
    upgradeLevel: 0,
    baseAtk: 10,
    baseHp: 20,
    baseDef: 5,
    perkLabelVi: 'Test perk',
    perk: {},
  };
}

function makeHeroWithGear(
  items: GearItem[],
  preferredAuraId?: HeroSaveState['preferredAuraId']
): HeroSaveState {
  const equipped: HeroSaveState['equipped'] = {
    weapon: null,
    helm: null,
    armor: null,
    relic: null,
  };
  for (const item of items) {
    equipped[item.slot] = item.id;
  }
  return {
    ...INITIAL_HERO_STATE,
    equipped,
    inventory: items,
    preferredAuraId,
  };
}

describe('Đợt 11 — EdTech & Game Feel', () => {
  describe('parseVocabImport (CSV / TSV / Anki / Quizlet)', () => {
    it('1. Phân tích đúng CSV có chuỗi trong ngoặc kép chứa dấu phẩy và dấu ngoặc kép thoát ""', () => {
      const csv = [
        'word,meaning,example',
        '"resilient","kiên cường, bền bỉ","She stayed ""resilient"" under pressure."',
        '"mitigate","giảm nhẹ, làm dịu","Policies help mitigate risk."',
        '"ubiquitous","phổ biến khắp nơi","Smartphones are ubiquitous today."',
        '"pragmatic","thực tế, thiết thực","We need a pragmatic solution."',
      ].join('\n');

      const result = parseVocabImport(csv, 'IELTS Core');
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.words).toHaveLength(4);
      expect(result.deck.dungeonTitle).toBe('IELTS Core');
      expect(result.words[0].word).toBe('resilient');
      expect(result.words[0].meaningVi).toBe('kiên cường, bền bỉ');
      expect(result.words[0].exampleEn).toBe('She stayed "resilient" under pressure.');
    });

    it('2. Phân tích đúng TSV (Anki / Quizlet) và tự bỏ qua dòng metadata # và dòng trống', () => {
      const tsv = [
        '#separator:tab',
        '#html:false',
        '',
        'term\tdefinition\t/ipa/',
        'allocate\tphân bổ\t/ˈæl.ə.keɪt/',
        'consensus\tsự đồng thuận\t/kənˈsen.səs/',
        '',
        'deteriorate\txấu đi, suy thoái\t/dɪˈtɪə.ri.ə.reɪt/',
        'lucrative\tsinh lợi cao\t/ˈluː.krə.tɪv/',
      ].join('\n');

      const result = parseVocabImport(tsv);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.words).toHaveLength(4);
      expect(result.words[0].word).toBe('allocate');
      expect(result.words[0].ipa).toBe('/ˈæl.ə.keɪt/');
      expect(result.words[2].meaningVi).toBe('xấu đi, suy thoái');
    });

    it('3. Phân tích đúng định dạng dấu gạch ngang " - " và dấu chấm phẩy ";"', () => {
      const mixed = [
        'word - meaning',
        'articulate - diễn đạt rõ ràng, mạch lạc',
        'candid - thẳng thắn, chân thật',
        'diligent;chăm chỉ, cần cù',
        'eloquent;hùng biện, lưu loát',
      ].join('\n');

      const result = parseVocabImport(mixed);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.words.map((w) => w.word)).toEqual([
        'articulate',
        'candid',
        'diligent',
        'eloquent',
      ]);
      expect(result.words[0].meaningVi).toBe('diễn đạt rõ ràng, mạch lạc');
      expect(result.words[2].meaningVi).toBe('chăm chỉ, cần cù');
    });

    it('4. Khử trùng lặp từ không phân biệt hoa thường và tạo đủ 4 đáp án hợp lệ khác nhau', () => {
      const raw = [
        'word,meaning',
        'Optimize,Tối ưu hóa',
        'optimize,Tối ưu hóa bản lặp',
        'Scalable,Có thể mở rộng',
        'Latency,Độ trễ mạng',
        'Throughput,Thông lượng xử lý',
        'LATENCY,Độ trễ lặp lại',
      ].join('\n');

      const result = parseVocabImport(raw);
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.words).toHaveLength(4);
      expect(result.duplicateCount).toBe(2);

      for (const item of result.words) {
        expect(item.options).toHaveLength(4);
        expect(new Set(item.options.map((o) => o.toLowerCase())).size).toBe(4);
        expect(item.correctIndex).toBeGreaterThanOrEqual(0);
        expect(item.correctIndex).toBeLessThan(4);
        expect(item.options[item.correctIndex]).toBe(item.meaningVi);
      }
    });

    it('5. Báo lỗi rõ ràng khi danh sách có ít hơn 4 từ hợp lệ', () => {
      const tooFew = [
        'word,meaning',
        'alpha,đầu tiên',
        'beta,thứ hai',
        'alpha,bị trùng nên không tính thêm',
        'gamma,thứ ba',
      ].join('\n');

      const result = parseVocabImport(tooFew);
      expect(result.ok).toBe(false);
      if (result.ok) return;

      expect(result.words).toHaveLength(3);
      expect(result.error).toContain('tối thiểu 4');
    });

    it('6. Tự giới hạn tối đa 20 từ khi nhập file lớn', () => {
      const lines = Array.from({ length: 26 }, (_, i) => `word${i + 1},nghĩa số ${i + 1}`);
      const result = parseVocabImport(lines.join('\n'));
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.words).toHaveLength(20);
      expect(result.truncatedCount).toBe(6);
    });
  });

  describe('scoreCefrExam (Chấm điểm 5 kỹ năng & xếp hạng CEFR)', () => {
    it('7. Tính đúng điểm từng kỹ năng, xác định đúng kỹ năng mạnh/yếu nhất và chương đề xuất', () => {
      const answers: CefrExamAnswer[] = [
        { skill: 'reading', score: 100 },
        { skill: 'reading', score: 100 },
        { skill: 'reading', score: 100 }, // 100
        { skill: 'grammar', score: 100 },
        { skill: 'grammar', score: 0 },
        { skill: 'grammar', score: 100 }, // 67
        { skill: 'listening', score: 100 },
        { skill: 'listening', score: 0 },
        { skill: 'listening', score: 0 }, // 33
        { skill: 'speaking', score: 60 },
        { skill: 'speaking', score: 70 },
        { skill: 'speaking', score: 80 }, // 70
        { skill: 'writing', score: 60 },
        { skill: 'writing', score: 60 },
        { skill: 'writing', score: 60 }, // 60
      ];

      const res = scoreCefrExam(answers, { issuedAt: '2026-12-10T10:00:00.000Z' });
      expect(res.skillScores).toEqual({
        reading: 100,
        grammar: 67,
        listening: 33,
        speaking: 70,
        writing: 60,
      });
      // (100 + 67 + 33 + 70 + 60) / 5 = 66
      expect(res.overallScore).toBe(66);
      expect(res.cefrLevel).toBe('B1');
      expect(res.strongestSkill).toBe('reading');
      expect(res.weakestSkill).toBe('listening');
      expect(res.recommendedChapterId).toBe('clockwork');
      expect(res.certificateId).toMatch(/^LQ-CEFR-20261210-/);
    });

    it('8. Xếp hạng chính xác toàn bộ 5 mốc A1 (<35), A2 (35-54), B1 (55-74), B2 (75-89), B2+ (>=90)', () => {
      const makeUniformAnswers = (score: number): CefrExamAnswer[] => [
        { skill: 'reading', score },
        { skill: 'grammar', score },
        { skill: 'listening', score },
        { skill: 'speaking', score },
        { skill: 'writing', score },
      ];

      expect(scoreCefrExam(makeUniformAnswers(34)).cefrLevel).toBe('A1');
      expect(scoreCefrExam(makeUniformAnswers(34)).recommendedChapterId).toBe('meadow');

      expect(scoreCefrExam(makeUniformAnswers(35)).cefrLevel).toBe('A2');
      expect(scoreCefrExam(makeUniformAnswers(54)).cefrLevel).toBe('A2');
      expect(scoreCefrExam(makeUniformAnswers(54)).recommendedChapterId).toBe('meadow');

      expect(scoreCefrExam(makeUniformAnswers(55)).cefrLevel).toBe('B1');
      expect(scoreCefrExam(makeUniformAnswers(74)).cefrLevel).toBe('B1');
      expect(scoreCefrExam(makeUniformAnswers(74)).recommendedChapterId).toBe('clockwork');

      expect(scoreCefrExam(makeUniformAnswers(75)).cefrLevel).toBe('B2');
      expect(scoreCefrExam(makeUniformAnswers(89)).cefrLevel).toBe('B2');
      expect(scoreCefrExam(makeUniformAnswers(89)).recommendedChapterId).toBe('citadel');

      expect(scoreCefrExam(makeUniformAnswers(90)).cefrLevel).toBe('B2+');
      expect(scoreCefrExam(makeUniformAnswers(100)).cefrLevel).toBe('B2+');
      expect(scoreCefrExam(makeUniformAnswers(100)).recommendedChapterId).toBe('citadel');
    });
  });

  describe('resolveHeroAura (Thứ tự ưu tiên Hào Quang & tùy chọn off)', () => {
    it('9. Trả về "none" khi chưa mặc đủ Set 4/4 và không có món Huyền Thoại', () => {
      const hero = makeHeroWithGear([
        makeGear('w1', 'weapon', 'epic', 'obsidian'),
        makeGear('h1', 'helm', 'epic', 'obsidian'),
        makeGear('a1', 'armor', 'epic', 'obsidian'),
      ]);
      expect(resolveHeroAura(hero)).toBe('none');
    });

    it('10. Kiểm tra đúng thứ tự ưu tiên: Huyền Thoại > Obsidian 4/4 > Clockwork 4/4 > Meadow/Scholar 4/4', () => {
      const scholarHero = makeHeroWithGear([
        makeGear('w1', 'weapon', 'basic', 'meadow'),
        makeGear('h1', 'helm', 'basic', 'meadow'),
        makeGear('a1', 'armor', 'basic', 'scholar'),
        makeGear('r1', 'relic', 'basic', 'scholar'),
      ]);
      expect(resolveHeroAura(scholarHero)).toBe('meadow_bloom');

      const clockworkHero = makeHeroWithGear([
        makeGear('w2', 'weapon', 'advanced', 'clockwork'),
        makeGear('h2', 'helm', 'advanced', 'clockwork'),
        makeGear('a2', 'armor', 'advanced', 'clockwork'),
        makeGear('r2', 'relic', 'advanced', 'clockwork'),
      ]);
      expect(resolveHeroAura(clockworkHero)).toBe('clockwork_chrono');

      const obsidianHero = makeHeroWithGear([
        makeGear('w3', 'weapon', 'epic', 'obsidian'),
        makeGear('h3', 'helm', 'epic', 'obsidian'),
        makeGear('a3', 'armor', 'epic', 'obsidian'),
        makeGear('r3', 'relic', 'epic', 'obsidian'),
      ]);
      expect(resolveHeroAura(obsidianHero)).toBe('obsidian_storm');

      // Món bậc Legendary đè ưu tiên cao hơn cả Set Obsidian 4/4
      const legendaryOverObsidian = makeHeroWithGear([
        makeGear('w4', 'weapon', 'legendary', 'obsidian'),
        makeGear('h4', 'helm', 'epic', 'obsidian'),
        makeGear('a4', 'armor', 'epic', 'obsidian'),
        makeGear('r4', 'relic', 'epic', 'obsidian'),
      ]);
      expect(resolveHeroAura(legendaryOverObsidian)).toBe('mythic_gold');
    });

    it('11. Tôn trọng chế độ preferredAuraId = "off" và cho phép chọn hào quang khác đã kích hoạt', () => {
      const dualHero = makeHeroWithGear(
        [
          makeGear('w_leg', 'weapon', 'legendary', 'obsidian'),
          makeGear('h_obs', 'helm', 'epic', 'obsidian'),
          makeGear('a_obs', 'armor', 'epic', 'obsidian'),
          makeGear('r_obs', 'relic', 'epic', 'obsidian'),
        ],
        'off'
      );
      expect(resolveHeroAura(dualHero)).toBe('none');

      const pickObsidian = { ...dualHero, preferredAuraId: 'obsidian_storm' as const };
      expect(resolveHeroAura(pickObsidian)).toBe('obsidian_storm');

      // Nếu chọn hào quang chưa mở khóa thì fallback về hào quang ưu tiên cao nhất
      const pickLocked = { ...dualHero, preferredAuraId: 'clockwork_chrono' as const };
      expect(resolveHeroAura(pickLocked)).toBe('mythic_gold');
    });
  });

  describe('bgm8bit (Nhạc nền 8-bit động & chế độ căng thẳng)', () => {
    it('12. Đẩy tempo chính xác 1.18x khi kích hoạt chế độ căng thẳng (setUrgentMode)', () => {
      const engine = createBgmEngine();
      const themes: Bgm8BitTheme[] = ['town', 'meadow', 'clockwork', 'citadel', 'boss'];

      for (const theme of themes) {
        engine.playTheme(theme);
        engine.setUrgentMode(false);
        const normalBpm = engine.getEffectiveBpm();
        expect(normalBpm).toBe(BGM_THEMES[theme].bpm);

        engine.setUrgentMode(true);
        const urgentBpm = engine.getEffectiveBpm();
        expect(urgentBpm).toBeCloseTo(
          BGM_THEMES[theme].bpm * BGM_URGENT_TEMPO_MULTIPLIER,
          2
        );
        expect(engine.getStepDurationMs()).toBeLessThan(
          Math.round((60000 / normalBpm) / 2)
        );
      }

      engine.stop();
    });

    it('13. Chạy an toàn tuyệt đối (không throw) trong môi trường không có AudioContext', () => {
      const engine = createBgmEngine();

      expect(() => {
        engine.playTheme('boss');
        engine.setUrgentMode(true);
        engine.setDucked(true);
        engine.setVolume(0.4);
        engine.toggleEnabled();
        engine.toggleEnabled();
        engine.setDucked(false);
        engine.setUrgentMode(false);
        engine.stop();
      }).not.toThrow();

      expect(engine.isUrgentMode()).toBe(false);
      expect(engine.isDucked()).toBe(false);
    });
  });
});
