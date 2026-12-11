import { useCallback, useEffect, useRef, useState } from 'react';

export const MAX_RECORDING_SECONDS = 15;

const PREFERRED_AUDIO_MIMES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/wav',
] as const;

export interface UseAudioRecorderResult {
  isSupported: boolean;
  isRecording: boolean;
  durationSec: number;
  audioBase64: string | null;
  mimeType: string;
  audioPreviewUrl: string | null;
  error: string | null;
  startRecording: () => Promise<void>;
  stopRecording: () => void;
  clearRecording: () => void;
}

function detectRecorderSupport(): boolean {
  try {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return false;
    }
    const hasGetUserMedia = Boolean(
      navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'
    );
    const hasMediaRecorder = typeof window.MediaRecorder === 'function';
    return hasGetUserMedia && hasMediaRecorder;
  } catch {
    return false;
  }
}

function pickSupportedMimeType(): string {
  try {
    if (typeof window === 'undefined' || typeof window.MediaRecorder !== 'function') {
      return 'audio/webm';
    }
    const MR = window.MediaRecorder;
    if (typeof MR.isTypeSupported !== 'function') {
      return 'audio/webm';
    }
    for (const candidate of PREFERRED_AUDIO_MIMES) {
      if (MR.isTypeSupported(candidate)) {
        return candidate;
      }
    }
  } catch {
    // fallback
  }
  return 'audio/webm';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Không thể đọc dữ liệu bản thu âm.'));
      reader.readAsDataURL(blob);
    } catch (err) {
      reject(err);
    }
  });
}

export function useAudioRecorder(): UseAudioRecorderResult {
  const [isSupported] = useState<boolean>(() => detectRecorderSupport());
  const [isRecording, setIsRecording] = useState(false);
  const [durationSec, setDurationSec] = useState(0);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('audio/webm');
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<number | null>(null);
  const autoStopTimeoutRef = useRef<number | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const startedAtRef = useRef<number>(0);
  const mountedRef = useRef(true);

  const clearTimers = useCallback(() => {
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (autoStopTimeoutRef.current !== null) {
      window.clearTimeout(autoStopTimeoutRef.current);
      autoStopTimeoutRef.current = null;
    }
  }, []);

  const stopStreamTracks = useCallback(() => {
    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // ignore track stop errors
          }
        });
      } catch {
        // ignore
      }
      streamRef.current = null;
    }
  }, []);

  const revokePreviewUrl = useCallback(() => {
    if (previewUrlRef.current) {
      try {
        if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(previewUrlRef.current);
        }
      } catch {
        // ignore
      }
      previewUrlRef.current = null;
    }
  }, []);

  const stopRecording = useCallback(() => {
    clearTimers();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        stopStreamTracks();
        if (mountedRef.current) setIsRecording(false);
      }
    } else {
      stopStreamTracks();
      if (mountedRef.current) setIsRecording(false);
    }
  }, [clearTimers, stopStreamTracks]);

  const clearRecording = useCallback(() => {
    clearTimers();
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    stopStreamTracks();
    revokePreviewUrl();
    chunksRef.current = [];
    if (mountedRef.current) {
      setIsRecording(false);
      setDurationSec(0);
      setAudioBase64(null);
      setAudioPreviewUrl(null);
      setError(null);
    }
  }, [clearTimers, revokePreviewUrl, stopStreamTracks]);

  const startRecording = useCallback(async () => {
    setError(null);
    if (!detectRecorderSupport()) {
      setError(
        'Trình duyệt hoặc thiết bị hiện tại không hỗ trợ thu âm micro (MediaRecorder).'
      );
      return;
    }

    // Dọn bản thu cũ trước khi bắt đầu lượt mới
    clearRecording();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      const chosenMime = pickSupportedMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = new window.MediaRecorder(
          stream,
          chosenMime ? { mimeType: chosenMime } : undefined
        );
      } catch {
        recorder = new window.MediaRecorder(stream);
      }

      const actualMime = recorder.mimeType || chosenMime || 'audio/webm';
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      startedAtRef.current = Date.now();

      if (mountedRef.current) {
        setMimeType(actualMime);
        setDurationSec(0);
        setIsRecording(true);
      }

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        clearTimers();
        stopStreamTracks();
        if (mountedRef.current) {
          setIsRecording(false);
          setError('Có lỗi xảy ra trong quá trình thu âm. Vui lòng thử lại.');
        }
      };

      recorder.onstop = async () => {
        clearTimers();
        stopStreamTracks();
        const finalDuration = Math.min(
          MAX_RECORDING_SECONDS,
          Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
        );
        const finalMime = recorder.mimeType || actualMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        mediaRecorderRef.current = null;

        if (!mountedRef.current) return;
        setIsRecording(false);
        setDurationSec(finalDuration);

        if (blob.size < 200) {
          setError('Bản thu quá ngắn hoặc không thu được âm thanh. Hãy nói rõ vào micro nhé.');
          return;
        }

        try {
          const base64 = await blobToBase64(blob);
          if (!mountedRef.current) return;
          revokePreviewUrl();
          const url =
            typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
              ? URL.createObjectURL(blob)
              : null;
          previewUrlRef.current = url;
          setMimeType(finalMime);
          setAudioBase64(base64);
          setAudioPreviewUrl(url);
        } catch {
          if (mountedRef.current) {
            setError('Không thể mã hóa bản thu âm. Vui lòng thử thu lại.');
          }
        }
      };

      recorder.start(250);

      timerIntervalRef.current = window.setInterval(() => {
        if (!mountedRef.current) return;
        const elapsed = Math.min(
          MAX_RECORDING_SECONDS,
          Math.floor((Date.now() - startedAtRef.current) / 1000)
        );
        setDurationSec(elapsed);
      }, 250);

      autoStopTimeoutRef.current = window.setTimeout(() => {
        stopRecording();
      }, MAX_RECORDING_SECONDS * 1000);
    } catch (err: unknown) {
      stopStreamTracks();
      clearTimers();
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Bạn chưa cấp quyền truy cập Micro cho trình duyệt. Hãy cho phép Micro rồi thử lại.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setError('Không tìm thấy thiết bị Micro nào trên máy của bạn.');
      } else {
        setError('Không thể khởi động Micro. Vui lòng kiểm tra thiết bị và thử lại.');
      }
      setIsRecording(false);
    }
  }, [clearRecording, clearTimers, revokePreviewUrl, stopRecording, stopStreamTracks]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.ondataavailable = null;
          recorder.onstop = null;
          recorder.stop();
        } catch {
          // ignore
        }
      }
      stopStreamTracks();
      revokePreviewUrl();
    };
  }, [clearTimers, revokePreviewUrl, stopStreamTracks]);

  return {
    isSupported,
    isRecording,
    durationSec,
    audioBase64,
    mimeType,
    audioPreviewUrl,
    error,
    startRecording,
    stopRecording,
    clearRecording,
  };
}
