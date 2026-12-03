import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Coffee, Pause, Play, RotateCcw, Timer, Volume2 } from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { toDateKey } from '@/utils/date';
import { minutesToTime } from '@/utils/schedule';

type TimerMode = 'pomodoro' | 'focus';
type PomodoroPhase = 'work' | 'short_break' | 'long_break';

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  } catch {
    // Ignore audio context block
  }
}

export const StudyTimerPanel: React.FC = () => {
  const { snapshot, logStudySession } = useLifeTrack();
  const courses = snapshot.studyPortal.courses;

  const [mode, setMode] = useState<TimerMode>('pomodoro');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(() => courses[0]?.id ?? '');
  const [selectedChapterTitle, setSelectedChapterTitle] = useState<string>('');
  const [notes, setNotes] = useState('');

  // Pomodoro configuration
  const [workMinutes, setWorkMinutes] = useState(25);
  const [shortBreakMinutes, setShortBreakMinutes] = useState(5);
  const [longBreakMinutes, setLongBreakMinutes] = useState(15);
  const [pomodoroPhase, setPomodoroPhase] = useState<PomodoroPhase>('work');
  const [completedPomodoros, setCompletedPomodoros] = useState(0);

  // Focus timer configuration (minutes; 0 means open stopwatch)
  const [focusTargetMinutes, setFocusTargetMinutes] = useState(45);

  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [loggedFeedback, setLoggedFeedback] = useState<string | null>(null);

  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    if (!selectedCourseId && courses.length > 0) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? courses[0],
    [courses, selectedCourseId]
  );

  const targetSeconds = useMemo(() => {
    if (mode === 'pomodoro') {
      if (pomodoroPhase === 'work') return workMinutes * 60;
      if (pomodoroPhase === 'short_break') return shortBreakMinutes * 60;
      return longBreakMinutes * 60;
    }
    return focusTargetMinutes > 0 ? focusTargetMinutes * 60 : 0;
  }, [mode, pomodoroPhase, workMinutes, shortBreakMinutes, longBreakMinutes, focusTargetMinutes]);

  const commitSession = useCallback(
    (durationMins: number, sessionMode: 'focus' | 'pomodoro') => {
      if (durationMins < 1) return;
      const now = new Date();
      const endMins = now.getHours() * 60 + now.getMinutes();
      const startMins = Math.max(0, endMins - durationMins);

      logStudySession({
        courseId: activeCourse?.id ?? 'general',
        courseName: activeCourse?.name ?? 'General Study',
        chapterTitle: selectedChapterTitle || undefined,
        mode: sessionMode,
        date: toDateKey(now),
        startTime: minutesToTime(startMins),
        endTime: minutesToTime(endMins),
        durationMinutes: durationMins,
        notes: notes.trim(),
      });

      setLoggedFeedback(
        `Logged ${durationMins} min for ${activeCourse?.name ?? 'General Study'}`
      );
      window.setTimeout(() => setLoggedFeedback(null), 3500);
    },
    [activeCourse, selectedChapterTitle, notes, logStudySession]
  );

  // Tick elapsed seconds safely without side-effects inside state updater
  useEffect(() => {
    if (!isRunning) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = Date.now();
    const interval = window.setInterval(() => {
      const now = Date.now();
      const prev = lastTickRef.current ?? now;
      const deltaSec = Math.max(1, Math.floor((now - prev) / 1000));
      lastTickRef.current = now;
      setElapsedSeconds((current) => current + deltaSec);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [isRunning]);

  // Handle target completion cleanly outside the interval updater
  useEffect(() => {
    if (!isRunning || targetSeconds <= 0 || elapsedSeconds < targetSeconds) return;

    if (soundEnabled) playCompletionChime();
    setIsRunning(false);
    setElapsedSeconds(0);

    if (mode === 'pomodoro') {
      if (pomodoroPhase === 'work') {
        commitSession(workMinutes, 'pomodoro');
        const nextCount = completedPomodoros + 1;
        setCompletedPomodoros(nextCount);
        setPomodoroPhase(nextCount % 4 === 0 ? 'long_break' : 'short_break');
      } else {
        setPomodoroPhase('work');
      }
    } else {
      commitSession(focusTargetMinutes, 'focus');
    }
  }, [
    isRunning,
    elapsedSeconds,
    targetSeconds,
    soundEnabled,
    mode,
    pomodoroPhase,
    workMinutes,
    focusTargetMinutes,
    completedPomodoros,
    commitSession,
  ]);

  const handleModeSwitch = (nextMode: TimerMode) => {
    setIsRunning(false);
    setElapsedSeconds(0);
    setMode(nextMode);
    setPomodoroPhase('work');
  };

  const handleReset = () => {
    setIsRunning(false);
    setElapsedSeconds(0);
  };

  const handleManualComplete = () => {
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    if (elapsedSeconds < 30) return;
    if (mode === 'pomodoro' && pomodoroPhase !== 'work') {
      setIsRunning(false);
      setElapsedSeconds(0);
      setPomodoroPhase('work');
      return;
    }
    commitSession(mins, mode);
    setIsRunning(false);
    setElapsedSeconds(0);
    setNotes('');
  };

  const displaySeconds =
    targetSeconds > 0 ? Math.max(0, targetSeconds - elapsedSeconds) : elapsedSeconds;
  const minsPart = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const secsPart = String(displaySeconds % 60).padStart(2, '0');
  const progressPct =
    targetSeconds > 0 ? Math.min(100, Math.round((elapsedSeconds / targetSeconds) * 100)) : 0;

  return (
    <Card className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Timer className="w-4 h-4 shrink-0 text-brand-600 dark:text-brand-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Study & Pomodoro Timer
          </h3>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label="Toggle timer chime"
            className={`rounded-lg p-1.5 text-xs transition-colors ${
              soundEnabled
                ? 'bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300'
                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Volume2 className="w-4 h-4" />
          </button>

          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => handleModeSwitch('pomodoro')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                mode === 'pomodoro'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Pomodoro
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('focus')}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                mode === 'focus'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Focus Timer
            </button>
          </div>
        </div>
      </div>

      {loggedFeedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{loggedFeedback}</span>
        </div>
      )}

      {/* Subject & Chapter Selection */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
            Subject
          </label>
          <select
            value={activeCourse?.id ?? ''}
            onChange={(e) => {
              setSelectedCourseId(e.target.value);
              setSelectedChapterTitle('');
            }}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
          >
            {courses.length === 0 ? (
              <option value="">General Study (Add subjects below)</option>
            ) : (
              courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code ? `${c.code} — ${c.name}` : c.name}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-1">
            Chapter (Optional)
          </label>
          <select
            value={selectedChapterTitle}
            onChange={(e) => setSelectedChapterTitle(e.target.value)}
            disabled={!activeCourse || activeCourse.chapters.length === 0}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none disabled:opacity-50"
          >
            <option value="">All chapters / General</option>
            {activeCourse?.chapters.map((ch) => (
              <option key={ch.id} value={ch.title}>
                {ch.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Timer Display */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-5 text-center space-y-3">
        {mode === 'pomodoro' ? (
          <div className="flex items-center justify-center gap-2">
            <Badge
              tone={
                pomodoroPhase === 'work'
                  ? 'brand'
                  : pomodoroPhase === 'short_break'
                  ? 'emerald'
                  : 'sky'
              }
            >
              {pomodoroPhase === 'work' ? (
                'Focus Cycle'
              ) : (
                <>
                  <Coffee className="w-3 h-3" />
                  {pomodoroPhase === 'short_break' ? 'Short Break' : 'Long Break'}
                </>
              )}
            </Badge>
            <Badge tone="slate">{completedPomodoros} cycles done</Badge>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {[0, 30, 45, 60, 90].map((mins) => (
              <button
                key={mins}
                type="button"
                disabled={isRunning}
                onClick={() => {
                  setFocusTargetMinutes(mins);
                  setElapsedSeconds(0);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                  focusTargetMinutes === mins
                    ? 'bg-brand-600 text-white'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                } disabled:opacity-60`}
              >
                {mins === 0 ? 'Stopwatch' : `${mins}m`}
              </button>
            ))}
          </div>
        )}

        <div className="text-4xl sm:text-5xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
          {minsPart}:{secsPart}
        </div>

        {targetSeconds > 0 && (
          <div className="w-full max-w-xs mx-auto h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700 shadow-sm transition-colors"
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isRunning ? 'Pause' : elapsedSeconds > 0 ? 'Resume' : 'Start'}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          {elapsedSeconds >= 30 && (
            <button
              type="button"
              onClick={handleManualComplete}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Complete & Log
            </button>
          )}
        </div>
      </div>

      {/* Pomodoro Interval Customization */}
      {mode === 'pomodoro' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
              Work (min)
            </label>
            <input
              type="number"
              min={5}
              max={90}
              disabled={isRunning}
              value={workMinutes}
              onChange={(e) => setWorkMinutes(Math.max(5, Number(e.target.value) || 25))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
              Short Break
            </label>
            <input
              type="number"
              min={1}
              max={30}
              disabled={isRunning}
              value={shortBreakMinutes}
              onChange={(e) => setShortBreakMinutes(Math.max(1, Number(e.target.value) || 5))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
              Long Break
            </label>
            <input
              type="number"
              min={5}
              max={60}
              disabled={isRunning}
              value={longBreakMinutes}
              onChange={(e) => setLongBreakMinutes(Math.max(5, Number(e.target.value) || 15))}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>
      )}

      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Session focus note (optional)..."
        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
      />
    </Card>
  );
};
