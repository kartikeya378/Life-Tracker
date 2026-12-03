import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActiveWorkoutDraft,
  AppDataSnapshot,
  AssignmentStatus,
  CalendarEvent,
  DietCategory,
  EventCategory,
  ExerciseDefinition,
  FitnessState,
  FoodItem,
  LoggedExerciseSet,
  MealSlot,
  ModuleId,
  NutritionDayPlan,
  NutritionState,
  PriorityLevel,
  RoutineItem,
  RoutineReschedule,
  SkillTrackerItem,
  SleepLogEntry,
  StudyAssignment,
  StudyCourse,
  StudyExam,
  StudyPortalState,
  StudySessionLog,
  ThemeMode,
  UserProfile,
  WorkoutSessionLog,
  WorkoutType,
} from '@/types/domain';
import {
  deleteCalendarEventFromSupabase,
  deleteRoutineItemFromSupabase,
  exportSnapshotJson,
  fetchFullWorkspaceFromSupabaseIfAuthenticated,
  getPendingCloudWriteCount,
  loadSnapshot,
  resetSnapshot,
  saveSnapshot,
  syncCalendarEventToSupabase,
  syncFitnessWorkspaceToSupabase,
  syncFullSnapshotToSupabase,
  syncNutritionWorkspaceToSupabase,
  syncProfileToSupabaseIfAuthenticated,
  syncRoutineCompletionToSupabase,
  syncRoutineItemToSupabase,
  syncRoutineRescheduleToSupabase,
  syncStudyWorkspaceToSupabase,
  syncWellnessWorkspaceToSupabase,
} from '@/services/storage/storageService';
import { supabase } from '@/services/storage/supabaseClient';
import {
  calculateRoutineStreak,
  calculateSleepDurationHours,
  getWeekDates,
  toDateKey,
} from '@/utils/date';
import {
  computeDurationMinutes,
  computeEndTime,
  findScheduleConflicts,
  getUnifiedBlocksForDate,
  suggestNextFreeSlot,
  timeToMinutes,
} from '@/utils/schedule';
import { MEAL_SLOT_META } from '@/features/nutrition/indianFoodLibrary';
import {
  generateDailyMealPlan,
  getAllFoods,
  resolveEffectiveDiet,
} from '@/features/nutrition/nutritionEngine';
import { WORKOUT_TYPE_META } from '@/features/fitness/exerciseLibrary';
import { createWorkoutDraft, getWorkoutTypeForDate } from '@/features/fitness/workoutEngine';

export type DatabaseSyncState = 'idle' | 'saving' | 'saved-local' | 'saved-cloud' | 'error';

export interface ActiveReminderAlert {
  key: string;
  title: string;
  category: EventCategory;
  startTime: string;
  source: 'routine' | 'event';
  minutesBefore: number;
}

export interface CategoryProgressSummary {
  category: EventCategory;
  totalCount: number;
  completedCount: number;
  totalMinutes: number;
  completedMinutes: number;
}

interface LifeTrackContextValue {
  snapshot: AppDataSnapshot;
  activeModule: ModuleId;
  setActiveModule: (module: ModuleId) => void;
  selectedDate: string;
  setSelectedDate: (dateKey: string) => void;
  resolvedTheme: 'light' | 'dark';
  themePreference: ThemeMode;
  setThemePreference: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  isOnboardingOpen: boolean;
  setIsOnboardingOpen: (open: boolean) => void;
  syncState: DatabaseSyncState;
  supabaseUserEmail: string | null;
  signInWithSupabase: (email: string, password: string) => Promise<string | null>;
  signUpWithSupabase: (
    email: string,
    password: string
  ) => Promise<{ error: string | null; notice?: string }>;
  signOutSupabase: () => Promise<void>;
  // Profile actions
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  completeOnboarding: (patch: Partial<UserProfile>) => Promise<void>;
  // Routine actions
  addRoutineItem: (
    item: Omit<RoutineItem, 'id' | 'createdAt' | 'isActive' | 'durationMinutes'>
  ) => void;
  updateRoutineItem: (id: string, patch: Partial<RoutineItem>) => void;
  deleteRoutineItem: (id: string) => void;
  toggleRoutineCompletion: (routineId: string, dateKey?: string) => void;
  rescheduleRoutineItem: (
    routineItemId: string,
    fromDate: string,
    toDate: string,
    startTime: string,
    endTime: string
  ) => void;
  // Calendar actions
  addCalendarEvent: (
    event: Omit<CalendarEvent, 'id' | 'createdAt' | 'completed' | 'completedAt'>
  ) => void;
  updateCalendarEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteCalendarEvent: (id: string) => void;
  toggleCalendarEventCompletion: (eventId: string) => void;
  // Study Portal actions
  addStudyCourse: (course: {
    name: string;
    code: string;
    color: string;
    learningGoal: string;
    targetHoursPerWeek: number;
  }) => void;
  updateStudyCourse: (id: string, patch: Partial<StudyCourse>) => void;
  deleteStudyCourse: (id: string) => void;
  addStudyChapter: (courseId: string, title: string) => void;
  deleteStudyChapter: (courseId: string, chapterId: string) => void;
  addStudyTopic: (courseId: string, chapterId: string, title: string) => void;
  toggleStudyTopic: (courseId: string, chapterId: string, topicId: string) => void;
  deleteStudyTopic: (courseId: string, chapterId: string, topicId: string) => void;
  logStudySession: (session: Omit<StudySessionLog, 'id' | 'createdAt'>) => void;
  deleteStudySession: (sessionId: string) => void;
  addAssignment: (input: {
    title: string;
    courseId: string;
    dueDate: string;
    priority: PriorityLevel;
    notes: string;
    addToCalendar: boolean;
  }) => void;
  updateAssignmentStatus: (id: string, status: AssignmentStatus) => void;
  deleteAssignment: (id: string) => void;
  addExam: (input: {
    title: string;
    courseId: string;
    date: string;
    startTime: string;
    endTime: string;
    syllabusScope: string;
    addToCalendar: boolean;
  }) => void;
  toggleExamCompleted: (id: string) => void;
  deleteExam: (id: string) => void;
  scheduleRevision: (input: {
    courseId: string;
    topicTitle: string;
    scheduledDate: string;
    startTime: string;
    endTime: string;
    intervalLabel: string;
  }) => void;
  toggleRevisionCompleted: (id: string) => void;
  deleteRevision: (id: string) => void;
  addSkill: (input: { name: string; category: string; targetHours: number }) => void;
  addSkillMilestone: (skillId: string, title: string) => void;
  toggleSkillMilestone: (skillId: string, milestoneId: string) => void;
  logSkillPracticeMinutes: (skillId: string, minutes: number) => void;
  deleteSkill: (skillId: string) => void;
  // Nutrition actions
  getEffectiveDayPlan: (dateKey?: string) => NutritionDayPlan;
  regenerateNutritionDayPlan: (dateKey: string, variantSeed: number) => void;
  replaceMealInPlan: (dateKey: string, mealId: string, newFoodId: string) => void;
  updateMealPortion: (dateKey: string, mealId: string, portionMultiplier: number) => void;
  toggleMealLogged: (dateKey: string, mealId: string) => void;
  logFoodToMealSlot: (
    dateKey: string,
    slot: MealSlot,
    foodId: string,
    portionMultiplier?: number
  ) => void;
  addCustomFood: (food: Omit<FoodItem, 'id' | 'isCustom'>) => FoodItem;
  deleteCustomFood: (foodId: string) => void;
  toggleFavoriteFood: (foodId: string) => void;
  setDietOverride: (diet: DietCategory | '') => void;
  addWaterIntake: (dateKey: string, deltaMl: number) => void;
  toggleGroceryChecked: (itemKey: string) => void;
  addCustomGroceryItem: (label: string) => void;
  removeCustomGroceryItem: (label: string) => void;
  clearCheckedGroceries: () => void;
  syncMealPlanToCalendar: (dateKey: string) => void;
  // Fitness actions
  setPreferredWorkoutTime: (hhmm: string) => void;
  setWorkoutDayType: (dayOrDateKey: string, workoutType: WorkoutType) => void;
  startWorkout: (dateKey: string, workoutType: WorkoutType) => void;
  toggleWorkoutPause: () => void;
  incrementWorkoutElapsed: (seconds: number) => void;
  discardWorkoutDraft: () => void;
  toggleWarmupStep: (stepId: string) => void;
  toggleCooldownStep: (stepId: string) => void;
  updateDraftExerciseSet: (
    exerciseLogId: string,
    setNumber: number,
    patch: Partial<LoggedExerciseSet>
  ) => void;
  addSetToDraftExercise: (exerciseLogId: string) => void;
  removeSetFromDraftExercise: (exerciseLogId: string, setNumber: number) => void;
  replaceDraftExercise: (exerciseLogId: string, newExercise: ExerciseDefinition) => void;
  completeAndSaveWorkout: (notes: string) => WorkoutSessionLog | null;
  deleteWorkoutSession: (sessionId: string) => void;
  syncWeeklyWorkoutsToCalendar: (anchorDateKey: string) => void;
  // Phase 7: Sleep actions
  logSleepEntry: (input: {
    date: string;
    bedTime: string;
    wakeTime: string;
    quality: 1 | 2 | 3 | 4 | 5;
    notes: string;
  }) => void;
  deleteSleepEntry: (dateKey: string) => void;
  // Reminders
  activeReminders: ActiveReminderAlert[];
  dismissReminder: (key: string) => void;
  notificationPermission: NotificationPermission | 'unsupported';
  requestNotificationPermission: () => Promise<void>;
  // Analytics / Connected Progress
  routineStreak: number;
  getStudyMinutesForDate: (dateKey?: string) => number;
  getCategoryProgressForDate: (dateKey?: string) => Record<EventCategory, CategoryProgressSummary>;
  exportData: () => void;
  resetAllData: () => void;
}

const LifeTrackContext = createContext<LifeTrackContextValue | null>(null);

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function getSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const FIRED_REMINDERS_STORAGE_KEY = 'lifetrack_fired_reminders_v1';
const DISMISSED_REMINDERS_STORAGE_KEY = 'lifetrack_dismissed_reminders_v1';

const VALID_MODULES = new Set<ModuleId>([
  'overview',
  'routine',
  'calendar',
  'profile',
  'study',
  'fitness',
  'nutrition',
  'sleep',
  'analytics',
]);

function loadTodayReminderKeys(storageKey: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    const todayPrefix = `${toDateKey(new Date())}::`;
    return new Set(
      parsed.filter((item): item is string => typeof item === 'string' && item.startsWith(todayPrefix))
    );
  } catch {
    return new Set();
  }
}

function saveTodayReminderKeys(storageKey: string, keys: Set<string>): void {
  if (typeof window === 'undefined') return;
  try {
    const todayPrefix = `${toDateKey(new Date())}::`;
    const pruned = Array.from(keys).filter((k) => k.startsWith(todayPrefix));
    window.localStorage.setItem(storageKey, JSON.stringify(pruned));
  } catch {
    // Ignore storage quota errors
  }
}

export const LifeTrackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<AppDataSnapshot>(() => loadSnapshot());
  const snapshotRef = useRef<AppDataSnapshot>(snapshot);
  snapshotRef.current = snapshot;

  const [activeModule, setActiveModuleState] = useState<ModuleId>('overview');
  const activeModuleRef = useRef<ModuleId>('overview');
  activeModuleRef.current = activeModule;

  const setActiveModule = useCallback((nextModule: ModuleId) => {
    if (nextModule === activeModuleRef.current) return;

    if (typeof window !== 'undefined') {
      const url = `${window.location.pathname}${window.location.search}`;
      if (nextModule === 'overview') {
        if (window.history.state?.module && window.history.state.module !== 'overview') {
          window.history.back();
          return;
        }
        window.history.replaceState({ module: 'overview' }, '', url);
      } else if (activeModuleRef.current === 'overview') {
        window.history.pushState({ module: nextModule }, '', url);
      } else {
        window.history.replaceState({ module: nextModule }, '', url);
      }
    }

    activeModuleRef.current = nextModule;
    setActiveModuleState(nextModule);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.pathname}${window.location.search}`;
    if (!window.history.state?.module) {
      window.history.replaceState({ module: activeModuleRef.current }, '', url);
    }

    const onPopState = (e: PopStateEvent) => {
      const stateMod = e.state?.module as ModuleId | undefined;
      const target: ModuleId =
        stateMod && VALID_MODULES.has(stateMod) ? stateMod : 'overview';
      activeModuleRef.current = target;
      setActiveModuleState(target);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey(new Date()));
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(() => getSystemTheme());
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(
    () => !loadSnapshot().profile.onboardingCompleted
  );
  const [syncState, setSyncState] = useState<DatabaseSyncState>('idle');
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [supabaseUserEmail, setSupabaseUserEmail] = useState<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);
  const hydratedUserIdRef = useRef<string | null>(null);
  const hydratingUserIdRef = useRef<string | null>(null);
  const hasLocalMutationRef = useRef<boolean>(false);

  const commitSnapshot = useCallback(
    (updater: (prev: AppDataSnapshot) => AppDataSnapshot): AppDataSnapshot => {
      hasLocalMutationRef.current = true;
      const next = updater(snapshotRef.current);
      snapshotRef.current = next;
      setSnapshot(next);
      return next;
    },
    []
  );

  const [dismissedReminderKeys, setDismissedReminderKeys] = useState<Set<string>>(() =>
    loadTodayReminderKeys(DISMISSED_REMINDERS_STORAGE_KEY)
  );
  const [firedBrowserReminderKeys, setFiredBrowserReminderKeys] = useState<Set<string>>(() =>
    loadTodayReminderKeys(FIRED_REMINDERS_STORAGE_KEY)
  );
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported'
  );

  useEffect(() => {
    if (activeUserIdRef.current !== supabaseUserId) return;
    if (supabaseUserId && snapshot.profile.id !== supabaseUserId) return;
    saveSnapshot(snapshot, supabaseUserId);
  }, [snapshot, supabaseUserId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const applyAuthenticatedUser = async (userId: string, email: string | null) => {
      setSupabaseUserEmail(email);

      // Avoid re-fetching and overwriting active user edits on TOKEN_REFRESHED / focus
      if (hydratedUserIdRef.current === userId || hydratingUserIdRef.current === userId) {
        return;
      }

      hydratingUserIdRef.current = userId;
      activeUserIdRef.current = userId;
      hasLocalMutationRef.current = false;
      setSupabaseUserId(userId);

      const localScoped = loadSnapshot(userId);
      const localWithId: AppDataSnapshot = {
        ...localScoped,
        profile: { ...localScoped.profile, id: userId },
      };
      snapshotRef.current = localWithId;
      setSnapshot(localWithId);
      setIsOnboardingOpen(!localWithId.profile.onboardingCompleted);

      const cloudData = await fetchFullWorkspaceFromSupabaseIfAuthenticated();
      if (hydratingUserIdRef.current === userId) {
        hydratingUserIdRef.current = null;
      }

      if (!active || activeUserIdRef.current !== userId) return;

      hydratedUserIdRef.current = userId;
      if (cloudData && !hasLocalMutationRef.current && getPendingCloudWriteCount() === 0) {
        const nextSnap: AppDataSnapshot = {
          ...(cloudData as AppDataSnapshot),
          profile: {
            ...(cloudData.profile ?? localWithId.profile),
            id: userId,
          },
        };
        snapshotRef.current = nextSnap;
        setSnapshot(nextSnap);
        setIsOnboardingOpen(!nextSnap.profile.onboardingCompleted);
      }
    };

    const resetToGuest = () => {
      activeUserIdRef.current = null;
      hydratedUserIdRef.current = null;
      hydratingUserIdRef.current = null;
      hasLocalMutationRef.current = false;
      setSupabaseUserId(null);
      setSupabaseUserEmail(null);
      const guestSnap = loadSnapshot(null);
      snapshotRef.current = guestSnap;
      setSnapshot(guestSnap);
      setIsOnboardingOpen(!guestSnap.profile.onboardingCompleted);
      setSyncState('idle');
    };

    const hydrate = async () => {
      const { data } = await supabase!.auth.getUser();
      if (!active) return;
      if (data.user) {
        await applyAuthenticatedUser(data.user.id, data.user.email ?? null);
      }
    };

    void hydrate();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!active) return;
      if (session?.user) {
        if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
          await applyAuthenticatedUser(session.user.id, session.user.email ?? null);
        }
      } else if (event === 'SIGNED_OUT') {
        resetToGuest();
      }
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemTheme(e.matches ? 'dark' : 'light');
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  const themePreference = snapshot.profile.themePreference;
  const resolvedTheme: 'light' | 'dark' =
    themePreference === 'system' ? systemTheme : themePreference;

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  const activeReminders = useMemo<ActiveReminderAlert[]>(() => {
    const now = new Date(nowTick);
    const todayKey = toDateKey(now);
    const currentMins = now.getHours() * 60 + now.getMinutes();

    const blocks = getUnifiedBlocksForDate(
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      todayKey
    );

    const alerts: ActiveReminderAlert[] = [];
    for (const block of blocks) {
      if (block.completed || block.reminderMinutesBefore === null) continue;
      const startMins = timeToMinutes(block.startTime);
      const triggerMins = startMins - block.reminderMinutesBefore;
      const endMins = timeToMinutes(block.endTime);

      if (currentMins >= triggerMins && currentMins <= endMins) {
        const key = `${todayKey}::${block.id}::${block.startTime}`;
        if (!dismissedReminderKeys.has(key)) {
          alerts.push({
            key,
            title: block.title,
            category: block.category,
            startTime: block.startTime,
            source: block.source,
            minutesBefore: block.reminderMinutesBefore,
          });
        }
      }
    }
    return alerts;
  }, [
    nowTick,
    snapshot.routineItems,
    snapshot.routineCompletions,
    snapshot.routineReschedules,
    snapshot.calendarEvents,
    dismissedReminderKeys,
  ]);

  useEffect(() => {
    if (notificationPermission !== 'granted') return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    const newlyDue = activeReminders.filter((r) => !firedBrowserReminderKeys.has(r.key));
    if (newlyDue.length === 0) return;

    setFiredBrowserReminderKeys((prev) => {
      const next = new Set(prev);
      for (const a of newlyDue) next.add(a.key);
      saveTodayReminderKeys(FIRED_REMINDERS_STORAGE_KEY, next);
      return next;
    });

    const notifyAlert = async (alertKey: string, alertTitle: string, startTime: string) => {
      const body = `Scheduled at ${startTime}`;
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg && typeof reg.showNotification === 'function') {
            await reg.showNotification(`LifeTrack Reminder: ${alertTitle}`, {
              body,
              icon: '/icon-192.png',
              tag: alertKey,
              renotify: false,
            } as NotificationOptions);
            return;
          }
        }
        new window.Notification(`LifeTrack Reminder: ${alertTitle}`, {
          body,
          tag: alertKey,
        });
      } catch {
        // Mobile/Android PWAs disallow direct Notification constructor; in-app banner still displays
      }
    };

    for (const alert of newlyDue) {
      void notifyAlert(alert.key, alert.title, alert.startTime);
    }
  }, [activeReminders, notificationPermission, firedBrowserReminderKeys]);

  const dismissReminder = useCallback((key: string) => {
    setDismissedReminderKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      saveTodayReminderKeys(DISMISSED_REMINDERS_STORAGE_KEY, next);
      return next;
    });
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setNotificationPermission(perm);
    } catch {
      setNotificationPermission('denied');
    }
  }, []);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      setSyncState('saving');
      let studyChanged = false;

      const nextSnap = commitSnapshot((prev) => {
        const merged: UserProfile = {
          ...prev.profile,
          ...patch,
          dailyFocusHours:
            patch.dailyStudyHours !== undefined && patch.dailyStudyHours !== null
              ? patch.dailyStudyHours
              : patch.dailyFocusHours ?? prev.profile.dailyFocusHours,
          updatedAt: new Date().toISOString(),
        };

        const subjectById = new Map(merged.subjects.map((s) => [s.id, s]));
        const subjectByName = new Map(
          merged.subjects.map((s) => [s.name.trim().toLowerCase(), s])
        );

        let syncedCourses = prev.studyPortal.courses.map((course) => {
          const matched =
            subjectById.get(course.id) ??
            subjectByName.get(course.name.trim().toLowerCase());
          if (
            matched &&
            (matched.name !== course.name || matched.learningGoal !== course.learningGoal)
          ) {
            studyChanged = true;
            return {
              ...course,
              name: matched.name,
              learningGoal: matched.learningGoal || course.learningGoal,
            };
          }
          return course;
        });

        if (patch.subjects !== undefined) {
          const filtered = syncedCourses.filter(
            (course) =>
              subjectById.has(course.id) ||
              subjectByName.has(course.name.trim().toLowerCase())
          );
          if (filtered.length !== syncedCourses.length) {
            syncedCourses = filtered;
            studyChanged = true;
          }
        }

        const existingIds = new Set(syncedCourses.map((c) => c.id));
        const existingNames = new Set(syncedCourses.map((c) => c.name.trim().toLowerCase()));
        for (const subj of merged.subjects) {
          if (!existingIds.has(subj.id) && !existingNames.has(subj.name.trim().toLowerCase())) {
            syncedCourses.push({
              id: subj.id,
              name: subj.name,
              code: '',
              color: 'brand',
              learningGoal: subj.learningGoal,
              targetHoursPerWeek: 4,
              chapters: [],
              createdAt: new Date().toISOString(),
            });
            studyChanged = true;
          }
        }

        const updatedStudy = studyChanged
          ? { ...prev.studyPortal, courses: syncedCourses }
          : prev.studyPortal;

        return { ...prev, profile: merged, studyPortal: updatedStudy };
      });

      const result = await syncProfileToSupabaseIfAuthenticated(nextSnap.profile);
      if (studyChanged) {
        await syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      }
      setSyncState(result.synced ? 'saved-cloud' : 'saved-local');
    },
    [commitSnapshot]
  );

  const completeOnboarding = useCallback(
    async (patch: Partial<UserProfile>) => {
      await updateProfile({ ...patch, onboardingCompleted: true });
      setIsOnboardingOpen(false);
    },
    [updateProfile]
  );

  const signInWithSupabase = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase is not configured in .env.';
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return error.message;
    return null;
  }, []);

  const signUpWithSupabase = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ error: string | null; notice?: string }> => {
      if (!supabase) return { error: 'Supabase is not configured in .env.' };
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return { error: error.message };
      if (data.user && data.session) {
        activeUserIdRef.current = data.user.id;
        hydratedUserIdRef.current = data.user.id;
        hydratingUserIdRef.current = null;
        hasLocalMutationRef.current = false;
        setSupabaseUserId(data.user.id);
        setSupabaseUserEmail(data.user.email ?? email);
        const scopedSnap: AppDataSnapshot = {
          ...snapshotRef.current,
          profile: { ...snapshotRef.current.profile, id: data.user.id },
        };
        snapshotRef.current = scopedSnap;
        setSnapshot(scopedSnap);
        await syncFullSnapshotToSupabase(scopedSnap);
        return { error: null };
      }
      return {
        error: null,
        notice: 'Account created! Please confirm your email address, then sign in.',
      };
    },
    []
  );

  const signOutSupabase = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    activeUserIdRef.current = null;
    hydratedUserIdRef.current = null;
    hydratingUserIdRef.current = null;
    hasLocalMutationRef.current = false;
    setSupabaseUserId(null);
    setSupabaseUserEmail(null);
    const guestSnap = loadSnapshot(null);
    snapshotRef.current = guestSnap;
    setSnapshot(guestSnap);
    setIsOnboardingOpen(!guestSnap.profile.onboardingCompleted);
    setSyncState('idle');
  }, []);

  const setThemePreference = useCallback(
    (theme: ThemeMode) => {
      void updateProfile({ themePreference: theme });
    },
    [updateProfile]
  );

  const toggleTheme = useCallback(() => {
    setThemePreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setThemePreference]);

  const addRoutineItem = useCallback(
    (item: Omit<RoutineItem, 'id' | 'createdAt' | 'isActive' | 'durationMinutes'>) => {
      const newItem: RoutineItem = {
        ...item,
        id: generateId('rt'),
        durationMinutes: computeDurationMinutes(item.scheduledTime, item.endTime),
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      commitSnapshot((prev) => ({
        ...prev,
        routineItems: [...prev.routineItems, newItem],
      }));
      void syncRoutineItemToSupabase(newItem);
    },
    [commitSnapshot]
  );

  const updateRoutineItem = useCallback(
    (id: string, patch: Partial<RoutineItem>) => {
      let updatedItem: RoutineItem | null = null;
      commitSnapshot((prev) => ({
        ...prev,
        routineItems: prev.routineItems.map((item) => {
          if (item.id !== id) return item;
          const merged = { ...item, ...patch };
          merged.durationMinutes = computeDurationMinutes(merged.scheduledTime, merged.endTime);
          updatedItem = merged;
          return merged;
        }),
      }));
      if (updatedItem) {
        void syncRoutineItemToSupabase(updatedItem);
      }
    },
    [commitSnapshot]
  );

  const deleteRoutineItem = useCallback(
    (id: string) => {
      commitSnapshot((prev) => {
        const cleanedCompletions: Record<string, string[]> = {};
        for (const [dateKey, ids] of Object.entries(prev.routineCompletions)) {
          const filtered = ids.filter((itemId) => itemId !== id);
          if (filtered.length > 0) cleanedCompletions[dateKey] = filtered;
        }
        return {
          ...prev,
          routineItems: prev.routineItems.filter((item) => item.id !== id),
          routineCompletions: cleanedCompletions,
          routineReschedules: prev.routineReschedules.filter((r) => r.routineItemId !== id),
        };
      });
      void deleteRoutineItemFromSupabase(id);
    },
    [commitSnapshot]
  );

  const toggleRoutineCompletion = useCallback(
    (routineId: string, dateKey: string = selectedDate) => {
      let nextCompletedState = false;
      let targetRoutineItem: RoutineItem | undefined;
      const syncedEvents: CalendarEvent[] = [];

      commitSnapshot((prev) => {
        targetRoutineItem = prev.routineItems.find((item) => item.id === routineId);
        const current = prev.routineCompletions[dateKey] ?? [];
        const exists = current.includes(routineId);
        nextCompletedState = !exists;
        const nextForDate = exists
          ? current.filter((id) => id !== routineId)
          : [...current, routineId];

        const nextEvents = prev.calendarEvents.map((ev) => {
          if (ev.linkedRoutineId === routineId && ev.date === dateKey) {
            const updated: CalendarEvent = {
              ...ev,
              completed: nextCompletedState,
              completedAt: nextCompletedState ? new Date().toISOString() : undefined,
            };
            syncedEvents.push(updated);
            return updated;
          }
          return ev;
        });

        return {
          ...prev,
          routineCompletions: {
            ...prev.routineCompletions,
            [dateKey]: nextForDate,
          },
          calendarEvents: nextEvents,
        };
      });

      void syncRoutineCompletionToSupabase(
        routineId,
        dateKey,
        nextCompletedState,
        targetRoutineItem
      );
      for (const ev of syncedEvents) {
        void syncCalendarEventToSupabase(ev);
      }
    },
    [selectedDate, commitSnapshot]
  );

  const rescheduleRoutineItem = useCallback(
    (
      routineItemId: string,
      fromDate: string,
      toDate: string,
      startTime: string,
      endTime: string
    ) => {
      const entry: RoutineReschedule = {
        id: generateId('resched'),
        routineItemId,
        fromDate,
        toDate,
        startTime,
        endTime,
        createdAt: new Date().toISOString(),
      };
      commitSnapshot((prev) => ({
        ...prev,
        routineReschedules: [
          ...prev.routineReschedules.filter(
            (r) => !(r.routineItemId === routineItemId && r.fromDate === fromDate)
          ),
          entry,
        ],
      }));
      void syncRoutineRescheduleToSupabase(entry);
    },
    [commitSnapshot]
  );

  const addCalendarEvent = useCallback(
    (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'completed' | 'completedAt'>) => {
      const newEvent: CalendarEvent = {
        ...event,
        id: generateId('ev'),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      commitSnapshot((prev) => ({
        ...prev,
        calendarEvents: [...prev.calendarEvents, newEvent],
      }));
      void syncCalendarEventToSupabase(newEvent);
    },
    [commitSnapshot]
  );

  const updateCalendarEvent = useCallback(
    (id: string, patch: Partial<CalendarEvent>) => {
      let updatedEvent: CalendarEvent | null = null;
      commitSnapshot((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.map((ev) => {
          if (ev.id !== id) return ev;
          updatedEvent = { ...ev, ...patch };
          return updatedEvent;
        }),
      }));
      if (updatedEvent) {
        void syncCalendarEventToSupabase(updatedEvent);
      }
    },
    [commitSnapshot]
  );

  const deleteCalendarEvent = useCallback(
    (id: string) => {
      commitSnapshot((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter((ev) => ev.id !== id),
      }));
      void deleteCalendarEventFromSupabase(id);
    },
    [commitSnapshot]
  );

  const toggleCalendarEventCompletion = useCallback(
    (eventId: string) => {
      let updatedEvent: CalendarEvent | null = null;
      let linkedRoutineSync: {
        routineId: string;
        date: string;
        done: boolean;
        routineItem?: RoutineItem;
      } | null = null;
      let studyPortalChanged: StudyPortalState | null = null;
      let nutritionChanged: NutritionState | null = null;

      commitSnapshot((prev) => {
        const target = prev.calendarEvents.find((e) => e.id === eventId);
        if (!target) return prev;
        const nextDone = !target.completed;
        updatedEvent = {
          ...target,
          completed: nextDone,
          completedAt: nextDone ? new Date().toISOString() : undefined,
        };

        let nextCompletions = prev.routineCompletions;
        if (target.linkedRoutineId) {
          const curForDate = prev.routineCompletions[target.date] ?? [];
          const updatedForDate = nextDone
            ? Array.from(new Set([...curForDate, target.linkedRoutineId]))
            : curForDate.filter((rid) => rid !== target.linkedRoutineId);
          nextCompletions = {
            ...prev.routineCompletions,
            [target.date]: updatedForDate,
          };
          linkedRoutineSync = {
            routineId: target.linkedRoutineId,
            date: target.date,
            done: nextDone,
            routineItem: prev.routineItems.find((item) => item.id === target.linkedRoutineId),
          };
        }

        const nextRevisions = prev.studyPortal.revisions.map((rev) =>
          rev.linkedEventId === eventId ? { ...rev, completed: nextDone } : rev
        );
        const nextExams = prev.studyPortal.exams.map((ex) =>
          ex.linkedEventId === eventId ? { ...ex, completed: nextDone } : ex
        );
        const nextAssignments = prev.studyPortal.assignments.map((asg) =>
          asg.linkedEventId === eventId
            ? { ...asg, status: (nextDone ? 'completed' : 'todo') as AssignmentStatus }
            : asg
        );

        studyPortalChanged = {
          ...prev.studyPortal,
          revisions: nextRevisions,
          exams: nextExams,
          assignments: nextAssignments,
        };

        let nextNutrition = prev.nutrition;
        if (target.linkedMealId && prev.nutrition.dayPlans[target.date]) {
          const plan = prev.nutrition.dayPlans[target.date];
          nextNutrition = {
            ...prev.nutrition,
            dayPlans: {
              ...prev.nutrition.dayPlans,
              [target.date]: {
                ...plan,
                meals: plan.meals.map((m) =>
                  m.id === target.linkedMealId
                    ? {
                        ...m,
                        logged: nextDone,
                        loggedAt: nextDone ? new Date().toISOString() : undefined,
                      }
                    : m
                ),
              },
            },
          };
          nutritionChanged = nextNutrition;
        }

        return {
          ...prev,
          routineCompletions: nextCompletions,
          calendarEvents: prev.calendarEvents.map((ev) =>
            ev.id === eventId ? updatedEvent! : ev
          ),
          studyPortal: studyPortalChanged,
          nutrition: nextNutrition,
        };
      });

      if (linkedRoutineSync) {
        const syncPayload = linkedRoutineSync as {
          routineId: string;
          date: string;
          done: boolean;
          routineItem?: RoutineItem;
        };
        void syncRoutineCompletionToSupabase(
          syncPayload.routineId,
          syncPayload.date,
          syncPayload.done,
          syncPayload.routineItem
        );
      }
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
      if (studyPortalChanged) void syncStudyWorkspaceToSupabase(studyPortalChanged);
      if (nutritionChanged) void syncNutritionWorkspaceToSupabase(nutritionChanged);
    },
    [commitSnapshot]
  );

  // --- Phase 4: Study Portal Helpers ---

  const updateStudyPortal = useCallback(
    (updater: (prev: StudyPortalState, snapshot: AppDataSnapshot) => StudyPortalState) => {
      const nextSnap = commitSnapshot((prev) => ({
        ...prev,
        studyPortal: updater(prev.studyPortal, prev),
      }));
      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
    },
    [commitSnapshot]
  );

  const addStudyCourse = useCallback(
    (course: {
      name: string;
      code: string;
      color: string;
      learningGoal: string;
      targetHoursPerWeek: number;
    }) => {
      const id = generateId('subj');
      const newCourse: StudyCourse = {
        id,
        name: course.name,
        code: course.code,
        color: course.color,
        learningGoal: course.learningGoal,
        targetHoursPerWeek: course.targetHoursPerWeek,
        chapters: [],
        createdAt: new Date().toISOString(),
      };

      const nextSnap = commitSnapshot((prev) => ({
        ...prev,
        studyPortal: {
          ...prev.studyPortal,
          courses: [...prev.studyPortal.courses, newCourse],
        },
        profile: {
          ...prev.profile,
          subjects: [
            ...prev.profile.subjects,
            { id, name: course.name, learningGoal: course.learningGoal || 'Build mastery' },
          ],
          updatedAt: new Date().toISOString(),
        },
      }));

      void syncProfileToSupabaseIfAuthenticated(nextSnap.profile);
      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
    },
    [commitSnapshot]
  );

  const updateStudyCourse = useCallback(
    (id: string, patch: Partial<StudyCourse>) => {
      const nextSnap = commitSnapshot((prev) => {
        const courses = prev.studyPortal.courses.map((c) => (c.id === id ? { ...c, ...patch } : c));
        return {
          ...prev,
          studyPortal: { ...prev.studyPortal, courses },
          profile: {
            ...prev.profile,
            subjects: prev.profile.subjects.map((s) =>
              s.id === id
                ? {
                    ...s,
                    name: patch.name ?? s.name,
                    learningGoal: patch.learningGoal ?? s.learningGoal,
                  }
                : s
            ),
            updatedAt: new Date().toISOString(),
          },
        };
      });

      void syncProfileToSupabaseIfAuthenticated(nextSnap.profile);
      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
    },
    [commitSnapshot]
  );

  const deleteStudyCourse = useCallback(
    (id: string) => {
      const nextSnap = commitSnapshot((prev) => ({
        ...prev,
        studyPortal: {
          ...prev.studyPortal,
          courses: prev.studyPortal.courses.filter((c) => c.id !== id),
        },
        profile: {
          ...prev.profile,
          subjects: prev.profile.subjects.filter((s) => s.id !== id),
          updatedAt: new Date().toISOString(),
        },
      }));

      void syncProfileToSupabaseIfAuthenticated(nextSnap.profile);
      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
    },
    [commitSnapshot]
  );

  const addStudyChapter = useCallback(
    (courseId: string, title: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        courses: sp.courses.map((c) =>
          c.id === courseId
            ? {
                ...c,
                chapters: [
                  ...c.chapters,
                  { id: generateId('chap'), title: title.trim(), topics: [] },
                ],
              }
            : c
        ),
      }));
    },
    [updateStudyPortal]
  );

  const deleteStudyChapter = useCallback(
    (courseId: string, chapterId: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        courses: sp.courses.map((c) =>
          c.id === courseId
            ? { ...c, chapters: c.chapters.filter((ch) => ch.id !== chapterId) }
            : c
        ),
      }));
    },
    [updateStudyPortal]
  );

  const addStudyTopic = useCallback(
    (courseId: string, chapterId: string, title: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        courses: sp.courses.map((c) =>
          c.id === courseId
            ? {
                ...c,
                chapters: c.chapters.map((ch) =>
                  ch.id === chapterId
                    ? {
                        ...ch,
                        topics: [
                          ...ch.topics,
                          { id: generateId('top'), title: title.trim(), completed: false },
                        ],
                      }
                    : ch
                ),
              }
            : c
        ),
      }));
    },
    [updateStudyPortal]
  );

  const toggleStudyTopic = useCallback(
    (courseId: string, chapterId: string, topicId: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        courses: sp.courses.map((c) =>
          c.id === courseId
            ? {
                ...c,
                chapters: c.chapters.map((ch) =>
                  ch.id === chapterId
                    ? {
                        ...ch,
                        topics: ch.topics.map((t) =>
                          t.id === topicId
                            ? {
                                ...t,
                                completed: !t.completed,
                                completedAt: !t.completed ? new Date().toISOString() : undefined,
                              }
                            : t
                        ),
                      }
                    : ch
                ),
              }
            : c
        ),
      }));
    },
    [updateStudyPortal]
  );

  const deleteStudyTopic = useCallback(
    (courseId: string, chapterId: string, topicId: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        courses: sp.courses.map((c) =>
          c.id === courseId
            ? {
                ...c,
                chapters: c.chapters.map((ch) =>
                  ch.id === chapterId
                    ? { ...ch, topics: ch.topics.filter((t) => t.id !== topicId) }
                    : ch
                ),
              }
            : c
        ),
      }));
    },
    [updateStudyPortal]
  );

  const logStudySession = useCallback(
    (session: Omit<StudySessionLog, 'id' | 'createdAt'>) => {
      const entry: StudySessionLog = {
        ...session,
        id: generateId('sess'),
        createdAt: new Date().toISOString(),
      };
      updateStudyPortal((sp) => ({
        ...sp,
        sessions: [entry, ...sp.sessions],
      }));
    },
    [updateStudyPortal]
  );

  const deleteStudySession = useCallback(
    (sessionId: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        sessions: sp.sessions.filter((s) => s.id !== sessionId),
      }));
    },
    [updateStudyPortal]
  );

  const addAssignment = useCallback(
    (input: {
      title: string;
      courseId: string;
      dueDate: string;
      priority: PriorityLevel;
      notes: string;
      addToCalendar: boolean;
    }) => {
      const assignmentId = generateId('asg');
      const eventId = input.addToCalendar ? generateId('ev') : undefined;
      let newEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const courseName =
          prev.studyPortal.courses.find((c) => c.id === input.courseId)?.name ?? 'Study';
        const assignment: StudyAssignment = {
          id: assignmentId,
          title: input.title,
          courseId: input.courseId,
          dueDate: input.dueDate,
          priority: input.priority,
          status: 'todo',
          notes: input.notes,
          linkedEventId: eventId,
          createdAt: new Date().toISOString(),
        };
        if (eventId) {
          newEvent = {
            id: eventId,
            title: `Assignment Due: ${input.title}`,
            date: input.dueDate,
            startTime: '18:00',
            endTime: '18:30',
            category: 'deadline',
            notes: `${courseName}${input.notes ? ` — ${input.notes}` : ''}`,
            completed: false,
            reminderMinutesBefore: 30,
            createdAt: new Date().toISOString(),
          };
        }
        return {
          ...prev,
          studyPortal: {
            ...prev.studyPortal,
            assignments: [...prev.studyPortal.assignments, assignment],
          },
          calendarEvents: newEvent ? [...prev.calendarEvents, newEvent] : prev.calendarEvents,
        };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (newEvent) void syncCalendarEventToSupabase(newEvent);
    },
    [commitSnapshot]
  );

  const updateAssignmentStatus = useCallback(
    (id: string, status: AssignmentStatus) => {
      let updatedEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const target = prev.studyPortal.assignments.find((a) => a.id === id);
        const isDone = status === 'completed';
        const nextStudy: StudyPortalState = {
          ...prev.studyPortal,
          assignments: prev.studyPortal.assignments.map((a) =>
            a.id === id ? { ...a, status } : a
          ),
        };
        const nextEvents = prev.calendarEvents.map((ev) => {
          if (target?.linkedEventId && ev.id === target.linkedEventId) {
            updatedEvent = {
              ...ev,
              completed: isDone,
              completedAt: isDone ? new Date().toISOString() : undefined,
            };
            return updatedEvent;
          }
          return ev;
        });
        return { ...prev, studyPortal: nextStudy, calendarEvents: nextEvents };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    },
    [commitSnapshot]
  );

  const deleteAssignment = useCallback(
    (id: string) => {
      let removedEventId: string | undefined;

      const nextSnap = commitSnapshot((prev) => {
        const target = prev.studyPortal.assignments.find((a) => a.id === id);
        removedEventId = target?.linkedEventId;
        return {
          ...prev,
          studyPortal: {
            ...prev.studyPortal,
            assignments: prev.studyPortal.assignments.filter((a) => a.id !== id),
          },
          calendarEvents: removedEventId
            ? prev.calendarEvents.filter((ev) => ev.id !== removedEventId)
            : prev.calendarEvents,
        };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (removedEventId) void deleteCalendarEventFromSupabase(removedEventId);
    },
    [commitSnapshot]
  );

  const addExam = useCallback(
    (input: {
      title: string;
      courseId: string;
      date: string;
      startTime: string;
      endTime: string;
      syllabusScope: string;
      addToCalendar: boolean;
    }) => {
      const examId = generateId('exm');
      const eventId = input.addToCalendar ? generateId('ev') : undefined;
      let newEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const courseName =
          prev.studyPortal.courses.find((c) => c.id === input.courseId)?.name ?? 'Exam';
        const exam: StudyExam = {
          id: examId,
          title: input.title,
          courseId: input.courseId,
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime,
          syllabusScope: input.syllabusScope,
          completed: false,
          linkedEventId: eventId,
          createdAt: new Date().toISOString(),
        };
        if (eventId) {
          newEvent = {
            id: eventId,
            title: `Exam: ${input.title}`,
            date: input.date,
            startTime: input.startTime,
            endTime: input.endTime,
            category: 'deadline',
            notes: `${courseName}${input.syllabusScope ? ` • Scope: ${input.syllabusScope}` : ''}`,
            completed: false,
            reminderMinutesBefore: 30,
            createdAt: new Date().toISOString(),
          };
        }
        return {
          ...prev,
          studyPortal: {
            ...prev.studyPortal,
            exams: [...prev.studyPortal.exams, exam],
          },
          calendarEvents: newEvent ? [...prev.calendarEvents, newEvent] : prev.calendarEvents,
        };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (newEvent) void syncCalendarEventToSupabase(newEvent);
    },
    [commitSnapshot]
  );

  const toggleExamCompleted = useCallback(
    (id: string) => {
      let updatedEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const target = prev.studyPortal.exams.find((e) => e.id === id);
        if (!target) return prev;
        const nextDone = !target.completed;
        const nextStudy: StudyPortalState = {
          ...prev.studyPortal,
          exams: prev.studyPortal.exams.map((e) =>
            e.id === id ? { ...e, completed: nextDone } : e
          ),
        };
        const nextEvents = prev.calendarEvents.map((ev) => {
          if (target.linkedEventId && ev.id === target.linkedEventId) {
            updatedEvent = {
              ...ev,
              completed: nextDone,
              completedAt: nextDone ? new Date().toISOString() : undefined,
            };
            return updatedEvent;
          }
          return ev;
        });
        return { ...prev, studyPortal: nextStudy, calendarEvents: nextEvents };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    },
    [commitSnapshot]
  );

  const deleteExam = useCallback(
    (id: string) => {
      let removedEventId: string | undefined;

      const nextSnap = commitSnapshot((prev) => {
        const target = prev.studyPortal.exams.find((e) => e.id === id);
        removedEventId = target?.linkedEventId;
        return {
          ...prev,
          studyPortal: {
            ...prev.studyPortal,
            exams: prev.studyPortal.exams.filter((e) => e.id !== id),
          },
          calendarEvents: removedEventId
            ? prev.calendarEvents.filter((ev) => ev.id !== removedEventId)
            : prev.calendarEvents,
        };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (removedEventId) void deleteCalendarEventFromSupabase(removedEventId);
    },
    [commitSnapshot]
  );

  const scheduleRevision = useCallback(
    (input: {
      courseId: string;
      topicTitle: string;
      scheduledDate: string;
      startTime: string;
      endTime: string;
      intervalLabel: string;
    }) => {
      const revId = generateId('rev');
      const eventId = generateId('ev');
      let newEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const courseName =
          prev.studyPortal.courses.find((c) => c.id === input.courseId)?.name ?? 'Study';
        const rev: StudyPortalState['revisions'][number] = {
          id: revId,
          courseId: input.courseId,
          topicTitle: input.topicTitle,
          scheduledDate: input.scheduledDate,
          startTime: input.startTime,
          endTime: input.endTime,
          intervalLabel: input.intervalLabel,
          completed: false,
          linkedEventId: eventId,
          createdAt: new Date().toISOString(),
        };
        newEvent = {
          id: eventId,
          title: `Revision (${courseName}): ${input.topicTitle}`,
          date: input.scheduledDate,
          startTime: input.startTime,
          endTime: input.endTime,
          category: 'study',
          notes: input.intervalLabel,
          completed: false,
          reminderMinutesBefore: 10,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          studyPortal: {
            ...prev.studyPortal,
            revisions: [...prev.studyPortal.revisions, rev],
          },
          calendarEvents: [...prev.calendarEvents, newEvent],
        };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (newEvent) void syncCalendarEventToSupabase(newEvent);
    },
    [commitSnapshot]
  );

  const toggleRevisionCompleted = useCallback(
    (id: string) => {
      let updatedEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const target = prev.studyPortal.revisions.find((r) => r.id === id);
        if (!target) return prev;
        const nextDone = !target.completed;
        const nextStudy: StudyPortalState = {
          ...prev.studyPortal,
          revisions: prev.studyPortal.revisions.map((r) =>
            r.id === id ? { ...r, completed: nextDone } : r
          ),
        };
        const nextEvents = prev.calendarEvents.map((ev) => {
          if (target.linkedEventId && ev.id === target.linkedEventId) {
            updatedEvent = {
              ...ev,
              completed: nextDone,
              completedAt: nextDone ? new Date().toISOString() : undefined,
            };
            return updatedEvent;
          }
          return ev;
        });
        return { ...prev, studyPortal: nextStudy, calendarEvents: nextEvents };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    },
    [commitSnapshot]
  );

  const deleteRevision = useCallback(
    (id: string) => {
      let removedEventId: string | undefined;

      const nextSnap = commitSnapshot((prev) => {
        const target = prev.studyPortal.revisions.find((r) => r.id === id);
        removedEventId = target?.linkedEventId;
        return {
          ...prev,
          studyPortal: {
            ...prev.studyPortal,
            revisions: prev.studyPortal.revisions.filter((r) => r.id !== id),
          },
          calendarEvents: removedEventId
            ? prev.calendarEvents.filter((ev) => ev.id !== removedEventId)
            : prev.calendarEvents,
        };
      });

      void syncStudyWorkspaceToSupabase(nextSnap.studyPortal);
      if (removedEventId) void deleteCalendarEventFromSupabase(removedEventId);
    },
    [commitSnapshot]
  );

  const addSkill = useCallback(
    (input: { name: string; category: string; targetHours: number }) => {
      const skill: SkillTrackerItem = {
        id: generateId('skl'),
        name: input.name,
        category: input.category,
        targetHours: Math.max(1, input.targetHours),
        loggedMinutes: 0,
        milestones: [],
        createdAt: new Date().toISOString(),
      };
      updateStudyPortal((sp) => ({
        ...sp,
        skills: [...sp.skills, skill],
      }));
    },
    [updateStudyPortal]
  );

  const addSkillMilestone = useCallback(
    (skillId: string, title: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        skills: sp.skills.map((sk) =>
          sk.id === skillId
            ? {
                ...sk,
                milestones: [
                  ...sk.milestones,
                  { id: generateId('ms'), title: title.trim(), completed: false },
                ],
              }
            : sk
        ),
      }));
    },
    [updateStudyPortal]
  );

  const toggleSkillMilestone = useCallback(
    (skillId: string, milestoneId: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        skills: sp.skills.map((sk) =>
          sk.id === skillId
            ? {
                ...sk,
                milestones: sk.milestones.map((m) =>
                  m.id === milestoneId ? { ...m, completed: !m.completed } : m
                ),
              }
            : sk
        ),
      }));
    },
    [updateStudyPortal]
  );

  const logSkillPracticeMinutes = useCallback(
    (skillId: string, minutes: number) => {
      updateStudyPortal((sp) => ({
        ...sp,
        skills: sp.skills.map((sk) =>
          sk.id === skillId
            ? { ...sk, loggedMinutes: Math.max(0, sk.loggedMinutes + minutes) }
            : sk
        ),
      }));
    },
    [updateStudyPortal]
  );

  const deleteSkill = useCallback(
    (skillId: string) => {
      updateStudyPortal((sp) => ({
        ...sp,
        skills: sp.skills.filter((sk) => sk.id !== skillId),
      }));
    },
    [updateStudyPortal]
  );

  // --- Phase 5: Nutrition & Hydration Actions ---

  const updateNutrition = useCallback(
    (updater: (prev: NutritionState, full: AppDataSnapshot) => NutritionState) => {
      const nextSnap = commitSnapshot((prev) => ({
        ...prev,
        nutrition: updater(prev.nutrition, prev),
      }));
      void syncNutritionWorkspaceToSupabase(nextSnap.nutrition);
    },
    [commitSnapshot]
  );

  const getEffectiveDayPlan = useCallback(
    (dateKey: string = selectedDate): NutritionDayPlan => {
      const existing = snapshot.nutrition.dayPlans[dateKey];
      if (existing) return existing;
      const diet = resolveEffectiveDiet(snapshot.profile, snapshot.nutrition.dietOverride);
      const allFoods = getAllFoods(snapshot.nutrition.customFoods);
      return generateDailyMealPlan(
        dateKey,
        snapshot.profile,
        diet,
        allFoods,
        snapshot.nutrition.favoriteFoodIds,
        0
      );
    },
    [snapshot.nutrition, snapshot.profile, selectedDate]
  );

  const mutateDayPlan = useCallback(
    (dateKey: string, mutator: (plan: NutritionDayPlan, allFoods: FoodItem[]) => NutritionDayPlan) => {
      const nextSnap = commitSnapshot((prev) => {
        const diet = resolveEffectiveDiet(prev.profile, prev.nutrition.dietOverride);
        const allFoods = getAllFoods(prev.nutrition.customFoods);
        const basePlan =
          prev.nutrition.dayPlans[dateKey] ??
          generateDailyMealPlan(
            dateKey,
            prev.profile,
            diet,
            allFoods,
            prev.nutrition.favoriteFoodIds,
            0
          );
        const updatedPlan = mutator(basePlan, allFoods);
        return {
          ...prev,
          nutrition: {
            ...prev.nutrition,
            dayPlans: {
              ...prev.nutrition.dayPlans,
              [dateKey]: updatedPlan,
            },
          },
        };
      });
      void syncNutritionWorkspaceToSupabase(nextSnap.nutrition);
    },
    [commitSnapshot]
  );

  const regenerateNutritionDayPlan = useCallback(
    (dateKey: string, variantSeed: number) => {
      const updatedEvents: CalendarEvent[] = [];

      const nextSnap = commitSnapshot((prev) => {
        const diet = resolveEffectiveDiet(prev.profile, prev.nutrition.dietOverride);
        const allFoods = getAllFoods(prev.nutrition.customFoods);
        const foodMap = new Map(allFoods.map((f) => [f.id, f]));
        const generated = generateDailyMealPlan(
          dateKey,
          prev.profile,
          diet,
          allFoods,
          prev.nutrition.favoriteFoodIds,
          variantSeed
        );
        const existing = prev.nutrition.dayPlans[dateKey];
        if (existing) {
          generated.meals = generated.meals.map((m) => {
            const old = existing.meals.find((om) => om.slot === m.slot);
            if (old && old.logged) return old;
            if (old?.linkedEventId) return { ...m, linkedEventId: old.linkedEventId };
            return m;
          });
        }
        const nextNut: NutritionState = {
          ...prev.nutrition,
          dayPlans: { ...prev.nutrition.dayPlans, [dateKey]: generated },
        };

        const mealByEventId = new Map(
          generated.meals
            .filter((m) => Boolean(m.linkedEventId))
            .map((m) => [m.linkedEventId!, m])
        );

        const nextEvents = prev.calendarEvents.map((ev) => {
          const meal = mealByEventId.get(ev.id);
          if (!meal) return ev;
          const food = foodMap.get(meal.foodId);
          if (!food) return ev;
          const slotMeta = MEAL_SLOT_META[meal.slot];
          const updated: CalendarEvent = {
            ...ev,
            title: `${slotMeta.label}: ${food.name}`,
            notes: `${meal.portionMultiplier}x (${food.portionLabel}) • ${Math.round(
              food.calories * meal.portionMultiplier
            )} kcal, ${Math.round(food.proteinG * meal.portionMultiplier)}g protein`,
            completed: meal.logged,
            completedAt: meal.logged ? meal.loggedAt : undefined,
          };
          updatedEvents.push(updated);
          return updated;
        });

        return { ...prev, nutrition: nextNut, calendarEvents: nextEvents };
      });
      void syncNutritionWorkspaceToSupabase(nextSnap.nutrition);
      for (const ev of updatedEvents) void syncCalendarEventToSupabase(ev);
    },
    [commitSnapshot]
  );

  const replaceMealInPlan = useCallback(
    (dateKey: string, mealId: string, newFoodId: string) => {
      let updatedEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const diet = resolveEffectiveDiet(prev.profile, prev.nutrition.dietOverride);
        const allFoods = getAllFoods(prev.nutrition.customFoods);
        const basePlan =
          prev.nutrition.dayPlans[dateKey] ??
          generateDailyMealPlan(
            dateKey,
            prev.profile,
            diet,
            allFoods,
            prev.nutrition.favoriteFoodIds,
            0
          );

        const targetMeal = basePlan.meals.find((m) => m.id === mealId);
        const newFood = allFoods.find((f) => f.id === newFoodId);

        const updatedPlan: NutritionDayPlan = {
          ...basePlan,
          meals: basePlan.meals.map((m) =>
            m.id === mealId ? { ...m, foodId: newFoodId } : m
          ),
        };

        const nextNut: NutritionState = {
          ...prev.nutrition,
          dayPlans: { ...prev.nutrition.dayPlans, [dateKey]: updatedPlan },
        };

        const nextEvents = prev.calendarEvents.map((ev) => {
          if (targetMeal?.linkedEventId && ev.id === targetMeal.linkedEventId && newFood) {
            updatedEvent = {
              ...ev,
              title: `${MEAL_SLOT_META[targetMeal.slot].label}: ${newFood.name}`,
            };
            return updatedEvent;
          }
          return ev;
        });

        return { ...prev, nutrition: nextNut, calendarEvents: nextEvents };
      });

      void syncNutritionWorkspaceToSupabase(nextSnap.nutrition);
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    },
    [commitSnapshot]
  );

  const updateMealPortion = useCallback(
    (dateKey: string, mealId: string, portionMultiplier: number) => {
      const clamped = Math.max(0.5, Math.min(3, Math.round(portionMultiplier * 4) / 4));
      let updatedEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const diet = resolveEffectiveDiet(prev.profile, prev.nutrition.dietOverride);
        const allFoods = getAllFoods(prev.nutrition.customFoods);
        const basePlan =
          prev.nutrition.dayPlans[dateKey] ??
          generateDailyMealPlan(
            dateKey,
            prev.profile,
            diet,
            allFoods,
            prev.nutrition.favoriteFoodIds,
            0
          );

        const targetMeal = basePlan.meals.find((m) => m.id === mealId);
        const food = targetMeal ? allFoods.find((f) => f.id === targetMeal.foodId) : undefined;

        const updatedPlan: NutritionDayPlan = {
          ...basePlan,
          meals: basePlan.meals.map((m) =>
            m.id === mealId ? { ...m, portionMultiplier: clamped } : m
          ),
        };

        const nextNut: NutritionState = {
          ...prev.nutrition,
          dayPlans: { ...prev.nutrition.dayPlans, [dateKey]: updatedPlan },
        };

        const nextEvents = prev.calendarEvents.map((ev) => {
          if (targetMeal?.linkedEventId && ev.id === targetMeal.linkedEventId && food) {
            updatedEvent = {
              ...ev,
              notes: `${clamped}x (${food.portionLabel}) • ${Math.round(
                food.calories * clamped
              )} kcal, ${Math.round(food.proteinG * clamped)}g protein`,
            };
            return updatedEvent;
          }
          return ev;
        });

        return { ...prev, nutrition: nextNut, calendarEvents: nextEvents };
      });

      void syncNutritionWorkspaceToSupabase(nextSnap.nutrition);
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    },
    [commitSnapshot]
  );

  const toggleMealLogged = useCallback(
    (dateKey: string, mealId: string) => {
      let updatedEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const diet = resolveEffectiveDiet(prev.profile, prev.nutrition.dietOverride);
        const allFoods = getAllFoods(prev.nutrition.customFoods);
        const basePlan =
          prev.nutrition.dayPlans[dateKey] ??
          generateDailyMealPlan(
            dateKey,
            prev.profile,
            diet,
            allFoods,
            prev.nutrition.favoriteFoodIds,
            0
          );

        let nextDone = false;
        let linkedEventId: string | undefined;

        const updatedPlan: NutritionDayPlan = {
          ...basePlan,
          meals: basePlan.meals.map((m) => {
            if (m.id !== mealId) return m;
            nextDone = !m.logged;
            linkedEventId = m.linkedEventId;
            return {
              ...m,
              logged: nextDone,
              loggedAt: nextDone ? new Date().toISOString() : undefined,
            };
          }),
        };

        const nextNut: NutritionState = {
          ...prev.nutrition,
          dayPlans: { ...prev.nutrition.dayPlans, [dateKey]: updatedPlan },
        };

        const nextEvents = prev.calendarEvents.map((ev) => {
          if (linkedEventId && ev.id === linkedEventId) {
            updatedEvent = {
              ...ev,
              completed: nextDone,
              completedAt: nextDone ? new Date().toISOString() : undefined,
            };
            return updatedEvent;
          }
          return ev;
        });

        return { ...prev, nutrition: nextNut, calendarEvents: nextEvents };
      });

      void syncNutritionWorkspaceToSupabase(nextSnap.nutrition);
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    },
    [commitSnapshot]
  );

  const logFoodToMealSlot = useCallback(
    (dateKey: string, slot: MealSlot, foodId: string, portionMultiplier: number = 1) => {
      mutateDayPlan(dateKey, (plan) => ({
        ...plan,
        meals: plan.meals.map((m) =>
          m.slot === slot
            ? {
                ...m,
                foodId,
                portionMultiplier,
                logged: true,
                loggedAt: new Date().toISOString(),
              }
            : m
        ),
      }));
    },
    [mutateDayPlan]
  );

  const addCustomFood = useCallback(
    (food: Omit<FoodItem, 'id' | 'isCustom'>): FoodItem => {
      const created: FoodItem = {
        ...food,
        id: generateId('food'),
        isCustom: true,
      };
      updateNutrition((n) => ({
        ...n,
        customFoods: [created, ...n.customFoods],
      }));
      return created;
    },
    [updateNutrition]
  );

  const deleteCustomFood = useCallback(
    (foodId: string) => {
      const nextSnap = commitSnapshot((prev) => {
        const remainingCustom = prev.nutrition.customFoods.filter((f) => f.id !== foodId);
        const remainingAll = getAllFoods(remainingCustom);
        const cleanedDayPlans: Record<string, NutritionDayPlan> = {};

        for (const [dateKey, plan] of Object.entries(prev.nutrition.dayPlans)) {
          cleanedDayPlans[dateKey] = {
            ...plan,
            meals: plan.meals.map((meal) => {
              if (meal.foodId !== foodId) return meal;
              const fallback =
                remainingAll.find((f) => f.slots.includes(meal.slot)) ?? remainingAll[0];
              return fallback ? { ...meal, foodId: fallback.id } : meal;
            }),
          };
        }

        return {
          ...prev,
          nutrition: {
            ...prev.nutrition,
            customFoods: remainingCustom,
            favoriteFoodIds: prev.nutrition.favoriteFoodIds.filter((id) => id !== foodId),
            dayPlans: cleanedDayPlans,
          },
        };
      });
      void syncNutritionWorkspaceToSupabase(nextSnap.nutrition);
    },
    [commitSnapshot]
  );

  const toggleFavoriteFood = useCallback(
    (foodId: string) => {
      updateNutrition((n) => {
        const exists = n.favoriteFoodIds.includes(foodId);
        return {
          ...n,
          favoriteFoodIds: exists
            ? n.favoriteFoodIds.filter((id) => id !== foodId)
            : [...n.favoriteFoodIds, foodId],
        };
      });
    },
    [updateNutrition]
  );

  const setDietOverride = useCallback(
    (diet: DietCategory | '') => {
      updateNutrition((n) => ({
        ...n,
        dietOverride: diet,
      }));
    },
    [updateNutrition]
  );

  const addWaterIntake = useCallback(
    (dateKey: string, deltaMl: number) => {
      updateNutrition((n) => {
        const current = n.waterIntakeMl[dateKey] ?? 0;
        const nextVal = Math.max(0, Math.min(8000, current + deltaMl));
        return {
          ...n,
          waterIntakeMl: {
            ...n.waterIntakeMl,
            [dateKey]: nextVal,
          },
        };
      });
    },
    [updateNutrition]
  );

  const toggleGroceryChecked = useCallback(
    (itemKey: string) => {
      updateNutrition((n) => {
        const exists = n.checkedGroceryItems.includes(itemKey);
        return {
          ...n,
          checkedGroceryItems: exists
            ? n.checkedGroceryItems.filter((k) => k !== itemKey)
            : [...n.checkedGroceryItems, itemKey],
        };
      });
    },
    [updateNutrition]
  );

  const addCustomGroceryItem = useCallback(
    (label: string) => {
      const clean = label.trim();
      if (!clean) return;
      updateNutrition((n) => ({
        ...n,
        customGroceryItems: n.customGroceryItems.includes(clean)
          ? n.customGroceryItems
          : [...n.customGroceryItems, clean],
      }));
    },
    [updateNutrition]
  );

  const removeCustomGroceryItem = useCallback(
    (label: string) => {
      updateNutrition((n) => ({
        ...n,
        customGroceryItems: n.customGroceryItems.filter((item) => item !== label),
      }));
    },
    [updateNutrition]
  );

  const clearCheckedGroceries = useCallback(() => {
    updateNutrition((n) => ({
      ...n,
      checkedGroceryItems: [],
    }));
  }, [updateNutrition]);

  const syncMealPlanToCalendar = useCallback(
    (dateKey: string) => {
      const syncedEvents: CalendarEvent[] = [];

      const nextSnap = commitSnapshot((prev) => {
        const diet = resolveEffectiveDiet(prev.profile, prev.nutrition.dietOverride);
        const allFoods = getAllFoods(prev.nutrition.customFoods);
        const foodMap = new Map(allFoods.map((f) => [f.id, f]));
        const basePlan =
          prev.nutrition.dayPlans[dateKey] ??
          generateDailyMealPlan(
            dateKey,
            prev.profile,
            diet,
            allFoods,
            prev.nutrition.favoriteFoodIds,
            0
          );

        let nextEvents = [...prev.calendarEvents];
        const updatedMeals = basePlan.meals.map((meal) => {
          const food = foodMap.get(meal.foodId);
          const slotMeta = MEAL_SLOT_META[meal.slot];
          const title = `${slotMeta.label}: ${food?.name ?? 'Meal'}`;
          const notes = food
            ? `${meal.portionMultiplier}x (${food.portionLabel}) • ${Math.round(
                food.calories * meal.portionMultiplier
              )} kcal, ${Math.round(food.proteinG * meal.portionMultiplier)}g protein`
            : '';

          if (meal.linkedEventId && nextEvents.some((ev) => ev.id === meal.linkedEventId)) {
            nextEvents = nextEvents.map((ev) => {
              if (ev.id !== meal.linkedEventId) return ev;
              const updated: CalendarEvent = {
                ...ev,
                title,
                notes,
                completed: meal.logged,
              };
              syncedEvents.push(updated);
              return updated;
            });
            return meal;
          }

          const eventId = generateId('ev');
          const created: CalendarEvent = {
            id: eventId,
            title,
            date: dateKey,
            startTime: slotMeta.defaultStart,
            endTime: slotMeta.defaultEnd,
            category: 'nutrition',
            notes,
            completed: meal.logged,
            completedAt: meal.logged ? meal.loggedAt : undefined,
            reminderMinutesBefore: 10,
            linkedMealId: meal.id,
            createdAt: new Date().toISOString(),
          };
          nextEvents.push(created);
          syncedEvents.push(created);
          return { ...meal, linkedEventId: eventId };
        });

        return {
          ...prev,
          nutrition: {
            ...prev.nutrition,
            dayPlans: {
              ...prev.nutrition.dayPlans,
              [dateKey]: { ...basePlan, meals: updatedMeals },
            },
          },
          calendarEvents: nextEvents,
        };
      });

      void syncNutritionWorkspaceToSupabase(nextSnap.nutrition);
      for (const ev of syncedEvents) {
        void syncCalendarEventToSupabase(ev);
      }
    },
    [commitSnapshot]
  );

  // --- Phase 6: Home Workout & Fitness Actions ---

  const updateFitness = useCallback(
    (updater: (prev: FitnessState, full: AppDataSnapshot) => FitnessState) => {
      const nextSnap = commitSnapshot((prev) => ({
        ...prev,
        fitness: updater(prev.fitness, prev),
      }));
      void syncFitnessWorkspaceToSupabase(nextSnap.fitness);
    },
    [commitSnapshot]
  );

  const setPreferredWorkoutTime = useCallback(
    (hhmm: string) => {
      updateFitness((f) => ({ ...f, preferredWorkoutTime: hhmm }));
    },
    [updateFitness]
  );

  const setWorkoutDayType = useCallback(
    (dayOrDateKey: string, workoutType: WorkoutType) => {
      updateFitness((f) => ({
        ...f,
        customDayTypes: { ...f.customDayTypes, [dayOrDateKey]: workoutType },
      }));
    },
    [updateFitness]
  );

  const startWorkout = useCallback(
    (dateKey: string, workoutType: WorkoutType) => {
      const nextSnap = commitSnapshot((prev) => {
        const draft = createWorkoutDraft(dateKey, workoutType, prev.profile);
        return {
          ...prev,
          fitness: { ...prev.fitness, activeDraft: draft },
        };
      });
      void syncFitnessWorkspaceToSupabase(nextSnap.fitness);
    },
    [commitSnapshot]
  );

  const mutateDraft = useCallback(
    (mutator: (draft: ActiveWorkoutDraft) => ActiveWorkoutDraft) => {
      updateFitness((f) => {
        if (!f.activeDraft) return f;
        return { ...f, activeDraft: mutator(f.activeDraft) };
      });
    },
    [updateFitness]
  );

  const toggleWorkoutPause = useCallback(() => {
    mutateDraft((d) => ({ ...d, isPaused: !d.isPaused }));
  }, [mutateDraft]);

  const incrementWorkoutElapsed = useCallback(
    (seconds: number) => {
      commitSnapshot((prev) => {
        if (!prev.fitness.activeDraft || prev.fitness.activeDraft.isPaused) return prev;
        return {
          ...prev,
          fitness: {
            ...prev.fitness,
            activeDraft: {
              ...prev.fitness.activeDraft,
              elapsedSeconds: prev.fitness.activeDraft.elapsedSeconds + seconds,
            },
          },
        };
      });
    },
    [commitSnapshot]
  );

  const discardWorkoutDraft = useCallback(() => {
    updateFitness((f) => ({ ...f, activeDraft: null }));
  }, [updateFitness]);

  const toggleWarmupStep = useCallback(
    (stepId: string) => {
      mutateDraft((d) => ({
        ...d,
        warmupDoneIds: d.warmupDoneIds.includes(stepId)
          ? d.warmupDoneIds.filter((id) => id !== stepId)
          : [...d.warmupDoneIds, stepId],
      }));
    },
    [mutateDraft]
  );

  const toggleCooldownStep = useCallback(
    (stepId: string) => {
      mutateDraft((d) => ({
        ...d,
        cooldownDoneIds: d.cooldownDoneIds.includes(stepId)
          ? d.cooldownDoneIds.filter((id) => id !== stepId)
          : [...d.cooldownDoneIds, stepId],
      }));
    },
    [mutateDraft]
  );

  const updateDraftExerciseSet = useCallback(
    (exerciseLogId: string, setNumber: number, patch: Partial<LoggedExerciseSet>) => {
      mutateDraft((d) => ({
        ...d,
        exercises: d.exercises.map((ex) =>
          ex.id === exerciseLogId
            ? {
                ...ex,
                sets: ex.sets.map((s) =>
                  s.setNumber === setNumber ? { ...s, ...patch } : s
                ),
              }
            : ex
        ),
      }));
    },
    [mutateDraft]
  );

  const addSetToDraftExercise = useCallback(
    (exerciseLogId: string) => {
      mutateDraft((d) => ({
        ...d,
        exercises: d.exercises.map((ex) => {
          if (ex.id !== exerciseLogId) return ex;
          const last = ex.sets[ex.sets.length - 1];
          const nextNum = ex.sets.length + 1;
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                setNumber: nextNum,
                targetReps: last?.targetReps ?? '10',
                actualReps: last?.actualReps ?? 10,
                weightKg: last?.weightKg ?? 0,
                completed: false,
              },
            ],
          };
        }),
      }));
    },
    [mutateDraft]
  );

  const removeSetFromDraftExercise = useCallback(
    (exerciseLogId: string, setNumber: number) => {
      mutateDraft((d) => ({
        ...d,
        exercises: d.exercises.map((ex) => {
          if (ex.id !== exerciseLogId || ex.sets.length <= 1) return ex;
          const filtered = ex.sets
            .filter((s) => s.setNumber !== setNumber)
            .map((s, idx) => ({ ...s, setNumber: idx + 1 }));
          return { ...ex, sets: filtered };
        }),
      }));
    },
    [mutateDraft]
  );

  const replaceDraftExercise = useCallback(
    (exerciseLogId: string, newExercise: ExerciseDefinition) => {
      mutateDraft((d) => ({
        ...d,
        exercises: d.exercises.map((ex) => {
          if (ex.id !== exerciseLogId) return ex;
          const match = newExercise.defaultReps.match(/\d+/);
          const repsNum = match ? Number(match[0]) : 10;
          return {
            id: ex.id,
            exerciseId: newExercise.id,
            exerciseName: newExercise.name,
            targetMuscles: newExercise.targetMuscles,
            restSeconds: newExercise.defaultRestSeconds,
            sets: Array.from({ length: newExercise.defaultSets }, (_, i) => ({
              setNumber: i + 1,
              targetReps: newExercise.defaultReps,
              actualReps: repsNum,
              weightKg: 0,
              completed: false,
            })),
          };
        }),
      }));
    },
    [mutateDraft]
  );

  const completeAndSaveWorkout = useCallback(
    (notes: string): WorkoutSessionLog | null => {
      let savedLog: WorkoutSessionLog | null = null;
      let syncedEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const draft = prev.fitness.activeDraft;
        if (!draft) return prev;

        let totalSets = 0;
        let totalReps = 0;
        let totalVolume = 0;
        for (const ex of draft.exercises) {
          for (const s of ex.sets) {
            if (!s.completed) continue;
            totalSets += 1;
            totalReps += s.actualReps;
            totalVolume += s.weightKg * s.actualReps;
          }
        }

        const estimatedMins = WORKOUT_TYPE_META[draft.workoutType].estimatedMinutes;
        const durationMinutes =
          draft.elapsedSeconds >= 60
            ? Math.round(draft.elapsedSeconds / 60)
            : estimatedMins;

        const existingCalEv = prev.calendarEvents.find(
          (ev) => ev.date === draft.date && ev.category === 'fitness'
        );

        let nextEvents = [...prev.calendarEvents];
        let linkedEventId = existingCalEv?.id;

        if (existingCalEv) {
          nextEvents = nextEvents.map((ev) => {
            if (ev.id !== existingCalEv.id) return ev;
            syncedEvent = {
              ...ev,
              title: draft.title,
              completed: true,
              completedAt: new Date().toISOString(),
              linkedWorkoutDate: draft.date,
            };
            return syncedEvent;
          });
        } else {
          const start = prev.fitness.preferredWorkoutTime || '18:00';
          const end = computeEndTime(start, durationMinutes);
          linkedEventId = generateId('ev');
          syncedEvent = {
            id: linkedEventId,
            title: draft.title,
            date: draft.date,
            startTime: start,
            endTime: end,
            category: 'fitness',
            notes: `${totalSets} sets • ${totalReps} reps${
              totalVolume > 0 ? ` • ${Math.round(totalVolume)} kg volume` : ''
            }`,
            completed: true,
            completedAt: new Date().toISOString(),
            reminderMinutesBefore: 15,
            linkedWorkoutDate: draft.date,
            createdAt: new Date().toISOString(),
          };
          nextEvents.push(syncedEvent);
        }

        savedLog = {
          id: generateId('wk'),
          date: draft.date,
          workoutType: draft.workoutType,
          title: draft.title,
          durationMinutes,
          exercises: draft.exercises,
          warmupCompleted: draft.warmupDoneIds.length > 0,
          cooldownCompleted: draft.cooldownDoneIds.length > 0,
          totalSetsCompleted: totalSets,
          totalRepsCompleted: totalReps,
          totalVolumeKg: Math.round(totalVolume),
          notes: notes.trim(),
          linkedEventId,
          createdAt: new Date().toISOString(),
        };

        return {
          ...prev,
          fitness: {
            ...prev.fitness,
            activeDraft: null,
            sessions: [savedLog, ...prev.fitness.sessions],
          },
          calendarEvents: nextEvents,
        };
      });

      if (savedLog) void syncFitnessWorkspaceToSupabase(nextSnap.fitness);
      if (syncedEvent) void syncCalendarEventToSupabase(syncedEvent);
      return savedLog;
    },
    [commitSnapshot]
  );

  const deleteWorkoutSession = useCallback(
    (sessionId: string) => {
      let updatedEvent: CalendarEvent | null = null;

      const nextSnap = commitSnapshot((prev) => {
        const target = prev.fitness.sessions.find((s) => s.id === sessionId);
        const remaining = prev.fitness.sessions.filter((s) => s.id !== sessionId);
        const stillHasWorkoutOnDay = target
          ? remaining.some((s) => s.date === target.date)
          : false;

        const nextEvents = prev.calendarEvents.map((ev) => {
          if (
            target &&
            !stillHasWorkoutOnDay &&
            ((target.linkedEventId && ev.id === target.linkedEventId) ||
              ev.linkedWorkoutDate === target.date)
          ) {
            updatedEvent = {
              ...ev,
              completed: false,
              completedAt: undefined,
            };
            return updatedEvent;
          }
          return ev;
        });

        return {
          ...prev,
          fitness: {
            ...prev.fitness,
            sessions: remaining,
          },
          calendarEvents: nextEvents,
        };
      });

      void syncFitnessWorkspaceToSupabase(nextSnap.fitness);
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    },
    [commitSnapshot]
  );

  const syncWeeklyWorkoutsToCalendar = useCallback(
    (anchorDateKey: string) => {
      const syncedEvents: CalendarEvent[] = [];

      commitSnapshot((prev) => {
        const weekDates = getWeekDates(anchorDateKey);
        const nextEvents = [...prev.calendarEvents];

        for (const dateKey of weekDates) {
          const wkType = getWorkoutTypeForDate(
            dateKey,
            prev.profile,
            prev.fitness.customDayTypes
          );
          const meta = WORKOUT_TYPE_META[wkType];
          const existing = nextEvents.find(
            (ev) => ev.date === dateKey && (ev.linkedWorkoutDate === dateKey || ev.category === 'fitness')
          );
          if (existing) continue;

          const prefStart = prev.fitness.preferredWorkoutTime || '18:00';
          const prefEnd = computeEndTime(prefStart, meta.estimatedMinutes);
          const blocksOnDay = getUnifiedBlocksForDate(
            prev.routineItems,
            prev.routineCompletions,
            prev.routineReschedules,
            nextEvents,
            dateKey
          );

          let start = prefStart;
          let end = prefEnd;
          if (findScheduleConflicts(blocksOnDay, start, end).length > 0) {
            const slot = suggestNextFreeSlot(
              blocksOnDay,
              meta.estimatedMinutes,
              prev.profile.wakeTime || '06:30',
              prev.profile.sleepTime || '22:30'
            );
            if (slot) {
              start = slot.startTime;
              end = slot.endTime;
            }
          }

          const alreadyCompleted = prev.fitness.sessions.some((s) => s.date === dateKey);
          const created: CalendarEvent = {
            id: generateId('ev'),
            title: meta.label,
            date: dateKey,
            startTime: start,
            endTime: end,
            category: 'fitness',
            notes: meta.description,
            completed: alreadyCompleted,
            completedAt: alreadyCompleted ? new Date().toISOString() : undefined,
            reminderMinutesBefore: 15,
            linkedWorkoutDate: dateKey,
            createdAt: new Date().toISOString(),
          };
          nextEvents.push(created);
          syncedEvents.push(created);
        }

        return { ...prev, calendarEvents: nextEvents };
      });

      for (const ev of syncedEvents) {
        void syncCalendarEventToSupabase(ev);
      }
    },
    [commitSnapshot]
  );

  // --- Phase 7: Sleep Actions ---

  const logSleepEntry = useCallback(
    (input: {
      date: string;
      bedTime: string;
      wakeTime: string;
      quality: 1 | 2 | 3 | 4 | 5;
      notes: string;
    }) => {
      const durationHours =
        calculateSleepDurationHours(input.bedTime, input.wakeTime) ?? 7.5;
      const entry: SleepLogEntry = {
        date: input.date,
        bedTime: input.bedTime,
        wakeTime: input.wakeTime,
        durationHours,
        quality: input.quality,
        notes: input.notes.trim(),
        updatedAt: new Date().toISOString(),
      };

      const nextSnap = commitSnapshot((prev) => ({
        ...prev,
        wellness: {
          ...prev.wellness,
          sleepLogs: {
            ...prev.wellness.sleepLogs,
            [input.date]: entry,
          },
        },
      }));

      void syncWellnessWorkspaceToSupabase(nextSnap.wellness);
    },
    [commitSnapshot]
  );

  const deleteSleepEntry = useCallback(
    (dateKey: string) => {
      const nextSnap = commitSnapshot((prev) => {
        const copy = { ...prev.wellness.sleepLogs };
        delete copy[dateKey];
        return {
          ...prev,
          wellness: { ...prev.wellness, sleepLogs: copy },
        };
      });

      void syncWellnessWorkspaceToSupabase(nextSnap.wellness);
    },
    [commitSnapshot]
  );

  const getStudyMinutesForDate = useCallback(
    (dateKey: string = toDateKey(new Date())) => {
      const sessionMins = snapshot.studyPortal.sessions
        .filter((s) => s.date === dateKey)
        .reduce((sum, s) => sum + s.durationMinutes, 0);

      const studyBlockMins = getUnifiedBlocksForDate(
        snapshot.routineItems,
        snapshot.routineCompletions,
        snapshot.routineReschedules,
        snapshot.calendarEvents,
        dateKey
      )
        .filter((b) => b.category === 'study' && b.completed)
        .reduce((sum, b) => sum + computeDurationMinutes(b.startTime, b.endTime), 0);

      return sessionMins + studyBlockMins;
    },
    [
      snapshot.studyPortal.sessions,
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
    ]
  );

  const getCategoryProgressForDate = useCallback(
    (dateKey: string = toDateKey(new Date())) => {
      const categories: EventCategory[] = [
        'study',
        'fitness',
        'nutrition',
        'personal',
        'deadline',
        'routine',
        'wellness',
      ];
      const summary = {} as Record<EventCategory, CategoryProgressSummary>;
      for (const cat of categories) {
        summary[cat] = {
          category: cat,
          totalCount: 0,
          completedCount: 0,
          totalMinutes: 0,
          completedMinutes: 0,
        };
      }

      const blocks = getUnifiedBlocksForDate(
        snapshot.routineItems,
        snapshot.routineCompletions,
        snapshot.routineReschedules,
        snapshot.calendarEvents,
        dateKey
      );

      for (const b of blocks) {
        const mins = computeDurationMinutes(b.startTime, b.endTime);
        const target = summary[b.category];
        target.totalCount += 1;
        target.totalMinutes += mins;
        if (b.completed) {
          target.completedCount += 1;
          target.completedMinutes += mins;
        }
      }

      const sessionsOnDate = snapshot.studyPortal.sessions.filter((s) => s.date === dateKey);
      for (const sess of sessionsOnDate) {
        summary.study.totalCount += 1;
        summary.study.completedCount += 1;
        summary.study.totalMinutes += sess.durationMinutes;
        summary.study.completedMinutes += sess.durationMinutes;
      }

      const dayPlan = snapshot.nutrition.dayPlans[dateKey];
      if (dayPlan) {
        for (const meal of dayPlan.meals) {
          const alreadyOnCalendar =
            meal.linkedEventId &&
            snapshot.calendarEvents.some((e) => e.id === meal.linkedEventId);
          if (!alreadyOnCalendar) {
            summary.nutrition.totalCount += 1;
            if (meal.logged) summary.nutrition.completedCount += 1;
          }
        }
      }

      return summary;
    },
    [
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      snapshot.studyPortal.sessions,
      snapshot.nutrition.dayPlans,
    ]
  );

  const routineStreak = useMemo(
    () => calculateRoutineStreak(snapshot.routineItems, snapshot.routineCompletions),
    [snapshot.routineItems, snapshot.routineCompletions]
  );

  const exportData = useCallback(() => {
    const json = exportSnapshotJson(snapshot);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `lifetrack-backup-${toDateKey(new Date())}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [snapshot]);

  const resetAllData = useCallback(() => {
    hasLocalMutationRef.current = true;
    const fresh = resetSnapshot(supabaseUserId);
    const scopedFresh: AppDataSnapshot = supabaseUserId
      ? { ...fresh, profile: { ...fresh.profile, id: supabaseUserId } }
      : fresh;
    snapshotRef.current = scopedFresh;
    setSnapshot(scopedFresh);
    setSelectedDate(toDateKey(new Date()));
    setIsOnboardingOpen(true);
  }, [supabaseUserId]);

  const value = useMemo<LifeTrackContextValue>(
    () => ({
      snapshot,
      activeModule,
      setActiveModule,
      selectedDate,
      setSelectedDate,
      resolvedTheme,
      themePreference,
      setThemePreference,
      toggleTheme,
      isOnboardingOpen,
      setIsOnboardingOpen,
      syncState,
      supabaseUserEmail,
      signInWithSupabase,
      signUpWithSupabase,
      signOutSupabase,
      updateProfile,
      completeOnboarding,
      addRoutineItem,
      updateRoutineItem,
      deleteRoutineItem,
      toggleRoutineCompletion,
      rescheduleRoutineItem,
      addCalendarEvent,
      updateCalendarEvent,
      deleteCalendarEvent,
      toggleCalendarEventCompletion,
      addStudyCourse,
      updateStudyCourse,
      deleteStudyCourse,
      addStudyChapter,
      deleteStudyChapter,
      addStudyTopic,
      toggleStudyTopic,
      deleteStudyTopic,
      logStudySession,
      deleteStudySession,
      addAssignment,
      updateAssignmentStatus,
      deleteAssignment,
      addExam,
      toggleExamCompleted,
      deleteExam,
      scheduleRevision,
      toggleRevisionCompleted,
      deleteRevision,
      addSkill,
      addSkillMilestone,
      toggleSkillMilestone,
      logSkillPracticeMinutes,
      deleteSkill,
      getEffectiveDayPlan,
      regenerateNutritionDayPlan,
      replaceMealInPlan,
      updateMealPortion,
      toggleMealLogged,
      logFoodToMealSlot,
      addCustomFood,
      deleteCustomFood,
      toggleFavoriteFood,
      setDietOverride,
      addWaterIntake,
      toggleGroceryChecked,
      addCustomGroceryItem,
      removeCustomGroceryItem,
      clearCheckedGroceries,
      syncMealPlanToCalendar,
      setPreferredWorkoutTime,
      setWorkoutDayType,
      startWorkout,
      toggleWorkoutPause,
      incrementWorkoutElapsed,
      discardWorkoutDraft,
      toggleWarmupStep,
      toggleCooldownStep,
      updateDraftExerciseSet,
      addSetToDraftExercise,
      removeSetFromDraftExercise,
      replaceDraftExercise,
      completeAndSaveWorkout,
      deleteWorkoutSession,
      syncWeeklyWorkoutsToCalendar,
      logSleepEntry,
      deleteSleepEntry,
      activeReminders,
      dismissReminder,
      notificationPermission,
      requestNotificationPermission,
      routineStreak,
      getStudyMinutesForDate,
      getCategoryProgressForDate,
      exportData,
      resetAllData,
    }),
    [
      snapshot,
      activeModule,
      selectedDate,
      resolvedTheme,
      themePreference,
      setThemePreference,
      toggleTheme,
      isOnboardingOpen,
      syncState,
      supabaseUserEmail,
      signInWithSupabase,
      signUpWithSupabase,
      signOutSupabase,
      updateProfile,
      completeOnboarding,
      addRoutineItem,
      updateRoutineItem,
      deleteRoutineItem,
      toggleRoutineCompletion,
      rescheduleRoutineItem,
      addCalendarEvent,
      updateCalendarEvent,
      deleteCalendarEvent,
      toggleCalendarEventCompletion,
      addStudyCourse,
      updateStudyCourse,
      deleteStudyCourse,
      addStudyChapter,
      deleteStudyChapter,
      addStudyTopic,
      toggleStudyTopic,
      deleteStudyTopic,
      logStudySession,
      deleteStudySession,
      addAssignment,
      updateAssignmentStatus,
      deleteAssignment,
      addExam,
      toggleExamCompleted,
      deleteExam,
      scheduleRevision,
      toggleRevisionCompleted,
      deleteRevision,
      addSkill,
      addSkillMilestone,
      toggleSkillMilestone,
      logSkillPracticeMinutes,
      deleteSkill,
      getEffectiveDayPlan,
      regenerateNutritionDayPlan,
      replaceMealInPlan,
      updateMealPortion,
      toggleMealLogged,
      logFoodToMealSlot,
      addCustomFood,
      deleteCustomFood,
      toggleFavoriteFood,
      setDietOverride,
      addWaterIntake,
      toggleGroceryChecked,
      addCustomGroceryItem,
      removeCustomGroceryItem,
      clearCheckedGroceries,
      syncMealPlanToCalendar,
      setPreferredWorkoutTime,
      setWorkoutDayType,
      startWorkout,
      toggleWorkoutPause,
      incrementWorkoutElapsed,
      discardWorkoutDraft,
      toggleWarmupStep,
      toggleCooldownStep,
      updateDraftExerciseSet,
      addSetToDraftExercise,
      removeSetFromDraftExercise,
      replaceDraftExercise,
      completeAndSaveWorkout,
      deleteWorkoutSession,
      syncWeeklyWorkoutsToCalendar,
      logSleepEntry,
      deleteSleepEntry,
      activeReminders,
      dismissReminder,
      notificationPermission,
      requestNotificationPermission,
      routineStreak,
      getStudyMinutesForDate,
      getCategoryProgressForDate,
      exportData,
      resetAllData,
    ]
  );

  return <LifeTrackContext.Provider value={value}>{children}</LifeTrackContext.Provider>;
};

export function useLifeTrack(): LifeTrackContextValue {
  const ctx = useContext(LifeTrackContext);
  if (!ctx) throw new Error('useLifeTrack must be used inside LifeTrackProvider');
  return ctx;
}
