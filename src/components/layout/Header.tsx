import React from 'react';
import { Calendar, Menu, Moon, Sparkles, Sun } from 'lucide-react';
import { MODULE_MAP } from '@/config/modules';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Badge } from '@/components/ui/Badge';
import { formatDisplayDate, toDateKey } from '@/utils/date';

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    activeModule,
    resolvedTheme,
    toggleTheme,
    selectedDate,
    setSelectedDate,
    snapshot,
    setIsOnboardingOpen,
  } = useLifeTrack();

  const currentMod = MODULE_MAP[activeModule];
  const todayKey = toDateKey(new Date());
  const isToday = selectedDate === todayKey;

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md">
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="lg:hidden rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                {currentMod.label}
              </h1>
              {currentMod.status === 'active' ? (
                <Badge tone="emerald" className="hidden sm:inline-flex">
                  Active
                </Badge>
              ) : (
                <Badge tone="amber" className="hidden sm:inline-flex">
                  Planned • Phase {currentMod.phase}
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSelectedDate(todayKey)}
            title={isToday ? 'Viewing Today' : 'Jump back to Today'}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span>{isToday ? `Today • ${formatDisplayDate(todayKey)}` : formatDisplayDate(selectedDate)}</span>
          </button>

          {!snapshot.profile.onboardingCompleted && (
            <button
              type="button"
              onClick={() => setIsOnboardingOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Complete Onboarding</span>
              <span className="sm:hidden">Setup</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
