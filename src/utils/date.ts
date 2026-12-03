import { RoutineCompletionsMap, RoutineItem } from '@/types/domain';

export function toDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function formatDisplayDate(
  dateKey: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }
): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, options);
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm) return '—';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function getGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function calculateSleepDurationHours(sleepTime: string, wakeTime: string): number | null {
  if (!sleepTime || !wakeTime) return null;
  const [sh, sm] = sleepTime.split(':').map(Number);
  const [wh, wm] = wakeTime.split(':').map(Number);
  if ([sh, sm, wh, wm].some(Number.isNaN)) return null;

  const sleepMins = sh * 60 + sm;
  let wakeMins = wh * 60 + wm;
  if (wakeMins <= sleepMins) {
    wakeMins += 24 * 60;
  }
  return Math.round(((wakeMins - sleepMins) / 60) * 10) / 10;
}

export function calculateBmi(heightCm: number | null, weightKg: number | null): number | null {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) return null;
  const meters = heightCm / 100;
  return Math.round((weightKg / (meters * meters)) * 10) / 10;
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

/**
 * Generates a 42-day (6x7) Monday-first calendar grid for the specified year and 0-indexed month.
 */
export function getMonthGrid(year: number, month: number): CalendarCell[] {
  const todayKey = toDateKey(new Date());
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const key = toDateKey(cellDate);
    cells.push({
      dateKey: key,
      dayNumber: cellDate.getDate(),
      isCurrentMonth: cellDate.getMonth() === month,
      isToday: key === todayKey,
    });
  }
  return cells;
}

export function getWeekDates(anchorDateKey: string): string[] {
  const anchor = parseDateKey(anchorDateKey);
  const offset = (anchor.getDay() + 6) % 7;
  const monday = addDays(anchorDateKey, -offset);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function calculateRoutineStreak(
  items: RoutineItem[],
  completions: RoutineCompletionsMap,
  todayKey: string = toDateKey(new Date())
): number {
  const activeIds = new Set(items.filter((i) => i.isActive).map((i) => i.id));
  if (activeIds.size === 0) return 0;

  const threshold = Math.max(1, Math.ceil(activeIds.size * 0.5));
  const meetsDay = (key: string) => {
    const done = (completions[key] || []).filter((id) => activeIds.has(id));
    return done.length >= threshold;
  };

  let streak = 0;
  let cursor = meetsDay(todayKey) ? todayKey : addDays(todayKey, -1);

  while (meetsDay(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
    if (streak > 3650) break;
  }

  return streak;
}
