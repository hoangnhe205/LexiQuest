/**
 * Pure Morpheme Forge & Collocation Chain Engine (Wave 37)
 * Zero external runtime dependencies, zero DOM usage.
 */
import type {
  CollocationChain,
  MorphemeCard,
  MorphemeEffectType,
  MorphemePartKind,
  MorphemeRecipe,
} from '../data/morphemeForgeData';

export interface MorphemeEffectPayload {
  effectType: MorphemeEffectType;
  damage: number;
  shield: number;
  heal: number;
  burnTurns: number;
  dispelBuff: boolean;
  revealTelegraph: boolean;
  liveManaGain: number;
}

export interface MorphemeCraftResult {
  matched: boolean;
  isThreePartBonus: boolean;
  recipe?: MorphemeRecipe;
  effectPayload: MorphemeEffectPayload | null;
  focusShift: number;
  lockBreaks: number;
  penaltyHpRatio: number;
  reasonVi: string;
  reasonEn: string;
}

export interface CollocationStepResult {
  isCorrect: boolean;
  nextCombo: number;
  comboMultiplier: number;
  completedChain: boolean;
  nextStepIndex: number;
}

export interface DealMorphemeHandResult {
  hand: MorphemeCard[];
  craftableRecipeIds: string[];
}

export function normalizeMorphemeToken(raw: string): string {
  return String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

export function getRecipeParts(
  recipe: MorphemeRecipe
): Array<{ text: string; kind: MorphemePartKind }> {
  const parts: Array<{ text: string; kind: MorphemePartKind }> = [
    { text: recipe.prefix, kind: 'prefix' },
    { text: recipe.root, kind: 'root' },
  ];
  if (recipe.suffix && recipe.suffix.trim()) {
    parts.push({ text: recipe.suffix, kind: 'suffix' });
  }
  return parts;
}

function buildCardKey(kind: MorphemePartKind, text: string): string {
  return `${kind}:${normalizeMorphemeToken(text)}`;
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

function mergePartMultisets(
  partsA: ReadonlyArray<{ text: string; kind: MorphemePartKind }>,
  partsB: ReadonlyArray<{ text: string; kind: MorphemePartKind }>
): Array<{ text: string; kind: MorphemePartKind }> {
  const countsA = new Map<string, number>();
  const sampleMap = new Map<string, { text: string; kind: MorphemePartKind }>();
  for (const p of partsA) {
    const k = buildCardKey(p.kind, p.text);
    countsA.set(k, (countsA.get(k) ?? 0) + 1);
    sampleMap.set(k, p);
  }
  const countsB = new Map<string, number>();
  for (const p of partsB) {
    const k = buildCardKey(p.kind, p.text);
    countsB.set(k, (countsB.get(k) ?? 0) + 1);
    if (!sampleMap.has(k)) sampleMap.set(k, p);
  }
  const merged: Array<{ text: string; kind: MorphemePartKind }> = [];
  const allKeys = new Set<string>([...countsA.keys(), ...countsB.keys()]);
  for (const key of allKeys) {
    const needed = Math.max(countsA.get(key) ?? 0, countsB.get(key) ?? 0);
    const sample = sampleMap.get(key)!;
    for (let i = 0; i < needed; i += 1) {
      merged.push(sample);
    }
  }
  return merged;
}

export function canCraftMorphemeRecipe(
  recipe: MorphemeRecipe,
  hand: readonly MorphemeCard[]
): boolean {
  const available = new Map<string, number>();
  for (const card of hand) {
    const key = buildCardKey(card.kind, card.text);
    available.set(key, (available.get(key) ?? 0) + 1);
  }
  for (const part of getRecipeParts(recipe)) {
    const key = buildCardKey(part.kind, part.text);
    const count = available.get(key) ?? 0;
    if (count <= 0) return false;
    available.set(key, count - 1);
  }
  return true;
}

/**
 * Deals a hand of morpheme cards guaranteed to contain at least 2 distinct craftable recipes
 * so the player never runs into a dead-hand soft-lock.
 */
export function dealMorphemeHand(
  recipePool: readonly MorphemeRecipe[],
  targetEffect?: MorphemeEffectType,
  handSize = 6,
  rng: () => number = Math.random,
  glossMap?: Record<string, { vi: string; en: string }>
): DealMorphemeHandResult {
  const safeSize = Math.max(4, Math.floor(Number.isFinite(handSize) ? handSize : 6));
  if (recipePool.length === 0) {
    return { hand: [], craftableRecipeIds: [] };
  }

  const targeted = targetEffect
    ? recipePool.filter((r) => r.effectType === targetEffect)
    : [];
  const primaryPool = targeted.length > 0 ? targeted : recipePool;

  // Choose recipe A & recipe B whose multiset union fits inside safeSize
  let pickedA: MorphemeRecipe | null = null;
  let pickedB: MorphemeRecipe | null = null;
  let unionParts: Array<{ text: string; kind: MorphemePartKind }> = [];

  const shuffledPrimary = shuffleWithRng(primaryPool, rng);
  for (const candA of shuffledPrimary) {
    const partsA = getRecipeParts(candA);
    const compatibleBs = recipePool.filter((candB) => {
      if (candB.id === candA.id) return false;
      const merged = mergePartMultisets(partsA, getRecipeParts(candB));
      return merged.length <= safeSize;
    });
    if (compatibleBs.length > 0) {
      pickedA = candA;
      // Prefer a compatible B from targetEffect if available, otherwise any compatible B
      const targetedBs = targetEffect
        ? compatibleBs.filter((b) => b.effectType === targetEffect)
        : [];
      const bPool = targetedBs.length > 0 ? targetedBs : compatibleBs;
      pickedB = bPool[pickRandomIndex(bPool.length, rng)];
      unionParts = mergePartMultisets(partsA, getRecipeParts(pickedB));
      break;
    }
  }

  if (!pickedA) {
    pickedA = shuffledPrimary[0];
    unionParts = getRecipeParts(pickedA);
  }

  // Fill remaining slots with decoys sampled from other recipes
  const decoyPool: Array<{ text: string; kind: MorphemePartKind }> = [];
  for (const r of recipePool) {
    if (r.id === pickedA.id || r.id === pickedB?.id) continue;
    for (const part of getRecipeParts(r)) {
      decoyPool.push(part);
    }
  }

  const existingKeys = new Set(unionParts.map((p) => buildCardKey(p.kind, p.text)));
  const uniqueDecoys = decoyPool.filter(
    (p) => !existingKeys.has(buildCardKey(p.kind, p.text))
  );
  const shuffledDecoys = shuffleWithRng(
    uniqueDecoys.length > 0 ? uniqueDecoys : decoyPool,
    rng
  );

  let decoyIdx = 0;
  while (unionParts.length < safeSize && shuffledDecoys.length > 0) {
    const next = shuffledDecoys[decoyIdx % shuffledDecoys.length];
    decoyIdx += 1;
    unionParts.push(next);
  }

  const shuffledParts = shuffleWithRng(unionParts.slice(0, safeSize), rng);
  const hand: MorphemeCard[] = shuffledParts.map((part, idx) => {
    const norm = normalizeMorphemeToken(part.text);
    const gloss = glossMap?.[norm];
    return {
      id: `mc-${idx}-${part.kind}-${norm}`,
      text: part.text,
      kind: part.kind,
      glossVi: gloss?.vi ?? norm,
      glossEn: gloss?.en ?? norm,
    };
  });

  const craftableRecipeIds = recipePool
    .filter((recipe) => canCraftMorphemeRecipe(recipe, hand))
    .map((recipe) => recipe.id);

  return { hand, craftableRecipeIds };
}

function buildTokenMultisetKey(tokens: readonly string[]): string {
  return tokens
    .map(normalizeMorphemeToken)
    .filter(Boolean)
    .sort()
    .join('|');
}

function matchesMorphemeRecipe(
  selectedParts: readonly (string | MorphemeCard)[],
  recipe: MorphemeRecipe
): boolean {
  const recipeParts = getRecipeParts(recipe);
  if (selectedParts.length !== recipeParts.length) return false;

  const hasTypedCards = selectedParts.every(
    (item) => typeof item === 'object' && item !== null && 'kind' in item
  );

  if (hasTypedCards) {
    const selectedKeys = (selectedParts as MorphemeCard[])
      .map((card) => buildCardKey(card.kind, card.text))
      .sort();
    const recipeKeys = recipeParts
      .map((part) => buildCardKey(part.kind, part.text))
      .sort();
    return selectedKeys.every((key, idx) => key === recipeKeys[idx]);
  }

  const selectedTokens = selectedParts.map((item) =>
    typeof item === 'string' ? item : item.text
  );
  const recipeTokens = recipeParts.map((part) => part.text);
  return (
    buildTokenMultisetKey(selectedTokens) === buildTokenMultisetKey(recipeTokens)
  );
}

/**
 * Evaluates a selected 2-part [prefix, root] or 3-part [prefix, root, suffix] combination.
 * 3-part recipes grant +25% effective power and break +1 additional Skill Lock.
 */
export function evaluateMorphemeCraft(
  selectedParts: readonly (string | MorphemeCard)[],
  recipes: readonly MorphemeRecipe[]
): MorphemeCraftResult {
  if (!selectedParts || selectedParts.length < 2 || selectedParts.length > 3) {
    return {
      matched: false,
      isThreePartBonus: false,
      effectPayload: null,
      focusShift: 6,
      lockBreaks: 0,
      penaltyHpRatio: 0.03,
      reasonVi: 'Hãy chọn từ 2 đến 3 mảnh (Tiền tố + Gốc [+ Hậu tố]) để đúc phép.',
      reasonEn: 'Select 2 or 3 morphemes (Prefix + Root [+ Suffix]) to forge a word.',
    };
  }

  const matchedRecipe = recipes.find((recipe) =>
    matchesMorphemeRecipe(selectedParts, recipe)
  );

  if (!matchedRecipe) {
    return {
      matched: false,
      isThreePartBonus: false,
      effectPayload: null,
      focusShift: 8,
      lockBreaks: 0,
      penaltyHpRatio: 0.05,
      reasonVi: 'Tổ hợp hình vị không khớp công thức hợp lệ! Chú ý nghĩa gốc từ trước khi đúc.',
      reasonEn: 'Those morphemes do not form a valid recipe! Check the root meaning first.',
    };
  }

  const isThreePartBonus = Boolean(matchedRecipe.suffix && matchedRecipe.suffix.trim());
  const effectivePower = Math.round(
    matchedRecipe.power * (isThreePartBonus ? 1.25 : 1)
  );
  const lockBreaks =
    (matchedRecipe.effectType === 'dispel_break' ? 1 : 0) +
    (isThreePartBonus ? 1 : 0);
  const focusShift = isThreePartBonus ? -20 : -14;

  const grantsTelegraphAndMana =
    matchedRecipe.id.includes('predict') ||
    matchedRecipe.id.includes('telepathic');
  const cleansesPoison = matchedRecipe.id.includes('antitoxin');

  let effectPayload: MorphemeEffectPayload;
  switch (matchedRecipe.effectType) {
    case 'shield':
      effectPayload = {
        effectType: 'shield',
        damage: Math.round(effectivePower * 0.4),
        shield: effectivePower,
        heal: 0,
        burnTurns: 0,
        dispelBuff: false,
        revealTelegraph: false,
        liveManaGain: 0,
      };
      break;
    case 'dispel_break':
      effectPayload = {
        effectType: 'dispel_break',
        damage: effectivePower,
        shield: 0,
        heal: 0,
        burnTurns: 0,
        dispelBuff: true,
        revealTelegraph: false,
        liveManaGain: 0,
      };
      break;
    case 'attack_burn':
      effectPayload = {
        effectType: 'attack_burn',
        damage: effectivePower,
        shield: 0,
        heal: 0,
        burnTurns: isThreePartBonus ? 3 : 2,
        dispelBuff: false,
        revealTelegraph: false,
        liveManaGain: 0,
      };
      break;
    case 'utility_heal':
    default:
      effectPayload = {
        effectType: 'utility_heal',
        damage: 0,
        shield: 0,
        heal: effectivePower,
        burnTurns: 0,
        dispelBuff: cleansesPoison,
        revealTelegraph: grantsTelegraphAndMana,
        liveManaGain: grantsTelegraphAndMana ? 1 : 0,
      };
      break;
  }

  return {
    matched: true,
    isThreePartBonus,
    recipe: matchedRecipe,
    effectPayload,
    focusShift,
    lockBreaks,
    penaltyHpRatio: 0,
    reasonVi: isThreePartBonus
      ? `⚗️ Đúc hoàn hảo 3 mảnh: ${matchedRecipe.word} (+25% hiệu lực & phá thêm 1 Khóa Chiêu)!`
      : `⚗️ Đúc thành công: ${matchedRecipe.word}!`,
    reasonEn: isThreePartBonus
      ? `⚗️ 3-Part Forged: ${matchedRecipe.word} (+25% potency & +1 extra Lock Break)!`
      : `⚗️ Forged: ${matchedRecipe.word}!`,
  };
}

/**
 * Evaluates one step inside a 3-step Collocation Chain.
 */
export function evaluateCollocationStep(
  chain: CollocationChain,
  stepIndex: number,
  chosenOption: string,
  currentCombo = 0
): CollocationStepResult {
  const safeIndex = Math.max(0, Math.min(chain.steps.length - 1, Math.floor(stepIndex)));
  const step = chain.steps[safeIndex];
  if (!step) {
    return {
      isCorrect: false,
      nextCombo: 0,
      comboMultiplier: 1.0,
      completedChain: false,
      nextStepIndex: safeIndex,
    };
  }

  const isCorrect =
    String(chosenOption ?? '').trim().toLowerCase() ===
    step.answer.trim().toLowerCase();

  if (!isCorrect) {
    return {
      isCorrect: false,
      nextCombo: 0,
      comboMultiplier: 1.0,
      completedChain: false,
      nextStepIndex: safeIndex,
    };
  }

  const nextCombo = Math.max(0, Math.floor(currentCombo)) + 1;
  const comboMultiplier = Number((1 + nextCombo * 0.25).toFixed(2));
  const completedChain = safeIndex >= chain.steps.length - 1;

  return {
    isCorrect: true,
    nextCombo,
    comboMultiplier,
    completedChain,
    nextStepIndex: completedChain ? safeIndex : safeIndex + 1,
  };
}
