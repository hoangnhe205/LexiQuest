import React from 'react';
import type { GuardianNpcId } from '../utils/featureUnlocks';

interface GuardianNpcPortraitProps {
  npcId: GuardianNpcId;
  size?: number;
  className?: string;
}

/**
 * Chân dung SVG pixel 16x16 riêng biệt cho 3 NPC Thủ Hộ Khu Vực:
 * - lyra: Huyền Sư Lyra (Mũ trùm tím huyền bí, vòng trán cổ ngữ vàng, tinh cầu phép)
 * - aldric: Đạo Sư Aldric (Cựu kiếm sĩ & chủ quán trọ, râu bạc, áo choàng hổ phách, cuộn thư)
 * - valerius: Tổng Chỉ Huy Valerius (Mũ giáp lông chỏm vàng-ngọc, giáp kỵ sĩ viễn chinh)
 */
export const GuardianNpcPortrait: React.FC<GuardianNpcPortraitProps> = ({
  npcId,
  size = 64,
  className = '',
}) => {
  if (npcId === 'lyra') {
    return (
      <svg
        viewBox="0 0 16 16"
        width={size}
        height={size}
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art shrink-0 ${className}`}
      >
        <rect x="0" y="0" width="16" height="16" fill="#18122b" />
        <rect x="1" y="2" width="1" height="1" fill="#fde047" />
        <rect x="14" y="3" width="1" height="1" fill="#e879f9" />
        <rect x="13" y="1" width="1" height="1" fill="#fde047" />
        <rect x="4" y="1" width="8" height="2" fill="#581c87" />
        <rect x="3" y="3" width="10" height="3" fill="#6b21a8" />
        <rect x="3" y="6" width="2" height="5" fill="#581c87" />
        <rect x="11" y="6" width="2" height="5" fill="#581c87" />
        <rect x="5" y="4" width="6" height="1" fill="#fbbf24" />
        <rect x="7" y="3" width="2" height="2" fill="#fef08a" />
        <rect x="5" y="5" width="6" height="5" fill="#fed7aa" />
        <rect x="6" y="6" width="1" height="2" fill="#7e22ce" />
        <rect x="9" y="6" width="1" height="2" fill="#7e22ce" />
        <rect x="6" y="6" width="1" height="1" fill="#e9d5ff" />
        <rect x="9" y="6" width="1" height="1" fill="#e9d5ff" />
        <rect x="7" y="9" width="2" height="1" fill="#c2410c" />
        <rect x="2" y="11" width="12" height="5" fill="#4c1d95" />
        <rect x="4" y="11" width="8" height="5" fill="#6d28d9" />
        <rect x="7" y="11" width="2" height="5" fill="#fbbf24" />
        <rect x="12" y="9" width="3" height="3" fill="#38bdf8" />
        <rect x="13" y="10" width="1" height="1" fill="#f0f9ff" />
      </svg>
    );
  }

  if (npcId === 'aldric') {
    return (
      <svg
        viewBox="0 0 16 16"
        width={size}
        height={size}
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art shrink-0 ${className}`}
      >
        <rect x="0" y="0" width="16" height="16" fill="#231712" />
        <rect x="2" y="2" width="1" height="1" fill="#fb923c" />
        <rect x="13" y="2" width="1" height="1" fill="#fde047" />
        <rect x="4" y="2" width="8" height="2" fill="#cbd5e1" />
        <rect x="3" y="4" width="10" height="2" fill="#94a3b8" />
        <rect x="3" y="6" width="2" height="2" fill="#94a3b8" />
        <rect x="11" y="6" width="2" height="2" fill="#94a3b8" />
        <rect x="5" y="5" width="6" height="4" fill="#fdba74" />
        <rect x="5" y="5" width="2" height="1" fill="#e2e8f0" />
        <rect x="9" y="5" width="2" height="1" fill="#e2e8f0" />
        <rect x="6" y="6" width="1" height="1" fill="#1e293b" />
        <rect x="9" y="6" width="1" height="1" fill="#1e293b" />
        <rect x="4" y="8" width="8" height="3" fill="#e2e8f0" />
        <rect x="5" y="11" width="6" height="1" fill="#cbd5e1" />
        <rect x="7" y="9" width="2" height="1" fill="#94a3b8" />
        <rect x="2" y="11" width="12" height="5" fill="#7c2d12" />
        <rect x="2" y="11" width="3" height="3" fill="#b45309" />
        <rect x="11" y="11" width="3" height="3" fill="#b45309" />
        <rect x="5" y="12" width="6" height="4" fill="#9a3412" />
        <rect x="7" y="12" width="2" height="4" fill="#fbbf24" />
        <rect x="12" y="10" width="3" height="4" fill="#fef3c7" />
        <rect x="12" y="10" width="3" height="1" fill="#f59e0b" />
        <rect x="12" y="13" width="3" height="1" fill="#f59e0b" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`pixel-art shrink-0 ${className}`}
    >
      <rect x="0" y="0" width="16" height="16" fill="#0d1f22" />
      <rect x="6" y="0" width="4" height="2" fill="#10b981" />
      <rect x="7" y="1" width="2" height="2" fill="#34d399" />
      <rect x="4" y="2" width="8" height="2" fill="#94a3b8" />
      <rect x="3" y="4" width="10" height="4" fill="#cbd5e1" />
      <rect x="7" y="3" width="2" height="5" fill="#fbbf24" />
      <rect x="4" y="6" width="8" height="2" fill="#0f172a" />
      <rect x="5" y="6" width="2" height="1" fill="#34d399" />
      <rect x="9" y="6" width="2" height="1" fill="#34d399" />
      <rect x="4" y="8" width="8" height="2" fill="#64748b" />
      <rect x="6" y="9" width="4" height="1" fill="#fbbf24" />
      <rect x="1" y="10" width="14" height="6" fill="#065f46" />
      <rect x="2" y="10" width="4" height="3" fill="#cbd5e1" />
      <rect x="10" y="10" width="4" height="3" fill="#cbd5e1" />
      <rect x="2" y="10" width="4" height="1" fill="#fbbf24" />
      <rect x="10" y="10" width="4" height="1" fill="#fbbf24" />
      <rect x="5" y="11" width="6" height="5" fill="#475569" />
      <rect x="7" y="12" width="2" height="2" fill="#34d399" />
      <rect x="7" y="14" width="2" height="1" fill="#fbbf24" />
    </svg>
  );
};
