import {
  ActiveWorkoutDraft,
  ExerciseDefinition,
  UserProfile,
  WorkoutExerciseLog,
  WorkoutSessionLog,
  WorkoutType,
} from '@/types/domain';
import { getWeekdayShort } from '@/utils/schedule';
import { EXERCISE_LIBRARY, WORKOUT_TYPE_META } from './exerciseLibrary';

export function isExerciseCompatible(
  exercise: ExerciseDefinition,
  availableEquipment: string[]
): boolean {
  if (exercise.equipmentRequired.includes('Bodyweight Only')) return true;
  if (availableEquipment.includes('Gym Access')) return true;
  const userEqLower = availableEquipment.map((e) => e.toLowerCase());
  return exercise.equipmentRequired.some((req) => userEqLower.includes(req.toLowerCase()));
}

export interface WeeklySplitDay {
  day: string; // 'Mon'..'Sun'
  workoutType: WorkoutType;
}

const GOAL_SPLITS: Record<string, Record<string, WorkoutType>> = {
  muscle_intermediate: {
    Mon: 'push',
    Tue: 'pull',
    Wed: 'legs',
    Thu: 'recovery',
    Fri: 'push',
    Sat: 'core',
    Sun: 'mobility',
  },
  fat_loss: {
    Mon: 'full_body',
    Tue: 'cardio',
    Wed: 'core',
    Thu: 'full_body',
    Fri: 'cardio',
    Sat: 'mobility',
    Sun: 'recovery',
  },
  endurance: {
    Mon: 'cardio',
    Tue: 'full_body',
    Wed: 'mobility',
    Thu: 'cardio',
    Fri: 'legs',
    Sat: 'core',
    Sun: 'recovery',
  },
  mobility: {
    Mon: 'mobility',
    Tue: 'full_body',
    Wed: 'core',
    Thu: 'mobility',
    Fri: 'cardio',
    Sat: 'mobility',
    Sun: 'recovery',
  },
  balanced: {
    Mon: 'full_body',
    Tue: 'core',
    Wed: 'cardio',
    Thu: 'recovery',
    Fri: 'push',
    Sat: 'legs',
    Sun: 'mobility',
  },
};

export function getWeeklySplitForProfile(
  profile: UserProfile,
  customDayTypes: Record<string, WorkoutType> = {}
): WeeklySplitDay[] {
  const exp = profile.workoutExperience;
  let templateKey = 'balanced';

  if (
    (profile.fitnessGoal === 'Build Muscle' ||
      profile.fitnessGoal === 'Strength & Conditioning') &&
    (exp === 'Intermediate' || exp === 'Advanced')
  ) {
    templateKey = 'muscle_intermediate';
  } else if (profile.fitnessGoal === 'Lose Fat') {
    templateKey = 'fat_loss';
  } else if (profile.fitnessGoal === 'Improve Endurance') {
    templateKey = 'endurance';
  } else if (profile.fitnessGoal === 'Flexibility & Mobility') {
    templateKey = 'mobility';
  }

  const base = GOAL_SPLITS[templateKey];
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return days.map((day) => ({
    day,
    workoutType: customDayTypes[day] ?? base[day] ?? 'full_body',
  }));
}

export function getWorkoutTypeForDate(
  dateKey: string,
  profile: UserProfile,
  customDayTypes: Record<string, WorkoutType> = {}
): WorkoutType {
  if (customDayTypes[dateKey]) return customDayTypes[dateKey];
  const dayShort = getWeekdayShort(dateKey);
  const split = getWeeklySplitForProfile(profile, customDayTypes);
  return split.find((s) => s.day === dayShort)?.workoutType ?? 'full_body';
}

export function getCompatibleExercisesForType(
  workoutType: WorkoutType,
  profile: UserProfile
): ExerciseDefinition[] {
  const compatible = EXERCISE_LIBRARY.filter(
    (ex) =>
      ex.categories.includes(workoutType) &&
      isExerciseCompatible(ex, profile.availableEquipment)
  );
  // Prioritize equipment-specific exercises slightly above bodyweight-only when user owns equipment,
  // while keeping great bodyweight compounds too
  return compatible.sort((a, b) => {
    const aUsesEq = a.equipmentRequired.includes('Bodyweight Only') ? 0 : 1;
    const bUsesEq = b.equipmentRequired.includes('Bodyweight Only') ? 0 : 1;
    return bUsesEq - aUsesEq;
  });
}

function parseTargetRepsNumber(repLabel: string): number {
  const match = repLabel.match(/\d+/);
  return match ? Number(match[0]) : 10;
}

export function buildWorkoutExerciseLogs(
  workoutType: WorkoutType,
  profile: UserProfile
): WorkoutExerciseLog[] {
  const pool = getCompatibleExercisesForType(workoutType, profile);
  const maxCount = workoutType === 'recovery' ? 3 : workoutType === 'mobility' ? 4 : 5;
  const selected = pool.slice(0, maxCount);

  const setCountAdjustment =
    profile.workoutExperience === 'Advanced'
      ? 1
      : profile.workoutExperience === 'Beginner'
      ? -0
      : 0;

  return selected.map((ex, idx) => {
    const setsCount = Math.max(1, ex.defaultSets + (workoutType === 'recovery' ? 0 : setCountAdjustment));
    const numericReps = parseTargetRepsNumber(ex.defaultReps);

    return {
      id: `wex-${Date.now().toString(36)}-${idx}`,
      exerciseId: ex.id,
      exerciseName: ex.name,
      targetMuscles: ex.targetMuscles,
      restSeconds: ex.defaultRestSeconds,
      sets: Array.from({ length: setsCount }, (_, sIdx) => ({
        setNumber: sIdx + 1,
        targetReps: ex.defaultReps,
        actualReps: numericReps,
        weightKg: 0,
        completed: false,
      })),
    };
  });
}

export function createWorkoutDraft(
  dateKey: string,
  workoutType: WorkoutType,
  profile: UserProfile
): ActiveWorkoutDraft {
  return {
    id: `draft-${Date.now().toString(36)}`,
    date: dateKey,
    workoutType,
    title: WORKOUT_TYPE_META[workoutType].label,
    warmupDoneIds: [],
    cooldownDoneIds: [],
    exercises: buildWorkoutExerciseLogs(workoutType, profile),
    elapsedSeconds: 0,
    isPaused: false,
    startedAt: new Date().toISOString(),
  };
}

export interface ExercisePersonalRecord {
  exerciseId: string;
  exerciseName: string;
  maxWeightKg: number;
  maxReps: number;
  bestSetVolume: number; // weight * reps (or reps if bodyweight)
  totalCompletedSets: number;
  lastDate: string;
  history: { date: string; maxWeightKg: number; maxReps: number; volumeKg: number }[];
}

export function computeExercisePersonalRecords(
  sessions: WorkoutSessionLog[]
): ExercisePersonalRecord[] {
  const map = new Map<string, ExercisePersonalRecord>();
  const chronological = [...sessions].sort((a, b) => a.date.localeCompare(b.date));

  for (const session of chronological) {
    for (const ex of session.exercises) {
      const doneSets = ex.sets.filter((s) => s.completed);
      if (doneSets.length === 0) continue;

      let sessionMaxWeight = 0;
      let sessionMaxReps = 0;
      let sessionVolume = 0;

      for (const s of doneSets) {
        sessionMaxWeight = Math.max(sessionMaxWeight, s.weightKg);
        sessionMaxReps = Math.max(sessionMaxReps, s.actualReps);
        sessionVolume += Math.max(0, s.weightKg) * Math.max(0, s.actualReps);
      }

      const existing = map.get(ex.exerciseId);
      if (!existing) {
        map.set(ex.exerciseId, {
          exerciseId: ex.exerciseId,
          exerciseName: ex.exerciseName,
          maxWeightKg: sessionMaxWeight,
          maxReps: sessionMaxReps,
          bestSetVolume: Math.max(
            ...doneSets.map((s) => (s.weightKg > 0 ? s.weightKg * s.actualReps : s.actualReps))
          ),
          totalCompletedSets: doneSets.length,
          lastDate: session.date,
          history: [
            {
              date: session.date,
              maxWeightKg: sessionMaxWeight,
              maxReps: sessionMaxReps,
              volumeKg: sessionVolume,
            },
          ],
        });
      } else {
        existing.maxWeightKg = Math.max(existing.maxWeightKg, sessionMaxWeight);
        existing.maxReps = Math.max(existing.maxReps, sessionMaxReps);
        existing.bestSetVolume = Math.max(
          existing.bestSetVolume,
          ...doneSets.map((s) => (s.weightKg > 0 ? s.weightKg * s.actualReps : s.actualReps))
        );
        existing.totalCompletedSets += doneSets.length;
        existing.lastDate = session.date;
        existing.history.push({
          date: session.date,
          maxWeightKg: sessionMaxWeight,
          maxReps: sessionMaxReps,
          volumeKg: sessionVolume,
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.totalCompletedSets - a.totalCompletedSets);
}
