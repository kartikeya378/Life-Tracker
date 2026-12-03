import {
  AppDataSnapshot,
  AssistantActionPayload,
  ModuleId,
} from '@/types/domain';
import { addDays, formatTime12h, toDateKey } from '@/utils/date';
import {
  findMissedRoutines,
  getUnifiedBlocksForDate,
  minutesToTime,
  suggestNextFreeSlot,
  timeToMinutes,
} from '@/utils/schedule';
import {
  calculateNutritionTargets,
  computeDayNutritionTotals,
  getAllFoods,
  getDietLabel,
  isFoodAllowedForUser,
  resolveEffectiveDiet,
} from '@/features/nutrition/nutritionEngine';
import { MEAL_SLOT_META } from '@/features/nutrition/indianFoodLibrary';
import { WORKOUT_TYPE_META } from '@/features/fitness/exerciseLibrary';
import { getWorkoutTypeForDate } from '@/features/fitness/workoutEngine';
import { buildAnalyticsReport } from '@/features/analytics/analyticsEngine';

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

  // Missed routines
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

  // Study target gap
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

  // Upcoming assignments/exams within 3 days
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

  // Hydration check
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

  // Workout today check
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

  // Sleep log reminder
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

export interface LocalAssistantResponse {
  content: string;
  actions: AssistantActionPayload[];
}

export function buildCompactContextForAI(snapshot: AppDataSnapshot): Record<string, unknown> {
  const todayKey = toDateKey(new Date());
  const report = buildAnalyticsReport(snapshot, 7, todayKey);
  const targets = calculateNutritionTargets(snapshot.profile);
  const missed = findMissedRoutines(
    snapshot.routineItems,
    snapshot.routineCompletions,
    snapshot.routineReschedules
  );
  const todayBlocks = getUnifiedBlocksForDate(
    snapshot.routineItems,
    snapshot.routineCompletions,
    snapshot.routineReschedules,
    snapshot.calendarEvents,
    todayKey
  );

  return {
    today: todayKey,
    profile: {
      name: snapshot.profile.fullName || 'Unset',
      role: snapshot.profile.role || 'Unset',
      fitnessGoal: snapshot.profile.fitnessGoal || 'Unset',
      workoutExperience: snapshot.profile.workoutExperience || 'Unset',
      equipment: snapshot.profile.availableEquipment,
      diet: snapshot.profile.dietaryPreference || 'Unset',
      allergies: snapshot.profile.foodAllergies,
      wakeTime: snapshot.profile.wakeTime,
      sleepTime: snapshot.profile.sleepTime,
      workSchedule: snapshot.profile.collegeWorkSchedule,
      dailyStudyTargetHours: snapshot.profile.dailyStudyHours,
      subjects: snapshot.profile.subjects.map((s) => s.name),
    },
    weeklyMetrics: {
      routineCompletionPct: report.routineCompletionPct,
      routineStreakDays: report.routineStreak,
      totalStudyHours7d: report.totalStudyHours,
      workoutsCompleted7d: report.workoutsCompleted,
      avgCaloriesLogged7d: report.avgCaloriesLogged,
      calorieTarget: targets.caloriesTarget,
      avgWaterLiters7d: report.avgWaterLiters,
      sleepLoggedDays7d: report.sleepLoggedDays,
      avgSleepHours7d: report.avgSleepHours,
    },
    todayBlocks: todayBlocks.map((b) => ({
      title: b.title,
      time: `${b.startTime}-${b.endTime}`,
      category: b.category,
      completed: b.completed,
    })),
    missedRoutinesCount: missed.length,
    pendingDeadlines: [
      ...snapshot.studyPortal.assignments
        .filter((a) => a.status !== 'completed')
        .map((a) => ({ title: a.title, due: a.dueDate })),
      ...snapshot.studyPortal.exams
        .filter((e) => !e.completed)
        .map((e) => ({ title: e.title, due: e.date })),
    ].slice(0, 6),
  };
}

export function runLocalAssistantQuery(
  rawPrompt: string,
  snapshot: AppDataSnapshot
): LocalAssistantResponse {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();
  const todayKey = toDateKey(new Date());
  const now = new Date();
  const minNowTime = minutesToTime(
    Math.max(timeToMinutes(snapshot.profile.wakeTime || '07:00'), now.getHours() * 60 + 15)
  );
  const sleepLimit = snapshot.profile.sleepTime || '22:30';
  const todayBlocks = getUnifiedBlocksForDate(
    snapshot.routineItems,
    snapshot.routineCompletions,
    snapshot.routineReschedules,
    snapshot.calendarEvents,
    todayKey
  );

  // 1. RESCHEDULE MISSED ACTIVITIES
  if (lower.includes('reschedule') || lower.includes('missed')) {
    const missed = findMissedRoutines(
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules
    );
    if (missed.length === 0) {
      return {
        content:
          'You have **0 missed routine activities** over the past 7 days. Every scheduled habit is either completed or upcoming.',
        actions: [{ type: 'navigate', label: 'View Routine Tracker', module: 'routine' }],
      };
    }

    const simulatedBlocks = [...todayBlocks];
    const proposed: {
      routineItemId: string;
      fromDate: string;
      toDate: string;
      startTime: string;
      endTime: string;
      title: string;
    }[] = [];

    for (const entry of missed.slice(0, 4)) {
      const dur = Math.max(
        15,
        timeToMinutes(entry.endTime) - timeToMinutes(entry.startTime)
      );
      const slot = suggestNextFreeSlot(simulatedBlocks, dur, minNowTime, sleepLimit);
      const targetDate = slot ? todayKey : addDays(todayKey, 1);
      const chosenSlot = slot ?? { startTime: entry.startTime, endTime: entry.endTime };
      proposed.push({
        routineItemId: entry.routine.id,
        fromDate: entry.missedDate,
        toDate: targetDate,
        startTime: chosenSlot.startTime,
        endTime: chosenSlot.endTime,
        title: entry.routine.title,
      });
      if (targetDate === todayKey) {
        simulatedBlocks.push({
          id: `sim-${entry.routine.id}`,
          source: 'routine',
          title: entry.routine.title,
          date: todayKey,
          startTime: chosenSlot.startTime,
          endTime: chosenSlot.endTime,
          category: entry.routine.category,
          completed: false,
          reminderMinutesBefore: null,
        });
      }
    }

    return {
      content: [
        `I found **${missed.length} missed ${missed.length === 1 ? 'activity' : 'activities'}**. Here is a conflict-free reschedule plan:`,
        ...proposed.map(
          (p) =>
            `- **${p.title}** (missed ${p.fromDate}) → **${p.toDate === todayKey ? 'Today' : p.toDate}** at ${formatTime12h(p.startTime)}–${formatTime12h(p.endTime)}`
        ),
      ].join('\n'),
      actions: [
        {
          type: 'reschedule_missed',
          label: `Reschedule ${proposed.length} ${proposed.length === 1 ? 'Activity' : 'Activities'}`,
          reschedules: proposed.map(({ title: _t, ...rest }) => rest),
        },
      ],
    };
  }

  // 2. PLAN MY DAY
  if (lower.includes('plan my day') || lower.includes('daily plan') || lower.includes('schedule today')) {
    const simulated = [...todayBlocks];
    const proposedBlocks: {
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      category: 'study' | 'fitness' | 'personal';
      notes: string;
    }[] = [];

    // Check study gap
    const studyTargetMins = Math.round((snapshot.profile.dailyStudyHours ?? 2) * 60);
    const doneStudyMins = todayBlocks
      .filter((b) => b.category === 'study' && b.completed)
      .reduce((s, b) => s + (timeToMinutes(b.endTime) - timeToMinutes(b.startTime)), 0);
    const plannedStudyMins = todayBlocks
      .filter((b) => b.category === 'study')
      .reduce((s, b) => s + (timeToMinutes(b.endTime) - timeToMinutes(b.startTime)), 0);

    if (plannedStudyMins < studyTargetMins) {
      const slot = suggestNextFreeSlot(simulated, 60, minNowTime, sleepLimit);
      if (slot) {
        const subjectName = snapshot.studyPortal.courses[0]?.name ?? 'Core Study';
        proposedBlocks.push({
          title: `Deep Study: ${subjectName}`,
          date: todayKey,
          startTime: slot.startTime,
          endTime: slot.endTime,
          category: 'study',
          notes: 'Generated by LifeTrack AI to meet daily study target.',
        });
        simulated.push({
          id: 'sim-study',
          source: 'event',
          title: `Deep Study: ${subjectName}`,
          date: todayKey,
          startTime: slot.startTime,
          endTime: slot.endTime,
          category: 'study',
          completed: false,
          reminderMinutesBefore: 10,
        });
      }
    }

    // Check workout
    const todayWorkoutDone = snapshot.fitness.sessions.some((s) => s.date === todayKey);
    const hasFitnessEvent = todayBlocks.some((b) => b.category === 'fitness');
    if (!todayWorkoutDone && !hasFitnessEvent) {
      const wkType = getWorkoutTypeForDate(
        todayKey,
        snapshot.profile,
        snapshot.fitness.customDayTypes
      );
      const meta = WORKOUT_TYPE_META[wkType];
      const slot = suggestNextFreeSlot(
        simulated,
        meta.estimatedMinutes,
        snapshot.fitness.preferredWorkoutTime || minNowTime,
        sleepLimit
      );
      if (slot) {
        proposedBlocks.push({
          title: meta.label,
          date: todayKey,
          startTime: slot.startTime,
          endTime: slot.endTime,
          category: 'fitness',
          notes: meta.description,
        });
      }
    }

    const existingSummary =
      todayBlocks.length > 0
        ? `You currently have **${todayBlocks.length} blocks** scheduled today (${todayBlocks.filter((b) => b.completed).length} completed, ${Math.round(doneStudyMins / 60 * 10) / 10}h study completed).`
        : 'Your calendar has **no blocks scheduled yet** for today.';

    if (proposedBlocks.length === 0) {
      return {
        content: `${existingSummary}\n\nYour study and workout slots are already covered for today! Focus on completing your remaining scheduled blocks and staying hydrated.`,
        actions: [{ type: 'navigate', label: 'Open Today’s Calendar', module: 'calendar' }],
      };
    }

    return {
      content: [
        existingSummary,
        '',
        '**Recommended additions in your open slots:**',
        ...proposedBlocks.map(
          (b) => `- **${b.title}** — ${formatTime12h(b.startTime)} to ${formatTime12h(b.endTime)}`
        ),
      ].join('\n'),
      actions: [
        {
          type: 'add_calendar_blocks',
          label: `Add ${proposedBlocks.length} ${proposedBlocks.length === 1 ? 'Block' : 'Blocks'} to Calendar`,
          blocks: proposedBlocks,
        },
      ],
    };
  }

  // 3. GENERATE STUDY SCHEDULE
  if (lower.includes('study schedule') || lower.includes('study plan') || lower.includes('exam')) {
    const courses = snapshot.studyPortal.courses;
    const targetHours = snapshot.profile.dailyStudyHours ?? 2;
    const blocks: {
      title: string;
      date: string;
      startTime: string;
      endTime: string;
      category: 'study';
      notes: string;
    }[] = [];

    for (let d = 0; d < 3; d++) {
      const dateKey = addDays(todayKey, d);
      const dayBlocks = getUnifiedBlocksForDate(
        snapshot.routineItems,
        snapshot.routineCompletions,
        snapshot.routineReschedules,
        snapshot.calendarEvents,
        dateKey
      );
      const startFrom = d === 0 ? minNowTime : snapshot.profile.wakeTime || '08:00';
      const slot = suggestNextFreeSlot(dayBlocks, 60, startFrom, sleepLimit);
      if (slot) {
        const course = courses.length > 0 ? courses[d % courses.length] : null;
        blocks.push({
          title: course ? `Study: ${course.name}` : 'Focused Study Session',
          date: dateKey,
          startTime: slot.startTime,
          endTime: slot.endTime,
          category: 'study',
          notes: course?.learningGoal || `Daily target: ${targetHours}h/day`,
        });
      }
    }

    return {
      content: [
        `Based on your **${targetHours}h/day study target** and **${courses.length} tracked ${courses.length === 1 ? 'subject' : 'subjects'}**, here is a conflict-free 3-day study schedule:`,
        ...blocks.map(
          (b) =>
            `- **${b.date}**: ${b.title} (${formatTime12h(b.startTime)}–${formatTime12h(b.endTime)})`
        ),
      ].join('\n'),
      actions:
        blocks.length > 0
          ? [
              {
                type: 'add_calendar_blocks',
                label: 'Schedule 3-Day Study Blocks',
                blocks,
              },
            ]
          : [{ type: 'navigate', label: 'Open Study Portal', module: 'study' }],
    };
  }

  // 4. SUGGEST MEALS
  if (lower.includes('meal') || lower.includes('diet') || lower.includes('food') || lower.includes('eat') || lower.includes('nutrition')) {
    const diet = resolveEffectiveDiet(snapshot.profile, snapshot.nutrition.dietOverride);
    const allFoods = getAllFoods(snapshot.nutrition.customFoods);
    const targets = calculateNutritionTargets(snapshot.profile);
    const totals = computeDayNutritionTotals(snapshot.nutrition.dayPlans[todayKey], allFoods);
    const remainingCal = Math.max(0, targets.caloriesTarget - totals.loggedCalories);
    const remainingProt = Math.max(0, targets.proteinTargetG - totals.loggedProteinG);

    const safe = allFoods.filter((f) =>
      isFoodAllowedForUser(f, diet, snapshot.profile.foodAllergies)
    );
    const highProteinPicks = [...safe]
      .sort((a, b) => b.proteinG - a.proteinG)
      .slice(0, 4);

    return {
      content: [
        `**Nutrition Snapshot (${getDietLabel(diet)}):**`,
        `- Logged today: **${totals.loggedCalories} / ${targets.caloriesTarget} kcal** and **${totals.loggedProteinG} / ${targets.proteinTargetG}g protein**`,
        `- Remaining today: **${remainingCal} kcal**, **${remainingProt}g protein**`,
        snapshot.profile.foodAllergies.length > 0
          ? `- Strictly excluding: ${snapshot.profile.foodAllergies.join(', ')}`
          : '- Allergies: None listed',
        '',
        '**Top Allergy-Safe Indian High-Protein Picks:**',
        ...highProteinPicks.map(
          (f) =>
            `- **${f.name}** (${MEAL_SLOT_META[f.slots[0]]?.label ?? 'Meal'}) — ${f.calories} kcal, ${f.proteinG}g protein`
        ),
      ].join('\n'),
      actions: [{ type: 'navigate', label: 'Open Diet & Meal Planner', module: 'nutrition' }],
    };
  }

  // 5. RECOMMEND WORKOUT
  if (lower.includes('workout') || lower.includes('exercise') || lower.includes('fitness') || lower.includes('train')) {
    const wkType = getWorkoutTypeForDate(
      todayKey,
      snapshot.profile,
      snapshot.fitness.customDayTypes
    );
    const meta = WORKOUT_TYPE_META[wkType];
    const recentCount = buildAnalyticsReport(snapshot, 7, todayKey).workoutsCompleted;

    return {
      content: [
        `**Workout Recommendation for Today:**`,
        `- Session: **${meta.label}** (~${meta.estimatedMinutes} min)`,
        `- Tailored to: **${snapshot.profile.fitnessGoal || 'General Wellness'}** (${snapshot.profile.workoutExperience || 'Beginner'})`,
        `- Equipment: ${snapshot.profile.availableEquipment.length > 0 ? snapshot.profile.availableEquipment.join(', ') : 'Bodyweight Only'}`,
        `- Completed in last 7 days: **${recentCount} ${recentCount === 1 ? 'workout' : 'workouts'}**`,
      ].join('\n'),
      actions: [
        {
          type: 'start_workout',
          label: `Start ${meta.shortLabel} Now`,
          date: todayKey,
          workoutType: wkType,
        },
      ],
    };
  }

  // 6. BREAK LARGE GOALS INTO SMALLER TASKS
  if (
    lower.includes('break') ||
    lower.includes('goal') ||
    lower.includes('steps') ||
    lower.includes('subtask') ||
    lower.includes('smaller')
  ) {
    const cleanedGoal = prompt
      .replace(/break\s*(down)?/gi, '')
      .replace(/into\s*smaller\s*(tasks|steps)/gi, '')
      .replace(/my\s*goal/gi, '')
      .trim();
    const topicLabel = cleanedGoal.length > 4 ? cleanedGoal : snapshot.profile.primaryGoals[0] || 'Core Goal';

    const tasks = [
      {
        title: `${topicLabel}: 25-min baseline scope & checklist`,
        block: 'morning' as const,
        category: 'study' as const,
        scheduledTime: '08:30',
        endTime: '08:55',
        recurrence: 'once' as const,
      },
      {
        title: `${topicLabel}: Daily 45-min focused execution sprint`,
        block: 'deep_work' as const,
        category: 'study' as const,
        scheduledTime: '09:30',
        endTime: '10:15',
        recurrence: 'weekdays' as const,
      },
      {
        title: `${topicLabel}: Weekly progress review & adjustment`,
        block: 'evening' as const,
        category: 'personal' as const,
        scheduledTime: '20:30',
        endTime: '20:50',
        recurrence: 'weekends' as const,
      },
    ];

    return {
      content: [
        `Here is a practical breakdown for **"${topicLabel}"**:`,
        `1. **Define Scope (25 min one-time)** — List exact deliverables and milestones.`,
        `2. **Daily Execution Sprint (45 min weekdays)** — Protect uninterrupted deep work.`,
        `3. **Weekly Review (20 min weekends)** — Audit progress and clear blockers.`,
        '',
        'You can add these directly into your Daily Routine Tracker below.',
      ].join('\n'),
      actions: [
        {
          type: 'add_routine_tasks',
          label: 'Add 3 Action Tasks to Routine',
          tasks,
        },
      ],
    };
  }

  // 7. ANALYZE MY PROGRESS (Default / Explicit)
  const report = buildAnalyticsReport(snapshot, 7, todayKey);
  return {
    content: [
      `**7-Day Real Progress Analysis (${report.startDate} → ${report.endDate}):**`,
      `- **Daily Routine**: ${report.routineCompletionPct}% completion (${report.routineDoneTotal}/${report.routineScheduledTotal}), **${report.routineStreak}-day streak**`,
      `- **Study Hours**: **${report.totalStudyHours}h total** (avg ${report.avgDailyStudyHours}h/day${snapshot.profile.dailyStudyHours ? ` vs ${snapshot.profile.dailyStudyHours}h target` : ''})`,
      `- **Fitness**: **${report.workoutsCompleted} workouts** (${report.workoutMinutes} min), ${report.personalRecords.length} exercises with PRs`,
      `- **Nutrition & Water**: ${report.nutritionLoggedDays}/7 days meals logged (avg ${report.avgCaloriesLogged} kcal, ${report.avgProteinLoggedG}g protein) • Water avg **${report.avgWaterLiters} L/day**`,
      `- **Sleep**: ${report.sleepLoggedDays}/7 nights logged${report.sleepLoggedDays > 0 ? ` (avg **${report.avgSleepHours}h/night**)` : ''}`,
    ].join('\n'),
    actions: [{ type: 'navigate', label: 'Open Full Analytics', module: 'analytics' }],
  };
}
