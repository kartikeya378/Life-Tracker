import { AppDataSnapshot, ModuleId } from '@/types/domain';
import {
  addDays,
  calculateRoutineStreak,
  calculateSleepDurationHours,
  formatDisplayDate,
  toDateKey,
} from '@/utils/date';
import {
  computeDurationMinutes,
  findMissedRoutines,
  getEffectiveRoutinesForDate,
  getUnifiedBlocksForDate,
} from '@/utils/schedule';
import {
  calculateNutritionTargets,
  computeDayNutritionTotals,
  getAllFoods,
} from '@/features/nutrition/nutritionEngine';
import { WORKOUT_TYPE_META } from '@/features/fitness/exerciseLibrary';
import {
  computeExercisePersonalRecords,
  ExercisePersonalRecord,
  getWorkoutTypeForDate,
} from '@/features/fitness/workoutEngine';

export interface DailyAnalyticsPoint {
  dateKey: string;
  label: string;
  routineDone: number;
  routineTotal: number;
  routinePct: number;
  studyHours: number;
  workoutsDone: number;
  caloriesLogged: number;
  proteinLoggedG: number;
  waterLiters: number;
  sleepHours: number; // 0 if no log for that day
  hasSleepLog: boolean;
}

export interface SubjectStudyAnalytics {
  courseId: string;
  name: string;
  hoursLogged: number;
  topicsDone: number;
  topicsTotal: number;
  syllabusPct: number;
}

export interface AnalyticsReport {
  daysCount: 7 | 30;
  startDate: string;
  endDate: string;
  dailySeries: DailyAnalyticsPoint[];
  routineCompletionPct: number;
  routineDoneTotal: number;
  routineScheduledTotal: number;
  routineStreak: number;
  totalStudyHours: number;
  avgDailyStudyHours: number;
  studyStreakDays: number;
  subjectBreakdown: SubjectStudyAnalytics[];
  workoutsCompleted: number;
  workoutMinutes: number;
  totalWorkoutVolumeKg: number;
  personalRecords: ExercisePersonalRecord[];
  nutritionLoggedDays: number;
  avgCaloriesLogged: number;
  avgProteinLoggedG: number;
  calorieTarget: number;
  proteinTargetG: number;
  avgWaterLiters: number;
  waterTargetLiters: number;
  hydrationGoalDays: number;
  sleepLoggedDays: number;
  avgSleepHours: number;
  targetSleepHours: number | null;
}

function getStudyMinutesOnDate(snapshot: AppDataSnapshot, dateKey: string): number {
  const sessionMins = snapshot.studyPortal.sessions
    .filter((s) => s.date === dateKey)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const blockMins = getUnifiedBlocksForDate(
    snapshot.routineItems,
    snapshot.routineCompletions,
    snapshot.routineReschedules,
    snapshot.calendarEvents,
    dateKey
  )
    .filter((b) => b.category === 'study' && b.completed)
    .reduce((sum, b) => sum + computeDurationMinutes(b.startTime, b.endTime), 0);

  return sessionMins + blockMins;
}

export function buildAnalyticsReport(
  snapshot: AppDataSnapshot,
  daysCount: 7 | 30,
  anchorDate: string = toDateKey(new Date())
): AnalyticsReport {
  const startDate = addDays(anchorDate, -(daysCount - 1));
  const nutritionTargets = calculateNutritionTargets(snapshot.profile);
  const allFoods = getAllFoods(snapshot.nutrition.customFoods);
  const waterTargetLiters = Math.round((nutritionTargets.waterTargetMl / 1000) * 10) / 10;
  const targetSleepHours = calculateSleepDurationHours(
    snapshot.profile.sleepTime,
    snapshot.profile.wakeTime
  );

  const dailySeries: DailyAnalyticsPoint[] = [];
  let routineDoneTotal = 0;
  let routineScheduledTotal = 0;
  let totalStudyMinutes = 0;
  let hydrationGoalDays = 0;
  let totalWaterMl = 0;
  let sleepSum = 0;
  let sleepLoggedDays = 0;

  for (let i = 0; i < daysCount; i++) {
    const dateKey = addDays(startDate, i);
    const effectiveRoutines = getEffectiveRoutinesForDate(
      snapshot.routineItems,
      snapshot.routineReschedules,
      dateKey
    );
    const doneSet = new Set(snapshot.routineCompletions[dateKey] ?? []);
    const routineDone = effectiveRoutines.filter((r) => doneSet.has(r.routine.id)).length;
    const routineTotal = effectiveRoutines.length;
    const routinePct = routineTotal > 0 ? Math.round((routineDone / routineTotal) * 100) : 0;

    routineDoneTotal += routineDone;
    routineScheduledTotal += routineTotal;

    const studyMins = getStudyMinutesOnDate(snapshot, dateKey);
    totalStudyMinutes += studyMins;
    const studyHours = Math.round((studyMins / 60) * 10) / 10;

    const workoutsDone = snapshot.fitness.sessions.filter((s) => s.date === dateKey).length;

    const nutTotals = computeDayNutritionTotals(snapshot.nutrition.dayPlans[dateKey], allFoods);
    const waterMl = snapshot.nutrition.waterIntakeMl[dateKey] ?? 0;
    totalWaterMl += waterMl;
    if (waterMl >= nutritionTargets.waterTargetMl) hydrationGoalDays += 1;

    const sleepLog = snapshot.wellness.sleepLogs[dateKey];
    const sleepHours = sleepLog ? sleepLog.durationHours : 0;
    if (sleepLog) {
      sleepSum += sleepLog.durationHours;
      sleepLoggedDays += 1;
    }

    dailySeries.push({
      dateKey,
      label:
        daysCount === 7
          ? formatDisplayDate(dateKey, { weekday: 'short' })
          : formatDisplayDate(dateKey, { month: 'short', day: 'numeric' }),
      routineDone,
      routineTotal,
      routinePct,
      studyHours,
      workoutsDone,
      caloriesLogged: nutTotals.loggedCalories,
      proteinLoggedG: nutTotals.loggedProteinG,
      waterLiters: Math.round((waterMl / 1000) * 100) / 100,
      sleepHours,
      hasSleepLog: Boolean(sleepLog),
    });
  }

  // Subject-wise study progress
  const subjectBreakdown: SubjectStudyAnalytics[] = snapshot.studyPortal.courses.map((course) => {
    const mins = snapshot.studyPortal.sessions
      .filter(
        (s) =>
          s.courseId === course.id && s.date >= startDate && s.date <= anchorDate
      )
      .reduce((sum, s) => sum + s.durationMinutes, 0);

    let topicsTotal = 0;
    let topicsDone = 0;
    for (const ch of course.chapters) {
      topicsTotal += ch.topics.length;
      topicsDone += ch.topics.filter((t) => t.completed).length;
    }
    return {
      courseId: course.id,
      name: course.name,
      hoursLogged: Math.round((mins / 60) * 10) / 10,
      topicsDone,
      topicsTotal,
      syllabusPct: topicsTotal > 0 ? Math.round((topicsDone / topicsTotal) * 100) : 0,
    };
  });

  // Workouts in range
  const rangeWorkouts = snapshot.fitness.sessions.filter(
    (s) => s.date >= startDate && s.date <= anchorDate
  );
  const workoutsCompleted = rangeWorkouts.length;
  const workoutMinutes = rangeWorkouts.reduce((sum, w) => sum + w.durationMinutes, 0);
  const totalWorkoutVolumeKg = rangeWorkouts.reduce((sum, w) => sum + w.totalVolumeKg, 0);
  const personalRecords = computeExercisePersonalRecords(snapshot.fitness.sessions);

  // Study consecutive streak ending today or yesterday
  let studyStreakDays = 0;
  let cursor = getStudyMinutesOnDate(snapshot, anchorDate) > 0 ? anchorDate : addDays(anchorDate, -1);
  while (getStudyMinutesOnDate(snapshot, cursor) > 0) {
    studyStreakDays += 1;
    cursor = addDays(cursor, -1);
    if (studyStreakDays > 365) break;
  }

  const nutritionDays = dailySeries.filter((d) => d.caloriesLogged > 0);
  const avgCaloriesLogged =
    nutritionDays.length > 0
      ? Math.round(
          nutritionDays.reduce((sum, d) => sum + d.caloriesLogged, 0) / nutritionDays.length
        )
      : 0;
  const avgProteinLoggedG =
    nutritionDays.length > 0
      ? Math.round(
          nutritionDays.reduce((sum, d) => sum + d.proteinLoggedG, 0) / nutritionDays.length
        )
      : 0;

  const totalStudyHours = Math.round((totalStudyMinutes / 60) * 10) / 10;

  return {
    daysCount,
    startDate,
    endDate: anchorDate,
    dailySeries,
    routineCompletionPct:
      routineScheduledTotal > 0
        ? Math.round((routineDoneTotal / routineScheduledTotal) * 100)
        : 0,
    routineDoneTotal,
    routineScheduledTotal,
    routineStreak: calculateRoutineStreak(
      snapshot.routineItems,
      snapshot.routineCompletions,
      anchorDate
    ),
    totalStudyHours,
    avgDailyStudyHours: Math.round((totalStudyHours / daysCount) * 10) / 10,
    studyStreakDays,
    subjectBreakdown,
    workoutsCompleted,
    workoutMinutes,
    totalWorkoutVolumeKg,
    personalRecords,
    nutritionLoggedDays: nutritionDays.length,
    avgCaloriesLogged,
    avgProteinLoggedG,
    calorieTarget: nutritionTargets.caloriesTarget,
    proteinTargetG: nutritionTargets.proteinTargetG,
    avgWaterLiters: Math.round((totalWaterMl / daysCount / 1000) * 100) / 100,
    waterTargetLiters,
    hydrationGoalDays,
    sleepLoggedDays,
    avgSleepHours: sleepLoggedDays > 0 ? Math.round((sleepSum / sleepLoggedDays) * 10) / 10 : 0,
    targetSleepHours,
  };
}

export function exportAnalyticsMarkdown(
  report: AnalyticsReport,
  snapshot: AppDataSnapshot
): string {
  const name = snapshot.profile.fullName || 'LifeTrack AI User';
  return [
    `# LifeTrack AI — ${report.daysCount}-Day Progress Report`,
    `**Profile**: ${name} (${report.startDate} to ${report.endDate})`,
    '',
    `## Routine & Streaks`,
    `- Routine completion: ${report.routineCompletionPct}% (${report.routineDoneTotal}/${report.routineScheduledTotal})`,
    `- Current routine streak: ${report.routineStreak} days`,
    '',
    `## Study & Academics`,
    `- Total study hours: ${report.totalStudyHours}h (avg ${report.avgDailyStudyHours}h/day)`,
    `- Study streak: ${report.studyStreakDays} days`,
    ...report.subjectBreakdown.map(
      (s) => `- ${s.name}: ${s.hoursLogged}h logged, ${s.syllabusPct}% syllabus (${s.topicsDone}/${s.topicsTotal} topics)`
    ),
    '',
    `## Fitness & Strength`,
    `- Workouts completed: ${report.workoutsCompleted} (${report.workoutMinutes} min, ${report.totalWorkoutVolumeKg} kg volume)`,
    `- Exercises with Personal Records: ${report.personalRecords.length}`,
    '',
    `## Nutrition, Hydration & Sleep`,
    `- Days with logged meals: ${report.nutritionLoggedDays}/${report.daysCount}`,
    `- Avg logged intake: ${report.avgCaloriesLogged} kcal/day, ${report.avgProteinLoggedG}g protein/day`,
    `- Avg water intake: ${report.avgWaterLiters} L/day (target ${report.waterTargetLiters} L)`,
    `- Sleep logged: ${report.sleepLoggedDays}/${report.daysCount} days (avg ${report.avgSleepHours}h/night)`,
  ].join('\n');
}

export interface SmartRecommendation {
  id: string;
  title: string;
  description: string;
  tone: 'brand' | 'emerald' | 'amber' | 'rose' | 'sky';
  actionModule: ModuleId;
  actionLabel: string;
}

export function generateSmartRecommendations(snapshot: AppDataSnapshot): SmartRecommendation[] {
  const todayKey = toDateKey(new Date());
  const recs: SmartRecommendation[] = [];

  if (!snapshot.profile.onboardingCompleted) {
    recs.push({
      id: 'rec-onboard',
      title: 'Complete your personal profile',
      description:
        'Add your height, weight, allergies, study subjects, and schedule so recommendations match your real targets.',
      tone: 'brand',
      actionModule: 'profile',
      actionLabel: 'Open Profile',
    });
  }

  const missed = findMissedRoutines(
    snapshot.routineItems,
    snapshot.routineCompletions,
    snapshot.routineReschedules
  );
  if (missed.length > 0) {
    recs.push({
      id: 'rec-missed',
      title: `${missed.length} missed ${missed.length === 1 ? 'activity' : 'activities'} to reschedule`,
      description: `Latest missed: "${missed[0].routine.title}" from ${missed[0].missedDate}. Move it to an open slot today.`,
      tone: 'amber',
      actionModule: 'routine',
      actionLabel: 'Reschedule',
    });
  }

  const report7 = buildAnalyticsReport(snapshot, 7, todayKey);
  const todayPoint = report7.dailySeries[report7.dailySeries.length - 1];
  const studyTarget = snapshot.profile.dailyStudyHours;
  if (studyTarget && todayPoint.studyHours < studyTarget) {
    const remaining = Math.round((studyTarget - todayPoint.studyHours) * 10) / 10;
    recs.push({
      id: 'rec-study',
      title: `${remaining}h remaining toward today’s study target`,
      description: `You have logged ${todayPoint.studyHours}h of your ${studyTarget}h goal today. Run a Pomodoro or focus block.`,
      tone: 'brand',
      actionModule: 'study',
      actionLabel: 'Start Timer',
    });
  }

  const urgentExams = snapshot.studyPortal.exams.filter(
    (e) => !e.completed && e.date >= todayKey && e.date <= addDays(todayKey, 3)
  );
  const urgentAssignments = snapshot.studyPortal.assignments.filter(
    (a) => a.status !== 'completed' && a.dueDate >= todayKey && a.dueDate <= addDays(todayKey, 3)
  );
  if (urgentExams.length > 0 || urgentAssignments.length > 0) {
    const nextTitle = urgentExams[0]?.title ?? urgentAssignments[0]?.title ?? 'Upcoming deadline';
    recs.push({
      id: 'rec-deadline',
      title: 'Upcoming academic deadline within 3 days',
      description: `"${nextTitle}" is coming up soon. Schedule a focused revision block on your Calendar.`,
      tone: 'rose',
      actionModule: 'study',
      actionLabel: 'Review Deadlines',
    });
  }

  const targets = calculateNutritionTargets(snapshot.profile);
  const todayWater = snapshot.nutrition.waterIntakeMl[todayKey] ?? 0;
  if (todayWater < targets.waterTargetMl * 0.6) {
    recs.push({
      id: 'rec-water',
      title: 'Hydration behind daily target',
      description: `Logged ${(todayWater / 1000).toFixed(2)} L of ${(
        targets.waterTargetMl / 1000
      ).toFixed(1)} L today.`,
      tone: 'sky',
      actionModule: 'nutrition',
      actionLabel: 'Log Water',
    });
  }

  const todayWorkoutDone = snapshot.fitness.sessions.some((s) => s.date === todayKey);
  const plannedWorkout = getWorkoutTypeForDate(
    todayKey,
    snapshot.profile,
    snapshot.fitness.customDayTypes
  );
  if (!todayWorkoutDone && plannedWorkout !== 'recovery') {
    recs.push({
      id: 'rec-workout',
      title: `Today’s planned session: ${WORKOUT_TYPE_META[plannedWorkout].label}`,
      description: `${WORKOUT_TYPE_META[plannedWorkout].estimatedMinutes} min home session ready for your equipment.`,
      tone: 'emerald',
      actionModule: 'fitness',
      actionLabel: 'Open Fitness',
    });
  }

  if (!snapshot.wellness.sleepLogs[todayKey]) {
    recs.push({
      id: 'rec-sleep',
      title: 'Log last night’s sleep',
      description: 'Record your actual bedtime and wake time to keep your Sleep & Analytics reports accurate.',
      tone: 'sky',
      actionModule: 'sleep',
      actionLabel: 'Log Sleep',
    });
  }

  return recs.slice(0, 4);
}
