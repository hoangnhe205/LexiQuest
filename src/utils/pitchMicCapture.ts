import { PitchDetector } from 'pitchy';
import type { PitchSample } from './toneContourEngine';

export interface LivePitchFrame extends PitchSample {
  rms: number;
  timestampMs: number;
}

export type PitchMicErrorReason =
  | 'unsupported'
  | 'permission_denied'
  | 'no_device'
  | 'audio_error';

export type PitchMicStartResult =
  | {
      ok: true;
      stop: () => void;
    }
  | {
      ok: false;
      reason: PitchMicErrorReason;
      messageVi: string;
      messageEn: string;
    };

export interface StartPitchMicOptions {
  fftSize?: number;
  minClarity?: number;
  minHz?: number;
  maxHz?: number;
  minRms?: number;
  onFrame: (frame: LivePitchFrame) => void;
  onError?: (err: {
    reason: PitchMicErrorReason;
    messageVi: string;
    messageEn: string;
  }) => void;
}

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function classifyMicError(err: unknown): {
  reason: PitchMicErrorReason;
  messageVi: string;
  messageEn: string;
} {
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name?: unknown }).name ?? '')
      : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      reason: 'permission_denied',
      messageVi:
        'Quyền micro bị từ chối — đã tự động chuyển sang chế độ Cặp Tối Thiểu (Minimal Pairs).',
      messageEn:
        'Microphone permission denied — smoothly switched to Minimal Pairs mode.',
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      reason: 'no_device',
      messageVi:
        'Không tìm thấy micro — hãy luyện bằng chế độ Cặp Tối Thiểu (Minimal Pairs).',
      messageEn:
        'No microphone found — switching to Minimal Pairs listening mode.',
    };
  }
  return {
    reason: 'audio_error',
    messageVi:
      'Không thể khởi động luồng micro — đã chuyển sang chế độ Cặp Tối Thiểu an toàn.',
    messageEn:
      'Could not start microphone stream — switched safely to Minimal Pairs mode.',
  };
}

/**
 * Starts real-time pitch capture powered by `pitchy` (`PitchDetector.forFloat32Array`).
 * Always releases MediaStreamTracks and closes AudioContext cleanly on `stop()`.
 * Never throws on missing mic or denied permissions.
 */
export async function startPitchMicCapture(
  options: StartPitchMicOptions
): Promise<PitchMicStartResult> {
  const AudioCtx = getAudioContextCtor();
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function' ||
    !AudioCtx
  ) {
    return {
      ok: false,
      reason: 'unsupported',
      messageVi:
        'Trình duyệt này chưa hỗ trợ thu micro thời gian thực — đã chuyển sang Cặp Tối Thiểu.',
      messageEn:
        'Real-time mic capture is unavailable in this browser — switched to Minimal Pairs.',
    };
  }

  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let sourceNode: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;
  let rafId: number | null = null;
  let stopped = false;

  const cleanup = () => {
    if (stopped) return;
    stopped = true;
    if (rafId !== null && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    try {
      sourceNode?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    try {
      analyser?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      stream = null;
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => {});
    }
    audioCtx = null;
    sourceNode = null;
    analyser = null;
  };

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      await audioCtx.resume().catch(() => {});
    }

    const fftSize = options.fftSize ?? 2048;
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = fftSize;
    sourceNode = audioCtx.createMediaStreamSource(stream);
    sourceNode.connect(analyser);

    const buffer = new Float32Array(analyser.fftSize);
    const detector = PitchDetector.forFloat32Array(analyser.fftSize);
    const minClarity = options.minClarity ?? 0.8;
    const minHz = options.minHz ?? 75;
    const maxHz = options.maxHz ?? 500;
    const minRms = options.minRms ?? 0.012;

    const tick = () => {
      if (stopped || !analyser || !audioCtx) return;
      try {
        analyser.getFloatTimeDomainData(buffer);
        let sumSq = 0;
        for (let i = 0; i < buffer.length; i += 1) {
          sumSq += buffer[i] * buffer[i];
        }
        const rms = Math.sqrt(sumSq / buffer.length);
        const [hz, clarity] = detector.findPitch(buffer, audioCtx.sampleRate);

        if (
          rms >= minRms &&
          Number.isFinite(hz) &&
          Number.isFinite(clarity) &&
          clarity >= minClarity &&
          hz >= minHz &&
          hz <= maxHz
        ) {
          options.onFrame({
            hz,
            clarity,
            rms,
            timestampMs: Date.now(),
          });
        }
      } catch {
        const classified = classifyMicError(null);
        options.onError?.(classified);
        cleanup();
        return;
      }

      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(tick);
    }

    return { ok: true, stop: cleanup };
  } catch (err) {
    cleanup();
    return {
      ok: false,
      ...classifyMicError(err),
    };
  }
}
