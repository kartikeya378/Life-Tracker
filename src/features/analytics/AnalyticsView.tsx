import React, { useMemo, useState } from 'react';
import {
  Activity,
  BookOpen,
  CheckSquare,
  Download,
  Droplets,
  Dumbbell,
  Flame,
  MoonStar,
  Utensils,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import { buildAnalyticsReport, exportAnalyticsMarkdown } from './analyticsEngine';
import { formatDisplayDate, toDateKey } from '@/utils/date';

type ChartMetric = 'routinePct' | 'studyHours' | 'waterLiters' | 'caloriesLogged' | 'sleepHours';

const METRIC_META: Record<
  ChartMetric,
  { label: string; unit: string; colorClass: string }
> = {
  routinePct: { label: 'Daily Routine (%)', unit: '%', colorClass: 'bg-brand-600' },
  studyHours: { label: 'Study Hours', unit: 'h', colorClass: 'bg-indigo-500' },
  waterLiters: { label: 'Water Intake (L)', unit: 'L', colorClass: 'bg-sky-500' },
  caloriesLogged: { label: 'Calories Logged', unit: ' kcal', colorClass: 'bg-amber-500' },
  sleepHours: { label: 'Sleep Duration (h)', unit: 'h', colorClass: 'bg-emerald-500' },
};

export const AnalyticsView: React.FC = () => {
  const { snapshot, setActiveModule } = useLifeTrack();
  const [daysRange, setDaysRange] = useState<7 | 30>(7);
  const [chartMetric, setChartMetric] = useState<ChartMetric>('studyHours');

  const todayKey = toDateKey(new Date());
  const report = useMemo(
    () => buildAnalyticsReport(snapshot, daysRange, todayKey),
    [snapshot, daysRange, todayKey]
  );

  const maxMetricValue = useMemo(() => {
    if (chartMetric === 'routinePct') return 100;
    const vals = report.dailySeries.map((d) => d[chartMetric]);
    if (chartMetric === 'studyHours') {
      return Math.max(snapshot.profile.dailyStudyHours ?? 4, ...vals, 1);
    }
    if (chartMetric === 'waterLiters') {
      return Math.max(report.waterTargetLiters, ...vals, 1);
    }
    if (chartMetric === 'caloriesLogged') {
      return Math.max(report.calorieTarget, ...vals, 1000);
    }
    return Math.max(report.targetSleepHours ?? 8, ...vals, 8);
  }, [chartMetric, report, snapshot.profile.dailyStudyHours]);

  const handleExportMarkdown = () => {
    const md = exportAnalyticsMarkdown(report, snapshot);
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifetrack-ai-${daysRange}d-report-${todayKey}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header & Weekly / Monthly Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Analytics & Progress Reports
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real {daysRange}-day telemetry ({formatDisplayDate(report.startDate)} –{' '}
            {formatDisplayDate(report.endDate)}) computed directly from your logged activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            {([7, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDaysRange(d)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  daysRange === d
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {d === 7 ? 'Weekly Report (7d)' : 'Monthly Report (30d)'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" />
            Export Report
          </button>
        </div>
      </div>

      {/* 8-Card Comprehensive KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Routine & Streaks
            </span>
            <CheckSquare className="w-4 h-4 text-brand-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {report.routineCompletionPct}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {report.routineDoneTotal}/{report.routineScheduledTotal} completed •{' '}
            <strong className="text-amber-600 dark:text-amber-400">
              {report.routineStreak}d streak
            </strong>
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Study Hours
            </span>
            <BookOpen className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {report.totalStudyHours} hrs
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Avg {report.avgDailyStudyHours}h/day • {report.studyStreakDays}d study streak
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Workouts & Strength
            </span>
            <Dumbbell className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {report.workoutsCompleted} sessions
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {report.workoutMinutes} min • {report.personalRecords.length} PRs tracked
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Sleep & Hydration
            </span>
            <MoonStar className="w-4 h-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {report.sleepLoggedDays > 0 ? `${report.avgSleepHours}h sleep` : 'No sleep logs'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Water avg {report.avgWaterLiters}L/day ({report.hydrationGoalDays}/{daysRange} goal days)
          </p>
        </Card>
      </div>

      {/* Multi-Metric Timeline Chart */}
      <Card className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {daysRange}-Day Trend: {METRIC_META[chartMetric].label}
            </h3>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(METRIC_META) as ChartMetric[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setChartMetric(m)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  chartMetric === m
                    ? 'bg-slate-900 text-white dark:bg-brand-600'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {METRIC_META[m].label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto pb-2">
          <div
            className="grid items-end gap-1.5 h-48 pt-4"
            style={{
              gridTemplateColumns: `repeat(${report.dailySeries.length}, minmax(${
                daysRange === 30 ? '18px' : '36px'
              }, 1fr))`,
            }}
          >
            {report.dailySeries.map((pt) => {
              const rawVal = pt[chartMetric];
              const pct =
                rawVal > 0 ? Math.max(8, Math.round((rawVal / maxMetricValue) * 100)) : 4;

              return (
                <div key={pt.dateKey} className="flex flex-col items-center justify-end h-full gap-1">
                  {daysRange === 7 && (
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                      {rawVal}
                      {METRIC_META[chartMetric].unit}
                    </span>
                  )}
                  <div className="w-full max-w-[32px] flex-1 flex items-end">
                    <div
                      title={`${pt.dateKey}: ${rawVal}${METRIC_META[chartMetric].unit}`}
                      className={`w-full rounded-t-md transition-all duration-300 ${
                        rawVal === 0
                          ? 'bg-slate-100 dark:bg-slate-800'
                          : METRIC_META[chartMetric].colorClass
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-full">
                    {daysRange === 7 ? pt.label : pt.dateKey.slice(8)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </Card>

      {/* Detailed Pillars: Subject Study Progress, Strength Progression, Nutrition & Sleep */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Subject-wise Study Progress */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Subject-Wise Study Progress
            </h3>
            <button
              type="button"
              onClick={() => setActiveModule('study')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Study Portal
            </button>
          </div>

          {report.subjectBreakdown.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              No subjects configured yet.
            </p>
          ) : (
            <div className="space-y-3">
              {report.subjectBreakdown.map((subj) => (
                <div key={subj.courseId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                      {subj.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">
                      {subj.hoursLogged}h • {subj.syllabusPct}% syllabus
                    </span>
                  </div>
                  <ProgressBar value={subj.syllabusPct} heightClass="h-1.5" />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Strength Progression & Volume */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Strength & Workout Summary
            </h3>
            <button
              type="button"
              onClick={() => setActiveModule('fitness')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Fitness
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-400">Total Volume</p>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {report.totalWorkoutVolumeKg} kg
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-400">Active Minutes</p>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {report.workoutMinutes} min
              </p>
            </div>
          </div>

          {report.personalRecords.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No strength PRs recorded yet.
            </p>
          ) : (
            <div className="space-y-2">
              {report.personalRecords.slice(0, 4).map((pr) => (
                <div
                  key={pr.exerciseId}
                  className="flex items-center justify-between text-xs rounded-lg bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    {pr.exerciseName}
                  </span>
                  <Badge tone="amber">
                    {pr.maxWeightKg > 0 ? `${pr.maxWeightKg}kg × ${pr.maxReps}` : `${pr.maxReps} reps`}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Nutrition, Water & Sleep Adherence */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Nutrition, Water & Sleep
            </h3>
            <button
              type="button"
              onClick={() => setActiveModule('sleep')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Sleep Log
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Utensils className="w-3.5 h-3.5 text-amber-500" />
                Nutrition Adherence
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                {report.nutritionLoggedDays}/{daysRange} days
              </span>
            </div>
            <p className="text-slate-500 dark:text-slate-400">
              Avg {report.avgCaloriesLogged} / {report.calorieTarget} kcal • Protein{' '}
              {report.avgProteinLoggedG} / {report.proteinTargetG}g
            </p>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Droplets className="w-3.5 h-3.5 text-sky-500" />
                Hydration Consistency
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                {report.avgWaterLiters} / {report.waterTargetLiters} L
              </span>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Flame className="w-3.5 h-3.5 text-emerald-500" />
                Sleep Duration Logged
              </span>
              <span className="font-bold text-slate-900 dark:text-white">
                {report.sleepLoggedDays > 0
                  ? `${report.avgSleepHours}h (${report.sleepLoggedDays}/${daysRange}d)`
                  : '0 logs'}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
