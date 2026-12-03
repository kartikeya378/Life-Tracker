import React, { useMemo, useState } from 'react';
import { Award, Clock, Dumbbell, History, Trash2, TrendingUp } from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatDisplayDate } from '@/utils/date';
import { WORKOUT_TYPE_META } from './exerciseLibrary';
import { computeExercisePersonalRecords } from './workoutEngine';

export const StrengthProgressPanel: React.FC = () => {
  const { snapshot, deleteWorkoutSession } = useLifeTrack();
  const sessions = snapshot.fitness.sessions;

  const records = useMemo(() => computeExercisePersonalRecords(sessions), [sessions]);
  const [selectedExId, setSelectedExId] = useState<string>(() => records[0]?.exerciseId ?? '');

  const activeRecord = useMemo(
    () => records.find((r) => r.exerciseId === selectedExId) ?? records[0] ?? null,
    [records, selectedExId]
  );

  const maxChartVal = useMemo(() => {
    if (!activeRecord) return 10;
    const usesWeight = activeRecord.history.some((h) => h.maxWeightKg > 0);
    const vals = activeRecord.history.map((h) => (usesWeight ? h.maxWeightKg : h.maxReps));
    return Math.max(...vals, 1);
  }, [activeRecord]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Personal Records List */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <Award className="w-4 h-4 text-amber-500" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Personal Records (PRs)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Computed directly from your saved workout sets.
              </p>
            </div>
          </div>

          {records.length === 0 ? (
            <div className="py-10 text-center">
              <Dumbbell className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                No personal records recorded yet
              </p>
              <p className="mt-1 text-[11px] text-slate-400">
                Complete a workout and log your sets to track strength progression over time.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {records.map((rec) => {
                const isSelected = activeRecord?.exerciseId === rec.exerciseId;
                return (
                  <button
                    key={rec.exerciseId}
                    type="button"
                    onClick={() => setSelectedExId(rec.exerciseId)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/40'
                        : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {rec.exerciseName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.totalCompletedSets} sets • Last: {formatDisplayDate(rec.lastDate)}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <Badge tone="amber">
                        {rec.maxWeightKg > 0
                          ? `${rec.maxWeightKg} kg`
                          : `${rec.maxReps} reps`}
                      </Badge>
                      {rec.maxWeightKg > 0 && (
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          Best reps: {rec.maxReps}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* Exercise Progression Chart */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <TrendingUp className="w-4 h-4 text-emerald-500" />
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {activeRecord ? `${activeRecord.exerciseName} Progression` : 'Strength Progression'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeRecord
                  ? activeRecord.history.some((h) => h.maxWeightKg > 0)
                    ? 'Max load (kg) across logged sessions'
                    : 'Max reps per set across logged sessions'
                  : 'Select an exercise to inspect session progression'}
              </p>
            </div>
          </div>

          {!activeRecord ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Complete workouts to unlock progression charts.
            </div>
          ) : (
            <div className="flex items-end gap-3 h-48 pt-4 overflow-x-auto">
              {activeRecord.history.slice(-10).map((pt, idx) => {
                const usesWeight = activeRecord.history.some((h) => h.maxWeightKg > 0);
                const val = usesWeight ? pt.maxWeightKg : pt.maxReps;
                const heightPct = Math.max(10, Math.round((val / maxChartVal) * 100));

                return (
                  <div
                    key={`${pt.date}-${idx}`}
                    className="flex flex-col items-center justify-end h-full min-w-[44px] flex-1 gap-1.5"
                  >
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {val}
                      {usesWeight ? 'kg' : ''}
                    </span>
                    <div className="w-full max-w-[34px] flex-1 flex items-end">
                      <div
                        className="w-full rounded-t-lg bg-emerald-500 transition-all duration-500"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      {formatDisplayDate(pt.date, { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Workout History */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <History className="w-4 h-4 text-brand-600 dark:text-brand-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Completed Workout History ({sessions.length})
          </h3>
        </div>

        {sessions.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              No workouts completed yet
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Start a session from the Workout Planner tab to record sets, reps, and PRs.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sessions.map((sess) => {
              const meta = WORKOUT_TYPE_META[sess.workoutType];
              return (
                <div
                  key={sess.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.shortLabel}</Badge>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {sess.title}
                      </span>
                      {sess.warmupCompleted && <Badge tone="slate">Warm-up</Badge>}
                      {sess.cooldownCompleted && <Badge tone="slate">Cool-down</Badge>}
                    </div>

                    <p className="inline-flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDisplayDate(sess.date)} • {sess.durationMinutes} min
                      </span>
                      <span>• {sess.totalSetsCompleted} sets</span>
                      <span>• {sess.totalRepsCompleted} reps</span>
                      {sess.totalVolumeKg > 0 && <span>• {sess.totalVolumeKg} kg volume</span>}
                    </p>

                    {sess.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{sess.notes}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteWorkoutSession(sess.id)}
                    aria-label={`Delete workout ${sess.title}`}
                    className="self-end sm:self-center rounded-lg p-2 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
};
