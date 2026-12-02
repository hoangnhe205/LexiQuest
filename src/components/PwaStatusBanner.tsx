import React, { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const DISMISS_KEY = 'lexiquest_pwa_install_dismissed';

export const PwaStatusBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(
    null
  );
  const [dismissed, setDismissed] = useState<boolean>(
    () => sessionStorage.getItem(DISMISS_KEY) === '1'
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setInstallPrompt(null);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleDismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  };

  return (
    <>
      {isOffline && (
        <div className="fixed top-16 left-0 right-0 z-40 bg-amber-950/95 border-b border-amber-500/70 px-4 py-2 text-center text-xs text-amber-200 flex items-center justify-center gap-2 backdrop-blur">
          <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-400" />
          <span>
            Đang ngoại tuyến (Offline) — Bạn vẫn có thể ôn <strong>Sổ từ vựng SRS</strong> và luyện các màn <strong>Đọc hiểu</strong> bình thường!
          </span>
        </div>
      )}

      {installPrompt && !dismissed && (
        <div className="fixed bottom-16 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-400/70 bg-[#181e30]/95 px-3 py-2 text-xs text-slate-100 shadow-lg backdrop-blur">
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center gap-1.5 font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Cài App LexiQuest</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Ẩn gợi ý cài app"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};