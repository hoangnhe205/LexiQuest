import React from 'react';
import { Shield, Sparkles, Store } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import type {
  AuraPreference,
  CompanionId,
  GearItem,
  HeroSaveState,
  LegacyCompanionId,
  StudyMode,
  TacticalHeroClassId,
} from '../../types/game';
import type { GemItem } from '../../types/forge';
import type { AffixOverrideStore } from '../../utils/mechanicalAffixes';
import {
  AURA_META,
  normalizeAuraPreference,
  resolveHeroAura,
  resolveUnlockedAuras,
} from '../../utils/visualAura';
import {
  computeActiveSetBonuses,
  getHeroClassSpec,
  HERO_CLASSES as TACTICAL_HERO_CLASSES,
  HERO_CLASS_ORDER,
} from '../../utils/tacticalBuild';
import {
  CHALLENGE_TIERS,
  getRecommendedChallengeTier,
  type ChallengeTierId,
  type ParallelEloState,
} from '../../utils/parallelElo';
import { COMPANION_CATALOG } from '../../data/gameData';
import { playClick } from '../../utils/sfx8bit';
import { HeroAuraFrame } from '../HeroAuraFrame';
import { HeroEquipmentPreviewCanvas } from '../HeroEquipmentPreviewCanvas';
import { CampForgeView } from '../CampForgeView';
import { GachaAltarModal, type GachaAltarTab } from '../GachaAltarModal';
import { CompanionModal } from '../CompanionModal';
import { ClassSelectModal } from '../ClassSelectModal';
import { TavernModal } from '../TavernModal';
import { WorkbenchShell } from './WorkbenchShell';

export interface HeroArmoryWorkbenchProps {
  activeTab: string;
  tabParams?: Record<string, string>;
  onSelectTab: (tabId: string) => void;
  onClose: () => void;
  isInert: boolean;
  subSheetId: string | null;
  onOpenSubSheet: (id: string) => void;
  onCloseSubSheet: () => void;
  hero: HeroSaveState;
  onUpdateHero: (nextHero: HeroSaveState) => void;
  onSelectHeroClass: (classId: TacticalHeroClassId) => void;
  onSelectPreferredAura: (pref: AuraPreference) => void;
  onChangeStudyMode: (mode: StudyMode) => void;
  parallelElo: ParallelEloState;
  onSelectChallengeTier: (tier: ChallengeTierId) => void;
  onEquipItem: (item: GearItem) => void;
  onUpgradeItem: (itemId: string) => void;
  onCraftBlueprint: (blueprint: GearItem) => void;
  onUnlockSkill: (skillId: string) => void;
  onResetSkills: () => void;
  onSaveGearLoadout: (presetId: string, nameVi: string) => void;
  onApplyGearLoadout: (
    presetId: string
  ) => { applied: boolean; equippedCount: number; missingCount: number };
  onUpdateGearItem: (updated: GearItem) => void;
  onUpdateGems: (nextGems: GemItem[]) => void;
  onSpendForgeResources: (goldCost: number, shardCost: number) => void;
  affixOverrides: AffixOverrideStore;
  onAffixOverridesChange: (nextStore: AffixOverrideStore) => void;
  onSelectCompanion: (companionId: LegacyCompanionId) => void;
  onEquipGachaCompanion: (companionId: CompanionId | null) => void;
  onTavernPurchaseOrReward: (
    goldDelta: number,
    shardsDelta: number,
    scrollsDelta: number
  ) => void;
}

export const HeroArmoryWorkbench: React.FC<HeroArmoryWorkbenchProps> = ({
  activeTab,
  tabParams,
  onSelectTab,
  onClose,
  isInert,
  subSheetId,
  onOpenSubSheet,
  onCloseSubSheet,
  hero,
  onUpdateHero,
  onSelectHeroClass,
  onSelectPreferredAura,
  onChangeStudyMode,
  parallelElo,
  onSelectChallengeTier,
  onEquipItem,
  onUpgradeItem,
  onCraftBlueprint,
  onUnlockSkill,
  onResetSkills,
  onSaveGearLoadout,
  onApplyGearLoadout,
  onUpdateGearItem,
  onUpdateGems,
  onSpendForgeResources,
  affixOverrides,
  onAffixOverridesChange,
  onSelectCompanion,
  onEquipGachaCompanion,
  onTavernPurchaseOrReward,
}) => {
  const { lang } = useI18n();
  const activeClass = getHeroClassSpec(hero.heroClass);
  const activeAura = resolveHeroAura(hero);
  const unlockedAuras = resolveUnlockedAuras(hero);
  const auraPref = normalizeAuraPreference(hero.preferredAuraId);
  const activeSets = computeActiveSetBonuses(hero);
  const studyMode: StudyMode =
    hero.studyMode ?? (lang === 'en' ? 'academic_en' : 'bilingual_vi');
  const gachaInitialTab: GachaAltarTab =
    tabParams?.subtab === 'encyclopedia' ? 'encyclopedia' : 'summon';
  const ownedGachaPets = hero.ownedCompanions ?? [];

  return (
    <>
      <WorkbenchShell
        workbenchId="armory"
        activeTab={activeTab}
        onSelectTab={onSelectTab}
        onClose={onClose}
        isInert={isInert}
      >
        {activeTab === 'hero' && (
          <div className="space-y-4">
            {/* Hero Preview + Quick Actions */}
            <div className="pixel-panel p-4 bg-[#161c2e] border-[#343e5c] flex flex-col lg:flex-row gap-4 items-center lg:items-start">
              <div className="shrink-0">
                <HeroAuraFrame aura={activeAura}>
                  <HeroEquipmentPreviewCanvas
                    hero={hero}
                    size={148}
                    showMeta={true}
                  />
                </HeroAuraFrame>
              </div>

              <div className="flex-1 min-w-0 space-y-3 w-full">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-pixel text-sm sm:text-base text-amber-300">
                      {activeClass.icon} {activeClass.nameVi} · Lv.{hero.level}
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {activeClass.shortDescVi}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        onOpenSubSheet('class_select');
                      }}
                      className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#202944] hover:bg-[#2a3659] border-amber-400/70 text-amber-200 text-xs font-bold cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                      {lang === 'en' ? 'Switch Class' : 'Đổi Chức Nghiệp'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playClick();
                        onOpenSubSheet('tavern');
                      }}
                      className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#202944] hover:bg-[#2a3659] border-emerald-400/70 text-emerald-200 text-xs font-bold cursor-pointer"
                    >
                      <Store className="w-3.5 h-3.5" aria-hidden="true" />
                      {lang === 'en' ? 'Tavern Shop' : 'Quán Trọ Vật Phẩm'}
                    </button>
                  </div>
                </div>

                {/* Parallel Elo & Challenge Tier */}
                <div className="p-3 bg-[#121624] border border-[#2c3654] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-mono-num font-bold text-violet-300">
                      Elo: {parallelElo.effectiveRating}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {lang === 'en' ? 'Recommended:' : 'Gợi ý:'}{' '}
                      {getRecommendedChallengeTier(parallelElo.effectiveRating).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['standard', 'focused', 'master'] as ChallengeTierId[]).map(
                      (tierId) => {
                        const selected = parallelElo.selectedTier === tierId;
                        return (
                          <button
                            key={tierId}
                            type="button"
                            onClick={() => {
                              playClick();
                              onSelectChallengeTier(tierId);
                            }}
                            className={`px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                              selected
                                ? 'bg-violet-500 border-violet-200 text-white'
                                : 'bg-[#192036] border-[#343e5c] text-slate-300 hover:border-violet-400/70'
                            }`}
                          >
                            {lang === 'en'
                              ? CHALLENGE_TIERS[tierId].labelEn
                              : CHALLENGE_TIERS[tierId].labelVi}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Study Mode & Aura Selector */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 bg-[#121624] border border-[#2c3654] space-y-2">
                    <div className="text-[11px] font-bold text-sky-300">
                      {lang === 'en' ? 'Study Mode' : 'Chế Độ Học'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['bilingual_vi', 'academic_en'] as StudyMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => onChangeStudyMode(mode)}
                          className={`px-2.5 py-1 text-[11px] font-bold border cursor-pointer ${
                            studyMode === mode
                              ? 'bg-sky-600 border-sky-300 text-white'
                              : 'bg-[#192036] border-[#343e5c] text-slate-300'
                          }`}
                        >
                          {mode === 'bilingual_vi' ? 'VI Song Ngữ' : 'Academic EN'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 bg-[#121624] border border-[#2c3654] space-y-2">
                    <div className="text-[11px] font-bold text-amber-300">
                      <Sparkles className="w-3 h-3 inline mr-1" aria-hidden="true" />
                      {lang === 'en' ? 'Hero Aura' : 'Hào Quang'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectPreferredAura('auto')}
                        className={`px-2 py-1 text-[10px] font-bold border cursor-pointer ${
                          auraPref === 'auto'
                            ? 'bg-amber-500 border-amber-200 text-[#121624]'
                            : 'bg-[#192036] border-[#343e5c] text-slate-300'
                        }`}
                      >
                        Auto
                      </button>
                      {unlockedAuras.map((auraId) => (
                        <button
                          key={auraId}
                          type="button"
                          onClick={() => onSelectPreferredAura(auraId)}
                          className={`px-2 py-1 text-[10px] font-bold border cursor-pointer ${
                            auraPref === auraId
                              ? 'bg-amber-500 border-amber-200 text-[#121624]'
                              : 'bg-[#192036] border-[#343e5c] text-slate-300'
                          }`}
                        >
                          {AURA_META[auraId].nameVi}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tactical Classes Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {HERO_CLASS_ORDER.map((classId) => {
                const spec = TACTICAL_HERO_CLASSES[classId];
                const isSelected = hero.heroClass === classId;
                return (
                  <button
                    key={classId}
                    type="button"
                    onClick={() => {
                      playClick();
                      onSelectHeroClass(classId);
                    }}
                    className={`pixel-panel p-3 text-left space-y-1 cursor-pointer border-2 ${
                      isSelected
                        ? 'bg-[#202944] border-amber-400'
                        : 'bg-[#161c2e] border-[#2f3958] hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-pixel text-xs" style={{ color: spec.accentColor }}>
                        {spec.icon} {spec.nameVi}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-bold text-amber-300">✓</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 line-clamp-2">
                      {spec.shortDescVi}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeSets.activeTiers.length > 0 && (
              <div className="pixel-panel p-3 bg-[#161c2e] border-emerald-400/50 space-y-1">
                <div className="text-xs font-pixel text-emerald-300">
                  {lang === 'en' ? 'Active Set Bonuses' : 'Hiệu Ứng Bộ Trang Bị'}
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-200">
                  {activeSets.activeTiers.map((tier) => (
                    <span
                      key={`${tier.setId}-${tier.piecesRequired}`}
                      className="px-2 py-0.5 bg-[#121624] border border-emerald-400/40"
                    >
                      {tier.setNameVi} · {tier.labelVi}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'gacha' && (
          <div className="workbench-modal-host">
            <GachaAltarModal
              hero={hero}
              initialTab={gachaInitialTab}
              onApplyGachaState={onUpdateHero}
              onEquipCompanion={onEquipGachaCompanion}
              affixOverrides={affixOverrides}
              onClose={() => onSelectTab('hero')}
            />
          </div>
        )}

        {activeTab === 'forge' && (
          <CampForgeView
            hero={hero}
            onEquip={onEquipItem}
            onUpgrade={onUpgradeItem}
            onCraft={onCraftBlueprint}
            onUnlockSkill={onUnlockSkill}
            onResetSkills={onResetSkills}
            onSaveLoadout={onSaveGearLoadout}
            onApplyLoadout={onApplyGearLoadout}
            onUpdateGearItem={onUpdateGearItem}
            onUpdateGems={onUpdateGems}
            onSpendForgeResources={onSpendForgeResources}
            affixOverrides={affixOverrides}
            onAffixOverridesChange={onAffixOverridesChange}
          />
        )}

        {activeTab === 'companions' && (
          <div className="space-y-4">
            {ownedGachaPets.length > 0 && (
              <div className="pixel-panel p-3 bg-[#161c2e] border-amber-400/50 space-y-2">
                <div className="text-xs font-pixel text-amber-300">
                  {lang === 'en' ? 'Gacha Companions' : 'Linh Thú Gacha Đã Sở Hữu'}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ownedGachaPets.map((petId) => {
                    const meta = COMPANION_CATALOG.find((c) => c.id === petId);
                    if (!meta) return null;
                    const equipped = hero.equippedCompanion === petId;
                    return (
                      <button
                        key={petId}
                        type="button"
                        onClick={() => {
                          playClick();
                          onEquipGachaCompanion(equipped ? null : petId);
                        }}
                        className={`px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                          equipped
                            ? 'bg-amber-500 border-amber-200 text-[#121624]'
                            : 'bg-[#121624] border-[#343e5c] text-slate-200 hover:border-amber-400'
                        }`}
                      >
                        {meta.nameVi} {equipped ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="workbench-modal-host">
              <CompanionModal
                hero={hero}
                onSelectCompanion={onSelectCompanion}
                onClose={() => onSelectTab('hero')}
              />
            </div>
          </div>
        )}
      </WorkbenchShell>

      {subSheetId === 'class_select' && (
        <ClassSelectModal
          currentClass={hero.heroClass}
          onSelect={(classId) => {
            onSelectHeroClass(classId);
            onCloseSubSheet();
          }}
          onClose={onCloseSubSheet}
        />
      )}

      {subSheetId === 'tavern' && (
        <TavernModal
          hero={hero}
          onPurchaseOrReward={onTavernPurchaseOrReward}
          onClose={onCloseSubSheet}
        />
      )}
    </>
  );
};
