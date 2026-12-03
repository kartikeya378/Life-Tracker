import React from 'react';
import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import { LIFETRACK_MODULES } from '@/config/modules';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { ModuleConfig } from '@/types/domain';
import { ModuleIcon } from '@/components/ui/ModuleIcon';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const sectionLabels: Record<ModuleConfig['section'], string> = {
  core: 'Core Workspace',
  lifestyle: 'Lifestyle & Productivity',
  intelligence: 'Analytics & Insights',
};

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  const { activeModule, setActiveModule, snapshot } = useLifeTrack();
  const { profile } = snapshot;

  const displayName = profile.fullName.trim() || 'Personal Profile';
  const displayRole =
    profile.role.trim() || profile.collegeWorkSchedule.type || (profile.onboardingCompleted ? 'LifeTrack Member' : 'Setup pending');

  const initials = profile.fullName.trim()
    ? profile.fullName
        .trim()
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
    : 'LT';

  const sections: ModuleConfig['section'][] = ['core', 'lifestyle', 'intelligence'];

  const handleSelect = (id: ModuleConfig['id']) => {
    setActiveModule(id);
    onCloseMobile();
  };

  const navContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800/80">
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('overview')}
            className="flex items-center gap-3 text-left group focus:outline-none"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-indigo-500 text-white shadow-sm shadow-brand-500/25">
              <Sparkles className="w-4 h-4" />
            </div>
            {!isCompact && (
              <div className="overflow-hidden">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                    LifeTrack
                  </span>
                  <span className="rounded-md bg-brand-50 dark:bg-brand-950 px-1.5 py-0.5 text-[10px] font-semibold text-brand-600 dark:text-brand-300">
                    AI
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Personal OS
                </p>
              </div>
            )}
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
          {sections.map((section) => {
            const items = LIFETRACK_MODULES.filter((m) => m.section === section);
            return (
              <div key={section}>
                {!isCompact && (
                  <p className="px-2.5 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {sectionLabels[section]}
                  </p>
                )}
                <div className="space-y-1">
                  {items.map((mod) => {
                    const isActive = activeModule === mod.id;
                    const isPlanned = mod.status === 'planned';

                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => handleSelect(mod.id)}
                        title={isCompact ? mod.label : undefined}
                        className={`w-full flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/70 dark:text-brand-300 shadow-sm'
                            : isPlanned
                            ? 'text-slate-500 hover:text-slate-700 hover:bg-slate-100/70 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800/50'
                            : 'text-slate-700 hover:text-slate-900 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800/70'
                        } ${isCompact ? 'justify-center' : 'justify-between'}`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <ModuleIcon
                            id={mod.id}
                            className={`w-[18px] h-[18px] shrink-0 ${
                              isActive
                                ? 'text-brand-600 dark:text-brand-400'
                                : isPlanned
                                ? 'text-slate-400 dark:text-slate-500'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          />
                          {!isCompact && <span className="truncate">{mod.label}</span>}
                        </span>

                        {!isCompact && isPlanned && (
                          <span className="shrink-0 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            P{mod.phase}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800/80 shrink-0">
          <button
            type="button"
            onClick={() => handleSelect('profile')}
            className={`w-full flex items-center gap-3 rounded-xl p-2 text-left hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors ${
              isCompact ? 'justify-center' : ''
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-brand-600 text-xs font-bold">
              {initials}
            </div>
            {!isCompact && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {displayName}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {displayRole}
                </p>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{navContent(false)}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {navContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
