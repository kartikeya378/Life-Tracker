import { EventCategory, RecurrencePattern, RoutineBlock } from '@/types/domain';

export const CATEGORY_META: Record<
  EventCategory,
  {
    label: string;
    shortLabel: string;
    tone: 'brand' | 'emerald' | 'amber' | 'sky' | 'rose';
    dotClass: string;
    borderClass: string;
    bgSoftClass: string;
  }
> = {
  study: {
    label: 'Study Session',
    shortLabel: 'Study',
    tone: 'brand',
    dotClass: 'bg-brand-500',
    borderClass: 'border-l-brand-500',
    bgSoftClass: 'bg-brand-50/70 dark:bg-brand-950/30',
  },
  fitness: {
    label: 'Workout',
    shortLabel: 'Workout',
    tone: 'emerald',
    dotClass: 'bg-emerald-500',
    borderClass: 'border-l-emerald-500',
    bgSoftClass: 'bg-emerald-50/70 dark:bg-emerald-950/30',
  },
  nutrition: {
    label: 'Meal & Nutrition',
    shortLabel: 'Meal',
    tone: 'amber',
    dotClass: 'bg-amber-500',
    borderClass: 'border-l-amber-500',
    bgSoftClass: 'bg-amber-50/70 dark:bg-amber-950/30',
  },
  personal: {
    label: 'Personal Activity',
    shortLabel: 'Personal',
    tone: 'sky',
    dotClass: 'bg-sky-500',
    borderClass: 'border-l-sky-500',
    bgSoftClass: 'bg-sky-50/70 dark:bg-sky-950/30',
  },
  deadline: {
    label: 'Deadline',
    shortLabel: 'Deadline',
    tone: 'rose',
    dotClass: 'bg-rose-500',
    borderClass: 'border-l-rose-500',
    bgSoftClass: 'bg-rose-50/70 dark:bg-rose-950/30',
  },
  routine: {
    label: 'Daily Routine',
    shortLabel: 'Routine',
    tone: 'amber',
    dotClass: 'bg-amber-600',
    borderClass: 'border-l-amber-600',
    bgSoftClass: 'bg-amber-50/60 dark:bg-amber-950/25',
  },
  wellness: {
    label: 'Wellness & Sleep',
    shortLabel: 'Wellness',
    tone: 'sky',
    dotClass: 'bg-indigo-500',
    borderClass: 'border-l-indigo-500',
    bgSoftClass: 'bg-indigo-50/60 dark:bg-indigo-950/25',
  },
};

export const ROUTINE_BLOCK_META: Record<
  RoutineBlock,
  { label: string; tone: 'amber' | 'brand' | 'emerald' | 'sky' }
> = {
  morning: { label: 'Morning', tone: 'amber' },
  deep_work: { label: 'Deep Work', tone: 'brand' },
  health: { label: 'Health', tone: 'emerald' },
  evening: { label: 'Evening', tone: 'sky' },
};

export const RECURRENCE_LABELS: Record<RecurrencePattern, string> = {
  daily: 'Every day',
  weekdays: 'Weekdays (Mon–Fri)',
  weekends: 'Weekends (Sat–Sun)',
  custom: 'Custom days',
  once: 'One-time',
};

export const REMINDER_OPTIONS: { value: string; label: string }[] = [
  { value: 'none', label: 'No reminder' },
  { value: '0', label: 'At start time' },
  { value: '5', label: '5 minutes before' },
  { value: '10', label: '10 minutes before' },
  { value: '15', label: '15 minutes before' },
  { value: '30', label: '30 minutes before' },
];
