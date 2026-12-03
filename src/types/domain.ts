export type ThemeMode = 'light' | 'dark' | 'system';

export type ModuleId =
  | 'overview'
  | 'routine'
  | 'calendar'
  | 'profile'
  | 'study'
  | 'fitness'
  | 'nutrition'
  | 'sleep'
  | 'analytics'
  | 'assistant';

export type RoutineBlock = 'morning' | 'deep_work' | 'health' | 'evening';

export type RecurrencePattern = 'daily' | 'weekdays' | 'weekends' | 'custom' | 'once';

export type EventCategory =
  | 'study'
  | 'fitness'
  | 'nutrition'
  | 'personal'
  | 'deadline'
  | 'routine'
  | 'wellness';

export type GoalFocus =
  | 'Routine Mastery'
  | 'Academic Excellence'
  | 'Fitness & Strength'
  | 'Clean Nutrition'
  | 'Sleep & Recovery'
  | 'Deep Focus';

export type FitnessGoal =
  | 'Lose Fat'
  | 'Build Muscle'
  | 'Strength & Conditioning'
  | 'Improve Endurance'
  | 'Flexibility & Mobility'
  | 'General Wellness';

export type WorkoutExperience = 'Beginner' | 'Intermediate' | 'Advanced';

export type DietaryPreference =
  | 'Balanced / No Restriction'
  | 'Vegetarian'
  | 'Vegan'
  | 'Eggetarian'
  | 'Pescatarian'
  | 'High-Protein'
  | 'Keto / Low-Carb'
  | 'Mediterranean';

export type ScheduleType =
  | 'College / University'
  | 'Full-Time Work'
  | 'Part-Time / Shift'
  | 'Self-Paced / Flexible';

export interface StudySubject {
  id: string;
  name: string;
  learningGoal: string;
}

export interface CollegeWorkSchedule {
  type: ScheduleType | '';
  startTime: string;
  endTime: string;
  days: string[];
  notes: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  role: string;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  fitnessGoal: FitnessGoal | '';
  workoutExperience: WorkoutExperience | '';
  availableEquipment: string[];
  dietaryPreference: DietaryPreference | '';
  foodAllergies: string[];
  wakeTime: string;
  sleepTime: string;
  collegeWorkSchedule: CollegeWorkSchedule;
  dailyStudyHours: number | null;
  dailyFocusHours: number;
  subjects: StudySubject[];
  primaryGoals: GoalFocus[];
  onboardingCompleted: boolean;
  themePreference: ThemeMode;
  updatedAt: string;
}

export interface RoutineItem {
  id: string;
  title: string;
  block: RoutineBlock;
  category: EventCategory;
  scheduledTime: string;
  endTime: string;
  durationMinutes: number;
  recurrence: RecurrencePattern;
  recurrenceDays: string[];
  specificDate?: string;
  reminderMinutesBefore: number | null;
  isActive: boolean;
  createdAt: string;
}

export interface RoutineReschedule {
  id: string;
  routineItemId: string;
  fromDate: string;
  toDate: string;
  startTime: string;
  endTime: string;
  createdAt: string;
}

export type RoutineCompletionsMap = Record<string, string[]>;

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: EventCategory;
  notes: string;
  completed: boolean;
  completedAt?: string;
  reminderMinutesBefore: number | null;
  linkedRoutineId?: string;
  linkedMealId?: string;
  linkedWorkoutDate?: string;
  createdAt: string;
}

// --- Phase 4: Study & Academic Productivity Portal ---

export interface StudyTopic {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string;
}

export interface StudyChapter {
  id: string;
  title: string;
  topics: StudyTopic[];
}

export interface StudyCourse {
  id: string;
  name: string;
  code: string;
  color: string;
  learningGoal: string;
  targetHoursPerWeek: number;
  chapters: StudyChapter[];
  createdAt: string;
}

export interface StudySessionLog {
  id: string;
  courseId: string;
  courseName: string;
  chapterTitle?: string;
  topicTitle?: string;
  mode: 'focus' | 'pomodoro' | 'manual';
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  notes: string;
  createdAt: string;
}

export type AssignmentStatus = 'todo' | 'in_progress' | 'completed';
export type PriorityLevel = 'low' | 'medium' | 'high';

export interface StudyAssignment {
  id: string;
  title: string;
  courseId: string;
  dueDate: string;
  priority: PriorityLevel;
  status: AssignmentStatus;
  notes: string;
  linkedEventId?: string;
  createdAt: string;
}

export interface StudyExam {
  id: string;
  title: string;
  courseId: string;
  date: string;
  startTime: string;
  endTime: string;
  syllabusScope: string;
  completed: boolean;
  linkedEventId?: string;
  createdAt: string;
}

export interface RevisionSession {
  id: string;
  courseId: string;
  topicTitle: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  intervalLabel: string;
  completed: boolean;
  linkedEventId?: string;
  createdAt: string;
}

export interface SkillMilestone {
  id: string;
  title: string;
  completed: boolean;
}

export interface SkillTrackerItem {
  id: string;
  name: string;
  category: string;
  targetHours: number;
  loggedMinutes: number;
  milestones: SkillMilestone[];
  createdAt: string;
}

export interface StudyPortalState {
  courses: StudyCourse[];
  sessions: StudySessionLog[];
  assignments: StudyAssignment[];
  exams: StudyExam[];
  revisions: RevisionSession[];
  skills: SkillTrackerItem[];
}

// --- Phase 5: Personalized Diet and Nutrition Planner ---

export type DietCategory = 'vegetarian' | 'non_vegetarian' | 'eggetarian' | 'vegan';

export type MealSlot =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'evening_snack'
  | 'dinner';

export type GroceryCategory =
  | 'Produce & Herbs'
  | 'Grains & Pulses'
  | 'Protein & Eggs'
  | 'Dairy & Alternatives'
  | 'Nuts, Seeds & Pantry';

export interface FoodIngredient {
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
}

export interface FoodItem {
  id: string;
  name: string;
  dietTypes: DietCategory[];
  slots: MealSlot[];
  portionLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  fiberG: number;
  allergens: string[];
  ingredients: FoodIngredient[];
  isCustom?: boolean;
}

export interface PlannedMealEntry {
  id: string;
  slot: MealSlot;
  foodId: string;
  portionMultiplier: number;
  logged: boolean;
  loggedAt?: string;
  linkedEventId?: string;
}

export interface NutritionDayPlan {
  date: string;
  meals: PlannedMealEntry[];
}

export interface NutritionState {
  dietOverride: DietCategory | '';
  dayPlans: Record<string, NutritionDayPlan>;
  waterIntakeMl: Record<string, number>;
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  checkedGroceryItems: string[];
  customGroceryItems: string[];
}

// --- Phase 6: Home Workout and Fitness Tracker ---

export type WorkoutType =
  | 'full_body'
  | 'push'
  | 'pull'
  | 'legs'
  | 'core'
  | 'mobility'
  | 'cardio'
  | 'recovery';

export interface ExerciseDefinition {
  id: string;
  name: string;
  categories: WorkoutType[];
  targetMuscles: string[];
  equipmentRequired: string[];
  difficulty: WorkoutExperience;
  instructions: string[];
  defaultSets: number;
  defaultReps: string;
  defaultRestSeconds: number;
  isTimed?: boolean;
}

export interface RoutineStepItem {
  id: string;
  name: string;
  durationText: string;
  instruction: string;
}

export interface LoggedExerciseSet {
  setNumber: number;
  targetReps: string;
  actualReps: number;
  weightKg: number;
  completed: boolean;
}

export interface WorkoutExerciseLog {
  id: string;
  exerciseId: string;
  exerciseName: string;
  targetMuscles: string[];
  restSeconds: number;
  sets: LoggedExerciseSet[];
}

export interface ActiveWorkoutDraft {
  id: string;
  date: string;
  workoutType: WorkoutType;
  title: string;
  warmupDoneIds: string[];
  cooldownDoneIds: string[];
  exercises: WorkoutExerciseLog[];
  elapsedSeconds: number;
  isPaused: boolean;
  startedAt: string;
}

export interface WorkoutSessionLog {
  id: string;
  date: string;
  workoutType: WorkoutType;
  title: string;
  durationMinutes: number;
  exercises: WorkoutExerciseLog[];
  warmupCompleted: boolean;
  cooldownCompleted: boolean;
  totalSetsCompleted: number;
  totalRepsCompleted: number;
  totalVolumeKg: number;
  notes: string;
  linkedEventId?: string;
  createdAt: string;
}

export interface FitnessState {
  preferredWorkoutTime: string;
  customDayTypes: Record<string, WorkoutType>;
  activeDraft: ActiveWorkoutDraft | null;
  sessions: WorkoutSessionLog[];
}

// --- Phase 7: Sleep, Analytics & AI Assistant ---

export interface SleepLogEntry {
  date: string; // YYYY-MM-DD (morning wake date)
  bedTime: string; // HH:MM
  wakeTime: string; // HH:MM
  durationHours: number;
  quality: 1 | 2 | 3 | 4 | 5;
  notes: string;
  updatedAt: string;
}

export interface WellnessState {
  sleepLogs: Record<string, SleepLogEntry>; // dateKey -> log
}

export type AssistantActionPayload =
  | {
      type: 'add_calendar_blocks';
      label: string;
      blocks: {
        title: string;
        date: string;
        startTime: string;
        endTime: string;
        category: EventCategory;
        notes: string;
      }[];
    }
  | {
      type: 'reschedule_missed';
      label: string;
      reschedules: {
        routineItemId: string;
        fromDate: string;
        toDate: string;
        startTime: string;
        endTime: string;
      }[];
    }
  | {
      type: 'add_routine_tasks';
      label: string;
      tasks: {
        title: string;
        block: RoutineBlock;
        category: EventCategory;
        scheduledTime: string;
        endTime: string;
        recurrence: RecurrencePattern;
      }[];
    }
  | {
      type: 'start_workout';
      label: string;
      date: string;
      workoutType: WorkoutType;
    }
  | {
      type: 'navigate';
      label: string;
      module: ModuleId;
    };

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sourceMode?: 'local-engine' | 'cloud-proxy';
  actions?: AssistantActionPayload[];
  createdAt: string;
}

export interface AppDataSnapshot {
  version: number;
  profile: UserProfile;
  routineItems: RoutineItem[];
  routineCompletions: RoutineCompletionsMap;
  routineReschedules: RoutineReschedule[];
  calendarEvents: CalendarEvent[];
  studyPortal: StudyPortalState;
  nutrition: NutritionState;
  fitness: FitnessState;
  wellness: WellnessState;
  assistantMessages: AssistantMessage[];
}

export interface ModuleConfig {
  id: ModuleId;
  label: string;
  shortLabel: string;
  phase: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  status: 'active' | 'planned';
  section: 'core' | 'lifestyle' | 'intelligence';
  description: string;
  plannedHighlights?: string[];
}
