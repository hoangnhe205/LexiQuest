import React, { useEffect, useState } from 'react';
import { Flame, RotateCcw, Sparkles, X } from 'lucide-react';
import {
  COLLOCATION_CHAINS,
  MORPHEME_GLOSS_MAP,
  MORPHEME_RECIPES,
  type MorphemeCard,
} from '../data/morphemeForgeData';
import { RADICAL_META, RADICAL_RECIPES } from '../data/radicalFusionData';
import {
  dealMorphemeHand,
  evaluateCollocationStep,
  evaluateMorphemeCraft,
  type MorphemeCraftResult,
} from '../utils/morphemeForgeEngine';
import {
  createDeconstructionTarget,
  dealRadicalHand,
  evaluateRadicalDeconstruction,
  evaluateRadicalFusion,
  type RadicalDeconstructionResult,
  type RadicalDeconstructionTarget,
  type RadicalFusionResult,
} from '../utils/radicalFusionEngine';
import type { ConceptLanguage, ConceptSource } from '../utils/fsrsMemoryHub';
import { useI18n } from '../contexts/I18nContext';
import { playClick, playCrit, playDamage, playHit } from '../utils/sfx8bit';

export interface WeaponLabReviewPayload {
  word: string;
  meaningVi: string;
  meaningEn?: string;
  exampleEn?: string;
  phonetic?: string;
  language: ConceptLanguage;
  source: ConceptSource;
  isCorrect: boolean;
  usedHint?: boolean;
  responseMs?: number;
}

export interface LanguageWeaponLabModalProps {
  onClose: () => void;
  initialTab?: 'morpheme' | 'collocation' | 'radical';
  onRecordPracticeReview?: (payload: WeaponLabReviewPayload) => void;
}

export const LanguageWeaponLabModal: React.FC<LanguageWeaponLabModalProps> = ({
  onClose,
  initialTab = 'morpheme',
  onRecordPracticeReview,
}) => {
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<'morpheme' | 'collocation' | 'radical'>(initialTab);

  // Morpheme Forge state
  const [morphHand, setMorphHand] = useState<MorphemeCard[]>([]);
  const [morphCraftableCount, setMorphCraftableCount] = useState(2);
  const [morphSelectedIds, setMorphSelectedIds] = useState<string[]>([]);
  const [morphResult, setMorphResult] = useState<MorphemeCraftResult | null>(null);

  // Collocation Chain state
  const [chainIdx, setChainIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [chainCombo, setChainCombo] = useState(0);
  const [chainMsg, setChainMsg] = useState<string | null>(null);
  const [chainCompleted, setChainCompleted] = useState(false);

  // Radical Fusion / Deconstruction state
  const [radMode, setRadMode] = useState<'fusion' | 'deconstruct'>('fusion');
  const [radHand, setRadHand] = useState<string[]>([]);
  const [radCraftableCount, setRadCraftableCount] = useState(2);
  const [radSelectedIdx, setRadSelectedIdx] = useState<number[]>([]);
  const [radFusionRes, setRadFusionRes] = useState<RadicalFusionResult | null>(null);
  const [deconTarget, setDeconTarget] = useState<RadicalDeconstructionTarget | null>(null);
  const [deconSelectedIdx, setDeconSelectedIdx] = useState<number[]>([]);
  const [deconRes, setDeconRes] = useState<RadicalDeconstructionResult | null>(null);

  const dealNewMorpheme = () => {
    const dealt = dealMorphemeHand(
      MORPHEME_RECIPES,
      undefined,
      6,
      Math.random,
      MORPHEME_GLOSS_MAP
    );
    setMorphHand(dealt.hand);
    setMorphCraftableCount(dealt.craftableRecipeIds.length);
    setMorphSelectedIds([]);
    setMorphResult(null);
  };

  const dealNewRadical = () => {
    const dealt = dealRadicalHand(RADICAL_RECIPES, undefined, 6, Math.random);
    setRadHand(dealt.hand);
    setRadCraftableCount(dealt.craftableRecipeIds.length);
    setRadSelectedIdx([]);
    setRadFusionRes(null);
  };

  const dealNewDeconstruct = () => {
    const target = createDeconstructionTarget(RADICAL_RECIPES, undefined, Math.random);
    setDeconTarget(target);
    setDeconSelectedIdx([]);
    setDeconRes(null);
  };

  useEffect(() => {
    dealNewMorpheme();
    dealNewRadical();
    dealNewDeconstruct();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeChain = COLLOCATION_CHAINS[chainIdx % COLLOCATION_CHAINS.length];
  const activeStep = activeChain.steps[stepIdx];

  const handleToggleMorphCard = (id: string) => {
    playClick();
    setMorphResult(null);
    setMorphSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleCraftMorpheme = () => {
    const chosen = morphSelectedIds
      .map((id) => morphHand.find((c) => c.id === id))
      .filter((c): c is MorphemeCard => Boolean(c));
    const res = evaluateMorphemeCraft(chosen, MORPHEME_RECIPES);
    setMorphResult(res);
    if (res.matched && res.recipe) {
      if (res.isThreePartBonus) playCrit();
      else playHit();
      onRecordPracticeReview?.({
        word: res.recipe.word,
        meaningVi: res.recipe.meaningVi,
        meaningEn: res.recipe.meaningEn,
        exampleEn: res.recipe.exampleEn,
        language: 'en',
        source: 'morpheme_forge',
        isCorrect: true,
        responseMs: 3800,
      });
    } else {
      playDamage();
    }
  };

  const handlePickCollocation = (opt: string) => {
    const res = evaluateCollocationStep(activeChain, stepIdx, opt, chainCombo);
    if (res.isCorrect) {
      playHit();
      setChainCombo(res.nextCombo);
      setChainMsg(
        lang === 'en'
          ? `✅ "${opt}" — Combo ${res.comboMultiplier.toFixed(2)}×! (${activeStep.meaningEn})`
          : `✅ "${opt}" — Combo ${res.comboMultiplier.toFixed(2)}×! (${activeStep.meaningVi})`
      );
      if (res.completedChain) {
        setChainCompleted(true);
        onRecordPracticeReview?.({
          word: `${activeChain.titleEn}`,
          meaningVi: activeChain.titleVi,
          meaningEn: activeChain.titleEn,
          language: 'en',
          source: 'morpheme_forge',
          isCorrect: true,
          responseMs: 3500,
        });
      } else {
        setStepIdx(res.nextStepIndex);
      }
    } else {
      playDamage();
      setChainCombo(0);
      setChainMsg(
        lang === 'en'
          ? `❌ "${opt}" breaks the collocation! Try another word.`
          : `❌ "${opt}" chưa đúng cụm từ cố định! Hãy chọn lại.`
      );
    }
  };

  const handleToggleRadIdx = (idx: number, mode: 'fusion' | 'deconstruct') => {
    playClick();
    if (mode === 'fusion') {
      setRadFusionRes(null);
      setRadSelectedIdx((prev) => {
        if (prev.includes(idx)) return prev.filter((x) => x !== idx);
        if (prev.length >= 3) return prev;
        return [...prev, idx];
      });
    } else {
      setDeconRes(null);
      setDeconSelectedIdx((prev) => {
        if (prev.includes(idx)) return prev.filter((x) => x !== idx);
        if (prev.length >= 3) return prev;
        return [...prev, idx];
      });
    }
  };

  const handleFuseRadicals = () => {
    const chosen = radSelectedIdx.map((i) => radHand[i]).filter(Boolean);
    const res = evaluateRadicalFusion(chosen, RADICAL_RECIPES);
    setRadFusionRes(res);
    if (res.matched && res.recipe) {
      if (res.isThreePartBonus) playCrit();
      else playHit();
      onRecordPracticeReview?.({
        word: res.recipe.resultChar,
        meaningVi: res.recipe.meaningVi,
        meaningEn: res.recipe.meaningEn,
        phonetic: `${res.recipe.jaReading} · ${res.recipe.zhPinyin}`,
        language: 'ja',
        source: 'radical_fusion',
        isCorrect: true,
        responseMs: 4000,
      });
    } else {
      playDamage();
    }
  };

  const handleDeconstruct = () => {
    if (!deconTarget) return;
    const chosen = deconSelectedIdx
      .map((i) => deconTarget.poolRadicals[i])
      .filter(Boolean);
    const res = evaluateRadicalDeconstruction(deconTarget.recipe, chosen);
    setDeconRes(res);
    if (res.matched) {
      playCrit();
      onRecordPracticeReview?.({
        word: deconTarget.recipe.resultChar,
        meaningVi: deconTarget.recipe.meaningVi,
        meaningEn: deconTarget.recipe.meaningEn,
        phonetic: `${deconTarget.recipe.jaReading} · ${deconTarget.recipe.zhPinyin}`,
        language: 'zh',
        source: 'radical_fusion',
        isCorrect: true,
        responseMs: 4000,
      });
    } else {
      playDamage();
    }
  };

  const cjkStyle = {
    fontFamily: '"Noto Sans JP", "Noto Sans SC", system-ui, sans-serif',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('weaponLab.title')}
      data-testid="language-weapon-lab-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-3 sm:p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pixel-panel w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-[#121624] border-2 border-cyan-400/80 p-4 sm:p-6 space-y-4 shadow-[0_18px_50px_rgba(0,0,0,0.85)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b-2 border-[#343e5c] pb-3">
          <div className="space-y-1 min-w-0">
            <h2 className="font-pixel text-sm sm:text-base text-cyan-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t('weaponLab.title')}</span>
            </h2>
            <p className="text-xs text-slate-300">{t('weaponLab.subtitle')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('weaponLab.closeAria')}
            className="pixel-btn p-2 bg-[#1c2236] hover:bg-[#262e47] border-[#43507a] text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'morpheme', label: t('weaponLab.tabMorpheme') },
              { id: 'collocation', label: t('weaponLab.tabCollocation') },
              { id: 'radical', label: t('weaponLab.tabRadical') },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              data-testid={`weapon-lab-tab-${item.id}`}
              onClick={() => {
                playClick();
                setTab(item.id);
              }}
              className={`pixel-btn px-3 py-2 text-xs font-bold cursor-pointer ${
                tab === item.id
                  ? 'bg-cyan-500 border-cyan-200 text-[#121624]'
                  : 'bg-[#181e30] border-[#343e5c] text-slate-200 hover:border-cyan-400/70'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Morpheme Forge */}
        {tab === 'morpheme' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span>{t('weaponLab.craftableHint', { count: morphCraftableCount })}</span>
              <button
                type="button"
                onClick={dealNewMorpheme}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1c2236] border-[#43507a] text-cyan-200 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('weaponLab.dealNewHand')}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {morphHand.map((card) => {
                const selected = morphSelectedIds.includes(card.id);
                const kindTone =
                  card.kind === 'prefix'
                    ? 'text-sky-300 border-sky-400/60'
                    : card.kind === 'root'
                      ? 'text-amber-300 border-amber-400/60'
                      : 'text-emerald-300 border-emerald-400/60';
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleToggleMorphCard(card.id)}
                    className={`p-3 text-left border-2 transition-colors cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-emerald-950/65 border-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.3)]'
                        : `bg-[#181e30] hover:bg-[#232c46] ${kindTone}`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] uppercase font-mono-num">
                      <span>{card.kind}</span>
                      {selected && <span className="text-emerald-300 font-bold">✓</span>}
                    </div>
                    <div className="text-base sm:text-lg font-bold text-white">
                      {card.text}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {lang === 'en' ? card.glossEn : card.glossVi}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#2c3654]">
              <button
                type="button"
                onClick={() => setMorphSelectedIds([])}
                className="pixel-btn px-3 py-2 bg-[#1c2236] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
              >
                {t('weaponLab.clearSelection')}
              </button>
              <button
                type="button"
                onClick={handleCraftMorpheme}
                disabled={morphSelectedIds.length < 2}
                className="pixel-btn px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {t('weaponLab.craftBtn')} ({morphSelectedIds.length}/3)
              </button>
            </div>

            {morphResult && (
              <div
                className={`p-4 border-2 space-y-1.5 text-xs sm:text-sm ${
                  morphResult.matched
                    ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100'
                    : 'bg-rose-950/60 border-rose-500 text-rose-100'
                }`}
              >
                <div className="font-bold">
                  {lang === 'en' ? morphResult.reasonEn : morphResult.reasonVi}
                </div>
                {morphResult.recipe && (
                  <>
                    <div className="text-amber-300 font-semibold">
                      {lang === 'en'
                        ? morphResult.recipe.morphemeBreakdownEn
                        : morphResult.recipe.morphemeBreakdownVi}
                    </div>
                    <div className="text-slate-200">
                      {lang === 'en'
                        ? morphResult.recipe.meaningEn
                        : morphResult.recipe.meaningVi}
                    </div>
                    <div className="text-sky-200 italic">
                      &ldquo;{morphResult.recipe.exampleEn}&rdquo;
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Collocation Chain */}
        {tab === 'collocation' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono-num text-amber-300">
                  {t('weaponLab.comboLabel')}: {(1 + chainCombo * 0.25).toFixed(2)}× · Step {stepIdx + 1}/3
                </div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  {lang === 'en' ? activeChain.titleEn : activeChain.titleVi}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setChainIdx((i) => (i + 1) % COLLOCATION_CHAINS.length);
                  setStepIdx(0);
                  setChainMsg(null);
                  setChainCompleted(false);
                }}
                className="pixel-btn px-3 py-1.5 bg-[#1c2236] border-[#43507a] text-sky-200 text-xs font-bold cursor-pointer"
              >
                {t('weaponLab.nextChain')}
              </button>
            </div>

            <div className="p-4 bg-[#181e30] border-2 border-amber-400/70 text-center space-y-2">
              <div className="text-lg sm:text-2xl font-bold text-amber-200">
                {activeStep.promptPrefix} {activeStep.promptSuffix ?? ''}
              </div>
              <div className="text-xs text-slate-300">
                {lang === 'en' ? activeStep.meaningEn : activeStep.meaningVi}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {activeStep.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  disabled={chainCompleted}
                  onClick={() => handlePickCollocation(opt)}
                  className="pixel-btn py-3 px-4 bg-[#1c2236] hover:bg-[#283354] border-[#4b5b87] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {opt}
                </button>
              ))}
            </div>

            {chainMsg && (
              <div className="p-3 bg-[#181e30] border border-cyan-400/60 text-xs sm:text-sm text-cyan-100 font-semibold">
                {chainMsg}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Radical Fusion & Deconstruction */}
        {tab === 'radical' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setRadMode('fusion');
                  }}
                  className={`px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                    radMode === 'fusion'
                      ? 'bg-rose-500 border-rose-200 text-white'
                      : 'bg-[#181e30] border-[#343e5c] text-slate-300'
                  }`}
                >
                  {t('weaponLab.modeFusion')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setRadMode('deconstruct');
                  }}
                  className={`px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                    radMode === 'deconstruct'
                      ? 'bg-amber-500 border-amber-200 text-[#121624]'
                      : 'bg-[#181e30] border-[#343e5c] text-slate-300'
                  }`}
                >
                  {t('weaponLab.modeDeconstruct')}
                </button>
              </div>
              <button
                type="button"
                onClick={radMode === 'fusion' ? dealNewRadical : dealNewDeconstruct}
                className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#1c2236] border-[#43507a] text-amber-200 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t('weaponLab.dealNewHand')}</span>
              </button>
            </div>

            {radMode === 'fusion' ? (
              <div className="space-y-3">
                <div className="text-xs text-slate-300">
                  {t('weaponLab.craftableHint', { count: radCraftableCount })}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {radHand.map((rad, idx) => {
                    const selected = radSelectedIdx.includes(idx);
                    const meta = RADICAL_META[rad];
                    return (
                      <button
                        key={`${rad}-${idx}`}
                        type="button"
                        onClick={() => handleToggleRadIdx(idx, 'fusion')}
                        className={`p-3 border-2 text-center cursor-pointer transition-colors space-y-1 ${
                          selected
                            ? 'bg-rose-950/75 border-rose-300 text-white'
                            : 'bg-[#181e30] hover:bg-[#242c46] border-[#43507a] text-amber-200'
                        }`}
                        style={cjkStyle}
                      >
                        <div className="text-2xl font-bold">{rad}</div>
                        <div className="text-[10px] text-slate-300 truncate">
                          {lang === 'en' ? meta?.nameEn ?? rad : meta?.nameVi ?? rad}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setRadSelectedIdx([])}
                    className="pixel-btn px-3 py-2 bg-[#1c2236] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    {t('weaponLab.clearSelection')}
                  </button>
                  <button
                    type="button"
                    disabled={radSelectedIdx.length < 2}
                    onClick={handleFuseRadicals}
                    className="pixel-btn px-5 py-2.5 bg-rose-500 hover:bg-rose-400 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45"
                  >
                    {t('weaponLab.fuseBtn')} ({radSelectedIdx.length}/3)
                  </button>
                </div>
                {radFusionRes && (
                  <div
                    className={`p-4 border-2 text-xs sm:text-sm space-y-1 ${
                      radFusionRes.matched
                        ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100'
                        : 'bg-rose-950/60 border-rose-500 text-rose-100'
                    }`}
                  >
                    <div className="font-bold">
                      {lang === 'en' ? radFusionRes.reasonEn : radFusionRes.reasonVi}
                    </div>
                    {radFusionRes.recipe && (
                      <div className="text-amber-200" style={cjkStyle}>
                        {radFusionRes.recipe.resultChar} · {radFusionRes.recipe.jaReading} ·{' '}
                        {radFusionRes.recipe.zhPinyin}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              deconTarget && (
                <div className="space-y-3">
                  <div className="p-4 bg-[#181e30] border-2 border-amber-400/80 text-center space-y-1">
                    <div className="text-xs font-bold text-amber-300 flex items-center justify-center gap-1">
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {deconTarget.recipe.levelTag} · {deconTarget.recipe.radicals.length} radicals
                      </span>
                    </div>
                    <div className="text-5xl font-bold text-white" style={cjkStyle}>
                      {deconTarget.recipe.resultChar}
                    </div>
                    <div className="text-xs text-slate-300">
                      {lang === 'en'
                        ? deconTarget.recipe.meaningEn
                        : deconTarget.recipe.meaningVi}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                    {deconTarget.poolRadicals.map((rad, idx) => {
                      const selected = deconSelectedIdx.includes(idx);
                      const meta = RADICAL_META[rad];
                      return (
                        <button
                          key={`${rad}-${idx}`}
                          type="button"
                          onClick={() => handleToggleRadIdx(idx, 'deconstruct')}
                          className={`p-3 border-2 text-center cursor-pointer transition-colors space-y-1 ${
                            selected
                              ? 'bg-amber-950/75 border-amber-300 text-white'
                              : 'bg-[#181e30] hover:bg-[#242c46] border-[#43507a] text-sky-200'
                          }`}
                          style={cjkStyle}
                        >
                          <div className="text-2xl font-bold">{rad}</div>
                          <div className="text-[10px] text-slate-300 truncate">
                            {lang === 'en' ? meta?.nameEn ?? rad : meta?.nameVi ?? rad}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDeconSelectedIdx([])}
                      className="pixel-btn px-3 py-2 bg-[#1c2236] border-[#43507a] text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      {t('weaponLab.clearSelection')}
                    </button>
                    <button
                      type="button"
                      disabled={deconSelectedIdx.length === 0}
                      onClick={handleDeconstruct}
                      className="pixel-btn px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-45"
                    >
                      {t('weaponLab.deconstructBtn')}
                    </button>
                  </div>
                  {deconRes && (
                    <div
                      className={`p-3 border-2 text-xs sm:text-sm font-bold ${
                        deconRes.matched
                          ? 'bg-emerald-950/60 border-emerald-400 text-emerald-100'
                          : 'bg-rose-950/60 border-rose-500 text-rose-100'
                      }`}
                    >
                      {lang === 'en' ? deconRes.reasonEn : deconRes.reasonVi}
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default LanguageWeaponLabModal;
