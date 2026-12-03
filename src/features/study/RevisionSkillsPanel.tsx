import React, { useMemo, useState } from 'react';
import { Award, Check, Clock, Plus, Repeat, Trash2 } from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Modal } from '@/components/ui/Modal';
import { ConflictAlert } from '@/components/ui/ConflictAlert';
import { addDays, formatDisplayDate, formatTime12h, toDateKey } from '@/utils/date';
import {
  computeDurationMinutes,
  findScheduleConflicts,
  getUnifiedBlocksForDate,
  suggestNextFreeSlot,
} from '@/utils/schedule';

export const RevisionSkillsPanel: React.FC = () => {
  const {
    snapshot,
    scheduleRevision,
    toggleRevisionCompleted,
    deleteRevision,
    addSkill,
    addSkillMilestone,
    toggleSkillMilestone,
    logSkillPracticeMinutes,
    deleteSkill,
  } = useLifeTrack();

  const { courses, revisions, skills } = snapshot.studyPortal;
  const todayKey = toDateKey(new Date());

  // Revision modal state
  const [revModalOpen, setRevModalOpen] = useState(false);
  const [revCourseId, setRevCourseId] = useState(() => courses[0]?.id ?? '');
  const [revTopic, setRevTopic] = useState('');
  const [revDate, setRevDate] = useState(todayKey);
  const [revStart, setRevStart] = useState('17:00');
  const [revEnd, setRevEnd] = useState('17:45');
  const [revInterval, setRevInterval] = useState('Spaced Review');

  // Skill modal & milestone inputs
  const [skillModalOpen, setSkillModalOpen] = useState(false);
  const [skillName, setSkillName] = useState('');
  const [skillCategory, setSkillCategory] = useState('Technical');
  const [skillTargetHours, setSkillTargetHours] = useState(20);
  const [milestoneInputs, setMilestoneInputs] = useState<Record<string, string>>({});

  const blocksOnRevDate = useMemo(
    () =>
      revModalOpen
        ? getUnifiedBlocksForDate(
            snapshot.routineItems,
            snapshot.routineCompletions,
            snapshot.routineReschedules,
            snapshot.calendarEvents,
            revDate
          )
        : [],
    [
      revModalOpen,
      snapshot.routineItems,
      snapshot.routineCompletions,
      snapshot.routineReschedules,
      snapshot.calendarEvents,
      revDate,
    ]
  );

  const revConflicts = useMemo(
    () =>
      revModalOpen ? findScheduleConflicts(blocksOnRevDate, revStart, revEnd) : [],
    [revModalOpen, blocksOnRevDate, revStart, revEnd]
  );

  const handleSuggestRevSlot = () => {
    const dur = computeDurationMinutes(revStart, revEnd);
    const slot = suggestNextFreeSlot(
      blocksOnRevDate,
      dur,
      snapshot.profile.wakeTime || '07:00',
      snapshot.profile.sleepTime || '22:30'
    );
    if (slot) {
      setRevStart(slot.startTime);
      setRevEnd(slot.endTime);
    }
  };

  const handleScheduleRevision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revTopic.trim()) return;
    scheduleRevision({
      courseId: revCourseId || courses[0]?.id || 'general',
      topicTitle: revTopic.trim(),
      scheduledDate: revDate,
      startTime: revStart,
      endTime: revEnd,
      intervalLabel: revInterval.trim() || 'Revision',
    });
    setRevModalOpen(false);
    setRevTopic('');
  };

  const handleSaveSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    addSkill({
      name: skillName.trim(),
      category: skillCategory.trim() || 'Skill',
      targetHours: Math.max(1, Number(skillTargetHours) || 20),
    });
    setSkillModalOpen(false);
    setSkillName('');
  };

  const handleAddMilestone = (skillId: string) => {
    const title = (milestoneInputs[skillId] ?? '').trim();
    if (!title) return;
    addSkillMilestone(skillId, title);
    setMilestoneInputs((prev) => ({ ...prev, [skillId]: '' }));
  };

  const getCourseName = (id: string) =>
    courses.find((c) => c.id === id)?.name ?? 'General Study';

  const sortedRevisions = [...revisions].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return a.scheduledDate.localeCompare(b.scheduledDate);
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Revision Planner */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Repeat className="w-4 h-4 shrink-0 text-brand-600 dark:text-brand-400" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Revision Planner
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scheduled revisions sync directly to your Calendar & Study hours
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setRevCourseId(courses[0]?.id ?? '');
              setRevModalOpen(true);
            }}
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="w-3.5 h-3.5" />
            Schedule Revision
          </button>
        </div>

        {sortedRevisions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              No revision sessions planned yet
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Schedule spaced-repetition reviews (+1d, +3d, +7d) to reinforce difficult topics.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedRevisions.map((rev) => (
              <div
                key={rev.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleRevisionCompleted(rev.id)}
                    aria-label={`Mark revision ${rev.topicTitle} completed`}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                      rev.completed
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {rev.completed && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone="brand">{getCourseName(rev.courseId)}</Badge>
                      <Badge tone="slate">{rev.intervalLabel}</Badge>
                    </div>
                    <p
                      className={`mt-1 text-sm font-bold ${
                        rev.completed
                          ? 'line-through text-slate-400'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {rev.topicTitle}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                      <Clock className="w-3 h-3" />
                      {formatDisplayDate(rev.scheduledDate)} • {formatTime12h(rev.startTime)} –{' '}
                      {formatTime12h(rev.endTime)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => deleteRevision(rev.id)}
                  aria-label={`Delete revision ${rev.topicTitle}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Skill Development Tracker */}
      <Card className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Award className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Skill Development Tracker
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track practical skills, practice hours, and milestones
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSkillModalOpen(true)}
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 dark:bg-brand-600 px-3.5 py-2 sm:py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Skill
          </button>
        </div>

        {skills.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              No skills added yet
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Track coding languages, design tools, public speaking, or research skills.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {skills.map((sk) => {
              const hoursLogged = Math.round((sk.loggedMinutes / 60) * 10) / 10;
              const pct = Math.min(100, Math.round((hoursLogged / sk.targetHours) * 100));

              return (
                <div
                  key={sk.id}
                  className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {sk.name}
                        </h4>
                        <Badge tone="emerald">{sk.category}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {hoursLogged} / {sk.targetHours} hrs practiced ({pct}%)
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => logSkillPracticeMinutes(sk.id, 30)}
                        className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                      >
                        +30m
                      </button>
                      <button
                        type="button"
                        onClick={() => logSkillPracticeMinutes(sk.id, 60)}
                        className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
                      >
                        +1h
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSkill(sk.id)}
                        aria-label={`Delete ${sk.name}`}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <ProgressBar value={pct} colorClass="bg-emerald-500" heightClass="h-1.5" />

                  {sk.milestones.length > 0 && (
                    <ul className="space-y-1">
                      {sk.milestones.map((ms) => (
                        <li key={ms.id}>
                          <button
                            type="button"
                            onClick={() => toggleSkillMilestone(sk.id, ms.id)}
                            className="flex items-center gap-2 text-left text-xs"
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                ms.completed
                                  ? 'border-emerald-500 bg-emerald-500 text-white'
                                  : 'border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {ms.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </span>
                            <span
                              className={
                                ms.completed
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-700 dark:text-slate-200'
                              }
                            >
                              {ms.title}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={milestoneInputs[sk.id] ?? ''}
                      onChange={(e) =>
                        setMilestoneInputs((prev) => ({ ...prev, [sk.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMilestone(sk.id);
                        }
                      }}
                      placeholder="Add milestone (e.g. Build CLI tool)"
                      className="w-full sm:flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 sm:py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddMilestone(sk.id)}
                      className="w-full sm:w-auto shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 sm:py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Add Milestone
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Schedule Revision Modal */}
      <Modal
        open={revModalOpen}
        onClose={() => setRevModalOpen(false)}
        title="Schedule Revision Session"
        subtitle="Pick a date or spaced-repetition preset; automatically added to your Calendar."
      >
        <form onSubmit={handleScheduleRevision} className="space-y-4">
          <ConflictAlert conflicts={revConflicts} onSuggestFreeSlot={handleSuggestRevSlot} />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Subject
              </label>
              <select
                value={revCourseId}
                onChange={(e) => setRevCourseId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                {courses.length === 0 ? (
                  <option value="general">General Study</option>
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
                Spaced Preset
              </label>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[1, 3, 7, 14].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setRevDate(addDays(todayKey, d));
                      setRevInterval(`+${d}d Spaced Review`);
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    +{d}d
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Topic to Revise *
            </label>
            <input
              type="text"
              required
              value={revTopic}
              onChange={(e) => setRevTopic(e.target.value)}
              placeholder="e.g. Dynamic Programming Patterns"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Date
              </label>
              <input
                type="date"
                required
                value={revDate}
                onChange={(e) => setRevDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Start
              </label>
              <input
                type="time"
                required
                value={revStart}
                onChange={(e) => setRevStart(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                End
              </label>
              <input
                type="time"
                required
                value={revEnd}
                onChange={(e) => setRevEnd(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setRevModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Schedule Revision
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Skill Modal */}
      <Modal
        open={skillModalOpen}
        onClose={() => setSkillModalOpen(false)}
        title="Add Skill to Track"
        subtitle="Set a target practice-hour goal and track milestones."
      >
        <form onSubmit={handleSaveSkill} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
              Skill Name *
            </label>
            <input
              type="text"
              required
              value={skillName}
              onChange={(e) => setSkillName(e.target.value)}
              placeholder="e.g. TypeScript Systems Design"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Category
              </label>
              <input
                type="text"
                value={skillCategory}
                onChange={(e) => setSkillCategory(e.target.value)}
                placeholder="e.g. Coding, Design, Language"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Target Hours
              </label>
              <input
                type="number"
                min={1}
                max={500}
                value={skillTargetHours}
                onChange={(e) => setSkillTargetHours(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSkillModalOpen(false)}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Create Skill
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
