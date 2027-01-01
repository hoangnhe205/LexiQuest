import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  FOCUS_ZONE_TOKENS,
  GACHA_RARITY_TOKENS,
  HIGH_CONTRAST_AAA_TOKENS,
  SKILL_LOCK_TOKENS,
  SURFACE_TOKENS,
  TONE_CONTOUR_TOKENS,
  getContrastRatio,
  getRelativeLuminance,
  hexToRgb,
  resolveToneContourToken,
} from '../wcagDesignTokens';
import {
  A11Y_PREFS_STORAGE_KEY,
  DEFAULT_A11Y_PREFERENCES,
  applyA11yPreferencesToDocument,
  loadA11yPreferences,
  normalizeA11yPreferences,
  resolveEffectiveReducedMotion,
  saveA11yPreferences,
} from '../a11yPreferences';
import {
  HERO_SAVE_BUNDLE_FORMAT,
  HERO_SAVE_BUNDLE_SCHEMA_VERSION,
  exportHeroSaveBundle,
  parseAndValidateHeroSaveBundle,
  type StorageLike,
} from '../desktopRuntime';
import { validateDistIndexHtml } from '../../../scripts/smoke-test-helpers.mjs';
import { MAIN_WORKBENCH_IDS, WORKBENCH_CATALOG } from '../workbenchCatalog';

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

function createMockDocument() {
  const attrs = new Map<string, string>();
  const styles = new Map<string, string>();
  return {
    attrs,
    styles,
    doc: {
      documentElement: {
        setAttribute(name: string, value: string) {
          attrs.set(name, value);
        },
        removeAttribute(name: string) {
          attrs.delete(name);
        },
        style: {
          setProperty(property: string, value: string) {
            styles.set(property, value);
          },
        },
      },
    },
  };
}

const STANDARD_SURFACES = [
  SURFACE_TOKENS.void,
  SURFACE_TOKENS.surface1,
  SURFACE_TOKENS.surface2,
] as const;

describe('WCAG 2.x contrast math & semantic dual-coded tokens (Wave 42)', () => {
  it('1. hexToRgb parses #RRGGBB, shorthand #RGB and rejects malformed hex', () => {
    expect(hexToRgb('#FFFFFF')).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexToRgb('#000')).toEqual({ r: 0, g: 0, b: 0 });
    expect(hexToRgb('1C2236')).toEqual({ r: 28, g: 34, b: 54 });
    expect(() => hexToRgb('#12')).toThrow();
    expect(() => hexToRgb('zzzzzz')).toThrow();
  });

  it('2. getRelativeLuminance & getContrastRatio match WCAG 2.x black/white exact 21:1', () => {
    expect(getRelativeLuminance('#000000')).toBe(0);
    expect(getRelativeLuminance('#FFFFFF')).toBe(1);
    expect(getContrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(getContrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(getContrastRatio('#1C2236', '#1C2236')).toBeCloseTo(1, 5);
    expect(getContrastRatio('#38BDF8', '#1C2236')).toBeCloseTo(
      getContrastRatio('#1C2236', '#38BDF8'),
      5
    );
  });

  it('3. proves legacy #A855F7 fails AA on #1C2236 while #C084FC passes AA', () => {
    const oldRatio = getContrastRatio('#A855F7', SURFACE_TOKENS.surface2);
    const newRatio = getContrastRatio(
      GACHA_RARITY_TOKENS.epic.hex,
      SURFACE_TOKENS.surface2
    );
    expect(oldRatio).toBeLessThan(4.5);
    expect(GACHA_RARITY_TOKENS.epic.hex).toBe('#C084FC');
    expect(newRatio).toBeGreaterThanOrEqual(4.5);
  });

  it('4. 100% of GACHA_RARITY_TOKENS achieve WCAG AA (>= 4.5:1) on all 3 standard surfaces', () => {
    for (const token of Object.values(GACHA_RARITY_TOKENS)) {
      for (const bg of STANDARD_SURFACES) {
        expect(
          getContrastRatio(token.hex, bg),
          `${token.id} (${token.hex}) on ${bg}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('5. 100% of SKILL_LOCK_TOKENS achieve WCAG AA (>= 4.5:1) on all 3 standard surfaces', () => {
    for (const token of Object.values(SKILL_LOCK_TOKENS)) {
      for (const bg of STANDARD_SURFACES) {
        expect(
          getContrastRatio(token.hex, bg),
          `${token.id} (${token.hex}) on ${bg}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('6. FOCUS_ZONE_TOKENS pass AA text (>= 4.5:1), overheat bar >= 3.0:1 & text >= 5.8:1', () => {
    for (const token of Object.values(FOCUS_ZONE_TOKENS)) {
      for (const bg of STANDARD_SURFACES) {
        expect(
          getContrastRatio(token.textHex, bg),
          `${token.id} text (${token.textHex}) on ${bg}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(
      getContrastRatio(FOCUS_ZONE_TOKENS.overheat.barHex, SURFACE_TOKENS.surface2)
    ).toBeGreaterThanOrEqual(3.0);
    expect(
      getContrastRatio(FOCUS_ZONE_TOKENS.overheat.textHex, SURFACE_TOKENS.surface2)
    ).toBeGreaterThanOrEqual(5.8);
  });

  it('7. 100% of TONE_CONTOUR_TOKENS achieve WCAG AA (>= 4.5:1) on all 3 standard surfaces', () => {
    for (const token of Object.values(TONE_CONTOUR_TOKENS)) {
      for (const bg of STANDARD_SURFACES) {
        expect(
          getContrastRatio(token.hex, bg),
          `${token.id} (${token.hex}) on ${bg}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('8. 100% of HIGH_CONTRAST_AAA_TOKENS achieve WCAG AAA (>= 7.0:1) on #0B1020', () => {
    for (const [name, hex] of Object.entries(HIGH_CONTRAST_AAA_TOKENS)) {
      expect(
        getContrastRatio(hex, SURFACE_TOKENS.highContrastCard),
        `AAA ${name} (${hex}) on ${SURFACE_TOKENS.highContrastCard}`
      ).toBeGreaterThanOrEqual(7.0);
    }
  });

  it('9. dual-coding shapes, symbols, borderStyles & lineDash styles are unique and non-empty (Greyscale Test)', () => {
    const gachaValues = Object.values(GACHA_RARITY_TOKENS);
    expect(new Set(gachaValues.map((t) => t.shape)).size).toBe(gachaValues.length);
    expect(new Set(gachaValues.map((t) => t.borderStyle)).size).toBe(gachaValues.length);
    expect(gachaValues.every((t) => t.shape.trim().length > 0)).toBe(true);

    const skillValues = Object.values(SKILL_LOCK_TOKENS);
    expect(new Set(skillValues.map((t) => t.shapeIcon)).size).toBe(skillValues.length);
    expect(new Set(skillValues.map((t) => t.symbol)).size).toBe(skillValues.length);

    const focusValues = Object.values(FOCUS_ZONE_TOKENS);
    expect(new Set(focusValues.map((t) => t.symbol)).size).toBe(focusValues.length);

    const toneValues = Object.values(TONE_CONTOUR_TOKENS);
    const toneSignatures = toneValues.map(
      (t) => `${t.lineDash.join(',')}|${t.doubleStroke ? 'double' : 'single'}`
    );
    expect(new Set(toneSignatures).size).toBe(toneValues.length);
    expect(new Set(toneValues.map((t) => t.symbol)).size).toBe(toneValues.length);
  });

  it('10. resolveToneContourToken maps Mandarin tones 1..4 and Japanese pitch patterns accurately', () => {
    expect(resolveToneContourToken({ toneCode: 1 }).id).toBe('tone1');
    expect(resolveToneContourToken({ toneCode: 2 }).id).toBe('tone2');
    expect(resolveToneContourToken({ toneCode: 3 }).id).toBe('tone3');
    expect(resolveToneContourToken({ toneCode: 4 }).doubleStroke).toBe(true);
    expect(resolveToneContourToken({ pitchPattern: 'heiban' }).id).toBe('tone1');
    expect(resolveToneContourToken({ pitchPattern: 'odaka' }).id).toBe('tone2');
    expect(resolveToneContourToken({ pitchPattern: 'nakadaka' }).id).toBe('tone3');
    expect(resolveToneContourToken({ pitchPattern: 'atamadaka' }).id).toBe('tone4');
  });
});

describe('XAG Accessibility Preferences & Save Bundle Sync (Wave 42)', () => {
  it('11. normalizeA11yPreferences safely sanitizes invalid payloads', () => {
    expect(normalizeA11yPreferences(null)).toEqual(DEFAULT_A11Y_PREFERENCES);
    expect(normalizeA11yPreferences({ textScale: '999', reducedMotion: 'fast' })).toEqual(
      DEFAULT_A11Y_PREFERENCES
    );
    expect(
      normalizeA11yPreferences({
        textScale: '130',
        highContrast: true,
        reducedMotion: 'on',
        highLegibilityFont: true,
      })
    ).toEqual({
      textScale: '130',
      highContrast: true,
      reducedMotion: 'on',
      highLegibilityFont: true,
    });
  });

  it('12. loadA11yPreferences & saveA11yPreferences round-trip under lexiquest_a11y_prefs_v1', () => {
    const storage = createMemoryStorage();
    expect(loadA11yPreferences(storage)).toEqual(DEFAULT_A11Y_PREFERENCES);

    const saved = saveA11yPreferences(
      {
        textScale: '115',
        highContrast: true,
        reducedMotion: 'on',
        highLegibilityFont: false,
      },
      storage
    );
    expect(saved.textScale).toBe('115');
    expect(loadA11yPreferences(storage)).toEqual(saved);
    expect(storage.getItem(A11Y_PREFS_STORAGE_KEY)).toContain('"highContrast":true');
  });

  it('13. applyA11yPreferencesToDocument toggles CSS scale var & data attributes cleanly', () => {
    const { attrs, styles, doc } = createMockDocument();

    expect(resolveEffectiveReducedMotion('system', true)).toBe(true);
    expect(resolveEffectiveReducedMotion('system', false)).toBe(false);
    expect(resolveEffectiveReducedMotion('on', false)).toBe(true);
    expect(resolveEffectiveReducedMotion('off', true)).toBe(false);

    applyA11yPreferencesToDocument(
      {
        textScale: '115',
        highContrast: true,
        reducedMotion: 'system',
        highLegibilityFont: true,
      },
      doc,
      true
    );

    expect(styles.get('--lq-text-scale')).toBe('1.15');
    expect(attrs.get('data-text-scale')).toBe('115');
    expect(attrs.get('data-high-contrast')).toBe('true');
    expect(attrs.get('data-reduced-motion')).toBe('true');
    expect(attrs.get('data-high-legibility')).toBe('true');

    applyA11yPreferencesToDocument(DEFAULT_A11Y_PREFERENCES, doc, false);
    expect(styles.get('--lq-text-scale')).toBe('1');
    expect(attrs.has('data-high-contrast')).toBe(false);
    expect(attrs.has('data-reduced-motion')).toBe(false);
    expect(attrs.has('data-high-legibility')).toBe(false);
  });

  it('14. exportHeroSaveBundle & parseAndValidateHeroSaveBundle sync and validate a11y prefs', () => {
    const storage = createMemoryStorage({
      lexiquest_save_v2: JSON.stringify({ level: 3 }),
      [A11Y_PREFS_STORAGE_KEY]: JSON.stringify({
        textScale: '130',
        highContrast: true,
        reducedMotion: 'on',
        highLegibilityFont: true,
      }),
    });

    const bundle = exportHeroSaveBundle(storage);
    expect(bundle.payload[A11Y_PREFS_STORAGE_KEY]).toBeDefined();

    const parsed = parseAndValidateHeroSaveBundle(JSON.stringify(bundle));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(JSON.parse(parsed.bundle.payload[A11Y_PREFS_STORAGE_KEY]).textScale).toBe(
        '130'
      );
    }

    const corrupted = parseAndValidateHeroSaveBundle(
      JSON.stringify({
        format: HERO_SAVE_BUNDLE_FORMAT,
        schemaVersion: HERO_SAVE_BUNDLE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        payload: {
          [A11Y_PREFS_STORAGE_KEY]: '{not-valid-json',
        },
      })
    );
    expect(corrupted.ok).toBe(false);
  });

  it('15. startup script tag budget stays strictly < 8', () => {
    const sampleOk = `<!doctype html><html><head><script type="module" src="/assets/index.js"></script><link rel="modulepreload" href="/assets/react.js"></head><body><div id="root"></div></body></html>`;
    expect(validateDistIndexHtml(sampleOk, { maxScriptTags: 7 }).ok).toBe(true);

    const tooManyScripts = `<!doctype html><html><head>${Array.from({ length: 8 })
      .map((_, i) => `<script src="/assets/c${i}.js"></script>`)
      .join('')}</head><body><div id="root"></div></body></html>`;
    expect(validateDistIndexHtml(tooManyScripts, { maxScriptTags: 7 }).ok).toBe(false);

    const distIndex = path.resolve(process.cwd(), 'dist/index.html');
    if (fs.existsSync(distIndex)) {
      const html = fs.readFileSync(distIndex, 'utf8');
      const res = validateDistIndexHtml(html, { maxScriptTags: 7 });
      expect(res.stats.scriptCount).toBeLessThan(8);
    }
  });

  it('16. Town Hub pillar titles pass WCAG AA (>= 4.5:1) and Atlas/Armory >= 5.5:1 on #1C2236', () => {
    for (const id of MAIN_WORKBENCH_IDS) {
      const color = WORKBENCH_CATALOG[id].accentColor;
      const ratio = getContrastRatio(color, SURFACE_TOKENS.surface2);
      expect(ratio, `${id} pillar accentColor (${color}) on ${SURFACE_TOKENS.surface2}`).toBeGreaterThanOrEqual(4.5);
    }
    expect(
      getContrastRatio(WORKBENCH_CATALOG.atlas.accentColor, SURFACE_TOKENS.surface2)
    ).toBeGreaterThanOrEqual(5.5);
    expect(
      getContrastRatio(WORKBENCH_CATALOG.armory.accentColor, SURFACE_TOKENS.surface2)
    ).toBeGreaterThanOrEqual(5.5);
    expect(
      getContrastRatio(WORKBENCH_CATALOG.hall.accentColor, SURFACE_TOKENS.surface2)
    ).toBeGreaterThanOrEqual(5.5);
  });
});
