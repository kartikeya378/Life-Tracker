import React from 'react';
import { ArrowLeft, CalendarDays, Check, CheckCircle2, Clock, Layers, Settings2 } from 'lucide-react';
import { EventCategory, ModuleConfig, UserProfile } from '@/types/domain';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ModuleIcon } from '@/components/ui/ModuleIcon';
import { calculateSleepDurationHours, formatTime12h, toDateKey } from '@/utils/date';
import { getUnifiedBlocksForDate } from '@/utils/schedule';

interface PlannedModuleViewProps {
  module: ModuleConfig;
}

const MODULE_TO_CATEGORY: Partial<Record<ModuleConfig['id'], EventCategory>> = {
  study: 'study',
  fitness: 'fitness',
  nutrition: 'nutrition',
  sleep: 'wellness',
};

function getPersonalizedContextItems(
  moduleId: ModuleConfig['id'],
  profile: UserProfile
): { label: string; value: string }[] {
  switch (moduleId) {
    case 'study':
      return [
        {
          label: 'Daily Study Target',
          value: profile.dailyStudyHours !== null ? `${profile.dailyStudyHours} hrs/day` : 'Not set yet',
        },
        {
          label: 'Schedule Window',
          value: profile.collegeWorkSchedule.type
            ? `${profile.collegeWorkSchedule.type} (${formatTime12h(
                profile.collegeWorkSchedule.startTime
              )} – ${formatTime12h(profile.collegeWorkSchedule.endTime)})`
            : 'Not set yet',
        },
        {
          label: 'Subjects & Goals',
          value:
            profile.subjects.length > 0
              ? profile.subjects.map((s) => `${s.name} (${s.learningGoal})`).join(' • ')
              : 'No subjects added yet',
        },
      ];
    case 'fitness':
      return [
        { label: 'Fitness Goal', value: profile.fitnessGoal || 'Not set yet' },
        { label: 'Experience Level', value: profile.workoutExperience || 'Not set yet' },
        {
          label: 'Available Equipment',
          value:
            profile.availableEquipment.length > 0
              ? profile.availableEquipment.join(', ')
              : 'None selected yet',
        },
      ];
    case 'nutrition':
      return [
        { label: 'Dietary Preference', value: profile.dietaryPreference || 'Not set yet' },
        {
          label: 'Food Allergies',
          value:
            profile.foodAllergies.length > 0
              ? profile.foodAllergies.join(', ')
              : 'None reported',
        },
        {
          label: 'Body Baseline',
          value:
            profile.heightCm && profile.weightKg
              ? `${profile.heightCm} cm • ${profile.weightKg} kg`
              : 'Height/weight not set yet',
        },
      ];
    case 'sleep': {
      const hours = calculateSleepDurationHours(profile.sleepTime, profile.wakeTime);
      return [
        { label: 'Target Wake-up', value: formatTime12h(profile.wakeTime) },
        { label: 'Target Bedtime', value: formatTime12h(profile.sleepTime) },
        {
          label: 'Target Duration',
          value: hours !== null ? `${hours} hrs/night` : 'Not set yet',
        },
      ];
    }
    default:
      return [
        {
          label: 'Profile Status',
          value: profile.onboardingCompleted
            ? `Configured for ${profile.fullName}`
            : 'Onboarding not completed yet',
        },
        {
          label: 'Active Focus Pillars',
          value:
            profile.primaryGoals.length > 0
              ? profile.primaryGoals.join(', ')
              : 'None selected yet',
        },
      ];
  }
}

export const PlannedModuleView: React.FC<PlannedModuleViewProps> = ({ module }) => {
  const {
    setActiveModule,
    snapshot,
    getCategoryProgressForDate,
    toggleRoutineCompletion,
    toggleCalendarEventCompletion,
  } = useLifeTrack();

  const todayKey = toDateKey(new Date());
  const contextItems = getPersonalizedContextItems(module.id, snapshot.profile);
  const linkedCategory = MODULE_TO_CATEGORY[module.id];
  const categorySummary = linkedCategory ? getCategoryProgressForDate(todayKey)[linkedCategory] : null;

  const todayLinkedBlocks = linkedCategory
    ? getUnifiedBlocksForDate(
        snapshot.routineItems,
        snapshot.routineCompletions,
        snapshot.routineReschedules,
        snapshot.calendarEvents,
        todayKey
      ).filter((b) => b.category === linkedCategory)
    : [];

  const pct =
    categorySummary && categorySummary.totalCount > 0
      ? Math.round((categorySummary.completedCount / categorySummary.totalCount) * 100)
      : 0;

  return (
    <div className="max-w-3xl mx-auto py-4 space-y-6 animate-view-enter">
      <Card padding="lg" className="relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-start gap-5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-950/70 text-brand-600 dark:text-brand-400 border border-brand-200/70 dark:border-brand-800/60">
            <ModuleIcon id={module.id} className="w-7 h-7" />
          </div>

          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge tone="amber">
                <Layers className="w-3 h-3" />
                Scheduled for Phase {module.phase}
              </Badge>
              <Badge tone="emerald">Connected to Calendar</Badge>
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {module.label}
            </h2>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {module.description}
            </p>
          </div>
        </div>

        {/* Live Connected Calendar & Routine Progress for this Section */}
        {categorySummary && (
          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Today’s Live Calendar Progress
              </h3>
              <button
                type="button"
                onClick={() => setActiveModule('calendar')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
              >
                <CalendarDays className="w-3.5 h-3.5" />
                Schedule in Calendar
              </button>
            </div>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-800 dark:text-slate-100">
                  {categorySummary.completedCount} of {categorySummary.totalCount} sessions completed today
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {categorySummary.completedMinutes} / {categorySummary.totalMinutes} min
                </span>
              </div>
              <ProgressBar value={pct} heightClass="h-2" />

              {todayLinkedBlocks.length > 0 ? (
                <div className="pt-2 space-y-1.5">
                  {todayLinkedBlocks.map((blk) => (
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
                      className="w-full flex items-center justify-between gap-3 rounded-lg bg-white dark:bg-slate-900 px-3 py-2 text-left border border-slate-200/70 dark:border-slate-800 hover:border-brand-400 transition-colors"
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
                          className={`truncate text-xs font-semibold ${
                            blk.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {blk.title}
                        </span>
                      </span>
                      <span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                        <Clock className="w-3 h-3" />
                        {formatTime12h(blk.startTime)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No activities scheduled under this section today. Add one in your Calendar or Routine Tracker.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Real Profile Data Ready for This Module */}
        <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Your Saved Profile Context Ready for This Module
            </h3>
            <button
              type="button"
              onClick={() => setActiveModule('profile')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
            >
              <Settings2 className="w-3.5 h-3.5" />
              Edit Profile
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {contextItems.map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  {item.label}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200 leading-snug">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        {module.plannedHighlights && module.plannedHighlights.length > 0 && (
          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-3">
              Planned Capabilities
            </h3>
            <ul className="space-y-2.5">
              {module.plannedHighlights.map((point) => (
                <li
                  key={point}
                  className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300"
                >
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-brand-500" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Full dedicated tools for this module arrive in Phase {module.phase}.
          </p>
          <button
            type="button"
            onClick={() => setActiveModule('overview')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Dashboard
          </button>
        </div>
      </Card>
    </div>
  );
};
