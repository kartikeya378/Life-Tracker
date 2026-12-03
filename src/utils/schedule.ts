import {
  CalendarEvent,
  EventCategory,
  RoutineCompletionsMap,
  RoutineItem,
  RoutineReschedule,
} from '@/types/domain';
import { addDays, parseDateKey, toDateKey } from './date';

const WEEKDAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeEndTime(startTime: string, durationMinutes: number): string {
  const start = timeToMinutes(startTime);
  const end = Math.min(23 * 60 + 59, start + Math.max(5, durationMinutes));
  return minutesToTime(end);
}

export function computeDurationMinutes(startTime: string, endTime: string): number {
  const diff = timeToMinutes(endTime) - timeToMinutes(startTime);
  return diff > 0 ? diff : 15;
}

export function getWeekdayShort(dateKey: string): string {
  return WEEKDAY_NAMES_SHORT[parseDateKey(dateKey).getDay()];
}

export function doesRoutineOccurOnDate(item: RoutineItem, dateKey: string): boolean {
  if (!item.isActive) return false;

  const dayName = getWeekdayShort(dateKey);
  switch (item.recurrence) {
    case 'daily':
      return true;
    case 'weekdays':
      return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(dayName);
    case 'weekends':
      return ['Sat', 'Sun'].includes(dayName);
    case 'custom':
      return item.recurrenceDays.includes(dayName);
    case 'once':
      return item.specificDate === dateKey;
    default:
      return true;
  }
}

export interface EffectiveRoutineInstance {
  routine: RoutineItem;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isRescheduledInstance: boolean;
  rescheduleId?: string;
  originalFromDate?: string;
}

/**
 * Returns all routine activities active on `dateKey`, factoring in recurrence rules
 * and any rescheduled instances moved away from or onto `dateKey`.
 */
export function getEffectiveRoutinesForDate(
  items: RoutineItem[],
  reschedules: RoutineReschedule[],
  dateKey: string
): EffectiveRoutineInstance[] {
  const movedAwayIds = new Set(
    reschedules.filter((r) => r.fromDate === dateKey).map((r) => r.routineItemId)
  );

  const instances: EffectiveRoutineInstance[] = [];

  for (const item of items) {
    if (!item.isActive) continue;
    if (movedAwayIds.has(item.id)) continue;
    if (doesRoutineOccurOnDate(item, dateKey)) {
      const end = item.endTime || computeEndTime(item.scheduledTime, item.durationMinutes);
      instances.push({
        routine: item,
        startTime: item.scheduledTime,
        endTime: end,
        durationMinutes: computeDurationMinutes(item.scheduledTime, end),
        isRescheduledInstance: false,
      });
    }
  }

  // Add routines rescheduled TO this date
  for (const r of reschedules) {
    if (r.toDate !== dateKey) continue;
    const item = items.find((i) => i.id === r.routineItemId && i.isActive);
    if (!item) continue;
    instances.push({
      routine: item,
      startTime: r.startTime,
      endTime: r.endTime,
      durationMinutes: computeDurationMinutes(r.startTime, r.endTime),
      isRescheduledInstance: true,
      rescheduleId: r.id,
      originalFromDate: r.fromDate,
    });
  }

  return instances.sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export interface MissedRoutineEntry {
  routine: RoutineItem;
  missedDate: string;
  startTime: string;
  endTime: string;
}

/**
 * Finds uncompleted routine occurrences over the past 7 days (including earlier today if endTime passed),
 * excluding items already rescheduled away from that date.
 */
export function findMissedRoutines(
  items: RoutineItem[],
  completions: RoutineCompletionsMap,
  reschedules: RoutineReschedule[],
  now: Date = new Date()
): MissedRoutineEntry[] {
  const todayKey = toDateKey(now);
  const currentMins = now.getHours() * 60 + now.getMinutes();
  const missed: MissedRoutineEntry[] = [];

  for (let offset = 0; offset <= 6; offset++) {
    const dateKey = addDays(todayKey, -offset);
    const doneIds = new Set(completions[dateKey] ?? []);
    const dayInstances = getEffectiveRoutinesForDate(items, reschedules, dateKey);

    for (const inst of dayInstances) {
      const createdDate = inst.routine.createdAt
        ? toDateKey(new Date(inst.routine.createdAt))
        : todayKey;
      if (dateKey < createdDate && !inst.isRescheduledInstance) continue;
      if (doneIds.has(inst.routine.id)) continue;

      if (offset === 0) {
        // Only mark missed today if the scheduled endTime has already passed
        if (timeToMinutes(inst.endTime) >= currentMins) continue;
      }

      missed.push({
        routine: inst.routine,
        missedDate: dateKey,
        startTime: inst.startTime,
        endTime: inst.endTime,
      });
    }
  }

  return missed;
}

export interface ScheduleBlock {
  id: string;
  source: 'routine' | 'event';
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: EventCategory;
  completed: boolean;
  reminderMinutesBefore: number | null;
  routineId?: string;
  eventId?: string;
  notes?: string;
  isRescheduled?: boolean;
}

export function getUnifiedBlocksForDate(
  items: RoutineItem[],
  completions: RoutineCompletionsMap,
  reschedules: RoutineReschedule[],
  events: CalendarEvent[],
  dateKey: string
): ScheduleBlock[] {
  const doneIds = new Set(completions[dateKey] ?? []);
  const routineInstances = getEffectiveRoutinesForDate(items, reschedules, dateKey);

  const routineBlocks: ScheduleBlock[] = routineInstances.map((inst) => ({
    id: `routine-${inst.routine.id}-${dateKey}`,
    source: 'routine',
    title: inst.routine.title,
    date: dateKey,
    startTime: inst.startTime,
    endTime: inst.endTime,
    category: inst.routine.category || 'routine',
    completed: doneIds.has(inst.routine.id),
    reminderMinutesBefore: inst.routine.reminderMinutesBefore,
    routineId: inst.routine.id,
    isRescheduled: inst.isRescheduledInstance,
  }));

  const eventBlocks: ScheduleBlock[] = events
    .filter((ev) => ev.date === dateKey)
    .map((ev) => ({
      id: `event-${ev.id}`,
      source: 'event',
      title: ev.title,
      date: ev.date,
      startTime: ev.startTime,
      endTime: ev.endTime,
      category: ev.category,
      completed: Boolean(ev.completed),
      reminderMinutesBefore: ev.reminderMinutesBefore ?? null,
      eventId: ev.id,
      routineId: ev.linkedRoutineId,
      notes: ev.notes,
    }));

  return [...routineBlocks, ...eventBlocks].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );
}

export interface ConflictItem {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  source: 'routine' | 'event';
}

export function findScheduleConflicts(
  blocksOnDate: ScheduleBlock[],
  candidateStart: string,
  candidateEnd: string,
  excludeId?: string
): ConflictItem[] {
  const startA = timeToMinutes(candidateStart);
  const endA = timeToMinutes(candidateEnd);
  if (endA <= startA) return [];

  const conflicts: ConflictItem[] = [];
  for (const block of blocksOnDate) {
    if (excludeId && (block.id === excludeId || block.eventId === excludeId || block.routineId === excludeId)) {
      continue;
    }
    const startB = timeToMinutes(block.startTime);
    const endB = timeToMinutes(block.endTime);
    if (startA < endB && startB < endA) {
      conflicts.push({
        id: block.id,
        title: block.title,
        startTime: block.startTime,
        endTime: block.endTime,
        source: block.source,
      });
    }
  }
  return conflicts;
}

/**
 * Computes a map of blockId -> list of conflicting block titles for a given day's blocks.
 */
export function detectDayBlockConflicts(blocks: ScheduleBlock[]): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (let i = 0; i < blocks.length; i++) {
    const a = blocks[i];
    const startA = timeToMinutes(a.startTime);
    const endA = timeToMinutes(a.endTime);
    for (let j = i + 1; j < blocks.length; j++) {
      const b = blocks[j];
      const startB = timeToMinutes(b.startTime);
      const endB = timeToMinutes(b.endTime);
      if (startA < endB && startB < endA) {
        map[a.id] = [...(map[a.id] ?? []), b.title];
        map[b.id] = [...(map[b.id] ?? []), a.title];
      }
    }
  }
  return map;
}

/**
 * Suggests the earliest non-conflicting time slot of `durationMinutes` between `minStart` and `maxEnd`.
 */
export function suggestNextFreeSlot(
  blocksOnDate: ScheduleBlock[],
  durationMinutes: number,
  preferredStart: string = '07:00',
  maxEnd: string = '22:30',
  excludeId?: string
): { startTime: string; endTime: string } | null {
  const dur = Math.max(15, durationMinutes);
  const windowStart = timeToMinutes(preferredStart);
  const windowEnd = timeToMinutes(maxEnd);

  for (let t = windowStart; t + dur <= windowEnd; t += 15) {
    const s = minutesToTime(t);
    const e = minutesToTime(t + dur);
    if (findScheduleConflicts(blocksOnDate, s, e, excludeId).length === 0) {
      return { startTime: s, endTime: e };
    }
  }
  return null;
}
