import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ConflictAlert } from '@/components/ui/ConflictAlert';
import { CATEGORY_META, REMINDER_OPTIONS } from '@/config/categories';
import { CalendarEvent, EventCategory } from '@/types/domain';
import {
  addDays,
  formatDisplayDate,
  formatTime12h,
  getMonthGrid,
  getWeekDates,
  parseDateKey,
  toDateKey,
} from '@/utils/date';
import {
  computeDurationMinutes,
  detectDayBlockConflicts,
  findScheduleConflicts,
  getUnifiedBlocksForDate,
  ScheduleBlock,
  suggestNextFreeSlot,
  timeToMinutes,
} from '@/utils/schedule';

type CalendarDisplayMode = 'day' | 'week' | 'month';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CalendarView: React.FC = () => {
  const {
    snapshot,
    selectedDate,
    setSelectedDate,
    setActiveModule,
    addCalendarEvent,
    updateCalendarEvent,
    deleteCalendarEvent,
    toggleCalendarEventCompletion,
    toggleRoutineCompletion,
  } = useLifeTrack();

  const [viewMode, setViewMode] = useState<CalendarDisplayMode>('month');
  const initialAnchor = parseDateKey(selectedDate);
  const [viewYear, setViewYear] = useState(initialAnchor.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialAnchor.getMonth());
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Event form state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(selectedDate);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [category, setCategory] = useState<EventCategory>('study');
  const [reminderValue, setReminderValue] = useState<string>('10');
  const [notes, setNotes] = useState('');

  const todayKey = toDateKey(new Date());
  const monthCells = useMemo(() => getMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const getFilteredBlocks = (dateKey: string): ScheduleBlock[] => {
    const all = getUnifiedBlocksForDate(
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      dateKey
    );
    return categoryFilter === 'all' ? all : all.filter((b) => b.category === categoryFilter);
  };

  const selectedDayBlocks = useMemo(
    () => getFilteredBlocks(selectedDate),
    [
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      selectedDate,
      categoryFilter,
    ]
  );

  const selectedDayConflicts = useMemo(
    () => detectDayBlockConflicts(selectedDayBlocks),
    [selectedDayBlocks]
  );

  // Live conflict check inside modal
  const blocksOnFormDate = useMemo(
    () =>
      modalOpen
        ? getUnifiedBlocksForDate(
            snapshot.routineItems,
            snapshot.routineCompletions,
            snapshot.routineReschedules,
            snapshot.calendarEvents,
            date
          )
        : [],
    [
      modalOpen,
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      date,
    ]
  );

  const modalConflicts = useMemo(
    () =>
      modalOpen
        ? findScheduleConflicts(blocksOnFormDate, startTime, endTime, editingEvent?.id)
        : [],
    [modalOpen, blocksOnFormDate, startTime, endTime, editingEvent]
  );

  const navigateRange = (direction: -1 | 1) => {
    if (viewMode === 'day') {
      const next = addDays(selectedDate, direction);
      setSelectedDate(next);
      const parsed = parseDateKey(next);
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    } else if (viewMode === 'week') {
      const next = addDays(selectedDate, direction * 7);
      setSelectedDate(next);
      const parsed = parseDateKey(next);
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    } else {
      let nextMonth = viewMonth + direction;
      let nextYear = viewYear;
      if (nextMonth < 0) {
        nextMonth = 11;
        nextYear -= 1;
      } else if (nextMonth > 11) {
        nextMonth = 0;
        nextYear += 1;
      }
      setViewYear(nextYear);
      setViewMonth(nextMonth);
    }
  };

  const jumpToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedDate(toDateKey(now));
  };

  const openCreateModal = (presetDate: string = selectedDate, presetStart: string = '09:00') => {
    setEditingEvent(null);
    setFormError(null);
    setTitle('');
    setDate(presetDate);
    setStartTime(presetStart);
    const sMins = timeToMinutes(presetStart);
    const eMins = Math.min(23 * 60 + 45, sMins + 60);
    setEndTime(
      `${String(Math.floor(eMins / 60)).padStart(2, '0')}:${String(eMins % 60).padStart(2, '0')}`
    );
    setCategory('study');
    setReminderValue('10');
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setFormError(null);
    setTitle(ev.title);
    setDate(ev.date);
    setStartTime(ev.startTime);
    setEndTime(ev.endTime);
    setCategory(ev.category);
    setReminderValue(ev.reminderMinutesBefore === null ? 'none' : String(ev.reminderMinutesBefore));
    setNotes(ev.notes);
    setModalOpen(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError('Please enter an activity or event title.');
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setFormError('End time must be after start time.');
      return;
    }

    const reminderMinutesBefore = reminderValue === 'none' ? null : Number(reminderValue);

    if (editingEvent) {
      updateCalendarEvent(editingEvent.id, {
        title: cleanTitle,
        date,
        startTime,
        endTime,
        category,
        reminderMinutesBefore,
        notes: notes.trim(),
      });
    } else {
      addCalendarEvent({
        title: cleanTitle,
        date,
        startTime,
        endTime,
        category,
        reminderMinutesBefore,
        notes: notes.trim(),
      });
    }

    setSelectedDate(date);
    const parsed = parseDateKey(date);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
    if (categoryFilter !== 'all' && categoryFilter !== category) {
      setCategoryFilter('all');
    }
    setModalOpen(false);
  };

  const handleSuggestFreeSlot = () => {
    const dur = computeDurationMinutes(startTime, endTime);
    const slot = suggestNextFreeSlot(
      blocksOnFormDate,
      dur,
      snapshot.profile.wakeTime || '07:00',
      snapshot.profile.sleepTime || '22:30',
      editingEvent?.id
    );
    if (slot) {
      setStartTime(slot.startTime);
      setEndTime(slot.endTime);
    }
  };

  const handleToggleBlock = (block: ScheduleBlock) => {
    if (block.source === 'routine' && block.routineId) {
      toggleRoutineCompletion(block.routineId, block.date);
    } else if (block.eventId) {
      toggleCalendarEventCompletion(block.eventId);
    }
  };

  const rangeHeading = useMemo(() => {
    if (viewMode === 'day') {
      return formatDisplayDate(selectedDate, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    if (viewMode === 'week') {
      const start = formatDisplayDate(weekDates[0], { month: 'short', day: 'numeric' });
      const end = formatDisplayDate(weekDates[6], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      return `${start} – ${end}`;
    }
    return monthLabel;
  }, [viewMode, selectedDate, weekDates, monthLabel]);

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Interactive Calendar & Schedule
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Unified daily, weekly, and monthly planner with conflict detection and live progress sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Mode Switcher */}
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1">
            {(['day', 'week', 'month'] as CalendarDisplayMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  viewMode === mode
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={jumpToday}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => openCreateModal(selectedDate)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add Event</span>
          </button>
        </div>
      </div>

      {/* Category Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setCategoryFilter('all')}
          className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            categoryFilter === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          All Activities
        </button>
        {(Object.keys(CATEGORY_META) as EventCategory[]).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
              categoryFilter === cat
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${CATEGORY_META[cat].dotClass}`} />
            {CATEGORY_META[cat].shortLabel}
          </button>
        ))}
      </div>

      {/* Range Navigation Bar */}
      <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 px-4 py-3">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
          {rangeHeading}
        </h3>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => navigateRange(-1)}
            aria-label="Previous"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigateRange(1)}
            aria-label="Next"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* DAY VIEW */}
      {viewMode === 'day' && (
        <div className="space-y-4">
          {Object.keys(selectedDayConflicts).length > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Some blocks on this day overlap. Conflicting activities are highlighted below.</span>
            </div>
          )}

          <Card padding="md">
            {selectedDayBlocks.length === 0 ? (
              <div className="py-12 text-center">
                <CalendarIcon className="w-9 h-9 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No activities scheduled on {formatDisplayDate(selectedDate)}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Add a study session, workout, meal, personal block, or deadline.
                </p>
                <button
                  type="button"
                  onClick={() => openCreateModal(selectedDate)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Schedule Activity
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayBlocks.map((block) => {
                  const cat = CATEGORY_META[block.category];
                  const conflictList = selectedDayConflicts[block.id] ?? [];
                  const eventObj = block.eventId
                    ? snapshot.calendarEvents.find((e) => e.id === block.eventId)
                    : undefined;

                  return (
                    <div
                      key={block.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-l-4 p-4 transition-all ${
                        cat.borderClass
                      } ${
                        conflictList.length > 0
                          ? 'border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-amber-950/20'
                          : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30'
                      }`}
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleToggleBlock(block)}
                          aria-label={`Mark ${block.title} ${block.completed ? 'incomplete' : 'complete'}`}
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-all ${
                            block.completed
                              ? 'border-emerald-500 bg-emerald-500 text-white'
                              : 'border-slate-300 dark:border-slate-600 hover:border-brand-500'
                          }`}
                        >
                          {block.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </button>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge tone={cat.tone}>{cat.label}</Badge>
                            <Badge tone="slate">
                              {block.source === 'routine' ? 'Routine Sync' : 'Calendar'}
                            </Badge>
                            {block.isRescheduled && <Badge tone="amber">Rescheduled</Badge>}
                            {conflictList.length > 0 && (
                              <Badge tone="rose">
                                <AlertTriangle className="w-3 h-3" />
                                Overlaps: {conflictList[0]}
                              </Badge>
                            )}
                          </div>

                          <h4
                            className={`mt-1.5 text-sm font-bold ${
                              block.completed
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {block.title}
                          </h4>

                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatTime12h(block.startTime)} – {formatTime12h(block.endTime)} (
                              {computeDurationMinutes(block.startTime, block.endTime)}m)
                            </span>
                            {block.reminderMinutesBefore !== null && (
                              <span className="inline-flex items-center gap-1 text-brand-600 dark:text-brand-400">
                                <Bell className="w-3 h-3" />
                                {block.reminderMinutesBefore === 0
                                  ? 'At start'
                                  : `${block.reminderMinutesBefore}m before`}
                              </span>
                            )}
                          </div>

                          {block.notes && (
                            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">
                              {block.notes}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 shrink-0">
                        {eventObj ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(eventObj)}
                              aria-label={`Edit ${eventObj.title}`}
                              className="rounded-lg p-2 text-slate-400 hover:text-slate-700 hover:bg-white dark:hover:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCalendarEvent(eventObj.id)}
                              aria-label={`Delete ${eventObj.title}`}
                              className="rounded-lg p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setActiveModule('routine')}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:bg-brand-50 dark:hover:bg-brand-950/50"
                          >
                            Edit in Routine
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* WEEKLY VIEW */}
      {viewMode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          {weekDates.map((dayKey) => {
            const blocks = getFilteredBlocks(dayKey);
            const conflicts = detectDayBlockConflicts(blocks);
            const isSelected = dayKey === selectedDate;
            const isToday = dayKey === todayKey;
            const doneCount = blocks.filter((b) => b.completed).length;

            return (
              <Card
                key={dayKey}
                padding="sm"
                className={`flex flex-col min-h-[240px] ${
                  isSelected
                    ? 'border-brand-500 ring-1 ring-brand-500/30'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDate(dayKey);
                      setViewMode('day');
                    }}
                    className="text-left group"
                  >
                    <p className="text-[11px] font-semibold uppercase text-slate-400 dark:text-slate-500">
                      {formatDisplayDate(dayKey, { weekday: 'short' })}
                    </p>
                    <p
                      className={`text-sm font-bold group-hover:text-brand-600 ${
                        isToday ? 'text-brand-600 dark:text-brand-400' : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {formatDisplayDate(dayKey, { month: 'short', day: 'numeric' })}
                    </p>
                  </button>

                  <div className="flex items-center gap-1">
                    {blocks.length > 0 && (
                      <span className="text-[11px] font-semibold text-slate-400">
                        {doneCount}/{blocks.length}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openCreateModal(dayKey)}
                      aria-label={`Add event on ${dayKey}`}
                      className="rounded-md p-1 text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 pt-2.5 space-y-2">
                  {blocks.length === 0 ? (
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 py-4 text-center">
                      Open day
                    </p>
                  ) : (
                    blocks.map((b) => {
                      const cat = CATEGORY_META[b.category];
                      const hasConflict = Boolean(conflicts[b.id]);
                      const evObj = b.eventId
                        ? snapshot.calendarEvents.find((e) => e.id === b.eventId)
                        : undefined;
                      return (
                        <div
                          key={b.id}
                          className={`rounded-xl border border-l-4 p-2 text-left transition-colors ${
                            cat.borderClass
                          } ${
                            hasConflict
                              ? 'border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/20'
                              : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleBlock(b)}
                              aria-label={`Toggle ${b.title}`}
                              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                b.completed
                                  ? 'border-emerald-500 bg-emerald-500 text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {b.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (evObj) {
                                  openEditModal(evObj);
                                } else {
                                  setSelectedDate(dayKey);
                                  setViewMode('day');
                                }
                              }}
                              title={evObj ? 'Edit activity' : 'Open day view'}
                              className="min-w-0 flex-1 text-left hover:opacity-80"
                            >
                              <p
                                className={`text-xs font-semibold leading-tight truncate ${
                                  b.completed
                                    ? 'line-through text-slate-400'
                                    : 'text-slate-800 dark:text-slate-100'
                                }`}
                              >
                                {b.title}
                              </p>
                              <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                                {formatTime12h(b.startTime)}
                                {hasConflict ? ' • Conflict' : ''}
                              </p>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* MONTHLY VIEW */}
      {viewMode === 'month' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <Card className="xl:col-span-2" padding="md">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500"
                >
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {monthCells.map((cell) => {
                const dayBlocks = getFilteredBlocks(cell.dateKey);
                const isSelected = cell.dateKey === selectedDate;
                const isToday = cell.dateKey === todayKey;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateKey)}
                    className={`group relative flex flex-col items-start justify-between min-h-[76px] sm:min-h-[90px] rounded-xl border p-2 text-left transition-all ${
                      isSelected
                        ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/40 ring-1 ring-brand-500/30'
                        : cell.isCurrentMonth
                        ? 'border-slate-200/70 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                        : 'border-transparent bg-slate-50/60 dark:bg-slate-900/40 text-slate-400 dark:text-slate-600 hover:bg-slate-100/60 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday
                          ? 'bg-brand-600 text-white'
                          : cell.isCurrentMonth
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    <div className="w-full space-y-1 mt-1">
                      {dayBlocks.slice(0, 2).map((blk) => (
                        <div
                          key={blk.id}
                          className="hidden sm:flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 dark:text-slate-200 truncate"
                        >
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              CATEGORY_META[blk.category].dotClass
                            }`}
                          />
                          <span className={blk.completed ? 'line-through opacity-60 truncate' : 'truncate'}>
                            {blk.title}
                          </span>
                        </div>
                      ))}
                      {dayBlocks.length > 0 && (
                        <div className="flex sm:hidden items-center gap-1">
                          {dayBlocks.slice(0, 3).map((blk) => (
                            <span
                              key={blk.id}
                              className={`h-1.5 w-1.5 rounded-full ${
                                CATEGORY_META[blk.category].dotClass
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      {dayBlocks.length > 2 && (
                        <p className="hidden sm:block text-[10px] font-medium text-slate-400 pl-1">
                          +{dayBlocks.length - 2} more
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Day Agenda Sidebar */}
          <Card className="flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                  {selectedDate === todayKey ? 'Today’s Agenda' : 'Selected Date'}
                </p>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  {formatDisplayDate(selectedDate, {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                  })}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => openCreateModal(selectedDate)}
                aria-label="Add event on selected date"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 hover:bg-brand-100 dark:bg-brand-950/60 dark:text-brand-300 dark:hover:bg-brand-900/60 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 pt-4 space-y-3">
              {selectedDayBlocks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center">
                  <CalendarIcon className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                  <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-300">
                    No activities scheduled
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Add a study session, workout, meal, personal block, or deadline.
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreateModal(selectedDate)}
                    className="mt-3 inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Event
                  </button>
                </div>
              ) : (
                selectedDayBlocks.map((block) => {
                  const cat = CATEGORY_META[block.category];
                  const conflicts = selectedDayConflicts[block.id] ?? [];
                  const evObj = block.eventId
                    ? snapshot.calendarEvents.find((e) => e.id === block.eventId)
                    : undefined;

                  return (
                    <div
                      key={block.id}
                      className={`rounded-xl border p-3.5 transition-all ${
                        conflicts.length > 0
                          ? 'border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/20'
                          : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleBlock(block)}
                            aria-label={`Toggle ${block.title}`}
                            className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                              block.completed
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-slate-300 dark:border-slate-600 hover:border-brand-500'
                            }`}
                          >
                            {block.completed && <Check className="w-3 h-3 stroke-[3]" />}
                          </button>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge tone={cat.tone}>{cat.shortLabel}</Badge>
                              {block.source === 'routine' && <Badge tone="slate">Routine</Badge>}
                              {conflicts.length > 0 && <Badge tone="rose">Conflict</Badge>}
                            </div>
                            <h4
                              className={`mt-1.5 text-sm font-semibold ${
                                block.completed
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {block.title}
                            </h4>
                            <p className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                              <Clock className="w-3 h-3" />
                              {formatTime12h(block.startTime)} – {formatTime12h(block.endTime)}
                            </p>
                            {block.notes && (
                              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                {block.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        {evObj && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(evObj)}
                              aria-label={`Edit ${evObj.title}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-white dark:hover:text-slate-200 dark:hover:bg-slate-800"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteCalendarEvent(evObj.id)}
                              aria-label={`Delete ${evObj.title}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Add / Edit Event Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Edit Scheduled Activity' : 'Schedule Activity'}
        subtitle="Study sessions, workouts, meals, personal blocks, and deadlines sync with your tracker."
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <ConflictAlert conflicts={modalConflicts} onSuggestFreeSlot={handleSuggestFreeSlot} />

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Organic Chemistry Review, Upper Body Workout, Project Deadline"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Date *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Category & Tracking Section
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              >
                {(Object.keys(CATEGORY_META) as EventCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Location, resources, or outcome target..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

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
              {editingEvent ? 'Save Changes' : 'Add to Calendar'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
