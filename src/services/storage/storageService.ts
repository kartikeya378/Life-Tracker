import {
  AppDataSnapshot,
  CalendarEvent,
  FitnessState,
  NutritionState,
  RoutineCompletionsMap,
  RoutineItem,
  RoutineReschedule,
  StudyCourse,
  StudyPortalState,
  UserProfile,
  WellnessState,
} from '@/types/domain';
import { computeDurationMinutes, computeEndTime } from '@/utils/schedule';
import {
  createEmptyFitnessState,
  createEmptyNutritionState,
  createEmptyProfile,
  createEmptyStudyPortal,
  createEmptyWellnessState,
  createInitialSnapshot,
} from './seedData';
import { supabase } from './supabaseClient';

const LEGACY_STORAGE_KEY = 'lifetrack_ai_snapshot_v1';

export function getScopedStorageKey(userId?: string | null): string {
  return userId ? `${LEGACY_STORAGE_KEY}_user_${userId}` : `${LEGACY_STORAGE_KEY}_guest`;
}

function normalizeProfile(raw: Partial<UserProfile> | undefined): UserProfile {
  const base = createEmptyProfile();
  if (!raw) return base;

  const wasUncompletedSeed =
    raw.onboardingCompleted === false && raw.fullName === 'Alex Rivera';

  return {
    ...base,
    ...raw,
    fullName: wasUncompletedSeed ? '' : raw.fullName ?? '',
    role: wasUncompletedSeed ? '' : raw.role ?? '',
    primaryGoals: wasUncompletedSeed
      ? []
      : Array.isArray(raw.primaryGoals)
      ? raw.primaryGoals
      : [],
    availableEquipment: Array.isArray(raw.availableEquipment) ? raw.availableEquipment : [],
    foodAllergies: Array.isArray(raw.foodAllergies) ? raw.foodAllergies : [],
    subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
    collegeWorkSchedule: {
      ...base.collegeWorkSchedule,
      ...(raw.collegeWorkSchedule ?? {}),
      days: Array.isArray(raw.collegeWorkSchedule?.days)
        ? raw.collegeWorkSchedule.days
        : base.collegeWorkSchedule.days,
    },
  };
}

function normalizeRoutineItem(raw: Partial<RoutineItem>): RoutineItem {
  const start = raw.scheduledTime ?? '08:00';
  const end = raw.endTime ?? computeEndTime(start, raw.durationMinutes ?? 30);
  const duration = computeDurationMinutes(start, end);
  return {
    id: raw.id ?? `rt-${Date.now()}`,
    title: raw.title ?? '',
    block: raw.block ?? 'morning',
    category: raw.category ?? 'routine',
    scheduledTime: start,
    endTime: end,
    durationMinutes: duration,
    recurrence: raw.recurrence ?? 'daily',
    recurrenceDays: Array.isArray(raw.recurrenceDays) ? raw.recurrenceDays : [],
    specificDate: raw.specificDate,
    reminderMinutesBefore:
      raw.reminderMinutesBefore === undefined ? null : raw.reminderMinutesBefore,
    isActive: raw.isActive ?? true,
    createdAt: raw.createdAt ?? new Date().toISOString(),
  };
}

function normalizeCalendarEvent(raw: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: raw.id ?? `ev-${Date.now()}`,
    title: raw.title ?? '',
    date: raw.date ?? new Date().toISOString().slice(0, 10),
    startTime: raw.startTime ?? '09:00',
    endTime: raw.endTime ?? '10:00',
    category: raw.category ?? 'personal',
    notes: raw.notes ?? '',
    completed: Boolean(raw.completed),
    completedAt: raw.completedAt,
    reminderMinutesBefore:
      raw.reminderMinutesBefore === undefined ? null : raw.reminderMinutesBefore,
    linkedRoutineId: raw.linkedRoutineId,
    linkedMealId: raw.linkedMealId,
    linkedWorkoutDate: raw.linkedWorkoutDate,
    createdAt: raw.createdAt ?? new Date().toISOString(),
  };
}

function normalizeStudyPortal(
  raw: Partial<StudyPortalState> | undefined,
  profile: UserProfile
): StudyPortalState {
  const base = createEmptyStudyPortal();
  const courses: StudyCourse[] = Array.isArray(raw?.courses)
    ? raw!.courses.map((c) => ({
        ...c,
        code: c.code ?? '',
        color: c.color ?? 'brand',
        targetHoursPerWeek: c.targetHoursPerWeek ?? 4,
        chapters: Array.isArray(c.chapters) ? c.chapters : [],
      }))
    : [];

  const existingIds = new Set(courses.map((c) => c.id));
  const existingNames = new Set(courses.map((c) => c.name.trim().toLowerCase()));
  for (const subj of profile.subjects) {
    if (!existingIds.has(subj.id) && !existingNames.has(subj.name.trim().toLowerCase())) {
      courses.push({
        id: subj.id,
        name: subj.name,
        code: '',
        color: 'brand',
        learningGoal: subj.learningGoal,
        targetHoursPerWeek: 4,
        chapters: [],
        createdAt: new Date().toISOString(),
      });
    }
  }

  return {
    courses,
    sessions: Array.isArray(raw?.sessions) ? raw!.sessions : base.sessions,
    assignments: Array.isArray(raw?.assignments) ? raw!.assignments : base.assignments,
    exams: Array.isArray(raw?.exams) ? raw!.exams : base.exams,
    revisions: Array.isArray(raw?.revisions) ? raw!.revisions : base.revisions,
    skills: Array.isArray(raw?.skills) ? raw!.skills : base.skills,
  };
}

function normalizeNutrition(raw: Partial<NutritionState> | undefined): NutritionState {
  const base = createEmptyNutritionState();
  if (!raw) return base;
  return {
    dietOverride: raw.dietOverride ?? '',
    dayPlans: raw.dayPlans && typeof raw.dayPlans === 'object' ? raw.dayPlans : {},
    waterIntakeMl:
      raw.waterIntakeMl && typeof raw.waterIntakeMl === 'object' ? raw.waterIntakeMl : {},
    customFoods: Array.isArray(raw.customFoods) ? raw.customFoods : [],
    favoriteFoodIds: Array.isArray(raw.favoriteFoodIds) ? raw.favoriteFoodIds : [],
    checkedGroceryItems: Array.isArray(raw.checkedGroceryItems) ? raw.checkedGroceryItems : [],
    customGroceryItems: Array.isArray(raw.customGroceryItems) ? raw.customGroceryItems : [],
  };
}

function normalizeFitness(raw: Partial<FitnessState> | undefined): FitnessState {
  const base = createEmptyFitnessState();
  if (!raw) return base;
  return {
    preferredWorkoutTime: raw.preferredWorkoutTime ?? base.preferredWorkoutTime,
    customDayTypes:
      raw.customDayTypes && typeof raw.customDayTypes === 'object' ? raw.customDayTypes : {},
    activeDraft: raw.activeDraft ?? null,
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
  };
}

function normalizeWellness(raw: Partial<WellnessState> | undefined): WellnessState {
  const base = createEmptyWellnessState();
  if (!raw) return base;
  return {
    sleepLogs: raw.sleepLogs && typeof raw.sleepLogs === 'object' ? raw.sleepLogs : {},
  };
}

export function loadSnapshot(userId?: string | null): AppDataSnapshot {
  const key = getScopedStorageKey(userId);
  try {
    let raw = window.localStorage.getItem(key);
    if (!raw && !userId) {
      // Migrate legacy Phase 1-7 single-user guest key once
      const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) {
        raw = legacy;
        window.localStorage.setItem(key, legacy);
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }
    if (!raw) {
      const initial = createInitialSnapshot();
      saveSnapshot(initial, userId);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataSnapshot>;
    const profile = normalizeProfile(parsed.profile);
    return {
      version: 7,
      profile: userId ? { ...profile, id: userId } : profile,
      routineItems: Array.isArray(parsed.routineItems)
        ? parsed.routineItems.map(normalizeRoutineItem)
        : [],
      routineCompletions:
        parsed.routineCompletions && typeof parsed.routineCompletions === 'object'
          ? parsed.routineCompletions
          : {},
      routineReschedules: Array.isArray(parsed.routineReschedules)
        ? parsed.routineReschedules
        : [],
      calendarEvents: Array.isArray(parsed.calendarEvents)
        ? parsed.calendarEvents.map(normalizeCalendarEvent)
        : [],
      studyPortal: normalizeStudyPortal(parsed.studyPortal, profile),
      nutrition: normalizeNutrition(parsed.nutrition),
      fitness: normalizeFitness(parsed.fitness),
      wellness: normalizeWellness(parsed.wellness),
    };
  } catch {
    const initial = createInitialSnapshot();
    saveSnapshot(initial, userId);
    return initial;
  }
}

export function saveSnapshot(snapshot: AppDataSnapshot, userId?: string | null): void {
  try {
    window.localStorage.setItem(getScopedStorageKey(userId), JSON.stringify(snapshot));
  } catch (err) {
    console.error('Failed to persist LifeTrack snapshot:', err);
  }
}

export function clearScopedSnapshot(userId?: string | null): void {
  try {
    window.localStorage.removeItem(getScopedStorageKey(userId));
  } catch {
    // Ignore storage removal errors
  }
}

export function resetSnapshot(userId?: string | null): AppDataSnapshot {
  const fresh = createInitialSnapshot();
  if (userId) fresh.profile.id = userId;
  saveSnapshot(fresh, userId);
  return fresh;
}

export function exportSnapshotJson(snapshot: AppDataSnapshot): string {
  return JSON.stringify(snapshot, null, 2);
}

export interface SupabaseSyncResult {
  synced: boolean;
  reason?: string;
}

let cloudWriteQueue: Promise<unknown> = Promise.resolve();
let pendingCloudWrites = 0;

export function getPendingCloudWriteCount(): number {
  return pendingCloudWrites;
}

function enqueueCloudWrite<T>(task: () => Promise<T>): Promise<T> {
  pendingCloudWrites += 1;
  const next = cloudWriteQueue.then(task, task);
  cloudWriteQueue = next.then(
    () => {
      pendingCloudWrites = Math.max(0, pendingCloudWrites - 1);
    },
    () => {
      pendingCloudWrites = Math.max(0, pendingCloudWrites - 1);
    }
  );
  return next;
}

async function getAuthenticatedUserId(): Promise<string | null> {
  if (!supabase) return null;
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user?.id) return session.user.id;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user?.id ?? null;
  } catch {
    return null;
  }
}

export function syncProfileToSupabaseIfAuthenticated(
  profile: UserProfile
): Promise<SupabaseSyncResult> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return { synced: false, reason: 'local-only' };
    const userId = await getAuthenticatedUserId();
    if (!userId) return { synced: false, reason: 'not-signed-in' };

    const { error } = await supabase.from('profiles').upsert({
      id: userId,
      full_name: profile.fullName,
      role: profile.role,
      age: profile.age,
      height_cm: profile.heightCm,
      weight_kg: profile.weightKg,
      fitness_goal: profile.fitnessGoal,
      workout_experience: profile.workoutExperience,
      available_equipment: profile.availableEquipment,
      dietary_preference: profile.dietaryPreference,
      food_allergies: profile.foodAllergies,
      wake_time: profile.wakeTime,
      sleep_time: profile.sleepTime,
      college_work_schedule: profile.collegeWorkSchedule,
      daily_study_hours: profile.dailyStudyHours,
      daily_focus_hours: profile.dailyFocusHours,
      subjects: profile.subjects,
      primary_goals: profile.primaryGoals,
      onboarding_completed: profile.onboardingCompleted,
      theme_preference: profile.themePreference,
      updated_at: new Date().toISOString(),
    });
    if (error) console.error('Supabase profile sync failed:', error.message);
    return error ? { synced: false, reason: error.message } : { synced: true };
  });
}

export function syncStudyWorkspaceToSupabase(
  studyPortal: StudyPortalState
): Promise<SupabaseSyncResult> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return { synced: false, reason: 'local-only' };
    const userId = await getAuthenticatedUserId();
    if (!userId) return { synced: false, reason: 'not-signed-in' };

    const { error } = await supabase.from('study_workspaces').upsert({
      user_id: userId,
      courses: studyPortal.courses,
      sessions: studyPortal.sessions,
      assignments: studyPortal.assignments,
      exams: studyPortal.exams,
      revisions: studyPortal.revisions,
      skills: studyPortal.skills,
      updated_at: new Date().toISOString(),
    });
    if (error) console.error('Supabase study sync failed:', error.message);
    return error ? { synced: false, reason: error.message } : { synced: true };
  });
}

export function syncNutritionWorkspaceToSupabase(
  nutrition: NutritionState
): Promise<SupabaseSyncResult> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return { synced: false, reason: 'local-only' };
    const userId = await getAuthenticatedUserId();
    if (!userId) return { synced: false, reason: 'not-signed-in' };

    const { error } = await supabase.from('nutrition_workspaces').upsert({
      user_id: userId,
      diet_override: nutrition.dietOverride,
      day_plans: nutrition.dayPlans,
      water_intake_ml: nutrition.waterIntakeMl,
      custom_foods: nutrition.customFoods,
      favorite_food_ids: nutrition.favoriteFoodIds,
      checked_grocery_items: nutrition.checkedGroceryItems,
      custom_grocery_items: nutrition.customGroceryItems,
      updated_at: new Date().toISOString(),
    });
    if (error) console.error('Supabase nutrition sync failed:', error.message);
    return error ? { synced: false, reason: error.message } : { synced: true };
  });
}

export function syncFitnessWorkspaceToSupabase(
  fitness: FitnessState
): Promise<SupabaseSyncResult> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return { synced: false, reason: 'local-only' };
    const userId = await getAuthenticatedUserId();
    if (!userId) return { synced: false, reason: 'not-signed-in' };

    const { error } = await supabase.from('fitness_workspaces').upsert({
      user_id: userId,
      preferred_workout_time: fitness.preferredWorkoutTime,
      custom_day_types: fitness.customDayTypes,
      active_draft: fitness.activeDraft,
      sessions: fitness.sessions,
      updated_at: new Date().toISOString(),
    });
    if (error) console.error('Supabase fitness sync failed:', error.message);
    return error ? { synced: false, reason: error.message } : { synced: true };
  });
}

export function syncWellnessWorkspaceToSupabase(
  wellness: WellnessState
): Promise<SupabaseSyncResult> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return { synced: false, reason: 'local-only' };
    const userId = await getAuthenticatedUserId();
    if (!userId) return { synced: false, reason: 'not-signed-in' };

    const { error } = await supabase.from('wellness_workspaces').upsert({
      user_id: userId,
      sleep_logs: wellness.sleepLogs,
      updated_at: new Date().toISOString(),
    });
    if (error) console.error('Supabase wellness sync failed:', error.message);
    return error ? { synced: false, reason: error.message } : { synced: true };
  });
}

async function upsertRoutineItemRow(userId: string, item: RoutineItem): Promise<SupabaseSyncResult> {
  const { error } = await supabase!.from('routine_items').upsert({
    id: item.id,
    user_id: userId,
    title: item.title,
    block: item.block,
    category: item.category,
    scheduled_time: item.scheduledTime,
    end_time: item.endTime,
    duration_minutes: item.durationMinutes,
    recurrence: item.recurrence,
    recurrence_days: item.recurrenceDays,
    specific_date: item.specificDate ?? null,
    reminder_minutes_before: item.reminderMinutesBefore,
    is_active: item.isActive,
    created_at: item.createdAt,
  });
  if (error) console.error('Supabase routine item sync failed:', error.message);
  return error ? { synced: false, reason: error.message } : { synced: true };
}

export function syncRoutineItemToSupabase(item: RoutineItem): Promise<SupabaseSyncResult> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return { synced: false, reason: 'local-only' };
    const userId = await getAuthenticatedUserId();
    if (!userId) return { synced: false, reason: 'not-signed-in' };
    return upsertRoutineItemRow(userId, item);
  });
}

export function deleteRoutineItemFromSupabase(id: string): Promise<void> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    const { error } = await supabase
      .from('routine_items')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (error) console.error('Supabase routine item delete failed:', error.message);
  });
}

export function syncRoutineCompletionToSupabase(
  routineItemId: string,
  dateKey: string,
  completed: boolean,
  fallbackRoutineItem?: RoutineItem
): Promise<SupabaseSyncResult> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return { synced: false, reason: 'local-only' };
    const userId = await getAuthenticatedUserId();
    if (!userId) return { synced: false, reason: 'not-signed-in' };

    if (completed) {
      const payload = {
        user_id: userId,
        routine_item_id: routineItemId,
        completed_date: dateKey,
        completed_at: new Date().toISOString(),
      };
      let { error } = await supabase
        .from('routine_completions')
        .upsert(payload, { onConflict: 'user_id,routine_item_id,completed_date' });

      if (error?.code === '23503' && fallbackRoutineItem) {
        await upsertRoutineItemRow(userId, fallbackRoutineItem);
        const retry = await supabase
          .from('routine_completions')
          .upsert(payload, { onConflict: 'user_id,routine_item_id,completed_date' });
        error = retry.error;
      }

      if (error) console.error('Supabase routine completion sync failed:', error.message);
      return error ? { synced: false, reason: error.message } : { synced: true };
    }

    const { error } = await supabase
      .from('routine_completions')
      .delete()
      .eq('user_id', userId)
      .eq('routine_item_id', routineItemId)
      .eq('completed_date', dateKey);
    if (error) console.error('Supabase routine completion delete failed:', error.message);
    return error ? { synced: false, reason: error.message } : { synced: true };
  });
}

export function syncRoutineRescheduleToSupabase(reschedule: RoutineReschedule): Promise<void> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;

    const { error } = await supabase.from('routine_reschedules').upsert({
      id: reschedule.id,
      user_id: userId,
      routine_item_id: reschedule.routineItemId,
      from_date: reschedule.fromDate,
      to_date: reschedule.toDate,
      start_time: reschedule.startTime,
      end_time: reschedule.endTime,
      created_at: reschedule.createdAt,
    });
    if (error) console.error('Supabase routine reschedule sync failed:', error.message);
  });
}

export function syncCalendarEventToSupabase(event: CalendarEvent): Promise<SupabaseSyncResult> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return { synced: false, reason: 'local-only' };
    const userId = await getAuthenticatedUserId();
    if (!userId) return { synced: false, reason: 'not-signed-in' };

    const { error } = await supabase.from('calendar_events').upsert({
      id: event.id,
      user_id: userId,
      title: event.title,
      event_date: event.date,
      start_time: event.startTime,
      end_time: event.endTime,
      category: event.category,
      notes: event.notes,
      completed: event.completed,
      completed_at: event.completedAt ?? null,
      reminder_minutes_before: event.reminderMinutesBefore,
      linked_routine_id: event.linkedRoutineId ?? null,
      linked_meal_id: event.linkedMealId ?? null,
      linked_workout_date: event.linkedWorkoutDate ?? null,
      created_at: event.createdAt,
    });
    if (error) console.error('Supabase calendar event sync failed:', error.message);
    return error ? { synced: false, reason: error.message } : { synced: true };
  });
}

export function deleteCalendarEventFromSupabase(id: string): Promise<void> {
  return enqueueCloudWrite(async () => {
    if (!supabase) return;
    const userId = await getAuthenticatedUserId();
    if (!userId) return;
    const { error } = await supabase
      .from('calendar_events')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);
    if (error) console.error('Supabase calendar event delete failed:', error.message);
  });
}

export async function fetchFullWorkspaceFromSupabaseIfAuthenticated(): Promise<Partial<AppDataSnapshot> | null> {
  if (!supabase) return null;
  const userId = await getAuthenticatedUserId();
  if (!userId) return null;

  try {
    const [
      profileRes,
      routinesRes,
      completionsRes,
      reschedulesRes,
      eventsRes,
      studyRes,
      nutritionRes,
      fitnessRes,
      wellnessRes,
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('routine_items').select('*').eq('user_id', userId),
      supabase.from('routine_completions').select('*').eq('user_id', userId),
      supabase.from('routine_reschedules').select('*').eq('user_id', userId),
      supabase.from('calendar_events').select('*').eq('user_id', userId),
      supabase.from('study_workspaces').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('nutrition_workspaces').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('fitness_workspaces').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('wellness_workspaces').select('*').eq('user_id', userId).maybeSingle(),
    ]);

    if (
      profileRes.error ||
      routinesRes.error ||
      completionsRes.error ||
      reschedulesRes.error ||
      eventsRes.error ||
      studyRes.error ||
      nutritionRes.error ||
      fitnessRes.error ||
      wellnessRes.error
    ) {
      console.error('Supabase workspace fetch failed — preserving local state.');
      return null;
    }

    const cleanBase = createInitialSnapshot();
    cleanBase.profile.id = userId;
    const result: AppDataSnapshot = { ...cleanBase };

    if (profileRes.data) {
      const data = profileRes.data;
      const base = createEmptyProfile();
      result.profile = {
        ...base,
        id: userId,
        fullName: data.full_name ?? '',
        role: data.role ?? '',
        age: data.age ?? null,
        heightCm: data.height_cm != null ? Number(data.height_cm) : null,
        weightKg: data.weight_kg != null ? Number(data.weight_kg) : null,
        fitnessGoal: data.fitness_goal ?? '',
        workoutExperience: data.workout_experience ?? '',
        availableEquipment: Array.isArray(data.available_equipment) ? data.available_equipment : [],
        dietaryPreference: data.dietary_preference ?? '',
        foodAllergies: Array.isArray(data.food_allergies) ? data.food_allergies : [],
        wakeTime: data.wake_time ?? base.wakeTime,
        sleepTime: data.sleep_time ?? base.sleepTime,
        collegeWorkSchedule: {
          ...base.collegeWorkSchedule,
          ...(data.college_work_schedule ?? {}),
        },
        dailyStudyHours: data.daily_study_hours != null ? Number(data.daily_study_hours) : null,
        dailyFocusHours: data.daily_focus_hours != null ? Number(data.daily_focus_hours) : 4,
        subjects: Array.isArray(data.subjects) ? data.subjects : [],
        primaryGoals: Array.isArray(data.primary_goals) ? data.primary_goals : [],
        onboardingCompleted: Boolean(data.onboarding_completed),
        themePreference: data.theme_preference ?? 'system',
        updatedAt: data.updated_at ?? new Date().toISOString(),
      };
    }

    result.routineItems = Array.isArray(routinesRes.data)
      ? routinesRes.data.map((r) =>
          normalizeRoutineItem({
            id: r.id,
            title: r.title,
            block: r.block,
            category: r.category,
            scheduledTime: r.scheduled_time,
            endTime: r.end_time,
            durationMinutes: r.duration_minutes,
            recurrence: r.recurrence,
            recurrenceDays: r.recurrence_days,
            specificDate: r.specific_date ?? undefined,
            reminderMinutesBefore: r.reminder_minutes_before,
            isActive: r.is_active,
            createdAt: r.created_at,
          })
        )
      : [];

    const map: RoutineCompletionsMap = {};
    if (Array.isArray(completionsRes.data)) {
      for (const row of completionsRes.data) {
        const d = String(row.completed_date);
        map[d] = [...(map[d] ?? []), row.routine_item_id];
      }
    }
    result.routineCompletions = map;

    result.routineReschedules = Array.isArray(reschedulesRes.data)
      ? reschedulesRes.data.map((r) => ({
          id: r.id,
          routineItemId: r.routine_item_id,
          fromDate: String(r.from_date),
          toDate: String(r.to_date),
          startTime: r.start_time,
          endTime: r.end_time,
          createdAt: r.created_at,
        }))
      : [];

    result.calendarEvents = Array.isArray(eventsRes.data)
      ? eventsRes.data.map((ev) =>
          normalizeCalendarEvent({
            id: ev.id,
            title: ev.title,
            date: String(ev.event_date),
            startTime: ev.start_time,
            endTime: ev.end_time,
            category: ev.category,
            notes: ev.notes,
            completed: ev.completed,
            completedAt: ev.completed_at ?? undefined,
            reminderMinutesBefore: ev.reminder_minutes_before,
            linkedRoutineId: ev.linked_routine_id ?? undefined,
            linkedMealId: ev.linked_meal_id ?? undefined,
            linkedWorkoutDate: ev.linked_workout_date ?? undefined,
            createdAt: ev.created_at,
          })
        )
      : [];

    if (studyRes.data) {
      const sd = studyRes.data;
      result.studyPortal = normalizeStudyPortal(
        {
          courses: Array.isArray(sd.courses) ? sd.courses : [],
          sessions: Array.isArray(sd.sessions) ? sd.sessions : [],
          assignments: Array.isArray(sd.assignments) ? sd.assignments : [],
          exams: Array.isArray(sd.exams) ? sd.exams : [],
          revisions: Array.isArray(sd.revisions) ? sd.revisions : [],
          skills: Array.isArray(sd.skills) ? sd.skills : [],
        },
        result.profile
      );
    } else {
      result.studyPortal = normalizeStudyPortal(undefined, result.profile);
    }

    if (nutritionRes.data) {
      const nd = nutritionRes.data;
      result.nutrition = normalizeNutrition({
        dietOverride: nd.diet_override ?? '',
        dayPlans: nd.day_plans ?? {},
        waterIntakeMl: nd.water_intake_ml ?? {},
        customFoods: Array.isArray(nd.custom_foods) ? nd.custom_foods : [],
        favoriteFoodIds: Array.isArray(nd.favorite_food_ids) ? nd.favorite_food_ids : [],
        checkedGroceryItems: Array.isArray(nd.checked_grocery_items)
          ? nd.checked_grocery_items
          : [],
        customGroceryItems: Array.isArray(nd.custom_grocery_items) ? nd.custom_grocery_items : [],
      });
    }

    if (fitnessRes.data) {
      const fd = fitnessRes.data;
      result.fitness = normalizeFitness({
        preferredWorkoutTime: fd.preferred_workout_time ?? '18:00',
        customDayTypes: fd.custom_day_types ?? {},
        activeDraft: fd.active_draft ?? null,
        sessions: Array.isArray(fd.sessions) ? fd.sessions : [],
      });
    }

    if (wellnessRes.data) {
      const wd = wellnessRes.data;
      result.wellness = normalizeWellness({
        sleepLogs: wd.sleep_logs ?? {},
      });
    }

    return result;
  } catch {
    return null;
  }
}

export async function syncFullSnapshotToSupabase(snapshot: AppDataSnapshot): Promise<void> {
  await syncProfileToSupabaseIfAuthenticated(snapshot.profile);
  await syncStudyWorkspaceToSupabase(snapshot.studyPortal);
  await syncNutritionWorkspaceToSupabase(snapshot.nutrition);
  await syncFitnessWorkspaceToSupabase(snapshot.fitness);
  await syncWellnessWorkspaceToSupabase(snapshot.wellness);
  for (const item of snapshot.routineItems) {
    await syncRoutineItemToSupabase(item);
  }
  for (const [dateKey, routineIds] of Object.entries(snapshot.routineCompletions)) {
    for (const routineId of routineIds) {
      await syncRoutineCompletionToSupabase(routineId, dateKey, true);
    }
  }
  for (const r of snapshot.routineReschedules) {
    await syncRoutineRescheduleToSupabase(r);
  }
  for (const ev of snapshot.calendarEvents) {
    await syncCalendarEventToSupabase(ev);
  }
}
