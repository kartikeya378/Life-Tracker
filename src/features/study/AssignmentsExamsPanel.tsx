import React, { useState } from 'react';
import { Calendar, Check, ClipboardList, GraduationCap, Plus, Trash2 } from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { AssignmentStatus, PriorityLevel } from '@/types/domain';
import { formatDisplayDate, formatTime12h, parseDateKey, toDateKey } from '@/utils/date';

function getDaysDiffLabel(dateKey: string, completed: boolean): {
  label: string;
  tone: 'emerald' | 'rose' | 'amber' | 'slate';
} {
  if (completed) return { label: 'Completed', tone: 'emerald' };
  const today = parseDateKey(toDateKey(new Date()));
  const target = parseDateKey(dateKey);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: `${Math.abs(diffDays)}d overdue`, tone: 'rose' };
  if (diffDays === 0) return { label: 'Due Today', tone: 'amber' };
  if (diffDays === 1) return { label: 'Tomorrow', tone: 'amber' };
  return { label: `In ${diffDays}d`, tone: 'slate' };
}

export const AssignmentsExamsPanel: React.FC = () => {
  const {
    snapshot,
    addAssignment,
    updateAssignmentStatus,
    deleteAssignment,
    addExam,
    toggleExamCompleted,
    deleteExam,
  } = useLifeTrack();

  const { courses, assignments, exams } = snapshot.studyPortal;
  const todayKey = toDateKey(new Date());

  // Assignment modal state
  const [asgModalOpen, setAsgModalOpen] = useState(false);
  const [asgTitle, setAsgTitle] = useState('');
  const [asgCourseId, setAsgCourseId] = useState(() => courses[0]?.id ?? '');
  const [asgDueDate, setAsgDueDate] = useState(todayKey);
  const [asgPriority, setAsgPriority] = useState<PriorityLevel>('medium');
  const [asgNotes, setAsgNotes] = useState('');
  const [asgSyncCal, setAsgSyncCal] = useState(true);

  // Exam modal state
  const [examModalOpen, setExamModalOpen] = useState(false);
  const [examTitle, setExamTitle] = useState('');
  const [examCourseId, setExamCourseId] = useState(() => courses[0]?.id ?? '');
  const [examDate, setExamDate] = useState(todayKey);
  const [examStart, setExamStart] = useState('09:00');
  const [examEnd, setExamEnd] = useState('11:00');
  const [examScope, setExamScope] = useState('');
  const [examSyncCal, setExamSyncCal] = useState(true);

  const getCourseName = (id: string) =>
    courses.find((c) => c.id === id)?.name ?? 'General Study';

  const handleSaveAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!asgTitle.trim()) return;
    addAssignment({
      title: asgTitle.trim(),
      courseId: asgCourseId || courses[0]?.id || 'general',
      dueDate: asgDueDate,
      priority: asgPriority,
      notes: asgNotes.trim(),
      addToCalendar: asgSyncCal,
    });
    setAsgModalOpen(false);
    setAsgTitle('');
    setAsgNotes('');
  };

  const handleSaveExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examTitle.trim()) return;
    addExam({
      title: examTitle.trim(),
      courseId: examCourseId || courses[0]?.id || 'general',
      date: examDate,
      startTime: examStart,
      endTime: examEnd,
      syllabusScope: examScope.trim(),
      addToCalendar: examSyncCal,
    });
    setExamModalOpen(false);
    setExamTitle('');
    setExamScope('');
  };

  const sortedAssignments = [...assignments].sort((a, b) => {
    if (a.status === 'completed' && b.status !== 'completed') return 1;
    if (a.status !== 'completed' && b.status === 'completed') return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });

  const sortedExams = [...exams].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return a.date.localeCompare(b.date);
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Assignment Tracker */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <ClipboardList className="w-4 h-4 shrink-0 text-brand-600 dark:text-brand-400" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Assignments & Coursework
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {assignments.filter((a) => a.status !== 'completed').length} pending
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setAsgCourseId(courses[0]?.id ?? '');
              setAsgModalOpen(true);
            }}
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Assignment
          </button>
        </div>

        {sortedAssignments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              No assignments tracked
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Add homework, lab reports, or projects and sync due dates directly to your calendar.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedAssignments.map((asg) => {
              const countdown = getDaysDiffLabel(asg.dueDate, asg.status === 'completed');
              return (
                <div
                  key={asg.id}
                  className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={countdown.tone}>{countdown.label}</Badge>
                      <Badge
                        tone={
                          asg.priority === 'high'
                            ? 'rose'
                            : asg.priority === 'medium'
                            ? 'amber'
                            : 'slate'
                        }
                      >
                        {asg.priority}
                      </Badge>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {getCourseName(asg.courseId)}
                      </span>
                    </div>
                    <p
                      className={`text-sm font-bold ${
                        asg.status === 'completed'
                          ? 'line-through text-slate-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {asg.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Due {formatDisplayDate(asg.dueDate)}
                      {asg.notes ? ` • ${asg.notes}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-800">
                    <select
                      value={asg.status}
                      onChange={(e) =>
                        updateAssignmentStatus(asg.id, e.target.value as AssignmentStatus)
                      }
                      aria-label={`Status for ${asg.title}`}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => deleteAssignment(asg.id)}
                      aria-label={`Delete ${asg.title}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Exam & Deadline Management */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <GraduationCap className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Exams & Major Deadlines
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {exams.filter((e) => !e.completed).length} upcoming
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setExamCourseId(courses[0]?.id ?? '');
              setExamModalOpen(true);
            }}
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-brand-600 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Exam
          </button>
        </div>

        {sortedExams.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              No exams or milestones scheduled
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Add midterms, finals, or project reviews to track countdowns and syllabus scope.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedExams.map((exam) => {
              const countdown = getDaysDiffLabel(exam.date, exam.completed);
              return (
                <div
                  key={exam.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleExamCompleted(exam.id)}
                      aria-label={`Mark ${exam.title} completed`}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                        exam.completed
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {exam.completed && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={countdown.tone}>{countdown.label}</Badge>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {getCourseName(exam.courseId)}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-sm font-bold ${
                          exam.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {exam.title}
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                        <Calendar className="w-3 h-3" />
                        {formatDisplayDate(exam.date)} • {formatTime12h(exam.startTime)} –{' '}
                        {formatTime12h(exam.endTime)}
                      </p>
                      {exam.syllabusScope && (
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                          Scope: {exam.syllabusScope}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteExam(exam.id)}
                    aria-label={`Delete ${exam.title}`}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Add Assignment Modal */}
      <Modal
        open={asgModalOpen}
        onClose={() => setAsgModalOpen(false)}
        title="Add Assignment"
        subtitle="Track coursework deadlines and optionally sync them to your calendar."
      >
        <form onSubmit={handleSaveAssignment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Title *
            </label>
            <input
              type="text"
              required
              value={asgTitle}
              onChange={(e) => setAsgTitle(e.target.value)}
              placeholder="e.g. Problem Set 4: Graph Traversal"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Subject
              </label>
              <select
                value={asgCourseId}
                onChange={(e) => setAsgCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                {courses.length === 0 ? (
                  <option value="general">General</option>
                ) : (
                  courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Due Date
              </label>
              <input
                type="date"
                required
                value={asgDueDate}
                onChange={(e) => setAsgDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Priority
              </label>
              <select
                value={asgPriority}
                onChange={(e) => setAsgPriority(e.target.value as PriorityLevel)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Notes
            </label>
            <input
              type="text"
              value={asgNotes}
              onChange={(e) => setAsgNotes(e.target.value)}
              placeholder="Submission link, rubric notes..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={asgSyncCal}
              onChange={(e) => setAsgSyncCal(e.target.checked)}
              className="rounded border-slate-300 text-brand-600"
            />
            Add deadline event to Calendar automatically
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setAsgModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Save Assignment
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Exam Modal */}
      <Modal
        open={examModalOpen}
        onClose={() => setExamModalOpen(false)}
        title="Schedule Exam or Deadline"
        subtitle="Track countdowns, syllabus scope, and calendar deadlines."
      >
        <form onSubmit={handleSaveExam} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Exam / Milestone Title *
            </label>
            <input
              type="text"
              required
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="e.g. Midterm Exam — Linear Algebra"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Subject
              </label>
              <select
                value={examCourseId}
                onChange={(e) => setExamCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                {courses.length === 0 ? (
                  <option value="general">General</option>
                ) : (
                  courses.map((c) => (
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
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Start Time
              </label>
              <input
                type="time"
                value={examStart}
                onChange={(e) => setExamStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                End Time
              </label>
              <input
                type="time"
                value={examEnd}
                onChange={(e) => setExamEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Syllabus Scope
            </label>
            <input
              type="text"
              value={examScope}
              onChange={(e) => setExamScope(e.target.value)}
              placeholder="e.g. Chapters 1–4 + Lecture Notes"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={examSyncCal}
              onChange={(e) => setExamSyncCal(e.target.checked)}
              className="rounded border-slate-300 text-brand-600"
            />
            Add exam block to Calendar automatically
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setExamModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Save Exam
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
