import React from 'react';
import { Sparkles } from 'lucide-react';

interface PixelModalLoaderProps {
  /** Văn bản hiển thị ngắn gọn trong lúc tải chunk */
  label?: string;
  /** true = phủ tối dạng modal (mặc định), false = khối inline cho view chính */
  overlay?: boolean;
}

export const PixelModalLoader: React.FC<PixelModalLoaderProps> = ({
  label = 'Đang triệu hồi cổ ngữ...',
  overlay = true,
}) => {
  const card = (
    <div
      role="status"
      aria-live="polite"
      className="pixel-panel bg-[#121624] border-2 border-amber-400/80 px-6 py-5 shadow-[0_12px_32px_rgba(0,0,0,0.85)] flex flex-col items-center gap-3 min-w-[240px] max-w-xs"
    >
      <div className="w-10 h-10 bg-[#1c2236] border-2 border-amber-400/70 flex items-center justify-center text-amber-300 animate-pulse">
        <Sparkles className="w-5 h-5 animate-spin" aria-hidden="true" />
      </div>
      <div className="font-pixel text-[11px] sm:text-xs text-amber-300 tracking-wide text-center animate-pulse">
        {label}
      </div>
      <div className="w-full h-1.5 bg-[#1c2236] border border-[#343e5c] overflow-hidden">
        <div className="h-full w-1/2 bg-gradient-to-r from-amber-500 via-yellow-300 to-sky-400 animate-pulse" />
      </div>
    </div>
  );

  if (!overlay) {
    return (
      <div className="min-h-[55vh] bg-[#121624] flex items-center justify-center p-6">
        {card}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#121624]/85 backdrop-blur-xs flex items-center justify-center p-4">
      {card}
    </div>
  );
};
