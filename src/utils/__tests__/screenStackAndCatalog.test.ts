import { describe, expect, it } from 'vitest';
import {
  createInitialScreenStackState,
  getStackDepth,
  isRootInert,
  isWorkbenchInert,
  screenStackReducer,
} from '../screenStack';
import {
  ALL_WORKBENCH_IDS,
  MAIN_WORKBENCH_IDS,
  WORKBENCH_CATALOG,
  getTabUnlockState,
  getVisibleSkillTools,
  resolveActiveTargetLang,
  searchQuickTravelEntries,
  stripVietnameseDiacritics,
} from '../workbenchCatalog';
import { computeNotificationDiscipline } from '../notificationDiscipline';

describe('screenStackReducer (3-layer hard cap)', () => {
  it('starts at landing root with no overlays and depth 1', () => {
    const state = createInitialScreenStackState('landing');
    expect(state).toEqual({
      root: 'landing',
      activeWorkbench: null,
      subSheet: null,
    });
    expect(getStackDepth(state)).toBe(1);
    expect(isRootInert(state)).toBe(false);
    expect(isWorkbenchInert(state)).toBe(false);
  });

  it('opens a Workbench with default tab and marks root inert', () => {
    const s0 = createInitialScreenStackState('town');
    const s1 = screenStackReducer(s0, {
      type: 'OPEN_WORKBENCH',
      id: 'academy',
      returnFocusKey: 'town-pillar-academy',
    });
    expect(s1.activeWorkbench).toEqual({
      id: 'academy',
      tab: 'memory',
      returnFocusKey: 'town-pillar-academy',
    });
    expect(getStackDepth(s1)).toBe(2);
    expect(isRootInert(s1)).toBe(true);
    expect(isWorkbenchInert(s1)).toBe(false);
  });

  it('switches tab inside active Workbench and preserves returnFocusKey', () => {
    let state = createInitialScreenStackState('town');
    state = screenStackReducer(state, {
      type: 'OPEN_WORKBENCH',
      id: 'atlas',
      tab: 'campaign',
      returnFocusKey: 'town-pillar-atlas',
    });
    state = screenStackReducer(state, {
      type: 'SWITCH_WORKBENCH_TAB',
      tab: 'labyrinth',
      params: { floor: '2' },
    });
    expect(state.activeWorkbench).toEqual({
      id: 'atlas',
      tab: 'labyrinth',
      returnFocusKey: 'town-pillar-atlas',
      params: { floor: '2' },
    });
  });

  it('replaces existing subSheet when opening a second one (never stacks 2 subSheets)', () => {
    let state = createInitialScreenStackState('town');
    state = screenStackReducer(state, {
      type: 'OPEN_WORKBENCH',
      id: 'academy',
      tab: 'skills',
      returnFocusKey: 'town-pillar-academy',
    });
    state = screenStackReducer(state, {
      type: 'OPEN_SUBSHEET',
      id: 'fluency_blitz',
      title: 'Blitz',
      returnFocusKey: 'skill-tool-fluency_blitz',
    });
    expect(getStackDepth(state)).toBe(3);
    expect(isWorkbenchInert(state)).toBe(true);

    state = screenStackReducer(state, {
      type: 'OPEN_SUBSHEET',
      id: 'cloze_deduction',
      title: 'Cloze',
      returnFocusKey: 'skill-tool-cloze_deduction',
    });
    expect(getStackDepth(state)).toBe(3);
    expect(state.subSheet?.id).toBe('cloze_deduction');
    expect(state.subSheet?.returnFocusKey).toBe('skill-tool-cloze_deduction');
  });

  it('POP_TOP closes subSheet first, then Workbench, preserving returnFocusKey', () => {
    let state = createInitialScreenStackState('town');
    state = screenStackReducer(state, {
      type: 'OPEN_WORKBENCH',
      id: 'armory',
      tab: 'forge',
      returnFocusKey: 'town-pillar-armory',
    });
    state = screenStackReducer(state, {
      type: 'OPEN_SUBSHEET',
      id: 'tavern',
      returnFocusKey: 'btn-tavern',
    });

    state = screenStackReducer(state, { type: 'POP_TOP' });
    expect(state.subSheet).toBeNull();
    expect(state.activeWorkbench?.id).toBe('armory');
    expect(state.activeWorkbench?.returnFocusKey).toBe('town-pillar-armory');
    expect(isRootInert(state)).toBe(true);
    expect(isWorkbenchInert(state)).toBe(false);

    state = screenStackReducer(state, { type: 'POP_TOP' });
    expect(state.activeWorkbench).toBeNull();
    expect(state.subSheet).toBeNull();
    expect(isRootInert(state)).toBe(false);
    expect(getStackDepth(state)).toBe(1);

    // Further POP_TOP is a safe no-op
    expect(screenStackReducer(state, { type: 'POP_TOP' })).toBe(state);
  });

  it('SET_ROOT clears active Workbench and SubSheet by default', () => {
    let state = createInitialScreenStackState('town');
    state = screenStackReducer(state, { type: 'OPEN_WORKBENCH', id: 'hall' });
    state = screenStackReducer(state, { type: 'OPEN_SUBSHEET', id: 'ghost_arena' });
    state = screenStackReducer(state, { type: 'SET_ROOT', root: 'battle' });
    expect(state).toEqual({ root: 'battle', activeWorkbench: null, subSheet: null });
  });

  it('CLOSE_WORKBENCH closes both Workbench and any child SubSheet', () => {
    let state = createInitialScreenStackState('town');
    state = screenStackReducer(state, { type: 'OPEN_WORKBENCH', id: 'chronicle' });
    state = screenStackReducer(state, { type: 'OPEN_SUBSHEET', id: 'community_stories' });
    state = screenStackReducer(state, { type: 'CLOSE_WORKBENCH' });
    expect(state.activeWorkbench).toBeNull();
    expect(state.subSheet).toBeNull();
  });

  it('SWITCH_WORKBENCH_TAB is a safe no-op when no Workbench is open', () => {
    const state = createInitialScreenStackState('town');
    expect(screenStackReducer(state, { type: 'SWITCH_WORKBENCH_TAB', tab: 'forge' })).toBe(state);
  });
});

describe('workbenchCatalog', () => {
  it('defines strictly 5 main Workbenches + 1 System Drawer, each with <= 4 tabs', () => {
    expect(MAIN_WORKBENCH_IDS).toHaveLength(5);
    expect(ALL_WORKBENCH_IDS).toHaveLength(6);
    expect(ALL_WORKBENCH_IDS).toContain('system');

    for (const id of ALL_WORKBENCH_IDS) {
      const def = WORKBENCH_CATALOG[id];
      expect(def.tabs.length).toBeGreaterThanOrEqual(1);
      expect(def.tabs.length).toBeLessThanOrEqual(4);
    }
  });

  it('filters Skill Lab tools for English: shows EN drills, hides JA/ZH drills', () => {
    const ids = getVisibleSkillTools('en').map((t) => t.id);
    expect(ids).toEqual([
      'fluency_blitz',
      'morpheme_forge',
      'cloze_deduction',
      'scroll_debugger',
      'cefr_exam',
    ]);
    expect(ids).not.toContain('radical_fusion');
    expect(ids).not.toContain('tone_blade');
    expect(ids).not.toContain('celestial_brush');
  });

  it('filters Skill Lab tools for Japanese & Chinese: shows CJK drills, hides EN-only drills', () => {
    for (const lang of ['ja', 'zh'] as const) {
      const ids = getVisibleSkillTools(lang).map((t) => t.id);
      expect(ids).toEqual([
        'fluency_blitz',
        'radical_fusion',
        'tone_blade',
        'celestial_brush',
        'cloze_deduction',
      ]);
      expect(ids).not.toContain('morpheme_forge');
      expect(ids).not.toContain('scroll_debugger');
      expect(ids).not.toContain('cefr_exam');
    }
  });

  it('resolves target language cleanly from pack IDs and manifests', () => {
    expect(resolveActiveTargetLang('en-cefr')).toBe('en');
    expect(resolveActiveTargetLang('ja-jlpt')).toBe('ja');
    expect(resolveActiveTargetLang('zh-hsk')).toBe('zh');
    expect(resolveActiveTargetLang(undefined)).toBe('en');
  });

  it('applies soft 2-tier progressive disclosure while always allowing preview', () => {
    const earlyCampaign = getTabUnlockState('campaign', { level: 1, clearedStagesCount: 0 });
    expect(earlyCampaign.unlocked).toBe(true);
    expect(earlyCampaign.tier).toBe('core');
    expect(earlyCampaign.canPreview).toBe(true);

    const earlyLab = getTabUnlockState('labyrinth', { level: 2, clearedStagesCount: 3 });
    expect(earlyLab.unlocked).toBe(false);
    expect(earlyLab.tier).toBe('endgame');
    expect(earlyLab.canPreview).toBe(true);
    expect(earlyLab.badgeVi).toBeTruthy();

    const veteranRush = getTabUnlockState('boss_rush', { level: 8, clearedStagesCount: 12 });
    expect(veteranRush.unlocked).toBe(true);
    expect(veteranRush.badgeVi).toBeNull();
  });

  it('supports accent-insensitive Vietnamese + English Quick Travel search filtered by target lang', () => {
    expect(stripVietnameseDiacritics('Mê Cung Cổ Ngữ & Lò Rèn')).toBe('me cung co ngu & lo ren');

    const mazeMatches = searchQuickTravelEntries('me cung', 'en', 'vi');
    expect(mazeMatches.some((e) => e.workbenchId === 'atlas' && e.tab === 'labyrinth')).toBe(true);

    const forgeMatches = searchQuickTravelEntries('lo ren', 'en', 'vi');
    expect(forgeMatches.some((e) => e.workbenchId === 'armory' && e.tab === 'forge')).toBe(true);

    // EN mode hides tone_blade; JA mode reveals tone_blade
    expect(searchQuickTravelEntries('tone blade', 'en', 'en')).toHaveLength(0);
    expect(searchQuickTravelEntries('tone blade', 'ja', 'en').length).toBeGreaterThan(0);
  });
});

describe('notificationDiscipline (3-tier strict rule)', () => {
  it('separates learningPill, dailyRing, and urgentDot cleanly', () => {
    const result = computeNotificationDiscipline({
      dueCount: 5,
      darkSeedCount: 2,
      srsGardenReadyCount: 1,
      dailyLoopPoints: 65,
      claimableDailyQuests: 2,
      claimableAchievements: 1,
      hasUnfinishedMaze: false,
      hasRoomInvite: false,
      hasSaveOrPwaAlert: false,
    });

    expect(result.learningPill.visible).toBe(true);
    expect(result.learningPill.count).toBe(8);
    expect(result.learningPill.colorTone).toBe('teal');
    expect(result.dailyRing.progress).toBe(65);
    expect(result.dailyRing.claimableRewardsCount).toBe(3);
    expect(result.urgentDot.visible).toBe(false);
    expect(result.activeUrgentDotCount).toBe(0);
  });

  it('shows strictly AT MOST 1 red urgent dot following priority: unfinished_maze > room_invite > save_or_pwa_alert', () => {
    const allThree = computeNotificationDiscipline({
      hasUnfinishedMaze: true,
      hasRoomInvite: true,
      hasSaveOrPwaAlert: true,
    });
    expect(allThree.activeUrgentDotCount).toBe(1);
    expect(allThree.urgentDot.kind).toBe('unfinished_maze');
    expect(allThree.urgentDot.colorHex).toBe('#FB7185');
    expect(Object.values(allThree.urgentDotByWorkbench).filter(Boolean)).toHaveLength(1);
    expect(allThree.urgentDotByWorkbench.atlas).toBe(true);

    const inviteAndSave = computeNotificationDiscipline({
      hasUnfinishedMaze: false,
      hasRoomInvite: true,
      hasSaveOrPwaAlert: true,
    });
    expect(inviteAndSave.activeUrgentDotCount).toBe(1);
    expect(inviteAndSave.urgentDot.kind).toBe('room_invite');
    expect(inviteAndSave.urgentDotByWorkbench.hall).toBe(true);

    const saveOnly = computeNotificationDiscipline({
      hasUnfinishedMaze: false,
      hasRoomInvite: false,
      hasSaveOrPwaAlert: true,
    });
    expect(saveOnly.activeUrgentDotCount).toBe(1);
    expect(saveOnly.urgentDot.kind).toBe('save_or_pwa_alert');
    expect(saveOnly.urgentDotByWorkbench.system).toBe(true);
  });
});
