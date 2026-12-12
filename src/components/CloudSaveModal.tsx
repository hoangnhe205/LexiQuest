import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudDownload,
  CloudUpload,
  Copy,
  Loader2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { HeroSaveState } from '../types/game';
import { apiUrl } from '../utils/apiConfig';
import { getSavedPlayerName } from '../utils/community';
import { playClick, playVictory } from '../utils/sfx8bit';

interface CloudSaveModalProps {
  hero: HeroSaveState;
  onSyncCodeUpdated: (syncCode: string, updatedAt: string) => void;
  onApplyPulledHero: (
    rawHeroState: Partial<HeroSaveState>,
    syncCode: string,
    updatedAt: string
  ) => void;
  onClose: () => void;
}

interface PendingPullPreview {
  syncCode: string;
  playerName: string;
  heroState: Partial<HeroSaveState>;
  updatedAt: string;
}

const SYNC_CODE_REGEX = /^[A-HJ-NP-Z2-9]{6}$/;

function formatSyncTime(iso?: string | null): string {
  if (!iso) return 'Chưa từng đồng bộ';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const CloudSaveModal: React.FC<CloudSaveModalProps> = ({
  hero,
  onSyncCodeUpdated,
  onApplyPulledHero,
  onClose,
}) => {
  const [pullCodeInput, setPullCodeInput] = useState(hero.cloudSyncCode ?? '');
  const [busy, setBusy] = useState<'push' | 'pull' | null>(null);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pendingPull, setPendingPull] = useState<PendingPullPreview | null>(null);

  const currentCode = hero.cloudSyncCode ?? null;

  const handleCopyCode = async () => {
    if (!currentCode) return;
    playClick();
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatus({
        ok: false,
        text: `Không thể tự động sao chép. Mã của bạn là: ${currentCode}`,
      });
    }
  };

  const handlePush = async () => {
    if (busy) return;
    playClick();
    setBusy('push');
    setStatus(null);
    setPendingPull(null);

    try {
      const playerName =
        getSavedPlayerName() || `HiệpSĩ_Lv${hero.level}`;
      const res = await fetch(apiUrl('/api/cloud-save/push'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          syncCode: currentCode ?? undefined,
          playerName,
          heroState: hero,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({
          ok: false,
          text: data.error || 'Không thể lưu tiến độ lên đám mây.',
        });
        return;
      }

      const returnedCode = String(data.syncCode ?? '');
      const updatedAt = String(data.updatedAt ?? new Date().toISOString());
      if (returnedCode) {
        onSyncCodeUpdated(returnedCode, updatedAt);
        setPullCodeInput(returnedCode);
      }
      playVictory();
      setStatus({
        ok: true,
        text: `Đã lưu thành công lên đám mây với mã ${returnedCode}!`,
      });
    } catch {
      setStatus({
        ok: false,
        text: 'Lỗi kết nối máy chủ khi lưu Cloud Save.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleRequestPull = async () => {
    if (busy) return;
    const normalized = pullCodeInput.trim().toUpperCase();
    if (!SYNC_CODE_REGEX.test(normalized)) {
      setStatus({
        ok: false,
        text: 'Mã đồng bộ phải gồm đúng 6 ký tự chữ in hoa/số (không chứa O, 0, I, 1).',
      });
      return;
    }

    playClick();
    setBusy('pull');
    setStatus(null);
    setPendingPull(null);

    try {
      const res = await fetch(apiUrl(`/api/cloud-save/${encodeURIComponent(normalized)}`));
      const data = await res.json();
      if (!res.ok) {
        setStatus({
          ok: false,
          text: data.error || `Không tìm thấy bản lưu với mã ${normalized}.`,
        });
        return;
      }

      setPendingPull({
        syncCode: String(data.syncCode || normalized),
        playerName: String(data.playerName || 'Hiệp Sĩ LexiQuest'),
        heroState: (data.heroState ?? {}) as Partial<HeroSaveState>,
        updatedAt: String(data.updatedAt || ''),
      });
    } catch {
      setStatus({
        ok: false,
        text: 'Lỗi kết nối máy chủ khi tải dữ liệu Cloud Save.',
      });
    } finally {
      setBusy(null);
    }
  };

  const handleConfirmOverwrite = () => {
    if (!pendingPull) return;
    playVictory();
    onApplyPulledHero(
      pendingPull.heroState,
      pendingPull.syncCode,
      pendingPull.updatedAt
    );
    setPendingPull(null);
    setStatus({
      ok: true,
      text: `Đã đồng bộ thành công bản lưu từ mã ${pendingPull.syncCode} về thiết bị này!`,
    });
  };

  const remoteLevel = Number(pendingPull?.heroState?.level ?? 1);
  const remoteCleared = Array.isArray(pendingPull?.heroState?.clearedNodeIds)
    ? pendingPull.heroState.clearedNodeIds.length
    : 0;
  const remoteGold = Number(pendingPull?.heroState?.gold ?? 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-save-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="pixel-panel w-full max-w-lg max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5 relative bg-[#1c2236] border-sky-400/70">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng Cloud Save"
          className="absolute top-4 right-4 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 pr-6">
          <div className="w-11 h-11 bg-[#121624] border-2 border-sky-400/70 flex items-center justify-center text-sky-300 shrink-0">
            <Cloud className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="cloud-save-title"
              className="font-pixel text-sm sm:text-base text-sky-300"
            >
              Cloud Save Đa Thiết Bị
            </h2>
            <p className="text-xs text-slate-300">
              Đồng bộ tiến độ 108 ải, trang bị, lộ trình 30 ngày &amp; kỷ lục qua Supabase.
            </p>
          </div>
        </div>

        {/* Section 1: Current Sync Code & Push */}
        <section className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-300">
              Mã đồng bộ hiện tại của bạn
            </span>
            <span className="text-[11px] font-mono-num text-slate-400">
              {formatSyncTime(hero.cloudLastSyncedAt)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 bg-[#1c2236] border border-[#343e5c] px-3.5 py-2.5">
            <span className="font-pixel text-base sm:text-lg tracking-[0.22em] text-amber-300">
              {currentCode ?? 'CHƯA CÓ MÃ'}
            </span>
            <button
              type="button"
              disabled={!currentCode}
              onClick={handleCopyCode}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-sky-200 text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Đã chép</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Sao chép mã</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono-num">
            <span>
              Máy này: Lv.{hero.level} · {hero.clearedNodeIds.length} ải · {hero.gold} Vàng
            </span>
            <span>Tối đa 512KB</span>
          </div>

          <button
            type="button"
            disabled={busy !== null}
            onClick={handlePush}
            className="pixel-btn w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-[#121624] text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {busy === 'push' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CloudUpload className="w-4 h-4" />
            )}
            <span>
              {currentCode
                ? 'Lưu lên Đám Mây (Push)'
                : 'Tạo mã & Lưu lên Đám Mây (Push)'}
            </span>
          </button>
        </section>

        {/* Section 2: Pull by 6-char code */}
        <section className="p-4 bg-[#121624] border-2 border-[#343e5c] space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="cloud-pull-code"
              className="block text-xs font-semibold text-slate-200"
            >
              Khôi phục từ thiết bị khác (nhập mã 6 ký tự)
            </label>
            <p className="text-[11px] text-slate-400">
              Mã gồm 6 ký tự chữ in hoa &amp; số dễ đọc (không chứa O, 0, I, 1).
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="cloud-pull-code"
              type="text"
              maxLength={6}
              value={pullCodeInput}
              onChange={(e) => {
                setPullCodeInput(
                  e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
                );
                setPendingPull(null);
              }}
              placeholder="VD: K7M9P2"
              className="flex-1 bg-[#1c2236] border-2 border-[#343e5c] focus:border-emerald-400 focus:outline-none px-3.5 py-2 text-sm font-pixel tracking-[0.2em] text-white uppercase"
            />
            <button
              type="button"
              disabled={busy !== null || pullCodeInput.trim().length !== 6}
              onClick={handleRequestPull}
              className="pixel-btn inline-flex items-center justify-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-[#121624] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {busy === 'pull' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CloudDownload className="w-4 h-4" />
              )}
              <span>Tải về máy này (Pull)</span>
            </button>
          </div>

          {/* Overwrite Confirmation Box */}
          {pendingPull && (
            <div className="p-3.5 bg-amber-950/45 border-2 border-amber-400 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-amber-200">
                    Xác nhận ghi đè dữ liệu trên máy này?
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    Bản lưu Cloud <strong className="text-amber-300">{pendingPull.syncCode}</strong>{' '}
                    ({pendingPull.playerName}) —{' '}
                    <span className="font-mono-num text-emerald-300 font-bold">
                      Lv.{remoteLevel} · {remoteCleared} ải · {remoteGold} Vàng
                    </span>{' '}
                    (lưu lúc {formatSyncTime(pendingPull.updatedAt)}).
                  </p>
                  <p className="text-emerald-200/90">
                    Tiến độ hiện tại trên máy sẽ được gộp an toàn (giữ cấp độ, vàng, EXP cao hơn &amp; gộp đồ/từ vựng không trùng lặp).
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playClick();
                    setPendingPull(null);
                  }}
                  className="pixel-btn px-3 py-1.5 bg-[#262e47] hover:bg-[#323d5e] border-[#4b5b87] text-slate-200 text-xs font-bold cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOverwrite}
                  className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#121624] text-xs font-bold cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Xác nhận gộp &amp; Đồng bộ Cloud</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {status && (
          <div
            role="status"
            className={`p-3 text-xs border-2 ${
              status.ok
                ? 'bg-emerald-950/60 border-emerald-500/70 text-emerald-200'
                : 'bg-rose-950/60 border-rose-500/70 text-rose-200'
            }`}
          >
            {status.text}
          </div>
        )}
      </div>
    </div>
  );
};
