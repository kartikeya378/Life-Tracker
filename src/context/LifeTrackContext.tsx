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
  AssistantActionPayload,
  AssistantMessage,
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
  WellnessState,
  WorkoutSessionLog,
  WorkoutType,
} from '@/types/domain';
import {
  deleteCalendarEventFromSupabase,
  deleteRoutineItemFromSupabase,
  exportSnapshotJson,
  fetchFullWorkspaceFromSupabaseIfAuthenticated,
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
  // Phase 7: Sleep & Assistant actions
  logSleepEntry: (input: {
    date: string;
    bedTime: string;
    wakeTime: string;
    quality: 1 | 2 | 3 | 4 | 5;
    notes: string;
  }) => void;
  deleteSleepEntry: (dateKey: string) => void;
  appendAssistantMessages: (messages: Omit<AssistantMessage, 'id' | 'createdAt'>[]) => void;
  clearAssistantMessages: () => void;
  executeAssistantAction: (action: AssistantActionPayload) => string;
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

export const LifeTrackProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<AppDataSnapshot>(() => loadSnapshot());
  const [activeModule, setActiveModule] = useState<ModuleId>('overview');
  const [selectedDate, setSelectedDate] = useState<string>(() => toDateKey(new Date()));
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>(() => getSystemTheme());
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(
    () => !loadSnapshot().profile.onboardingCompleted
  );
  const [syncState, setSyncState] = useState<DatabaseSyncState>('idle');
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [supabaseUserEmail, setSupabaseUserEmail] = useState<string | null>(null);
  const activeUserIdRef = useRef<string | null>(null);

  const [dismissedReminderKeys, setDismissedReminderKeys] = useState<Set<string>>(() => new Set());
  const [firedBrowserReminderKeys, setFiredBrowserReminderKeys] = useState<Set<string>>(
    () => new Set()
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
      activeUserIdRef.current = userId;
      setSupabaseUserId(userId);
      setSupabaseUserEmail(email);

      const localScoped = loadSnapshot(userId);
      const localWithId: AppDataSnapshot = {
        ...localScoped,
        profile: { ...localScoped.profile, id: userId },
      };
      setSnapshot(localWithId);
      setIsOnboardingOpen(!localWithId.profile.onboardingCompleted);

      const cloudData = await fetchFullWorkspaceFromSupabaseIfAuthenticated();
      if (active && cloudData && activeUserIdRef.current === userId) {
        const nextSnap: AppDataSnapshot = {
          ...(cloudData as AppDataSnapshot),
          profile: {
            ...(cloudData.profile ?? localWithId.profile),
            id: userId,
          },
        };
        setSnapshot(nextSnap);
        setIsOnboardingOpen(!nextSnap.profile.onboardingCompleted);
      }
    };

    const resetToGuest = () => {
      activeUserIdRef.current = null;
      setSupabaseUserId(null);
      setSupabaseUserEmail(null);
      const guestSnap = loadSnapshot(null);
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
        await applyAuthenticatedUser(session.user.id, session.user.email ?? null);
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

    for (const alert of newlyDue) {
      new window.Notification(`LifeTrack AI Reminder: ${alert.title}`, {
        body: `Scheduled at ${alert.startTime}`,
      });
    }
    setFiredBrowserReminderKeys((prev) => {
      const next = new Set(prev);
      for (const a of newlyDue) next.add(a.key);
      return next;
    });
  }, [activeReminders, notificationPermission, firedBrowserReminderKeys]);

  const dismissReminder = useCallback((key: string) => {
    setDismissedReminderKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  }, []);

  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await window.Notification.requestPermission();
    setNotificationPermission(perm);
  }, []);

  const updateProfile = useCallback(async (patch: Partial<UserProfile>) => {
    setSyncState('saving');
    let nextProfile: UserProfile | null = null;
    let nextStudyPortal: StudyPortalState | null = null;
    let studyChanged = false;

    setSnapshot((prev) => {
      const merged: UserProfile = {
        ...prev.profile,
        ...patch,
        dailyFocusHours:
          patch.dailyStudyHours !== undefined && patch.dailyStudyHours !== null
            ? patch.dailyStudyHours
            : patch.dailyFocusHours ?? prev.profile.dailyFocusHours,
        updatedAt: new Date().toISOString(),
      };
      nextProfile = merged;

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
      nextStudyPortal = updatedStudy;

      return { ...prev, profile: merged, studyPortal: updatedStudy };
    });

    if (nextProfile) {
      const result = await syncProfileToSupabaseIfAuthenticated(nextProfile);
      if (studyChanged && nextStudyPortal) {
        await syncStudyWorkspaceToSupabase(nextStudyPortal);
      }
      setSyncState(result.synced ? 'saved-cloud' : 'saved-local');
    }
  }, []);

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
        setSupabaseUserId(data.user.id);
        setSupabaseUserEmail(data.user.email ?? email);
        const scopedSnap: AppDataSnapshot = {
          ...snapshot,
          profile: { ...snapshot.profile, id: data.user.id },
        };
        setSnapshot(scopedSnap);
        await syncFullSnapshotToSupabase(scopedSnap);
        return { error: null };
      }
      return {
        error: null,
        notice: 'Account created! Please confirm your email address, then sign in.',
      };
    },
    [snapshot]
  );

  const signOutSupabase = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    activeUserIdRef.current = null;
    setSupabaseUserId(null);
    setSupabaseUserEmail(null);
    const guestSnap = loadSnapshot(null);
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
      setSnapshot((prev) => ({
        ...prev,
        routineItems: [...prev.routineItems, newItem],
      }));
      void syncRoutineItemToSupabase(newItem);
    },
    []
  );

  const updateRoutineItem = useCallback((id: string, patch: Partial<RoutineItem>) => {
    let updatedItem: RoutineItem | null = null;
    setSnapshot((prev) => ({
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
  }, []);

  const deleteRoutineItem = useCallback((id: string) => {
    setSnapshot((prev) => {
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
  }, []);

  const toggleRoutineCompletion = useCallback(
    (routineId: string, dateKey: string = selectedDate) => {
      let nextCompletedState = false;
      setSnapshot((prev) => {
        const current = prev.routineCompletions[dateKey] ?? [];
        const exists = current.includes(routineId);
        nextCompletedState = !exists;
        const nextForDate = exists
          ? current.filter((id) => id !== routineId)
          : [...current, routineId];

        return {
          ...prev,
          routineCompletions: {
            ...prev.routineCompletions,
            [dateKey]: nextForDate,
          },
          calendarEvents: prev.calendarEvents.map((ev) =>
            ev.linkedRoutineId === routineId && ev.date === dateKey
              ? {
                  ...ev,
                  completed: nextCompletedState,
                  completedAt: nextCompletedState ? new Date().toISOString() : undefined,
                }
              : ev
          ),
        };
      });
      void syncRoutineCompletionToSupabase(routineId, dateKey, nextCompletedState);
    },
    [selectedDate]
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
      setSnapshot((prev) => ({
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
    []
  );

  const addCalendarEvent = useCallback(
    (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'completed' | 'completedAt'>) => {
      const newEvent: CalendarEvent = {
        ...event,
        id: generateId('ev'),
        completed: false,
        createdAt: new Date().toISOString(),
      };
      setSnapshot((prev) => ({
        ...prev,
        calendarEvents: [...prev.calendarEvents, newEvent],
      }));
      void syncCalendarEventToSupabase(newEvent);
    },
    []
  );

  const updateCalendarEvent = useCallback((id: string, patch: Partial<CalendarEvent>) => {
    let updatedEvent: CalendarEvent | null = null;
    setSnapshot((prev) => ({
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
  }, []);

  const deleteCalendarEvent = useCallback((id: string) => {
    setSnapshot((prev) => ({
      ...prev,
      calendarEvents: prev.calendarEvents.filter((ev) => ev.id !== id),
    }));
    void deleteCalendarEventFromSupabase(id);
  }, []);

  const toggleCalendarEventCompletion = useCallback((eventId: string) => {
    let updatedEvent: CalendarEvent | null = null;
    let studyPortalChanged: StudyPortalState | null = null;
    let nutritionChanged: NutritionState | null = null;

    setSnapshot((prev) => {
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
        void syncRoutineCompletionToSupabase(target.linkedRoutineId, target.date, nextDone);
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
    if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    if (studyPortalChanged) void syncStudyWorkspaceToSupabase(studyPortalChanged);
    if (nutritionChanged) void syncNutritionWorkspaceToSupabase(nutritionChanged);
  }, []);

  // --- Phase 4: Study Portal Helpers ---

  const updateStudyPortal = useCallback(
    (updater: (prev: StudyPortalState, snapshot: AppDataSnapshot) => StudyPortalState) => {
      let nextStudy: StudyPortalState | null = null;
      setSnapshot((prev) => {
        nextStudy = updater(prev.studyPortal, prev);
        return { ...prev, studyPortal: nextStudy };
      });
      if (nextStudy) {
        void syncStudyWorkspaceToSupabase(nextStudy);
      }
    },
    []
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
      let nextStudy: StudyPortalState | null = null;
      let nextProfile: UserProfile | null = null;

      setSnapshot((prev) => {
        nextStudy = { ...prev.studyPortal, courses: [...prev.studyPortal.courses, newCourse] };
        nextProfile = {
          ...prev.profile,
          subjects: [
            ...prev.profile.subjects,
            { id, name: course.name, learningGoal: course.learningGoal || 'Build mastery' },
          ],
          updatedAt: new Date().toISOString(),
        };
        return { ...prev, profile: nextProfile, studyPortal: nextStudy };
      });

      if (nextProfile) void syncProfileToSupabaseIfAuthenticated(nextProfile);
      if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
    },
    []
  );

  const updateStudyCourse = useCallback((id: string, patch: Partial<StudyCourse>) => {
    let nextStudy: StudyPortalState | null = null;
    let nextProfile: UserProfile | null = null;

    setSnapshot((prev) => {
      const courses = prev.studyPortal.courses.map((c) => (c.id === id ? { ...c, ...patch } : c));
      nextStudy = { ...prev.studyPortal, courses };
      nextProfile = {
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
      };
      return { ...prev, profile: nextProfile, studyPortal: nextStudy };
    });

    if (nextProfile) void syncProfileToSupabaseIfAuthenticated(nextProfile);
    if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
  }, []);

  const deleteStudyCourse = useCallback((id: string) => {
    let nextStudy: StudyPortalState | null = null;
    let nextProfile: UserProfile | null = null;

    setSnapshot((prev) => {
      nextStudy = {
        ...prev.studyPortal,
        courses: prev.studyPortal.courses.filter((c) => c.id !== id),
      };
      nextProfile = {
        ...prev.profile,
        subjects: prev.profile.subjects.filter((s) => s.id !== id),
        updatedAt: new Date().toISOString(),
      };
      return { ...prev, profile: nextProfile, studyPortal: nextStudy };
    });

    if (nextProfile) void syncProfileToSupabaseIfAuthenticated(nextProfile);
    if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
  }, []);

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
      let nextStudy: StudyPortalState | null = null;
      let newEvent: CalendarEvent | null = null;

      setSnapshot((prev) => {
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
        nextStudy = {
          ...prev.studyPortal,
          assignments: [...prev.studyPortal.assignments, assignment],
        };
        return {
          ...prev,
          studyPortal: nextStudy,
          calendarEvents: newEvent ? [...prev.calendarEvents, newEvent] : prev.calendarEvents,
        };
      });

      if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
      if (newEvent) void syncCalendarEventToSupabase(newEvent);
    },
    []
  );

  const updateAssignmentStatus = useCallback((id: string, status: AssignmentStatus) => {
    let nextStudy: StudyPortalState | null = null;
    let updatedEvent: CalendarEvent | null = null;

    setSnapshot((prev) => {
      const target = prev.studyPortal.assignments.find((a) => a.id === id);
      const isDone = status === 'completed';
      nextStudy = {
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

    if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
    if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
  }, []);

  const deleteAssignment = useCallback((id: string) => {
    let nextStudy: StudyPortalState | null = null;
    let removedEventId: string | undefined;

    setSnapshot((prev) => {
      const target = prev.studyPortal.assignments.find((a) => a.id === id);
      removedEventId = target?.linkedEventId;
      nextStudy = {
        ...prev.studyPortal,
        assignments: prev.studyPortal.assignments.filter((a) => a.id !== id),
      };
      return {
        ...prev,
        studyPortal: nextStudy,
        calendarEvents: removedEventId
          ? prev.calendarEvents.filter((ev) => ev.id !== removedEventId)
          : prev.calendarEvents,
      };
    });

    if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
    if (removedEventId) void deleteCalendarEventFromSupabase(removedEventId);
  }, []);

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
      let nextStudy: StudyPortalState | null = null;
      let newEvent: CalendarEvent | null = null;

      setSnapshot((prev) => {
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
        nextStudy = {
          ...prev.studyPortal,
          exams: [...prev.studyPortal.exams, exam],
        };
        return {
          ...prev,
          studyPortal: nextStudy,
          calendarEvents: newEvent ? [...prev.calendarEvents, newEvent] : prev.calendarEvents,
        };
      });

      if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
      if (newEvent) void syncCalendarEventToSupabase(newEvent);
    },
    []
  );

  const toggleExamCompleted = useCallback((id: string) => {
    let nextStudy: StudyPortalState | null = null;
    let updatedEvent: CalendarEvent | null = null;

    setSnapshot((prev) => {
      const target = prev.studyPortal.exams.find((e) => e.id === id);
      if (!target) return prev;
      const nextDone = !target.completed;
      nextStudy = {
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

    if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
    if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
  }, []);

  const deleteExam = useCallback((id: string) => {
    let nextStudy: StudyPortalState | null = null;
    let removedEventId: string | undefined;

    setSnapshot((prev) => {
      const target = prev.studyPortal.exams.find((e) => e.id === id);
      removedEventId = target?.linkedEventId;
      nextStudy = {
        ...prev.studyPortal,
        exams: prev.studyPortal.exams.filter((e) => e.id !== id),
      };
      return {
        ...prev,
        studyPortal: nextStudy,
        calendarEvents: removedEventId
          ? prev.calendarEvents.filter((ev) => ev.id !== removedEventId)
          : prev.calendarEvents,
      };
    });

    if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
    if (removedEventId) void deleteCalendarEventFromSupabase(removedEventId);
  }, []);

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
      let nextStudy: StudyPortalState | null = null;
      let newEvent: CalendarEvent | null = null;

      setSnapshot((prev) => {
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
        nextStudy = {
          ...prev.studyPortal,
          revisions: [...prev.studyPortal.revisions, rev],
        };
        return {
          ...prev,
          studyPortal: nextStudy,
          calendarEvents: [...prev.calendarEvents, newEvent],
        };
      });

      if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
      if (newEvent) void syncCalendarEventToSupabase(newEvent);
    },
    []
  );

  const toggleRevisionCompleted = useCallback((id: string) => {
    let nextStudy: StudyPortalState | null = null;
    let updatedEvent: CalendarEvent | null = null;

    setSnapshot((prev) => {
      const target = prev.studyPortal.revisions.find((r) => r.id === id);
      if (!target) return prev;
      const nextDone = !target.completed;
      nextStudy = {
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

    if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
    if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
  }, []);

  const deleteRevision = useCallback((id: string) => {
    let nextStudy: StudyPortalState | null = null;
    let removedEventId: string | undefined;

    setSnapshot((prev) => {
      const target = prev.studyPortal.revisions.find((r) => r.id === id);
      removedEventId = target?.linkedEventId;
      nextStudy = {
        ...prev.studyPortal,
        revisions: prev.studyPortal.revisions.filter((r) => r.id !== id),
      };
      return {
        ...prev,
        studyPortal: nextStudy,
        calendarEvents: removedEventId
          ? prev.calendarEvents.filter((ev) => ev.id !== removedEventId)
          : prev.calendarEvents,
      };
    });

    if (nextStudy) void syncStudyWorkspaceToSupabase(nextStudy);
    if (removedEventId) void deleteCalendarEventFromSupabase(removedEventId);
  }, []);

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
      let nextNut: NutritionState | null = null;
      setSnapshot((prev) => {
        nextNut = updater(prev.nutrition, prev);
        return { ...prev, nutrition: nextNut };
      });
      if (nextNut) void syncNutritionWorkspaceToSupabase(nextNut);
    },
    []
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
      let nextNut: NutritionState | null = null;
      setSnapshot((prev) => {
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
        nextNut = {
          ...prev.nutrition,
          dayPlans: {
            ...prev.nutrition.dayPlans,
            [dateKey]: updatedPlan,
          },
        };
        return { ...prev, nutrition: nextNut };
      });
      if (nextNut) void syncNutritionWorkspaceToSupabase(nextNut);
    },
    []
  );

  const regenerateNutritionDayPlan = useCallback(
    (dateKey: string, variantSeed: number) => {
      let nextNut: NutritionState | null = null;
      const updatedEvents: CalendarEvent[] = [];

      setSnapshot((prev) => {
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
        nextNut = {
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
      if (nextNut) void syncNutritionWorkspaceToSupabase(nextNut);
      for (const ev of updatedEvents) void syncCalendarEventToSupabase(ev);
    },
    []
  );

  const replaceMealInPlan = useCallback(
    (dateKey: string, mealId: string, newFoodId: string) => {
      let updatedEvent: CalendarEvent | null = null;
      let nextNut: NutritionState | null = null;

      setSnapshot((prev) => {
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

        nextNut = {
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

      if (nextNut) void syncNutritionWorkspaceToSupabase(nextNut);
      if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
    },
    []
  );

  const updateMealPortion = useCallback((dateKey: string, mealId: string, portionMultiplier: number) => {
    const clamped = Math.max(0.5, Math.min(3, Math.round(portionMultiplier * 4) / 4));
    let nextNut: NutritionState | null = null;
    let updatedEvent: CalendarEvent | null = null;

    setSnapshot((prev) => {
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

      nextNut = {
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

    if (nextNut) void syncNutritionWorkspaceToSupabase(nextNut);
    if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
  }, []);

  const toggleMealLogged = useCallback((dateKey: string, mealId: string) => {
    let nextNut: NutritionState | null = null;
    let updatedEvent: CalendarEvent | null = null;

    setSnapshot((prev) => {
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

      nextNut = {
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

    if (nextNut) void syncNutritionWorkspaceToSupabase(nextNut);
    if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
  }, []);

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
      let nextNut: NutritionState | null = null;
      setSnapshot((prev) => {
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

        nextNut = {
          ...prev.nutrition,
          customFoods: remainingCustom,
          favoriteFoodIds: prev.nutrition.favoriteFoodIds.filter((id) => id !== foodId),
          dayPlans: cleanedDayPlans,
        };
        return { ...prev, nutrition: nextNut };
      });
      if (nextNut) void syncNutritionWorkspaceToSupabase(nextNut);
    },
    []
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

  const syncMealPlanToCalendar = useCallback((dateKey: string) => {
    let nextNut: NutritionState | null = null;
    const syncedEvents: CalendarEvent[] = [];

    setSnapshot((prev) => {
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

      nextNut = {
        ...prev.nutrition,
        dayPlans: {
          ...prev.nutrition.dayPlans,
          [dateKey]: { ...basePlan, meals: updatedMeals },
        },
      };

      return { ...prev, nutrition: nextNut, calendarEvents: nextEvents };
    });

    if (nextNut) void syncNutritionWorkspaceToSupabase(nextNut);
    for (const ev of syncedEvents) {
      void syncCalendarEventToSupabase(ev);
    }
  }, []);

  // --- Phase 6: Home Workout & Fitness Actions ---

  const updateFitness = useCallback(
    (updater: (prev: FitnessState, full: AppDataSnapshot) => FitnessState) => {
      let nextFit: FitnessState | null = null;
      setSnapshot((prev) => {
        nextFit = updater(prev.fitness, prev);
        return { ...prev, fitness: nextFit };
      });
      if (nextFit) void syncFitnessWorkspaceToSupabase(nextFit);
    },
    []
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

  const startWorkout = useCallback((dateKey: string, workoutType: WorkoutType) => {
    let nextFit: FitnessState | null = null;
    setSnapshot((prev) => {
      const draft = createWorkoutDraft(dateKey, workoutType, prev.profile);
      nextFit = { ...prev.fitness, activeDraft: draft };
      return { ...prev, fitness: nextFit };
    });
    if (nextFit) void syncFitnessWorkspaceToSupabase(nextFit);
  }, []);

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

  const incrementWorkoutElapsed = useCallback((seconds: number) => {
    setSnapshot((prev) => {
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
  }, []);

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

  const completeAndSaveWorkout = useCallback((notes: string): WorkoutSessionLog | null => {
    let savedLog: WorkoutSessionLog | null = null;
    let nextFit: FitnessState | null = null;
    let syncedEvent: CalendarEvent | null = null;

    setSnapshot((prev) => {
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

      nextFit = {
        ...prev.fitness,
        activeDraft: null,
        sessions: [savedLog, ...prev.fitness.sessions],
      };

      return { ...prev, fitness: nextFit, calendarEvents: nextEvents };
    });

    if (nextFit) void syncFitnessWorkspaceToSupabase(nextFit);
    if (syncedEvent) void syncCalendarEventToSupabase(syncedEvent);
    return savedLog;
  }, []);

  const deleteWorkoutSession = useCallback((sessionId: string) => {
    let nextFit: FitnessState | null = null;
    let updatedEvent: CalendarEvent | null = null;

    setSnapshot((prev) => {
      const target = prev.fitness.sessions.find((s) => s.id === sessionId);
      const remaining = prev.fitness.sessions.filter((s) => s.id !== sessionId);
      const stillHasWorkoutOnDay = target
        ? remaining.some((s) => s.date === target.date)
        : false;

      nextFit = {
        ...prev.fitness,
        sessions: remaining,
      };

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

      return { ...prev, fitness: nextFit, calendarEvents: nextEvents };
    });

    if (nextFit) void syncFitnessWorkspaceToSupabase(nextFit);
    if (updatedEvent) void syncCalendarEventToSupabase(updatedEvent);
  }, []);

  const syncWeeklyWorkoutsToCalendar = useCallback((anchorDateKey: string) => {
    const syncedEvents: CalendarEvent[] = [];

    setSnapshot((prev) => {
      const weekDates = getWeekDates(anchorDateKey);
      let nextEvents = [...prev.calendarEvents];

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
  }, []);

  // --- Phase 7: Sleep & Assistant Actions ---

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

      let nextWellness: WellnessState | null = null;
      let nextMessages: AssistantMessage[] = [];

      setSnapshot((prev) => {
        nextWellness = {
          ...prev.wellness,
          sleepLogs: {
            ...prev.wellness.sleepLogs,
            [input.date]: entry,
          },
        };
        nextMessages = prev.assistantMessages;
        return { ...prev, wellness: nextWellness };
      });

      if (nextWellness) {
        void syncWellnessWorkspaceToSupabase(nextWellness, nextMessages);
      }
    },
    []
  );

  const deleteSleepEntry = useCallback((dateKey: string) => {
    let nextWellness: WellnessState | null = null;
    let nextMessages: AssistantMessage[] = [];

    setSnapshot((prev) => {
      const copy = { ...prev.wellness.sleepLogs };
      delete copy[dateKey];
      nextWellness = { ...prev.wellness, sleepLogs: copy };
      nextMessages = prev.assistantMessages;
      return { ...prev, wellness: nextWellness };
    });

    if (nextWellness) {
      void syncWellnessWorkspaceToSupabase(nextWellness, nextMessages);
    }
  }, []);

  const appendAssistantMessages = useCallback(
    (messages: Omit<AssistantMessage, 'id' | 'createdAt'>[]) => {
      let nextWellness: WellnessState | null = null;
      let nextMessages: AssistantMessage[] = [];

      setSnapshot((prev) => {
        const added: AssistantMessage[] = messages.map((m) => ({
          ...m,
          id: generateId('msg'),
          createdAt: new Date().toISOString(),
        }));
        nextMessages = [...prev.assistantMessages, ...added].slice(-50);
        nextWellness = prev.wellness;
        return { ...prev, assistantMessages: nextMessages };
      });

      if (nextWellness) {
        void syncWellnessWorkspaceToSupabase(nextWellness, nextMessages);
      }
    },
    []
  );

  const clearAssistantMessages = useCallback(() => {
    let nextWellness: WellnessState | null = null;
    setSnapshot((prev) => {
      nextWellness = prev.wellness;
      return { ...prev, assistantMessages: [] };
    });
    if (nextWellness) {
      void syncWellnessWorkspaceToSupabase(nextWellness, []);
    }
  }, []);

  const executeAssistantAction = useCallback(
    (action: AssistantActionPayload): string => {
      switch (action.type) {
        case 'add_calendar_blocks': {
          for (const blk of action.blocks) {
            addCalendarEvent({
              title: blk.title,
              date: blk.date,
              startTime: blk.startTime,
              endTime: blk.endTime,
              category: blk.category,
              notes: blk.notes,
              reminderMinutesBefore: 10,
            });
          }
          return `Added ${action.blocks.length} ${
            action.blocks.length === 1 ? 'block' : 'blocks'
          } to your Calendar.`;
        }
        case 'reschedule_missed': {
          for (const r of action.reschedules) {
            rescheduleRoutineItem(
              r.routineItemId,
              r.fromDate,
              r.toDate,
              r.startTime,
              r.endTime
            );
          }
          return `Rescheduled ${action.reschedules.length} missed ${
            action.reschedules.length === 1 ? 'activity' : 'activities'
          }.`;
        }
        case 'add_routine_tasks': {
          for (const t of action.tasks) {
            addRoutineItem({
              title: t.title,
              block: t.block,
              category: t.category,
              scheduledTime: t.scheduledTime,
              endTime: t.endTime,
              recurrence: t.recurrence,
              recurrenceDays: [],
              specificDate: t.recurrence === 'once' ? toDateKey(new Date()) : undefined,
              reminderMinutesBefore: 10,
            });
          }
          return `Added ${action.tasks.length} tasks to your Daily Routine Tracker.`;
        }
        case 'start_workout': {
          startWorkout(action.date, action.workoutType);
          setActiveModule('fitness');
          return 'Started workout session.';
        }
        case 'navigate': {
          setActiveModule(action.module);
          return `Opened ${action.module}.`;
        }
      }
    },
    [addCalendarEvent, rescheduleRoutineItem, addRoutineItem, startWorkout]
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
    anchor.download = `lifetrack-ai-backup-${toDateKey(new Date())}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }, [snapshot]);

  const resetAllData = useCallback(() => {
    const fresh = resetSnapshot(supabaseUserId);
    const scopedFresh: AppDataSnapshot = supabaseUserId
      ? { ...fresh, profile: { ...fresh.profile, id: supabaseUserId } }
      : fresh;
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
      appendAssistantMessages,
      clearAssistantMessages,
      executeAssistantAction,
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
      appendAssistantMessages,
      clearAssistantMessages,
      executeAssistantAction,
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
