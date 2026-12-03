import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { addDays, formatDisplayDate, toDateKey } from '@/utils/date';

export const StudyAnalyticsPanel: React.FC = () => {
  const { snapshot, getStudyMinutesForDate } = useLifeTrack();
  const { profile, studyPortal } = snapshot;

  const todayKey = toDateKey(new Date());
  const targetHours = profile.dailyStudyHours ?? 4;

  const weeklyDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, idx) => {
      const dateKey = addDays(todayKey, idx - 6);
      const mins = getStudyMinutesForDate(dateKey);
      const hours = Math.round((mins / 60) * 10) / 10;
      return {
        dateKey,
        label: formatDisplayDate(dateKey, { weekday: 'short' }),
        minutes: mins,
        hours,
      };
    });
  }, [todayKey, getStudyMinutesForDate]);

  const weeklyTotalMinutes = weeklyDays.reduce((sum, d) => sum + d.minutes, 0);
  const weeklyTotalHours = Math.round((weeklyTotalMinutes / 60) * 10) / 10;
  const maxChartHours = Math.max(targetHours, ...weeklyDays.map((d) => d.hours), 1);

  // Subject breakdown from logged sessions over the past 7 days
  const subjectBreakdown = useMemo(() => {
    const startKey = addDays(todayKey, -6);
    const byCourse: Record<string, { name: string; minutes: number }> = {};
    for (const s of studyPortal.sessions) {
      if (s.date < startKey || s.date > todayKey) continue;
      if (!byCourse[s.courseId]) {
        byCourse[s.courseId] = { name: s.courseName, minutes: 0 };
      }
      byCourse[s.courseId].minutes += s.durationMinutes;
    }
    const entries = Object.values(byCourse).sort((a, b) => b.minutes - a.minutes);
    const total = entries.reduce((sum, e) => sum + e.minutes, 0);
    return entries.map((e) => ({
      ...e,
      hours: Math.round((e.minutes / 60) * 10) / 10,
      pct: total > 0 ? Math.round((e.minutes / total) * 100) : 0,
    }));
  }, [studyPortal.sessions, todayKey]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* 7-Day Study Hours Bar Chart */}
      <Card className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Weekly Study Analytics
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {weeklyTotalHours} hrs logged in the last 7 days • Target {targetHours} hrs/day
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Avg {Math.round((weeklyTotalHours / 7) * 10) / 10}h/day
          </span>
        </div>

        <div className="relative pt-4">
          {/* Target reference line */}
          <div
            className="absolute left-0 right-0 border-t border-dashed border-emerald-400/70 dark:border-emerald-500/50 pointer-events-none"
            style={{
              bottom: `${Math.min(95, (targetHours / maxChartHours) * 100 * 0.72 + 22)}%`,
            }}
          />

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
            {weeklyDays.map((day) => {
              const heightPct =
                day.hours > 0 ? Math.max(8, Math.round((day.hours / maxChartHours) * 100)) : 4;
              const meetsTarget = day.hours >= targetHours;
              const isToday = day.dateKey === todayKey;

              return (
                <div key={day.dateKey} className="flex flex-col items-center h-full justify-end gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                    {day.hours}h
                  </span>
                  <div className="w-full max-w-[36px] flex-1 flex items-end">
                    <div
                      title={`${day.dateKey}: ${day.minutes} min`}
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        day.hours === 0
                          ? 'bg-slate-100 dark:bg-slate-800'
                          : meetsTarget
                          ? 'bg-emerald-500'
                          : isToday
                          ? 'bg-brand-600'
                          : 'bg-brand-400 dark:bg-brand-500'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      isToday
                        ? 'text-brand-600 dark:text-brand-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Time by Subject Breakdown */}
      <Card className="lg:col-span-5 space-y-4">
        <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Time by Subject (7 Days)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Computed from completed focus and Pomodoro sessions.
          </p>
        </div>

        {subjectBreakdown.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              No study sessions logged this week yet.
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Use the Focus/Pomodoro timer or log a session to see subject distribution.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {subjectBreakdown.map((item) => (
              <div key={item.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {item.name}
                  </span>
                  <span className="shrink-0 font-medium text-slate-500 dark:text-slate-400">
                    {item.hours}h ({item.pct}%)
                  </span>
                </div>
                <ProgressBar value={item.pct} heightClass="h-2" />
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
