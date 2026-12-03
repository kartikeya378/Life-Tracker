import React, { useMemo, useState } from 'react';
import {
  Award,
  CalendarPlus,
  Check,
  Clock,
  Dumbbell,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { WorkoutType } from '@/types/domain';
import { formatDisplayDate, formatTime12h, getWeekDates, toDateKey } from '@/utils/date';
import { EXERCISE_LIBRARY, WORKOUT_TYPE_META } from './exerciseLibrary';
import {
  computeExercisePersonalRecords,
  getCompatibleExercisesForType,
  getWeeklySplitForProfile,
  getWorkoutTypeForDate,
  isExerciseCompatible,
} from './workoutEngine';
import { ActiveWorkoutPanel } from './ActiveWorkoutPanel';
import { StrengthProgressPanel } from './StrengthProgressPanel';

type FitnessTab = 'planner' | 'library' | 'progress';

const ALL_WORKOUT_TYPES: WorkoutType[] = [
  'full_body',
  'push',
  'pull',
  'legs',
  'core',
  'mobility',
  'cardio',
  'recovery',
];

export const FitnessView: React.FC = () => {
  const {
    snapshot,
    selectedDate,
    setPreferredWorkoutTime,
    setWorkoutDayType,
    startWorkout,
    syncWeeklyWorkoutsToCalendar,
  } = useLifeTrack();

  const [tab, setTab] = useState<FitnessTab>('planner');
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryFilterType, setLibraryFilterType] = useState<WorkoutType | 'all'>('all');
  const [syncNotice, setSyncNotice] = useState(false);

  const todayKey = toDateKey(new Date());
  const { profile, fitness } = snapshot;
  const activeDraft = fitness.activeDraft;

  const weeklySplit = useMemo(
    () => getWeeklySplitForProfile(profile, fitness.customDayTypes),
    [profile, fitness.customDayTypes]
  );

  const todayWorkoutType = useMemo(
    () => getWorkoutTypeForDate(selectedDate, profile, fitness.customDayTypes),
    [selectedDate, profile, fitness.customDayTypes]
  );

  const todayMeta = WORKOUT_TYPE_META[todayWorkoutType];
  const todayExercises = useMemo(
    () => getCompatibleExercisesForType(todayWorkoutType, profile).slice(0, 5),
    [todayWorkoutType, profile]
  );

  const weekDates = useMemo(() => getWeekDates(todayKey), [todayKey]);
  const workoutsThisWeek = useMemo(
    () =>
      fitness.sessions.filter((s) => weekDates.includes(s.date)).length,
    [fitness.sessions, weekDates]
  );
  const totalSetsThisWeek = useMemo(
    () =>
      fitness.sessions
        .filter((s) => weekDates.includes(s.date))
        .reduce((sum, s) => sum + s.totalSetsCompleted, 0),
    [fitness.sessions, weekDates]
  );
  const personalRecordsCount = useMemo(
    () => computeExercisePersonalRecords(fitness.sessions).length,
    [fitness.sessions]
  );

  const filteredLibrary = useMemo(() => {
    const q = librarySearch.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) =>
      libraryFilterType === 'all' ? true : ex.categories.includes(libraryFilterType)
    ).filter((ex) =>
      !q
        ? true
        : ex.name.toLowerCase().includes(q) ||
          ex.targetMuscles.some((m) => m.toLowerCase().includes(q))
    );
  }, [librarySearch, libraryFilterType]);

  const handleSyncWeek = () => {
    syncWeeklyWorkoutsToCalendar(selectedDate);
    setSyncNotice(true);
    window.setTimeout(() => setSyncNotice(false), 3000);
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Home Workout & Fitness Tracker
            </h2>
            {profile.fitnessGoal && <Badge tone="emerald">{profile.fitnessGoal}</Badge>}
            {profile.workoutExperience && <Badge tone="brand">{profile.workoutExperience}</Badge>}
          </div>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Equipment:{' '}
            {profile.availableEquipment.length > 0
              ? profile.availableEquipment.join(', ')
              : 'Bodyweight Only'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Clock className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            <span>Slot:</span>
            <input
              type="time"
              value={fitness.preferredWorkoutTime}
              onChange={(e) => setPreferredWorkoutTime(e.target.value)}
              className="bg-transparent focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={handleSyncWeek}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <CalendarPlus className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
            {syncNotice ? 'Week Synced!' : 'Sync Week to Calendar'}
          </button>

          {!activeDraft && (
            <button
              type="button"
              onClick={() => {
                startWorkout(selectedDate, todayWorkoutType);
                setTab('planner');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              Start {todayMeta.shortLabel}
            </button>
          )}
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Planned For {selectedDate === todayKey ? 'Today' : formatDisplayDate(selectedDate)}
          </p>
          <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white truncate">
            {todayMeta.label}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            ~{todayMeta.estimatedMinutes} min • {formatTime12h(fitness.preferredWorkoutTime)}
          </p>
        </Card>

        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Workouts This Week
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {workoutsThisWeek}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {totalSetsThisWeek} completed sets this week
          </p>
        </Card>

        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Total Workouts Logged
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {fitness.sessions.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Saved persistently to your history
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Exercises with PRs
            </p>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {personalRecordsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tracked across sets & weights
          </p>
        </Card>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200/80 dark:border-slate-800 pb-3 -mx-1 px-1">
        {(
          [
            {
              id: 'planner',
              label: activeDraft ? 'Live Workout Active' : 'Workout Planner & Quick Start',
            },
            { id: 'library', label: `Exercise Database (${EXERCISE_LIBRARY.length})` },
            { id: 'progress', label: `Strength Progress & History (${fitness.sessions.length})` },
          ] as { id: FitnessTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-slate-900 text-white dark:bg-brand-600'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: WORKOUT PLANNER / LIVE PLAYER */}
      {tab === 'planner' && (
        <div className="space-y-6">
          {activeDraft ? (
            <ActiveWorkoutPanel />
          ) : (
            <>
              {/* Weekly Personalized Split */}
              <Card className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white">
                        Personalized Weekly Workout Split
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Tailored to your goal, experience, and equipment. Customize any day below.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
                  {weeklySplit.map((slot) => {
                    const meta = WORKOUT_TYPE_META[slot.workoutType];
                    return (
                      <div
                        key={slot.day}
                        className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3 flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {slot.day}
                            </span>
                            <Badge tone={meta.tone}>{meta.shortLabel}</Badge>
                          </div>
                          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            ~{meta.estimatedMinutes} min
                          </p>
                        </div>

                        <select
                          value={slot.workoutType}
                          onChange={(e) =>
                            setWorkoutDayType(slot.day, e.target.value as WorkoutType)
                          }
                          aria-label={`Workout type for ${slot.day}`}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                        >
                          {ALL_WORKOUT_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {WORKOUT_TYPE_META[t].shortLabel}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {/* Today's Preview + All 8 Workout Modes Quick Start */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <Card className="lg:col-span-6 space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <Badge tone={todayMeta.tone}>{todayMeta.shortLabel}</Badge>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white">
                        Recommended For{' '}
                        {selectedDate === todayKey ? 'Today' : formatDisplayDate(selectedDate)}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {todayMeta.description}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {todayExercises.map((ex, idx) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {idx + 1}. {ex.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {ex.targetMuscles.join(', ')}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {ex.defaultSets} × {ex.defaultReps}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => startWorkout(selectedDate, todayWorkoutType)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm"
                  >
                    <Play className="w-4 h-4" />
                    Start {todayMeta.label} (Includes Warm-Up & Cool-Down)
                  </button>
                </Card>

                {/* Launch Any of the 8 Workout Categories */}
                <Card className="lg:col-span-6 space-y-4">
                  <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Start Any Workout Mode
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Pick any category to launch a guided home workout tailored to your equipment.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ALL_WORKOUT_TYPES.map((type) => {
                      const meta = WORKOUT_TYPE_META[type];
                      return (
                        <button
                          key={type}
                          type="button"
                          onClick={() => startWorkout(selectedDate, type)}
                          className="flex items-start justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3 text-left hover:border-brand-400 transition-all group"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Badge tone={meta.tone}>{meta.shortLabel}</Badge>
                              <span className="text-[11px] text-slate-400">
                                {meta.estimatedMinutes}m
                              </span>
                            </div>
                            <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 line-clamp-2">
                              {meta.description}
                            </p>
                          </div>
                          <Play className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-brand-600 mt-1" />
                        </button>
                      );
                    })}
                  </div>
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: EXERCISE DATABASE */}
      {tab === 'library' && (
        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search exercises or target muscles (e.g. Chest, Glutes, Plank)..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3.5 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            <select
              value={libraryFilterType}
              onChange={(e) => setLibraryFilterType(e.target.value as WorkoutType | 'all')}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <option value="all">All Workout Categories</option>
              {ALL_WORKOUT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {WORKOUT_TYPE_META[t].label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredLibrary.map((ex) => {
              const compatible = isExerciseCompatible(ex, profile.availableEquipment);
              return (
                <div
                  key={ex.id}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="slate">{ex.difficulty}</Badge>
                        <Badge tone={compatible ? 'emerald' : 'amber'}>
                          {compatible && <Check className="w-3 h-3" />}
                          {ex.equipmentRequired.join(', ')}
                        </Badge>
                      </div>
                      <h4 className="mt-1.5 text-sm font-bold text-slate-900 dark:text-white">
                        {ex.name}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Muscles: {ex.targetMuscles.join(', ')}
                      </p>
                    </div>
                    <Dumbbell className="w-4 h-4 text-slate-400 shrink-0" />
                  </div>

                  <p className="text-xs font-semibold text-brand-600 dark:text-brand-400">
                    {ex.defaultSets} sets × {ex.defaultReps} • Rest {ex.defaultRestSeconds}s
                  </p>

                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {ex.instructions.map((step, i) => (
                      <li key={i}>
                        {i + 1}. {step}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* TAB 3: STRENGTH PROGRESS & WORKOUT HISTORY */}
      {tab === 'progress' && <StrengthProgressPanel />}
    </div>
  );
};
