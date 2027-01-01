import React from 'react';
import { BookOpen, Castle, Shield, Swords, Users } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import type { NotificationDisciplineResult } from '../utils/notificationDiscipline';
import type { WorkbenchId } from '../utils/screenStack';
import { playClick } from '../utils/sfx8bit';

export interface MobileBottomNavProps {
  activeWorkbenchId: WorkbenchId | null;
  notifications: NotificationDisciplineResult;
  onSelectTown: () => void;
  onOpenWorkbench: (id: 'atlas' | 'academy' | 'armory' | 'hall') => void;
}

/**
 * Thumb-zone fixed bottom navigation bar for Mobile (< md, optimized for 375x812).
 * Renders strictly 5 touch targets >= 44x44px with safe-area-inset-bottom padding.
 */
export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeWorkbenchId,
  notifications,
  onSelectTown,
  onOpenWorkbench,
}) => {
  const { t } = useI18n();

  const items = [
    {
      id: 'town' as const,
      label: t('mobileNav.town'),
      icon: Castle,
      active: activeWorkbenchId === null,
      urgentDot: false,
      pillCount: 0,
      onClick: onSelectTown,
    },
    {
      id: 'atlas' as const,
      label: t('mobileNav.atlas'),
      icon: Swords,
      active: activeWorkbenchId === 'atlas',
      urgentDot: notifications.urgentDotByWorkbench.atlas,
      pillCount: 0,
      onClick: () => onOpenWorkbench('atlas'),
    },
    {
      id: 'academy' as const,
      label: t('mobileNav.academy'),
      icon: BookOpen,
      active: activeWorkbenchId === 'academy',
      urgentDot: false,
      pillCount: notifications.learningPill.visible
        ? notifications.learningPill.count
        : 0,
      onClick: () => onOpenWorkbench('academy'),
    },
    {
      id: 'armory' as const,
      label: t('mobileNav.armory'),
      icon: Shield,
      active: activeWorkbenchId === 'armory',
      urgentDot: false,
      pillCount: 0,
      onClick: () => onOpenWorkbench('armory'),
    },
    {
      id: 'hall' as const,
      label: t('mobileNav.hall'),
      icon: Users,
      active: activeWorkbenchId === 'hall',
      urgentDot: notifications.urgentDotByWorkbench.hall,
      pillCount: 0,
      onClick: () => onOpenWorkbench('hall'),
    },
  ];

  return (
    <nav
      aria-label={t('mobileNav.aria')}
      data-testid="mobile-bottom-nav"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-[#121624]/95 border-t-2 border-[#343e5c] backdrop-blur-xs"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`mobile-nav-${item.id}`}
              onClick={() => {
                playClick();
                item.onClick();
              }}
              className={`relative flex flex-col items-center justify-center min-w-[44px] min-h-[52px] px-1 gap-0.5 text-[10px] font-bold cursor-pointer transition-colors ${
                item.active
                  ? 'text-amber-300 bg-[#1a2238]'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{item.label}</span>

              {item.urgentDot && (
                <span
                  aria-label="urgent"
                  className="absolute top-1.5 right-3 w-2 h-2 rounded-full bg-[#FB7185]"
                />
              )}

              {!item.urgentDot && item.pillCount > 0 && (
                <span className="absolute top-1 right-2 px-1 min-w-[16px] h-4 inline-flex items-center justify-center rounded-full bg-teal-500/90 text-[#0d1f1d] text-[9px] font-mono-num font-bold">
                  {item.pillCount > 99 ? '99+' : item.pillCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
