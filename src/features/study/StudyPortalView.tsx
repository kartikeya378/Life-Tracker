import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarClock,
  Check,
  Clock,
  GraduationCap,
  History,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { StudyTimerPanel } from './StudyTimerPanel';
import { StudyAnalyticsPanel } from './StudyAnalyticsPanel';
import { SubjectsSyllabusPanel } from './SubjectsSyllabusPanel';
import { AssignmentsExamsPanel } from './AssignmentsExamsPanel';
import { RevisionSkillsPanel } from './RevisionSkillsPanel';
import { formatDisplayDate, formatTime12h, toDateKey } from '@/utils/date';
import { computeEndTime, getUnifiedBlocksForDate } from '@/utils/schedule';

type StudyTab = 'overview' | 'syllabus' | 'deadlines' | 'revisions' | 'history';

export const StudyPortalView: React.FC = () => {
  const {
    snapshot,
    updateProfile,
    getStudyMinutesForDate,
    toggleRoutineCompletion,
    toggleCalendarEventCompletion,
    logStudySession,
    deleteStudySession,
    setActiveModule,
  } = useLifeTrack();

  const [tab, setTab] = useState<StudyTab>('overview');
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [targetInput, setTargetInput] = useState(
    String(snapshot.profile.dailyStudyHours ?? 4)
  );

  // Manual log session modal
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [manualCourseId, setManualCourseId] = useState(
    () => snapshot.studyPortal.courses[0]?.id ?? 'general'
  );
  const [manualDate, setManualDate] = useState(() => toDateKey(new Date()));
  const [manualMinutes, setManualMinutes] = useState(45);
  const [manualNotes, setManualNotes] = useState('');

  const todayKey = toDateKey(new Date());
  const { profile, studyPortal } = snapshot;

  const todayStudyMinutes = getStudyMinutesForDate(todayKey);
  const todayStudyHours = Math.round((todayStudyMinutes / 60) * 10) / 10;
  const targetHours = profile.dailyStudyHours ?? 4;
  const targetPct = Math.min(100, Math.round((todayStudyHours / targetHours) * 100));

  // Real overall syllabus completion
  const syllabusStats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const c of studyPortal.courses) {
      for (const ch of c.chapters) {
        total += ch.topics.length;
        done += ch.topics.filter((t) => t.completed).length;
      }
    }
    return {
      total,
      done,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  }, [studyPortal.courses]);

  // Today's study plan (calendar + routine blocks tagged as 'study')
  const todayStudyPlan = useMemo(
    () =>
      getUnifiedBlocksForDate(
        snapshot.routineItems,
        snapshot.routineCompletions,
        snapshot.routineReschedules,
        snapshot.calendarEvents,
        todayKey
      ).filter((b) => b.category === 'study'),
    [
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      todayKey,
    ]
  );

  // Upcoming assignments & exams combined
  const upcomingDeadlines = useMemo(() => {
    const items: { id: string; title: string; date: string; kind: 'Assignment' | 'Exam' }[] = [];
    for (const a of studyPortal.assignments) {
      if (a.status !== 'completed') {
        items.push({ id: a.id, title: a.title, date: a.dueDate, kind: 'Assignment' });
      }
    }
    for (const ex of studyPortal.exams) {
      if (!ex.completed) {
        items.push({ id: ex.id, title: ex.title, date: ex.date, kind: 'Exam' });
      }
    }
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [studyPortal.assignments, studyPortal.exams]);

  const handleSaveTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = Math.max(0.5, Math.min(16, Number(targetInput) || 4));
    await updateProfile({ dailyStudyHours: val });
    setTargetModalOpen(false);
  };

  const handleManualLog = (e: React.FormEvent) => {
    e.preventDefault();
    const course = studyPortal.courses.find((c) => c.id === manualCourseId);
    const dur = Math.max(5, Number(manualMinutes) || 30);
    const start = '14:00';
    logStudySession({
      courseId: course?.id ?? 'general',
      courseName: course?.name ?? 'General Study',
      mode: 'manual',
      date: manualDate,
      startTime: start,
      endTime: computeEndTime(start, dur),
      durationMinutes: dur,
      notes: manualNotes.trim(),
    });
    setManualModalOpen(false);
    setManualNotes('');
  };

  const tabs: { id: StudyTab; label: string }[] = [
    { id: 'overview', label: 'Study Dashboard & Timer' },
    { id: 'syllabus', label: `Subjects & Syllabus (${studyPortal.courses.length})` },
    {
      id: 'deadlines',
      label: `Assignments & Exams (${
        studyPortal.assignments.filter((a) => a.status !== 'completed').length +
        studyPortal.exams.filter((e) => !e.completed).length
      })`,
    },
    { id: 'revisions', label: 'Revisions & Skills' },
    { id: 'history', label: `Session History (${studyPortal.sessions.length})` },
  ];

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Study & Academic Productivity Portal
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage subjects, syllabus topics, focus timers, exams, revisions, and study analytics.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => {
              setTargetInput(String(targetHours));
              setTargetModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 sm:py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Target className="w-3.5 h-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
            <span className="truncate">Target: {targetHours}h/d</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setManualCourseId(studyPortal.courses[0]?.id ?? 'general');
              setManualModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3 py-2.5 sm:py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Log Session</span>
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Card className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Today’s Study
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
              {todayStudyHours}h / {targetHours}h
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {todayStudyMinutes} minutes logged today
            </p>
          </div>
          <ProgressRing value={targetPct} size={74} strokeWidth={7} />
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Syllabus Mastery
            </p>
            <div className="rounded-lg bg-brand-50 dark:bg-brand-950/50 p-2 text-brand-600 dark:text-brand-400">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {syllabusStats.pct}%
          </p>
          <div className="mt-2">
            <ProgressBar value={syllabusStats.pct} heightClass="h-1.5" />
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {syllabusStats.done}/{syllabusStats.total} topics completed
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Open Deadlines
            </p>
            <div className="rounded-lg bg-rose-50 dark:bg-rose-950/50 p-2 text-rose-600 dark:text-rose-400">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {upcomingDeadlines.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
            {upcomingDeadlines[0]
              ? `Next: ${upcomingDeadlines[0].title}`
              : 'No pending assignments or exams'}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              Skills & Revisions
            </p>
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 p-2 text-emerald-600 dark:text-emerald-400">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {studyPortal.skills.length} skills
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {studyPortal.revisions.filter((r) => !r.completed).length} scheduled revisions pending
          </p>
        </Card>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200/80 dark:border-slate-800 pb-3 -mx-1 px-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-slate-900 text-white dark:bg-brand-600 dark:text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Overview & Timer + Analytics */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6">
              <StudyTimerPanel />
            </div>

            <div className="lg:col-span-6 space-y-6">
              {/* Today's Study Plan */}
              <Card className="space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Today’s Study Plan
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModule('calendar')}
                    className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    Schedule in Calendar
                  </button>
                </div>

                {todayStudyPlan.length === 0 ? (
                  <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                    No study blocks scheduled on today’s Calendar yet. Schedule a study or revision session to see it here.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {todayStudyPlan.map((blk) => (
                      <button
                        key={blk.id}
                        type="button"
                        onClick={() => {
                          if (blk.source === 'routine' && blk.routineId) {
                            toggleRoutineCompletion(blk.routineId, blk.date);
                          } else if (blk.eventId) {
                            toggleCalendarEventCompletion(blk.eventId);
                          }
                        }}
                        className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 px-3.5 py-2.5 text-left hover:border-brand-400"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                              blk.completed
                                ? 'border-emerald-500 bg-emerald-500 text-white'
                                : 'border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            {blk.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </span>
                          <span
                            className={`text-xs font-semibold break-words ${
                              blk.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {blk.title}
                          </span>
                        </span>
                        <span className="shrink-0 pl-6 sm:pl-0 text-[11px] text-slate-500 dark:text-slate-400">
                          {formatTime12h(blk.startTime)} – {formatTime12h(blk.endTime)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </Card>

              {/* Upcoming Deadlines */}
              <Card className="space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Upcoming Deadlines & Exams
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('deadlines')}
                    className="text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    View all
                  </button>
                </div>

                {upcomingDeadlines.length === 0 ? (
                  <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                    No upcoming assignments or exams.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {upcomingDeadlines.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge tone={item.kind === 'Exam' ? 'rose' : 'amber'}>{item.kind}</Badge>
                          <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                            {item.title}
                          </span>
                        </div>
                        <span className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {formatDisplayDate(item.date)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </div>

          <StudyAnalyticsPanel />
        </div>
      )}

      {/* TAB 2: Subjects & Syllabus */}
      {tab === 'syllabus' && <SubjectsSyllabusPanel />}

      {/* TAB 3: Assignments & Exams */}
      {tab === 'deadlines' && <AssignmentsExamsPanel />}

      {/* TAB 4: Revisions & Skills */}
      {tab === 'revisions' && <RevisionSkillsPanel />}

      {/* TAB 5: Session History */}
      {tab === 'history' && (
        <Card className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 shrink-0 text-brand-600 dark:text-brand-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Study Session History
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setManualModalOpen(true)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Log Past Session
            </button>
          </div>

          {studyPortal.sessions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No study sessions recorded yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Complete a Focus or Pomodoro session, or log a manual session above.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {studyPortal.sessions.map((sess) => (
                <div
                  key={sess.id}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          sess.mode === 'pomodoro'
                            ? 'brand'
                            : sess.mode === 'focus'
                            ? 'emerald'
                            : 'slate'
                        }
                      >
                        {sess.mode}
                      </Badge>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {sess.courseName}
                      </span>
                      {sess.chapterTitle && (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          • {sess.chapterTitle}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="w-3 h-3" />
                      {formatDisplayDate(sess.date)} • {formatTime12h(sess.startTime)} –{' '}
                      {formatTime12h(sess.endTime)} •{' '}
                      <strong className="text-slate-700 dark:text-slate-200">
                        {sess.durationMinutes} min
                      </strong>
                    </p>
                    {sess.notes && (
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                        {sess.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteStudySession(sess.id)}
                    aria-label="Delete session"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Edit Daily Study Target Modal */}
      <Modal
        open={targetModalOpen}
        onClose={() => setTargetModalOpen(false)}
        title="Daily Study Target"
        subtitle="Updates your Study Portal and Personal Profile target."
      >
        <form onSubmit={handleSaveTarget} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Target Hours per Day
            </label>
            <input
              type="number"
              min={0.5}
              max={16}
              step={0.5}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTargetModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Save Target
            </button>
          </div>
        </form>
      </Modal>

      {/* Manual Study Session Log Modal */}
      <Modal
        open={manualModalOpen}
        onClose={() => setManualModalOpen(false)}
        title="Log Study Session"
        subtitle="Record an offline or completed study session directly into your analytics."
      >
        <form onSubmit={handleManualLog} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Subject
              </label>
              <select
                value={manualCourseId}
                onChange={(e) => setManualCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                {studyPortal.courses.length === 0 ? (
                  <option value="general">General Study</option>
                ) : (
                  studyPortal.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Duration (Minutes)
            </label>
            <input
              type="number"
              min={5}
              max={600}
              step={5}
              value={manualMinutes}
              onChange={(e) => setManualMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Notes (Optional)
            </label>
            <input
              type="text"
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="What did you cover?"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setManualModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Save Session
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
