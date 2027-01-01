import { describe, expect, it, vi } from 'vitest';
import {
  computeBattleViewportPreset,
  previewFocusOverdriveTarget,
} from '../battleViewportLayout';
import {
  installIframeGuards,
  isRunningInIframe,
  shouldPreventGameKeyScroll,
  type MinimalDocumentTarget,
  type MinimalWindowTarget,
} from '../iframeGuard';
import { createInitialFocusGauge } from '../tacticalCombatEngine';

function createMockTarget() {
  const listeners = new Map<string, Array<{ fn: (ev: unknown) => void; capture: boolean }>>();

  const addEventListener = vi.fn(
    (type: string, listener: (ev: unknown) => void, options?: boolean | AddEventListenerOptions) => {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      const list = listeners.get(type) ?? [];
      list.push({ fn: listener, capture });
      listeners.set(type, list);
    }
  );

  const removeEventListener = vi.fn(
    (type: string, listener: (ev: unknown) => void, options?: boolean | EventListenerOptions) => {
      const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
      const list = listeners.get(type) ?? [];
      listeners.set(
        type,
        list.filter((entry) => !(entry.fn === listener && entry.capture === capture))
      );
    }
  );

  const dispatch = (type: string, event: unknown) => {
    const list = [...(listeners.get(type) ?? [])];
    for (const entry of list) {
      entry.fn(event);
    }
  };

  const count = (type?: string) => {
    if (type) return (listeners.get(type) ?? []).length;
    let total = 0;
    for (const list of listeners.values()) total += list.length;
    return total;
  };

  return { addEventListener, removeEventListener, dispatch, count };
}

describe('Đợt 40 — battleViewportLayout & iframeGuard', () => {
  it('1. desktop_720p (1280x720) có tổng chiều cao đúng 720px và scale nguyên bội 2x', () => {
    const preset = computeBattleViewportPreset({ width: 1280, height: 720 });
    expect(preset.id).toBe('desktop_720p');
    expect(preset.headerHeight).toBe(48);
    expect(preset.stageHeight).toBe(360);
    expect(preset.trayHeight).toBe(312);
    expect(preset.headerHeight + preset.stageHeight + preset.trayHeight).toBe(720);
    expect(preset.totalHeight).toBe(720);
    expect(preset.scale).toBe(2);
    expect(preset.canvasCrop).toEqual({ x: 0, y: 0, w: 400, h: 176 });
    expect(preset.canvasCssWidth).toBe(800);
    expect(preset.canvasCssHeight).toBe(352);
    expect(preset.wingWidth).toBe(224);
    expect(preset.maxContainerWidth).toBe(1280);
  });

  it('2. ultrawide (2560x1080) vẫn neo khung giữa 16:9 maxContainerWidth 1280px', () => {
    const preset = computeBattleViewportPreset({ width: 2560, height: 1080 });
    expect(preset.id).toBe('desktop_720p');
    expect(preset.maxContainerWidth).toBe(1280);
    expect(preset.scale).toBe(2);
  });

  it('3. itch_960_mode_b (960x540, prompt ngắn) cắt 320x128 @ 2x và tổng cao đúng 540px', () => {
    const preset = computeBattleViewportPreset({
      width: 960,
      height: 540,
      hasLongPrompt: false,
    });
    expect(preset.id).toBe('itch_960_mode_b');
    expect(preset.headerHeight).toBe(40);
    expect(preset.stageHeight).toBe(264);
    expect(preset.trayHeight).toBe(236);
    expect(preset.headerHeight + preset.stageHeight + preset.trayHeight).toBe(540);
    expect(preset.canvasCrop).toEqual({ x: 40, y: 24, w: 320, h: 128 });
    expect(preset.scale).toBe(2);
    expect(preset.canvasCssWidth).toBe(640);
    expect(preset.canvasCssHeight).toBe(256);
    expect(preset.wingWidth).toBe(144);
  });

  it('4. itch_960_mode_a (960x540, prompt dài/Ruby) giữ 400x176 @ 1x và tổng cao đúng 540px', () => {
    const preset = computeBattleViewportPreset({
      width: 960,
      height: 540,
      hasLongPrompt: true,
    });
    expect(preset.id).toBe('itch_960_mode_a');
    expect(preset.headerHeight).toBe(40);
    expect(preset.stageHeight).toBe(184);
    expect(preset.trayHeight).toBe(316);
    expect(preset.headerHeight + preset.stageHeight + preset.trayHeight).toBe(540);
    expect(preset.canvasCrop).toEqual({ x: 0, y: 0, w: 400, h: 176 });
    expect(preset.scale).toBe(1);
    expect(preset.canvasCssWidth).toBe(400);
    expect(preset.canvasCssHeight).toBe(176);
    expect(preset.wingWidth).toBe(264);
  });

  it('5. mobile_portrait (375x812) khóa canvasCssWidth <= 352 để hết hẳn tràn ngang 25px', () => {
    const preset = computeBattleViewportPreset({
      width: 375,
      height: 812,
      isKeyboardOpen: false,
    });
    expect(preset.id).toBe('mobile_portrait');
    expect(preset.scale).toBe(1);
    expect(preset.canvasCrop).toEqual({ x: 24, y: 0, w: 352, h: 176 });
    expect(preset.canvasCssWidth).toBeLessThanOrEqual(352);
    expect(preset.canvasCssWidth).toBeLessThan(375);
    expect(preset.isMobile).toBe(true);
    expect(preset.showSideWings).toBe(false);
  });

  it('6. mobile_portrait trên màn cực nhỏ (320x640) co canvasCssWidth <= 304', () => {
    const preset = computeBattleViewportPreset({
      width: 320,
      height: 640,
      isKeyboardOpen: false,
    });
    expect(preset.id).toBe('mobile_portrait');
    expect(preset.canvasCssWidth).toBe(304);
    expect(preset.canvasCssWidth).toBeLessThan(320);
  });

  it('7. mobile_keyboard_compact (375x812, bàn phím mở) thu gọn stageHeight về đúng 48px', () => {
    const preset = computeBattleViewportPreset({
      width: 375,
      height: 812,
      isKeyboardOpen: true,
    });
    expect(preset.id).toBe('mobile_keyboard_compact');
    expect(preset.headerHeight).toBe(40);
    expect(preset.stageHeight).toBe(48);
    expect(preset.isCompactStage).toBe(true);
    expect(preset.canvasCssWidth).toBeLessThanOrEqual(352);
  });

  it('8. previewFocusOverdriveTarget dự báo giảm -22 khi chọn đúng kỹ năng sáng đèn & không mutate state', () => {
    const initial = {
      ...createInitialFocusGauge({ initialSkill: 'reading' }),
      value: 60,
      zone: 'sweet' as const,
      highlightedSkill: 'reading' as const,
    };
    const snapshot = { ...initial };
    const preview = previewFocusOverdriveTarget(initial, 'reading');
    expect(preview.delta).toBe(-22);
    expect(preview.predictedValue).toBe(38);
    expect(preview.predictedZone).toBe('sweet');
    expect(preview.isHighlightedMatch).toBe(true);
    expect(initial).toEqual(snapshot);
  });

  it('9. previewFocusOverdriveTarget dự báo tăng +15 lên overheat khi spam kỹ năng khác', () => {
    const initial = {
      ...createInitialFocusGauge({ initialSkill: 'reading' }),
      value: 65,
      zone: 'sweet' as const,
      highlightedSkill: 'reading' as const,
    };
    const preview = previewFocusOverdriveTarget(initial, 'writing');
    expect(preview.delta).toBe(15);
    expect(preview.predictedValue).toBe(80);
    expect(preview.predictedZone).toBe('overheat');
    expect(preview.isHighlightedMatch).toBe(false);
  });

  it('10. previewFocusOverdriveTarget trả delta = 0 khi candidateSkill là null', () => {
    const initial = createInitialFocusGauge({ initialSkill: 'reading' });
    const preview = previewFocusOverdriveTarget(initial, null);
    expect(preview.predictedValue).toBe(initial.value);
    expect(preview.predictedZone).toBe(initial.zone);
    expect(preview.delta).toBe(0);
    expect(preview.isHighlightedMatch).toBe(false);
  });

  it('11. shouldPreventGameKeyScroll trả true cho Space/Spacebar/Arrow keys trên body', () => {
    const bodyTarget = { tagName: 'BODY', isContentEditable: false } as unknown as EventTarget;
    expect(shouldPreventGameKeyScroll({ key: ' ', target: bodyTarget })).toBe(true);
    expect(shouldPreventGameKeyScroll({ key: 'Spacebar', target: bodyTarget })).toBe(true);
    expect(shouldPreventGameKeyScroll({ key: 'ArrowUp', target: bodyTarget })).toBe(true);
    expect(shouldPreventGameKeyScroll({ key: 'ArrowDown', target: bodyTarget })).toBe(true);
    expect(shouldPreventGameKeyScroll({ key: 'ArrowLeft', target: bodyTarget })).toBe(true);
    expect(shouldPreventGameKeyScroll({ key: 'ArrowRight', target: bodyTarget })).toBe(true);
    expect(shouldPreventGameKeyScroll({ key: 'a', target: bodyTarget })).toBe(false);
  });

  it('12. shouldPreventGameKeyScroll trả false khi focus ở INPUT, TEXTAREA, SELECT, contentEditable', () => {
    const input = { tagName: 'INPUT' } as unknown as EventTarget;
    const textarea = { tagName: 'TEXTAREA' } as unknown as EventTarget;
    const select = { tagName: 'SELECT' } as unknown as EventTarget;
    const editable = { tagName: 'DIV', isContentEditable: true } as unknown as EventTarget;
    expect(shouldPreventGameKeyScroll({ key: ' ', target: input })).toBe(false);
    expect(shouldPreventGameKeyScroll({ key: 'ArrowDown', target: textarea })).toBe(false);
    expect(shouldPreventGameKeyScroll({ key: 'ArrowUp', target: select })).toBe(false);
    expect(shouldPreventGameKeyScroll({ key: ' ', target: editable })).toBe(false);
  });

  it('13. installIframeGuards gọi onUnlockAudio đúng 1 lần sau tương tác đầu tiên và gỡ listener sạch', () => {
    const mockWin = createMockTarget();
    const mockDoc = createMockTarget();
    const onUnlockAudio = vi.fn();
    const focusSpy = vi.fn();

    const cleanup = installIframeGuards({
      onUnlockAudio,
      targetWindow: {
        ...mockWin,
        focus: focusSpy,
      } as unknown as MinimalWindowTarget,
      targetDocument: mockDoc as unknown as MinimalDocumentTarget,
    });

    mockWin.dispatch('pointerdown', {});
    mockWin.dispatch('touchend', {});
    mockWin.dispatch('keydown', { key: 'a' });
    expect(onUnlockAudio).toHaveBeenCalledTimes(1);

    cleanup();
    expect(mockWin.count()).toBe(0);
    expect(mockDoc.count()).toBe(0);
  });

  it('14. installIframeGuards gọi window.focus() trên mousedown', () => {
    const mockWin = createMockTarget();
    const mockDoc = createMockTarget();
    const focusSpy = vi.fn();

    const cleanup = installIframeGuards({
      targetWindow: {
        ...mockWin,
        focus: focusSpy,
      } as unknown as MinimalWindowTarget,
      targetDocument: mockDoc as unknown as MinimalDocumentTarget,
    });

    mockDoc.dispatch('mousedown', {});
    expect(focusSpy).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('15. installIframeGuards gọi preventDefault + stopPropagation cho ArrowDown/Space nhưng không chặn khi gõ INPUT', () => {
    const mockWin = createMockTarget();
    const mockDoc = createMockTarget();

    const cleanup = installIframeGuards({
      targetWindow: mockWin as unknown as MinimalWindowTarget,
      targetDocument: mockDoc as unknown as MinimalDocumentTarget,
    });

    const preventBody = vi.fn();
    const stopBody = vi.fn();
    mockWin.dispatch('keydown', {
      key: 'ArrowDown',
      target: { tagName: 'BODY' },
      preventDefault: preventBody,
      stopPropagation: stopBody,
    });
    expect(preventBody).toHaveBeenCalledTimes(1);
    expect(stopBody).toHaveBeenCalledTimes(1);

    const preventInput = vi.fn();
    const stopInput = vi.fn();
    mockWin.dispatch('keydown', {
      key: ' ',
      target: { tagName: 'INPUT' },
      preventDefault: preventInput,
      stopPropagation: stopInput,
    });
    expect(preventInput).not.toHaveBeenCalled();
    expect(stopInput).not.toHaveBeenCalled();
    cleanup();
  });

  it('16. isRunningInIframe nhận diện đúng cùng cửa sổ, iframe và cross-origin SecurityError', () => {
    const selfWin = {} as Window & typeof globalThis;
    expect(isRunningInIframe({ self: selfWin, top: selfWin })).toBe(false);
    expect(
      isRunningInIframe({
        self: {} as Window & typeof globalThis,
        top: {} as Window & typeof globalThis,
      })
    ).toBe(true);
    const crossOriginMock = {
      self: selfWin,
      get top(): Window {
        throw new Error('Blocked a frame with origin');
      },
    } as unknown as Pick<Window, 'self' | 'top'>;
    expect(isRunningInIframe(crossOriginMock)).toBe(true);
  });
});
