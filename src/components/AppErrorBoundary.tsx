import React from 'react';
import {
  detectInitialLanguage,
  LANG_STORAGE_KEY,
  type UiLanguage,
} from '../utils/i18n';
import { clearStaleServiceWorkersAndCaches } from '../utils/pwaRecovery';
import {
  buildBackupFilename,
  extractHeroSavePayload,
  sanitizeCrashReport,
  triggerJsonDownload,
} from '../utils/saveRescue';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  componentStack: string | null;
  backupExported: boolean;
  copiedReport: boolean;
  clearingCache: boolean;
}

const RECOVERY_COPY: Record<
  UiLanguage,
  {
    badge: string;
    title: string;
    subtitle: string;
    safeNote: string;
    safeReload: string;
    exportSave: string;
    exportDone: string;
    clearCacheReload: string;
    clearingCache: string;
    detailsSummary: string;
    copyDetails: string;
    copiedDetails: string;
  }
> = {
  vi: {
    badge: 'LEXIQUEST · CHẾ ĐỘ CỨU HỘ AN TOÀN',
    title: 'Ôi! Trình duyệt vừa gặp sự cố hiển thị ngoài ý muốn',
    subtitle:
      'Đừng lo — toàn bộ tiến trình nhân vật, trang bị và từ vựng lưu trong máy của bạn vẫn an toàn.',
    safeNote:
      'Khuyến nghị: Bạn có thể xuất ngay file Save JSON dự phòng trước khi tải lại hoặc xóa cache PWA cũ.',
    safeReload: '🔄 Tải lại an toàn',
    exportSave: '💾 Xuất file Save JSON',
    exportDone: '✓ Đã tải file Save JSON dự phòng!',
    clearCacheReload: '🧹 Xóa Cache PWA cũ & Tải lại',
    clearingCache: 'Đang dọn Cache PWA cũ...',
    detailsSummary: 'Xem chi tiết lỗi (đã che sạch token/khóa nhạy cảm)',
    copyDetails: 'Copy chi tiết lỗi',
    copiedDetails: '✓ Đã copy chi tiết lỗi',
  },
  en: {
    badge: 'LEXIQUEST · SAFE RECOVERY MODE',
    title: 'Oops! Something went wrong while rendering the game',
    subtitle:
      'Don’t worry — your local hero progress, inventory, and vocabulary save data are completely safe.',
    safeNote:
      'Tip: You can download a JSON Save Backup first, then perform a Safe Reload or Clear Stale PWA Cache.',
    safeReload: '🔄 Safe Reload',
    exportSave: '💾 Export Save JSON Backup',
    exportDone: '✓ Save JSON backup downloaded!',
    clearCacheReload: '🧹 Clear Stale PWA Cache & Reload',
    clearingCache: 'Clearing stale PWA cache...',
    detailsSummary: 'Inspect crash details (sensitive tokens redacted)',
    copyDetails: 'Copy Crash Details',
    copiedDetails: '✓ Crash details copied',
  },
};

function readLanguageSafely(): UiLanguage {
  try {
    const saved =
      typeof window !== 'undefined' && window.localStorage
        ? window.localStorage.getItem(LANG_STORAGE_KEY)
        : null;
    const browserLang =
      typeof navigator !== 'undefined' ? navigator.language : null;
    return detectInitialLanguage(saved, browserLang);
  } catch {
    return 'vi';
  }
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      componentStack: null,
      backupExported: false,
      copiedReport: false,
      clearingCache: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[AppErrorBoundary] Uncaught render error:', error, info);
    this.setState({
      error,
      componentStack: info.componentStack ?? null,
    });
  }

  private handleSafeReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  private handleExportSave = (): void => {
    const json = extractHeroSavePayload();
    const ok = triggerJsonDownload(buildBackupFilename(), json);
    if (ok) {
      this.setState({ backupExported: true });
    }
  };

  private handleClearCacheAndReload = async (): Promise<void> => {
    if (this.state.clearingCache) return;
    this.setState({ clearingCache: true });
    try {
      await clearStaleServiceWorkersAndCaches();
    } finally {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    }
  };

  private handleCopyReport = async (formattedText: string): Promise<void> => {
    let copied = false;
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function'
      ) {
        await navigator.clipboard.writeText(formattedText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied && typeof document !== 'undefined') {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = formattedText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        copied = document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      this.setState({ copiedReport: true });
    }
  };

  override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = readLanguageSafely();
    const copy = RECOVERY_COPY[lang];
    const report = sanitizeCrashReport(this.state.error, this.state.componentStack);

    return (
      <div className="min-h-screen bg-[#0f172a] text-slate-100 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-2xl w-full bg-[#121624] border-2 border-rose-500/80 shadow-[0_14px_40px_rgba(0,0,0,0.75)] p-5 sm:p-7 space-y-5">
          <div className="space-y-2 border-b border-amber-400/30 pb-4">
            <div className="inline-block px-2.5 py-1 bg-rose-950/80 border border-amber-400/70 font-pixel text-[10px] sm:text-xs text-amber-300 tracking-wide">
              {copy.badge}
            </div>
            <h1 className="font-pixel text-lg sm:text-xl text-rose-300 leading-snug">
              {copy.title}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">{copy.subtitle}</p>
            <p className="text-xs text-amber-200/90 bg-amber-950/35 border border-amber-400/40 px-3 py-2 leading-relaxed">
              {copy.safeNote}
            </p>
          </div>

          {/* 3 Primary Rescue Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={this.handleSafeReload}
              className="pixel-btn px-3.5 py-3 bg-amber-500 hover:bg-amber-400 text-[#121624] font-bold text-xs sm:text-sm cursor-pointer text-center"
            >
              {copy.safeReload}
            </button>

            <button
              type="button"
              onClick={this.handleExportSave}
              className="pixel-btn px-3.5 py-3 bg-[#1c2236] hover:bg-[#262e47] border-emerald-400/75 text-emerald-300 font-bold text-xs sm:text-sm cursor-pointer text-center"
            >
              {copy.exportSave}
            </button>

            <button
              type="button"
              disabled={this.state.clearingCache}
              onClick={() => {
                void this.handleClearCacheAndReload();
              }}
              className="pixel-btn px-3.5 py-3 bg-[#1c2236] hover:bg-[#262e47] border-rose-400/75 text-rose-200 font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-60 text-center"
            >
              {this.state.clearingCache ? copy.clearingCache : copy.clearCacheReload}
            </button>
          </div>

          {this.state.backupExported && (
            <div className="text-xs font-semibold text-emerald-300 bg-emerald-950/40 border border-emerald-400/50 px-3 py-2">
              {copy.exportDone}
            </div>
          )}

          {/* Collapsible Sanitized Crash Summary */}
          <details className="bg-[#0b1020] border border-[#343e5c] p-3.5">
            <summary className="cursor-pointer text-xs font-semibold text-slate-300 hover:text-amber-300 select-none">
              {copy.detailsSummary}
            </summary>
            <div className="mt-3 space-y-3">
              <pre className="text-[11px] font-mono-num text-rose-200/90 bg-[#070a14] border border-rose-500/30 p-3 whitespace-pre-wrap break-words overflow-x-auto max-h-48">
                {report.formattedText}
              </pre>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    void this.handleCopyReport(report.formattedText);
                  }}
                  className="pixel-btn px-3 py-1.5 bg-[#1c2236] hover:bg-[#262e47] border-amber-400/60 text-amber-200 text-xs font-bold cursor-pointer"
                >
                  {this.state.copiedReport ? copy.copiedDetails : copy.copyDetails}
                </button>
              </div>
            </div>
          </details>
        </div>
      </div>
    );
  }
}
