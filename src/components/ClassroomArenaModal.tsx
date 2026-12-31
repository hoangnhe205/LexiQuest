import React, { Suspense, lazy, useEffect, useState } from 'react';
import { GraduationCap, Swords, X } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import {
  isValidClassroomCode,
  normalizeClassroomCode,
  type ClassroomKnightClass,
} from '../utils/classroomEngine';
import { playClick } from '../utils/sfx8bit';
import { PixelModalLoader } from './PixelModalLoader';

const ClassroomHostView = lazy(() =>
  import('./ClassroomHostView').then((m) => ({ default: m.ClassroomHostView }))
);

const ClassroomStudentView = lazy(() =>
  import('./ClassroomStudentView').then((m) => ({
    default: m.ClassroomStudentView,
  }))
);

export interface ClassroomArenaModalProps {
  initialRoomCode?: string | null;
  defaultPlayerName?: string;
  defaultKnightClass?: ClassroomKnightClass;
  defaultSyncCode?: string | null;
  onClose: () => void;
}

type SelectedArenaRole = 'gate' | 'host' | 'student';

export const ClassroomArenaModal: React.FC<ClassroomArenaModalProps> = ({
  initialRoomCode,
  defaultPlayerName = '',
  defaultKnightClass = 'duelist',
  defaultSyncCode = null,
  onClose,
}) => {
  const { t } = useI18n();

  const normalizedInitialCode = normalizeClassroomCode(initialRoomCode ?? '');
  const hasAutoStudentCode = isValidClassroomCode(normalizedInitialCode);

  const [role, setRole] = useState<SelectedArenaRole>(() =>
    hasAutoStudentCode ? 'student' : 'gate'
  );

  useEffect(() => {
    if (hasAutoStudentCode) {
      setRole('student');
    }
  }, [hasAutoStudentCode]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('classroom.modalTitle')}
      data-testid="classroom-arena-modal"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto overflow-x-hidden"
    >
      <div className="pixel-panel w-full max-w-6xl bg-[#121624] border-2 border-amber-400 shadow-[0_16px_48px_rgba(0,0,0,0.85)] my-auto overflow-x-hidden">
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#181f34] border-b-2 border-[#2c3654] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {role !== 'gate' && (
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setRole('gate');
                }}
                className="px-2.5 py-1 bg-[#121624] hover:bg-[#232c47] border border-[#343e5c] text-xs font-bold text-amber-300 shrink-0 cursor-pointer"
              >
                {t('classroom.switchRoleBtn')}
              </button>
            )}
            <h2 className="font-pixel text-xs sm:text-base text-amber-300 truncate">
              {t('classroom.modalTitle')}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              playClick();
              onClose();
            }}
            aria-label={t('classroom.closeAria')}
            title={t('classroom.closeAria')}
            className="p-1.5 bg-[#121624] hover:bg-rose-950 border border-[#343e5c] hover:border-rose-400 text-slate-300 hover:text-white shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-4 sm:p-6">
          {role === 'gate' && (
            <div data-testid="classroom-role-gate" className="space-y-6">
              <p className="text-xs sm:text-sm text-slate-300 text-center max-w-2xl mx-auto leading-relaxed">
                {t('classroom.modalSubtitle')}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                {/* Host / Teacher Card */}
                <button
                  type="button"
                  data-testid="classroom-choose-host"
                  onClick={() => {
                    playClick();
                    setRole('host');
                  }}
                  className="pixel-panel p-5 sm:p-6 text-left bg-gradient-to-br from-[#171f36] via-[#1f243d] to-[#151a2c] border-2 border-amber-400/85 hover:border-amber-300 flex flex-col justify-between gap-5 cursor-pointer group transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-12 h-12 bg-amber-950/80 border-2 border-amber-400 flex items-center justify-center text-amber-300">
                        <GraduationCap className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <span className="px-2.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-amber-400/60 text-amber-200">
                        {t('classroom.roleHostBadge')}
                      </span>
                    </div>

                    <h3 className="font-pixel text-sm sm:text-lg text-amber-300 group-hover:text-yellow-200">
                      {t('classroom.roleHostTitle')}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {t('classroom.roleHostDesc')}
                    </p>
                  </div>

                  <span className="pixel-btn w-full py-3 bg-amber-500 group-hover:bg-amber-400 text-[#121624] font-bold text-xs sm:text-sm text-center">
                    {t('classroom.roleHostBtn')}
                  </span>
                </button>

                {/* Student Card */}
                <button
                  type="button"
                  data-testid="classroom-choose-student"
                  onClick={() => {
                    playClick();
                    setRole('student');
                  }}
                  className="pixel-panel p-5 sm:p-6 text-left bg-gradient-to-br from-[#132033] via-[#16273d] to-[#121a2b] border-2 border-cyan-400/85 hover:border-cyan-300 flex flex-col justify-between gap-5 cursor-pointer group transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-12 h-12 bg-cyan-950/80 border-2 border-cyan-400 flex items-center justify-center text-cyan-300">
                        <Swords className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <span className="px-2.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#121624] border border-cyan-400/60 text-cyan-200">
                        {t('classroom.roleStudentBadge')}
                      </span>
                    </div>

                    <h3 className="font-pixel text-sm sm:text-lg text-cyan-300 group-hover:text-cyan-200">
                      {t('classroom.roleStudentTitle')}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      {t('classroom.roleStudentDesc')}
                    </p>
                  </div>

                  <span className="pixel-btn w-full py-3 bg-cyan-500 group-hover:bg-cyan-400 text-[#121624] font-bold text-xs sm:text-sm text-center">
                    {t('classroom.roleStudentBtn')}
                  </span>
                </button>
              </div>
            </div>
          )}

          {role === 'host' && (
            <Suspense fallback={<PixelModalLoader overlay={false} />}>
              <ClassroomHostView defaultSyncCode={defaultSyncCode} />
            </Suspense>
          )}

          {role === 'student' && (
            <Suspense fallback={<PixelModalLoader overlay={false} />}>
              <ClassroomStudentView
                initialRoomCode={
                  hasAutoStudentCode ? normalizedInitialCode : null
                }
                defaultPlayerName={defaultPlayerName}
                defaultKnightClass={defaultKnightClass}
              />
            </Suspense>
          )}
        </div>
      </div>
    </div>
  );
};
