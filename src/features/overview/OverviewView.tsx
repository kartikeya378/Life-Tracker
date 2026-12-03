import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  MoonStar,
  Plus,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { CATEGORY_META } from '@/config/categories';
import { Card } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import { EventCategory, ModuleId } from '@/types/domain';
import {
  calculateBmi,
  calculateSleepDurationHours,
  formatDisplayDate,
  formatTime12h,
  getGreeting,
  getMonthGrid,
  getWeekDates,
  parseDateKey,
  toDateKey,
} from '@/utils/date';
import { getEffectiveRoutinesForDate, getUnifiedBlocksForDate } from '@/utils/schedule';
import {
  calculateNutritionTargets,
  computeDayNutritionTotals,
  getAllFoods,
  getDietLabel,
  resolveEffectiveDiet,
} from '@/features/nutrition/nutritionEngine';
import { WORKOUT_TYPE_META } from '@/features/fitness/exerciseLibrary';
import { getWorkoutTypeForDate } from '@/features/fitness/workoutEngine';
import { generateSmartRecommendations } from '@/features/assistant/assistantEngine';

const CATEGORY_TO_MODULE: Partial<Record<EventCategory, ModuleId>> = {
  study: 'study',
  fitness: 'fitness',
  nutrition: 'nutrition',
  wellness: 'sleep',
  routine: 'routine',
  personal: 'calendar',
  deadline: 'calendar',
};

export const OverviewView: React.FC = () => {
  const {
    snapshot,
    setActiveModule,
    selectedDate,
    setSelectedDate,
    toggleRoutineCompletion,
    toggleCalendarEventCompletion,
    routineStreak,
    getStudyMinutesForDate,
    getCategoryProgressForDate,
    getEffectiveDayPlan,
    addWaterIntake,
    setIsOnboardingOpen,
  } = useLifeTrack();

  const {
    profile,
    routineItems,
    routineCompletions,
    routineReschedules,
    calendarEvents,
    studyPortal,
    nutrition,
    fitness,
    wellness,
  } = snapshot;
  const todayKey = toDateKey(new Date());
  const todayStudyMins = getStudyMinutesForDate(todayKey);
  const todayStudyHours = Math.round((todayStudyMins / 60) * 10) / 10;
  const todaySleepLog = wellness.sleepLogs[todayKey];
  const smartRecommendations = useMemo(() => generateSmartRecommendations(snapshot), [snapshot]);

  const nutritionTargets = useMemo(() => calculateNutritionTargets(profile), [profile]);
  const effectiveDiet = resolveEffectiveDiet(profile, nutrition.dietOverride);
  const allFoods = useMemo(() => getAllFoods(nutrition.customFoods), [nutrition.customFoods]);
  const todayNutritionTotals = useMemo(
    () => computeDayNutritionTotals(getEffectiveDayPlan(todayKey), allFoods),
    [getEffectiveDayPlan, todayKey, allFoods]
  );
  const todayWaterMl = nutrition.waterIntakeMl[todayKey] ?? 0;

  const todayWorkoutType = useMemo(
    () => getWorkoutTypeForDate(todayKey, profile, fitness.customDayTypes),
    [todayKey, profile, fitness.customDayTypes]
  );
  const todayWorkoutMeta = WORKOUT_TYPE_META[todayWorkoutType];
  const weekDates = useMemo(() => getWeekDates(todayKey), [todayKey]);
  const weeklyWorkoutsDone = useMemo(
    () => fitness.sessions.filter((s) => weekDates.includes(s.date)).length,
    [fitness.sessions, weekDates]
  );

  const [miniYear, setMiniYear] = useState(() => parseDateKey(selectedDate).getFullYear());
  const [miniMonth, setMiniMonth] = useState(() => parseDateKey(selectedDate).getMonth());

  const todayRoutines = useMemo(
    () => getEffectiveRoutinesForDate(routineItems, routineReschedules, todayKey),
    [routineItems, routineReschedules, todayKey]
  );

  const todayCompleted = routineCompletions[todayKey] ?? [];
  const routineDoneCount = todayRoutines.filter((inst) =>
    todayCompleted.includes(inst.routine.id)
  ).length;
  const routinePct =
    todayRoutines.length > 0 ? Math.round((routineDoneCount / todayRoutines.length) * 100) : 0;

  const totalRoutineMinutes = todayRoutines.reduce((sum, i) => sum + i.durationMinutes, 0);
  const doneRoutineMinutes = todayRoutines
    .filter((i) => todayCompleted.includes(i.routine.id))
    .reduce((sum, i) => sum + i.durationMinutes, 0);

  const selectedDayBlocks = useMemo(
    () =>
      getUnifiedBlocksForDate(
        routineItems,
        routineCompletions,
        routineReschedules,
        calendarEvents,
        selectedDate
      ),
    [routineItems, routineCompletions, routineReschedules, calendarEvents, selectedDate]
  );

  const todayBlocks = useMemo(
    () =>
      getUnifiedBlocksForDate(
        routineItems,
        routineCompletions,
        routineReschedules,
        calendarEvents,
        todayKey
      ),
    [routineItems, routineCompletions, routineReschedules, calendarEvents, todayKey]
  );

  const categoryProgress = useMemo(
    () => getCategoryProgressForDate(todayKey),
    [getCategoryProgressForDate, todayKey]
  );

  const miniCells = useMemo(() => getMonthGrid(miniYear, miniMonth), [miniYear, miniMonth]);
  const miniMonthTitle = new Date(miniYear, miniMonth, 1).toLocaleDateString(undefined, {
    month: 'short',
    year: 'numeric',
  });

  const firstName = profile.fullName.trim().split(' ')[0] || '';
  const sleepWindowHours = calculateSleepDurationHours(profile.sleepTime, profile.wakeTime);
  const bmiValue = calculateBmi(profile.heightCm, profile.weightKg);

  const trackedCategories: EventCategory[] = [
    'study',
    'fitness',
    'nutrition',
    'personal',
    'deadline',
  ];

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Onboarding Callout when profile is not yet configured */}
      {!profile.onboardingCompleted && (
        <Card className="border-brand-200 dark:border-brand-800/70 bg-gradient-to-r from-brand-50/90 via-white to-indigo-50/80 dark:from-brand-950/50 dark:via-slate-900 dark:to-indigo-950/30">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Personalize your LifeTrack AI profile
                </h3>
                <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                  Complete the 5-step onboarding to add your body metrics, fitness goals, diet, schedule, and study targets.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOnboardingOpen(true)}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm"
            >
              Start Onboarding
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </Card>
      )}

      {/* Personalized Greeting Banner */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            {formatDisplayDate(todayKey, {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
          <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {firstName ? `${getGreeting()}, ${firstName}` : `${getGreeting()} — Welcome to LifeTrack AI`}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {profile.role || profile.collegeWorkSchedule.type || 'Configure your profile to tailor daily targets'}
            {profile.wakeTime && profile.sleepTime
              ? ` • Wake ${formatTime12h(profile.wakeTime)} • Sleep ${formatTime12h(profile.sleepTime)}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {profile.fitnessGoal && <Badge tone="emerald">{profile.fitnessGoal}</Badge>}
          {profile.dietaryPreference && <Badge tone="amber">{profile.dietaryPreference}</Badge>}
          {profile.primaryGoals.slice(0, 2).map((goal) => (
            <Badge key={goal} tone="brand">
              {goal}
            </Badge>
          ))}
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Today’s Routine
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
              {routineDoneCount}/{todayRoutines.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {todayRoutines.length > 0
                ? `${doneRoutineMinutes} of ${totalRoutineMinutes} min done`
                : 'No habits scheduled today'}
            </p>
          </div>
          <ProgressRing value={routinePct} size={74} strokeWidth={7} />
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Study Progress
            </p>
            <div className="rounded-lg bg-brand-50 dark:bg-brand-950/50 p-2 text-brand-600 dark:text-brand-400">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {todayStudyHours}h
            {profile.dailyStudyHours !== null ? ` / ${profile.dailyStudyHours}h` : ''}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {todayStudyMins} min today •{' '}
            <button
              type="button"
              onClick={() => setActiveModule('study')}
              className="font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              {studyPortal.courses.length > 0
                ? `${studyPortal.courses.length} subjects`
                : 'Study Portal'}
            </button>
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Sleep & Recovery
            </p>
            <div className="rounded-lg bg-sky-50 dark:bg-sky-950/50 p-2 text-sky-600 dark:text-sky-400">
              <MoonStar className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {todaySleepLog
              ? `${todaySleepLog.durationHours} hrs`
              : sleepWindowHours !== null
              ? `${sleepWindowHours}h goal`
              : 'Not set'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {todaySleepLog
              ? `Quality ${todaySleepLog.quality}/5 logged • `
              : `${formatTime12h(profile.sleepTime)} → ${formatTime12h(profile.wakeTime)} • `}
            <button
              type="button"
              onClick={() => setActiveModule('sleep')}
              className="font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              {todaySleepLog ? 'Sleep Log' : 'Log Sleep'}
            </button>
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Today’s Blocks
            </p>
            <div className="rounded-lg bg-amber-50 dark:bg-amber-950/50 p-2 text-amber-600 dark:text-amber-400">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {todayBlocks.filter((b) => b.completed).length}/{todayBlocks.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {routineStreak}d habit streak •{' '}
            <button
              type="button"
              onClick={() => setActiveModule('calendar')}
              className="font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Calendar
            </button>
          </p>
        </Card>
      </div>

      {/* Connected Calendar Category Progress Strip */}
      <Card>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Today’s Connected Section Progress
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Completing scheduled activities in your calendar updates each section automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('calendar')}
            className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
          >
            Open Calendar
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {trackedCategories.map((cat) => {
            const summary = categoryProgress[cat];
            const meta = CATEGORY_META[cat];
            const pct =
              summary.totalCount > 0
                ? Math.round((summary.completedCount / summary.totalCount) * 100)
                : 0;
            const targetMod = CATEGORY_TO_MODULE[cat] ?? 'calendar';

            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveModule(targetMod)}
                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 text-left hover:border-brand-400 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
                    {meta.shortLabel}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {summary.completedCount}/{summary.totalCount}
                  </span>
                </div>
                <div className="mt-2">
                  <ProgressBar value={pct} heightClass="h-1.5" />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {summary.completedMinutes}/{summary.totalMinutes} min completed
                </p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Personalized Profile Blueprint Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Dumbbell className="w-4 h-4 text-emerald-500" />
              Fitness & Workouts
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('fitness')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              {fitness.activeDraft ? 'Resume Active' : 'Open Tracker'}
            </button>
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            Today: {todayWorkoutMeta.label}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {weeklyWorkoutsDone} {weeklyWorkoutsDone === 1 ? 'workout' : 'workouts'} this week
            {profile.workoutExperience ? ` • ${profile.workoutExperience}` : ''}
            {bmiValue !== null ? ` • BMI ${bmiValue}` : ''}
          </p>
          {profile.availableEquipment.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {profile.availableEquipment.slice(0, 4).map((eq) => (
                <Badge key={eq} tone="emerald">
                  {eq}
                </Badge>
              ))}
              {profile.availableEquipment.length > 4 && (
                <Badge tone="slate">+{profile.availableEquipment.length - 4}</Badge>
              )}
            </div>
          )}
        </Card>

        <Card className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Utensils className="w-4 h-4 text-amber-500" />
              Nutrition & Hydration
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('nutrition')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Open Planner
            </button>
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {todayNutritionTotals.loggedCalories} / {nutritionTargets.caloriesTarget} kcal
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {getDietLabel(effectiveDiet)} • Protein {todayNutritionTotals.loggedProteinG}/
            {nutritionTargets.proteinTargetG}g • Water {(todayWaterMl / 1000).toFixed(2)}/
            {(nutritionTargets.waterTargetMl / 1000).toFixed(1)}L
          </p>
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400 truncate">
              {profile.foodAllergies.length > 0
                ? `Excluding: ${profile.foodAllergies.join(', ')}`
                : `${todayNutritionTotals.loggedCount}/${todayNutritionTotals.totalCount} meals logged`}
            </span>
            <button
              type="button"
              onClick={() => addWaterIntake(todayKey, 250)}
              className="shrink-0 rounded-lg bg-sky-50 dark:bg-sky-950/50 px-2 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100"
            >
              +250ml
            </button>
          </div>
        </Card>

        <Card className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <CalendarClock className="w-4 h-4 text-sky-500" />
              Work / Study Rhythm
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('profile')}
              className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              Edit
            </button>
          </div>
          <p className="text-sm font-bold text-slate-900 dark:text-white">
            {profile.collegeWorkSchedule.type || 'Schedule not configured'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {profile.collegeWorkSchedule.type
              ? `${formatTime12h(profile.collegeWorkSchedule.startTime)} – ${formatTime12h(
                  profile.collegeWorkSchedule.endTime
                )} (${profile.collegeWorkSchedule.days.join(', ')})`
              : 'Set your college or work hours in Profile'}
          </p>
          {profile.subjects.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {profile.subjects.slice(0, 3).map((subj) => (
                <Badge key={subj.id} tone="brand">
                  {subj.name}
                </Badge>
              ))}
              {profile.subjects.length > 3 && (
                <Badge tone="slate">+{profile.subjects.length - 3}</Badge>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Main Interactive Workspace: Routine Checklist + Mini Calendar & Unified Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Today’s Routine Checklist
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recurring and rescheduled habits for today.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule('routine')}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950/50 transition-colors"
            >
              Manage <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="mt-3 mb-4">
            <ProgressBar value={routinePct} heightClass="h-2" />
          </div>

          {todayRoutines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No routine activities scheduled today
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                Create daily or recurring habits tailored to your {formatTime12h(profile.wakeTime)} wake time.
              </p>
              <button
                type="button"
                onClick={() => setActiveModule('routine')}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Activity
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800/80 flex-1">
              {todayRoutines.map((inst) => {
                const item = inst.routine;
                const checked = todayCompleted.includes(item.id);
                return (
                  <li key={item.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleRoutineCompletion(item.id, todayKey)}
                      className="flex items-center gap-3.5 text-left min-w-0 flex-1 group"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-all ${
                          checked
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600 group-hover:border-brand-500'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span
                        className={`truncate text-sm font-medium ${
                          checked
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </span>
                    </button>
                    <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">
                      {formatTime12h(inst.startTime)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Interactive Mini-Calendar + Unified Timeline */}
        <Card className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {miniMonthTitle}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (miniMonth === 0) {
                    setMiniYear((y) => y - 1);
                    setMiniMonth(11);
                  } else {
                    setMiniMonth((m) => m - 1);
                  }
                }}
                aria-label="Previous month"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (miniMonth === 11) {
                    setMiniYear((y) => y + 1);
                    setMiniMonth(0);
                  } else {
                    setMiniMonth((m) => m + 1);
                  }
                }}
                aria-label="Next month"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase text-slate-400 mb-1">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, idx) => (
              <span key={idx}>{d}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {miniCells.map((cell) => {
              const isSelected = cell.dateKey === selectedDate;
              const hasBlocks =
                getUnifiedBlocksForDate(
                  routineItems,
                  routineCompletions,
                  routineReschedules,
                  calendarEvents,
                  cell.dateKey
                ).length > 0;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateKey)}
                  className={`relative flex flex-col items-center justify-center h-8 rounded-lg text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-brand-600 text-white font-bold'
                      : cell.isToday
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 font-bold'
                      : cell.isCurrentMonth
                      ? 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      : 'text-slate-300 dark:text-slate-700'
                  }`}
                >
                  <span>{cell.dayNumber}</span>
                  {hasBlocks && (
                    <span
                      className={`absolute bottom-1 h-1 w-1 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-brand-500'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex-1">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {selectedDate === todayKey
                  ? 'Today’s Schedule'
                  : formatDisplayDate(selectedDate, { month: 'short', day: 'numeric' })}
              </span>
              <button
                type="button"
                onClick={() => setActiveModule('calendar')}
                className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
              >
                Open calendar
              </button>
            </div>

            {selectedDayBlocks.length === 0 ? (
              <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/40 px-3.5 py-3">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  No blocks scheduled on this date.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveModule('calendar')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                >
                  <CalendarDays className="w-3.5 h-3.5" />
                  Schedule
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {selectedDayBlocks.slice(0, 4).map((blk) => (
                  <div
                    key={blk.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (blk.source === 'routine' && blk.routineId) {
                          toggleRoutineCompletion(blk.routineId, blk.date);
                        } else if (blk.eventId) {
                          toggleCalendarEventCompletion(blk.eventId);
                        }
                      }}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          blk.completed
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {blk.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </span>
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          CATEGORY_META[blk.category].dotClass
                        }`}
                      />
                      <span
                        className={`truncate text-xs font-semibold ${
                          blk.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {blk.title}
                      </span>
                    </button>
                    <span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                      <Clock className="w-3 h-3" />
                      {formatTime12h(blk.startTime)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Smart Recommendations & AI Insights Strip */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-brand-600 dark:text-brand-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Smart Recommendations
            </h3>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveModule('analytics')}
              className="text-slate-600 dark:text-slate-300 hover:text-brand-600"
            >
              Analytics Reports →
            </button>
            <button
              type="button"
              onClick={() => setActiveModule('assistant')}
              className="text-brand-600 dark:text-brand-400 hover:underline"
            >
              Ask AI Coach →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {smartRecommendations.map((rec) => (
            <Card key={rec.id} padding="sm" className="flex flex-col justify-between gap-2.5">
              <div>
                <Badge tone={rec.tone}>{rec.title}</Badge>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {rec.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveModule(rec.actionModule)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
              >
                {rec.actionLabel}
                <ArrowRight className="w-3 h-3" />
              </button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};
