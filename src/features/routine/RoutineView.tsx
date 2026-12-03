import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellRing,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConflictAlert } from '@/components/ui/ConflictAlert';
import {
  CATEGORY_META,
  RECURRENCE_LABELS,
  REMINDER_OPTIONS,
  ROUTINE_BLOCK_META,
} from '@/config/categories';
import { WEEKDAYS_SHORT } from '@/features/profile/profileOptions';
import {
  EventCategory,
  RecurrencePattern,
  RoutineBlock,
  RoutineItem,
} from '@/types/domain';
import {
  addDays,
  formatDisplayDate,
  formatTime12h,
  getWeekDates,
  toDateKey,
} from '@/utils/date';
import {
  computeDurationMinutes,
  findMissedRoutines,
  findScheduleConflicts,
  getEffectiveRoutinesForDate,
  getUnifiedBlocksForDate,
  MissedRoutineEntry,
  suggestNextFreeSlot,
  timeToMinutes,
} from '@/utils/schedule';

export const RoutineView: React.FC = () => {
  const {
    snapshot,
    selectedDate,
    setSelectedDate,
    toggleRoutineCompletion,
    addRoutineItem,
    updateRoutineItem,
    deleteRoutineItem,
    rescheduleRoutineItem,
    routineStreak,
    notificationPermission,
    requestNotificationPermission,
  } = useLifeTrack();

  const [blockFilter, setBlockFilter] = useState<RoutineBlock | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RoutineItem | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Create / Edit Routine Form State
  const [title, setTitle] = useState('');
  const [block, setBlock] = useState<RoutineBlock>('morning');
  const [category, setCategory] = useState<EventCategory>('routine');
  const [startTime, setStartTime] = useState('07:30');
  const [endTime, setEndTime] = useState('08:00');
  const [recurrence, setRecurrence] = useState<RecurrencePattern>('daily');
  const [recurrenceDays, setRecurrenceDays] = useState<string[]>(['Mon', 'Wed', 'Fri']);
  const [specificDate, setSpecificDate] = useState(selectedDate);
  const [reminderValue, setReminderValue] = useState<string>('10');

  // Reschedule Modal State
  const [rescheduleTarget, setRescheduleTarget] = useState<MissedRoutineEntry | null>(null);
  const [reschedDate, setReschedDate] = useState<string>(() => toDateKey(new Date()));
  const [reschedStart, setReschedStart] = useState('18:00');
  const [reschedEnd, setReschedEnd] = useState('18:30');
  const [reschedError, setReschedError] = useState<string | null>(null);

  const todayKey = toDateKey(new Date());
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const completedIds = snapshot.routineCompletions[selectedDate] ?? [];

  const effectiveForSelectedDate = useMemo(
    () =>
      getEffectiveRoutinesForDate(
        snapshot.routineItems,
        snapshot.routineReschedules,
        selectedDate
      ),
    [snapshot.routineItems, snapshot.routineReschedules, selectedDate]
  );

  const filteredInstances = useMemo(
    () =>
      blockFilter === 'all'
        ? effectiveForSelectedDate
        : effectiveForSelectedDate.filter((inst) => inst.routine.block === blockFilter),
    [effectiveForSelectedDate, blockFilter]
  );

  const missedEntries = useMemo(
    () =>
      findMissedRoutines(
        snapshot.routineItems,
        snapshot.routineCompletions,
        snapshot.routineReschedules
      ),
    [snapshot.routineItems, snapshot.routineCompletions, snapshot.routineReschedules]
  );

  const completedCount = effectiveForSelectedDate.filter((inst) =>
    completedIds.includes(inst.routine.id)
  ).length;
  const totalCount = effectiveForSelectedDate.length;
  const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const totalMinutes = effectiveForSelectedDate.reduce((sum, i) => sum + i.durationMinutes, 0);
  const completedMinutes = effectiveForSelectedDate
    .filter((i) => completedIds.includes(i.routine.id))
    .reduce((sum, i) => sum + i.durationMinutes, 0);

  // Live conflict detection for Create/Edit modal
  const modalTargetDate = recurrence === 'once' ? specificDate : selectedDate;
  const blocksOnModalDate = useMemo(
    () =>
      getUnifiedBlocksForDate(
        snapshot.routineItems,
        snapshot.routineCompletions,
        snapshot.routineReschedules,
        snapshot.calendarEvents,
        modalTargetDate
      ),
    [
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      modalTargetDate,
    ]
  );

  const modalConflicts = useMemo(
    () =>
      modalOpen
        ? findScheduleConflicts(blocksOnModalDate, startTime, endTime, editingItem?.id)
        : [],
    [modalOpen, blocksOnModalDate, startTime, endTime, editingItem]
  );

  // Live conflict detection for Reschedule modal
  const blocksOnReschedDate = useMemo(
    () =>
      rescheduleTarget
        ? getUnifiedBlocksForDate(
            snapshot.routineItems,
            snapshot.routineCompletions,
            snapshot.routineReschedules,
            snapshot.calendarEvents,
            reschedDate
          )
        : [],
    [
      rescheduleTarget,
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      reschedDate,
    ]
  );

  const reschedConflicts = useMemo(
    () =>
      rescheduleTarget
        ? findScheduleConflicts(
            blocksOnReschedDate,
            reschedStart,
            reschedEnd,
            rescheduleTarget.routine.id
          )
        : [],
    [rescheduleTarget, blocksOnReschedDate, reschedStart, reschedEnd]
  );

  const openCreateModal = () => {
    setEditingItem(null);
    setFormError(null);
    setTitle('');
    setBlock('morning');
    setCategory('routine');
    setStartTime('07:30');
    setEndTime('08:00');
    setRecurrence('daily');
    setRecurrenceDays(['Mon', 'Wed', 'Fri']);
    setSpecificDate(selectedDate);
    setReminderValue('10');
    setModalOpen(true);
  };

  const openEditModal = (item: RoutineItem) => {
    setEditingItem(item);
    setFormError(null);
    setTitle(item.title);
    setBlock(item.block);
    setCategory(item.category);
    setStartTime(item.scheduledTime);
    setEndTime(item.endTime);
    setRecurrence(item.recurrence);
    setRecurrenceDays(item.recurrenceDays.length > 0 ? item.recurrenceDays : ['Mon', 'Wed', 'Fri']);
    setSpecificDate(item.specificDate || selectedDate);
    setReminderValue(item.reminderMinutesBefore === null ? 'none' : String(item.reminderMinutesBefore));
    setModalOpen(true);
  };

  const handleSaveRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Please enter an activity title.');
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setFormError('End time must be after start time.');
      return;
    }
    if (recurrence === 'custom' && recurrenceDays.length === 0) {
      setFormError('Select at least one day for a custom recurring schedule.');
      return;
    }

    const reminderMinutesBefore = reminderValue === 'none' ? null : Number(reminderValue);
    const payload = {
      title: cleanTitle,
      block,
      category,
      scheduledTime: startTime,
      endTime,
      recurrence,
      recurrenceDays: recurrence === 'custom' ? recurrenceDays : [],
      specificDate: recurrence === 'once' ? specificDate : undefined,
      reminderMinutesBefore,
    };

    if (editingItem) {
      updateRoutineItem(editingItem.id, payload);
    } else {
      addRoutineItem(payload);
      if (recurrence === 'once' && specificDate) {
        setSelectedDate(specificDate);
      }
      if (blockFilter !== 'all' && blockFilter !== block) {
        setBlockFilter('all');
      }
    }
    setModalOpen(false);
  };

  const openRescheduleModal = (entry: MissedRoutineEntry) => {
    setRescheduleTarget(entry);
    setReschedError(null);
    const dur = computeDurationMinutes(entry.startTime, entry.endTime);
    const suggestedDate = todayKey;
    const blocks = getUnifiedBlocksForDate(
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      suggestedDate
    );
    const now = new Date();
    const minStart = `${String(Math.min(22, now.getHours() + 1)).padStart(2, '0')}:00`;
    const slot = suggestNextFreeSlot(blocks, dur, minStart, snapshot.profile.sleepTime || '22:30');
    setReschedDate(suggestedDate);
    setReschedStart(slot?.startTime ?? entry.startTime);
    setReschedEnd(slot?.endTime ?? entry.endTime);
  };

  const handleConfirmReschedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTarget) return;
    if (timeToMinutes(reschedEnd) <= timeToMinutes(reschedStart)) {
      setReschedError('End time must be after start time.');
      return;
    }
    rescheduleRoutineItem(
      rescheduleTarget.routine.id,
      rescheduleTarget.missedDate,
      reschedDate,
      reschedStart,
      reschedEnd
    );
    setSelectedDate(reschedDate);
    setRescheduleTarget(null);
  };

  const handleSuggestModalSlot = () => {
    const dur = computeDurationMinutes(startTime, endTime);
    const slot = suggestNextFreeSlot(
      blocksOnModalDate,
      dur,
      snapshot.profile.wakeTime || '06:30',
      snapshot.profile.sleepTime || '22:30',
      editingItem?.id
    );
    if (slot) {
      setStartTime(slot.startTime);
      setEndTime(slot.endTime);
    }
  };

  const handleSuggestReschedSlot = () => {
    if (!rescheduleTarget) return;
    const dur = computeDurationMinutes(reschedStart, reschedEnd);
    const slot = suggestNextFreeSlot(
      blocksOnReschedDate,
      dur,
      snapshot.profile.wakeTime || '06:30',
      snapshot.profile.sleepTime || '22:30',
      rescheduleTarget.routine.id
    );
    if (slot) {
      setReschedStart(slot.startTime);
      setReschedEnd(slot.endTime);
    }
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Daily Routine Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Schedule recurring daily activities, reminders, and keep missed tasks on track.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={() => void requestNotificationPermission()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <BellRing className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" />
              Enable Alerts
            </button>
          )}

          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              aria-label="Previous day"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-brand-600"
            >
              {selectedDate === todayKey ? 'Today' : formatDisplayDate(selectedDate)}
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              aria-label="Next day"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Activity</span>
          </button>
        </div>
      </div>

      {/* Summary & 7-Day Consistency Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="flex items-center gap-5">
          <ProgressRing value={completionPct} size={96} strokeWidth={8} sublabel="Done" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                {completedCount} of {totalCount} activities
              </span>
              <Badge tone="brand">
                <Flame className="w-3 h-3" />
                {routineStreak}d streak
              </Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {completedMinutes} / {totalMinutes} planned min on{' '}
              {formatDisplayDate(selectedDate, { month: 'short', day: 'numeric' })}.
            </p>
            <ProgressBar value={completionPct} heightClass="h-1.5" />
          </div>
        </Card>

        <Card className="lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              Weekly Habit Consistency
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Synced with your Calendar
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {weekDates.map((dateKey) => {
              const dayInstances = getEffectiveRoutinesForDate(
                snapshot.routineItems,
                snapshot.routineReschedules,
                dateKey
              );
              const doneSet = new Set(snapshot.routineCompletions[dateKey] ?? []);
              const dayDone = dayInstances.filter((i) => doneSet.has(i.routine.id)).length;
              const pct =
                dayInstances.length > 0 ? Math.round((dayDone / dayInstances.length) * 100) : 0;
              const isSelected = dateKey === selectedDate;
              const isToday = dateKey === todayKey;

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDate(dateKey)}
                  className={`flex flex-col items-center rounded-xl border p-2 transition-all ${
                    isSelected
                      ? 'border-brand-500 bg-brand-50/80 dark:bg-brand-950/50'
                      : 'border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {formatDisplayDate(dateKey, { weekday: 'short' })}
                  </span>
                  <span
                    className={`mt-0.5 text-xs sm:text-sm font-bold ${
                      isToday
                        ? 'text-brand-600 dark:text-brand-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {formatDisplayDate(dateKey, { day: 'numeric' })}
                  </span>
                  <div className="mt-2 w-full">
                    <ProgressBar
                      value={pct}
                      heightClass="h-1.5"
                      colorClass={
                        pct >= 80
                          ? 'bg-emerald-500'
                          : pct >= 50
                          ? 'bg-brand-500'
                          : 'bg-slate-300 dark:bg-slate-700'
                      }
                    />
                  </div>
                  <span className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                    {dayInstances.length > 0 ? `${pct}%` : '—'}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Missed Activities & Reschedule Panel */}
      {missedEntries.length > 0 && (
        <Card className="border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-amber-200/60 dark:border-amber-800/40">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Missed Activities ({missedEntries.length})
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Reschedule missed items to an open time slot today or upcoming days.
            </p>
          </div>

          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {missedEntries.slice(0, 6).map((entry) => (
              <div
                key={`${entry.routine.id}-${entry.missedDate}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-white dark:bg-slate-900 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {entry.routine.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Missed {entry.missedDate === todayKey ? 'Today' : formatDisplayDate(entry.missedDate)} •{' '}
                    {formatTime12h(entry.startTime)} – {formatTime12h(entry.endTime)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openRescheduleModal(entry)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  Reschedule
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Block Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setBlockFilter('all')}
          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            blockFilter === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          All Blocks ({effectiveForSelectedDate.length})
        </button>
        {(Object.keys(ROUTINE_BLOCK_META) as RoutineBlock[]).map((key) => {
          const count = effectiveForSelectedDate.filter((i) => i.routine.block === key).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setBlockFilter(key)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                blockFilter === key
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {ROUTINE_BLOCK_META[key].label} ({count})
            </button>
          );
        })}
      </div>

      {/* Activity List */}
      <Card padding="none" className="overflow-hidden">
        {filteredInstances.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No routine activities scheduled for {formatDisplayDate(selectedDate)}.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Create a daily, weekday, custom recurring, or one-time activity.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Activity
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {filteredInstances.map((inst) => {
              const item = inst.routine;
              const checked = completedIds.includes(item.id);
              const blockMeta = ROUTINE_BLOCK_META[item.block];
              const catMeta = CATEGORY_META[item.category];

              return (
                <li
                  key={`${item.id}-${inst.isRescheduledInstance ? 'resched' : 'base'}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleRoutineCompletion(item.id, selectedDate)}
                      aria-label={`Mark "${item.title}" as ${checked ? 'incomplete' : 'complete'}`}
                      className={`mt-0.5 sm:mt-0 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-all ${
                        checked
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-brand-500'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-sm font-semibold transition-colors ${
                            checked
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {item.title}
                        </p>
                        {inst.isRescheduledInstance && (
                          <Badge tone="amber">
                            Rescheduled from {formatDisplayDate(inst.originalFromDate || selectedDate, { month: 'short', day: 'numeric' })}
                          </Badge>
                        )}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatTime12h(inst.startTime)} – {formatTime12h(inst.endTime)} ({inst.durationMinutes} min)
                        </span>
                        <Badge tone={blockMeta.tone}>{blockMeta.label}</Badge>
                        <Badge tone={catMeta.tone}>{catMeta.shortLabel}</Badge>
                        <span className="inline-flex items-center gap-1 text-[11px]">
                          <Repeat className="w-3 h-3" />
                          {item.recurrence === 'custom'
                            ? item.recurrenceDays.join(', ')
                            : RECURRENCE_LABELS[item.recurrence]}
                        </span>
                        {item.reminderMinutesBefore !== null && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-brand-600 dark:text-brand-400">
                            <Bell className="w-3 h-3" />
                            {item.reminderMinutesBefore === 0
                              ? 'At start'
                              : `${item.reminderMinutesBefore}m before`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label={`Edit ${item.title}`}
                      className="rounded-lg p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRoutineItem(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="rounded-lg p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {/* Create / Edit Activity Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? 'Edit Routine Activity' : 'Create Daily Activity'}
        subtitle="Set start & end times, recurrence, tracking category, and reminders."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveRoutine} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <ConflictAlert conflicts={modalConflicts} onSuggestFreeSlot={handleSuggestModalSlot} />

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Activity Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Morning Strength Session or Algorithms Study"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Start Time *
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                End Time *
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Energy Block
              </label>
              <select
                value={block}
                onChange={(e) => setBlock(e.target.value as RoutineBlock)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              >
                {(Object.keys(ROUTINE_BLOCK_META) as RoutineBlock[]).map((key) => (
                  <option key={key} value={key}>
                    {ROUTINE_BLOCK_META[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Tracking Section
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              >
                {(Object.keys(CATEGORY_META) as EventCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_META[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Reminder
              </label>
              <select
                value={reminderValue}
                onChange={(e) => setReminderValue(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              >
                {REMINDER_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Recurrence
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as RecurrencePattern)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              >
                {(Object.keys(RECURRENCE_LABELS) as RecurrencePattern[]).map((key) => (
                  <option key={key} value={key}>
                    {RECURRENCE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            {recurrence === 'once' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Scheduled Date
                </label>
                <input
                  type="date"
                  value={specificDate}
                  onChange={(e) => setSpecificDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {recurrence === 'custom' && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                Repeat on Days
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS_SHORT.map((day) => {
                  const selected = recurrenceDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() =>
                        setRecurrenceDays((prev) =>
                          prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
                        )
                      }
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-brand-500 bg-brand-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              {editingItem ? 'Save Changes' : 'Create Activity'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reschedule Missed Activity Modal */}
      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Missed Activity"
        subtitle={
          rescheduleTarget
            ? `Move "${rescheduleTarget.routine.title}" from ${formatDisplayDate(
                rescheduleTarget.missedDate
              )} to a new slot.`
            : undefined
        }
      >
        <form onSubmit={handleConfirmReschedule} className="space-y-4">
          {reschedError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {reschedError}
            </div>
          )}

          <ConflictAlert conflicts={reschedConflicts} onSuggestFreeSlot={handleSuggestReschedSlot} />

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              New Date
            </label>
            <input
              type="date"
              required
              value={reschedDate}
              onChange={(e) => setReschedDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                New Start Time
              </label>
              <input
                type="time"
                required
                value={reschedStart}
                onChange={(e) => setReschedStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                New End Time
              </label>
              <input
                type="time"
                required
                value={reschedEnd}
                onChange={(e) => setReschedEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setRescheduleTarget(null)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              Confirm Reschedule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
