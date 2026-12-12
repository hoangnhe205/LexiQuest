import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';

export const PwaUpdateBanner: React.FC = () => {
  const { t } = useI18n();
  const [updateReady, setUpdateReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let cancelled = false;
    let activeRegistration: ServiceWorkerRegistration | null = null;
    let installingWorker: ServiceWorker | null = null;
    const hadController = Boolean(navigator.serviceWorker.controller);

    const markReady = (waitingWorker?: ServiceWorker | null) => {
      if (cancelled) return;
      if (waitingWorker) {
        waitingWorkerRef.current = waitingWorker;
      }
      setUpdateReady(true);
    };

    const handleInstallingStateChange = () => {
      if (
        installingWorker &&
        installingWorker.state === 'installed' &&
        navigator.serviceWorker.controller
      ) {
        markReady(installingWorker);
      }
    };

    const handleUpdateFound = () => {
      if (!activeRegistration?.installing) return;
      if (installingWorker) {
        installingWorker.removeEventListener(
          'statechange',
          handleInstallingStateChange
        );
      }
      installingWorker = activeRegistration.installing;
      installingWorker.addEventListener(
        'statechange',
        handleInstallingStateChange
      );
    };

    const handleControllerChange = () => {
      if (hadController) {
        markReady(null);
      }
    };

    navigator.serviceWorker.addEventListener(
      'controllerchange',
      handleControllerChange
    );

    void navigator.serviceWorker
      .getRegistration()
      .then((registration) => {
        if (cancelled || !registration) return;
        activeRegistration = registration;

        if (registration.waiting && navigator.serviceWorker.controller) {
          markReady(registration.waiting);
        }

        registration.addEventListener('updatefound', handleUpdateFound);
      })
      .catch(() => {
        // Ignore Service Worker lookup failures in restricted contexts.
      });

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        handleControllerChange
      );
      if (activeRegistration) {
        activeRegistration.removeEventListener('updatefound', handleUpdateFound);
      }
      if (installingWorker) {
        installingWorker.removeEventListener(
          'statechange',
          handleInstallingStateChange
        );
      }
    };
  }, []);

  if (!updateReady || dismissed) {
    return null;
  }

  const handleApplyUpdate = () => {
    try {
      waitingWorkerRef.current?.postMessage({ type: 'SKIP_WAITING' });
    } catch {
      // Reload anyway to activate latest assets.
    }
    window.location.reload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm z-50 rounded-xl bg-[#121624]/95 border-2 border-amber-400/80 shadow-[0_0_24px_rgba(16,185,129,0.28)] px-3.5 py-3 text-slate-100 backdrop-blur"
    >
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-emerald-400/60 bg-emerald-500/15 text-emerald-300">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wide text-amber-300">
            {t('pwa.updateTitle')}
          </p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
            {t('pwa.updateDesc')}
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={handleApplyUpdate}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/70 bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/35 active:scale-[0.98]"
            >
              {t('pwa.updateNow')}
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="rounded-lg border border-slate-600/70 bg-slate-800/70 px-2 py-1.5 text-[11px] font-medium text-slate-300 transition hover:bg-slate-700/80"
            >
              {t('pwa.later')}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={t('pwa.closeAria')}
          className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
