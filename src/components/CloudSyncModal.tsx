import React, { useState } from 'react';
import { Cloud, CloudDownload, CloudUpload, Loader2, X } from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import {
  downloadSaveFromCloud,
  isCloudConfigured,
  uploadSaveToCloud,
} from '../utils/cloudSave';

interface CloudSyncModalProps {
  hero: HeroSaveState;
  onLoadHero: (loaded: HeroSaveState) => void;
  onClose: () => void;
}

const SYNC_CODE_STORAGE_KEY = 'lexiquest_sync_code';

export const CloudSyncModal: React.FC<CloudSyncModalProps> = ({
  hero,
  onLoadHero,
  onClose,
}) => {
  const [syncCode, setSyncCode] = useState(
    () => localStorage.getItem(SYNC_CODE_STORAGE_KEY) || ''
  );
  const [busy, setBusy] = useState<'upload' | 'download' | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleUpload = async () => {
    setBusy('upload');
    setStatus(null);
    const res = await uploadSaveToCloud(syncCode, hero);
    if (res.ok) {
      localStorage.setItem(SYNC_CODE_STORAGE_KEY, syncCode.trim().toUpperCase());
    }
    setStatus({ ok: res.ok, text: res.message });
    setBusy(null);
  };

  const handleDownload = async () => {
    setBusy('download');
    setStatus(null);
    const res = await downloadSaveFromCloud(syncCode);
    if (res.ok && res.data) {
      localStorage.setItem(SYNC_CODE_STORAGE_KEY, syncCode.trim().toUpperCase());
      onLoadHero(res.data);
    }
    setStatus({ ok: res.ok, text: res.message });
    setBusy(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="pixel-panel w-full max-w-md p-6 space-y-5 relative bg-[#181e30]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <Cloud className="w-6 h-6 text-sky-400" />
          <div>
            <h2 className="font-pixel text-base text-white">Đồng Bộ Cloud (Supabase)</h2>
            <p className="text-xs text-slate-400">
              Lưu & tải tiến độ 108 ải + Sổ từ vựng giữa các máy
            </p>
          </div>
        </div>

        {!isCloudConfigured && (
          <div className="p-3 bg-amber-950/60 border border-amber-500/60 text-amber-200 text-xs">
            Chưa phát hiện <code>VITE_SUPABASE_URL</code> / <code>VITE_SUPABASE_ANON_KEY</code> trong file <code>.env</code>. Hãy điền key và khởi động lại <code>npm run dev</code>.
          </div>
        )}

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-300">
            Mã Đồng Bộ cá nhân (VD: HOANG-2026)
          </label>
          <input
            type="text"
            value={syncCode}
            onChange={(e) => setSyncCode(e.target.value.toUpperCase())}
            placeholder="Nhập mã tối thiểu 4 ký tự..."
            className="w-full bg-[#121624] border border-[#343e5c] focus:border-sky-400 focus:outline-none px-3 py-2.5 text-sm font-mono-num text-white tracking-wider"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={busy !== null || !syncCode.trim()}
            onClick={handleUpload}
            className="pixel-btn flex items-center justify-center gap-2 px-3 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {busy === 'upload' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CloudUpload className="w-4 h-4" />
            )}
            <span>Lưu lên Cloud</span>
          </button>

          <button
            type="button"
            disabled={busy !== null || !syncCode.trim()}
            onClick={handleDownload}
            className="pixel-btn flex items-center justify-center gap-2 px-3 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {busy === 'download' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CloudDownload className="w-4 h-4" />
            )}
            <span>Tải từ Cloud</span>
          </button>
        </div>

        {status && (
          <div
            className={`p-3 text-xs border ${
              status.ok
                ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-200'
                : 'bg-rose-950/60 border-rose-500/60 text-rose-200'
            }`}
          >
            {status.text}
          </div>
        )}
      </div>
    </div>
  );
};