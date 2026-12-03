import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Pause,
  Play,
  Plus,
  Repeat,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { ExerciseDefinition } from '@/types/domain';
import {
  COOLDOWN_ROUTINES,
  EXERCISE_LIBRARY,
  WARMUP_ROUTINES,
  WORKOUT_TYPE_META,
} from './exerciseLibrary';
import {
  computeExercisePersonalRecords,
  isExerciseCompatible,
} from './workoutEngine';

function playRestEndBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio block
  }
}

export const ActiveWorkoutPanel: React.FC = () => {
  const {
    snapshot,
    toggleWorkoutPause,
    incrementWorkoutElapsed,
    discardWorkoutDraft,
    toggleWarmupStep,
    toggleCooldownStep,
    updateDraftExerciseSet,
    addSetToDraftExercise,
    removeSetFromDraftExercise,
    replaceDraftExercise,
    completeAndSaveWorkout,
  } = useLifeTrack();

  const draft = snapshot.fitness.activeDraft;
  const [restSecondsLeft, setRestSecondsLeft] = useState(0);
  const [notes, setNotes] = useState('');
  const [showWarmup, setShowWarmup] = useState(true);
  const [showCooldown, setShowCooldown] = useState(false);
  const [openInstructionsId, setOpenInstructionsId] = useState<string | null>(null);
  const [replaceTargetLogId, setReplaceTargetLogId] = useState<string | null>(null);
  const [localOffsetSeconds, setLocalOffsetSeconds] = useState(0);
  const pendingElapsedRef = useRef(0);

  const personalRecords = useMemo(
    () => computeExercisePersonalRecords(snapshot.fitness.sessions),
    [snapshot.fitness.sessions]
  );

  const flushElapsed = useCallback(() => {
    const delta = pendingElapsedRef.current;
    if (delta > 0) {
      pendingElapsedRef.current = 0;
      setLocalOffsetSeconds(0);
      incrementWorkoutElapsed(delta);
    }
  }, [incrementWorkoutElapsed]);

  // Reset local buffer when draft changes
  useEffect(() => {
    pendingElapsedRef.current = 0;
    setLocalOffsetSeconds(0);
  }, [draft?.id]);

  // Elapsed workout timer: tick UI smoothly every 1s, flush to persisted snapshot every 10s & on unmount
  useEffect(() => {
    if (!draft || draft.isPaused) return;
    const timer = window.setInterval(() => {
      pendingElapsedRef.current += 1;
      if (pendingElapsedRef.current >= 10) {
        flushElapsed();
      } else {
        setLocalOffsetSeconds(pendingElapsedRef.current);
      }
    }, 1000);
    return () => {
      window.clearInterval(timer);
      flushElapsed();
    };
  }, [draft?.id, draft?.isPaused, flushElapsed]);

  // Rest countdown timer
  useEffect(() => {
    if (restSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setRestSecondsLeft((prev) => {
        if (prev <= 1) {
          playRestEndBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restSecondsLeft]);

  if (!draft) return null;

  const meta = WORKOUT_TYPE_META[draft.workoutType];
  const totalElapsed = draft.elapsedSeconds + localOffsetSeconds;
  const mins = String(Math.floor(totalElapsed / 60)).padStart(2, '0');
  const secs = String(totalElapsed % 60).padStart(2, '0');

  const completedSets = draft.exercises.reduce(
    (sum, ex) => sum + ex.sets.filter((s) => s.completed).length,
    0
  );
  const totalSets = draft.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);

  const compatibleAlternatives = EXERCISE_LIBRARY.filter((ex) =>
    isExerciseCompatible(ex, snapshot.profile.availableEquipment)
  );

  return (
    <div className="space-y-5 animate-view-enter">
      {/* Live Player Header */}
      <Card className="border-brand-300 dark:border-brand-700 bg-gradient-to-r from-brand-50/70 via-white to-emerald-50/50 dark:from-brand-950/40 dark:via-slate-900 dark:to-emerald-950/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone={draft.isPaused ? 'amber' : 'emerald'}>
                {draft.isPaused ? 'Paused' : 'Live Workout'}
              </Badge>
              <Badge tone={meta.tone}>{meta.shortLabel}</Badge>
            </div>
            <h3 className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white">
              {draft.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {completedSets} of {totalSets} sets completed • Active time {mins}:{secs}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
              {mins}:{secs}
            </div>

            <button
              type="button"
              onClick={() => {
                flushElapsed();
                toggleWorkoutPause();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {draft.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              {draft.isPaused ? 'Resume' : 'Pause'}
            </button>

            <button
              type="button"
              onClick={() => completeAndSaveWorkout(notes)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              Save & Finish
            </button>

            <button
              type="button"
              onClick={discardWorkoutDraft}
              aria-label="Discard workout"
              className="rounded-xl p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </Card>

      {/* Active Rest Timer Banner */}
      {restSecondsLeft > 0 && (
        <Card className="border-sky-300 dark:border-sky-800 bg-sky-50/80 dark:bg-sky-950/40">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Timer className="w-5 h-5 text-sky-600 dark:text-sky-400 animate-pulse" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300">
                  Rest Timer
                </p>
                <p className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {restSecondsLeft}s remaining
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRestSecondsLeft((s) => s + 15)}
                className="rounded-lg bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={() => setRestSecondsLeft(0)}
                className="rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
              >
                Skip Rest
              </button>
            </div>
          </div>
        </Card>
      )}

      {/* Warm-up Routine */}
      <Card>
        <button
          type="button"
          onClick={() => setShowWarmup((v) => !v)}
          className="w-full flex items-center justify-between text-left"
        >
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              1. Warm-Up Routine ({draft.warmupDoneIds.length}/{WARMUP_ROUTINES.length})
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Prepare joints and raise core temperature before main sets.
            </p>
          </div>
          {showWarmup ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {showWarmup && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            {WARMUP_ROUTINES.map((wu) => {
              const done = draft.warmupDoneIds.includes(wu.id);
              return (
                <button
                  key={wu.id}
                  type="button"
                  onClick={() => toggleWarmupStep(wu.id)}
                  className="w-full flex items-start gap-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 p-3 text-left"
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                      done
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {done && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {wu.name}
                      </span>
                      <Badge tone="slate">{wu.durationText}</Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {wu.instruction}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Main Exercises */}
      <div className="space-y-4">
        {draft.exercises.map((exLog, idx) => {
          const def = EXERCISE_LIBRARY.find((e) => e.id === exLog.exerciseId);
          const pr = personalRecords.find((r) => r.exerciseId === exLog.exerciseId);
          const showInstr = openInstructionsId === exLog.id;

          return (
            <Card key={exLog.id} className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-brand-600 dark:text-brand-400">
                      #{idx + 1}
                    </span>
                    <h4 className="text-base font-bold text-slate-900 dark:text-white">
                      {exLog.exerciseName}
                    </h4>
                    {pr && (
                      <Badge tone="amber">
                        <Trophy className="w-3 h-3" />
                        PR: {pr.maxWeightKg > 0 ? `${pr.maxWeightKg}kg × ${pr.maxReps}` : `${pr.maxReps} reps`}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Targets: {exLog.targetMuscles.join(', ')} • Rest {exLog.restSeconds}s
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {def && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenInstructionsId(showInstr ? null : exLog.id)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Info className="w-3.5 h-3.5" />
                      Form
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setReplaceTargetLogId(exLog.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <Repeat className="w-3.5 h-3.5" />
                    Replace
                  </button>
                </div>
              </div>

              {showInstr && def && (
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  {def.instructions.map((step, i) => (
                    <p key={i}>
                      {i + 1}. {step}
                    </p>
                  ))}
                </div>
              )}

              {/* Sets Table */}
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span className="col-span-2">Set</span>
                  <span className="col-span-3">Target</span>
                  <span className="col-span-3">Weight (kg)</span>
                  <span className="col-span-2">Reps</span>
                  <span className="col-span-2 text-right">Done</span>
                </div>

                {exLog.sets.map((s) => (
                  <div
                    key={s.setNumber}
                    className={`grid grid-cols-12 gap-2 items-center rounded-xl px-2.5 py-2 transition-colors ${
                      s.completed
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/20'
                        : 'bg-slate-50/70 dark:bg-slate-800/40'
                    }`}
                  >
                    <span className="col-span-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                      #{s.setNumber}
                    </span>
                    <span className="col-span-3 text-xs text-slate-500 dark:text-slate-400">
                      {s.targetReps}
                    </span>
                    <div className="col-span-3">
                      <input
                        type="number"
                        min={0}
                        max={400}
                        step={0.5}
                        value={s.weightKg}
                        onChange={(e) =>
                          updateDraftExerciseSet(exLog.id, s.setNumber, {
                            weightKg: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        aria-label={`Set ${s.setNumber} weight`}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="col-span-2">
                      <input
                        type="number"
                        min={0}
                        max={200}
                        value={s.actualReps}
                        onChange={(e) =>
                          updateDraftExerciseSet(exLog.id, s.setNumber, {
                            actualReps: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        aria-label={`Set ${s.setNumber} reps`}
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="col-span-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const nextDone = !s.completed;
                          updateDraftExerciseSet(exLog.id, s.setNumber, {
                            completed: nextDone,
                          });
                          if (nextDone && exLog.restSeconds > 0) {
                            setRestSecondsLeft(exLog.restSeconds);
                          }
                        }}
                        aria-label={`Complete set ${s.setNumber}`}
                        className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 ${
                          s.completed
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {s.completed && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>
                      {exLog.sets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSetFromDraftExercise(exLog.id, s.setNumber)}
                          aria-label="Remove set"
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => addSetToDraftExercise(exLog.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Set
                  </button>
                  {exLog.restSeconds > 0 && (
                    <button
                      type="button"
                      onClick={() => setRestSecondsLeft(exLog.restSeconds)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      <Timer className="w-3.5 h-3.5" />
                      Start {exLog.restSeconds}s Rest
                    </button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Cool-down Routine */}
      <Card>
        <button
          type="button"
          onClick={() => setShowCooldown((v) => !v)}
          className="w-full flex items-center justify-between text-left"
        >
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              3. Cool-Down & Stretching ({draft.cooldownDoneIds.length}/{COOLDOWN_ROUTINES.length})
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Lower heart rate and restore muscle length after your session.
            </p>
          </div>
          {showCooldown ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>

        {showCooldown && (
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            {COOLDOWN_ROUTINES.map((cd) => {
              const done = draft.cooldownDoneIds.includes(cd.id);
              return (
                <button
                  key={cd.id}
                  type="button"
                  onClick={() => toggleCooldownStep(cd.id)}
                  className="w-full flex items-start gap-3 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 p-3 text-left"
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
                      done
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {done && <Check className="w-3 h-3 stroke-[3]" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold ${
                          done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {cd.name}
                      </span>
                      <Badge tone="slate">{cd.durationText}</Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {cd.instruction}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      {/* Session Notes & Final Save */}
      <Card className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="How did this workout feel? (energy, form notes, soreness...)"
          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-xs text-slate-900 dark:text-white"
        />
        <button
          type="button"
          onClick={() => {
            flushElapsed();
            completeAndSaveWorkout(notes);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 shadow-sm"
        >
          <CheckCircle2 className="w-4 h-4" />
          Complete & Save Workout
        </button>
      </Card>

      {/* Replace Exercise Modal */}
      <Modal
        open={Boolean(replaceTargetLogId)}
        onClose={() => setReplaceTargetLogId(null)}
        title="Replace Exercise"
        subtitle="Showing alternatives compatible with your available equipment."
        maxWidthClass="max-w-xl"
      >
        <div className="max-h-96 overflow-y-auto space-y-2">
          {compatibleAlternatives.map((ex: ExerciseDefinition) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => {
                if (replaceTargetLogId) {
                  replaceDraftExercise(replaceTargetLogId, ex);
                }
                setReplaceTargetLogId(null);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-left hover:border-brand-400 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {ex.name}
                </span>
                <Badge tone="slate">{ex.equipmentRequired.join(', ')}</Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {ex.targetMuscles.join(', ')} • {ex.defaultSets} sets × {ex.defaultReps}
              </p>
            </button>
          ))}
        </div>
      </Modal>
    </div>
  );
};
