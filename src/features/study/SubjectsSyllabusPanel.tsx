import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { StudyCourse } from '@/types/domain';
import { addDays, toDateKey } from '@/utils/date';

const COLOR_OPTIONS = [
  { value: 'brand', label: 'Indigo', dot: 'bg-brand-500' },
  { value: 'emerald', label: 'Emerald', dot: 'bg-emerald-500' },
  { value: 'amber', label: 'Amber', dot: 'bg-amber-500' },
  { value: 'sky', label: 'Sky', dot: 'bg-sky-500' },
  { value: 'rose', label: 'Rose', dot: 'bg-rose-500' },
];

export const SubjectsSyllabusPanel: React.FC = () => {
  const {
    snapshot,
    addStudyCourse,
    updateStudyCourse,
    deleteStudyCourse,
    addStudyChapter,
    deleteStudyChapter,
    addStudyTopic,
    toggleStudyTopic,
    deleteStudyTopic,
    scheduleRevision,
  } = useLifeTrack();

  const courses = snapshot.studyPortal.courses;
  const [selectedCourseId, setSelectedCourseId] = useState<string>(() => courses[0]?.id ?? '');
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});

  // Course modal
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<StudyCourse | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [color, setColor] = useState('brand');
  const [learningGoal, setLearningGoal] = useState('');
  const [targetHoursPerWeek, setTargetHoursPerWeek] = useState(4);

  // Chapter & Topic inputs
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [topicInputs, setTopicInputs] = useState<Record<string, string>>({});
  const [revisionNotice, setRevisionNotice] = useState<string | null>(null);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null,
    [courses, selectedCourseId]
  );

  const openAddCourse = () => {
    setEditingCourse(null);
    setName('');
    setCode('');
    setColor('brand');
    setLearningGoal('');
    setTargetHoursPerWeek(4);
    setCourseModalOpen(true);
  };

  const openEditCourse = (c: StudyCourse) => {
    setEditingCourse(c);
    setName(c.name);
    setCode(c.code);
    setColor(c.color);
    setLearningGoal(c.learningGoal);
    setTargetHoursPerWeek(c.targetHoursPerWeek);
    setCourseModalOpen(true);
  };

  const handleSaveCourse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingCourse) {
      updateStudyCourse(editingCourse.id, {
        name: name.trim(),
        code: code.trim(),
        color,
        learningGoal: learningGoal.trim() || 'Build mastery',
        targetHoursPerWeek: Math.max(1, Number(targetHoursPerWeek) || 4),
      });
    } else {
      addStudyCourse({
        name: name.trim(),
        code: code.trim(),
        color,
        learningGoal: learningGoal.trim() || 'Build mastery',
        targetHoursPerWeek: Math.max(1, Number(targetHoursPerWeek) || 4),
      });
    }
    setCourseModalOpen(false);
  };

  const handleAddChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !newChapterTitle.trim()) return;
    addStudyChapter(activeCourse.id, newChapterTitle);
    setNewChapterTitle('');
  };

  const handleAddTopic = (chapterId: string) => {
    if (!activeCourse) return;
    const val = (topicInputs[chapterId] ?? '').trim();
    if (!val) return;
    addStudyTopic(activeCourse.id, chapterId, val);
    setTopicInputs((prev) => ({ ...prev, [chapterId]: '' }));
    setExpandedChapters((prev) => ({ ...prev, [chapterId]: true }));
  };

  const handleQuickRevision = (courseId: string, topicTitle: string, daysAhead: number) => {
    const targetDate = addDays(toDateKey(new Date()), daysAhead);
    scheduleRevision({
      courseId,
      topicTitle,
      scheduledDate: targetDate,
      startTime: '17:00',
      endTime: '17:45',
      intervalLabel: `+${daysAhead}d Spaced Review`,
    });
    setRevisionNotice(`Scheduled "${topicTitle}" revision for ${targetDate}`);
    window.setTimeout(() => setRevisionNotice(null), 3000);
  };

  const getCourseStats = (c: StudyCourse) => {
    let totalTopics = 0;
    let doneTopics = 0;
    for (const ch of c.chapters) {
      totalTopics += ch.topics.length;
      doneTopics += ch.topics.filter((t) => t.completed).length;
    }
    const pct = totalTopics > 0 ? Math.round((doneTopics / totalTopics) * 100) : 0;
    return { totalTopics, doneTopics, pct };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Subject List */}
      <Card className="lg:col-span-4 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Subjects</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {courses.length} {courses.length === 1 ? 'subject' : 'subjects'} tracked
            </p>
          </div>
          <button
            type="button"
            onClick={openAddCourse}
            className="inline-flex items-center gap-1 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        {courses.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center">
            <BookOpen className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              No subjects added yet
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Add your subjects to track chapters, syllabus completion, and revision sessions.
            </p>
            <button
              type="button"
              onClick={openAddCourse}
              className="mt-3 inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Subject
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {courses.map((course) => {
              const stats = getCourseStats(course);
              const isSelected = activeCourse?.id === course.id;
              const dotClass =
                COLOR_OPTIONS.find((o) => o.value === course.color)?.dot ?? 'bg-brand-500';

              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => setSelectedCourseId(course.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                    isSelected
                      ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/40'
                      : 'border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} />
                      <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {course.name}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {stats.pct}%
                    </span>
                  </div>
                  {course.code && (
                    <p className="mt-0.5 text-[11px] font-medium text-slate-400 pl-4">
                      {course.code}
                    </p>
                  )}
                  <div className="mt-2.5">
                    <ProgressBar value={stats.pct} heightClass="h-1.5" />
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {stats.doneTopics}/{stats.totalTopics} topics • {course.targetHoursPerWeek}h/wk target
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Right: Chapters & Topics Syllabus Workspace */}
      <Card className="lg:col-span-8 space-y-4">
        {!activeCourse ? (
          <div className="py-16 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Select or create a subject to manage its syllabus.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {activeCourse.name}
                  </h3>
                  {activeCourse.code && <Badge tone="slate">{activeCourse.code}</Badge>}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Goal: {activeCourse.learningGoal || 'Master core concepts'} •{' '}
                  {getCourseStats(activeCourse).pct}% syllabus completed
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openEditCourse(activeCourse)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteStudyCourse(activeCourse.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-900/60 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              </div>
            </div>

            {revisionNotice && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {revisionNotice}
              </div>
            )}

            {/* Add Chapter Form */}
            <form onSubmit={handleAddChapter} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newChapterTitle}
                onChange={(e) => setNewChapterTitle(e.target.value)}
                placeholder="Add new chapter (e.g. Ch 1: Eigenvalues)"
                className="w-full sm:flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 sm:py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
              <button
                type="submit"
                className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-brand-600 px-4 py-2.5 sm:py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Chapter
              </button>
            </form>

            {/* Chapters Accordion */}
            {activeCourse.chapters.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  No chapters added yet for {activeCourse.name}.
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  Add chapters above, then break them down into trackable topics.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeCourse.chapters.map((chapter) => {
                  const total = chapter.topics.length;
                  const done = chapter.topics.filter((t) => t.completed).length;
                  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                  const isOpen = expandedChapters[chapter.id] ?? true;

                  return (
                    <div
                      key={chapter.id}
                      className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 overflow-hidden"
                    >
                      <div className="flex items-center justify-between gap-3 px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedChapters((prev) => ({
                              ...prev,
                              [chapter.id]: !isOpen,
                            }))
                          }
                          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                        >
                          {isOpen ? (
                            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {chapter.title}
                          </span>
                        </button>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {done}/{total} ({pct}%)
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteStudyChapter(activeCourse.id, chapter.id)}
                            aria-label={`Delete ${chapter.title}`}
                            className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="px-4 pb-2">
                        <ProgressBar value={pct} heightClass="h-1" />
                      </div>

                      {isOpen && (
                        <div className="px-4 pb-4 pt-2 space-y-2.5">
                          {chapter.topics.length > 0 && (
                            <ul className="space-y-1.5">
                              {chapter.topics.map((topic) => (
                                <li
                                  key={topic.id}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 px-3 py-2.5 sm:py-2 border border-slate-200/60 dark:border-slate-800"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleStudyTopic(activeCourse.id, chapter.id, topic.id)
                                    }
                                    className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1 text-left"
                                  >
                                    <span
                                      className={`mt-0.5 sm:mt-0 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                        topic.completed
                                          ? 'border-emerald-500 bg-emerald-500 text-white'
                                          : 'border-slate-300 dark:border-slate-600'
                                      }`}
                                    >
                                      {topic.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                                    </span>
                                    <span
                                      className={`text-xs font-medium break-words ${
                                        topic.completed
                                          ? 'line-through text-slate-400'
                                          : 'text-slate-800 dark:text-slate-100'
                                      }`}
                                    >
                                      {topic.title}
                                    </span>
                                  </button>

                                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      title="Schedule +1d spaced revision in Calendar"
                                      onClick={() =>
                                        handleQuickRevision(activeCourse.id, topic.title, 1)
                                      }
                                      className="inline-flex items-center gap-1 rounded-md bg-brand-50 dark:bg-brand-950/50 px-2.5 py-1 text-[11px] font-semibold text-brand-600 dark:text-brand-300 hover:bg-brand-100"
                                    >
                                      <CalendarPlus className="w-3 h-3" />
                                      +1d Rev
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        deleteStudyTopic(activeCourse.id, chapter.id, topic.id)
                                      }
                                      aria-label={`Delete topic ${topic.title}`}
                                      className="rounded p-1.5 text-slate-400 hover:text-rose-600"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}

                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={topicInputs[chapter.id] ?? ''}
                              onChange={(e) =>
                                setTopicInputs((prev) => ({
                                  ...prev,
                                  [chapter.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddTopic(chapter.id);
                                }
                              }}
                              placeholder="Add topic (e.g. Spectral Theorem)"
                              className="w-full sm:flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 sm:py-1.5 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddTopic(chapter.id)}
                              className="w-full sm:w-auto shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 sm:py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Add Topic
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </Card>

      {/* Create / Edit Subject Modal */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourse ? 'Edit Subject' : 'Create Study Subject'}
        subtitle="Subjects stay synchronized with your Personal Profile study goals."
      >
        <form onSubmit={handleSaveCourse} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Subject Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Data Structures & Algorithms"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Code
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CS201"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Learning Goal
            </label>
            <input
              type="text"
              value={learningGoal}
              onChange={(e) => setLearningGoal(e.target.value)}
              placeholder="e.g. Master graph algorithms and dynamic programming"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Weekly Target (Hours)
              </label>
              <input
                type="number"
                min={1}
                max={40}
                value={targetHoursPerWeek}
                onChange={(e) => setTargetHoursPerWeek(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Accent Color
              </label>
              <div className="flex items-center gap-2 pt-2">
                {COLOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setColor(opt.value)}
                    aria-label={opt.label}
                    className={`h-7 w-7 rounded-full ${opt.dot} ${
                      color === opt.value ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setCourseModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              {editingCourse ? 'Save Changes' : 'Create Subject'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
