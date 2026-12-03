import {
  AppDataSnapshot,
  FitnessState,
  NutritionState,
  StudyPortalState,
  UserProfile,
  WellnessState,
} from '@/types/domain';

export function createEmptyProfile(): UserProfile {
  return {
    id: 'local-user',
    fullName: '',
    role: '',
    age: null,
    heightCm: null,
    weightKg: null,
    fitnessGoal: '',
    workoutExperience: '',
    availableEquipment: [],
    dietaryPreference: '',
    foodAllergies: [],
    wakeTime: '07:00',
    sleepTime: '23:00',
    collegeWorkSchedule: {
      type: '',
      startTime: '09:00',
      endTime: '17:00',
      days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      notes: '',
    },
    dailyStudyHours: null,
    dailyFocusHours: 4,
    subjects: [],
    primaryGoals: [],
    onboardingCompleted: false,
    themePreference: 'system',
    updatedAt: new Date().toISOString(),
  };
}

export function createEmptyStudyPortal(): StudyPortalState {
  return {
    courses: [],
    sessions: [],
    assignments: [],
    exams: [],
    revisions: [],
    skills: [],
  };
}

export function createEmptyNutritionState(): NutritionState {
  return {
    dietOverride: '',
    dayPlans: {},
    waterIntakeMl: {},
    customFoods: [],
    favoriteFoodIds: [],
    checkedGroceryItems: [],
    customGroceryItems: [],
  };
}

export function createEmptyFitnessState(): FitnessState {
  return {
    preferredWorkoutTime: '18:00',
    customDayTypes: {},
    activeDraft: null,
    sessions: [],
  };
}

export function createEmptyWellnessState(): WellnessState {
  return {
    sleepLogs: {},
  };
}

export function createInitialSnapshot(): AppDataSnapshot {
  return {
    version: 7,
    profile: createEmptyProfile(),
    routineItems: [],
    routineCompletions: {},
    routineReschedules: [],
    calendarEvents: [],
    studyPortal: createEmptyStudyPortal(),
    nutrition: createEmptyNutritionState(),
    fitness: createEmptyFitnessState(),
    wellness: createEmptyWellnessState(),
    assistantMessages: [],
  };
}
