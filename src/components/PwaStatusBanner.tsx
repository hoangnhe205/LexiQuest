import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const PwaStatusBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 left-0 right-0 z-40 bg-[#1c2236]/95 border-b-2 border-amber-500/70 px-4 py-2 text-center text-xs text-amber-200 flex items-center justify-center gap-2 backdrop-blur"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-400" aria-hidden="true" />
      <span>
        Đang ngoại tuyến (Offline) — Bạn vẫn có thể ôn <strong>Sổ từ vựng SRS</strong> và luyện các màn <strong>Đọc hiểu</strong> bình thường!
      </span>
    </div>
  );
};
