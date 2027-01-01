/**
 * Pure Radical Fusion & Deconstruction Engine (Wave 37)
 * Multiset-accurate matching shared across Japanese (`ja-jlpt`) and Chinese (`zh-hsk`).
 */
import type {
  RadicalEffectType,
  RadicalRecipe,
} from '../data/radicalFusionData';

export interface RadicalEffectPayload {
  effectType: RadicalEffectType;
  damage: number;
  shieldPct: number;
  healPct: number;
  burnTurns: number;
  blindTurns: number;
  armorBreak: boolean;
  cleanse: boolean;
  critBonus: number;
  revealTelegraph: boolean;
  lockBreaks: number;
}

export interface RadicalFusionResult {
  matched: boolean;
  isThreePartBonus: boolean;
  triggersRadicalAffix: boolean;
  turnLost: boolean;
  recipe?: RadicalRecipe;
  effectivePower: number;
  effectPayload: RadicalEffectPayload | null;
  reasonVi: string;
  reasonEn: string;
}

export interface DealRadicalHandResult {
  hand: string[];
  craftableRecipeIds: string[];
}

export interface RadicalDeconstructionTarget {
  recipe: RadicalRecipe;
  poolRadicals: string[];
}

export interface RadicalDeconstructionResult {
  matched: boolean;
  armorBroken: boolean;
  damageBonusPct: number;
  triggersRadicalAffix: boolean;
  expectedRadicals: string[];
  reasonVi: string;
  reasonEn: string;
}

function cleanRadical(raw: string): string {
  return String(raw ?? '').trim();
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const safeRng = Math.max(0, Math.min(0.999999, rng()));
    const j = Math.floor(safeRng * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandomIndex(length: number, rng: () => number): number {
  if (length <= 1) return 0;
  const safeRng = Math.max(0, Math.min(0.999999, rng()));
  return Math.floor(safeRng * length);
}

/**
 * Produces a deterministic order-independent multiset key (e.g. ['月','日'] -> '日+月').
 */
export function buildRadicalMultisetKey(radicals: readonly string[]): string {
  return radicals
    .map(cleanRadical)
    .filter(Boolean)
    .sort()
    .join('+');
}

function countRadicals(radicals: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const r of radicals) {
    const c = cleanRadical(r);
    if (!c) continue;
    counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return counts;
}

function mergeRadicalMultisets(a: readonly string[], b: readonly string[]): string[] {
  const ca = countRadicals(a);
  const cb = countRadicals(b);
  const keys = new Set<string>([...ca.keys(), ...cb.keys()]);
  const merged: string[] = [];
  for (const key of keys) {
    const needed = Math.max(ca.get(key) ?? 0, cb.get(key) ?? 0);
    for (let i = 0; i < needed; i += 1) {
      merged.push(key);
    }
  }
  return merged;
}

export function canCraftRadicalRecipe(
  recipe: RadicalRecipe,
  hand: readonly string[]
): boolean {
  const available = countRadicals(hand);
  for (const r of recipe.radicals) {
    const c = cleanRadical(r);
    const have = available.get(c) ?? 0;
    if (have <= 0) return false;
    available.set(c, have - 1);
  }
  return true;
}

function matchesPreferredLevel(recipe: RadicalRecipe, preferredLevel?: string): boolean {
  if (!preferredLevel) return true;
  const norm = preferredLevel.trim().toLowerCase().replace(/\s+/g, '');
  if (!norm || norm === 'all') return true;
  return (
    recipe.levelTag.toLowerCase().replace(/\s+/g, '').includes(norm) ||
    recipe.jaLevel.toLowerCase() === norm ||
    recipe.zhLevel.toLowerCase() === norm
  );
}

/**
 * Deals a hand of radical cards guaranteed to allow at least 2 distinct valid Kanji/Hanzi fusions.
 */
export function dealRadicalHand(
  recipes: readonly RadicalRecipe[],
  preferredLevel?: string,
  handSize = 6,
  rng: () => number = Math.random
): DealRadicalHandResult {
  const safeSize = Math.max(4, Math.floor(Number.isFinite(handSize) ? handSize : 6));
  if (recipes.length === 0) {
    return { hand: [], craftableRecipeIds: [] };
  }

  const levelPool = recipes.filter((r) => matchesPreferredLevel(r, preferredLevel));
  const primaryPool = levelPool.length > 0 ? levelPool : recipes;

  let pickedA: RadicalRecipe | null = null;
  let pickedB: RadicalRecipe | null = null;
  let mergedCards: string[] = [];

  const shuffledPrimary = shuffleWithRng(primaryPool, rng);
  for (const candA of shuffledPrimary) {
    const compatibleBs = recipes.filter((candB) => {
      if (candB.id === candA.id) return false;
      const merged = mergeRadicalMultisets(candA.radicals, candB.radicals);
      return merged.length <= safeSize;
    });
    if (compatibleBs.length > 0) {
      pickedA = candA;
      const sameLevelBs = compatibleBs.filter((b) =>
        matchesPreferredLevel(b, preferredLevel)
      );
      const bPool = sameLevelBs.length > 0 ? sameLevelBs : compatibleBs;
      pickedB = bPool[pickRandomIndex(bPool.length, rng)];
      mergedCards = mergeRadicalMultisets(candA.radicals, pickedB.radicals);
      break;
    }
  }

  if (!pickedA) {
    pickedA = shuffledPrimary[0];
    mergedCards = [...pickedA.radicals];
  }

  const extraPool: string[] = [];
  for (const r of recipes) {
    if (r.id === pickedA.id || r.id === pickedB?.id) continue;
    for (const rad of r.radicals) {
      extraPool.push(rad);
    }
  }

  const usedSet = new Set(mergedCards);
  const uniqueExtras = Array.from(new Set(extraPool.filter((rad) => !usedSet.has(rad))));
  const fillSource = shuffleWithRng(
    uniqueExtras.length > 0 ? uniqueExtras : Array.from(new Set(extraPool)),
    rng
  );

  let fillIdx = 0;
  while (mergedCards.length < safeSize && fillSource.length > 0) {
    mergedCards.push(fillSource[fillIdx % fillSource.length]);
    fillIdx += 1;
  }

  const hand = shuffleWithRng(mergedCards.slice(0, safeSize), rng);
  const craftableRecipeIds = recipes
    .filter((recipe) => canCraftRadicalRecipe(recipe, hand))
    .map((recipe) => recipe.id);

  return { hand, craftableRecipeIds };
}

/**
 * Evaluates a fusion of 2–3 radical cards using exact order-independent multiset matching.
 * 3-radical characters gain +30% effective power and trigger the Radical Pyromancer affix hook.
 */
export function evaluateRadicalFusion(
  selectedRadicals: readonly string[],
  recipes: readonly RadicalRecipe[]
): RadicalFusionResult {
  const cleaned = selectedRadicals.map(cleanRadical).filter(Boolean);
  if (cleaned.length < 2 || cleaned.length > 3) {
    return {
      matched: false,
      isThreePartBonus: false,
      triggersRadicalAffix: false,
      turnLost: true,
      effectivePower: 0,
      effectPayload: null,
      reasonVi: 'Hãy chọn đúng 2 hoặc 3 bộ thủ để hợp thành Kanji / Hán tự.',
      reasonEn: 'Select 2 or 3 radicals to fuse a valid Kanji / Hanzi character.',
    };
  }

  const targetKey = buildRadicalMultisetKey(cleaned);
  const matchedRecipe = recipes.find(
    (recipe) => buildRadicalMultisetKey(recipe.radicals) === targetKey
  );

  if (!matchedRecipe) {
    return {
      matched: false,
      isThreePartBonus: false,
      triggersRadicalAffix: false,
      turnLost: true,
      effectivePower: 0,
      effectPayload: null,
      reasonVi: `Tổ hợp (${cleaned.join(' + ')}) chưa tạo thành công thức hợp lệ — mất lượt!`,
      reasonEn: `Combination (${cleaned.join(' + ')}) does not match any known recipe — turn lost!`,
    };
  }

  const isThreePartBonus = matchedRecipe.radicals.length >= 3;
  const effectivePower = Math.round(
    matchedRecipe.power * (isThreePartBonus ? 1.3 : 1)
  );

  let effectPayload: RadicalEffectPayload;
  switch (matchedRecipe.effectType) {
    case 'blind':
      effectPayload = {
        effectType: 'blind',
        damage: Math.round(effectivePower * 0.7),
        shieldPct: 0,
        healPct: 0,
        burnTurns: 0,
        blindTurns: 1,
        armorBreak: false,
        cleanse: false,
        critBonus: 0,
        revealTelegraph: false,
        lockBreaks: isThreePartBonus ? 1 : 0,
      };
      break;
    case 'shield':
      effectPayload = {
        effectType: 'shield',
        damage: 0,
        shieldPct: Number((effectivePower / 100).toFixed(2)),
        healPct: 0,
        burnTurns: 0,
        blindTurns: 0,
        armorBreak: false,
        cleanse: false,
        critBonus: 0,
        revealTelegraph: false,
        lockBreaks: 0,
      };
      break;
    case 'heal':
      effectPayload = {
        effectType: 'heal',
        damage: 0,
        shieldPct: 0,
        healPct: Number((effectivePower / 100).toFixed(2)),
        burnTurns: 0,
        blindTurns: 0,
        armorBreak: false,
        cleanse: false,
        critBonus: 0,
        revealTelegraph: false,
        lockBreaks: 0,
      };
      break;
    case 'burn':
      effectPayload = {
        effectType: 'burn',
        damage: effectivePower,
        shieldPct: 0,
        healPct: 0,
        burnTurns: isThreePartBonus ? 3 : 2,
        blindTurns: 0,
        armorBreak: false,
        cleanse: false,
        critBonus: 0,
        revealTelegraph: false,
        lockBreaks: 0,
      };
      break;
    case 'break_armor':
      effectPayload = {
        effectType: 'break_armor',
        damage: effectivePower,
        shieldPct: 0,
        healPct: 0,
        burnTurns: 0,
        blindTurns: 0,
        armorBreak: true,
        cleanse: false,
        critBonus: 0,
        revealTelegraph: false,
        lockBreaks: isThreePartBonus ? 2 : 1,
      };
      break;
    case 'cleanse':
      effectPayload = {
        effectType: 'cleanse',
        damage: 0,
        shieldPct: 0.06,
        healPct: 0.1,
        burnTurns: 0,
        blindTurns: 0,
        armorBreak: false,
        cleanse: true,
        critBonus: 0,
        revealTelegraph: false,
        lockBreaks: 0,
      };
      break;
    case 'buff_crit':
    default:
      effectPayload = {
        effectType: 'buff_crit',
        damage: Math.round(effectivePower * 0.6),
        shieldPct: 0,
        healPct: 0,
        burnTurns: 0,
        blindTurns: 0,
        armorBreak: false,
        cleanse: false,
        critBonus: 0.2,
        revealTelegraph:
          matchedRecipe.resultChar === '看' || matchedRecipe.resultChar === '想',
        lockBreaks: 0,
      };
      break;
  }

  return {
    matched: true,
    isThreePartBonus,
    triggersRadicalAffix: isThreePartBonus,
    turnLost: false,
    recipe: matchedRecipe,
    effectivePower,
    effectPayload,
    reasonVi: isThreePartBonus
      ? `🀄 Hợp thành 3 bộ thủ: ${matchedRecipe.resultChar} (${matchedRecipe.meaningVi}) · +30% hiệu lực!`
      : `🀄 Hợp thành: ${matchedRecipe.resultChar} (${matchedRecipe.meaningVi})!`,
    reasonEn: isThreePartBonus
      ? `🀄 3-Radical Fusion: ${matchedRecipe.resultChar} (${matchedRecipe.meaningEn}) · +30% power!`
      : `🀄 Fused: ${matchedRecipe.resultChar} (${matchedRecipe.meaningEn})!`,
  };
}

/**
 * Generates a Boss compound-character armor target with a 6-card pool containing all needed radicals.
 */
export function createDeconstructionTarget(
  recipes: readonly RadicalRecipe[],
  levelTag?: string,
  rng: () => number = Math.random
): RadicalDeconstructionTarget {
  const filtered = recipes.filter((r) => matchesPreferredLevel(r, levelTag));
  const pool = filtered.length > 0 ? filtered : recipes;
  const recipe = pool[pickRandomIndex(pool.length, rng)];

  const needed = [...recipe.radicals];
  const neededSet = new Set(needed);
  const decoyCandidates = Array.from(
    new Set(
      recipes
        .flatMap((r) => r.radicals)
        .filter((rad) => !neededSet.has(rad))
    )
  );
  const shuffledDecoys = shuffleWithRng(decoyCandidates, rng);

  const poolRadicals = [...needed];
  let idx = 0;
  while (poolRadicals.length < 6 && shuffledDecoys.length > 0) {
    poolRadicals.push(shuffledDecoys[idx % shuffledDecoys.length]);
    idx += 1;
  }

  return {
    recipe,
    poolRadicals: shuffleWithRng(poolRadicals, rng),
  };
}

/**
 * Grades reverse deconstruction of a compound Kanji/Hanzi armor glyph into its exact radical multiset.
 */
export function evaluateRadicalDeconstruction(
  targetRecipe: RadicalRecipe,
  selectedRadicals: readonly string[]
): RadicalDeconstructionResult {
  const cleaned = selectedRadicals.map(cleanRadical).filter(Boolean);
  const expectedKey = buildRadicalMultisetKey(targetRecipe.radicals);
  const actualKey = buildRadicalMultisetKey(cleaned);
  const matched = cleaned.length > 0 && actualKey === expectedKey;

  if (matched) {
    return {
      matched: true,
      armorBroken: true,
      damageBonusPct: 0.35,
      triggersRadicalAffix: true,
      expectedRadicals: [...targetRecipe.radicals],
      reasonVi: `💥 Tách vỡ giáp chữ ${targetRecipe.resultChar} (${targetRecipe.radicals.join(' + ')})! +35% sát thương phá giáp!`,
      reasonEn: `💥 Shattered ${targetRecipe.resultChar} armor (${targetRecipe.radicals.join(' + ')})! +35% break DMG!`,
    };
  }

  return {
    matched: false,
    armorBroken: false,
    damageBonusPct: 0,
    triggersRadicalAffix: false,
    expectedRadicals: [...targetRecipe.radicals],
    reasonVi: `Chưa đúng cấu tạo bộ thủ của ${targetRecipe.resultChar} (${targetRecipe.radicals.length} thẻ). Thử lại!`,
    reasonEn: `Incorrect radical breakdown for ${targetRecipe.resultChar} (${targetRecipe.radicals.length} cards needed). Try again!`,
  };
}
