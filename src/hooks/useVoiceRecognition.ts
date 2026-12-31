import { useCallback, useEffect, useRef, useState } from 'react';
import type { SpeechLocale } from '../types/languagePack';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
  readonly message?: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous?: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

export interface UseVoiceRecognitionResult {
  isSupported: boolean;
  isListening: boolean;
  transcript: string;
  error: string | null;
  startListening: () => void;
  stopListening: () => void;
  resetTranscript: () => void;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  try {
    if (typeof window === 'undefined') return null;
    const win = window as SpeechWindow;
    return win.SpeechRecognition || win.webkitSpeechRecognition || null;
  } catch {
    return null;
  }
}

function mapRecognitionErrorVi(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Trình duyệt chưa được cấp quyền Microphone. Hãy cấp quyền hoặc chuyển sang Gõ Nhanh.';
    case 'no-speech':
      return 'Không thu được giọng nói. Hãy đọc to, rõ gần micro hơn hoặc chuyển sang Gõ Nhanh.';
    case 'audio-capture':
      return 'Không tìm thấy thiết bị Microphone khả dụng. Bạn có thể chuyển sang Gõ Nhanh.';
    case 'network':
      return 'Lỗi mạng khi nhận diện giọng nói. Hãy kiểm tra kết nối hoặc chuyển sang Gõ Nhanh.';
    default:
      return `Lỗi nhận diện giọng nói (${code || 'unknown'}). Hãy thử lại hoặc chuyển sang Gõ Nhanh.`;
  }
}

export function useVoiceRecognition(
  locale: SpeechLocale = 'en-US'
): UseVoiceRecognitionResult {
  const [isSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);
  const mountedRef = useRef(true);

  const safeCleanupInstance = useCallback((abort = false) => {
    const instance = recognitionRef.current;
    if (!instance) return;
    recognitionRef.current = null;
    try {
      instance.onstart = null;
      instance.onresult = null;
      instance.onerror = null;
      instance.onend = null;
      if (abort && typeof instance.abort === 'function') {
        instance.abort();
      } else {
        instance.stop();
      }
    } catch {
      // Bỏ qua lỗi khi dừng phiên nhận diện đã đóng sẵn
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      safeCleanupInstance(true);
    };
  }, [safeCleanupInstance]);

  const stopListening = useCallback(() => {
    const instance = recognitionRef.current;
    if (instance) {
      try {
        instance.stop();
      } catch {
        safeCleanupInstance(true);
      }
    }
    if (mountedRef.current) {
      setIsListening(false);
    }
  }, [safeCleanupInstance]);

  const resetTranscript = useCallback(() => {
    if (!mountedRef.current) return;
    setTranscript('');
    setError(null);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      if (mountedRef.current) {
        setIsListening(false);
        setError(
          'Trình duyệt hoặc môi trường hiện tại không hỗ trợ nhận diện giọng nói (cần Chrome/Edge trên HTTPS). Hãy dùng nút Gõ Nhanh!'
        );
      }
      return;
    }

    // Dừng phiên cũ nếu đang chạy
    safeCleanupInstance(true);

    try {
      const recognition = new Ctor();
      recognition.lang = locale;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      let finalText = '';

      if (mountedRef.current) {
        setError(null);
        setTranscript('');
      }

      recognition.onstart = () => {
        if (mountedRef.current) {
          setIsListening(true);
        }
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (!mountedRef.current) return;
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (result?.isFinal) {
            finalText += `${text} `;
          } else {
            interim += text;
          }
        }
        setTranscript(`${finalText}${interim}`.trim());
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (!mountedRef.current) return;
        setIsListening(false);
        const code = event?.error ?? '';
        if (code === 'aborted') return;
        setError(mapRecognitionErrorVi(code));
      };

      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null;
        }
        if (mountedRef.current) {
          setIsListening(false);
        }
      };

      recognition.start();
    } catch {
      recognitionRef.current = null;
      if (mountedRef.current) {
        setIsListening(false);
        setError(
          'Không thể khởi động Microphone trong môi trường này. Hãy kiểm tra quyền truy cập hoặc chuyển sang Gõ Nhanh.'
        );
      }
    }
  }, [locale, safeCleanupInstance]);

  return {
    isSupported,
    isListening,
    transcript,
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
}
