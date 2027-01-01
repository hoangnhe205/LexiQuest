import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  CELESTIAL_BRUSH_OFFLINE_CHARS,
  CELESTIAL_BRUSH_OFFLINE_MAP,
} from '../../data/celestialBrushOfflineChars';
import {
  CELESTIAL_BRUSH_CACHE_KEY,
  MAX_INK_BOTTLES,
  chargeInkOnAccurateTurn,
  consumeInkBottle,
  createInitialInkBottleState,
  loadBrushCacheStore,
  loadCharacterStrokeData,
  refundInkBottle,
  scoreCelestialBrushResult,
} from '../celestialBrushEngine';
import {
  matchStrokeAgainstTemplate,
  recognizeBrushGesture,
  resampleStroke,
} from '../dollarQStrokeMatcher';
import type { StorageLike } from '../desktopRuntime';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('Wave 38 — Celestial Brush Offline Chars & Bundle Guard', () => {
  it('1. contains all 20 foundational N5/HSK1 characters with aligned strokes and medians', () => {
    const requiredChars = [
      '一', '二', '三', '十', '人', '大', '小', '口', '日', '月',
      '山', '川', '木', '火', '水', '土', '田', '力', '女', '明',
    ];
    expect(CELESTIAL_BRUSH_OFFLINE_CHARS.length).toBeGreaterThanOrEqual(20);
    for (const ch of requiredChars) {
      const entry = CELESTIAL_BRUSH_OFFLINE_MAP[ch];
      expect(entry).toBeDefined();
      expect(entry.strokeData.strokes.length).toBeGreaterThan(0);
      expect(entry.strokeData.strokes.length).toBe(entry.strokeData.medians.length);
      expect(entry.jaReading.trim().length).toBeGreaterThan(0);
      expect(entry.zhPinyin.trim().length).toBeGreaterThan(0);
      expect(entry.meaningVi.trim().length).toBeGreaterThan(0);
      expect(entry.meaningEn.trim().length).toBeGreaterThan(0);
      for (const strokePath of entry.strokeData.strokes) {
        expect(strokePath.startsWith('M ')).toBe(true);
      }
      for (const median of entry.strokeData.medians) {
        expect(median.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('2. bundle guard: package.json does not install hanzi-writer-data and no all.json exists in src/ or public/', () => {
    const rootDir = process.cwd();
    const pkgRaw = fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8');
    const pkg = JSON.parse(pkgRaw) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(pkg.dependencies?.['hanzi-writer-data']).toBeUndefined();
    expect(pkg.devDependencies?.['hanzi-writer-data']).toBeUndefined();
    expect(pkg.dependencies?.pitchy).toBeDefined();
    expect(pkg.dependencies?.['hanzi-writer']).toBeDefined();

    const findAllJson = (dir: string): string[] => {
      if (!fs.existsSync(dir)) return [];
      const hits: string[] = [];
      for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, item.name);
        if (item.isDirectory()) hits.push(...findAllJson(full));
        else if (item.name.toLowerCase() === 'all.json') hits.push(full);
      }
      return hits;
    };
    expect(findAllJson(path.join(rootDir, 'src'))).toEqual([]);
    expect(findAllJson(path.join(rootDir, 'public'))).toEqual([]);
  });
});

describe('Wave 38 — $Q Directional Stroke Matcher', () => {
  it('3. resamples any polyline cleanly to exactly N=32 points', () => {
    const resampled = resampleStroke(
      [
        { x: 0, y: 0 },
        { x: 100, y: 50 },
        { x: 200, y: 0 },
      ],
      32
    );
    expect(resampled).toHaveLength(32);
    expect(resampled[0].x).toBeCloseTo(0, 5);
    expect(resampled[0].y).toBeCloseTo(0, 5);
    expect(resampled[31].x).toBeCloseTo(200, 5);
    expect(resampled[31].y).toBeCloseTo(0, 5);
  });

  it('4. matches horizontal stroke strongly and rejects vertical stroke', () => {
    const horizontalDrawn = [
      { x: 10, y: 50 },
      { x: 80, y: 51 },
      { x: 160, y: 49 },
    ];
    const horizontalTpl = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ];
    const verticalTpl = [
      { x: 0, y: 0 },
      { x: 0, y: 100 },
    ];

    const hMatch = matchStrokeAgainstTemplate(horizontalDrawn, horizontalTpl);
    const vMatch = matchStrokeAgainstTemplate(horizontalDrawn, verticalTpl);
    expect(hMatch.matched).toBe(true);
    expect(hMatch.score).toBeGreaterThanOrEqual(85);
    expect(vMatch.matched).toBe(false);
    expect(vMatch.score).toBeLessThan(65);
  });

  it('5. penalizes reversed-direction strokes heavily', () => {
    const leftToRight = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ];
    const rightToLeft = [
      { x: 100, y: 0 },
      { x: 0, y: 0 },
    ];
    const reversed = matchStrokeAgainstTemplate(rightToLeft, leftToRight);
    expect(reversed.directionSimilarity).toBeLessThan(-0.9);
    expect(reversed.matched).toBe(false);
    expect(reversed.score).toBeLessThan(40);
  });

  it('6. recognizes left-falling diagonal slash (丿) and vertical stroke (丨)', () => {
    const slashLeft = [
      { x: 150, y: 20 },
      { x: 100, y: 90 },
      { x: 40, y: 160 },
    ];
    const resSlash = recognizeBrushGesture(slashLeft);
    expect(resSlash.template.id).toBe('slash_left');
    expect(resSlash.result.matched).toBe(true);

    const vertical = [
      { x: 80, y: 10 },
      { x: 82, y: 100 },
      { x: 79, y: 180 },
    ];
    const resVert = recognizeBrushGesture(vertical);
    expect(resVert.template.id).toBe('vertical');
    expect(resVert.result.matched).toBe(true);
  });
});

describe('Wave 38 — Ink Bottles, Scoring & Hybrid Lazy Loader', () => {
  it('7. manages Ink Bottle consumption, refund, and recharge capping strictly at 3', () => {
    const init = createInitialInkBottleState();
    expect(init.current).toBe(2);
    expect(init.max).toBe(MAX_INK_BOTTLES);

    const c1 = consumeInkBottle(init, 1);
    expect(c1.ok).toBe(true);
    expect(c1.nextState.current).toBe(1);

    // Non-sweet turn #1 -> progress 1, no bottle yet
    const ch1 = chargeInkOnAccurateTurn(c1.nextState, { inSweetSpot: false });
    expect(ch1.gainedBottle).toBe(false);
    expect(ch1.nextState.current).toBe(1);
    expect(ch1.nextState.turnChargeProgress).toBe(1);

    // Non-sweet turn #2 -> +1 bottle
    const ch2 = chargeInkOnAccurateTurn(ch1.nextState, { inSweetSpot: false });
    expect(ch2.gainedBottle).toBe(true);
    expect(ch2.nextState.current).toBe(2);

    // Sweet spot -> immediate +1 bottle (capped at 3)
    const ch3 = chargeInkOnAccurateTurn(ch2.nextState, { inSweetSpot: true });
    expect(ch3.gainedBottle).toBe(true);
    expect(ch3.nextState.current).toBe(3);

    // Already full -> stays capped at 3
    const ch4 = chargeInkOnAccurateTurn(ch3.nextState, { inSweetSpot: true });
    expect(ch4.gainedBottle).toBe(false);
    expect(ch4.nextState.current).toBe(3);

    const refunded = refundInkBottle(ch4.nextState, 2);
    expect(refunded.current).toBe(3);
  });

  it('8. cannot consume ink bottle when empty', () => {
    const empty = createInitialInkBottleState(0, 3);
    const res = consumeInkBottle(empty, 1);
    expect(res.ok).toBe(false);
    expect(res.nextState.current).toBe(0);
  });

  it('9. scoreCelestialBrushResult distinguishes perfectSeal vs mistakes or outline hint', () => {
    const perfect = scoreCelestialBrushResult({
      char: '明',
      totalStrokes: 8,
      mistakes: 0,
      usedOutlineHint: false,
    });
    expect(perfect.perfectSeal).toBe(true);
    expect(perfect.grade).toBe('S');
    expect(perfect.accuracy).toBe(100);
    expect(perfect.damageMultiplier).toBeGreaterThanOrEqual(1.5);
    expect(perfect.extraLockBreaks).toBeGreaterThanOrEqual(1);

    const hinted = scoreCelestialBrushResult({
      char: '明',
      totalStrokes: 8,
      mistakes: 0,
      usedOutlineHint: true,
    });
    expect(hinted.perfectSeal).toBe(false);
    expect(hinted.accuracy).toBeLessThan(100);

    const sloppy = scoreCelestialBrushResult({
      char: '火',
      totalStrokes: 4,
      mistakes: 4,
      usedOutlineHint: true,
    });
    expect(sloppy.perfectSeal).toBe(false);
    expect(sloppy.effectType).toBe('burn');
    expect(sloppy.accuracy).toBeLessThan(80);
  });

  it('10. loadCharacterStrokeData serves offline built-in chars immediately with zero fetch calls', async () => {
    const fetchSpy = vi.fn();
    const res = await loadCharacterStrokeData('火', {
      storage: createMemoryStorage(),
      fetchFn: fetchSpy as unknown as typeof fetch,
    });
    expect(res.source).toBe('offline_builtin');
    expect(res.fallbackUsed).toBe(false);
    expect(res.char).toBe('火');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('11. loadCharacterStrokeData lazy-fetches single CDN char once, caches it, and enforces LRU limit', async () => {
    const storage = createMemoryStorage();
    const mockData = {
      strokes: ['M 100 500 L 900 500'],
      medians: [[[100, 500], [900, 500]]],
    };
    const fetchSpy = vi.fn(async () => ({
      ok: true,
      json: async () => mockData,
    }));

    const first = await loadCharacterStrokeData('学', {
      storage,
      fetchFn: fetchSpy as unknown as typeof fetch,
      now: 1000,
      maxCacheEntries: 2,
    });
    expect(first.source).toBe('cdn_lazy');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    const second = await loadCharacterStrokeData('学', {
      storage,
      fetchFn: fetchSpy as unknown as typeof fetch,
      now: 2000,
      maxCacheEntries: 2,
    });
    expect(second.source).toBe('local_cache');
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Load 2 more chars -> oldest ('学') evicted by LRU maxCacheEntries=2
    await loadCharacterStrokeData('語', {
      storage,
      fetchFn: fetchSpy as unknown as typeof fetch,
      now: 3000,
      maxCacheEntries: 2,
    });
    await loadCharacterStrokeData('剣', {
      storage,
      fetchFn: fetchSpy as unknown as typeof fetch,
      now: 4000,
      maxCacheEntries: 2,
    });
    const cache = loadBrushCacheStore(storage);
    expect(Object.keys(cache)).toHaveLength(2);
    expect(cache['学']).toBeUndefined();
    expect(cache['語']).toBeDefined();
    expect(cache['剣']).toBeDefined();
    expect(storage.getItem(CELESTIAL_BRUSH_CACHE_KEY)).toBeTruthy();
  });

  it('12. loadCharacterStrokeData falls back safely to offline char when CDN fails or returns invalid data', async () => {
    const storage = createMemoryStorage();
    const failingFetch = vi.fn(async () => {
      throw new Error('offline');
    });
    const offlineRes = await loadCharacterStrokeData('龍', {
      storage,
      fetchFn: failingFetch as unknown as typeof fetch,
    });
    expect(offlineRes.source).toBe('offline_fallback');
    expect(offlineRes.fallbackUsed).toBe(true);
    expect(CELESTIAL_BRUSH_OFFLINE_MAP[offlineRes.char]).toBeDefined();

    const invalidFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ strokes: ['M 0 0 L 1 1'], medians: [] }), // mismatched lengths
    }));
    const invalidRes = await loadCharacterStrokeData('鳳', {
      storage,
      fetchFn: invalidFetch as unknown as typeof fetch,
    });
    expect(invalidRes.source).toBe('offline_fallback');
    expect(invalidRes.fallbackUsed).toBe(true);
  });
});
