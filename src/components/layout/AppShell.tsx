import React, { useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { formatTime12h } from '@/utils/date';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { activeReminders, dismissReminder, setActiveModule } = useLifeTrack();

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        {activeReminders.length > 0 && (
          <div className="px-4 sm:px-6 lg:px-8 pt-4 max-w-7xl w-full mx-auto space-y-2">
            {activeReminders.map((alert) => (
              <div
                key={alert.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-brand-200 dark:border-brand-800/70 bg-brand-50/90 dark:bg-brand-950/50 px-4 py-2.5 text-xs shadow-sm"
              >
                <button
                  type="button"
                  onClick={() =>
                    setActiveModule(alert.source === 'routine' ? 'routine' : 'calendar')
                  }
                  className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                >
                  <BellRing className="w-4 h-4 shrink-0 text-brand-600 dark:text-brand-400" />
                  <span className="truncate font-semibold text-slate-900 dark:text-white">
                    Reminder: {alert.title}
                  </span>
                  <span className="shrink-0 text-slate-600 dark:text-slate-300">
                    • {formatTime12h(alert.startTime)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => dismissReminder(alert.key)}
                  aria-label="Dismiss reminder"
                  className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
