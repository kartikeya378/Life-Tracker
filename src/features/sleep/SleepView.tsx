import React, { useEffect, useMemo, useState } from 'react';
import { Droplets, Minus, MoonStar, Plus, Save, Trash2 } from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import {
  addDays,
  calculateSleepDurationHours,
  formatDisplayDate,
  formatTime12h,
  toDateKey,
} from '@/utils/date';
import { calculateNutritionTargets } from '@/features/nutrition/nutritionEngine';

export const SleepView: React.FC = () => {
  const {
    snapshot,
    selectedDate,
    setSelectedDate,
    logSleepEntry,
    deleteSleepEntry,
    addWaterIntake,
  } = useLifeTrack();

  const { profile, wellness, nutrition } = snapshot;
  const todayKey = toDateKey(new Date());
  const existingLog = wellness.sleepLogs[selectedDate];

  const [bedTime, setBedTime] = useState(existingLog?.bedTime ?? profile.sleepTime ?? '23:00');
  const [wakeTime, setWakeTime] = useState(existingLog?.wakeTime ?? profile.wakeTime ?? '07:00');
  const [quality, setQuality] = useState<1 | 2 | 3 | 4 | 5>(existingLog?.quality ?? 4);
  const [notes, setNotes] = useState(existingLog?.notes ?? '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setBedTime(existingLog?.bedTime ?? profile.sleepTime ?? '23:00');
    setWakeTime(existingLog?.wakeTime ?? profile.wakeTime ?? '07:00');
    setQuality(existingLog?.quality ?? 4);
    setNotes(existingLog?.notes ?? '');
    setSavedNotice(false);
  }, [selectedDate, existingLog, profile.sleepTime, profile.wakeTime]);

  const targets = useMemo(() => calculateNutritionTargets(profile), [profile]);
  const targetSleepHours = calculateSleepDurationHours(profile.sleepTime, profile.wakeTime);
  const previewDuration = calculateSleepDurationHours(bedTime, wakeTime) ?? 0;

  const waterMl = nutrition.waterIntakeMl[selectedDate] ?? 0;
  const waterPct = Math.min(100, Math.round((waterMl / targets.waterTargetMl) * 100));

  const recentSleepLogs = useMemo(
    () =>
      Object.values(wellness.sleepLogs).sort((a, b) => b.date.localeCompare(a.date)),
    [wellness.sleepLogs]
  );

  const last7Days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = addDays(todayKey, i - 6);
        return {
          date: d,
          label: formatDisplayDate(d, { weekday: 'short' }),
          sleep: wellness.sleepLogs[d],
          waterMl: nutrition.waterIntakeMl[d] ?? 0,
        };
      }),
    [todayKey, wellness.sleepLogs, nutrition.waterIntakeMl]
  );

  const handleSaveSleep = (e: React.FormEvent) => {
    e.preventDefault();
    logSleepEntry({
      date: selectedDate,
      bedTime,
      wakeTime,
      quality,
      notes,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sleep & Hydration Tracking
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Log sleep duration & quality alongside daily water intake; feeds directly into Analytics.
          </p>
        </div>

        <input
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sleep Logger */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <MoonStar className="w-4 h-4 text-sky-500" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Sleep Log — {formatDisplayDate(selectedDate)}
              </h3>
            </div>
            {targetSleepHours !== null && (
              <Badge tone="sky">Target: {targetSleepHours}h/night</Badge>
            )}
          </div>

          <form onSubmit={handleSaveSleep} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Bedtime
                </label>
                <input
                  type="time"
                  required
                  value={bedTime}
                  onChange={(e) => setBedTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Wake Time
                </label>
                <input
                  type="time"
                  required
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <span>Calculated duration</span>
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {previewDuration} hrs
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Sleep Quality (1–5)
              </label>
              <div className="grid grid-cols-5 gap-2">
                {([1, 2, 3, 4, 5] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuality(q)}
                    className={`rounded-xl border py-2 text-xs font-bold transition-colors ${
                      quality === q
                        ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {q}/5
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sleep notes (optional: late caffeine, deep rest...)"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white"
            />

            <div className="flex items-center justify-between">
              {savedNotice ? (
                <Badge tone="emerald">Sleep log saved</Badge>
              ) : (
                <span className="text-xs text-slate-400">
                  Target window: {formatTime12h(profile.sleepTime)} – {formatTime12h(profile.wakeTime)}
                </span>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <Save className="w-3.5 h-3.5" />
                Save Sleep Log
              </button>
            </div>
          </form>
        </Card>

        {/* Hydration & 7-Day Sleep Overview */}
        <div className="lg:col-span-6 space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Droplets className="w-4 h-4 text-sky-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Daily Hydration
                </h3>
              </div>
              <span className="text-sm font-bold text-sky-600 dark:text-sky-400">
                {(waterMl / 1000).toFixed(2)} / {(targets.waterTargetMl / 1000).toFixed(1)} L
              </span>
            </div>

            <ProgressBar value={waterPct} colorClass="bg-sky-500" heightClass="h-2.5" />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => addWaterIntake(selectedDate, -250)}
                aria-label="Remove 250 ml"
                className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => addWaterIntake(selectedDate, 250)}
                className="flex-1 rounded-xl bg-sky-50 dark:bg-sky-950/50 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100"
              >
                +250 ml Glass
              </button>
              <button
                type="button"
                onClick={() => addWaterIntake(selectedDate, 500)}
                className="flex-1 rounded-xl bg-sky-600 py-2 text-xs font-semibold text-white hover:bg-sky-700"
              >
                <Plus className="w-3.5 h-3.5 inline mr-1" />
                500 ml Bottle
              </button>
            </div>
          </Card>

          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Last 7 Days Sleep & Hydration
            </h3>
            <div className="grid grid-cols-7 gap-2 items-end h-36 pt-2">
              {last7Days.map((d) => {
                const hrs = d.sleep?.durationHours ?? 0;
                const hPct = hrs > 0 ? Math.max(12, Math.min(100, Math.round((hrs / 10) * 100))) : 5;
                return (
                  <div key={d.date} className="flex flex-col items-center justify-end h-full gap-1">
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      {hrs > 0 ? `${hrs}h` : '—'}
                    </span>
                    <div className="w-full max-w-[30px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-lg ${
                          hrs === 0
                            ? 'bg-slate-100 dark:bg-slate-800'
                            : hrs >= (targetSleepHours ?? 7)
                            ? 'bg-sky-500'
                            : 'bg-amber-500'
                        }`}
                        style={{ height: `${hPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-500">{d.label}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      {/* Saved Sleep Logs List */}
      <Card className="space-y-3">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Recorded Sleep History ({recentSleepLogs.length})
        </h3>
        {recentSleepLogs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
            No sleep logs recorded yet. Use the form above to record your sleep duration.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentSleepLogs.slice(0, 14).map((log) => (
              <div key={log.date} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatDisplayDate(log.date)}
                    </span>
                    <Badge tone="sky">{log.durationHours} hrs</Badge>
                    <Badge tone="slate">Quality {log.quality}/5</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {formatTime12h(log.bedTime)} → {formatTime12h(log.wakeTime)}
                    {log.notes ? ` • ${log.notes}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteSleepEntry(log.date)}
                  aria-label={`Delete sleep log ${log.date}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
